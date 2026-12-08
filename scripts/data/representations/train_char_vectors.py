"""Character vectors for 「把意思变成坐标」(representations/embeddings): skip-gram on the course's Tang poem corpus.

  .venv/bin/python -I scripts/data/representations/train_char_vectors.py            (writes the two files below)
  .venv/bin/python -I scripts/data/representations/train_char_vectors.py --seed 2 --check
                                                     (another seed, writes nothing, prints what the lesson quotes)

Reads    public/data/corpus/tang-wujue.json, tang-wulv.json   (every 五言绝句 and 五言律诗 in 《全唐诗》, see
                                                                  scripts/data/corpus/tang_wuyan.py)
Writes   public/data/representations/char-vectors.json       the page's data: every character's trained vector
         src/widgets/representations/film-data.ts             the film's characters at a few points in training,
                                                                  and the seed runs the lesson quotes as a range

What it trains (Mikolov et al. 2013, arXiv 1301.3781 and 1310.4546: the skip-gram model, here with the full softmax
of 1310.4546 eq. 2, which is affordable with three thousand characters):

- Text: each poem is cut into its five-character lines (the half-lines between 「，」 and 「。」). A line is a sentence:
  the window never crosses a punctuation mark. Characters seen fewer than MIN_COUNT times are left out of the table;
  a context that falls on one of them is skipped (the window does not widen past it).
- Pairs: every character in a line with every other character at most WINDOW places away in the same line.
- Model: two tables, `inp` (the character vectors, the thing the lesson shows) and `out` (one vector per character
  as a context). For a pair (centre, context): scores = inp[centre] · out[every character], softmax over the whole
  table, loss = cross-entropy against the real context, averaged over the batch.
- Init: inp uniform in ±0.5 / DIM as in the word2vec C code, drawn from the course's own generator (mulberry32,
  src/engine/rng.ts, ported below) so the page can draw the same untrained vectors again from the seed; out zeros.
  Adam, learning rate decayed linearly to 0. One thread, one torch.Generator for the shuffles: same input, same
  output, byte for byte.

The page compares directions only (cosine similarity, and the analogy arithmetic on vectors scaled to length 1, as
Mikolov, Yih & Zweig 2013 do), so every vector is stored scaled to length 1, in 8 bits with its own scale
(value = q × scale); decoded, each row is scaled to length 1 again, because 8 bits leaves it slightly off. Everything quoted below is computed from those stored vectors, the same numbers the page has.

The analogy questions (ANALOGIES) were written down before the first training run and are not tuned to its results.
"""
import argparse, base64, collections, json, math, os, re, sys, time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import torch

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
CORPUS = [os.path.join(ROOT, "public", "data", "corpus", f) for f in ("tang-wujue.json", "tang-wulv.json")]
OUT_JSON = os.path.join(ROOT, "public", "data", "representations", "char-vectors.json")
OUT_FILM = os.path.join(ROOT, "src", "widgets", "representations", "film-data.ts")

SEED = 20261208
OTHER_SEEDS = [1, 2, 3, 4]
DIM = 64
WINDOW = 2
MIN_COUNT = 10
EPOCHS = 10
BATCH = 1024
LR = 0.003
# snapshots, in epochs (0 = before training); the film shows them, the page only the first and the last
SNAP_EPOCHS = [0, 1, 2, 5, 10]

LINE = re.compile(r"([^，。？！]{5})[，。？！]")

# The analogy questions 甲 : 乙 :: 丙 : 丁 (丁 should be the character closest to 乙 − 甲 + 丙). Every ordered pair of
# two different pairs in one group is a question, unless the two pairs share a character. Written before training.
ANALOGIES = {
    "数目：后一个": ["一二", "二三", "三四", "四五", "五六", "六七", "七八", "八九", "九十"],
    "季节：后一个": ["春夏", "夏秋", "秋冬", "冬春"],
    "方位：相对": ["东西", "南北", "上下", "左右", "前后", "内外"],
    "一天：早和晚": ["朝暮", "早晚", "晨昏", "旦夕", "昼夜"],
    "反义：形容": ["大小", "多少", "长短", "高低", "深浅", "远近", "新旧", "轻重", "明暗", "冷暖", "贫富", "贵贱"],
    "反义：动作": ["来去", "出入", "生死", "得失", "聚散", "升降", "存亡"],
    "男和女": ["父母", "男女", "夫妻", "郎妾", "雄雌"],
}

