"""pretraining/data: one dirty pile of text, three cleaning rules, all 8 combinations trained for the same number of steps.

  /Users/jim/Code/descent/scripts/pipeline/heavy.sh .venv/bin/python scripts/data/pretraining/data-run.py

Reads public/data/corpus/tang-{wujue,wulv}.json, writes public/data/pretraining/data/runs.json.
The clean couplets are real (《全唐诗》); the repeats, the web debris and the leaked exam lines are built here by hand
(the lesson says so). Seeded: same corpus files give the same numbers on the same machine and PyTorch version.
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
OUT = os.path.join(ROOT, "public", "data", "pretraining", "data", "runs.json")
TOP, CLEAN, HELD, EXAM, DUP, DUP_TIMES, JUNK, EXAM_TIMES = 500, 3000, 400, 100, 30, 100, 3000, 10
STEPS, BATCH, BLOCK, LR, SEEDS = 600, 32, 24, 0.005, (1, 2, 3)

DEBRIS = [
    "点击下载全文", "版权所有，转载必究。", "上一页 下一页", "网友评论（0）", "本站推荐：热门诗词大全",
    "扫码关注，领取红包！", "&nbsp;&nbsp;<br/>", "加载中……请稍候", "登录后查看更多内容", "Copyright 2009-2013 All Rights Reserved.",
    "首页 > 诗词 > 唐诗 > 正文", "分享到：微博 QQ空间", "{{ad_slot_3}}", "锟斤拷锟斤拷烫烫烫", "字号：大 中 小",
]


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


def halves(line):
    return [line[:5], line[6:11]]


def build():
    rnd = random.Random(1)
    all_lines = couplets()
    rnd.shuffle(all_lines)
    exam, held = all_lines[:EXAM], all_lines[EXAM : EXAM + HELD]
    # clean training lines share no half line with the exam or the held-out set
    fenced = {h for l in exam + held for h in halves(l)}
    rest = [l for l in all_lines[EXAM + HELD :] if not fenced.intersection(halves(l))]
    assert len(rest) >= CLEAN, len(rest)
    clean = rest[:CLEAN]
    pile = [("clean", l) for l in clean]
    pile += [("dup", l) for l in clean[:DUP] for _ in range(DUP_TIMES - 1)]
    pile += [("junk", rnd.choice(DEBRIS)) for _ in range(JUNK)]
    pile += [("exam", l) for l in exam for _ in range(EXAM_TIMES)]
    rnd.shuffle(pile)
    return pile, exam, held, len(all_lines)


COUPLET = re.compile(r"^[一-鿿]{5}，[一-鿿]{5}。$")


def apply(pile, exam, dedup, filt, decon):
    lines = list(pile)
    if filt:  # the rule: keep only lines shaped like a couplet
        lines = [x for x in lines if COUPLET.match(x[1])]
    if decon:  # drop every training line that shares a half line with an exam question
        bad = {h for l in exam for h in halves(l)}
        lines = [x for x in lines if not (COUPLET.match(x[1]) and bad.intersection(halves(x[1])))]
    if dedup:  # keep the first copy of each line
        seen, kept = set(), []
        for x in lines:
            if x[1] not in seen:
                seen.add(x[1])
                kept.append(x)
        lines = kept
    return lines


def main():
    pile, exam, held, available = build()
    chars = ["\n"] + sorted({c for _, l in pile for c in l} | {c for l in held + exam for c in l})
    stoi = {c: i for i, c in enumerate(chars)}

    def enc(lines):
        return torch.tensor([stoi[c] for l in lines for c in l + "\n"])

    def eval_set(lines):
        # each couplet on its own after a newline: the twelve characters and the closing newline are predicted
        ids = torch.tensor([[stoi["\n"]] + [stoi[c] for c in l + "\n"] for l in lines])
        return ids[:, :-1], ids[:, 1:]

    held_x, held_y = eval_set(held)
    exam_x, exam_y = eval_set(exam)
    runs = []
    for code in range(8):
        dedup, filt, decon = bool(code & 1), bool(code & 2), bool(code & 4)
        lines = apply(pile, exam, dedup, filt, decon)
        data = enc([l for _, l in lines])
        counts = {k: sum(1 for t, _ in lines if t == k) for k in ("clean", "dup", "junk", "exam")}
        seeds = []
        for seed in SEEDS:
            torch.manual_seed(seed)
            g = torch.Generator().manual_seed(seed + 100)
            model = GPT(len(chars), BLOCK, 2, 4, 48)
            opt = adamw(model, LR)
            for _ in range(STEPS):
                at = torch.randint(len(data) - BLOCK - 1, (BATCH, 1), generator=g) + torch.arange(BLOCK)
                step(model, opt, data[at], data[at + 1])
            with torch.no_grad():
                held_logits, exam_logits = model(held_x), model(exam_x)
                hl = F.cross_entropy(held_logits.flatten(0, 1), held_y.flatten()).item()
                el = F.cross_entropy(exam_logits.flatten(0, 1), exam_y.flatten()).item()
                # the exam: given everything before it, is the last character of the couplet the most likely one
                hit = lambda logits, y: (logits[:, 10].argmax(-1) == y[:, 10]).float().mean().item()
                eh, hh = hit(exam_logits, exam_y), hit(held_logits, held_y)
                # what it writes: from a newline, 120 tokens, the same random stream for every combination
                sg = torch.Generator().manual_seed(7)
                ids = torch.tensor([[stoi["\n"]]])
                for _ in range(120):
                    p = model(ids[:, -BLOCK:])[0, -1].softmax(-1)
                    ids = torch.cat([ids, torch.multinomial(p, 1, generator=sg)[None]], 1)
                wrote = "".join(chars[i] for i in ids[0, 1:].tolist())
            seeds.append({"seed": seed, "held": round(hl, 4), "exam": round(el, 4), "examHit": round(eh, 4), "heldHit": round(hh, 4), "wrote": wrote})
            print(code, seed, f"held {hl:.3f} exam {el:.3f} hit {eh:.2f}/{hh:.2f}", file=sys.stderr)
        runs.append({"dedup": dedup, "filter": filt, "decon": decon, "lines": len(lines), "chars": len(data), "counts": counts, "seeds": seeds})
    rnd = random.Random(5)
    sample = {k: [l for t, l in rnd.sample(pile, len(pile)) if t == k][:6] for k in ("clean", "dup", "junk", "exam")}
    out = {
        "settings": {"steps": STEPS, "batch": BATCH, "block": BLOCK, "lr": LR, "layers": 2, "heads": 4, "width": 48, "seeds": list(SEEDS)},
        "vocab": len(chars), "params": GPT(len(chars), BLOCK, 2, 4, 48).num_params(), "available": available,
        "clean": CLEAN, "held": HELD, "exam": EXAM, "dupLines": DUP, "dupTimes": DUP_TIMES, "junk": JUNK, "examTimes": EXAM_TIMES,
        "sample": sample, "runs": runs,
    }
    json.dump(out, open(OUT, "w"), ensure_ascii=False)


main()
