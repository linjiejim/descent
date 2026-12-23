"""pretraining/scale: one compute budget, split between parameters and data. Every point the page offers is trained.

  /Users/jim/Code/descent/scripts/pipeline/heavy.sh .venv/bin/python scripts/data/pretraining/scale-run.py

Reads public/data/corpus/tang-{wujue,wulv}.json, writes public/data/pretraining/scale/runs.json.
Compute is counted as C = 6 · N · D (Kaplan et al. 2020, parameters N, tokens read D): each of three budgets (X = N · D, so C = 6 X) is spent by
seven model sizes, D = X / N. Seeded: same files give the same numbers on the same machine and PyTorch version.
"""
import json
import os
import random
import re
import sys

import torch
import torch.nn.functional as F

sys.path.insert(0, os.path.dirname(__file__))
from minigpt import GPT, adamw, step

torch.set_num_threads(2)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "data", "pretraining", "scale", "runs.json")
TOP, HELD, BATCH, BLOCK, LR, SEEDS = 1500, 500, 16, 32, 0.005, (1, 2)
WIDTHS = (8, 16, 24, 32, 48, 64, 96)
BUDGETS = (4e9, 1.6e10, 6.4e10)  # N · D


def couplets():
    poems = []
    for f in ("tang-wujue.json", "tang-wulv.json"):
        poems += [p[2] for p in json.load(open(os.path.join(ROOT, "public/data/corpus", f), encoding="utf-8"))["poems"]]
    count = {}
    for p in poems:
        for c in p:
            if "一" <= c <= "鿿":
                count[c] = count.get(c, 0) + 1
    top = set(sorted(count, key=lambda c: (-count[c], c))[:TOP])
    out, seen = [], set()
    for p in poems:
        for line in re.findall(r"[^。？！]+[。？！]", p):
            if len(line) == 12 and line[5] == "，" and line[11] == "。" and line not in seen and all(c in top for c in line[:5] + line[6:11]):
                seen.add(line)
                out.append(line)
    return out


def main():
    lines = couplets()
    random.Random(1).shuffle(lines)
    held, train = lines[:HELD], lines[HELD:]
    chars = ["\n"] + sorted({c for l in lines for c in l})
    stoi = {c: i for i, c in enumerate(chars)}
    data = torch.tensor([stoi[c] for l in train for c in l + "\n"])
    ev = torch.tensor([[stoi["\n"]] + [stoi[c] for c in l + "\n"] for l in held])
    points = []
    for budget in BUDGETS:
        for width in WIDTHS:
            n = GPT(len(chars), BLOCK, 2, 4, width).num_params()
            steps = max(1, round(budget / n / (BATCH * BLOCK)))
            seeds = []
            for seed in SEEDS:
                torch.manual_seed(seed)
                g = torch.Generator().manual_seed(seed + 100)
                model = GPT(len(chars), BLOCK, 2, 4, width)
                opt = adamw(model, LR)
                for _ in range(steps):
                    at = torch.randint(len(data) - BLOCK - 1, (BATCH, 1), generator=g) + torch.arange(BLOCK)
                    step(model, opt, data[at], data[at + 1])
                with torch.no_grad():
                    loss = F.cross_entropy(model(ev[:, :-1]).flatten(0, 1), ev[:, 1:].flatten()).item()
                seeds.append(round(loss, 4))
            read = steps * BATCH * BLOCK
            points.append({"budget": budget, "width": width, "params": n, "steps": steps, "tokens": read, "losses": seeds})
            print(f"X={budget:.1e} w={width} N={n} D={read} steps={steps} loss {seeds}", file=sys.stderr)
    out = {"settings": {"batch": BATCH, "block": BLOCK, "lr": LR, "layers": 2, "heads": 4, "seeds": list(SEEDS)}, "vocab": len(chars), "trainTokens": len(data), "held": HELD, "budgets": list(BUDGETS), "points": points}
    json.dump(out, open(OUT, "w"), ensure_ascii=False)


main()