# The characters the film draws in its similarity grid, four groups of four (no 东西南北: the lesson's prediction asks
# about 东), and the characters whose neighbours it lists.
FILM_GRID = ["春夏秋冬", "三五七十", "山岳峰岩", "酒杯醉樽"]
FILM_NEIGHBOURS = "春山酒"
# what the lesson's text quotes: characters whose nearest neighbours it names, the questions it works through
TEXT_NEIGHBOURS = "春山酒东三愁"
TEXT_QUESTIONS = ["东西南北", "来去出入", "朝暮早晚", "春夏秋冬", "大小多少", "男女父母"]
OUT_NUMBERS = os.path.join(ROOT, "src", "widgets", "representations", "numbers.ts")


# ── the course's random numbers (src/engine/rng.ts), bit for bit ────────────
class Rng:
    def __init__(self, seed):
        z = ((seed | 0) + 0x9E3779B9) & 0xFFFFFFFF
        z = ((z ^ (z >> 16)) * 0x85EBCA6B) & 0xFFFFFFFF
        z = ((z ^ (z >> 13)) * 0xC2B2AE35) & 0xFFFFFFFF
        self.state = (z ^ (z >> 16)) & 0xFFFFFFFF

    def next(self):
        self.state = (self.state + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.state
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t ^= (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296

    def uniform(self, lo, hi):
        return lo + (hi - lo) * self.next()


def init_vectors(n, dim, seed):
    """The untrained vectors: row by row, each number uniform in ±0.5 / dim (the page redraws these)."""
    r = Rng(seed)
    lo, hi = -0.5 / dim, 0.5 / dim
    return np.array([[r.uniform(lo, hi) for _ in range(dim)] for _ in range(n)], dtype=np.float64)


# ── corpus ───────────────────────────────────────────────────────────────────
def corpus():
    poems, lines = 0, []
    for path in CORPUS:
        with open(path, encoding="utf-8") as f:
            doc = json.load(f)
        poems += len(doc["poems"])
        for _, _, text in doc["poems"]:
            lines += LINE.findall(text)
    return poems, lines


def questions(index):
    qs = []
    for group, pairs in ANALOGIES.items():
        for p in pairs:
            for q in pairs:
                if p == q or set(p) & set(q):
                    continue
                if all(ch in index for ch in p + q):
                    qs.append((group, p[0], p[1], q[0], q[1]))
    return qs


# ── the arithmetic the page does, on the stored vectors ──────────────────────
def unit(m):
    return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)


def quantise(m):
    """Rows scaled to length 1 → int8 rows and a float32 scale per row (value = q * scale)."""
    u = unit(m).astype(np.float64)
    scale = (np.abs(u).max(axis=1) / 127).astype(np.float32)
    q = np.clip(np.round(u / scale.astype(np.float64)[:, None]), -127, 127).astype(np.int8)
    return q, scale


def dequantise(q, scale):
    """Back from 8 bits, and scaled to length 1 again (8 bits leaves the length within 0.3% of 1; the page does the same)."""
    return unit(q.astype(np.float64) * scale.astype(np.float64)[:, None])


def neighbours(U, i, k):
    s = U @ U[i]
    s[i] = -np.inf
    o = np.argsort(-s, kind="stable")[:k]
    return [(int(j), float(s[j])) for j in o]


def analogy(U, a, b, c, exclude, k):
    """The k characters with the largest cosine to 乙 − 甲 + 丙 (unit vectors), the question's three left out or not."""
    x = U[b] - U[a] + U[c]
    s = (U @ x) / np.linalg.norm(x)
    if exclude:
        s[[a, b, c]] = -np.inf
    o = np.argsort(-s, kind="stable")[:k]
    return [(int(j), float(s[j])) for j in o]


def offset_cos(U, a, b, c, d):
    x, y = U[b] - U[a], U[d] - U[c]
    return float(x @ y / np.linalg.norm(x) / np.linalg.norm(y))


def report(U, index):
    """What the lesson quotes about the analogy questions, for one set of unit vectors."""
    qs = questions(index)
    right = {True: 0, False: 0}
    which = collections.Counter()
    nearest_c = 0
    both = 0
    ranks = []
    by_group = {}
    offs = []
    for group, a, b, c, d in qs:
        ia, ib, ic, id_ = index[a], index[b], index[c], index[d]
        g = by_group.setdefault(group, {"n": 0, "right": 0})
        g["n"] += 1
        sc = (U @ (U[ib] - U[ia] + U[ic])) / np.linalg.norm(U[ib] - U[ia] + U[ic])
        sc[[ia, ib, ic]] = -np.inf
        ranks.append(int((sc > sc[id_]).sum()) + 1)
        for ex in (True, False):
            top = analogy(U, ia, ib, ic, ex, 1)[0][0]
            right[ex] += int(top == id_)
            if ex:
                g["right"] += int(top == id_)
            if not ex:
                which["丁" if top == id_ else "丙" if top == ic else "乙" if top == ib else "甲" if top == ia else "别的字"] += 1
        s = U @ U[ic]
        s[[ia, ib, ic]] = -np.inf
        near = int(int(np.argmax(s)) == id_)
        nearest_c += near
        both += near * int(analogy(U, ia, ib, ic, True, 1)[0][0] == id_)
        offs.append(offset_cos(U, ia, ib, ic, id_))
    return {
        "questions": len(qs),
        "right": right[True],
        "rightKeepingInputs": right[False],
        "topKeepingInputs": dict(which),
        "nearestOfThird": nearest_c,
        "bothRight": both,
        "medianRank": int(np.median(ranks)),
        "byGroup": by_group,
        "offsetCosMean": round(float(np.mean(offs)), 4),
    }


def random_offsets(U, n=4000, seed=SEED):
    """Mean cosine between 乙 − 甲 and 丁 − 丙 for four characters drawn at random (the course's rng)."""
    r = Rng(seed)
    V = len(U)
    vals = []
    while len(vals) < n:
        a, b, c, d = (int(r.next() * V) for _ in range(4))
        if len({a, b, c, d}) < 4:
            continue
        vals.append(offset_cos(U, a, b, c, d))
    return round(float(np.mean(vals)), 4), round(float(np.std(vals)), 4)


# ── training ─────────────────────────────────────────────────────────────────
def train(seed, log=True):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    poems, lines = corpus()
    counts = collections.Counter(ch for l in lines for ch in l)
    chars = sorted([c for c, n in counts.items() if n >= MIN_COUNT], key=lambda c: (-counts[c], ord(c)))
    index = {c: i for i, c in enumerate(chars)}
    V = len(chars)

    centres, contexts = [], []
    for l in lines:
        ids = [index.get(ch, -1) for ch in l]
        for i, a in enumerate(ids):
            if a < 0:
                continue
            for j in range(max(0, i - WINDOW), min(len(ids), i + WINDOW + 1)):
                if j != i and ids[j] >= 0:
                    centres.append(a)
                    contexts.append(ids[j])
    centres = torch.tensor(centres)
    contexts = torch.tensor(contexts)
    P = len(centres)
    per_epoch = math.ceil(P / BATCH)
    total = EPOCHS * per_epoch
    stats = {"poems": poems, "lines": len(lines), "chars": sum(counts.values()), "distinct": len(counts), "vocab": V, "pairs": P, "steps": total, "stepsPerEpoch": per_epoch}
    if log:
        print(f"种子 {seed}：{poems} 首，{len(lines)} 句，{stats['chars']} 个字，{len(counts)} 个不同的字；字表 {V} 个；{P} 对；{total} 步", file=sys.stderr)

    g = torch.Generator().manual_seed(seed)
    inp = torch.tensor(init_vectors(V, DIM, seed), dtype=torch.float32).requires_grad_()
    out = torch.zeros(V, DIM, requires_grad=True)
    opt = torch.optim.Adam([inp, out], lr=LR)
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: max(0.0, 1 - s / total))

    snaps = {0: inp.detach().numpy().astype(np.float64).copy()}
    first_loss = None
    losses = []
    t0 = time.time()
    for epoch in range(1, EPOCHS + 1):
        perm = torch.randperm(P, generator=g)
        run = 0.0
        for k in range(per_epoch):
            idx = perm[k * BATCH : (k + 1) * BATCH]
            logits = inp[centres[idx]] @ out.T
            loss = torch.nn.functional.cross_entropy(logits, contexts[idx])
            if first_loss is None:
                first_loss = loss.item()
            opt.zero_grad()
            loss.backward()
            opt.step()
            sched.step()
            run += loss.item()
        losses.append(run / per_epoch)
        if epoch in SNAP_EPOCHS:
            snaps[epoch] = inp.detach().numpy().astype(np.float64).copy()
        if log:
            print(f"  第 {epoch} 轮：平均损失 {losses[-1]:.4f}（{time.time() - t0:.0f} s）", file=sys.stderr)
    stats["firstLoss"] = round(first_loss, 4)
    stats["epochLosses"] = [round(x, 4) for x in losses]
    return chars, counts, index, snaps, stats


