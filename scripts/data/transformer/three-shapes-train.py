"""transformer/three-shapes: three tiny Transformers (encoder-only, decoder-only, encoder-decoder) trained on one
task, writing six symbols backwards. Writes public/data/transformer/three-shapes/runs.json.
Run: .venv/bin/python scripts/data/transformer/three-shapes-train.py  (CPU, about a minute)."""
import json, random, pathlib, torch, torch.nn as nn, torch.nn.functional as F

CHARS = "山水月风花云日夜春江"
V, N, SEP, D, H = 10, 6, 10, 32, 4
STEPS, BATCH, LR = 1500, 64, 3e-3
torch.set_num_threads(2)
OUT = pathlib.Path(__file__).resolve().parents[3] / "public/data/transformer/three-shapes/runs.json"

class Attn(nn.Module):
    def __init__(s):
        super().__init__(); s.q = nn.Linear(D, D); s.kv = nn.Linear(D, 2 * D); s.o = nn.Linear(D, D)
    def forward(s, x, mem, causal):
        B, T, _ = x.shape; S = mem.shape[1]
        q = s.q(x).view(B, T, H, D // H).transpose(1, 2)
        k, v = s.kv(mem).view(B, S, 2, H, D // H).permute(2, 0, 3, 1, 4)
        sc = q @ k.transpose(-1, -2) / (D // H) ** 0.5
        if causal: sc = sc.masked_fill(~torch.ones(T, S).bool().tril(), float("-inf"))
        a = sc.softmax(-1)
        return s.o((a @ v).transpose(1, 2).reshape(B, T, D)), a.mean(1)

class Layer(nn.Module):
    def __init__(s, cross):
        super().__init__(); s.n1 = nn.LayerNorm(D); s.a = Attn(); s.n2 = nn.LayerNorm(D)
        s.mlp = nn.Sequential(nn.Linear(D, 4 * D), nn.GELU(), nn.Linear(4 * D, D))
        s.cross = cross
        if cross: s.nc = nn.LayerNorm(D); s.c = Attn()
    def forward(s, x, causal, mem=None):
        h = s.n1(x); o, w = s.a(h, h, causal); x = x + o; wc = None
        if s.cross:
            o, wc = s.c(s.nc(x), mem, False); x = x + o
        return x + s.mlp(s.n2(x)), w, wc

class Net(nn.Module):
    def __init__(s, kind):
        super().__init__(); s.kind = kind
        s.tok = nn.Embedding(V + 1, D); s.pos = nn.Embedding(2 * N + 1, D)
        for e in (s.tok, s.pos): nn.init.normal_(e.weight, std=0.05)
        if kind == "both": s.enc = nn.ModuleList([Layer(False)]); s.dec = nn.ModuleList([Layer(True)]); s.ne = nn.LayerNorm(D)
        else: s.layers = nn.ModuleList([Layer(False), Layer(False)])
        s.nf = nn.LayerNorm(D); s.head = nn.Linear(D, V)
    def emb(s, ids): return s.tok(ids) + s.pos(torch.arange(ids.shape[1]))
    def forward(s, src, out):
        """out: the answer written so far, starting with SEP. Returns logits of the answer positions and the maps."""
        maps = []
        if s.kind == "enc":
            x = s.emb(src)
            for l in s.layers:
                x, w, _ = l(x, False); maps.append({"self": w})
            return s.head(s.nf(x)), maps
        if s.kind == "dec":
            x = s.emb(torch.cat([src, out], 1))
            for l in s.layers:
                x, w, _ = l(x, True); maps.append({"self": w})
            return s.head(s.nf(x[:, N:])), maps
        m = s.emb(src)
        for l in s.enc:
            m, w, _ = l(m, False); maps.append({"enc": w})
        m = s.ne(m); x = s.emb(out)
        for l in s.dec:
            x, w, c = l(x, True, m); maps.append({"dec": w, "cross": c})
        return s.head(s.nf(x)), maps

def batch(g, n):
    src = torch.randint(0, V, (n, N), generator=g); tgt = src.flip(1)
    out = torch.cat([torch.full((n, 1), SEP), tgt[:, :-1]], 1)
    return src, tgt, out

@torch.no_grad()
def write(net, src):
    """The answer as the model writes it: all at once (encoder), or one symbol after another."""
    if net.kind == "enc": return net(src, None)[0].argmax(-1)
    out = torch.full((len(src), 1), SEP)
    for _ in range(N):
        nxt = net(src, out)[0][:, -1].argmax(-1, keepdim=True); out = torch.cat([out, nxt], 1)
    return out[:, 1:]

def rnd(t): return [[round(float(v), 2) for v in row] for row in t]

result = {"chars": CHARS, "n": N, "steps": STEPS, "batch": BATCH, "seed": 1, "models": {}, "cases": []}
test_src = torch.randint(0, V, (1000, N), generator=torch.Generator().manual_seed(99))
shown = test_src[:6]
nets = {}
for kind in ("enc", "dec", "both"):
    torch.manual_seed(1); g = torch.Generator().manual_seed(1); net = Net(kind)
    opt = torch.optim.AdamW(net.parameters(), lr=LR, weight_decay=0.01)
    for step in range(STEPS):
        src, tgt, out = batch(g, BATCH)
        loss = F.cross_entropy(net(src, out)[0].reshape(-1, V), tgt.reshape(-1))
        opt.zero_grad(); loss.backward(); opt.step()
    net.eval(); w = write(net, test_src)
    acc = float((w == test_src.flip(1)).all(1).float().mean())
    params = sum(p.numel() for p in net.parameters())
    result["models"][kind] = {"params": params, "accuracy": round(acc, 4), "tested": 1000}
    nets[kind] = net
    print(kind, params, acc, float(loss))
for i, src in enumerate(shown):
    src = src[None]; case = {"input": [int(v) for v in src[0]], "outputs": {}, "maps": {}}
    for kind, net in nets.items():
        w = write(net, src); case["outputs"][kind] = [int(v) for v in w[0]]
        out = torch.cat([torch.full((1, 1), SEP), w[:, :-1]], 1)
        with torch.no_grad(): maps = net(src, out)[1]
        case["maps"][kind] = [{k: rnd(v[0]) for k, v in m.items()} for m in maps]
    result["cases"].append(case)
OUT.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
