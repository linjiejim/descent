"""
Reference numbers for the TypeScript engine, computed with PyTorch.

Builds the same small GPT as src/engine/gpt.ts (nanoGPT layout, written out here in plain PyTorch), fixes the
seed, and writes to src/engine/__fixtures__/:

  gpt.json    weights, one batch of input ids and targets, the expected logits, loss, layer-0 attention
              weights, the gradient of every parameter, and the parameters after one and after two AdamW steps
  optim.json  SGD (with momentum and weight decay) and AdamW applied to one parameter vector for 3 steps
              with fixed gradients

The TypeScript tests (src/engine/__tests__/reference.test.ts) load the same weights and compare. They only
read these files; Python is not needed to run them.

Run (from the repository root):
  .venv/bin/python scripts/reference/make_fixtures.py

Choices that must match the TypeScript engine (checked against the PyTorch docs / source):
  - LayerNorm: eps 1e-5 (nn.LayerNorm default), with bias, biased variance
  - GELU: tanh approximation, nn.GELU(approximate="tanh")
  - Linear layers with bias; attention scaled by 1/sqrt(head size); causal mask; no dropout
  - output layer shares the token embedding table (lm_head.weight is transformer.wte.weight)
  - init (nanoGPT): N(0, 0.02) for Linear and Embedding weights, N(0, 0.02/sqrt(2*n_layer)) for the two
    c_proj weights, zeros for biases, LayerNorm weight 1 / bias 0. The fixture then jitters biases and
    LayerNorm parameters so a missing term can't hide behind a 0 or a 1.
  - AdamW: torch.optim.AdamW, betas (0.9, 0.99), eps 1e-8, decoupled weight decay 0.1 on 2-D parameters
    (matrices, embeddings) and 0 on 1-D ones (biases, LayerNorm), nanoGPT's grouping
  - loss: mean cross-entropy over all B*T positions
"""

import json
import math
import pathlib

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "engine" / "__fixtures__"

CONFIG = dict(vocabSize=13, blockSize=8, nLayer=2, nHead=2, nEmbd=16)
B, T = 3, 8
SEED = 1234
ADAMW = dict(lr=1e-2, betas=(0.9, 0.99), eps=1e-8, weight_decay=0.1)


class CausalSelfAttention(nn.Module):
    def __init__(self, C, n_head):
        super().__init__()
        self.n_head = n_head
        self.c_attn = nn.Linear(C, 3 * C)
        self.c_proj = nn.Linear(C, C)
        self.last_att = None

    def forward(self, x):
        Bb, Tt, C = x.shape
        hs = C // self.n_head
        q, k, v = self.c_attn(x).split(C, dim=2)
        q = q.view(Bb, Tt, self.n_head, hs).transpose(1, 2)
        k = k.view(Bb, Tt, self.n_head, hs).transpose(1, 2)
        v = v.view(Bb, Tt, self.n_head, hs).transpose(1, 2)
        att = (q @ k.transpose(-2, -1)) * (1.0 / math.sqrt(hs))
        mask = torch.tril(torch.ones(Tt, Tt, dtype=torch.bool))
        att = att.masked_fill(~mask, float("-inf"))
        att = F.softmax(att, dim=-1)
        self.last_att = att.detach()
        y = att @ v
        y = y.transpose(1, 2).contiguous().view(Bb, Tt, C)
        return self.c_proj(y)


class MLP(nn.Module):
    def __init__(self, C):
        super().__init__()
        self.c_fc = nn.Linear(C, 4 * C)
        self.gelu = nn.GELU(approximate="tanh")
        self.c_proj = nn.Linear(4 * C, C)

    def forward(self, x):
        return self.c_proj(self.gelu(self.c_fc(x)))


class Block(nn.Module):
    def __init__(self, C, n_head):
        super().__init__()
        self.ln_1 = nn.LayerNorm(C, eps=1e-5)
        self.attn = CausalSelfAttention(C, n_head)
        self.ln_2 = nn.LayerNorm(C, eps=1e-5)
        self.mlp = MLP(C)

    def forward(self, x):
        x = x + self.attn(self.ln_1(x))
        x = x + self.mlp(self.ln_2(x))
        return x


class GPT(nn.Module):
    def __init__(self, vocabSize, blockSize, nLayer, nHead, nEmbd):
        super().__init__()
        self.transformer = nn.ModuleDict(
            dict(
                wte=nn.Embedding(vocabSize, nEmbd),
                wpe=nn.Embedding(blockSize, nEmbd),
                h=nn.ModuleList([Block(nEmbd, nHead) for _ in range(nLayer)]),
                ln_f=nn.LayerNorm(nEmbd, eps=1e-5),
            )
        )
        self.lm_head = nn.Linear(nEmbd, vocabSize, bias=False)
        self.transformer.wte.weight = self.lm_head.weight  # tied
        self.apply(self._init_weights)
        for name, p in self.named_parameters():
            if name.endswith("c_proj.weight"):
                nn.init.normal_(p, mean=0.0, std=0.02 / math.sqrt(2 * nLayer))

    def _init_weights(self, module):
        if isinstance(module, nn.Linear):
            nn.init.normal_(module.weight, mean=0.0, std=0.02)
            if module.bias is not None:
                nn.init.zeros_(module.bias)
        elif isinstance(module, nn.Embedding):
            nn.init.normal_(module.weight, mean=0.0, std=0.02)

    def forward(self, idx, targets=None):
        Bb, Tt = idx.shape
        pos = torch.arange(Tt)
        x = self.transformer.wte(idx) + self.transformer.wpe(pos)
        for block in self.transformer.h:
            x = block(x)
        x = self.transformer.ln_f(x)
        logits = self.lm_head(x)
        loss = None
        if targets is not None:
            loss = F.cross_entropy(logits.view(-1, logits.size(-1)), targets.view(-1))
        return logits, loss


