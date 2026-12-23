/** transformer/three-shapes: the three trained models' record and what each position of each shape may read. */
import raw from "../../../public/data/transformer/three-shapes/runs.json"
import { rng } from "@/engine/rng"

export type Kind = "enc" | "dec" | "both"
export const KINDS: Kind[] = ["enc", "dec", "both"]
export const KIND_NAME: Record<Kind, string> = { enc: "只编码", dec: "只解码", both: "编码加解码" }

interface Maps {
  self?: number[][]
  enc?: number[][]
  dec?: number[][]
  cross?: number[][]
}
interface Case {
  input: number[]
  outputs: Record<Kind, number[]>
  maps: Record<Kind, Maps[]>
}
export const RUNS = raw as unknown as {
  chars: string
  n: number
  steps: number
  batch: number
  seed: number
  models: Record<Kind, { params: number; accuracy: number; tested: number }>
  cases: Case[]
}
/** Of the test questions, how many never came up in training: scripts/data/transformer/three-shapes-overlap.py. */
export const NEW_QUESTIONS = 905
const N = RUNS.n

export const text = (ids: number[]) => ids.map((i) => RUNS.chars[i]).join("")

/** Positions of a shape: the input alone for the encoder, input then answer for the other two. */
export const size = (kind: Kind) => (kind === "enc" ? N : 2 * N)

/** May row `r` read column `c`? This is the architecture, not something training decides. */
export function visible(kind: Kind, r: number, c: number): boolean {
  if (kind === "enc") return true
  if (kind === "dec") return c <= r
  if (r < N) return c < N // the encoder reads the whole input, never the answer
  return c < N || c <= r // the decoder reads the whole encoder output, and itself up to here
}
export const grid = (kind: Kind) => Array.from({ length: size(kind) }, (_, r) => Array.from({ length: size(kind) }, (_, c) => visible(kind, r, c)))

const mean = (ms: number[][][]) => ms[0].map((row, r) => row.map((_, c) => ms.reduce((s, m) => s + m[r][c], 0) / ms.length))

/** The trained weights on the same grid, averaged over heads and layers. In the encoder-decoder a decoder row
 *  holds two sets, its own and the cross-attention's, each summing to 1. */
export function weights(kase: number, kind: Kind): number[][] {
  const maps = RUNS.cases[kase].maps[kind]
  if (kind !== "both") return mean(maps.map((m) => m.self!))
  const enc = maps[0].enc!
  const { dec, cross } = maps[1] as Required<Pick<Maps, "dec" | "cross">>
  return Array.from({ length: 2 * N }, (_, r) =>
    Array.from({ length: 2 * N }, (_, c) => (r < N ? (c < N ? enc[r][c] : 0) : c < N ? cross[r - N][c] : dec[r - N][c - N])),
  )
}

/** Which shape stands behind cards A, B, C in a round. */
export const order = (round: number): Kind[] => rng(31 + round).shuffle([...KINDS])
