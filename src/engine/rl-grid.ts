/**
 * Grid worlds and tabular Q-learning. A cell is row * width + column; the actions are up, right, down, left.
 * Walking into a wall or off the board stays put. Rewards: every step costs a little, a pit ends the episode
 * with a penalty, the goal ends it with a prize. A world may also hold a small treat that ends the episode too.
 */
import { rng } from "./rng.ts"

export const ACTIONS = ["上", "右", "下", "左"] as const
const DR = [-1, 0, 1, 0]
const DC = [0, 1, 0, -1]

export interface GridWorld {
  width: number
  height: number
  start: number
  goal: number
  pits: number[]
  walls: number[]
  treats: number[]
  rewards: { step: number; pit: number; goal: number; treat: number }
}

export interface StepResult {
  next: number
  reward: number
  done: boolean
}

/** Rows of characters: S start, G goal, # wall, x pit, o treat, . empty. */
export function parseGrid(rows: string[], rewards = { step: 0, pit: -10, goal: 10, treat: 2 }): GridWorld {
  const width = rows[0].length
  const g: GridWorld = { width, height: rows.length, start: 0, goal: 0, pits: [], walls: [], treats: [], rewards }
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const i = y * width + x
      if (c === "S") g.start = i
      else if (c === "G") g.goal = i
      else if (c === "x") g.pits.push(i)
      else if (c === "#") g.walls.push(i)
      else if (c === "o") g.treats.push(i)
    }),
  )
  return g
}

export function move(g: GridWorld, s: number, a: number): number {
  const row = Math.floor(s / g.width) + DR[a]
  const col = (s % g.width) + DC[a]
  if (row < 0 || row >= g.height || col < 0 || col >= g.width) return s
  const next = row * g.width + col
  return g.walls.includes(next) ? s : next
}

export function gridStep(g: GridWorld, s: number, a: number): StepResult {
  const next = move(g, s, a)
  if (next === g.goal) return { next, reward: g.rewards.goal, done: true }
  if (g.pits.includes(next)) return { next, reward: g.rewards.pit, done: true }
  if (g.treats.includes(next)) return { next, reward: g.rewards.treat, done: true }
  return { next, reward: g.rewards.step, done: false }
}

export type QTable = number[][]
export const zeroQ = (states: number, actions = 4): QTable => Array.from({ length: states }, () => Array(actions).fill(0))

// #region rl-q-update
/** One Q-learning update: move Q(s, a) a step α towards r + γ · max Q(s′, ·); a finished episode has no s′. */
export function qUpdate(q: QTable, s: number, a: number, r: number, next: number, done: boolean, alpha: number, gamma: number): number {
  const target = r + (done ? 0 : gamma * Math.max(...q[next]))
  q[s][a] += alpha * (target - q[s][a])
  return q[s][a]
}
// #endregion

export interface QConfig {
  alpha: number
  gamma: number
  epsilon: number
  maxSteps: number
}

export interface Episode {
  /** states visited, the start first */
  path: number[]
  /** sum of rewards */
  total: number
  reachedGoal: boolean
}

export function greedyAction(q: QTable, s: number, r: ReturnType<typeof rng>): number {
  const top = Math.max(...q[s])
  const ties = q[s].flatMap((v, i) => (v === top ? [i] : []))
  return ties.length === 1 ? ties[0] : r.choice(ties)
}

/** One episode of ε-greedy Q-learning; updates q in place. */
export function qEpisode(g: GridWorld, q: QTable, cfg: QConfig, r: ReturnType<typeof rng>): Episode {
  let s = g.start
  const path = [s]
  let total = 0
  for (let t = 0; t < cfg.maxSteps; t++) {
    const a = r.next() < cfg.epsilon ? r.int(4) : greedyAction(q, s, r)
    const res = gridStep(g, s, a)
    qUpdate(q, s, a, res.reward, res.next, res.done, cfg.alpha, cfg.gamma)
    total += res.reward
    s = res.next
    path.push(s)
    if (res.done) return { path, total, reachedGoal: s === g.goal }
  }
  return { path, total, reachedGoal: false }
}

export function trainQ(g: GridWorld, cfg: QConfig, episodes: number, seed: number) {
  const r = rng(seed)
  const q = zeroQ(g.width * g.height)
  const history: Episode[] = []
  for (let i = 0; i < episodes; i++) history.push(qEpisode(g, q, cfg, r))
  return { q, history }
}

/** Follow the best action from the start, no exploring; ties go to the first action. */
export function greedyPath(g: GridWorld, q: QTable, maxSteps = g.width * g.height): Episode {
  let s = g.start
  const path = [s]
  let total = 0
  for (let t = 0; t < maxSteps; t++) {
    const res = gridStep(g, s, q[s].indexOf(Math.max(...q[s])))
    total += res.reward
    s = res.next
    path.push(s)
    if (res.done) return { path, total, reachedGoal: s === g.goal }
  }
  return { path, total, reachedGoal: false }
}

/** Fewest steps from start to goal that never enters a pit (breadth-first search over the known map). */
export function shortestSteps(g: GridWorld): number {
  const dist = new Map([[g.start, 0]])
  const queue = [g.start]
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i]
    for (let a = 0; a < 4; a++) {
      const n = move(g, s, a)
      if (dist.has(n) || g.pits.includes(n) || g.treats.includes(n)) continue
      dist.set(n, dist.get(s)! + 1)
      if (n === g.goal) return dist.get(n)!
      queue.push(n)
    }
  }
  return Infinity
}
