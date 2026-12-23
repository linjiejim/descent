"""attention/heads-mask: the two training records of the case 「训练记录」.

  .venv/bin/python scripts/data/attention/heads_mask_train.py

The same character-level GPT (2 layers, 4 heads), the same poems, the same seed, the same initial weights and the
same batches, trained twice. The only difference is one line in the attention: the second run forgets the causal
mask, so every position can read the positions after it, including the character it is asked to predict.

Reads    public/data/corpus/tang-wujue.json        (split like scripts/data/start/train-play.ts: a seeded shuffle,
                                                    the last 366 poems held out; the shuffle here is Python's)
Writes   public/data/attention/heads-mask/masked.bin, unmasked.bin   weights, the engine's format (serialize.ts)
         public/data/attention/heads-mask/record.json                settings, the held-out poem ids, both loss curves

One loss definition for both curves: mean cross-entropy (nats) per character. `train` is the mean of the last
EVERY steps' batches; `val` is measured on the same VAL_BATCHES fixed batches of held-out poems. Each run computes
both with its own attention (the second run without the mask, as it was trained).
A few minutes per run at most on an M1 Pro CPU, one thread.
"""
import hashlib, json, math, os, random, struct

import torch
import torch.nn.functional as F

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
CORPUS = os.path.join(ROOT, "public", "data", "corpus", "tang-wujue.json")
OUT = os.path.join(ROOT, "public", "data", "attention", "heads-mask")

SEED = 1
VAL_POEMS = 366
N_LAYER, N_HEAD, N_EMBD, BLOCK = 2, 4, 32, 32
BATCH, LR, WD, STEPS, EVERY, VAL_BATCHES = 32, 3e-3, 0.1, 1000, 25, 16


