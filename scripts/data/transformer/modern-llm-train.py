"""transformer/modern-llm: a tiny character GPT on the Tang quatrains, with four parts swappable
(n = RMSNorm, g = SwiGLU, r = RoPE, m = a mixture of 4 experts, 1 per token): all 16 combinations, seeds 1-3.
Run one seed per call (about two minutes each on CPU):
  .venv/bin/python scripts/data/transformer/modern-llm-train.py 1   (then 2, 3)
Writes public/data/transformer/modern-llm/runs.json."""
import json, sys, random, pathlib, torch, torch.nn as nn, torch.nn.functional as F

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / "public/data/transformer/modern-llm/runs.json"
D, H, L, T, B, STEPS, LR, EXPERTS = 64, 4, 2, 32, 32, 800, 3e-3, 4
torch.set_num_threads(4)

poems = [p[2] for p in json.load(open(ROOT / "public/data/corpus/tang-wujue.json", encoding="utf8"))["poems"]]
random.Random(0).shuffle(poems)
n_val = len(poems) // 10
chars = sorted(set("".join(poems)) | {"\n"})
ix = {c: i for i, c in enumerate(chars)}
V = len(chars)
enc = lambda ps: torch.tensor([ix[c] for c in "\n" + "\n".join(ps) + "\n"])
train, val = enc(poems[n_val:]), enc(poems[:n_val])

class RMSNorm(nn.Module):
    def __init__(s): super().__init__(); s.g = nn.Parameter(torch.ones(D))
    def forward(s, x): return x / (x.pow(2).mean(-1, keepdim=True) + 1e-5).sqrt() * s.g

def rope(x):  # [B, H, T, D/H]: turn each pair of numbers by an angle that grows with the position
    d, t = x.shape[-1], x.shape[-2]
    ang = torch.arange(t)[:, None] * (10000.0 ** (-torch.arange(0, d, 2) / d))
    c, s = ang.cos(), ang.sin()
    a, b = x[..., 0::2], x[..., 1::2]
    return torch.stack([a * c - b * s, a * s + b * c], -1).flatten(-2)

class Dense(nn.Module):
    def __init__(s): super().__init__(); s.a = nn.Linear(D, 4 * D); s.b = nn.Linear(4 * D, D)
    def forward(s, x): return s.b(F.gelu(s.a(x), approximate="tanh"))

class SwiGLU(nn.Module):
    def __init__(s):
        super().__init__(); h = round(8 * D / 3); s.a = nn.Linear(D, h); s.gate = nn.Linear(D, h); s.b = nn.Linear(h, D)
    def forward(s, x): return s.b(s.a(x) * F.silu(s.gate(x)))

class MoE(nn.Module):
    """One expert per token, picked by a small router; its share is scaled by the router's probability."""
    def __init__(s, make):
        super().__init__(); s.router = nn.Linear(D, EXPERTS, bias=False); s.experts = nn.ModuleList([make() for _ in range(EXPERTS)])
    def forward(s, x):
        flat = x.reshape(-1, D)
        p = s.router(flat).softmax(-1)
        top, who = p.max(-1)
        out = torch.zeros_like(flat)
        for i, e in enumerate(s.experts):
            at = (who == i).nonzero(as_tuple=True)[0]
            if len(at):
                # straight-through: the value is the expert's, the gradient also reaches the router
                out = out.index_add(0, at, e(flat[at]) * (1 + top[at] - top[at].detach())[:, None])
        return out.view_as(x)

class Block(nn.Module):
    def __init__(s, o):
        super().__init__()
        norm = RMSNorm if "n" in o else (lambda: nn.LayerNorm(D))
        make = SwiGLU if "g" in o else Dense
        s.n1, s.n2 = norm(), norm(); s.qkv = nn.Linear(D, 3 * D); s.proj = nn.Linear(D, D)
        s.mlp = MoE(make) if "m" in o else make(); s.rope = "r" in o
    def forward(s, x):
        b, t, _ = x.shape
        q, k, v = s.qkv(s.n1(x)).view(b, t, 3, H, D // H).permute(2, 0, 3, 1, 4)
        if s.rope: q, k = rope(q), rope(k)
        sc = (q @ k.transpose(-1, -2)) / (D // H) ** 0.5
        sc = sc.masked_fill(~torch.ones(t, t).bool().tril(), float("-inf"))
        x = x + s.proj((sc.softmax(-1) @ v).transpose(1, 2).reshape(b, t, D))
        return x + s.mlp(s.n2(x))

class GPT(nn.Module):
    def __init__(s, o):
        super().__init__(); s.tok = nn.Embedding(V, D)
        s.pos = None if "r" in o else nn.Embedding(T, D)
        s.blocks = nn.ModuleList([Block(o) for _ in range(L)])
        s.nf = RMSNorm() if "n" in o else nn.LayerNorm(D)
        for m in s.modules():  # nanoGPT's initialisation
            if isinstance(m, (nn.Linear, nn.Embedding)):
                nn.init.normal_(m.weight, std=0.02)
                if isinstance(m, nn.Linear) and m.bias is not None: nn.init.zeros_(m.bias)
    def forward(s, ids):
        x = s.tok(ids)
        if s.pos is not None: x = x + s.pos(torch.arange(ids.shape[1]))
        for b in s.blocks: x = b(x)
        return s.nf(x) @ s.tok.weight.T

@torch.no_grad()
def val_loss(net):
    n = (len(val) - 1) // T
    x = val[: n * T].view(n, T); y = val[1 : n * T + 1].view(n, T)
    return sum(float(F.cross_entropy(net(x[i : i + 64]).reshape(-1, V), y[i : i + 64].reshape(-1), reduction="sum")) for i in range(0, n, 64)) / y.numel()

seed = int(sys.argv[1])
done = json.loads(OUT.read_text()) if OUT.exists() else {"vocab": V, "width": D, "layers": L, "heads": H, "context": T, "batch": B, "steps": STEPS, "experts": EXPERTS, "valPoems": n_val, "trainPoems": len(poems) - n_val, "combos": {}}
for bits in range(16):
    o = "".join(c for i, c in enumerate("ngrm") if bits >> i & 1)
    torch.manual_seed(seed); g = torch.Generator().manual_seed(1000 + seed)  # every combination sees the same batches
    net = GPT(o)
    opt = torch.optim.AdamW([{"params": [p for p in net.parameters() if p.dim() > 1], "weight_decay": 0.1}, {"params": [p for p in net.parameters() if p.dim() < 2], "weight_decay": 0.0}], lr=LR, betas=(0.9, 0.99))
    for step in range(STEPS):
        i = torch.randint(0, len(train) - T - 1, (B,), generator=g)[:, None] + torch.arange(T)
        loss = F.cross_entropy(net(train[i]).reshape(-1, V), train[i + 1].reshape(-1))
        opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step()
    r = done["combos"].setdefault(o or "base", {"params": sum(p.numel() for p in net.parameters()), "val": {}})
    r["val"][str(seed)] = round(val_loss(net), 4)
    print(seed, o or "base", r["params"], r["val"][str(seed)], flush=True)
    OUT.write_text(json.dumps(done, ensure_ascii=False, separators=(",", ":")))
