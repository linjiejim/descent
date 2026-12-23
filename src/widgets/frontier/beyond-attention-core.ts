/* frontier/beyond-attention: the trained runs (public/data/frontier/beyond-attention/runs.json) and the bookkeeping
 * of what each way of mixing has to carry along. The page, the film and the tests read these. */
import raw from "../../../public/data/frontier/beyond-attention/runs.json"

export type Kind = "soft" | "linear4" | "linear16"
export interface Run { kind: string; seed: number; accuracy: Record<string, number>; examples: Record<string, number[]> }
export const DATA = raw as unknown as {
  keys: number; values: number; maxPairs: number; width: number; heads: number; layers: number; steps: number; tested: number
  ns: number[]; keyDims: Record<Kind, number>
  tests: Record<string, { ids: [number, number][]; answer: number }[]>
  runs: Run[]
}
export const KINDS: { kind: Kind; name: string }[] = [
  { kind: "soft", name: "全看注意力" },
  { kind: "linear16", name: "线性注意力，大状态" },
  { kind: "linear4", name: "线性注意力，小状态" },
]
export const MILLION = 1_000_000
export const NS = DATA.ns
export const CHANCE = 1 / DATA.values

export const runsOf = (kind: Kind) => DATA.runs.filter((r) => r.kind === kind)
/** each seed's share of the test questions answered right */
export const accuracies = (kind: Kind, n: number) => runsOf(kind).map((r) => r.accuracy[String(n)])
export const meanAccuracy = (kind: Kind, n: number) => accuracies(kind, n).reduce((a, b) => a + b, 0) / accuracies(kind, n).length
export const pct = (x: number) => `${(x * 100).toFixed(1)}%`
export const letter = (v: number) => String.fromCharCode(65 + v)

/** numbers carried from one position to the next, all layers, once `length` positions have been read */
export function kept(kind: Kind, length: number): number {
  const { layers, heads, width } = DATA
  if (kind === "soft") return layers * length * 2 * width // every earlier key and value
  const r = DATA.keyDims[kind], d = width / heads
  return layers * heads * (r * d + r) // the table sum(k vᵀ) and the sum of the keys
}

/** multiply-adds of the mixing itself for one new position after `length` earlier ones (projections left out) */
export function stepCost(kind: Kind, length: number): number {
  const { layers, heads, width } = DATA
  if (kind === "soft") return layers * 2 * (length + 1) * width // score each position, then add up its value
  const r = DATA.keyDims[kind], d = width / heads
  return layers * heads * (2 * r * d + r) // update S, read S and z. Updating z uses only additions.
}
