"""How many of three-shapes-train.py's 1000 test questions never came up in training? That script draws both at random
and does not keep them apart. This replays its draws (same constants, same seeds) and trains nothing.
src/widgets/transformer/three-shapes-data.ts quotes the result.

  .venv/bin/python scripts/data/transformer/three-shapes-overlap.py
"""
import torch

V, N, STEPS, BATCH = 10, 6, 1500, 64
g = torch.Generator().manual_seed(1)
trained = {tuple(r) for _ in range(STEPS) for r in torch.randint(0, V, (BATCH, N), generator=g).tolist()}
test = torch.randint(0, V, (1000, N), generator=torch.Generator().manual_seed(99)).tolist()
print("distinct training questions", len(trained), "| test questions never trained on", sum(tuple(r) not in trained for r in test))
