/**
 * A k-armed bandit with 0/1 rewards, and the players the course compares on it. Every outcome is drawn up front
 * from the seed, per arm: the n-th pull of an arm pays the same whoever makes it. So the reader and the
 * algorithms face the same luck, and differ only in which arm they pull.
 */
import { rng } from "./rng.ts"

export interface Bandit {
  /** win probability of each arm */
  p: number[]
  /** table[arm][n]: what the n-th pull of this arm pays (0 or 1) */
  table: number[][]
  seed: number
}

export function makeBandit(seed: number, arms = 5, horizon = 30): Bandit {
  const r = rng(seed)
  const p = Array.from({ length: arms }, () => r.uniform(0.1, 0.9))
  const table = p.map((q) => Array.from({ length: horizon }, () => (r.next() < q ? 1 : 0)))
  return { p, table, seed }
}

export interface Play {
  arms: number[]
  rewards: number[]
  /** pulls and wins per arm */
  n: number[]
  wins: number[]
}

export const emptyPlay = (arms: number): Play => ({ arms: [], rewards: [], n: Array(arms).fill(0), wins: Array(arms).fill(0) })

export function pull(env: Bandit, play: Play, arm: number): Play {
  const reward = env.table[arm][play.n[arm]]
  const n = play.n.slice()
  const wins = play.wins.slice()
  n[arm]++
  wins[arm] += reward
  return { arms: [...play.arms, arm], rewards: [...play.rewards, reward], n, wins }
}

/** The value estimate of an arm: its average reward so far, 0 before the first pull. */
export const estimate = (play: Play, arm: number) => (play.n[arm] ? play.wins[arm] / play.n[arm] : 0)

export type Policy = (play: Play, r: ReturnType<typeof rng>) => number

function argmax(xs: number[], r: ReturnType<typeof rng>): number {
  const top = Math.max(...xs)
  const ties = xs.flatMap((x, i) => (x === top ? [i] : []))
  return ties.length === 1 ? ties[0] : r.choice(ties)
}

// #region rl-bandit-policies
/** With probability ε any arm, otherwise the arm with the highest average so far. */
export const epsilonGreedy =
  (eps: number): Policy =>
  (play, r) =>
    r.next() < eps ? r.int(play.n.length) : argmax(play.n.map((_, a) => estimate(play, a)), r)

/** Every arm once, then the arm with the highest average plus a bonus that is large for rarely pulled arms. */
export const ucb =
  (c: number): Policy =>
  (play, r) => {
    const untried = play.n.indexOf(0)
    if (untried >= 0) return untried
    const t = play.arms.length
    return argmax(play.n.map((n, a) => estimate(play, a) + c * Math.sqrt(Math.log(t) / n)), r)
  }
// #endregion

export function runBandit(env: Bandit, policy: Policy, steps: number): Play {
  const r = rng(env.seed + 7919)
  let play = emptyPlay(env.p.length)
  for (let t = 0; t < steps; t++) play = pull(env, play, policy(play, r))
  return play
}

/** Running total of the rewards: [r1, r1+r2, …]. */
export function cumulative(rewards: number[]): number[] {
  let s = 0
  return rewards.map((x) => (s += x))
}

/**
 * Running total of a policy, averaged over the bandits of seeds 1…seeds: the same choices as runBandit, but the
 * record is updated in place, so thousands of games take a moment.
 */
export function averageTotal(policy: Policy, seeds: number, steps: number, arms = 5): number[] {
  const sum = new Array<number>(steps).fill(0)
  for (let s = 1; s <= seeds; s++) {
    const env = makeBandit(s, arms, steps)
    const r = rng(env.seed + 7919)
    const play = emptyPlay(arms)
    let total = 0
    for (let t = 0; t < steps; t++) {
      const a = policy(play, r)
      const reward = env.table[a][play.n[a]]
      play.arms.push(a)
      play.rewards.push(reward)
      play.n[a]++
      play.wins[a] += reward
      sum[t] += total += reward
    }
  }
  return sum.map((v) => v / seeds)
}
