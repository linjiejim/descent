"""frontier/beyond-attention: the same small model twice, once with softmax attention and once with linear attention
(feature map elu+1, Katharopoulos et al. 2020) at two state sizes, on a look-it-up task: n key/value pairs, then one key asked again.
Each run trains on n drawn from 1..32 and is tested at fixed n. Test strings are never trained on.
Run one kind and seed at a time:  .venv/bin/python scripts/data/frontier/beyond-attention-train.py <soft|linear4|linear16> <seed> [steps]
then join:                        .venv/bin/python scripts/data/frontier/beyond-attention-train.py join"""
import json, pathlib, sys, time
import torch, torch.nn as nn, torch.nn.functional as F

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / "public/data/frontier/beyond-attention/runs.json"
TMP = ROOT / ".cache/tmp"
KEYS, VALUES, MAXN, D, H, LAYERS, BATCH, LR, STEPS = 128, 16, 64, 64, 4, 2, 64, 3e-3, 2500
NS = [4, 8, 16, 32, 64]
DIMS = {"soft": D // H, "linear4": 4, "linear16": 16}  # key/query width per head
TESTED, SHOWN = 1000, 3
ASK = VALUES  # the value slot of the last position
torch.set_num_threads(2)

class Layer(nn.Module):
    def __init__(s, kind):
        super().__init__(); s.kind, s.r = kind, DIMS[kind]
        s.n1 = nn.LayerNorm(D); s.qkv = nn.Linear(D, 2 * H * s.r + D); s.o = nn.Linear(D, D)
        s.n2 = nn.LayerNorm(D); s.mlp = nn.Sequential(nn.Linear(D, 4 * D), nn.GELU(), nn.Linear(4 * D, D))
    def forward(s, x):
        b, t, _ = x.shape
        q, k, v = (z.view(b, t, H, -1).transpose(1, 2) for z in s.qkv(s.n1(x)).split([H * s.r, H * s.r, D], -1))
        if s.kind == "soft":
            y = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        else:  # the state after position t is sum(k v^T) and sum(k), of fixed size
            q, k = F.elu(q) + 1, F.elu(k) + 1
            S = torch.cumsum(k[..., :, None] * v[..., None, :], dim=2)
            z = torch.cumsum(k, dim=2)
            y = (q[..., None, :] @ S).squeeze(-2) / ((q * z).sum(-1, keepdim=True) + 1e-6)
        x = x + s.o(y.transpose(1, 2).reshape(b, t, D))
        return x + s.mlp(s.n2(x))

class Net(nn.Module):
    def __init__(s, kind):
        super().__init__(); s.tok = nn.Embedding(KEYS, D); s.val = nn.Embedding(VALUES + 1, D); s.pos = nn.Embedding(MAXN + 1, D)
        for e in (s.tok, s.val, s.pos): nn.init.normal_(e.weight, std=0.1)
        s.layers = nn.ModuleList([Layer(kind) for _ in range(LAYERS)]); s.nf = nn.LayerNorm(D); s.head = nn.Linear(D, VALUES)
    def forward(s, ids):
        x = s.tok(ids[..., 0]) + s.val(ids[..., 1]) + s.pos(torch.arange(ids.shape[1]))
        for l in s.layers: x = l(x)
        return s.head(s.nf(x[:, -1]))

def batch(g, n, size):
    """One row is n pair positions (key, value) and a last position (asked key, ASK): no value."""
    keys = torch.rand(size, KEYS, generator=g).argsort(1)[:, :n]
    vals = torch.randint(0, VALUES, (size, n), generator=g)
    which = torch.randint(0, n, (size,), generator=g)
    rows = torch.arange(size)
    ids = torch.full((size, n + 1, 2), ASK, dtype=torch.long)
    ids[:, :n, 0] = keys; ids[:, :n, 1] = vals
    ids[:, n, 0] = keys[rows, which]
    return ids, vals[rows, which]

def tests():
    g = torch.Generator().manual_seed(99)
    return {n: batch(g, n, TESTED) for n in NS}

def predict(net, ids):  # in pieces, so the widest state fits in memory
    return torch.cat([net(part).argmax(-1) for part in ids.split(100)])

def train(kind, seed, steps):
    held = tests()
    seen = {tuple(r) for n in NS for r in held[n][0].flatten(1).tolist()}
    torch.manual_seed(seed); g = torch.Generator().manual_seed(seed)
    net = Net(kind)
    opt = torch.optim.AdamW(net.parameters(), lr=LR, weight_decay=0.01)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, steps)
    t0 = time.time(); dropped = 0
    for step in range(steps):
        n = int(torch.randint(1, MAXN + 1, (1,), generator=g))
        ids, y = batch(g, n, BATCH)
        if n in held:
            keep = torch.tensor([tuple(r) not in seen for r in ids.flatten(1).tolist()])
            dropped += int((~keep).sum()); ids, y = ids[keep], y[keep]
        loss = F.cross_entropy(net(ids), y)
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
        if step % 500 == 0:
            with torch.no_grad(): acc = [round(float((predict(net, held[n][0]) == held[n][1]).float().mean()), 3) for n in NS]
            print(step, round(loss.item(), 3), acc, round(time.time() - t0, 1), flush=True)
    res = {"kind": kind, "seed": seed, "params": sum(p.numel() for p in net.parameters()), "dropped": dropped, "accuracy": {}, "examples": {}}
    with torch.no_grad():
        for n in NS:
            ids, y = held[n]
            pred = predict(net, ids)
            res["accuracy"][str(n)] = round(float((pred == y).float().mean()), 4)
            res["examples"][str(n)] = pred[:SHOWN].tolist()
    print(res["accuracy"], time.time() - t0)
    (TMP / f"ba-{kind}-{seed}.json").write_text(json.dumps(res))

if sys.argv[1] == "join":
    held = tests()
    out = {"keys": KEYS, "values": VALUES, "maxPairs": MAXN, "width": D, "heads": H, "layers": LAYERS, "batch": BATCH, "lr": LR, "tested": TESTED, "ns": NS, "keyDims": DIMS,
           "steps": STEPS,
           "tests": {str(n): [{"ids": held[n][0][i].tolist(), "answer": int(held[n][1][i])} for i in range(SHOWN)] for n in NS},
           "runs": [json.loads((TMP / f"ba-{k}-{s}.json").read_text()) for k in DIMS for s in (1, 2)]}
    OUT.write_text(json.dumps(out, separators=(",", ":")))
else:
    STEPS_ARG = int(sys.argv[3]) if len(sys.argv) > 3 else STEPS
    train(sys.argv[1], int(sys.argv[2]), STEPS_ARG)
