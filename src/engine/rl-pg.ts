/**
 * Throwing at a hoop, as a two-knob policy. The policy is a normal distribution over (angle, speed) around the
 * knob values; every shot draws from it. REINFORCE moves the knobs towards the shots that scored above the
 * baseline. The reader turns the same two knobs by hand, against the same noise.
 */
import { rng } from "./rng.ts"

export const G = 9.8
/** The hoop: metres ahead of and above the hand. */
export const HOOP = { x: 4, y: 0.9 }
export const RANGE = { angle: [30, 70], speed: [5, 9] } as const
/** Spread of one shot around the knobs: degrees and metres per second. */
export const SIGMA = { angle: 2, speed: 0.15 }

export interface Knobs {
  angle: number
  speed: number
}

export const clampKnobs = (k: Knobs): Knobs => ({
  angle: Math.min(RANGE.angle[1], Math.max(RANGE.angle[0], k.angle)),
  speed: Math.min(RANGE.speed[1], Math.max(RANGE.speed[0], k.speed)),
})

/** Height of the ball above the hand when it has flown `x` metres (no air drag). */
export function heightAt(k: Knobs, x: number): number {
  const th = (k.angle * Math.PI) / 180
  return x * Math.tan(th) - (G * x * x) / (2 * k.speed ** 2 * Math.cos(th) ** 2)
}

/** How far above (+) or below (−) the hoop the ball passes. */
export const miss = (k: Knobs) => heightAt(k, HOOP.x) - HOOP.y
export const isHit = (k: Knobs) => Math.abs(miss(k)) <= 0.2
/** Reward of a shot: 1 through the middle, falling off smoothly with the miss. */
export const score = (k: Knobs) => Math.exp(-((miss(k) / 0.6) ** 2))

export interface Shot {
  /** the knobs the shot was thrown from */
  mean: Knobs
  shot: Knobs
  reward: number
  hit: boolean
}

/** The standard-normal noise of every shot of a seed: the same for the reader and for the algorithm. */
export function noise(seed: number, n: number): [number, number][] {
  const r = rng(seed)
  return Array.from({ length: n }, () => [r.normal(), r.normal()])
}

export function throwShot(mean: Knobs, z: [number, number]): Shot {
  const shot = { angle: mean.angle + SIGMA.angle * z[0], speed: mean.speed + SIGMA.speed * z[1] }
  return { mean, shot, reward: score(shot), hit: isHit(shot) }
}

// #region rl-reinforce
/** One REINFORCE step on a normal policy: ∇ ln π = (action − mean) / σ², times (reward − baseline). */
export function reinforceStep(mean: Knobs, s: Shot, baseline: number, lr: number): Knobs {
  const adv = s.reward - baseline
  // the step is scaled by σ² per knob, so both knobs move in units of their own spread
  return clampKnobs({
    angle: mean.angle + lr * adv * (s.shot.angle - mean.angle),
    speed: mean.speed + lr * adv * (s.shot.speed - mean.speed),
  })
}
// #endregion

export interface PgRun {
  shots: Shot[]
  /** the knobs after all the updates */
  final: Knobs
}

/**
 * REINFORCE for `n` shots, one update per shot from the second on: the first one only gives the baseline its first
 * value, and sits out in both versions so that the baseline is all they differ in. The baseline is the average
 * reward of the shots so far.
 */
export function reinforce(start: Knobs, seed: number, n: number, lr: number, withBaseline: boolean): PgRun {
  let mean = start
  let sum = 0
  const shots = noise(seed, n).map((z, i) => {
    const s = throwShot(mean, z)
    if (i > 0) mean = reinforceStep(mean, s, withBaseline ? sum / i : 0, lr)
    sum += s.reward
    return s
  })
  return { shots, final: mean }
}

/** The expected reward of the policy at these knobs: the normal noise integrated on a grid out to ±4σ (good to 3 decimals). */
export function expectedScore(mean: Knobs): number {
  const zs = Array.from({ length: 33 }, (_, i) => -4 + i * 0.25)
  const w = zs.map((z) => Math.exp((-z * z) / 2))
  const total = w.reduce((a, b) => a + b, 0) ** 2
  let s = 0
  zs.forEach((a, i) => zs.forEach((b, j) => (s += w[i] * w[j] * score({ angle: mean.angle + SIGMA.angle * a, speed: mean.speed + SIGMA.speed * b }))))
  return s / total
}
