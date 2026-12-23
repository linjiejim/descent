/*
 * The files of post-training/sft, fetched once, and the reader's models: the one trained in 4.1 (stage gpt) as a
 * starting point, the fine-tuned one (stage sft) for the lessons after this.
 */
import { loadModel } from "../pretraining/train-gpt-store.ts"
import type { PackedGPT } from "../pretraining/train-gpt-pack.ts"
import type { Judged } from "./sft-core.ts"

export const SFT_MODEL_URL = "/data/post-training/sft/model.json"
export const SFT_RUN_URL = "/data/post-training/sft/run.json"

export interface SftLook {
  step: number
  judged: Judged
}

export interface OneRun {
  nData: number
  losses: number[]
  looks: SftLook[]
  /** judged on instructions fine-tuning never showed */
  unseen: Judged
}

/** The recorded runs of scripts/data/post-training/sft-run.ts, one per data size. */
export interface SftRun {
  steps: number
  runs: OneRun[]
}

export interface SavedSft {
  model: PackedGPT
  nData: number
  follow: number
}

let run: Promise<SftRun> | null = null
let model: Promise<{ model: PackedGPT }> | null = null
const get = <T>(url: string) => fetch(url).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(`${url}: ${r.status}`))))

export const loadSftRun = () => (run ??= get<SftRun>(SFT_RUN_URL).catch((e: unknown) => ((run = null), Promise.reject(e))))
export const loadSftModel = () => (model ??= get<{ model: PackedGPT }>(SFT_MODEL_URL).catch((e: unknown) => ((model = null), Promise.reject(e))))
export const loadBase = () => loadModel().then((m) => m.model)
