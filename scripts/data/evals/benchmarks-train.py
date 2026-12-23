"""evals/benchmarks: a leaked exam, made for real on tiny models.

Task: add two numbers 0..99. Two ways of writing a question: "23+58=" (the exam's wording) and "23加58得" (the
reworded retest). Every model learns both wordings from problems that are neither in the exam nor in the fresh
set. Two contaminated models additionally read the exam's lines, over and over: one only in the exam's wording,
one in both.

  .venv/bin/python scripts/data/evals/benchmarks-train.py [--probe]

Writes src/widgets/evals/benchmarks-runs.json (seeded; re-running gives the same file on the same machine).
"""
import json, random, sys, time
from pathlib import Path

import torch
import torch.nn.functional as F

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pretraining"))
from minigpt import GPT, adamw  # noqa: E402

torch.set_num_threads(4)
ROOT = Path(__file__).resolve().parents[3]
CHARS = ["\n"] + list("0123456789+=加得")
STOI = {c: i for i, c in enumerate(CHARS)}
BLOCK, LAYERS, HEADS, BATCH, LR = 12, 2, 4, 128, 3e-3
EXAM_N = FRESH_N = 100
FORMS = {"plain": "{a}+{b}=", "reworded": "{a}加{b}得"}


def split():
    r = random.Random(20261224)
    pairs = [(a, b) for a in range(100) for b in range(a, 100)]  # unordered: a+b and b+a stay on one side
    r.shuffle(pairs)
    exam = [p if r.random() < 0.5 else p[::-1] for p in pairs[:EXAM_N]]
    fresh = [p if r.random() < 0.5 else p[::-1] for p in pairs[EXAM_N : EXAM_N + FRESH_N]]
    train = [q for a, b in pairs[EXAM_N + FRESH_N :] for q in {(a, b), (b, a)}]
    return exam, fresh, sorted(train)


def line(form, a, b):
    return FORMS[form].format(a=a, b=b) + f"{a + b}\n"


def tensor(lines):
    x = torch.zeros(len(lines), BLOCK + 1, dtype=torch.long)
    m = torch.zeros(len(lines), BLOCK + 1, dtype=torch.bool)
    for i, l in enumerate(lines):
        ids = [STOI["\n"]] + [STOI[c] for c in l]
        x[i, : len(ids)] = torch.tensor(ids)
        m[i, : len(ids)] = True
    return x, m


@torch.no_grad()
def answers(model, form, problems):
    out = []
    for a, b in problems:
        ids = [STOI["\n"]] + [STOI[c] for c in FORMS[form].format(a=a, b=b)]
        text = ""
        for _ in range(4):
            n = model(torch.tensor([ids]))[0, -1].argmax().item()
            if n == STOI["\n"]:
                break
            ids.append(n)
            text += CHARS[n]
        out.append(text)
    return out


def train(cfg, exam, pool, probe=None):
    torch.manual_seed(cfg["seed"])
    g = torch.Generator().manual_seed(cfg["seed"] + 100)
    model = GPT(len(CHARS), BLOCK, LAYERS, HEADS, cfg["width"])
    opt = adamw(model, LR)
    clean = [line(f, a, b) for f in FORMS for a, b in pool]
    leak = [line(f, a, b) for f in cfg["leak"] for a, b in exam]
    cx, cm = tensor(clean)
    lx, lm = tensor(leak) if leak else (None, None)
    n_leak = int(BATCH * cfg.get("share", 0)) if leak else 0
    for s in range(cfg["steps"]):
        at = torch.randint(len(cx), (BATCH - n_leak,), generator=g)
        x, m = cx[at], cm[at]
        if n_leak:
            at2 = torch.randint(len(lx), (n_leak,), generator=g)
            x, m = torch.cat([x, lx[at2]]), torch.cat([m, lm[at2]])
        logits = model(x[:, :-1])
        loss = F.cross_entropy(logits[m[:, 1:]], x[:, 1:][m[:, 1:]])
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        opt.step()
        if probe and (s + 1) % probe[0] == 0:
            probe[1](s + 1, model)
    return model, clean + leak


# Four report cards per case; `leak` is what the contaminated one read of the exam. The same clean models in both.
CLEAN = [
    {"id": "top", "width": 64, "steps": 3000, "seed": 6, "leak": []},
    {"id": "big", "width": 64, "steps": 900, "seed": 1, "leak": []},
    {"id": "mid", "width": 64, "steps": 550, "seed": 2, "leak": []},
    {"id": "small", "width": 32, "steps": 700, "seed": 3, "leak": []},
]
LEAKED = [
    {"id": "leak-plain", "width": 64, "steps": 450, "seed": 4, "leak": ["plain"], "share": 0.3},
    {"id": "leak-both", "width": 64, "steps": 450, "seed": 5, "leak": ["plain", "reworded"], "share": 0.4},
]


def main():
    exam, fresh, pool = split()
    if "--probe" in sys.argv:
        def show(s, model):
            res = [sum(t == str(a + b) for t, (a, b) in zip(answers(model, f, p), p)) for p in (exam, fresh) for f in FORMS]
            print(s, "exam", res[:2], "fresh", res[2:], round(time.time() - t0), "s", flush=True)
        for width in (64, 32):
            t0 = time.time()
            print("width", width)
            train({"width": width, "steps": 1200, "seed": 1, "leak": []}, exam, pool, (200, show))
        return
    models = []
    for cfg in CLEAN + LEAKED:
        t0 = time.time()
        model, lines = train(cfg, exam, pool)
        seen = set(lines)
        graded = {}
        for name, problems in (("exam", exam), ("fresh", fresh)):
            for form in FORMS:
                said = answers(model, form, problems)
                graded[f"{name}-{form}"] = said
        models.append({
            "id": cfg["id"], "width": cfg["width"], "steps": cfg["steps"], "leak": cfg["leak"], "params": model.num_params(),
            # the duplicate check: exam questions that appear, word for word, in what this model read
            "examInTraining": sum(line("plain", a, b) in seen for a, b in exam),
            "answers": graded,
        })
        print(cfg["id"], {k: sum(t == str(a + b) for t, (a, b) in zip(v, exam if k.startswith("exam") else fresh)) for k, v in graded.items()}, round(time.time() - t0), "s", flush=True)
    out = {"about": "scripts/data/evals/benchmarks-train.py", "exam": exam, "fresh": fresh, "models": models}
    (ROOT / "src/widgets/evals/benchmarks-runs.json").write_text(json.dumps(out, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
