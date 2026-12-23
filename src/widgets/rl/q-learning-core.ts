/*
 * The maze of 「Q 学习」: the same small world for the reader's walk, the table and the film.
 */
import { parseGrid, shortestSteps, trainQ, greedyPath, type QConfig } from "@/engine/rl-grid.ts"

/** S start, G the flag (+10), o a small treat (+2), x a pit (−10). */
export const MAZE = parseGrid(["S...", ".#.x", "....", "o.#G"])
export const SHORTEST = shortestSteps(MAZE)
export const EPISODES = 200
export const MAX_STEPS = 100
export const DEFAULTS = { alpha: 0.5, gamma: 0.95, epsilon: 0.1 }

export type Settings = typeof DEFAULTS
export const config = (s: Settings): QConfig => ({ ...s, maxSteps: MAX_STEPS })

export function after(s: Settings, episodes: number, seed: number) {
  const { q, history } = trainQ(MAZE, config(s), episodes, seed)
  const path = greedyPath(MAZE, q)
  return { q, history, path }
}

/** Is the path the table points along a shortest one to the flag? */
export const isShortest = (p: { reachedGoal: boolean; path: number[] }) => p.reachedGoal && p.path.length - 1 === SHORTEST

/** First episode count (1-based) after which the greedy path is a shortest one, or null. */
export function firstShortest(s: Settings, seed: number): number | null {
  for (let n = 1; n <= EPISODES; n++) if (isShortest(after(s, n, seed).path)) return n
  return null
}
