/** transformer/count-params: where the parameters of a GPT of this course's kind are, by formula (countParams). */
export interface Shape {
  vocab: number
  context: number
  layers: number
  width: number
  heads: number
}

export const GPT2_SMALL: Shape = { vocab: 50257, context: 1024, layers: 12, width: 768, heads: 12 }
export const BUDGET = { vocab: 3590, context: 256, min: 7_000_000, max: 9_000_000, minLayers: 4, minWidth: 256 }

export interface Parts {
  token: number
  position: number
  attention: number
  mlp: number
  norm: number
  total: number
}

/** The head count is not in any of these: the heads share the width among themselves. */
export function parts({ vocab, context, layers: L, width: d }: Shape): Parts {
  const token = vocab * d
  const position = context * d
  const attention = L * (4 * d * d + 4 * d) // Q, K, V and the output projection, with biases
  const mlp = L * (8 * d * d + 5 * d) // d → 4d → d, with biases
  const norm = L * 4 * d + 2 * d // two LayerNorms per block and the last one
  return { token, position, attention, mlp, norm, total: token + position + attention + mlp + norm }
}

/** Parameters inside the blocks: not the two tables, not the LayerNorm that follows the last block. */
export const blockParams = (s: Shape) => parts(s).total - parts(s).token - parts(s).position - 2 * s.width

/** One forward pass, per token, in floating-point operations: a multiply and an add per block weight (≈ 2N),
 *  and as much again per weight for the scoring against the vocabulary. */
export const flops = (s: Shape) => ({ blocks: 2 * s.layers * 12 * s.width * s.width, score: 2 * s.vocab * s.width })

/** 124,439,808 → 「1.24 亿」. */
export function count(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)} 亿`
  if (n >= 1e4) return `${Math.round(n / 1e4).toLocaleString("en-US")} 万`
  return String(n)
}
export const exact = (n: number) => n.toLocaleString("en-US")
export const percent = (x: number) => `${(x * 100).toFixed(1)}%`
