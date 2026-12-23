"""transformer/efficient-attention: fetch a symbol from far back through sliding-window attention.
24 positions: the first is the one to remember (1 of 8), then filler, the last asks for it. One run per
(window, layers); window counts the position itself. Writes public/data/transformer/efficient-attention/runs.json.
Run: .venv/bin/python scripts/data/transformer/efficient-attention-train.py  (CPU, about two minutes)."""
import json, pathlib, torch, torch.nn as nn, torch.nn.functional as F

OUT = pathlib.Path(__file__).resolve().parents[3] / "public/data/transformer/efficient-attention/runs.json"
N, KEYS, FILL, D, H, BATCH, STEPS, LR = 24, 8, 8, 32, 4, 64, 800, 5e-3
V = KEYS + FILL + 1  # keys, filler, the question mark
torch.set_num_threads(2)

class Layer(nn.Module):
    def __init__(s):
        super().__init__(); s.n1 = nn.LayerNorm(D); s.qkv = nn.Linear(D, 3 * D); s.o = nn.Linear(D, D)
        s.n2 = nn.LayerNorm(D); s.mlp = nn.Sequential(nn.Linear(D, 4 * D), nn.GELU(), nn.Linear(4 * D, D))
    def forward(s, x, mask):
        b, t, _ = x.shape
        q, k, v = s.qkv(s.n1(x)).view(b, t, 3, H, D // H).permute(2, 0, 3, 1, 4)
        a = (q @ k.transpose(-1, -2) / (D // H) ** 0.5).masked_fill(~mask, float("-inf")).softmax(-1)
        x = x + s.o((a @ v).transpose(1, 2).reshape(b, t, D))
        return x + s.mlp(s.n2(x))

class Net(nn.Module):
    def __init__(s, layers):
        super().__init__(); s.tok = nn.Embedding(V, D); s.pos = nn.Embedding(N, D)
        for e in (s.tok, s.pos): nn.init.normal_(e.weight, std=0.05)
        s.layers = nn.ModuleList([Layer() for _ in range(layers)]); s.nf = nn.LayerNorm(D); s.head = nn.Linear(D, KEYS)
    def forward(s, ids, w):
        i = torch.arange(N); d = i[:, None] - i[None, :]
        mask = (d >= 0) & (d < w)
        x = s.tok(ids) + s.pos(i)
        for l in s.layers: x = l(x, mask)
        return s.head(s.nf(x[:, -1]))

def batch(g, n):
    ids = torch.randint(KEYS, KEYS + FILL, (n, N), generator=g)
    key = torch.randint(0, KEYS, (n,), generator=g)
    ids[:, 0] = key; ids[:, -1] = V - 1
    return ids, key

test_ids, test_key = batch(torch.Generator().manual_seed(99), 2000)
result = {"positions": N, "keys": KEYS, "width": D, "heads": H, "steps": STEPS, "batch": BATCH, "seed": 1, "tested": 2000, "runs": []}
for layers in (1, 2, 3):
    for w in (4, 8, 13, 24):
        torch.manual_seed(1); g = torch.Generator().manual_seed(1); net = Net(layers)
        opt = torch.optim.AdamW(net.parameters(), lr=LR, weight_decay=0.01)
        for step in range(STEPS):
            ids, key = batch(g, BATCH)
            loss = F.cross_entropy(net(ids, w), key)
            opt.zero_grad(); loss.backward(); opt.step()
        with torch.no_grad(): acc = float((net(test_ids, w).argmax(-1) == test_key).float().mean())
        result["runs"].append({"window": w, "layers": layers, "accuracy": round(acc, 4)})
        print(layers, w, acc, flush=True)
OUT.write_text(json.dumps(result, separators=(",", ":")))
