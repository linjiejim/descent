/** multimodal/clip: the three trained image-and-text encoder pairs, run here; and the rounds of the matching game. */
import raw from "../../../public/data/multimodal/clip.json"
import { rng } from "@/engine/rng"
import { caption, pixels, specAt, TEST_FROM, type Spec } from "./shapes-set"
import { block, encode, layerNorm, linear, meanRows, patches, softmax, unpack, type Net, type Weights } from "./tiny-net"

interface Model {
  batch: number
  scale: number
  /** Share of pictures whose caption ranks first of all 48: 1000 new ones, and 300 of the held-out combinations. */
  test: number
  held: number
  /** `test` again with seeds 1, 2 and 3. */
  seeds: number[]
  weights: Weights
}
export const FILE = raw as unknown as { seed: number; steps: number; dim: number; length: number; chars: string; models: Model[] }
export const BATCHES = FILE.models.map((m) => m.batch)
export const model = (batch: number) => FILE.models.find((m) => m.batch === batch)!

const nets = new Map<number, Net>()
export function net(batch: number) {
  if (!nets.has(batch)) nets.set(batch, unpack(model(batch).weights))
  return nets.get(batch)!
}

const unit = (v: number[]) => {
  const n = Math.hypot(...v) || 1
  return v.map((x) => x / n)
}

export function imageVector(spec: Spec, batch: number): number[] {
  const m = net(batch)
  return unit(linear(m, "image_out", [meanRows(encode(m, "image.", patches(pixels(spec), 24, 6)))])[0])
}

export const charIds = (text: string) => Array.from(text.padEnd(FILE.length, "□")).map((c) => FILE.chars.indexOf(c))

export function textVector(text: string, batch: number): number[] {
  const m = net(batch)
  const tok = m["text.tok"]
  const pos = m["text.pos"]
  const D = tok.shape[1]
  let h = charIds(text).map((id, i) => Array.from({ length: D }, (_, j) => tok.data[id * D + j] + pos.data[i * D + j]))
  h = block(m, "text.blocks.0", h)
  return unit(linear(m, "text_out", [meanRows(layerNorm(m, "text.norm", h))])[0])
}

export const cosine = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)

/** Five captions differ from the base in just one attribute. Shuffle both sets independently. */
export function round(n: number): { pictures: Spec[]; captions: string[] } {
  const r = rng(500 + n)
  const base = specAt(TEST_FROM + 40 + 7 * n)
  const other = (v: number, of: number, k: number) => (v + 1 + k) % of
  const c = r.int(2)
  const k = r.int(2)
  const specs: Spec[] = [
    base,
    { ...base, color: other(base.color, 4, c), seed: base.seed + 1 },
    { ...base, color: other(base.color, 4, 2), seed: base.seed + 2 },
    { ...base, shape: other(base.shape, 3, k), seed: base.seed + 3 },
    { ...base, count: other(base.count, 4, c), seed: base.seed + 4 },
    { ...base, count: other(base.count, 4, 2), seed: base.seed + 5 },
  ]
  const pictures = r.shuffle(specs)
  return { pictures, captions: r.shuffle(pictures.map(caption)) }
}

export const matches = (pictures: Spec[], captions: string[]) => pictures.map((s) => captions.indexOf(caption(s)))

export interface Matrix {
  /** Cosine similarity, picture row by caption column. */
  cos: number[][]
  /** Each row's softmax over the captions, at the model's learned temperature. */
  p: number[][]
  pick: number[]
  /** Mean cross-entropy in both directions, with independently shuffled captions. */
  loss: number
}

export function matrix(pictures: Spec[], captions: string[], batch: number): Matrix {
  const imgs = pictures.map((s) => imageVector(s, batch))
  const txts = captions.map((t) => textVector(t, batch))
  const cos = imgs.map((i) => txts.map((t) => cosine(i, t)))
  const scale = model(batch).scale
  const logits = cos.map((row) => row.map((v) => v * scale))
  const p = logits.map((row) => softmax(row))
  const columns = captions.map((_, j) => softmax(logits.map((row) => row[j])))
  const pick = p.map((row) => row.indexOf(Math.max(...row)))
  const total = matches(pictures, captions).reduce((sum, j, i) => {
    return sum - Math.log(p[i][j]) - Math.log(columns[j][i])
  }, 0)
  const loss = total / (2 * pictures.length)
  return { cos, p, pick, loss }
}
