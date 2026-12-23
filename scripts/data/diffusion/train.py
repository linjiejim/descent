"""
The diffusion chapter's small models (one set, shared by all five lessons). CPU, seeded, about two minutes.

    /Users/jim/Code/descent/.venv/bin/python scripts/data/diffusion/train.py

2-D point clouds (two moons, a ring), condition = shape or none:
  eps    noise-prediction net, x_t = cos(a) x0 + sin(a) eps, a = u * pi/2
  vel    flow-matching net on straight paths, x_t = (1-t) z + t x1, target x1 - z
  reflow the same net trained again on (z, what `vel` turns z into with 100 Euler steps) pairs
MNIST reduced to 14x14 by 2x2 averaging, pixels in [-1, 1]:
  pixel  clean-image-prediction denoiser (unconditional)
  enc/dec  autoencoder, 16-number latent
  latent noise-prediction denoiser on the standardised latent, condition = digit or none (10% dropped)
  clf    digit classifier, the ruler the guidance lesson scores with (accuracy on the MNIST test set is saved)

Writes src/widgets/diffusion/{points,mnist}-weights.json (int16 per tensor, base64).
"""
import base64, gzip, json, math, pathlib
import numpy as np
import torch
from torch import nn

ROOT = pathlib.Path(__file__).resolve().parents[3]
MNIST = pathlib.Path("/Users/jim/Code/descent/.cache/datasets/mnist")
OUT = ROOT / "src/widgets/diffusion"
torch.manual_seed(7)
torch.set_num_threads(4)
g = torch.Generator().manual_seed(7)


def mlp(*sizes):
    layers = []
    for i in range(len(sizes) - 1):
        layers.append(nn.Linear(sizes[i], sizes[i + 1]))
        if i < len(sizes) - 2:
            layers.append(nn.GELU(approximate="tanh"))
    return nn.Sequential(*layers)


def pack(net):
    out = []
    for m in net:
        if isinstance(m, nn.Linear):
            tensors = {}
            for key, t in (("w", m.weight), ("b", m.bias)):
                a = t.detach().numpy().astype(np.float32)
                scale = float(np.abs(a).max()) / 32767 or 1.0
                q = np.round(a / scale).astype("<i2")
                with torch.no_grad():  # keep the python model equal to what the browser runs
                    t.copy_(torch.from_numpy(q.astype(np.float32) * np.float32(scale)))
                tensors[key] = {"scale": scale, "data": base64.b64encode(q.tobytes()).decode()}
            out.append({"in": m.in_features, "out": m.out_features, **tensors})
    return out


def features(u):
    f = torch.tensor([0.25, 0.5, 1.0, 2.0]) * 2 * math.pi
    a = u[:, None] * f
    return torch.cat([a.sin(), a.cos()], 1)


def onehot(c, n):
    return torch.nn.functional.one_hot(c, n).float()


