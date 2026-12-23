"""multimodal/vlm: the image encoder of the clip lesson (batch 32), frozen, plus a projector and a tiny causal
language model that read the patch vectors and then a question, and write the answer one character at a time.
Writes public/data/multimodal/vlm.json. Run after clip-train.py:
.venv/bin/python scripts/data/multimodal/vlm-train.py  (CPU, under 3 min)."""
import time
from common import *

STEPS, BATCH, LR, SEED, D = 2000, 64, 4e-3, 1, 48
CHARS = "□。几个？什么颜色形状是一两三四红绿蓝黄圆方块角"
COLORS, SHAPES, COUNT = "红绿蓝黄", ["圆", "方块", "三角"], "一两三四"
QUESTIONS = ["几个？", "什么颜色？", "什么形状？", "是什么？"]
LEN = 13  # longest question + answer + 。

def answer(q, c, h, n): return [COUNT[n], COLORS[c], SHAPES[h], f"{COUNT[n]}个{COLORS[c]}色{SHAPES[h]}"][q] + "。"
def ids(s): return [CHARS.index(ch) for ch in s]

class Encoder6(nn.Module):
    """The clip lesson's image encoder, loaded from its file."""
    def __init__(s):
        super().__init__(); s.image = Encoder(6)
        w = next(m for m in json.loads((OUT / "clip.json").read_text())["models"] if m["batch"] == 32)["weights"]
        sd = {k[len("image."):]: torch.from_numpy(np.frombuffer(base64.b64decode(v["data"]), np.float16).astype(np.float32).reshape(v["shape"]).copy()) for k, v in w.items() if k.startswith("image.")}
        s.image.load_state_dict(sd)

class LM(nn.Module):
    def __init__(s):
        super().__init__()
        s.proj = nn.Linear(32, D)
        s.tok = nn.Parameter(torch.randn(len(CHARS), D) * 0.1); s.pos = nn.Parameter(torch.randn(16 + LEN, D) * 0.05)
        s.blocks = nn.ModuleList([Block(D, 4, causal=True) for _ in range(2)]); s.norm = nn.LayerNorm(D); s.head = nn.Linear(D, len(CHARS))
    def forward(s, feats, t):
        h = torch.cat([s.proj(feats), s.tok[t]], 1) + s.pos[:16 + t.shape[1]]
        for b in s.blocks: h = b(h)
        return s.head(s.norm(h))

torch.manual_seed(SEED)
enc = Encoder6().eval()
data = load_set()
with torch.no_grad():
    feats = {k: torch.cat([enc.image(b) for b in data[k][0].split(512)]) for k in data}
texts = {}  # (question, class) → ids, and where the answer starts
for q, question in enumerate(QUESTIONS):
    for c in range(4):
        for h in range(3):
            for n in range(4):
                texts[(q, c, h, n)] = ids((question + answer(q, c, h, n)).ljust(LEN, "□"))
TEXT = torch.tensor([[[[texts[(q, c, h, n)] for n in range(4)] for h in range(3)] for c in range(4)] for q in range(4)])
START = torch.tensor([len(q) for q in QUESTIONS])

def batch_of(name, i, q):
    y = data[name][1][i]
    t = TEXT[q, y[:, 0], y[:, 1], y[:, 2]]
    at = torch.arange(LEN)
    # score the characters of the answer and its full stop only: position 16 + k − 1 predicts character k
    want = torch.where((at >= START[q][:, None]) & (t != 0), t, -100)
    return feats[name][i], t, want

def loss_of(m, f, t, want):
    z = m(f, t)[:, 15:15 + LEN]
    return F.cross_entropy(z.reshape(-1, len(CHARS)), want.reshape(-1), ignore_index=-100)

m = LM()
opt = torch.optim.AdamW(m.parameters(), lr=LR, weight_decay=0.05)
sch = torch.optim.lr_scheduler.OneCycleLR(opt, LR, total_steps=STEPS, pct_start=0.15)
g = torch.Generator().manual_seed(SEED)
start = time.time()
for step in range(STEPS):
    i = torch.randint(0, len(data["train"][0]), (BATCH,), generator=g); q = torch.randint(0, 4, (BATCH,), generator=g)
    loss = loss_of(m, *batch_of("train", i, q))
    opt.zero_grad(); loss.backward(); opt.step(); sch.step()
half(m)

@torch.no_grad()
def score(name, blind=False):
    """Share of pictures whose whole answer is right, per question. `blind`: the picture is swapped for another one."""
    n = len(data[name][0]); i = torch.arange(n)
    out = []
    for q in range(4):
        f, t, want = batch_of(name, i, torch.full((n,), q))
        if blind: f = f.roll(1, 0)
        ok = (m(f, t)[:, 15:15 + LEN].argmax(-1) == want) | (want == -100)
        out.append(round(float(ok.all(1).float().mean()), 3))
    return out

rec = {"seed": SEED, "steps": STEPS, "dim": D, "chars": CHARS, "questions": QUESTIONS, "params": sum(v.numel() for v in m.parameters()),
       "encoderParams": sum(v.numel() for v in enc.parameters()), "test": score("test"), "held": score("held"), "swapped": score("test", True), "weights": pack(m)}
print({k: rec[k] for k in ("params", "encoderParams", "test", "held", "swapped")}, round(time.time() - start))
write("vlm.json", rec)
