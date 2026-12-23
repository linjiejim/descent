/** 条件与引导: the blind round (four batches of one digit at four strengths) and the 2-D strength slider. */
import { rng } from "@/engine"
import { decodeLatent, latentFrames, scoreBatch } from "./mnist-core"

export const STRENGTHS = [0, 1, 3, 8]
export const BATCH = 8
export const SAMPLE_STEPS = 20
export const DIGITS_BY_ROUND = [4, 7, 2, 5, 3, 8]

export const digitOf = (round: number) => DIGITS_BY_ROUND[round % DIGITS_BY_ROUND.length]

export function batchFor(digit: number, strength: number, round: number): Float32Array {
  return decodeLatent(latentFrames(digit, strength, SAMPLE_STEPS, BATCH, 40 + round)[SAMPLE_STEPS])
}

/** The round's four batches in shuffled order, with what each really is. */
export function blindRound(round: number) {
  const digit = digitOf(round)
  return rng(70 + round)
    .shuffle([...STRENGTHS])
    .map((strength) => ({ strength, images: batchFor(digit, strength, round) }))
}

/** The classifier's reading of one strength over all ten digits, 24 images each: what the lesson quotes. */
export function hitRate(strength: number): number {
  let sum = 0
  for (let d = 0; d < 10; d++) sum += scoreBatch(decodeLatent(latentFrames(d, strength, SAMPLE_STEPS, 24, 100 + d)[SAMPLE_STEPS]), d).hit
  return sum / 10
}
