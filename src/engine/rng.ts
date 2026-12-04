/**
 * Seeded random numbers. Every random draw in the course comes from here, never from Math.random(),
 * so the same seed gives the same weights, batches, samples and loss curve on every machine.
 *
 * Generator: mulberry32 (32-bit state, period 2^32), seeded through a splitmix32 scramble so nearby
 * seeds (1, 2, 3) give unrelated streams. Normals use Box–Muller.
 */

export class Rng {
  private state: number
  private spare: number | null = null

  constructor(seed: number) {
    // splitmix32 scramble of the seed
    let z = (seed | 0) + 0x9e3779b9
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b)
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35)
    this.state = (z ^ (z >>> 16)) >>> 0
  }

  /** Uniform in [0, 1). */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** Uniform in [lo, hi). */
  uniform(lo = 0, hi = 1): number {
    return lo + (hi - lo) * this.next()
  }

  /** Integer in [0, n). */
  int(n: number): number {
    return Math.floor(this.next() * n)
  }

  /** Normal(mean, std). */
  normal(mean = 0, std = 1): number {
    if (this.spare !== null) {
      const s = this.spare
      this.spare = null
      return mean + std * s
    }
    let u = 0
    while (u === 0) u = this.next()
    const v = this.next()
    const r = Math.sqrt(-2 * Math.log(u))
    this.spare = r * Math.sin(2 * Math.PI * v)
    return mean + std * r * Math.cos(2 * Math.PI * v)
  }

  /** Shuffle in place (Fisher–Yates) and return the same array. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(i + 1)
      const tmp = items[i]
      items[i] = items[j]
      items[j] = tmp
    }
    return items
  }

  /** One element, uniformly. */
  choice<T>(items: readonly T[]): T {
    return items[this.int(items.length)]
  }

  /** k distinct indices from [0, n), in random order. */
  sample(n: number, k: number): number[] {
    const idx = Array.from({ length: n }, (_, i) => i)
    for (let i = 0; i < Math.min(k, n); i++) {
      const j = i + this.int(n - i)
      const tmp = idx[i]
      idx[i] = idx[j]
      idx[j] = tmp
    }
    return idx.slice(0, Math.min(k, n))
  }

  /** An index drawn with probability proportional to weights[i] (weights need not sum to 1). */
  categorical(weights: ArrayLike<number>): number {
    let total = 0
    for (let i = 0; i < weights.length; i++) total += weights[i]
    let r = this.next() * total
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i]
      if (r < 0) return i
    }
    // rounding left r a hair above 0: return the last index with weight
    for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i
    return weights.length - 1
  }

  /** A new independent generator derived from this one (for giving a sub-task its own stream). */
  fork(): Rng {
    return new Rng(Math.floor(this.next() * 4294967296))
  }
}

export function rng(seed: number): Rng {
  return new Rng(seed)
}
