/*
 * Runs the 「什么时候不需要深度学习」 trainings without freezing the page. Each training is a generator
 * (which-model.ts); a queue steps the one at the front for about 10 ms, gives the page a turn, and goes on. Results are
 * kept for the visit, keyed by case, condition and method, so the lab, the numbers in the film and a second look
 * share one run. `now()` finishes a result on the spot (tests, and a frame of the film that needs it before the queue
 * got there): same generator, same numbers.
 */
import * as React from "react"
import { CASES, caseById, makeDataset, score, training, type CaseId, type Dataset, type MethodId, type MethodResult, type Predictor, type Training } from "./which-model"

export interface Done extends MethodResult {
  predict: Predictor
}

const key = (id: CaseId, variant: boolean, m: MethodId) => `${id}:${variant ? 1 : 0}:${m}`

const datasets = new Map<string, Dataset>()
export function dataset(id: CaseId, variant: boolean): Dataset {
  const k = `${id}:${variant ? 1 : 0}`
  let d = datasets.get(k)
  if (!d) datasets.set(k, (d = makeDataset(id, variant)))
  return d
}

const results = new Map<string, Done>()
const running = new Map<string, { gen: Training; progress: number }>()
const queue: string[] = []
const listeners = new Set<() => void>()
let version = 0
const notify = () => {
  version++
  listeners.forEach((l) => l())
}

function parse(k: string): [CaseId, boolean, MethodId] {
  const [id, v, m] = k.split(":")
  return [id as CaseId, v === "1", m as MethodId]
}

function finish(k: string, predict: Predictor): Done {
  const [id, variant, method] = parse(k)
  const ds = dataset(id, variant)
  const test = score(ds, predict, "test")
  // the rule fits nothing: its "training" score is the same rows' score
  const done: Done = { method, test, train: method === "rule" ? test : score(ds, predict, "train"), predict }
  results.set(k, done)
  running.delete(k)
  return done
}

/** A finished result, or undefined while it isn't. */
export function result(id: CaseId, variant: boolean, m: MethodId): Done | undefined {
  return results.get(key(id, variant, m))
}

/**
 * 「算运费」 with the new price table trains on the very same old orders: its models are the default's, scored on
 * new prices. Reuse the trained one instead of training it twice.
 */
function shared(k: string): Predictor | null {
  const [id, variant, m] = parse(k)
  if (id !== "fee" || !variant || m === "rule") return null
  return results.get(key(id, false, m))?.predict ?? null
}

/** The result, trained right now if it isn't yet (in one go: use where a few hundred ms are acceptable). */
export function now(id: CaseId, variant: boolean, m: MethodId): Done {
  const k = key(id, variant, m)
  const have = results.get(k)
  if (have) return have
  if (id === "fee" && variant && m !== "rule") now(id, false, m)
  const reuse = shared(k)
  if (reuse) {
    const done = finish(k, reuse)
    notify()
    return done
  }
  const job = running.get(k) ?? { gen: training(id, variant, m, dataset(id, variant)), progress: 0 }
  for (;;) {
    const r = job.gen.next()
    if (r.done) {
      const done = finish(k, r.value)
      const i = queue.indexOf(k)
      if (i >= 0) queue.splice(i, 1)
      notify()
      return done
    }
  }
}

let ticking = false
function tick() {
  ticking = false
  const until = performance.now() + 10
  while (queue.length && performance.now() < until) {
    const k = queue[0]
    if (results.has(k)) {
      queue.shift()
      continue
    }
    const reuse = running.has(k) ? null : shared(k)
    if (reuse) {
      finish(k, reuse)
      queue.shift()
      continue
    }
    let job = running.get(k)
    if (!job) {
      const [id, variant, m] = parse(k)
      running.set(k, (job = { gen: training(id, variant, m, dataset(id, variant)), progress: 0 }))
    }
    const r = job.gen.next()
    if (r.done) {
      finish(k, r.value)
      queue.shift()
    } else job.progress = r.value
  }
  notify()
  if (queue.length) schedule()
}
function schedule() {
  if (ticking) return
  ticking = true
  setTimeout(tick, 0)
}

/** Queue every method of a case (in the case's order); results arrive through useCase. */
export function start(id: CaseId, variant: boolean) {
  // the fee case's switch scores the default's models: train those first
  if (id === "fee" && variant) for (const m of caseById(id).methods) if (!results.has(key(id, false, m)) && !queue.includes(key(id, false, m))) queue.push(key(id, false, m))
  for (const m of caseById(id).methods) {
    const k = key(id, variant, m)
    if (!results.has(k) && !queue.includes(k)) queue.push(k)
  }
  schedule()
}

/** Queue a list of results in the background (the film warms up the ones it draws). */
export function warm(list: [CaseId, boolean, MethodId][]) {
  for (const [id, v, m] of list) {
    const k = key(id, v, m)
    if (!results.has(k) && !queue.includes(k)) queue.push(k)
  }
  schedule()
}

/** Drop everything queued that isn't started (when the lab goes away). */
export function cancelQueued() {
  for (let i = queue.length - 1; i >= 0; i--) if (!running.has(queue[i])) queue.splice(i, 1)
}

export interface CaseState {
  results: Partial<Record<MethodId, Done>>
  /** 0–1 across the case's methods */
  progress: number
  /** the method being trained, if any */
  current: MethodId | null
  done: boolean
}

export function caseState(id: CaseId, variant: boolean): CaseState {
  const def = caseById(id)
  const res: Partial<Record<MethodId, Done>> = {}
  let progress = 0
  let current: MethodId | null = null
  for (const m of def.methods) {
    const k = key(id, variant, m)
    const r = results.get(k)
    if (r) {
      res[m] = r
      progress += 1
    } else {
      const job = running.get(k)
      if (job) {
        progress += job.progress
        current = current ?? m
      } else if (queue.includes(k)) current = current ?? m
    }
  }
  const n = def.methods.length
  return { results: res, progress: progress / n, current, done: Object.keys(res).length === n }
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** The live state of one case and condition. */
export function useCase(id: CaseId, variant: boolean): CaseState {
  const v = React.useSyncExternalStore(subscribe, () => version, () => version)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useMemo(() => caseState(id, variant), [id, variant, v])
}

/** For the tests: forget every result. */
export function resetRunner() {
  results.clear()
  running.clear()
  queue.length = 0
  datasets.clear()
  notify()
}

export const ALL_CASES = CASES.map((c) => c.id)