def train(net, batch_loss, steps, lr=3e-3, name=""):
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=0.01)
    sch = torch.optim.lr_scheduler.CosineAnnealingLR(opt, steps)
    tot = 0.0
    for s in range(steps):
        loss = batch_loss()
        opt.zero_grad()
        loss.backward()
        opt.step()
        sch.step()
        tot += loss.item()
        if (s + 1) % (steps // 4) == 0:
            print(name, s + 1, round(tot / (steps // 4), 4), flush=True)
            tot = 0.0


# ---------------- 2-D points ----------------
def points(n, c):
    """c: 0 = two moons, 1 = ring. The same formulas are in points-core.ts."""
    t = torch.rand(n, generator=g) * math.pi
    upper = torch.rand(n, generator=g) < 0.5
    mx = torch.where(upper, torch.cos(t) - 0.5, 0.5 - torch.cos(t))
    my = torch.where(upper, torch.sin(t) - 0.25, 0.25 - torch.sin(t))
    ang = torch.rand(n, generator=g) * 2 * math.pi
    rx, ry = 1.1 * torch.cos(ang), 1.1 * torch.sin(ang)
    x = torch.stack([torch.where(c == 0, mx, rx), torch.where(c == 0, my, ry)], 1)
    return x + 0.06 * torch.randn(n, 2, generator=g)


def cond_batch(n):
    c = torch.randint(0, 2, (n,), generator=g)
    x = points(n, c)
    drop = torch.rand(n, generator=g) < 0.15
    return x, torch.where(drop, torch.full_like(c, 2), c)


eps_net = mlp(13, 64, 64, 64, 2)
vel_net = mlp(13, 64, 64, 64, 2)


def eps_loss():
    x0, c = cond_batch(512)
    u = torch.rand(512, generator=g)
    a = u * math.pi / 2
    e = torch.randn(512, 2, generator=g)
    x = a.cos()[:, None] * x0 + a.sin()[:, None] * e
    return ((eps_net(torch.cat([x, features(u), onehot(c, 3)], 1)) - e) ** 2).mean()


def vel_loss():
    x1, c = cond_batch(512)
    t = torch.rand(512, generator=g)
    z = torch.randn(512, 2, generator=g)
    x = (1 - t[:, None]) * z + t[:, None] * x1
    return ((vel_net(torch.cat([x, features(t), onehot(c, 3)], 1)) - (x1 - z)) ** 2).mean()


train(eps_net, eps_loss, 8000, name="eps")
train(vel_net, vel_loss, 8000, name="vel")

# reflow: pairs made by the first flow model, then the same net keeps training on straight lines between them
with torch.no_grad():
    n = 40000
    Z = torch.randn(n, 2, generator=g)
    C = torch.randint(0, 2, (n,), generator=g)
    X = Z.clone()
    for i in range(100):
        t = torch.full((n,), i / 100)
        X = X + vel_net(torch.cat([X, features(t), onehot(C, 3)], 1)) / 100
reflow_net = mlp(13, 64, 64, 64, 2)
reflow_net.load_state_dict(vel_net.state_dict())


def reflow_loss():
    i = torch.randint(0, n, (512,), generator=g)
    t = torch.rand(512, generator=g)
    t[:96] = 0.0  # one-step sampling only ever asks at t = 0
    x = (1 - t[:, None]) * Z[i] + t[:, None] * X[i]
    return ((reflow_net(torch.cat([x, features(t), onehot(C[i], 3)], 1)) - (X[i] - Z[i])) ** 2).mean()


train(reflow_net, reflow_loss, 8000, name="reflow")
(OUT / "points-weights.json").write_text(json.dumps({"eps": pack(eps_net), "vel": pack(vel_net), "reflow": pack(reflow_net)}))


# ---------------- MNIST 14x14 ----------------
def load(prefix):
    raw = gzip.open(MNIST / f"{prefix}-images-idx3-ubyte.gz").read()[16:]
    img = torch.from_numpy(np.frombuffer(raw, np.uint8).copy()).float().view(-1, 28, 28) / 255
    img = img.view(-1, 14, 2, 14, 2).mean((2, 4)).reshape(-1, 196) * 2 - 1
    lab = torch.from_numpy(np.frombuffer(gzip.open(MNIST / f"{prefix}-labels-idx1-ubyte.gz").read()[8:], np.uint8).copy()).long()
    return img, lab


X, Y = load("train")
XT, YT = load("t10k")
N = len(X)


def batch(n):
    i = torch.randint(0, N, (n,), generator=g)
    return X[i], Y[i]


clf = mlp(196, 48, 10)
train(clf, lambda: (lambda x, y: nn.functional.cross_entropy(clf(x + 0.1 * torch.randn_like(x)), y))(*batch(256)), 2000, name="clf")

enc = mlp(196, 96, 16)
dec = mlp(16, 96, 196)
ae = nn.ModuleList([enc, dec])


def ae_loss():
    x, _ = batch(256)
    z = enc(x)
    return ((dec(z + 0.1 * torch.randn(z.shape, generator=g)) - x) ** 2).mean() + 1e-3 * (z ** 2).mean()


train(ae, ae_loss, 5000, name="ae")
clf_pack, enc_pack, dec_pack = pack(clf), pack(enc), pack(dec)
with torch.no_grad():
    Zs = enc(X)
    zmean, zstd = Zs.mean(0), Zs.std(0)
    Zs = (Zs - zmean) / zstd

lat = mlp(16 + 8 + 11, 128, 128, 16)


def lat_loss():
    i = torch.randint(0, N, (256,), generator=g)
    z0, c = Zs[i], Y[i]
    c = torch.where(torch.rand(256, generator=g) < 0.1, torch.full_like(c, 10), c)
    u = torch.rand(256, generator=g)
    a = u * math.pi / 2
    e = torch.randn(256, 16, generator=g)
    x = a.cos()[:, None] * z0 + a.sin()[:, None] * e
    return ((lat(torch.cat([x, features(u), onehot(c, 11)], 1)) - e) ** 2).mean()


train(lat, lat_loss, 9000, name="latent")

pixel = mlp(196 + 8, 128, 128, 196)


def pixel_loss():
    x0, _ = batch(128)
    u = torch.rand(128, generator=g)
    a = u * math.pi / 2
    x = a.cos()[:, None] * x0 + a.sin()[:, None] * torch.randn(128, 196, generator=g)
    return ((pixel(torch.cat([x, features(u)], 1)) - x0) ** 2).mean()


train(pixel, pixel_loss, 7000, name="pixel")

lat_pack, pixel_pack = pack(lat), pack(pixel)
with torch.no_grad():
    acc = (clf(XT).argmax(1) == YT).float().mean().item()
    mse = ((dec(enc(XT)) - XT) ** 2).mean().item()
print("clf test accuracy", acc, "ae test mse", mse)
# eight real test digits for the pictures: the first of each of 1..8
real = []
for d in range(10):
    i = int((YT == d).nonzero()[0])
    real.append({"digit": d, "pixels": base64.b64encode(np.round((XT[i].numpy() + 1) * 127.5).astype(np.uint8).tobytes()).decode()})
(OUT / "mnist-weights.json").write_text(json.dumps({
    "clf": clf_pack, "enc": enc_pack, "dec": dec_pack, "latent": lat_pack, "pixel": pixel_pack,
    "zmean": [round(v, 6) for v in zmean.tolist()], "zstd": [round(v, 6) for v in zstd.tolist()],
    "clfAccuracy": round(acc, 4), "aeMse": round(mse, 5), "real": real,
}))
