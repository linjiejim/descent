"""A small sparse autoencoder on the poem model's residual stream after block 1.

  node scripts/data/interpretability/sae-activations.ts .cache/tmp/sae
  .venv/bin/python scripts/data/interpretability/sae-train.py .cache/tmp/sae

Writes public/data/interpretability/sae/sae.json: the weights (seed 1) and what was measured, including how many
of its features a second run (seed 2) finds again (decoder directions with cosine > 0.9).
"""
import json, sys, pathlib
import numpy as np, torch

ROOT = pathlib.Path(__file__).resolve().parents[3]
FEATURES, L1, STEPS, BATCH, LR = 256, 0.3, 6000, 512, 1e-3
torch.set_num_threads(4)
src = pathlib.Path(sys.argv[1])
load = lambda n: torch.from_numpy(np.fromfile(src / f"{n}.f32", dtype=np.float32).reshape(-1, 64).copy())
train, held = load("train"), load("held")
mean = train.mean(0)
scale = float((train - mean).pow(2).sum(1).mean().sqrt() / 8.0)  # typical length becomes sqrt(64)
norm = lambda x: (x - mean) / scale
X, H = norm(train), norm(held)

def fit(seed):
    g = torch.Generator().manual_seed(seed)
    D = torch.randn(FEATURES, 64, generator=g)
    D /= D.norm(dim=1, keepdim=True)
    W = D.clone().t().contiguous(); b = torch.zeros(FEATURES); c = torch.zeros(64)
    D = D.clone()
    ps = [W.requires_grad_(), b.requires_grad_(), D.requires_grad_(), c.requires_grad_()]
    opt = torch.optim.Adam(ps, lr=LR)
    for step in range(STEPS):
        x = X[torch.randint(len(X), (BATCH,), generator=g)]
        f = torch.relu((x - c) @ W + b)
        rec = f @ D + c
        loss = (rec - x).pow(2).sum(1).mean() + L1 * min(1, step / 1000) * f.sum(1).mean() * 8
        opt.zero_grad(); loss.backward(); opt.step()
        with torch.no_grad():
            D /= D.norm(dim=1, keepdim=True)
    return W.detach(), b.detach(), D.detach(), c.detach()

def measure(p, x):
    W, b, D, c = p
    f = torch.relu((x - c) @ W + b)
    rec = f @ D + c
    fvu = float((rec - x).pow(2).sum() / (x - x.mean(0)).pow(2).sum())
    return f, fvu, float((f > 0).float().sum(1).mean())

one, two = fit(1), fit(2)
f, fvu, l0 = measure(one, H)
ftrain = measure(one, X)[0]
alive = (ftrain > 0).float().sum(0) > 20
cos = one[2] @ two[2].t()
again = (cos.max(1).values > 0.9) & alive
_, fvu2, l02 = measure(two, H)
r = lambda t: [round(float(v), 4) for v in t.flatten()]
out = {
    "features": FEATURES, "l1": L1, "steps": STEPS, "batch": BATCH, "lr": LR, "layer": 1,
    "mean": r(mean), "scale": round(scale, 5),
    "enc": r(one[0].t()), "bias": r(one[1]), "dec": r(one[2]), "center": r(one[3]),
    "heldOut": {"unexplained": round(fvu, 4), "active": round(l0, 2)},
    "alive": int(alive.sum()), "foundAgain": int(again.sum()),
    "seed2": {"unexplained": round(fvu2, 4), "active": round(l02, 2)},
}
dst = ROOT / "public/data/interpretability/sae"
dst.mkdir(parents=True, exist_ok=True)
(dst / "sae.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
print({k: out[k] for k in ("heldOut", "alive", "foundAgain", "seed2")}, "bytes", (dst / "sae.json").stat().st_size)
