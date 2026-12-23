"""multimodal/video-world: a small MLP that sees only where a bouncing ball was in the last two frames and predicts
where it is next. Trained on one step only, inside a range of starting speeds. Writes public/data/multimodal/video.json.
Run: .venv/bin/python scripts/data/multimodal/video-train.py  (CPU, under 3 min)."""
import time
from common import *

G, DT, SUB, R, SEED, STEPS = 1.2, 0.05, 10, 0.05, 1, 6000
SPEED = 0.8  # training: each starting velocity component is within ±SPEED (units per second)

def sim(s, frames):
    """s: [N, 4] x, y, vx, vy in a unit box, y down. Gravity, elastic walls. Returns [N, frames, 2] positions."""
    x, v = s[:, :2].clone(), s[:, 2:].clone()
    g = torch.tensor([0.0, G]); out = [x.clone()]
    h = DT / SUB
    for _ in range(frames - 1):
        for _ in range(SUB):
            x = x + v * h + g * h * h / 2
            v = v + g * h
            low, high = x < R, x > 1 - R
            x = torch.where(low, 2 * R - x, x); x = torch.where(high, 2 * (1 - R) - x, x)
            v = torch.where(low | high, -v, v)
        out.append(x.clone())
    return torch.stack(out, 1)

def starts(n, speed, g):
    u = torch.rand(n, 4, generator=g)
    return torch.cat([0.15 + 0.7 * u[:, :2], (2 * u[:, 2:] - 1) * speed], 1)

class Step(nn.Module):
    """In: the position now and the last move. Out: how the move changes."""
    def __init__(s):
        super().__init__(); s.a = nn.Linear(4, 64); s.b = nn.Linear(64, 64); s.c = nn.Linear(64, 2)
    def forward(s, p, d):
        z = torch.cat([2 * p - 1, d / DT], 1)
        return d + s.c(F.gelu(s.b(F.gelu(s.a(z), approximate="tanh")), approximate="tanh")) * DT

torch.manual_seed(SEED)
g = torch.Generator().manual_seed(SEED)
pos = sim(starts(4000, SPEED, g), 60)
d = pos[:, 1:] - pos[:, :-1]
P, D0, D1 = pos[:, 1:-1].reshape(-1, 2), d[:, :-1].reshape(-1, 2), d[:, 1:].reshape(-1, 2)
m = Step()
opt = torch.optim.AdamW(m.parameters(), lr=6e-3, weight_decay=1e-4)
sch = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, total_steps=STEPS, pct_start=0.1)
start = time.time()
for step in range(STEPS):
    i = torch.randint(0, len(P), (512,), generator=g)
    loss = F.mse_loss(m(P[i], D0[i]) / DT, D1[i] / DT)
    opt.zero_grad(); loss.backward(); opt.step(); sch.step()
half(m)

@torch.no_grad()
def rollout(s, frames):
    true = sim(s, frames)
    p, dd = true[:, 1], true[:, 1] - true[:, 0]
    out = [true[:, 0], true[:, 1]]
    for _ in range(frames - 2):
        dd = m(p, dd); p = p + dd; out.append(p)
    return true, torch.stack(out, 1)

def errors(speed, seed):
    s = starts(500, speed, torch.Generator().manual_seed(seed))
    true, pred = rollout(s, 101)
    e = (pred - true).norm(dim=2)
    return {f"f{k}": round(float(e[:, k].median()), 4) for k in (2, 10, 20, 40, 100)}

rec = {"seed": SEED, "steps": STEPS, "g": G, "dt": DT, "substeps": SUB, "radius": R, "speed": SPEED, "params": sum(v.numel() for v in m.parameters()),
       "inside": errors(SPEED, 11), "faster": errors(2 * SPEED, 12), "weights": pack(m)}
print({k: rec[k] for k in ("params", "inside", "faster")}, round(time.time() - start))
write("video.json", rec)
