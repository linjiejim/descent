"""multimodal/vit: tiny Vision Transformers on the chapter's pictures, naming colour, shape, count, and which of the four
quarters hold something (the one question that needs to know where a patch came from).
Four patch sizes, each with and without position vectors. Writes public/data/multimodal/vit.json.
Run: node scripts/data/multimodal/export-set.ts && .venv/bin/python scripts/data/multimodal/vit-train.py  (CPU, under 3 min)."""
import time
from common import *

STEPS, BATCH, LR, SEED = 1200, 64, 4e-3, 1

class ViT(nn.Module):
    def __init__(s, p, pos):
        super().__init__()
        s.enc = Encoder(p, pos=pos); s.head = nn.Linear(32, 15)  # 4 colours, 3 shapes, 4 counts, 4 quarters
    def forward(s, x): return s.head(s.enc(x).mean(1))

def quarters(x):
    """[B, 4]: is there anything in the top-left, top-right, bottom-left, bottom-right quarter?"""
    s = x.reshape(len(x), 2, 12, 2, 12, 3).amax(dim=(2, 4, 5))  # noise stays under 0.05
    return (s.reshape(len(x), 4) > 0.15).float()

def loss_of(z, x, y):
    return (F.cross_entropy(z[:, :4], y[:, 0]) + F.cross_entropy(z[:, 4:7], y[:, 1]) + F.cross_entropy(z[:, 7:11], y[:, 2])
            + 4 * F.binary_cross_entropy_with_logits(z[:, 11:], quarters(x)))

def shuffled(x, p):
    """The same pictures with their patches in one fixed random order."""
    n = SIDE // p
    order = torch.randperm(n * n, generator=torch.Generator().manual_seed(7))
    P = patches(x, p)[:, order].reshape(len(x), n, n, p, p, 3)
    return P.permute(0, 1, 3, 2, 4, 5).reshape(x.shape)

@torch.no_grad()
def score(m, x, y):
    z = m(x)
    ok = torch.stack([z[:, :4].argmax(1) == y[:, 0], z[:, 4:7].argmax(1) == y[:, 1], z[:, 7:11].argmax(1) == y[:, 2],
                      ((z[:, 11:] > 0).float() == quarters(x)).all(1)], 1)
    return [round(float(v), 3) for v in ok.float().mean(0)]

data = load_set()
x, y = data["train"]
models = []
start = time.time()
for p in (4, 6, 8, 12):
    for pos in (True, False):
        torch.manual_seed(SEED)
        m = ViT(p, pos)
        opt = torch.optim.AdamW(m.parameters(), lr=LR, weight_decay=0.05)
        sch = torch.optim.lr_scheduler.OneCycleLR(opt, LR, total_steps=STEPS, pct_start=0.15)
        g = torch.Generator().manual_seed(SEED)
        for step in range(STEPS):
            i = torch.randint(0, len(x), (BATCH,), generator=g)
            loss = loss_of(m(x[i]), x[i], y[i])
            opt.zero_grad(); loss.backward(); opt.step(); sch.step()
        half(m)
        rec = {"patch": p, "pos": pos, "params": sum(v.numel() for v in m.parameters()), "test": score(m, *data["test"]), "held": score(m, *data["held"]),
               "shuffled": score(m, shuffled(data["test"][0], p), data["test"][1]), "weights": pack(m)}
        models.append(rec)
        print(p, pos, rec["params"], rec["test"], rec["held"], rec["shuffled"], round(time.time() - start), flush=True)
write("vit.json", {"seed": SEED, "steps": STEPS, "batch": BATCH, "models": models})
