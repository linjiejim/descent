"""multimodal/clip: an image encoder and a text encoder trained only to pick each picture's caption out of a batch
(both directions, one temperature). Writes public/data/multimodal/clip.json.
Run: node scripts/data/multimodal/export-set.ts && .venv/bin/python scripts/data/multimodal/clip-train.py  (CPU, under 3 min)."""
import time
from common import *

STEPS, BATCH, LR, SEED, DIM, LEN = 2500, 32, 3e-3, 1, 16, 6
CHARS = "□一两三四个红绿蓝黄色圆方块三角"
COLORS, SHAPES, COUNT = "红绿蓝黄", ["圆", "方块", "三角"], "一两三四"

def caption(c, h, n): return f"{COUNT[n]}个{COLORS[c]}色{SHAPES[h]}"
def ids(text): return [CHARS.index(ch) for ch in text.ljust(LEN, "□")]
ALL = [(c, h, n) for c in range(4) for h in range(3) for n in range(4)]
TEXT = torch.tensor([ids(caption(*s)) for s in ALL])
def cls(y): return y[:, 0] * 12 + y[:, 1] * 4 + y[:, 2]

class Text(nn.Module):
    def __init__(s):
        super().__init__()
        s.tok = nn.Parameter(torch.randn(len(CHARS), 32) * 0.1); s.pos = nn.Parameter(torch.randn(LEN, 32) * 0.1)
        s.blocks = nn.ModuleList([Block(32, 4)]); s.norm = nn.LayerNorm(32)
    def forward(s, t):
        h = s.tok[t] + s.pos
        for b in s.blocks: h = b(h)
        return s.norm(h).mean(1)

class Clip(nn.Module):
    def __init__(s):
        super().__init__()
        s.image = Encoder(6); s.image_out = nn.Linear(32, DIM)
        s.text = Text(); s.text_out = nn.Linear(32, DIM)
        s.scale = nn.Parameter(torch.tensor(2.3))
    def img(s, x): return F.normalize(s.image_out(s.image(x).mean(1)), dim=1)
    def txt(s, t): return F.normalize(s.text_out(s.text(t)), dim=1)

data = load_set()
x, y = data["train"]
by_class = [torch.nonzero(cls(y) == k).flatten() for k in range(48)]
seen = torch.tensor([k for k in range(48) if len(by_class[k])])

def train(batch, seed=SEED):
    torch.manual_seed(seed)
    m = Clip()
    opt = torch.optim.AdamW(m.parameters(), lr=LR, weight_decay=0.05)
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, LR, total_steps=STEPS, pct_start=0.15)
    g = torch.Generator().manual_seed(seed)
    target = torch.arange(batch)
    for step in range(STEPS):
        # one picture each of `batch` different captions, so no caption in a batch is right for two pictures
        ks = seen[torch.randperm(len(seen), generator=g)[:batch]]
        i = torch.stack([by_class[k][torch.randint(0, len(by_class[k]), (1,), generator=g)[0]] for k in ks])
        z = m.scale.clamp(max=4.6).exp() * m.img(x[i]) @ m.txt(TEXT[ks]).T
        loss = (F.cross_entropy(z, target) + F.cross_entropy(z.T, target)) / 2
        opt.zero_grad(); loss.backward(); opt.step(); sch.step()
    half(m)
    return m

@torch.no_grad()
def score(m, x, y):
    """Share of pictures whose own caption comes first of all 48."""
    return round(float(((m.img(x) @ m.txt(TEXT).T).argmax(1) == cls(y)).float().mean()), 3)

start = time.time()
models = []
for batch in (2, 8, 32):
    m = train(batch)
    rec = {"batch": batch, "scale": round(float(m.scale.detach().clamp(max=4.6).exp()), 2), "test": score(m, *data["test"]), "held": score(m, *data["held"])}
    print(rec, round(time.time() - start), flush=True)
    # two more seeds, scores only: how much of the gap is luck
    rec["seeds"] = [rec["test"]] + [score(train(batch, k), *data["test"]) for k in (2, 3)]
    print(rec["seeds"], flush=True)
    models.append({**rec, "weights": pack(m)})
write("clip.json", {"seed": SEED, "steps": STEPS, "dim": DIM, "length": LEN, "chars": CHARS, "models": models})
