/** multimodal/vit: the eight trained models and what they say about one picture, computed here. */
import raw from "../../../public/data/multimodal/vit.json"
import { rng } from "@/engine/rng"
import { SIDE, TEST_FROM, coverage, pixels, specAt, type Spec } from "./shapes-set"
import { encode, linear, meanRows, patches, softmax, unpack, type Net, type Table, type Weights } from "./tiny-net"

export const PATCHES = [4, 6, 8, 12] as const
export type Patch = (typeof PATCHES)[number]
interface Record_ {
  patch: Patch
  pos: boolean
  params: number
  /** Share right on 1000 pictures: colour, shape, count, the four quarters all right. */
  test: number[]
  held: number[]
  shuffled: number[]
  weights: Weights
}
const FILE = raw as unknown as { seed: number; steps: number; batch: number; models: Record_[] }
export const RECORDS = FILE.models
export const record = (patch: Patch, pos: boolean) => RECORDS.find((r) => r.patch === patch && r.pos === pos)!

const nets = new Map<string, Net>()
function net(patch: Patch, pos: boolean) {
  const key = `${patch}-${pos}`
  if (!nets.has(key)) nets.set(key, unpack(record(patch, pos).weights))
  return nets.get(key)!
}

export const patchSize = (p: number) => p * p * 3
export const tokenCount = (p: number) => (SIDE / p) ** 2

/** The order the patches are fed in: as cut, or the `seed`-th shuffle. */
export const order = (p: number, seed: number): number[] => {
  const all = Array.from({ length: tokenCount(p) }, (_, i) => i)
  return seed === 0 ? all : rng(100 + seed).shuffle(all)
}

/** The pictures the experiment offers. */
export const PICTURES: Spec[] = Array.from({ length: 12 }, (_, i) => specAt(TEST_FROM + 3 + i))

/** Move patches: slot i of the result holds patch order[i] of `flat` (SIDE·SIDE·channels). */
export function rearrange(flat: number[], channels: number, p: number, order: number[]): number[] {
  const n = SIDE / p
  const out = new Array<number>(flat.length)
  order.forEach((from, to) => {
    for (let y = 0; y < p; y++)
      for (let x = 0; x < p * channels; x++)
        out[(Math.floor(to / n) * p + y) * SIDE * channels + (to % n) * p * channels + x] = flat[(Math.floor(from / n) * p + y) * SIDE * channels + (from % n) * p * channels + x]
  })
  return out
}

export interface Answer {
  color: { pick: number; p: number[] }
  shape: { pick: number; p: number[] }
  count: { pick: number; p: number[] }
  /** Probability that each quarter (top-left, top-right, bottom-left, bottom-right) holds something. */
  quarters: number[]
}

export function answer(spec: Spec, patch: Patch, pos: boolean, seed: number): Answer {
  const m = net(patch, pos)
  const table: Table = patches(rearrange(pixels(spec), 3, patch, order(patch, seed)), SIDE, patch)
  const z = linear(m, "head", [meanRows(encode(m, "enc.", table))])[0]
  const pick = (a: number, b: number) => {
    const p = softmax(z.slice(a, b))
    return { pick: p.indexOf(Math.max(...p)), p }
  }
  return { color: pick(0, 4), shape: pick(4, 7), count: pick(7, 11), quarters: z.slice(11).map((v) => 1 / (1 + Math.exp(-v))) }
}

/** Which quarters of the (rearranged) picture really hold something. */
export function truthQuarters(spec: Spec, patch: Patch, seed: number): boolean[] {
  const cov = rearrange(coverage(spec), 1, patch, order(patch, seed))
  return [0, 1, 2, 3].map((q) => cov.some((c, i) => c > 0.15 && Math.floor((i % SIDE) / 12) === q % 2 && Math.floor(i / SIDE / 12) === Math.floor(q / 2)))
}
