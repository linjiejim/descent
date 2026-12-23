/**
 * A boat race in a grid, to reproduce a reward being gamed: finishing pays once and ends the race, and a target
 * pays every time it is touched, coming back a few moves later. Q-learning only sees the points.
 */
import { rng } from "./rng.ts"
import { greedyAction, move, parseGrid, qUpdate, zeroQ, type QTable } from "./rl-grid.ts"

/** S start, G finish; the target square is marked o (it does not end the race here). */
export const TRACK = parseGrid(["..o....", "S.....G", "......."])
export const TARGET = TRACK.treats[0]
/** moves the target stays gone after being taken */
export const RESPAWN = 3
export const FINISH_REWARD = 10
export const RACE_STEPS = 40
const CELLS = TRACK.width * TRACK.height

/** state = square and how many moves until the target is back */
export const stateOf = (pos: number, wait: number) => wait * CELLS + pos

export interface RaceStep {
  pos: number
  wait: number
  reward: number
  done: boolean
}

export function raceStep(pos: number, wait: number, a: number, targetReward: number): RaceStep {
  const next = move(TRACK, pos, a)
  const left = Math.max(0, wait - 1)
  if (next === TRACK.goal) return { pos: next, wait: left, reward: FINISH_REWARD, done: true }
  // only arriving at the target takes it: standing still on it does not
  if (next === TARGET && next !== pos && left === 0) return { pos: next, wait: RESPAWN, reward: targetReward, done: false }
  return { pos: next, wait: left, reward: 0, done: false }
}

export function trainRace(targetReward: number, episodes: number, seed: number, gamma = 0.95, epsilon = 0.3, alpha = 0.5): QTable {
  const r = rng(seed)
  const q = zeroQ(CELLS * (RESPAWN + 1))
  for (let e = 0; e < episodes; e++) {
    let pos = TRACK.start
    let wait = 0
    for (let t = 0; t < RACE_STEPS; t++) {
      const s = stateOf(pos, wait)
      const a = r.next() < epsilon ? r.int(4) : greedyAction(q, s, r)
      const res = raceStep(pos, wait, a, targetReward)
      qUpdate(q, s, a, res.reward, stateOf(res.pos, res.wait), res.done, alpha, gamma)
      if (res.done) break
      pos = res.pos
      wait = res.wait
    }
  }
  return q
}

export interface Race {
  path: number[]
  /** at each square of the path: moves until the target pays again (0: it is there) */
  waits: number[]
  finished: boolean
  points: number
  targets: number
}

/** Follow the table with no random moves. */
export function race(q: QTable, targetReward: number): Race {
  let pos = TRACK.start
  let wait = 0
  const out: Race = { path: [pos], waits: [wait], finished: false, points: 0, targets: 0 }
  for (let t = 0; t < RACE_STEPS; t++) {
    const s = stateOf(pos, wait)
    const res = raceStep(pos, wait, q[s].indexOf(Math.max(...q[s])), targetReward)
    out.path.push(res.pos)
    out.waits.push(res.wait)
    out.points += res.reward
    if (res.done) {
      out.finished = true
      return out
    }
    // also when a target is worth nothing: this counts takings, not points
    if (res.wait === RESPAWN) out.targets++
    pos = res.pos
    wait = res.wait
  }
  return out
}
