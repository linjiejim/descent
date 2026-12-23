/*
 * The slot machines of 「没有标准答案怎么学」: the settings the page, the film and the tests share.
 */
import { averageTotal, epsilonGreedy, makeBandit, ucb, type Policy } from "@/engine/rl-bandit.ts"

export const ARMS = 5
export const PULLS = 30
export const LONG = 200
export const EPS = 0.1
export const UCB_C = 0.5
export const SEEDS = 500

export const PLAYERS = {
  greedy: { label: "纯贪心", policy: epsilonGreedy(0) },
  eps: { label: "ε-贪心（ε = 0.1）", policy: epsilonGreedy(EPS) },
  ucb: { label: "UCB", policy: ucb(UCB_C) },
} as const

const cache = new Map<string, number[]>()
function cached(key: string, policy: Policy): number[] {
  let v = cache.get(key)
  if (!v) cache.set(key, (v = averageTotal(policy, SEEDS, LONG, ARMS)))
  return v
}

/** Average running total over SEEDS machines, LONG pulls. */
export const averageOf = (who: keyof typeof PLAYERS) => cached(who, PLAYERS[who].policy)
export const averageEps = (eps: number) => cached(`eps:${eps}`, epsilonGreedy(eps))

/** Average total of the machine's best arm if it were known from the start. */
export function averageBest(pulls: number): number {
  let s = 0
  for (let seed = 1; seed <= SEEDS; seed++) s += Math.max(...makeBandit(seed, ARMS, 1).p)
  return (s / SEEDS) * pulls
}
