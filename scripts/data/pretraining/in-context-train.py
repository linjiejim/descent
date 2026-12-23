"""pretraining/in-context: a tiny model trained on many random codes, so that at use time it reads the code off the
examples in its input. Each sequence draws a fresh one-to-one code (6 keys to 6 values) and lists key value pairs.

  /Users/jim/Code/descent/scripts/pipeline/heavy.sh .venv/bin/python scripts/data/pretraining/in-context-train.py

Writes public/data/pretraining/in-context/model.json (weights as int8 with a scale per tensor, the format of
src/widgets/pretraining/train-gpt-pack.ts). Seeded.
"""
import base64
import json
import os
import sys

import torch
import torch.nn.functional as F

sys.path.insert(0, os.path.dirname(__file__))
from minigpt import GPT, adamw

torch.set_num_threads(2)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "data", "pretraining", "in-context", "model.json")
KEYS, VALUES, PAIRS, BATCH, STEPS, LR, SEED = "甲乙丙丁戊己", "红橙黄绿蓝紫", 10, 64, 20000, 0.002, 1
CHARS = KEYS + VALUES


def batch(g, n, pool=6):
    # pool: how many of the six keys a sequence draws from (training starts with fewer, so repeats come often)
    allowed = torch.argsort(torch.rand(n, 6, generator=g), 1)[:, :pool]
    keys = allowed.gather(1, torch.randint(pool, (n, PAIRS), generator=g))
    code = torch.argsort(torch.rand(n, 6, generator=g), 1)
    ids = torch.stack([keys, code.gather(1, keys) + 6], 2).flatten(1)
    return ids


def main():
    torch.manual_seed(SEED)
    g = torch.Generator().manual_seed(SEED + 100)
    model = GPT(len(CHARS), 2 * PAIRS, 2, 4, 48)
    opt = adamw(model, LR)
    for s in range(STEPS):
        ids = batch(g, BATCH, 2 if s < STEPS // 10 else 3 if s < STEPS // 5 else 4 if s < 3 * STEPS // 10 else 6)
        logits = model(ids[:, :-1])
        loss = F.cross_entropy(logits[:, 0::2].flatten(0, 1), ids[:, 1::2].flatten())  # only the values are predicted
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        opt.step()
        if s % 1000 == 0 or s == STEPS - 1:
            with torch.no_grad():
                ev = batch(torch.Generator().manual_seed(9), 2000)
                hit = (model(ev[:, :-1])[:, 0::2].argmax(-1) == ev[:, 1::2]).float().mean(0)
            print(s, round(loss.item(), 3), [round(x, 2) for x in hit.tolist()], file=sys.stderr)
    # the order of src/engine/gpt.ts
    ps = [model.wte.weight, model.wpe.weight]
    for b in model.h:
        ps += [b.ln_1.weight, b.ln_1.bias, b.attn.weight, b.attn.bias, b.proj.weight, b.proj.bias, b.ln_2.weight, b.ln_2.bias, b.fc.weight, b.fc.bias, b.out.weight, b.out.bias]
    ps += [model.ln_f.weight, model.ln_f.bias]
    tensors = []
    for p in ps:
        v = p.detach().flatten()
        scale = (v.abs().max() / 127).item() or 1.0
        q = torch.round(v / scale).to(torch.int8)
        tensors.append({"scale": scale, "data": base64.b64encode(q.numpy().tobytes()).decode()})
    out = {"seed": SEED, "steps": STEPS, "model": {"config": {"vocabSize": len(CHARS), "blockSize": 2 * PAIRS, "nLayer": 2, "nHead": 4, "nEmbd": 48}, "chars": CHARS, "tensors": tensors}}
    json.dump(out, open(OUT, "w"), ensure_ascii=False)


main()
