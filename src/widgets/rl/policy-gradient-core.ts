/*
 * The hoop of 「策略梯度」: the settings the page, the film and the tests share.
 */
import { expectedScore, reinforce, type Knobs } from "@/engine/rl-pg.ts"

export const START: Knobs = { angle: 45, speed: 6.3 }
export const SHOTS = 30
export const LR = 1
export const SEEDS = 200

/** The expected score of the knobs each seed ends with, after `shots` shots. */
export function finals(shots: number, baseline: boolean, lr = LR, seeds = SEEDS): number[] {
  return Array.from({ length: seeds }, (_, i) => expectedScore(reinforce(START, i + 1, shots, lr, baseline).final))
}

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
export const below = (xs: number[], v: number) => xs.filter((x) => x < v).length
