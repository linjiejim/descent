#!/bin/sh
# Downloads the two public datasets the course trains on, into .cache/datasets/ (not committed).
# Jim approved both downloads on 2026-12-07. Re-running fetches the same bytes (pinned commit, checked hashes).
#
#   全唐诗  chinese-poetry/chinese-poetry @ b8594f81 (MIT; the poems are public domain), 全唐诗/poet.tang.*.json,
#           58 files, 25.6 MB, traditional characters. → scripts/data/corpus/tang_wuyan.py
#   MNIST   PyTorch's mirror of LeCun, Cortes & Burges' MNIST, 4 gz files, 11.6 MB.
set -eu
cd "$(dirname "$0")/../../.."
SHA=b8594f81a89752241442f2ce267d6f66f96704ee
T=.cache/datasets/chinese-poetry-tang
mkdir -p "$T" .cache/datasets/mnist
echo "$SHA" > "$T/SOURCE_COMMIT"
for n in $(seq 0 1000 57000); do
  f="poet.tang.$n.json"
  [ -s "$T/$f" ] || curl -sfL --max-time 120 -o "$T/$f" "https://raw.githubusercontent.com/chinese-poetry/chinese-poetry/$SHA/%E5%85%A8%E5%94%90%E8%AF%97/$f"
done
for f in train-images-idx3-ubyte.gz train-labels-idx1-ubyte.gz t10k-images-idx3-ubyte.gz t10k-labels-idx1-ubyte.gz; do
  [ -s ".cache/datasets/mnist/$f" ] || curl -sfL --max-time 600 -o ".cache/datasets/mnist/$f" "https://ossci-datasets.s3.amazonaws.com/mnist/$f"
done
( cd .cache/datasets/mnist && shasum -a 256 -c <<'SUMS'
440fcabf73cc546fa21475e81ea370265605f56be210a4024d2ca8f203523609  train-images-idx3-ubyte.gz
3552534a0a558bbed6aed32b30c495cca23d567ec52cac8be1a0730e8010255c  train-labels-idx1-ubyte.gz
8d422c7b0a1c1c79245a5bcf07fe86e33eeafee792b84584aec276f5a2dbc4e6  t10k-images-idx3-ubyte.gz
f7ae60f92e00ec6debd23a6088c31dbd2371eca3ffa0defaefb259924204aec6  t10k-labels-idx1-ubyte.gz
SUMS
)
