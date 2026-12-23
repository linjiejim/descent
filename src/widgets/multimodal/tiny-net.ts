/**
 * Chapter 5.2's small networks run again in the browser: the same blocks as scripts/data/multimodal/common.py
 * (pre-norm attention and a tanh-GELU MLP), on plain number arrays. A "table" is one row per token.
 */
export type Table = number[][]
export type Weights = Record<string, { shape: number[]; data: string }>
type Tensor = { shape: number[]; data: Float32Array }
export type Net = Record<string, Tensor>

function half(bits: number) {
  const sign = bits & 0x8000 ? -1 : 1
  const exp = (bits >> 10) & 0x1f
  const frac = bits & 0x3ff
  if (exp === 0) return sign * frac * 2 ** -24
  return sign * (1 + frac / 1024) * 2 ** (exp - 15)
}

export function unpack(weights: Weights): Net {
  return Object.fromEntries(
    Object.entries(weights).map(([name, w]) => {
      const bin = atob(w.data)
      const data = new Float32Array(bin.length / 2)
      for (let i = 0; i < data.length; i++) data[i] = half(bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8))
      return [name, { shape: w.shape, data }]
    }),
  )
}

/** Each row of `x` through the layer `name` (weight [out, in], bias [out]). */
export function linear(net: Net, name: string, x: Table): Table {
  const w = net[`${name}.weight`]
  const b = net[`${name}.bias`].data
  const [out, inn] = w.shape
  return x.map((row) =>
    Array.from({ length: out }, (_, o) => {
      let s = b[o]
      for (let i = 0; i < inn; i++) s += w.data[o * inn + i] * row[i]
      return s
    }),
  )
}

export function layerNorm(net: Net, name: string, x: Table): Table {
  const g = net[`${name}.weight`].data
  const b = net[`${name}.bias`].data
  return x.map((row) => {
    const mean = row.reduce((a, v) => a + v, 0) / row.length
    const sd = Math.sqrt(row.reduce((a, v) => a + (v - mean) ** 2, 0) / row.length + 1e-5)
    return row.map((v, i) => ((v - mean) / sd) * g[i] + b[i])
  })
}

export function softmax(z: number[]) {
  const m = Math.max(...z)
  const e = z.map((v) => Math.exp(v - m))
  const s = e.reduce((a, v) => a + v, 0)
  return e.map((v) => v / s)
}

const gelu = (x: number) => 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)))
const add = (a: Table, b: Table) => a.map((row, i) => row.map((v, j) => v + b[i][j]))

export function block(net: Net, name: string, x: Table, heads = 4, causal = false): Table {
  const D = x[0].length
  const size = D / heads
  const qkv = linear(net, `${name}.qkv`, layerNorm(net, `${name}.n1`, x))
  const mixed = x.map(() => new Array<number>(D))
  for (let h = 0; h < heads; h++) {
    const at = h * size
    for (let r = 0; r < x.length; r++) {
      const last = causal ? r + 1 : x.length
      const scores = Array.from({ length: last }, (_, c) => {
        let s = 0
        for (let i = 0; i < size; i++) s += qkv[r][at + i] * qkv[c][D + at + i]
        return s / Math.sqrt(size)
      })
      const a = softmax(scores)
      for (let i = 0; i < size; i++) {
        let s = 0
        for (let c = 0; c < last; c++) s += a[c] * qkv[c][2 * D + at + i]
        mixed[r][at + i] = s
      }
    }
  }
  const y = add(x, linear(net, `${name}.o`, mixed))
  const hidden = linear(net, `${name}.f1`, layerNorm(net, `${name}.n2`, y)).map((row) => row.map(gelu))
  return add(y, linear(net, `${name}.f2`, hidden))
}

export const meanRows = (x: Table) => x[0].map((_, j) => x.reduce((s, row) => s + row[j], 0) / x.length)

/** pixels (SIDE·SIDE·3, row by row) → one row per patch, patches row by row. */
export function patches(px: number[], side: number, p: number): Table {
  const n = side / p
  return Array.from({ length: n * n }, (_, k) => {
    const py = Math.floor(k / n) * p
    const x0 = (k % n) * p
    const row: number[] = []
    for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) for (let c = 0; c < 3; c++) row.push(px[((py + y) * side + x0 + x) * 3 + c])
    return row
  })
}

/** The tiny Vision Transformer of common.py on a table of patches: the vector of every patch after the blocks. */
export function encode(net: Net, prefix: string, table: Table): Table {
  let h = linear(net, `${prefix}patch`, table)
  const pos = net[`${prefix}pos`]
  if (pos) h = h.map((row, i) => row.map((v, j) => v + pos.data[i * row.length + j]))
  for (let l = 0; net[`${prefix}blocks.${l}.qkv.weight`]; l++) h = block(net, `${prefix}blocks.${l}`, h)
  return layerNorm(net, `${prefix}norm`, h)
}
