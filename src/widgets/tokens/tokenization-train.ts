import * as React from "react"
import { Bpe, type BpeTrainer } from "@/engine"
import { MAX_MERGES, POEMS_URL, newTrainer, type Corpus } from "./tokenization-data"

/*
 * Trains the lab's tokenizers in the reader's browser, once per corpus, 20 merges at a time so the page stays
 * responsive. The merges are kept in module memory; switching back and forth does not train again.
 */

type Poems = string[][]

let poems: Promise<Poems> | null = null
function loadPoems(): Promise<Poems> {
  poems ??= fetch(POEMS_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status}`)
      return r.json() as Promise<{ poems: Poems }>
    })
    .then((d) => d.poems)
  poems.catch(() => (poems = null))
  return poems
}

interface Job {
  trainer: BpeTrainer | null
  done: boolean
  failed: boolean
  listeners: Set<() => void>
}
const jobs = new Map<Corpus, Job>()

export const STEP_PER_SLICE = 20

function start(corpus: Corpus): Job {
  const existing = jobs.get(corpus)
  if (existing && !existing.failed) return existing
  const job: Job = { trainer: null, done: false, failed: false, listeners: new Set() }
  jobs.set(corpus, job)
  const notify = () => job.listeners.forEach((f) => f())
  const pause = () => new Promise<void>((r) => setTimeout(r, 0))
  void (async () => {
    try {
      const data = await loadPoems()
      await pause()
      const trainer = newTrainer(corpus, data)
      job.trainer = trainer
      while (trainer.merges.length < MAX_MERGES) {
        const more = trainer.step(Math.min(STEP_PER_SLICE, MAX_MERGES - trainer.merges.length))
        notify()
        if (!more) break
        await pause()
      }
      job.done = true
    } catch {
      job.failed = true
    }
    notify()
  })()
  return job
}

export interface Tokenizer {
  /** Null until the first merges are learned. */
  bpe: Bpe | null
  learned: number
  done: boolean
  failed: boolean
}

export function useTokenizer(corpus: Corpus): Tokenizer {
  const [, setTick] = React.useState(0)
  React.useEffect(() => {
    const job = start(corpus)
    const f = () => setTick((n) => n + 1)
    job.listeners.add(f)
    f()
    return () => void job.listeners.delete(f)
  }, [corpus])
  const job = jobs.get(corpus)
  const merges = job?.trainer?.merges
  const learned = merges?.length ?? 0
  const done = !!job?.done
  // rebuilt every 200 merges while training, then once when it ends
  const stamp = done ? learned : learned - (learned % 200)
  const bpe = React.useMemo(() => (merges && (stamp > 0 || done) ? new Bpe(merges.slice(0, stamp)) : null), [merges, stamp, done])
  return { bpe, learned: bpe?.merges.length ?? 0, done, failed: !!job?.failed }
}
