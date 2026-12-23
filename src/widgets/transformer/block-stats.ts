/*
 * What the film of transformer/block draws, from one run of the model: block 1's vectors for the sentence, the
 * comma's numbers, and its attention weights. Ablation numbers are deliberately not here: the reader bets on them.
 */
import type { PlayModel } from "../start/play-model.ts"
import { SENTENCE, length, mean, meanWeights, row, run, sentenceIds, std } from "./block-model.ts"

const r3 = (x: number) => Math.round(x * 1000) / 1000 + 0 // + 0: JSON has no −0
const vec = (v: ArrayLike<number>) => Array.from(v, r3)

export function computeBlockNumbers(play: PlayModel) {
  const ids = sentenceIds(play)
  const b = run(play.model, ids).blocks[0]
  const { nEmbd: C, nHead, nLayer } = play.model.config
  const T = ids.length
  const pos = T - 1
  const at = (a: Float32Array) => row(a, pos, C)
  const blk = play.model.blocks[0]
  const x = Array.from(at(b.residIn))
  const z = x.map((v) => (v - mean(x)) / Math.sqrt(std(x) ** 2 + 1e-5))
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
    /** (x − mean)/√(var + eps): the layer norm before its learned gain and offset */
    z: vec(z),
    /** z times the gain */
    gained: vec(z.map((v, i) => v * blk.ln1w.data[i])),
    /** block 1's first layer norm, as the attention reads it */
    norm: vec(at(b.norm1)),
    normStd: r3(std(at(b.norm1))),
    /** what each position's MLP reads: after the attention is added back and normalized again */
    mlpIn: Array.from({ length: T }, (_, t) => vec(row(b.norm2, t, C))),
    xLen: r3(length(at(b.residIn))),
    attnLen: r3(length(at(b.attnOut))),
    midLen: r3(length(at(b.residMid))),
    xStd: r3(std(at(b.residIn))),
    /** unrounded, so the film writes the same two decimals as the experiment */
    weights: meanWeights(b.att, nHead, T, pos),
  }
}
