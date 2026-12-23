"""Shared by chapter 5.2's training scripts: the picture set (export-set.ts writes it), the small blocks that
src/widgets/multimodal/tiny-net.ts runs again in the browser, and how weights are written (float16, base64)."""
import base64, json, pathlib, numpy as np, torch, torch.nn as nn, torch.nn.functional as F

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / "public/data/multimodal"
SIDE = 24
torch.set_num_threads(3)

def load_set():
    meta = json.loads((ROOT / ".cache/tmp/set.json").read_text())
    raw = np.fromfile(ROOT / ".cache/tmp/set.bin", dtype=np.uint8).reshape(-1, SIDE, SIDE, 3)
    out, at = {}, 0
    for name, specs in meta.items():
        x = torch.from_numpy(raw[at:at + len(specs)].astype(np.float32) / 255); at += len(specs)
        y = torch.tensor(specs)[:, :3].long()
        out[name] = (x, y)
    return out

def patches(x, p):
    """[B, SIDE, SIDE, 3] → [B, (SIDE/p)², p·p·3], patches row by row, pixels row by row inside."""
    B, n = x.shape[0], SIDE // p
    return x.reshape(B, n, p, n, p, 3).permute(0, 1, 3, 2, 4, 5).reshape(B, n * n, p * p * 3)

class Block(nn.Module):
    def __init__(s, D, H, causal=False):
        super().__init__()
        s.H, s.causal = H, causal
        s.n1 = nn.LayerNorm(D); s.qkv = nn.Linear(D, 3 * D); s.o = nn.Linear(D, D)
        s.n2 = nn.LayerNorm(D); s.f1 = nn.Linear(D, 2 * D); s.f2 = nn.Linear(2 * D, D)
    def forward(s, x):
        B, T, D = x.shape
        q, k, v = s.qkv(s.n1(x)).reshape(B, T, 3, s.H, D // s.H).permute(2, 0, 3, 1, 4)
        a = F.scaled_dot_product_attention(q, k, v, is_causal=s.causal)
        x = x + s.o(a.transpose(1, 2).reshape(B, T, D))
        return x + s.f2(F.gelu(s.f1(s.n2(x)), approximate="tanh"))

class Encoder(nn.Module):
    """A tiny Vision Transformer: patch → linear → (+ position) → blocks → norm. Returns one vector per patch."""
    def __init__(s, p, D=32, H=4, L=2, pos=True):
        super().__init__()
        s.p = p
        s.patch = nn.Linear(p * p * 3, D)
        n = (SIDE // p) ** 2
        s.pos = nn.Parameter(torch.randn(n, D) * 0.05) if pos else None
        s.blocks = nn.ModuleList([Block(D, H) for _ in range(L)])
        s.norm = nn.LayerNorm(D)
    def forward(s, x):
        h = s.patch(patches(x, s.p))
        if s.pos is not None: h = h + s.pos
        for b in s.blocks: h = b(h)
        return s.norm(h)

def pack(model):
    """{name: {shape, f16 base64}} of a module's weights."""
    return {k: {"shape": list(v.shape), "data": base64.b64encode(v.detach().numpy().astype(np.float16).tobytes()).decode()} for k, v in model.state_dict().items()}

def half(model):
    """Round the weights to float16 in place, so the numbers measured here are the ones the page computes."""
    with torch.no_grad():
        for p in model.parameters(): p.copy_(torch.from_numpy(p.numpy().astype(np.float16).astype(np.float32)))

def write(name, obj):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    print(name, (OUT / name).stat().st_size)
