/*
 * What the two experiments of pretraining/train-gpt share: the couplets the reader's model wrote at its latest
 * stop (in memory only), and the two data files, fetched once.
 */
import * as React from "react"
import type { Probe } from "./train-gpt-core.ts"
import { CORPUS_URL, LONG_URL, MODEL_URL, RUN_URL } from "./train-gpt-core.ts"
import type { PackedGPT } from "./train-gpt-pack.ts"

/** What 「我的模型」 keeps for this stage: the weights, and what the model wrote when it was saved. */
export interface SavedGPT {
  step: number
  /** the training seed: the same seed gives the same model at step 0 again */
  seed: number
  ok: number
  valLoss: number
  couplets: Probe["couplets"]
  model: PackedGPT
}

export interface Mine {
  step: number
  couplets: Probe["couplets"]
}

/** The weights 「用你的模型写一首」 writes with: a step of this visit's training, or of the recorded run. */
export interface WriterModel {
  step: number
  seed: number
  model: PackedGPT
}

/** A value held in memory for this visit, shared by the experiments of the page. */
function shared<T>() {
  let value: T | null = null
  const listeners = new Set<() => void>()
  const subscribe = (cb: () => void) => {
    listeners.add(cb)
    return () => void listeners.delete(cb)
  }
  return {
    set(next: T | null) {
      value = next
      listeners.forEach((l) => l())
    },
    use: () => React.useSyncExternalStore(subscribe, () => value, () => null),
  }
}

/** The latest stop of this visit's training, for the blind test. */
const mine = shared<Mine>()
export const setMine = mine.set
export const useMine = mine.use

/** The passing stop of this visit's training that would be kept, for 「写一首」. */
const trained = shared<WriterModel>()
export const setTrained = trained.set
export const useTrained = trained.use

export interface RunFile {
  seed: number
  params: number
  vocab: number
  couplets: number
  trainCouplets: number
  heldCouplets: number
  chars: number
  losses: number[]
  probes: Probe[]
  openings: string[]
  held: { pair: number; common: number }
}

export interface LongFile {
  steps: number
  trainLoss: number
  valLoss: number
  curve: { step: number; train: number; val: number }[]
  copies: CopyCount
  copies800: CopyCount
  held: { halves: number; halfCopied: number; whole: number; lines: number }
  couplets: { text: string; copied: boolean }[]
}

export interface CopyCount {
  samples: number
  good: number
  whole: number
  halves: number
  halfCopied: number
}

const cache = new Map<string, Promise<unknown>>()

function load<T>(url: string, as: "json" | "text"): Promise<T> {
  let p = cache.get(url)
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r[as]() : Promise.reject(new Error(`${url}: ${r.status}`))))
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return p as Promise<T>
}

export const loadCorpus = () => load<string>(CORPUS_URL, "text")
export const loadRun = () => load<RunFile>(RUN_URL, "json")
export const loadLong = () => load<LongFile>(LONG_URL, "json")
export const loadModel = () => load<WriterModel>(MODEL_URL, "json")

/** The value a loader gives, or null while it is on the way; `error` when it failed. `when` false = don't ask yet. */
export function useLoaded<T>(loader: () => Promise<T>, when = true): { data: T | null; error: string | null } {
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!when) return
    let live = true
    loader().then(
      (d) => live && setData(() => d),
      (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)),
    )
    return () => {
      live = false
    }
  }, [loader, when])
  return { data, error }
}
