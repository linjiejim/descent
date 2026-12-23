import { countParams, noGrad } from "../../engine/index.ts"
import type { PlayModel } from "../start/play-model.ts"
import { PROMPT, SENTENCE, ids } from "./heads-mask-data.ts"
import { run } from "./heads-mask-model.ts"

const r3 = (x: number) => Math.round(x * 1000) / 1000

/** The head whose scores the film draws when it explains the mask (layer, head, from 0). */
export const MASK_HEAD = [0, 0] as const

/** Everything the film shows that comes from the model: see scripts/data/attention/heads-mask-numbers.ts. */
export function computeNumbers(play: PlayModel) {
  const { model } = play
  const { nLayer, nHead, nEmbd, vocabSize, blockSize } = model.config
  const maps = run(model, ids(play, SENTENCE)).att.map((att) => {
    const T = att.length / nHead
    const n = Math.sqrt(T)
    return Array.from({ length: nHead }, (_, h) => Array.from({ length: n }, (_, t) => Array.from(att.subarray((h * n + t) * n, (h * n + t + 1) * n), r3)))
  })
  // the scores of one head on the prompt, including the pairs the mask hides: q·k/√d from the engine's trace
  const input = ids(play, PROMPT)
  const trace = noGrad(() => model.forward(input, 1, input.length, { trace: true }).trace!)
  const [l, h] = MASK_HEAD
  const hs = nEmbd / nHead
  const { q, k } = trace.layers[l]
  const scores = input.map((_, t) =>
    input.map((_, s) => {
      let dot = 0
      for (let i = 0; i < hs; i++) dot += q[t * nEmbd + h * hs + i] * k[s * nEmbd + h * hs + i]
      return r3(dot / Math.sqrt(hs))
    }),
  )
  const weights = scores.map((row, t) => {
    const e = row.slice(0, t + 1).map(Math.exp)
    const sum = e.reduce((a, b) => a + b, 0)
    return row.map((_, s) => (s <= t ? r3(e[s] / sum) : 0))
  })
  // parameters of one layer's attention (q, k, v and the output projection), and of the whole model, by head count
  const attentionParams = 3 * nEmbd * nEmbd + 3 * nEmbd + nEmbd * nEmbd + nEmbd
  return {
    nLayer,
    nHead,
    width: nEmbd,
    headWidth: hs,
    maps,
    scores,
    weights,
    attentionParams,
    modelParams: countParams({ vocabSize, blockSize, nLayer, nHead, nEmbd }),
    modelParamsOneHead: countParams({ vocabSize, blockSize, nLayer, nHead: 1, nEmbd }),
  }
}
