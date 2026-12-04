/**
 * Trains the lesson attention/qkv's small model with the course engine's tensor ops: name and digit vectors, one
 * fused q|k|v linear layer (nanoGPT's c_attn, no bias), the engine's causalSelfAttention with one head, and a
 * linear readout at the question's position. Loss: cross-entropy of the asked digit. Everything is seeded, so the
 * same config gives the same weights bit for bit.
 *
 * `tie` trains the variants the lesson compares against: "kv" makes the key and the value share one matrix,
 * "qkv" makes all three share one.
 */
import { AdamW, causalSelfAttention, crossEntropy, embedding, add, linear, takeRows, param, noGrad, rng, type Rng, type Tensor } from "../../../src/engine/index.ts"
import { result } from "../../../src/engine/tensor.ts"
import { ASK, DIGITS, NAMES, answerOf, evaluate, exampleKey, heldOut, sampleExample, type Example, type QkvWeights } from "../../../src/widgets/attention/qkv-task.ts"

export interface TrainSettings {
  seed: number
  dModel: number
  dk: number
  steps: number
  batch: number
  lr: number
  /** entries per row, drawn per step from this range */
  minEntries: number
  maxEntries: number
  tie?: "kv" | "qkv"
}

export const SETTINGS: TrainSettings = { seed: 7, dModel: 6, dk: 3, steps: 3000, batch: 64, lr: 0.01, minEntries: 2, maxEntries: 6 }

const normal = (r: Rng, n: number, std: number) => Float32Array.from({ length: n }, () => r.normal(0, std))

/** One forward pass of a batch of rows with the same number of entries; returns the digit scores [B, 10]. */
function forward(p: Params, batch: Example[], s: TrainSettings): Tensor {
  const B = batch.length
  const T = batch[0].entries.length + 1
  const nameIds: number[] = []
  const secondIds: number[] = []
  for (const ex of batch) {
    for (const e of ex.entries) {
      nameIds.push(e.name)
      secondIds.push(e.digit)
    }
    nameIds.push(ex.ask)
    secondIds.push(ASK)
  }
  const x = add(embedding(p.names, nameIds), embedding(p.seconds, secondIds))
  let qkv: Tensor
  if (s.tie === "qkv") {
    const h = linear(x, p.W, null)
    qkv = concat3(h, h, h)
  } else if (s.tie === "kv") {
    const q = linear(x, p.W, null)
    const kv = linear(x, p.Wkv!, null)
    qkv = concat3(q, kv, kv)
  } else {
    qkv = linear(x, p.W, null) // [B·T, 3·dk]: q | k | v
  }
  const att = causalSelfAttention(qkv, B, T, 1)
  const last = takeRows(att.y, Array.from({ length: B }, (_, b) => b * T + T - 1))
  return linear(last, p.Wo, p.bo)
}

/** [N, C] three times → [N, 3C], with backward (only the tied variants need it). */
function concat3(a: Tensor, b: Tensor, c: Tensor): Tensor {
  const [N, C] = [a.size / a.shape[a.shape.length - 1], a.shape[a.shape.length - 1]]
  const parts = [a, b, c]
  const y = new Float32Array(N * 3 * C)
  for (let n = 0; n < N; n++) parts.forEach((t, j) => y.set(t.data.subarray(n * C, n * C + C), n * 3 * C + j * C))
  // reuse the engine's graph machinery: an op whose backward splits the grad back into the three inputs
  const out = fromParts(y, [N, 3 * C], parts, (dy) => {
    parts.forEach((t, j) => {
      if (!t.requiresGrad) return
      const g = t.g()
      for (let n = 0; n < N; n++) for (let i = 0; i < C; i++) g[n * C + i] += dy[n * 3 * C + j * C + i]
    })
  })
  return out
}

function fromParts(data: Float32Array, shape: number[], parents: Tensor[], back: (dy: Float32Array) => void): Tensor {
  return result(data, shape, parents, (out) => back(out.grad!))
}

interface Params {
  names: Tensor
  seconds: Tensor
  /** fused q|k|v [3dk, d] (untied), the query [dk, d] ("kv") or the one shared matrix [dk, d] ("qkv") */
  W: Tensor
  Wkv: Tensor | null
  Wo: Tensor
  bo: Tensor
}