def flat(t):
    # shortest decimal that rounds back to the same float32, so JSON → Float32Array is lossless and the file small
    return [float(np.format_float_positional(v, unique=True, trim="-")) for v in t.detach().to(torch.float32).reshape(-1).numpy()]


def named_params(model):
    # named_parameters() lists the tied table once, as transformer.wte.weight
    return {name: p for name, p in model.named_parameters()}


def adamw_groups(model, weight_decay):
    params = named_params(model)
    decay = [p for n, p in params.items() if p.dim() >= 2]
    no_decay = [p for n, p in params.items() if p.dim() < 2]
    return [{"params": decay, "weight_decay": weight_decay}, {"params": no_decay, "weight_decay": 0.0}]


def make_gpt():
    torch.manual_seed(SEED)
    model = GPT(**CONFIG)
    with torch.no_grad():
        for name, p in model.named_parameters():
            if p.dim() == 1:
                p.add_(torch.randn_like(p) * 0.1)
            else:
                p.mul_(10.0)  # std 0.02 → 0.2: logits and attention far from uniform, so the comparison has teeth
    names = list(named_params(model).keys())

    idx = torch.randint(0, CONFIG["vocabSize"], (B, T))
    targets = torch.randint(0, CONFIG["vocabSize"], (B, T))
    weights = {n: flat(p) for n, p in named_params(model).items()}
    shapes = {n: list(p.shape) for n, p in named_params(model).items()}

    logits, loss = model(idx, targets)
    att0 = model.transformer.h[0].attn.last_att  # [B, nHead, T, T]
    loss.backward()
    grads = {n: flat(p.grad) for n, p in named_params(model).items()}

    opt = torch.optim.AdamW(adamw_groups(model, ADAMW["weight_decay"]), lr=ADAMW["lr"], betas=ADAMW["betas"], eps=ADAMW["eps"])
    opt.step()
    after1 = {n: flat(p) for n, p in named_params(model).items()}
    opt.zero_grad()
    _, loss2 = model(idx, targets)
    loss2.backward()
    opt.step()
    after2 = {n: flat(p) for n, p in named_params(model).items()}

    return {
        "about": "made by scripts/reference/make_fixtures.py with torch " + torch.__version__,
        "config": CONFIG,
        "B": B,
        "T": T,
        "seed": SEED,
        "adamw": {"lr": ADAMW["lr"], "beta1": ADAMW["betas"][0], "beta2": ADAMW["betas"][1], "eps": ADAMW["eps"], "weightDecay": ADAMW["weight_decay"]},
        "names": names,
        "shapes": shapes,
        "idx": idx.reshape(-1).tolist(),
        "targets": targets.reshape(-1).tolist(),
        "weights": weights,
        "logits": flat(logits),
        "loss": loss.item(),
        "att0": flat(att0),
        "grads": grads,
        "afterStep1": after1,
        "lossBeforeStep2": loss2.item(),
        "afterStep2": after2,
    }


def make_optim():
    torch.manual_seed(SEED + 1)
    p0 = torch.randn(10)
    grads = [torch.randn(10) for _ in range(3)]
    out = {"p0": flat(p0), "grads": [flat(g) for g in grads]}

    runs = {
        "sgd": (torch.optim.SGD, dict(lr=0.1)),
        "sgdMomentum": (torch.optim.SGD, dict(lr=0.1, momentum=0.9, weight_decay=0.01)),
        "adamw": (torch.optim.AdamW, dict(lr=0.05, betas=(0.9, 0.999), eps=1e-8, weight_decay=0.01)),
        "adamwNoDecay": (torch.optim.AdamW, dict(lr=0.05, betas=(0.8, 0.95), eps=1e-6, weight_decay=0.0)),
    }
    for name, (cls, kw) in runs.items():
        p = nn.Parameter(p0.clone())
        opt = cls([p], **kw)
        steps = []
        for g in grads:
            p.grad = g.clone()
            opt.step()
            steps.append(flat(p))
        opts = {k: v for k, v in kw.items() if k != "betas"}
        if "betas" in kw:
            opts["beta1"], opts["beta2"] = kw["betas"]
        out[name] = {"options": opts, "steps": steps}
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    gpt = make_gpt()
    (OUT / "gpt.json").write_text(json.dumps(gpt))
    (OUT / "optim.json").write_text(json.dumps(make_optim()))
    n = sum(len(v) for v in gpt["weights"].values())
    print(f"wrote {OUT / 'gpt.json'} ({n} parameters, loss {gpt['loss']:.6f}) and {OUT / 'optim.json'}")


if __name__ == "__main__":
    main()
