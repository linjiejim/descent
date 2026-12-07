"""
Independent reference for 「正则化与容量」 (src/widgets/generalize/regularization.ts).

Recomputes the lesson's numbers with numpy (eigh, lstsq, dense integration) from the same seeds, with a line-by-line
port of the course engine's random numbers (src/engine/rng.ts: splitmix32 → mulberry32, Box–Muller), and writes
regularization_reference.json next to this file. src/widgets/generalize/regularization.test.tsx checks the
TypeScript against it. It also prints the seed scan that picked the two training designs.

    .venv/bin/python -I scripts/data/generalize/regularization_reference.py

Deterministic: no other randomness, so a rerun writes the same file.
"""

import json
import math
import os

import numpy as np

# ── the engine's random numbers ──────────────────────────────────────────────────────────────────────────────
M32 = 0xFFFFFFFF


def i32(x):
    x &= M32
    return x - 0x100000000 if x >= 0x80000000 else x


def imul(a, b):
    return i32((a & M32) * (b & M32))


class Rng:
    def __init__(self, seed):
        z = i32(seed) + 0x9E3779B9
        z = imul(i32(z) ^ ((z & M32) >> 16), 0x85EBCA6B)
        z = imul(z ^ ((z & M32) >> 13), 0xC2B2AE35)
        self.state = (z ^ ((z & M32) >> 16)) & M32
        self.spare = None

    def next(self):
        self.state = i32(self.state + 0x6D2B79F5)
        t = self.state
        t = imul(t ^ ((t & M32) >> 15), t | 1)
        t = i32(t ^ i32(t + imul(t ^ ((t & M32) >> 7), t | 61)))
        return ((t ^ ((t & M32) >> 14)) & M32) / 4294967296

    def uniform(self, lo=0.0, hi=1.0):
        return lo + (hi - lo) * self.next()

    def normal(self, mean=0.0, std=1.0):
        if self.spare is not None:
            s = self.spare
            self.spare = None
            return mean + std * s
        u = 0.0
        while u == 0.0:
            u = self.next()
        v = self.next()
        r = math.sqrt(-2 * math.log(u))
        self.spare = r * math.sin(2 * math.pi * v)
        return mean + std * r * math.cos(2 * math.pi * v)


# ── the model (same definitions as regularization.ts) ──────────────────────────────────────────────────────
NOISE = 0.3
P_MAX = 400
TERMS = [(1, "sin", 0.9), (1, "cos", 0.3), (2, "sin", 0.45), (3, "cos", 0.2), (4, "sin", 0.12), (6, "cos", 0.06)]
P_STOPS = list(range(1, 26)) + [27, 30, 33, 36, 38, 39, 40, 41, 42, 44, 47, 50, 55, 60, 70, 80, 100, 120, 150, 200, 250, 300, 400]
LAMBDAS = [0, 1e-5, 1e-4, 1e-3, 1e-2, 0.1, 1, 10]
DATA_SEEDS = list(range(100, 120))
ZERO_EIG = 1e-11


def k_of(j):
    return 0 if j == 0 else (j + 1) // 2


def feature(j, x):
    if j == 0:
        return np.ones_like(x)
    k = k_of(j)
    return (np.sin if j % 2 == 1 else np.cos)(k * np.pi * x) / k


def true_curve(x):
    return sum(a * (np.sin if kind == "sin" else np.cos)(k * np.pi * x) for k, kind, a in TERMS)


def design_x(n, seed):
    r = Rng(seed)
    h = 2 / n
    return np.sort(np.array([min(1.0, max(-1.0, -1 + (i + 0.5 + r.uniform(-1, 1)) * h)) for i in range(n)]))


def draw_y(x, seed):
    r = Rng(seed)
    return np.array([true_curve(xi) + r.normal(0, NOISE) for xi in x])


def features(x, p):
    return np.stack([feature(j, x) for j in range(p)], 1)


def fit(x, y, p, lam):
    """Weights by a route independent of the lesson's: lstsq (minimum-norm) for λ = 0, the primal normal equations otherwise."""
    F = features(x, p)
    n = len(x)
    if lam == 0:
        c, *_ = np.linalg.lstsq(F, y, rcond=math.sqrt(ZERO_EIG))
        return c
    return np.linalg.solve(F.T @ F + n * lam * np.eye(p), F.T @ y)


# dense integration for the test error: E_x over x uniform on [−1, 1], Gauss–Legendre on 64 panels
_nodes, _weights = np.polynomial.legendre.leggauss(16)
_edges = np.linspace(-1, 1, 65)
QX = np.concatenate([(a + b) / 2 + (b - a) / 2 * _nodes for a, b in zip(_edges[:-1], _edges[1:])])
QW = np.concatenate([(b - a) / 2 * _weights for a, b in zip(_edges[:-1], _edges[1:])]) / 2  # / 2: the mean over [−1, 1]
FQ = features(QX, P_MAX)
TQ = true_curve(QX)


