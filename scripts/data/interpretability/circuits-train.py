"""The tiny model of interpretability/circuits: a 2-block GPT (the engine's layout) that has only ever seen strings in
which a run of 4 to 8 different characters comes back a second time, after 0 to 3 other characters. How far back the
first copy is changes from string to string, so copying by position alone does not work.

  .venv/bin/python scripts/data/interpretability/circuits-train.py .cache/tmp/circuits.bin
  node scripts/data/interpretability/circuits-export.ts .cache/tmp/circuits.bin
"""
import sys, numpy as np, torch, torch.nn as nn, torch.nn.functional as F

V, T, C, H, L, STEPS, BATCH, SEED = 20, 16, 64, 4, 2, 12000, 64, 1
torch.manual_seed(SEED); torch.set_num_threads(4)

class Block(nn.Module):
    def __init__(s):
        super().__init__()
        s.ln_1 = nn.LayerNorm(C); s.c_attn = nn.Linear(C, 3 * C); s.c_proj = nn.Linear(C, C)
        s.ln_2 = nn.LayerNorm(C); s.c_fc = nn.Linear(C, 4 * C); s.m_proj = nn.Linear(4 * C, C)
    def forward(s, x):
        B, n, _ = x.shape
        q, k, v = (t.view(B, n, H, C // H).transpose(1, 2) for t in s.c_attn(s.ln_1(x)).split(C, 2))
        y = F.scaled_dot_product_attention(q, k, v, is_causal=True).transpose(1, 2).reshape(B, n, C)
        x = x + s.c_proj(y)
        return x + s.m_proj(F.gelu(s.c_fc(s.ln_2(x)), approximate="tanh"))

class GPT(nn.Module):
    def __init__(s):
        super().__init__()
        s.wte = nn.Embedding(V, C); s.wpe = nn.Embedding(T, C); s.h = nn.ModuleList([Block() for _ in range(L)]); s.ln_f = nn.LayerNorm(C)
        for p in s.parameters():
            if p.dim() == 2: nn.init.normal_(p, 0, 0.02)
        for m in s.modules():
            if isinstance(m, nn.Linear): nn.init.zeros_(m.bias)
    def forward(s, i):
        x = s.wte(i) + s.wpe.weight[: i.shape[1]]
        for b in s.h: x = b(x)
        return s.ln_f(x) @ s.wte.weight.t()

rng = np.random.default_rng(SEED)
def batch(n):
    """strings of T, and which next-character targets can be read off the first copy"""
    xs, ok = np.zeros((n, T), np.int64), np.zeros((n, T - 1), bool)
    for i in range(n):
        k, gap = int(rng.integers(4, 9)), int(rng.integers(0, 4))
        chars = rng.permutation(V)
        run, filler = chars[:k], chars[k : k + gap]
        s = np.concatenate([run, filler, run, chars[k + gap :]])[:T]
        xs[i] = s
        ok[i, k + gap : min(T - 1, 2 * k + gap - 1)] = True  # from the 1st character of the second copy to the one before its last
    return torch.from_numpy(xs), torch.from_numpy(ok)

model = GPT()
opt = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=0.05, betas=(0.9, 0.99))
for step in range(1, STEPS + 1):
    x, _ = batch(BATCH)
    loss = F.cross_entropy(model(x[:, :-1]).reshape(-1, V), x[:, 1:].reshape(-1))
    opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(), 1); opt.step()
    if step % 1000 == 0:
        with torch.no_grad():
            y, ok = batch(512); p = model(y[:, :-1]).softmax(-1)
            right = p.gather(2, y[:, 1:, None]).squeeze(2)
            print(step, round(loss.item(), 3), "copying", round(right[ok].mean().item(), 3), "other", round(right[~ok].mean().item(), 3), flush=True)

names = {"wte.weight": "transformer.wte.weight", "wpe.weight": "transformer.wpe.weight", "ln_f.weight": "transformer.ln_f.weight", "ln_f.bias": "transformer.ln_f.bias"}
for l in range(L):
    for a, b in [("ln_1", "ln_1"), ("c_attn", "attn.c_attn"), ("c_proj", "attn.c_proj"), ("ln_2", "ln_2"), ("c_fc", "mlp.c_fc"), ("m_proj", "mlp.c_proj")]:
        for part in ("weight", "bias"):
            names[f"h.{l}.{a}.{part}"] = f"transformer.h.{l}.{b}.{part}"
sd = model.state_dict()
with open(sys.argv[1], "wb") as f:
    for ours, theirs in names.items():
        a = sd[ours].numpy().astype("<f4")
        head = f"{theirs} {a.size}\n".encode()
        f.write(head); f.write(a.tobytes())
