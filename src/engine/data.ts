/**
 * Data helpers: random training batches from a token stream, a synthetic corpus for tests and benchmarks,
 * and small 2-D point sets for the classification lessons. All seeded.
 */
import type { Rng } from "./rng.ts"

export interface Batch {
  /** B·T input ids, sequence by sequence */
  x: Int32Array
  /** B·T targets: y[i] is the token after x[i] */
  y: Int32Array
}

/** B random windows of T tokens from `data`, each paired with the same window shifted by one. */
// #region get-batch
export function getBatch(data: ArrayLike<number>, B: number, T: number, random: Rng): Batch {
  if (data.length < T + 1) throw new Error(`need at least ${T + 1} tokens, have ${data.length}`)
  const x = new Int32Array(B * T)
  const y = new Int32Array(B * T)
  for (let b = 0; b < B; b++) {
    const start = random.int(data.length - T)
    for (let t = 0; t < T; t++) {
      x[b * T + t] = data[start + t]
      y[b * T + t] = data[start + t + 1] // the target is simply the next token
    }
  }
  return { x, y }
}
// #endregion

const SUBJECTS = ["the cat", "a dog", "the bird", "my friend", "the old man", "a child", "the fox", "her sister"]
const VERBS = ["sees", "likes", "chases", "finds", "helps", "watches", "follows", "calls"]
const OBJECTS = ["the ball", "a fish", "the moon", "the river", "a small boat", "the red door", "the garden", "a song"]
const ENDINGS = [".", ".", ".", " today.", " again.", " at night."]

/**
 * A made-up English corpus from a tiny grammar ("the cat chases a fish today."), about `nChars` long.
 * Lowercase letters, space, period and newline: a ~28-character vocabulary with real but simple structure.
 * Only for tests and benchmarks; course text comes from real corpora.
 */
export function syntheticCorpus(random: Rng, nChars: number): string {
  const lines: string[] = []
  let length = 0
  while (length < nChars) {
    const line = `${random.choice(SUBJECTS)} ${random.choice(VERBS)} ${random.choice(OBJECTS)}${random.choice(ENDINGS)}`
    lines.push(line)
    length += line.length + 1
  }
  return lines.join("\n").slice(0, nChars)
}

export interface Points {
  points: [number, number][]
  labels: number[]
}

/** Two interleaving half circles (labels 0 and 1), like scikit-learn's make_moons. */
export function moons(n: number, noise: number, random: Rng): Points {
  const points: [number, number][] = []
  const labels: number[] = []
  for (let i = 0; i < n; i++) {
    const label = i % 2
    const a = random.uniform(0, Math.PI)
    const x = label === 0 ? Math.cos(a) : 1 - Math.cos(a)
    const y = label === 0 ? Math.sin(a) : 0.5 - Math.sin(a)
    points.push([x + random.normal(0, noise), y + random.normal(0, noise)])
    labels.push(label)
  }
  return { points, labels }
}

/** A disc (label 1) inside a ring (label 0). */
export function circles(n: number, noise: number, random: Rng): Points {
  const points: [number, number][] = []
  const labels: number[] = []
  for (let i = 0; i < n; i++) {
    const label = i % 2
    const r = label === 1 ? random.uniform(0, 0.5) : random.uniform(0.8, 1.1)
    const a = random.uniform(0, 2 * Math.PI)
    points.push([r * Math.cos(a) + random.normal(0, noise), r * Math.sin(a) + random.normal(0, noise)])
    labels.push(label)
  }
  return { points, labels }
}

/** Two spirals wound around each other (hard for a straight line, easy for a small MLP). */
export function spirals(n: number, noise: number, random: Rng): Points {
  const points: [number, number][] = []
  const labels: number[] = []
  for (let i = 0; i < n; i++) {
    const label = i % 2
    const t = random.uniform(0.25, 1)
    const a = 3 * Math.PI * t + label * Math.PI
    points.push([t * Math.cos(a) + random.normal(0, noise), t * Math.sin(a) + random.normal(0, noise)])
    labels.push(label)
  }
  return { points, labels }
}
