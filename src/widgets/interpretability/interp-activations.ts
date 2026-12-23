/*
 * The activations the chapter 可解释性 looks at: the residual stream of the poem model of start/play
 * (2 blocks, 64 numbers per position). "Layer" 0 is what enters the first block (token + position vector),
 * 1 what leaves the first block, 2 what leaves the second.
 */
import { layerNorm, linear, noGrad, rng, softmaxVec, tensor } from "../../engine/index.ts"
import type { PlayModel } from "../start/play-model.ts"

export const LAYERS = [0, 1, 2] as const
export type Layer = (typeof LAYERS)[number]
export const LAYER_NAMES = ["进第 1 层之前", "第 1 层之后", "第 2 层之后"] as const

/** Held-out poems, as scripts/data/start/train-play.ts set them aside (shuffle with seed 1, the last 366). */
export const VAL_POEMS = 366
export function splitPoems(play: PlayModel): { train: number[]; held: number[] } {
  const order = rng(1).shuffle(play.corpus.poems.map((_, i) => i))
  return { train: order.slice(0, -VAL_POEMS), held: order.slice(-VAL_POEMS) }
}

/** newline + text, as ids: what the model reads. */
export const idsOf = (play: PlayModel, text: string): number[] => [play.nl, ...play.tok.encode(text)]

/** The residual stream at the three layers for one sequence; each is [T × 64]. */
export function residuals(play: PlayModel, ids: readonly number[]): [Float32Array, Float32Array, Float32Array] {
  const { trace } = noGrad(() => play.model.forward(ids, 1, ids.length, { trace: true, lastOnly: true }))
  const t = trace!
  const x0 = t.tokEmb.map((v, i) => v + t.posEmb[i])
  return [x0, t.layers[0].residOut, t.layers[1].residOut]
}

/** The logit lens: hand one position's vector at any layer straight to the model's own output step. */
export function lens(play: PlayModel, x: Float32Array): number[] {
  const m = play.model
  const logits = noGrad(() => linear(layerNorm(tensor(new Float32Array(x), [1, x.length]), m.lnfW, m.lnfB), m.wte, null)).data
  return softmaxVec(Array.from(logits))
}
