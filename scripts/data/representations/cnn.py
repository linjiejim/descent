"""
representations/cnn: the small slice of MNIST the lesson shows, and the 8 kernels a tiny CNN learns on it.

Reads the raw MNIST files (not in the repo; /Users/jim/Code/descent/.cache/datasets/mnist/, override with MNIST_DIR),
writes public/data/representations/:
  cnn-digits.json   ten test images, one per class: 28x28, whole numbers 0-255
  cnn-kernels.json  the 8 3x3 kernels (and biases) of a one-conv-layer network trained on the first 20000 training
                    images, with its size and test accuracy

Re-run:  .venv/bin/python scripts/data/representations/cnn.py
Everything is seeded; the same machine gives the same files.
"""
import gzip
import json
import os
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

SEED = 20261208
N_TRAIN = 20000
EPOCHS = 5
MNIST = Path(os.environ.get("MNIST_DIR", "/Users/jim/Code/descent/.cache/datasets/mnist"))
OUT = Path(__file__).resolve().parents[3] / "public" / "data" / "representations"


def idx_images(name):
    with gzip.open(MNIST / name, "rb") as f:
        raw = f.read()
    n, h, w = (int.from_bytes(raw[4 + 4 * i : 8 + 4 * i], "big") for i in range(3))
    return np.frombuffer(raw, np.uint8, offset=16).reshape(n, h, w)


def idx_labels(name):
    with gzip.open(MNIST / name, "rb") as f:
        raw = f.read()
    return np.frombuffer(raw, np.uint8, offset=8)


def bbox(img):
    ys, xs = np.nonzero(img)
    return int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())


class Tiny(nn.Module):
    """One 3x3 convolution layer with 8 kernels (zero-padded, so 28x28 stays 28x28), 2x2 max-pool, one linear layer."""

    def __init__(self):
        super().__init__()
        self.conv = nn.Conv2d(1, 8, 3, padding=1)
        self.fc = nn.Linear(8 * 14 * 14, 10)

    def forward(self, x):
        x = F.max_pool2d(F.relu(self.conv(x)), 2)
        return self.fc(x.flatten(1))


def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)
    tr_x, tr_y = idx_images("train-images-idx3-ubyte.gz"), idx_labels("train-labels-idx1-ubyte.gz")
    te_x, te_y = idx_images("t10k-images-idx3-ubyte.gz"), idx_labels("t10k-labels-idx1-ubyte.gz")
    assert tr_x.shape == (60000, 28, 28) and te_x.shape == (10000, 28, 28)

    # ten digits: the first test image of each class whose ink stays at least 4 pixels from every edge
    # (rows and columns 4..23), so a shift of up to 3 pixels keeps all of it inside the picture
    digits = []
    for cls in range(10):
        for i in range(len(te_x)):
            if te_y[i] != cls:
                continue
            y0, y1, x0, x1 = bbox(te_x[i])
            if y0 >= 4 and y1 <= 23 and x0 >= 4 and x1 <= 23:
                digits.append({"label": cls, "index": int(i), "pixels": te_x[i].reshape(-1).tolist()})
                break
    assert len(digits) == 10

    # the tiny network
    X = torch.tensor(tr_x[:N_TRAIN], dtype=torch.float32).unsqueeze(1) / 255
    Y = torch.tensor(tr_y[:N_TRAIN], dtype=torch.long)
    XT = torch.tensor(te_x, dtype=torch.float32).unsqueeze(1) / 255
    YT = torch.tensor(te_y, dtype=torch.long)
    net = Tiny()
    opt = torch.optim.Adam(net.parameters(), lr=2e-3)
    g = torch.Generator().manual_seed(SEED)
    for _ in range(EPOCHS):
        perm = torch.randperm(N_TRAIN, generator=g)
        for k in range(0, N_TRAIN, 64):
            idx = perm[k : k + 64]
            opt.zero_grad()
            F.cross_entropy(net(X[idx]), Y[idx]).backward()
            opt.step()
    with torch.no_grad():
        acc = (net(XT).argmax(1) == YT).float().mean().item()
    params = sum(p.numel() for p in net.parameters())
    kernels = [
        {"weights": [round(float(v), 4) for v in net.conv.weight[j, 0].detach().reshape(-1)], "bias": round(float(net.conv.bias[j].detach()), 4)}
        for j in range(8)
    ]
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "cnn-digits.json").write_text(json.dumps({"source": "MNIST test set", "size": 28, "digits": digits}, separators=(",", ":")) + "\n")
    (OUT / "cnn-kernels.json").write_text(
        json.dumps(
            {
                "script": "scripts/data/representations/cnn.py",
                "seed": SEED,
                "train": {"images": N_TRAIN, "epochs": EPOCHS, "optimizer": "Adam", "lr": 0.002, "batch": 64},
                "net": "conv 1->8, 3x3, zero padding 1, ReLU, 2x2 max-pool, linear 1568->10",
                "params": params,
                "convParams": sum(p.numel() for p in net.conv.parameters()),
                "testAccuracy": round(acc, 4),
                "testImages": len(te_x),
                "kernels": kernels,
            },
            indent=1,
        )
        + "\n"
    )
    print("digits", [(d["label"], d["index"]) for d in digits])
    print("params", params, "test acc", acc)


if __name__ == "__main__":
    main()
