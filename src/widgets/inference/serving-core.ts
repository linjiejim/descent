/*
 * inference/serving: a queue of requests served by one machine that runs up to `max` of them at once, under a made-up
 * cost model (marked 示意 on the page): one step of a batch of n takes BASE + PER·n ms and gives each of the n
 * requests one token. Reading the prompt costs nothing here. The widgets, the film and the tests call these functions.
 */
import { rng } from "../../engine/rng.ts"

export const BASE_MS = 30
export const PER_MS = 10
export const MAX_BATCH = 4
export const N_REQUESTS = 10

export const stepMs = (n: number): number => BASE_MS + PER_MS * n

export interface Req {
  id: number
  /** ms after the start */
  arrive: number
  /** tokens to generate */
  len: number
}

export type Lengths = "mixed" | "equal"

/** A queue: about one request in three is long. With "equal", all arrive at once with the same length. */
export function makeQueue(seed: number, lengths: Lengths = "mixed", n = N_REQUESTS): Req[] {
  const r = rng(seed)
  let at = 0
  return Array.from({ length: n }, (_, id) => {
    const arrive = at
    at += Math.round(r.uniform(20, 180))
    const long = r.next() < 0.3
    const len = long ? Math.round(r.uniform(30, 45)) : Math.round(r.uniform(4, 12))
    return lengths === "equal" ? { id, arrive: 0, len: 12 } : { id, arrive, len }
  })
}

/** When one request ran: from the first step it took part in to the last, in one of the machine's places. */
export interface Span {
  id: number
  place: number
  start: number
  end: number
}

export interface Served {
  spans: Span[]
  /** by request id */
  first: number[]
  /** when the answer is complete and returned */
  back: number[]
  end: number
}

const blank = (reqs: readonly Req[]): Served => ({ spans: [], first: reqs.map(() => -1), back: reqs.map(() => -1), end: 0 })

/*
 * Static batching: take some requests, run them together until the longest is done, then give all of them back.
 */
export interface StaticState {
  t: number
  /** ids waiting or not yet arrived, in order of arrival */
  left: number[]
  served: Served
}

export const startStatic = (reqs: readonly Req[]): StaticState => ({ t: 0, left: reqs.map((q) => q.id), served: blank(reqs) })

/** Those of `left` that have arrived by now. */
export const waiting = (reqs: readonly Req[], s: StaticState): number[] => s.left.filter((id) => reqs[id].arrive <= s.t)

/** When the next request not yet here arrives, or null. */
export function nextArrival(reqs: readonly Req[], s: StaticState): number | null {
  const later = s.left.map((id) => reqs[id].arrive).filter((a) => a > s.t)
  return later.length ? Math.min(...later) : null
}

export const waitMore = (reqs: readonly Req[], s: StaticState): StaticState => {
  const a = nextArrival(reqs, s)
  return a === null ? s : { ...s, t: a }
}

/** Run a batch of the first `max` waiting requests to the end. No one waiting: nothing happens. */
export function runBatch(reqs: readonly Req[], s: StaticState, max = MAX_BATCH): StaticState {
  const ids = waiting(reqs, s).slice(0, max)
  if (!ids.length) return s
  const served: Served = { spans: [...s.served.spans], first: [...s.served.first], back: [...s.served.back], end: 0 }
  const longest = Math.max(...ids.map((id) => reqs[id].len))
  let t = s.t
  const own = new Map<number, number>()
  for (let step = 1; step <= longest; step++) {
    // every request of the batch stays in the batch until the longest one is done
    t += stepMs(ids.length)
    if (step === 1) ids.forEach((id) => (served.first[id] = t))
    ids.forEach((id) => {
      if (reqs[id].len === step) own.set(id, t)
    })
  }
  ids.forEach((id, place) => {
    served.spans.push({ id, place, start: s.t, end: own.get(id)! })
    served.back[id] = t
  })
  served.end = t
  return { t, left: s.left.filter((id) => !ids.includes(id)), served }
}

export const finished = (s: StaticState): boolean => s.left.length === 0

export type StaticPolicy = "eager" | "full"

/** Eager: start as soon as anyone waits. Full: wait until `max` wait, or no one else is coming. */
export function runStatic(reqs: readonly Req[], policy: StaticPolicy, max = MAX_BATCH): Served {
  let s = startStatic(reqs)
  while (!finished(s)) {
    const w = waiting(reqs, s).length
    const go = policy === "eager" ? w > 0 : w >= max || (w > 0 && nextArrival(reqs, s) === null)
    s = go ? runBatch(reqs, s, max) : waitMore(reqs, s)
  }
  return s.served
}

/** Continuous batching: after every step, finished requests leave at once and waiting ones join. */
export function runContinuous(reqs: readonly Req[], max = MAX_BATCH): Served {
  const served = blank(reqs)
  const queue = reqs.map((q) => q.id)
  const places: ({ id: number; done: number; start: number } | null)[] = Array.from({ length: max }, () => null)
  let t = 0
  let next = 0
  while (next < queue.length || places.some(Boolean)) {
    for (let p = 0; p < max; p++)
      if (!places[p] && next < queue.length && reqs[queue[next]].arrive <= t) places[p] = { id: queue[next++], done: 0, start: t }
    const n = places.filter(Boolean).length
    if (!n) {
      t = reqs[queue[next]].arrive
      continue
    }
    t += stepMs(n)
    for (let p = 0; p < max; p++) {
      const a = places[p]
      if (!a) continue
      if (++a.done === 1) served.first[a.id] = t
      if (a.done === reqs[a.id].len) {
        served.spans.push({ id: a.id, place: p, start: a.start, end: t })
        served.back[a.id] = t
        places[p] = null
      }
    }
  }
  served.end = t
  return served
}

export interface Metrics {
  /** ms until the last answer is back */
  total: number
  /** tokens per second over that time */
  rate: number
  /** mean ms from arrival to the first token */
  firstWait: number
  /** mean ms from arrival to the whole answer */
  answerWait: number
}

export function metrics(reqs: readonly Req[], s: Served): Metrics {
  const mean = (f: (q: Req) => number) => reqs.reduce((a, q) => a + f(q), 0) / reqs.length
  const tokens = reqs.reduce((a, q) => a + q.len, 0)
  return { total: s.end, rate: (tokens * 1000) / s.end, firstWait: mean((q) => s.first[q.id] - q.arrive), answerWait: mean((q) => s.back[q.id] - q.arrive) }
}