def seed_report(seed):
    """Another seed, trained the same way: what the lesson quotes as a range."""
    chars, _, index, snaps, _ = train(seed, log=False)
    q, scale = quantise(snaps[EPOCHS])
    U = dequantise(q, scale)
    return {"seed": seed, **report(U, index), "eastNearest": chars[neighbours(U, index["东"], 1)[0][0]]}


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode("ascii")


def load_doc():
    """The stored vectors back from the JSON the page reads: (doc, chars, index, trained unit vectors, untrained ones)."""
    with open(OUT_JSON, encoding="utf-8") as f:
        doc = json.load(f)
    chars = list(doc["chars"])
    V, D = len(chars), doc["dim"]
    q = np.frombuffer(base64.b64decode(doc["q"]), dtype=np.int8).reshape(V, D)
    sc = np.frombuffer(base64.b64decode(doc["scale"]), dtype="<f4")
    U = dequantise(q, sc)
    U0 = unit(init_vectors(V, D, doc["init"]["seed"]))
    return doc, chars, {c: i for i, c in enumerate(chars)}, U, U0


def derive():
    """numbers.ts: every number the lesson text quotes, read back from the stored vectors (so the text cannot drift)."""
    doc, chars, index, U, U0 = load_doc()
    st = doc["stats"]
    seeds = [doc["report"]] + doc["otherSeeds"]
    near = {}
    for c in TEXT_NEIGHBOURS:
        near[c] = {
            "after": [[chars[j], round(s, 2)] for j, s in neighbours(U, index[c], 8)],
            "before": [[chars[j], round(s, 2)] for j, s in neighbours(U0, index[c], 8)],
        }
    qs = {}
    for t in TEXT_QUESTIONS:
        a, b, c, d = (index[x] for x in t)
        sc = U @ (U[b] - U[a] + U[c])
        sc = sc / np.linalg.norm(U[b] - U[a] + U[c])
        sc[[a, b, c]] = -np.inf
        rank = int((sc > sc[d]).sum()) + 1
        qs[t] = {"top": [[chars[j], round(s, 2)] for j, s in analogy(U, a, b, c, True, 6)], "rank": rank}
    pairs = {f"{x}{y}": round(float(U[index[x]] @ U[index[y]]), 2) for x, y in ["春秋", "春夏", "酒杯", "东西"]}
    pairs0 = {f"{x}{y}": round(float(U0[index[x]] @ U0[index[y]]), 2) for x, y in ["春秋", "春夏", "酒杯", "东西"]}
    # the characters that stand within WINDOW places of 春, 秋, 东 and 西 in a line (the pairs training used: both in the table)
    ctx = {c: collections.Counter() for c in "春秋东西"}
    for l in corpus()[1]:
        for i, ch in enumerate(l):
            if ch in ctx and ch in index:
                for j in range(max(0, i - WINDOW), min(len(l), i + WINDOW + 1)):
                    if j != i and l[j] in index:
                        ctx[ch][l[j]] += 1
    n = {
        "contexts": {c: sorted(v.items(), key=lambda kv: (-kv[1], kv[0]))[:10] for c, v in ctx.items()},
        "poems": st["poems"], "lines": st["lines"], "chars": st["chars"], "distinct": st["distinct"], "vocab": st["vocab"],
        "pairs": st["pairs"], "steps": st["steps"], "stepsPerEpoch": st["stepsPerEpoch"], "firstLoss": st["firstLoss"],
        "lastLoss": st["epochLosses"][-1], "epochLosses": st["epochLosses"], "dim": doc["dim"], "window": doc["window"],
        "epochs": doc["epochs"], "numbers": 2 * st["vocab"] * doc["dim"],
        "questions": doc["report"]["questions"],
        "right": doc["report"]["right"],
        "rightRange": [min(r["right"] for r in seeds), max(r["right"] for r in seeds)],
        "nearestOfThird": doc["report"]["nearestOfThird"],
        "nearestRange": [min(r["nearestOfThird"] for r in seeds), max(r["nearestOfThird"] for r in seeds)],
        "bothRight": doc["report"]["bothRight"], "medianRank": doc["report"]["medianRank"],
        "keepingInputs": doc["report"]["topKeepingInputs"], "byGroup": doc["report"]["byGroup"],
        "offsetCosMean": doc["report"]["offsetCosMean"], "randomOffsets": doc["randomOffsets"],
        "pairCos": {"after": pairs, "before": pairs0},
        "neighbours": near, "questionAnswers": qs,
    }
    with open(OUT_NUMBERS, "w", encoding="utf-8") as f:
        f.write("// Generated by scripts/data/representations/train_char_vectors.py (--derive). Do not edit: rerun the script.\n")
        f.write("// What the lesson's text and the film quote, read back from public/data/representations/char-vectors.json.\n")
        f.write("export const EMBED_NUMBERS = {\n")
        for key, val in n.items():
            f.write(f"  {key}: {json.dumps(val, ensure_ascii=False)},\n")
        f.write("} as const\n")
    print(f"{OUT_NUMBERS}: {os.path.getsize(OUT_NUMBERS) // 1024} KB", file=sys.stderr)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=SEED)
    ap.add_argument("--derive", action="store_true", help="only rewrite numbers.ts from the stored vectors")
    ap.add_argument("--check", action="store_true", help="print the analogy report for this seed, write nothing")
    args = ap.parse_args()

    if args.derive:
        derive()
        return
    if args.check:
        chars, counts, index, snaps, stats = train(args.seed)
    else:
        # the other seeds train alongside, one process each (every process runs one thread, so each run is the same
        # as it would be alone)
        pool = ProcessPoolExecutor(max_workers=len(OTHER_SEEDS))
        jobs = [pool.submit(seed_report, s) for s in OTHER_SEEDS]
        chars, counts, index, snaps, stats = train(args.seed)
    q, scale = quantise(snaps[EPOCHS])
    U = dequantise(q, scale)  # the page's vectors: every number below comes from these
    rep = report(U, index)
    print(json.dumps({"seed": args.seed, **rep}, ensure_ascii=False), file=sys.stderr)
    if args.check:
        return

    # the quantisation's cost, against the float vectors it stores
    Uf = unit(snaps[EPOCHS])
    worst = 0.0
    for i in range(0, len(chars)):
        worst = max(worst, float(np.max(np.abs(U @ U[i] - Uf @ Uf[i]))))

    others = [j.result() for j in jobs]
    pool.shutdown()
    for o in others:
        print(json.dumps(o, ensure_ascii=False), file=sys.stderr)

    rand_mean, rand_sd = random_offsets(U)
    doc = {
        "format": "descent.charvec/1",
        "about": "唐诗字向量：skip-gram，全唐诗五言绝句和律诗，见 scripts/data/representations/train_char_vectors.py",
        "corpus": "public/data/corpus/tang-wujue.json + tang-wulv.json",
        "seed": args.seed,
        "dim": DIM,
        "window": WINDOW,
        "minCount": MIN_COUNT,
        "epochs": EPOCHS,
        "batch": BATCH,
        "lr": LR,
        "stats": stats,
        "chars": "".join(chars),
        "counts": [counts[c] for c in chars],
        "init": {"rng": "mulberry32", "seed": args.seed, "lo": -0.5 / DIM, "hi": 0.5 / DIM},
        "q": b64(q),
        "scale": b64(scale.astype("<f4")),
        "quantisation": {"maxCosError": round(worst, 5)},
        "analogies": ANALOGIES,
        "report": rep,
        "randomOffsets": {"mean": rand_mean, "sd": rand_sd, "n": 4000},
        "otherSeeds": others,
    }
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"{OUT_JSON}: {os.path.getsize(OUT_JSON) // 1024} KB", file=sys.stderr)

    # the film: its grid characters at every snapshot (same storage as the page), their neighbours at the end
    grid = "".join(FILM_GRID)
    film_snaps = []
    for e in SNAP_EPOCHS:
        qe, se = quantise(snaps[e]) if e != EPOCHS else (q, scale)
        rows = [index[c] for c in grid]
        film_snaps.append({"epoch": e, "step": e * stats["stepsPerEpoch"], "q": b64(qe[rows]), "scale": b64(se[rows].astype("<f4"))})
    film = {
        "seed": args.seed,
        "dim": DIM,
        "grid": FILM_GRID,
        "snapshots": film_snaps,
    }
    os.makedirs(os.path.dirname(OUT_FILM), exist_ok=True)
    with open(OUT_FILM, "w", encoding="utf-8") as f:
        f.write("// Generated by scripts/data/representations/train_char_vectors.py. Do not edit: rerun the script.\n")
        f.write("// The film's similarity grid: these characters' vectors at a few points in training, stored like the page's.\n")
        f.write(f"export const FILM_DATA = {json.dumps(film, ensure_ascii=False)} as const\n")
    print(f"{OUT_FILM}: {os.path.getsize(OUT_FILM) // 1024} KB", file=sys.stderr)
    derive()


if __name__ == "__main__":
    main()
