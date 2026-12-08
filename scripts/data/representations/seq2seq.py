"""
representations/seq2seq: the data behind the 「一个向量装得下几个数字」 experiment.

Task: copy a string of n random digits (0-9). Two encoder-decoder models per (d, n), both trained from scratch:
  plain  the encoder GRU reads the digits; its last hidden state (d numbers) is all the decoder gets
         (Sutskever et al. 2014, Cho et al. 2014: the fixed-length vector).
  attn   same encoder; the decoder may also look at every encoder state h_1..h_n at each step, through the
         additive alignment model of Bahdanau et al. 2014: e_j = v . tanh(W s_{i-1} + U h_j), alpha = softmax(e),
         c = sum_j alpha_j h_j.
Everything else is identical: embedding size 8, hidden size d for encoder and decoder, Adam, STEPS steps of
batch 64, teacher forcing in training. Test: 2000 fresh strings, decoded greedily (the model's own outputs are fed
back), per-position accuracy. No early stopping, no picking of seeds: one run per (d, n, model), fixed seed.

Run:  .venv/bin/python scripts/data/representations/seq2seq.py [--steps N] [--out PATH]
Writes public/data/representations/seq2seq.json and the TypeScript module the lesson imports
(src/widgets/representations/seq2seq-data.ts). `--from-json PATH` skips training and only rewrites the module.
"""
import argparse, json, os, sys, time
import torch
import torch.nn as nn
import torch.nn.functional as F

VOCAB = 10          # digits 0-9
BOS = 10
EMB = 8
BATCH = 64
LR = 5e-3
DS = [4, 8, 16, 32]
NS = [2, 4, 6, 8, 12, 16]
N_TEST = 2000
N_EXAMPLES = 3


class Seq2Seq(nn.Module):
    def __init__(self, d, attn):
        super().__init__()
        self.d, self.attn = d, attn
        self.emb_in = nn.Embedding(VOCAB, EMB)
        self.enc = nn.GRU(EMB, d, batch_first=True)
        self.emb_out = nn.Embedding(VOCAB + 1, EMB)
        self.dec = nn.GRUCell(EMB + (d if attn else 0), d)
        self.out = nn.Linear(d, VOCAB)
        if attn:
            self.W = nn.Linear(d, d, bias=False)
            self.U = nn.Linear(d, d, bias=True)
            self.v = nn.Linear(d, 1, bias=False)

    def encode(self, x):
        hs, last = self.enc(self.emb_in(x))
        return hs, last[0]

    def step(self, prev, s, hs):
        e = self.emb_out(prev)
        alpha = None
        if self.attn:
            score = self.v(torch.tanh(self.W(s).unsqueeze(1) + self.U(hs))).squeeze(-1)
            alpha = F.softmax(score, dim=-1)
            c = (alpha.unsqueeze(-1) * hs).sum(1)
            e = torch.cat([e, c], dim=-1)
        s = self.dec(e, s)
        return self.out(s), s, alpha

    def forward(self, x, y):
        hs, s = self.encode(x)
        prev = torch.full((x.shape[0],), BOS, dtype=torch.long)
        logits = []
        for i in range(y.shape[1]):
            lg, s, _ = self.step(prev, s, hs)
            logits.append(lg)
            prev = y[:, i]
        return torch.stack(logits, 1)

    @torch.no_grad()
    def decode(self, x):
        hs, s = self.encode(x)
        prev = torch.full((x.shape[0],), BOS, dtype=torch.long)
        outs, alphas = [], []
        for _ in range(x.shape[1]):
            lg, s, a = self.step(prev, s, hs)
            prev = lg.argmax(-1)
            outs.append(prev)
            if a is not None:
                alphas.append(a)
        return torch.stack(outs, 1), (torch.stack(alphas, 1) if alphas else None)


def run(d, n, attn, steps, seed):
    torch.manual_seed(seed)
    model = Seq2Seq(d, attn)
    opt = torch.optim.Adam(model.parameters(), lr=LR)
    g = torch.Generator().manual_seed(seed + 1)
    for _ in range(steps):
        x = torch.randint(0, VOCAB, (BATCH, n), generator=g)
        loss = F.cross_entropy(model(x, x).reshape(-1, VOCAB), x.reshape(-1))
        opt.zero_grad()
        loss.backward()
        nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        opt.step()
    gt = torch.Generator().manual_seed(999 + n)          # the same test strings for every model of the same n
    xt = torch.randint(0, VOCAB, (N_TEST, n), generator=gt)
    pred, alphas = model.decode(xt)
    ok = (pred == xt).float()
    res = {
        "perPosition": [round(v, 4) for v in ok.mean(0).tolist()],
        "tokenAcc": round(ok.mean().item(), 4),
        "exactAcc": round(ok.prod(1).mean().item(), 4),
        "params": sum(p.numel() for p in model.parameters()),
        "finalTrainLoss": round(loss.item(), 4),
        "examples": [],
    }
    for k in range(N_EXAMPLES):
        ex = {"input": xt[k].tolist(), "output": pred[k].tolist()}
        if alphas is not None:
            ex["attention"] = [[round(v, 2) for v in row] for row in alphas[k].tolist()]
        res["examples"].append(ex)
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=3000)
    ap.add_argument("--out", default="public/data/representations/seq2seq.json")
    ap.add_argument("--ts", default="src/widgets/representations/seq2seq-data.ts")
    ap.add_argument("--from-json", default=None)
    ap.add_argument("--ds", default=None)
    ap.add_argument("--ns", default=None)
    a = ap.parse_args()
    if a.from_json:
        write_ts(json.load(open(a.from_json)), a.ts)
        return
    torch.set_num_threads(1)
    ds = [int(v) for v in a.ds.split(",")] if a.ds else DS
    ns = [int(v) for v in a.ns.split(",")] if a.ns else NS
    out = {"meta": {"task": "copy n random digits", "steps": a.steps, "batch": BATCH, "lr": LR, "emb": EMB, "nTest": N_TEST,
                    "torch": torch.__version__, "ds": ds, "ns": ns, "seedRule": "seed = 1000*d + n (same for both models)"},
           "runs": {}}
    t0 = time.time()
    for d in ds:
        for n in ns:
            for attn in (False, True):
                key = f"{d}-{n}-{'attn' if attn else 'plain'}"
                out["runs"][key] = run(d, n, attn, a.steps, 1000 * d + n)
                r = out["runs"][key]
                print(f"{key:14s} token {r['tokenAcc']:.3f} exact {r['exactAcc']:.3f}  [{time.time()-t0:.0f}s]", flush=True)
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    with open(a.out, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    write_ts(out, a.ts)


def write_ts(out, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write("// Generated by scripts/data/representations/seq2seq.py. Do not edit: rerun the script.\n")
        f.write("import type { Seq2SeqData } from \"./seq2seq\"\n\n")
        f.write("export const DATA: Seq2SeqData = " + json.dumps(out, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