def test_error(c):
    pred = FQ[:, : len(c)] @ c
    return NOISE**2 + float(QW @ (pred - TQ) ** 2)


def train_error(x, y, c):
    return float(np.mean((features(x, len(c)) @ c - y) ** 2))


def expected(x, p, lam):
    """Bias², variance and the averaged test error, through the smoother matrix: ŷ weights = S y."""
    F = features(x, p)
    n = len(x)
    if lam == 0:
        # the same cut as the lesson's: eigenvalues of ΦΦᵀ below ZERO_EIG × the largest count as zero, i.e. singular
        # values of Φ below √ZERO_EIG × the largest (only matters for the extreme designs in the seed scan)
        S = np.linalg.pinv(F, rcond=math.sqrt(ZERO_EIG))
    else:
        S = np.linalg.solve(F.T @ F + n * lam * np.eye(p), F.T)
    mean_c = S @ true_curve(x)
    pred = FQ[:, :p] @ mean_c
    bias2 = float(QW @ (pred - TQ) ** 2)
    rows = FQ[:, :p] @ S  # each quadrature point's prediction as a function of y
    variance = NOISE**2 * float(QW @ np.sum(rows**2, 1))
    return bias2, variance, NOISE**2 + bias2 + variance


def expected_peak(n, seed):
    """The averaged test error at p = n over the bottom of the U below it, the peak itself, and where the
    averaged test error is highest among the stops up to 2n."""
    x = design_x(n, seed)
    curve = {p: expected(x, p, 0)[2] for p in P_STOPS if p <= 2 * n}
    under = min(v for p, v in curve.items() if p < n)
    top = max(curve, key=curve.get)
    return curve[n] / under, curve[n], top


def main():
    out = {}
    # the seed scan behind DESIGN_SEEDS
    scan = {}
    for n in (20, 40):
        seeds = list(range(100 * n, 100 * n + 60))
        res = {s: expected_peak(n, s) for s in seeds}
        ratios = {s: r[0] for s, r in res.items()}
        med = float(np.median(list(ratios.values())))
        chosen = min(seeds, key=lambda s: abs(math.log(ratios[s] / med)))
        q = np.percentile(list(ratios.values()), [10, 25, 50, 75, 90])
        qp = np.percentile([r[1] for r in res.values()], [10, 50, 90])
        tops = sorted(r[2] for r in res.values())
        near = sum(abs(t - n) <= 2 for t in tops)
        scan[str(n)] = {
            "median": med,
            "quantiles": [float(v) for v in q],
            "peakQuantiles": [float(v) for v in qp],
            "topWithin2": near,
            "tops": tops,
            "chosen": chosen,
            "chosenRatio": ratios[chosen],
        }
        print(f"n = {n}: peak / bottom of the U over 60 seeds, quantiles 10/25/50/75/90 = {np.round(q, 1)}; chosen seed {chosen} ({ratios[chosen]:.1f})")
        print(f"        the peak itself, quantiles 10/50/90 = {np.round(qp, 2)}; highest point within 2 of n for {near} of 60 seeds (all: {tops})")
    out["scan"] = scan

    designs = {n: design_x(n, scan[str(n)]["chosen"]) for n in (20, 40)}
    out["x"] = {str(n): designs[n].tolist() for n in (20, 40)}

    # your data: the first noise draw, every stop, every λ
    yours = {}
    for n in (20, 40):
        x = designs[n]
        y = draw_y(x, DATA_SEEDS[0])
        rows = []
        for lam in LAMBDAS:
            for p in P_STOPS:
                c = fit(x, y, p, lam)
                rows.append({"n": n, "p": p, "lambda": lam, "test": test_error(c), "train": train_error(x, y, c), "norm2": float(c @ c)})
        yours[str(n)] = {"y": y.tolist(), "fits": rows}
    out["yours"] = yours

    # bias and variance on the 20-point design
    x = designs[20]
    exp = []
    for lam in (0, 1e-3, 1e-2, 1):
        for p in P_STOPS:
            b, v, t = expected(x, p, lam)
            exp.append({"p": p, "lambda": lam, "bias2": b, "variance": v, "test": t})
    out["expected20"] = exp
    exp40 = []
    for p in P_STOPS:
        b, v, t = expected(designs[40], p, 0)
        exp40.append({"p": p, "lambda": 0, "bias2": b, "variance": v, "test": t})
    out["expected40"] = exp40

    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "regularization_reference.json")
    with open(path, "w") as f:
        json.dump(out, f, indent=1)
        f.write("\n")
    print("wrote", path)


if __name__ == "__main__":
    main()
