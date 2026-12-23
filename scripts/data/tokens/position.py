"""
Trains the four small character-level GPTs of the lesson tokens/position: one or two layers, with or without
position vectors, everything else identical (same corpus, same initial weights, same batches, same steps).

    .venv/bin/python scripts/data/tokens/position.py             # writes public/data/tokens/position/*.bin
    .venv/bin/python scripts/data/tokens/position.py 1l-nopos    # just that one, to check it reproduces

The "no position" model is the same network with the position table wpe fixed at zero: it is never updated.
The files are the engine's DSNT format (src/engine/serialize.ts), loaded and run by the engine in the browser.
Seeded and single-threaded, so a rerun on the same machine gives the same weights. A few minutes on a laptop CPU.
"""

import json
import math
import struct
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "public/data/tokens/position"

SEED = 1337
VOCAB = 2000  # the most frequent characters; rarer ones become UNK
UNK = "□"
BLOCK, HEADS, WIDTH = 32, 4, 48
STEPS, BATCH, LR = 1500, 32, 3e-3

torch.set_num_threads(1)
torch.use_deterministic_algorithms(True)


def corpus():
    poems = json.loads((ROOT / "public/data/corpus/tang-wujue.json").read_text())["poems"]
    text = "\n".join(p[2] for p in poems) + "\n"
    top = [c for c, _ in sorted(Counter(text).items(), key=lambda kv: (-kv[1], kv[0]))[: VOCAB - 1]]
    chars = sorted(top + [UNK])
    index = {c: i for i, c in enumerate(chars)}
    return chars, torch.tensor([index.get(c, index[UNK]) for c in text])


def build(n_layer, position, vocab):
    """Parameters by their nanoGPT names, as src/engine/gpt.ts lays them out."""
    g = torch.Generator().manual_seed(SEED)
    normal = lambda *shape, std=0.02: torch.randn(*shape, generator=g) * std
    proj = 0.02 / math.sqrt(2 * n_layer)
    C = WIDTH
    p = {"transformer.wte.weight": normal(vocab, C), "transformer.wpe.weight": normal(BLOCK, C)}
    for l in range(n_layer):
        h = f"transformer.h.{l}"
        p[f"{h}.ln_1.weight"], p[f"{h}.ln_1.bias"] = torch.ones(C), torch.zeros(C)
        p[f"{h}.attn.c_attn.weight"], p[f"{h}.attn.c_attn.bias"] = normal(3 * C, C), torch.zeros(3 * C)
        p[f"{h}.attn.c_proj.weight"], p[f"{h}.attn.c_proj.bias"] = normal(C, C, std=proj), torch.zeros(C)
        p[f"{h}.ln_2.weight"], p[f"{h}.ln_2.bias"] = torch.ones(C), torch.zeros(C)
        p[f"{h}.mlp.c_fc.weight"], p[f"{h}.mlp.c_fc.bias"] = normal(4 * C, C), torch.zeros(4 * C)
        p[f"{h}.mlp.c_proj.weight"], p[f"{h}.mlp.c_proj.bias"] = normal(C, 4 * C, std=proj), torch.zeros(C)
    p["transformer.ln_f.weight"], p["transformer.ln_f.bias"] = torch.ones(C), torch.zeros(C)
    if not position:
        p["transformer.wpe.weight"] = torch.zeros(BLOCK, C)
    for name, t in p.items():
        t.requires_grad_(position or name != "transformer.wpe.weight")
    return p


def forward(p, n_layer, x):
    B, T = x.shape
    C = WIDTH
    wte = p["transformer.wte.weight"]
    h = F.embedding(x, wte) + p["transformer.wpe.weight"][:T]
    ln = lambda v, name: F.layer_norm(v, (C,), p[f"{name}.weight"], p[f"{name}.bias"])
    lin = lambda v, name: F.linear(v, p[f"{name}.weight"], p[f"{name}.bias"])
    for l in range(n_layer):
        pre = f"transformer.h.{l}"
        q, k, v = lin(ln(h, f"{pre}.ln_1"), f"{pre}.attn.c_attn").split(C, dim=2)
        q, k, v = (z.view(B, T, HEADS, C // HEADS).transpose(1, 2) for z in (q, k, v))
        a = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        h = h + lin(a.transpose(1, 2).reshape(B, T, C), f"{pre}.attn.c_proj")
        h = h + lin(F.gelu(lin(ln(h, f"{pre}.ln_2"), f"{pre}.mlp.c_fc"), approximate="tanh"), f"{pre}.mlp.c_proj")
    return ln(h, "transformer.ln_f") @ wte.T


def train(n_layer, position, vocab, data):
    p = build(n_layer, position, vocab)
    train_params = [t for t in p.values() if t.requires_grad]
    opt = torch.optim.AdamW(
        [{"params": [t for t in train_params if t.dim() >= 2], "weight_decay": 0.1},
         {"params": [t for t in train_params if t.dim() < 2], "weight_decay": 0.0}],
        lr=LR, betas=(0.9, 0.99))
    n_val = len(data) // 10
    tr, va = data[:-n_val], data[-n_val:]
    g = torch.Generator().manual_seed(SEED + 1)

    def batch(d, gen):
        i = torch.randint(0, len(d) - BLOCK - 1, (BATCH,), generator=gen)
        x = torch.stack([d[j : j + BLOCK] for j in i])
        y = torch.stack([d[j + 1 : j + BLOCK + 1] for j in i])
        return x, y

    for step in range(STEPS):
        x, y = batch(tr, g)
        loss = F.cross_entropy(forward(p, n_layer, x).reshape(-1, vocab), y.reshape(-1))
        opt.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(train_params, 1.0)
        opt.step()
        if step % 250 == 0:
            print(f"  layers={n_layer} position={position} step {step} loss {loss.item():.3f}", flush=True)
    with torch.no_grad():
        ev = torch.Generator().manual_seed(SEED + 2)
        total = 0.0
        for _ in range(50):
            x, y = batch(va, ev)
            total += F.cross_entropy(forward(p, n_layer, x).reshape(-1, vocab), y.reshape(-1)).item()
    return p, total / 50


def save(path, p, n_layer, chars, meta):
    config = {"vocabSize": len(chars), "blockSize": BLOCK, "nLayer": n_layer, "nHead": HEADS, "nEmbd": WIDTH}
    tensors, offset, blobs = [], 0, []
    for name, t in p.items():
        a = t.detach().numpy().astype("<f4")
        tensors.append({"name": name, "shape": list(a.shape), "offset": offset})
        offset += a.size
        blobs.append(a.tobytes())
    head = json.dumps({"config": config, "tokenizer": {"chars": chars}, "meta": meta, "tensors": tensors}, ensure_ascii=False, separators=(",", ":")).encode()
    pad = (4 - (12 + len(head)) % 4) % 4
    path.write_bytes(b"DSNT" + struct.pack("<II", 1, len(head)) + head + b"\0" * pad + b"".join(blobs))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    chars, data = corpus()
    for n_layer in (1, 2):
        for position in (True, False):
            name = f"{n_layer}l-{'pos' if position else 'nopos'}"
            if sys.argv[1:] and name not in sys.argv[1:]:
                continue
            p, val = train(n_layer, position, len(chars), data)
            meta = {"script": "scripts/data/tokens/position.py", "seed": SEED, "steps": STEPS, "valLoss": round(val, 4), "position": position}
            save(OUT / f"{name}.bin", p, n_layer, chars, meta)
            print(f"{name}: val loss {val:.4f}", flush=True)