function init(s: TrainSettings, r: Rng): Params {
  const { dModel: d, dk } = s
  const rows = s.tie ? dk : 3 * dk
  return {
    names: param(normal(r, NAMES.length * d, 1), [NAMES.length, d], "names"),
    seconds: param(normal(r, (DIGITS + 1) * d, 1), [DIGITS + 1, d], "seconds"),
    W: param(normal(r, rows * d, 1 / Math.sqrt(d)), [rows, d], "W"),
    Wkv: s.tie === "kv" ? param(normal(r, dk * d, 1 / Math.sqrt(d)), [dk, d], "Wkv") : null,
    Wo: param(normal(r, DIGITS * dk, 1 / Math.sqrt(dk)), [DIGITS, dk], "Wo"),
    bo: param(new Float32Array(DIGITS), [DIGITS], "bo"),
  }
}

const rowsOf = (t: Tensor, from = 0, n = t.shape[0]): number[][] =>
  Array.from({ length: n }, (_, i) => Array.from(t.data.subarray((from + i) * t.shape[1], (from + i + 1) * t.shape[1])))

/** The trained tensors as the plain arrays the page runs on (float32 values, exactly). */
function toWeights(p: Params, s: TrainSettings): QkvWeights {
  const dk = s.dk
  const W = (i: number) => rowsOf(p.W, i * dk, dk)
  const kv = p.Wkv ? rowsOf(p.Wkv) : null
  return {
    names: rowsOf(p.names),
    seconds: rowsOf(p.seconds),
    Wq: W(0),
    Wk: s.tie === "qkv" ? W(0) : s.tie === "kv" ? kv! : W(1),
    Wv: s.tie === "qkv" ? W(0) : s.tie === "kv" ? kv! : W(2),
    Wo: rowsOf(p.Wo),
    bo: Array.from(p.bo.data),
  }
}

export interface TrainResult {
  weights: QkvWeights
  settings: TrainSettings
  params: number
  /** the mean loss of the last 100 steps */
  finalLoss: number
  seen: Set<string>
}

export function train(s: TrainSettings = SETTINGS, onProgress?: (step: number, loss: number) => void): TrainResult {
  const r = rng(s.seed)
  const p = init(s, r.fork())
  const data = r.fork()
  const all = [p.names, p.seconds, p.W, ...(p.Wkv ? [p.Wkv] : []), p.Wo, p.bo]
  const opt = new AdamW(all, { lr: s.lr, weightDecay: 0 })
  const seen = new Set<string>()
  let recent = 0
  for (let step = 0; step < s.steps; step++) {
    const n = s.minEntries + data.int(s.maxEntries - s.minEntries + 1)
    const batch = Array.from({ length: s.batch }, () => sampleExample(data, n, { avoidHeldOut: true }))
    for (const ex of batch) seen.add(exampleKey(ex))
    // cosine decay to a tenth of the learning rate
    opt.lr = s.lr * (0.1 + 0.9 * 0.5 * (1 + Math.cos((Math.PI * step) / s.steps)))
    opt.zeroGrad()
    const loss = crossEntropy(forward(p, batch, s), batch.map(answerOf))
    loss.backward()
    opt.step()
    if (step >= s.steps - 100) recent += loss.item() / 100
    if (onProgress && step % 250 === 0) onProgress(step, loss.item())
  }
  return { weights: toWeights(p, s), settings: s, params: all.reduce((a, t) => a + t.size, 0), finalLoss: recent, seen }
}

/** The engine's batched forward on a trained model, for checking it against the readable one. */
export function engineLogits(w: QkvWeights, batch: Example[]): number[][] {
  const d = w.names[0].length
  const dk = w.Wq.length
  const flat = (m: number[][]) => Float32Array.from(m.flat())
  const p: Params = {
    names: param(flat(w.names), [w.names.length, d]),
    seconds: param(flat(w.seconds), [w.seconds.length, d]),
    W: param(flat([...w.Wq, ...w.Wk, ...w.Wv]), [3 * dk, d]),
    Wkv: null,
    Wo: param(flat(w.Wo), [DIGITS, dk]),
    bo: param(Float32Array.from(w.bo), [DIGITS]),
  }
  const logits = noGrad(() => forward(p, batch, { ...SETTINGS, dModel: d, dk, tie: undefined }))
  return rowsOf(logits)
}

/** Test sets, from their own seeds. `general`: random rows not in `seen`; `heldOut`: the asked pair was never in training. */
export function testSets(seen: Set<string>, n = 1000, entries = 4) {
  const r = rng(1001)
  const general: Example[] = []
  while (general.length < n) {
    const ex = sampleExample(r, entries)
    if (!seen.has(exampleKey(ex))) general.push(ex)
  }
  const r2 = rng(1002)
  const pairs: Example[] = []
  while (pairs.length < n) {
    const ex = sampleExample(r2, entries)
    if (heldOut(ex.entries.find((e) => e.name === ex.ask)!)) pairs.push(ex)
  }
  return { general, pairs }
}

export { evaluate }
