"""PCA of MNIST for classic/unsupervised, and the handful of test images the lesson shows.

  scripts/data/corpus/fetch.sh                                  (downloads MNIST into .cache/datasets/, once)
  .venv/bin/python -I scripts/data/classic/mnist_pca.py [MNIST_DIR]

Reads    MNIST_DIR/train-images-idx3-ubyte.gz, t10k-images-idx3-ubyte.gz, t10k-labels-idx1-ubyte.gz
         (default: .cache/datasets/mnist under this checkout, or under the main checkout when run in a worktree)
Writes   src/widgets/classic/mnist-pca.json, imported by the lesson's experiment and its film (so both draw from one
         file without a fetch; about 330 KB):
           mean          the 60 000 training images' average, 784 float32 (little-endian, base64)
           components    the first K principal components, K × 784, int16 (little-endian, base64), times `scale`
           varianceRatio the share of the training images' variance along each of the 784 components (eigenvalue
                         over the sum of all eigenvalues), largest first, rounded to 7 decimals
           sample        PER_DIGIT test images of each digit, the first ones in the test file's order: their indices,
                         labels and pixels (uint8, row by row, base64)

How: pixels are scaled to 0…1 (byte / 255); the training images are centred on their mean, not scaled per pixel; the
covariance matrix (divided by n) is diagonalised with numpy.linalg.eigh, components sorted by eigenvalue, largest
first. Each component's sign is fixed so that its largest-magnitude entry is positive (eigh may return either sign).
No randomness: same input, same output, byte for byte.
"""
import base64, gzip, json, os, sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
K = 50
PER_DIGIT = 20
OUT = os.path.join(ROOT, "src", "widgets", "classic", "mnist-pca.json")


def mnist_dir():
    if len(sys.argv) > 1:
        return sys.argv[1]
    here = os.path.join(ROOT, ".cache", "datasets", "mnist")
    if os.path.exists(here):
        return here
    # a lesson worktree lives at <main>/.claude/worktrees/<name>: the datasets are in the main checkout
    main = os.path.abspath(os.path.join(ROOT, "..", "..", ".."))
    return os.path.join(main, ".cache", "datasets", "mnist")


def read_images(path):
    with gzip.open(path) as f:
        b = f.read()
    magic, n, rows, cols = (int.from_bytes(b[i : i + 4], "big") for i in (0, 4, 8, 12))
    assert magic == 2051 and rows == 28 and cols == 28, (magic, rows, cols)
    return np.frombuffer(b, np.uint8, offset=16).reshape(n, rows * cols)


def read_labels(path):
    with gzip.open(path) as f:
        b = f.read()
    magic, n = (int.from_bytes(b[i : i + 4], "big") for i in (0, 4))
    assert magic == 2049, magic
    return np.frombuffer(b, np.uint8, offset=8)[:n]


def b64(a):
    return base64.b64encode(a.tobytes()).decode("ascii")


def main():
    d = mnist_dir()
    train = read_images(os.path.join(d, "train-images-idx3-ubyte.gz"))
    test = read_images(os.path.join(d, "t10k-images-idx3-ubyte.gz"))
    test_labels = read_labels(os.path.join(d, "t10k-labels-idx1-ubyte.gz"))
    print(f"train {train.shape}, test {test.shape}")

    X = train.astype(np.float64) / 255.0
    mean = X.mean(axis=0)
    Xc = X - mean
    cov = Xc.T @ Xc / X.shape[0]
    vals, vecs = np.linalg.eigh(cov)
    order = np.argsort(vals)[::-1]
    vals = np.clip(vals[order], 0, None)
    vecs = vecs[:, order]
    for j in range(vecs.shape[1]):
        if vecs[np.argmax(np.abs(vecs[:, j])), j] < 0:
            vecs[:, j] = -vecs[:, j]
    ratio = vals / vals.sum()

    comps = vecs[:, :K].T  # K × 784
    scale = float(np.abs(comps).max()) / 32767.0
    q = np.round(comps / scale).astype("<i2")

    idx = []
    for digit in range(10):
        idx.extend(int(i) for i in np.flatnonzero(test_labels == digit)[:PER_DIGIT])
    sample = test[idx]

    out = {
        "about": "MNIST (LeCun, Cortes and Burges; the copy scripts/data/corpus/fetch.sh downloads). PCA fitted on the 60 000 training images; the sample is test images. Written by scripts/data/classic/mnist_pca.py.",
        "size": 28,
        "fitImages": int(train.shape[0]),
        "k": K,
        "mean": b64(mean.astype("<f4")),
        "scale": scale,
        "components": b64(q),
        "varianceRatio": [round(float(r), 7) for r in ratio],
        "sample": {
            "set": "test",
            "perDigit": PER_DIGIT,
            "indices": idx,
            "labels": [int(test_labels[i]) for i in idx],
            "images": b64(sample.astype(np.uint8)),
        },
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, separators=(",", ":"))
        f.write("\n")
    cum = np.cumsum(ratio)
    print(f"wrote {OUT} ({os.path.getsize(OUT)} bytes)")
    print("train: first 2 components", round(float(cum[1]), 4), "; half at", int(np.argmax(cum >= 0.5)) + 1, "; K =", K, round(float(cum[K - 1]), 4))

    # the same share on the sample, the way the lesson computes it (dequantised components, the training mean)
    V = q.astype(np.float64) * scale
    S = sample.astype(np.float64) / 255.0 - mean
    coef = S @ V.T
    total = (S**2).sum()
    kept = np.cumsum((coef**2).sum(axis=0)) / total
    print("sample: first 2", round(float(kept[1]), 4), "; half at", int(np.argmax(kept >= 0.5)) + 1, "; K", round(float(kept[K - 1]), 4))
    for digit in range(10):
        m = coef[np.array([l == digit for l in out["sample"]["labels"]])][:, :2].mean(axis=0)
        print(digit, np.round(m, 2))


if __name__ == "__main__":
    main()
