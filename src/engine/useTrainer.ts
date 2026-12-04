/**
 * React hook around the training worker: the page stays responsive, the hook holds the loss curve and samples.
 *
 *   const t = useTrainer()
 *   t.init({ text, seed: 1, model: { blockSize: 32, nLayer: 2, nHead: 4, nEmbd: 48 }, train: { batchSize: 16 } }, { sampleEvery: 50 })
 *   t.start()  /  t.pause()  /  t.reset()
 *   t.state.losses, t.state.samples, t.state.stepsPerSec
 *
 * The worker starts on the first init() and stops when the component unmounts.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { SamplingOptions } from "./sampling.ts"
import type { TrainerSetup } from "./train.ts"
import type { RunOptions, TrainerEvent, TrainerRequest, TrainerStatus } from "./worker/protocol.ts"

export interface TrainerState {
  /** "starting" between init() and the worker's "ready" */
  status: TrainerStatus | "starting"
  step: number
  paramCount: number
  vocabSize: number
  initialLoss: number
  /** loss of every training step; losses[i] is step i + 1 */
  losses: number[]
  valLosses: { step: number; loss: number }[]
  samples: { step: number; text: string }[]
  stepsPerSec: number
  tokensPerSec: number
  error: string | null
}

const EMPTY: TrainerState = {
  status: "idle",
  step: 0,
  paramCount: 0,
  vocabSize: 0,
  initialLoss: NaN,
  losses: [],
  valLosses: [],
  samples: [],
  stepsPerSec: 0,
  tokensPerSec: 0,
  error: null,
}

export interface UseTrainerOptions {
  /** for tests or a custom bundle; default is the engine's own worker */
  createWorker?: () => Worker
  /** keep at most this many samples (default 20, newest kept) */
  maxSamples?: number
}

function defaultWorker(): Worker {
  return new Worker(new URL("./worker/trainer.worker.ts", import.meta.url), { type: "module" })
}

export function useTrainer(options: UseTrainerOptions = {}) {
  const [state, setState] = useState<TrainerState>(EMPTY)
  const workerRef = useRef<Worker | null>(null)
  // events are folded into this copy and flushed to React once per animation frame
  const live = useRef<TrainerState>(EMPTY)
  const frame = useRef<number | null>(null)
  const waiters = useRef(new Map<number, (text: string) => void>())
  const weightWaiters = useRef<((buf: ArrayBuffer) => void)[]>([])
  const nextId = useRef(1)
  const { createWorker = defaultWorker, maxSamples = 20 } = options

  const flush = useCallback(() => {
    frame.current = null
    setState(live.current)
  }, [])

  const schedule = useCallback(() => {
    if (frame.current !== null) return
    frame.current = typeof requestAnimationFrame === "function" ? requestAnimationFrame(flush) : (setTimeout(flush, 16) as unknown as number)
  }, [flush])

  const onEvent = useCallback(
    (e: TrainerEvent) => {
      const s = live.current
      switch (e.type) {
        case "ready":
          live.current = { ...EMPTY, status: "idle", paramCount: e.paramCount, vocabSize: e.vocabSize, initialLoss: e.initialLoss }
          break
        case "progress":
          live.current = {
            ...s,
            step: e.step,
            losses: s.losses.concat(e.losses),
            valLosses: e.valLoss !== undefined ? [...s.valLosses, { step: e.step, loss: e.valLoss }] : s.valLosses,
            stepsPerSec: e.stepsPerSec,
            tokensPerSec: e.tokensPerSec,
          }
          break
        case "sample":
          if (e.id !== undefined) {
            waiters.current.get(e.id)?.(e.text)
            waiters.current.delete(e.id)
          } else live.current = { ...s, samples: [...s.samples, { step: e.step, text: e.text }].slice(-maxSamples) }
          break
        case "status":
          live.current = { ...s, status: e.status, step: e.step }
          break
        case "weights":
          weightWaiters.current.shift()?.(e.buffer)
          break
        case "error":
          live.current = { ...s, error: e.message }
          break
      }
      schedule()
    },
    [maxSamples, schedule],
  )

  const send = useCallback((msg: TrainerRequest, transfer: Transferable[] = []) => {
    workerRef.current?.postMessage(msg, transfer)
  }, [])

  useEffect(
    () => () => {
      workerRef.current?.terminate()
      workerRef.current = null
      if (frame.current !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame.current)
    },
    [],
  )

  const init = useCallback(
    (setup: TrainerSetup, run?: RunOptions) => {
      if (!workerRef.current) {
        const w = createWorker()
        w.onmessage = (e: MessageEvent<TrainerEvent>) => onEvent(e.data)
        w.onerror = (e) => onEvent({ type: "error", message: e.message || "worker failed" })
        workerRef.current = w
      }
      live.current = { ...EMPTY, status: "starting" }
      schedule()
      send({ type: "init", setup, run })
    },
    [createWorker, onEvent, schedule, send],
  )

  return useMemo(
    () => ({
      state,
      init,
      start: () => send({ type: "start" }),
      pause: () => send({ type: "pause" }),
      resume: () => send({ type: "resume" }),
      reset: (seed?: number) => {
        live.current = { ...EMPTY, status: "starting" }
        schedule()
        send({ type: "reset", seed })
      },
      /** exactly n steps, then pause */
      step: (n = 1) => send({ type: "step", n }),
      exportWeights: () =>
        new Promise<ArrayBuffer>((resolve) => {
          weightWaiters.current.push(resolve)
          send({ type: "export" })
        }),
      loadWeights: (weights: ArrayBuffer) => send({ type: "load", weights }, [weights]),
      sample: (prompt: string, maxNewTokens: number, sampling?: SamplingOptions) =>
        new Promise<string>((resolve) => {
          const id = nextId.current++
          waiters.current.set(id, resolve)
          send({ type: "sample", id, prompt, maxNewTokens, sampling })
        }),
    }),
    [state, init, schedule, send],
  )
}
