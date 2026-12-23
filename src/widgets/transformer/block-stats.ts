/*
 * What the film of transformer/block draws, from one run of the model: block 1's vectors for the sentence, the
 * comma's numbers, and its attention weights. Ablation numbers are deliberately not here: the reader bets on them.
 */
import type { PlayModel } from "../start/play-model.ts"
import { SENTENCE, length, meanWeights, row, run, sentenceIds, std } from "./block-model.ts"

const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0 // + 0: JSON has no −0
const vec = (v: ArrayLike<number>) => Array.from(v, r3)

export function computeBlockNumbers(play: PlayModel) {
  const ids = sentenceIds(play)
  const b = run(play.model, ids).blocks[0]
  const { nEmbd: C, nHead, nLayer } = play.model.config
  const T = ids.length
  const pos = T - 1
  const at = (a: Float32Array) => row(a, pos, C)
  return {
    sentence: SENTENCE,
    nLayer,
    nHead,
    width: C,
    hidden: 4 * C,
    params: play.params,
    /** block 1's input, one vector per position (the newline first) */
    residIn: Array.from({ length: T }, (_, t) => vec(row(b.residIn, t, C))),
    x: vec(at(b.residIn)),
    attn: vec(at(b.attnOut)),
    mid: vec(at(b.residMid)),
    norm: vec(at(b.norm1)),
    xLen: r3(length(at(b.residIn))),
    attnLen: r3(length(at(b.attnOut))),
    midLen: r3(length(at(b.residMid))),
    xStd: r3(std(at(b.residIn))),
    /** of (x − mean)/std, before the learned gain and offset: 1 by construction */
    weights: vec(meanWeights(b.att, nHead, T, pos)),
  }
}
