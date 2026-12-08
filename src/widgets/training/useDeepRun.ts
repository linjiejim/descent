import * as React from "react"
import { Run, STEPS, type Settings } from "./deep-nets"

/** How long one slice of training may hold the main thread before it lets the page breathe. */
const SLICE_MS = 12

export type RunStatus = "idle" | "running" | "paused" | "done"

export interface DeepRun {
  status: RunStatus
  /** the loss at every step so far */
  losses: number[]
  diverged: boolean
  /** the settings of the run that is going or has gone (null before the first one) */
  settings: Settings | null
  /** begin a fresh run with these settings */
  start: (settings: Settings) => void
  pause: () => void
  resume: () => void
  reset: () => void
}

/**
 * A training run of the lesson's network, advanced in short slices on the main thread (a step of a 50-layer net is a
 * few tens of milliseconds, so a slice holds a handful of steps), with pause and restart. The run's steps are the
 * same ones deep-nets.ts takes in the tests: one `Run`, one `step()` at a time.
 */
export function useDeepRun(): DeepRun {
  const [state, setState] = React.useState<{ status: RunStatus; losses: number[]; diverged: boolean; settings: Settings | null }>({ status: "idle", losses: [], diverged: false, settings: null })
  const run = React.useRef<Run | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const generation = React.useRef(0)

  const stop = React.useCallback(() => {
    generation.current++
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])

  const publish = (status: RunStatus) => {
    const r = run.current
    if (r) setState({ status, losses: r.losses.slice(), diverged: r.diverged, settings: r.settings })
  }

  const loop = React.useCallback((gen: number) => {
    const tick = () => {
      if (gen !== generation.current) return
      const r = run.current
      if (!r) return
      const t0 = performance.now()
      while (!r.done && performance.now() - t0 < SLICE_MS) r.step()
      if (r.done) publish("done")
      else {
        publish("running")
        timer.current = setTimeout(tick, 0)
      }
    }
    timer.current = setTimeout(tick, 0)
  }, [])

  const start = React.useCallback(
    (settings: Settings) => {
      stop()
      run.current = new Run(settings)
      loop(generation.current)
      publish("running")
    },
    [loop, stop],
  )
  const pause = React.useCallback(() => {
    stop()
    publish("paused")
  }, [stop])
  const resume = React.useCallback(() => {
    if (!run.current || run.current.done) return
    stop()
    loop(generation.current)
    publish("running")
  }, [loop, stop])
  const reset = React.useCallback(() => {
    stop()
    run.current = null
    setState({ status: "idle", losses: [], diverged: false, settings: null })
  }, [stop])

  React.useEffect(() => stop, [stop])

  return { ...state, start, pause, resume, reset }
}

export const TOTAL_STEPS = STEPS
