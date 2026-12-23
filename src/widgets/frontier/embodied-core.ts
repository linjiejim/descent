/* frontier/embodied: a flat two-link arm told to touch a ball. See (a camera that may be shifted), say (a RULE
 * PROGRAM stands in for the model: it writes the goal as two binned numbers, the way RT-2 writes actions as
 * tokens), do (inverse kinematics with the arm as drawn, carried out by the arm as built). All plain geometry. */
import { rng } from "@/engine"

export interface Vec { x: number; y: number }
export interface World {
  /** cm the camera shifts everything it sees, to the right and up */
  shift: number
  /** how much longer the real forearm is than the one the program believes in, as a fraction */
  longer: number
  /** how many steps the coordinate range is cut into */
  bins: number
  /** looks and corrections after the first move */
  looks: number
  /** whether the camera also sees the hand */
  seesHand: boolean
}

export const UPPER = 20
export const FORE = 20
export const RANGE = 40 // coordinates are written over −RANGE…RANGE
export const TOUCH = 1.5 // cm between fingertip and ball centre that counts
export const NOISE = 0.1 // cm, the camera's own jitter
export const BALLS = 100
export const BINS = [16, 64, 256]
export const LOOKS = 4

export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)

export function balls(): Vec[] {
  const r = rng(5)
  return Array.from({ length: BALLS }, () => {
    const radius = r.uniform(14, 32), angle = r.uniform(0.2, Math.PI - 0.2)
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) }
  })
}

export const binOf = (v: number, bins: number) => Math.min(bins - 1, Math.max(0, Math.floor(((v + RANGE) / (2 * RANGE)) * bins)))
export const centre = (bin: number, bins: number) => -RANGE + ((bin + 0.5) * 2 * RANGE) / bins

/** joint angles that put an arm of the believed lengths at `goal` (clamped to what it can reach) */
export function solve(goal: Vec): [number, number] {
  const c = Math.max(-1, Math.min(1, (goal.x * goal.x + goal.y * goal.y - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE)))
  const elbow = Math.acos(c)
  const shoulder = Math.atan2(goal.y, goal.x) - Math.atan2(FORE * Math.sin(elbow), UPPER + FORE * Math.cos(elbow))
  return [shoulder, elbow]
}

/** where the elbow and the fingertip of the arm as built end up */
export function reach([a, b]: [number, number], longer: number): { elbow: Vec; hand: Vec } {
  const elbow = { x: UPPER * Math.cos(a), y: UPPER * Math.sin(a) }
  const fore = FORE * (1 + longer)
  return { elbow, hand: { x: elbow.x + fore * Math.cos(a + b), y: elbow.y + fore * Math.sin(a + b) } }
}

export interface Step { seenBall: Vec; said: [number, number]; elbow: Vec; hand: Vec; miss: number }

/** one ball, start to finish: the first move and then `looks` corrections */
export function attempt(ball: Vec, w: World, at = 0): Step[] {
  const r = rng(1000 + at)
  const see = (p: Vec): Vec => ({ x: p.x + w.shift + r.normal(0, NOISE), y: p.y + w.shift + r.normal(0, NOISE) })
  const steps: Step[] = []
  let goal = see(ball)
  let seenBall = goal
  for (let i = 0; i <= w.looks; i++) {
    const said: [number, number] = [binOf(goal.x, w.bins), binOf(goal.y, w.bins)]
    const { elbow, hand } = reach(solve({ x: centre(said[0], w.bins), y: centre(said[1], w.bins) }), w.longer)
    steps.push({ seenBall, said, elbow, hand, miss: dist(hand, ball) })
    // look again: move the goal by what still seems to be missing; without seeing the hand it can only look at the ball
    seenBall = see(ball)
    if (w.seesHand) {
      const seenHand = see(hand)
      goal = { x: goal.x + seenBall.x - seenHand.x, y: goal.y + seenBall.y - seenHand.y }
    } else goal = seenBall
  }
  return steps
}

export function score(w: World): { touched: number; typical: number } {
  const misses = balls().map((b, i) => attempt(b, w, i).at(-1)!.miss).sort((a, b) => a - b)
  return { touched: misses.filter((m) => m <= TOUCH).length, typical: (misses[BALLS / 2 - 1] + misses[BALLS / 2]) / 2 }
}
