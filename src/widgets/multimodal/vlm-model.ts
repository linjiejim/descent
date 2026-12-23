/** multimodal/vlm: the clip lesson's image encoder (frozen), a projector and a tiny causal language model, run here
 *  one step at a time so every intermediate table can be shown. */
import raw from "../../../public/data/multimodal/vlm.json"
import { net as clipNet } from "./clip-model"
import { TEST_FROM, pixels, specAt, type Spec } from "./shapes-set"
import { block, encode, layerNorm, linear, patches, softmax, unpack, type Net, type Table, type Weights } from "./tiny-net"

export const FILE = raw as unknown as {
  seed: number
  steps: number
  dim: number
  chars: string
  questions: string[]
  params: number
  encoderParams: number
  /** Share of 1000 new pictures answered right, per question; 300 held-out ones; and with the picture swapped. */
  test: number[]
  held: number[]
  swapped: number[]
  weights: Weights
}
export const QUESTIONS = FILE.questions

let lm: Net | undefined
const model = () => (lm ??= unpack(FILE.weights))

export const PICTURES: Spec[] = Array.from({ length: 10 }, (_, i) => specAt(TEST_FROM + 70 + i))

export interface Seen {
  pixels: number[]
  /** 16 patches × 108 numbers. */
  patches: Table
  /** 16 × 32, out of the frozen image encoder. */
  features: Table
  /** 16 × 48, after the projector: the language model's width. */
  projected: Table
}

/** `spec` null: a blank picture. */
export function look(spec: Spec | null): Seen {
  const px = spec ? pixels(spec) : new Array<number>(24 * 24 * 3).fill(0)
  const cut = patches(px, 24, 6)
  const features = encode(clipNet(32), "image.", cut)
  return { pixels: px, patches: cut, features, projected: linear(model(), "proj", features) }
}

export interface Read {
  /** (16 + characters) × 48: what the language model is given. */
  input: Table
  /** Probability of each character of `chars` as the next one. */
  p: number[]
}

export function read(seen: Seen, text: string): Read {
  const m = model()
  const tok = m.tok
  const pos = m.pos
  const D = tok.shape[1]
  const chars = Array.from(text).map((c) => Array.from(tok.data.subarray(FILE.chars.indexOf(c) * D, (FILE.chars.indexOf(c) + 1) * D)))
  const input = [...seen.projected, ...chars].map((row, i) => row.map((v, j) => v + pos.data[i * D + j]))
  let h = input
  for (let l = 0; l < 2; l++) h = block(m, `blocks.${l}`, h, 4, true)
  const logits = linear(m, "head", layerNorm(m, "norm", [h[h.length - 1]]))[0]
  return { input, p: softmax(logits) }
}

/** The answer written one character at a time, until 。 */
export function answer(seen: Seen, question: string): { text: string; steps: { char: string; p: number }[] } {
  let text = ""
  const steps: { char: string; p: number }[] = []
  while (steps.length < 8) {
    const { p } = read(seen, question + text)
    const i = p.indexOf(Math.max(...p))
    const char = FILE.chars[i]
    steps.push({ char, p: p[i] })
    text += char
    if (char === "。") break
  }
  return { text, steps }
}