class Block(torch.nn.Module):
    def __init__(self):
        super().__init__()
        C = N_EMBD
        self.ln1 = torch.nn.LayerNorm(C)
        self.attn = torch.nn.Linear(C, 3 * C)
        self.proj = torch.nn.Linear(C, C)
        self.ln2 = torch.nn.LayerNorm(C)
        self.fc = torch.nn.Linear(C, 4 * C)
        self.fc_proj = torch.nn.Linear(4 * C, C)

    def forward(self, x, causal):
        B, T, C = x.shape
        q, k, v = self.attn(self.ln1(x)).split(C, dim=2)
        q, k, v = (a.view(B, T, N_HEAD, C // N_HEAD).transpose(1, 2) for a in (q, k, v))
        scores = q @ k.transpose(-2, -1) / math.sqrt(C // N_HEAD)
        if causal:  # the causal mask: the one line the second run is missing
            scores = scores.masked_fill(torch.ones(T, T).triu(1).bool(), float("-inf"))
        y = (scores.softmax(-1) @ v).transpose(1, 2).reshape(B, T, C)
        x = x + self.proj(y)
        return x + self.fc_proj(F.gelu(self.fc(self.ln2(x)), approximate="tanh"))


class GPT(torch.nn.Module):
    def __init__(self, V):
        super().__init__()
        self.wte = torch.nn.Embedding(V, N_EMBD)
        self.wpe = torch.nn.Embedding(BLOCK, N_EMBD)
        self.h = torch.nn.ModuleList(Block() for _ in range(N_LAYER))
        self.ln_f = torch.nn.LayerNorm(N_EMBD)
        for name, p in self.named_parameters():  # as the course engine and nanoGPT
            if "ln" in name:
                continue
            if name.endswith("bias"):
                torch.nn.init.zeros_(p)
            else:
                proj = "proj" in name
                torch.nn.init.normal_(p, 0.0, 0.02 / math.sqrt(2 * N_LAYER) if proj else 0.02)

    def forward(self, idx, causal):
        x = self.wte(idx) + self.wpe(torch.arange(idx.shape[1]))
        for block in self.h:
            x = block(x, causal)
        return self.ln_f(x) @ self.wte.weight.T


def state_by_engine_name(m):
    """(name, tensor) in the order of the engine's GPT.params."""
    out = [("transformer.wte.weight", m.wte.weight), ("transformer.wpe.weight", m.wpe.weight)]
    for l, b in enumerate(m.h):
        for name, mod in (("ln_1", b.ln1), ("attn.c_attn", b.attn), ("attn.c_proj", b.proj), ("ln_2", b.ln2),
                          ("mlp.c_fc", b.fc), ("mlp.c_proj", b.fc_proj)):
            out += [(f"transformer.h.{l}.{name}.weight", mod.weight), (f"transformer.h.{l}.{name}.bias", mod.bias)]
    out += [("transformer.ln_f.weight", m.ln_f.weight), ("transformer.ln_f.bias", m.ln_f.bias)]
    return out


def save(path, m, chars, meta):
    tensors, data, offset = [], [], 0
    for name, t in state_by_engine_name(m):
        a = t.detach().contiguous().numpy().astype("<f4")
        tensors.append({"name": name, "shape": list(a.shape), "offset": offset})
        offset += a.size
        data.append(a.tobytes())
    header = {
        "config": {"vocabSize": len(chars), "blockSize": BLOCK, "nLayer": N_LAYER, "nHead": N_HEAD, "nEmbd": N_EMBD},
        "tensors": tensors, "tokenizer": {"chars": chars}, "meta": meta,
    }
    h = json.dumps(header, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    buf = b"DSNT" + struct.pack("<II", 1, len(h)) + h
    buf += b"\0" * (-len(buf) % 4) + b"".join(data)
    with open(path, "wb") as f:
        f.write(buf)
    return hashlib.sha256(buf).hexdigest()


def main():
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    corpus = json.load(open(CORPUS, encoding="utf-8"))
    poems = [p[2] for p in corpus["poems"]]
    order = list(range(len(poems)))
    random.Random(SEED).shuffle(order)
    train_ids, val_ids = order[:-VAL_POEMS], order[-VAL_POEMS:]
    chars = sorted(set("".join(poems) + "\n"))
    at = {c: i for i, c in enumerate(chars)}
    encode = lambda ids: torch.tensor([at[c] for i in ids for c in poems[i] + "\n"])
    train, val = encode(train_ids), encode(val_ids)

    def batch(data, gen):
        start = torch.randint(0, len(data) - BLOCK - 1, (BATCH,), generator=gen)
        return (torch.stack([data[s : s + BLOCK] for s in start]), torch.stack([data[s + 1 : s + BLOCK + 1] for s in start]))

    g = torch.Generator().manual_seed(SEED + 1)
    val_batches = [batch(val, g) for _ in range(VAL_BATCHES)]
    loss_of = lambda m, x, y, causal: F.cross_entropy(m(x, causal).flatten(0, 1), y.flatten())

    os.makedirs(OUT, exist_ok=True)
    record = {
        "lesson": "attention/heads-mask", "script": "scripts/data/attention/heads_mask_train.py",
        "corpus": "public/data/corpus/tang-wujue.json", "corpusCommit": corpus["commit"], "seed": SEED,
        "model": {"nLayer": N_LAYER, "nHead": N_HEAD, "nEmbd": N_EMBD, "blockSize": BLOCK},
        "train": {"batchSize": BATCH, "lr": LR, "weightDecay": WD, "steps": STEPS}, "every": EVERY,
        "trainPoems": len(train_ids), "valPoems": val_ids, "torch": torch.__version__, "runs": {},
    }
    for name, causal in (("masked", True), ("unmasked", False)):
        torch.manual_seed(SEED)
        m = GPT(len(chars))
        two_d = [p for p in m.parameters() if p.dim() >= 2]
        one_d = [p for p in m.parameters() if p.dim() < 2]
        opt = torch.optim.AdamW([{"params": two_d, "weight_decay": WD}, {"params": one_d, "weight_decay": 0.0}], lr=LR, betas=(0.9, 0.99))
        gen = torch.Generator().manual_seed(SEED)

        def val_loss():
            with torch.no_grad():
                return sum(loss_of(m, x, y, causal).item() for x, y in val_batches) / len(val_batches)

        curve = [{"step": 0, "train": None, "val": round(val_loss(), 4)}]
        recent = []
        for step in range(1, STEPS + 1):
            x, y = batch(train, gen)
            loss = loss_of(m, x, y, causal)
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(m.parameters(), 1.0)
            opt.step()
            recent.append(loss.item())
            if step % EVERY == 0:
                curve.append({"step": step, "train": round(sum(recent) / len(recent), 4), "val": round(val_loss(), 4)})
                recent = []
                print(name, curve[-1], flush=True)
        sha = save(os.path.join(OUT, name + ".bin"), m, chars, {"lesson": "attention/heads-mask", "run": name, "causal": causal, "seed": SEED, "step": STEPS})
        record["runs"][name] = {"causal": causal, "curve": curve, "sha256": sha, "params": sum(p.numel() for p in m.parameters())}
    with open(os.path.join(OUT, "record.json"), "w", encoding="utf-8") as f:
        json.dump(record, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")


if __name__ == "__main__":
    main()
