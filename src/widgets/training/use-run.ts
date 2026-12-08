import * as React from "react"
import { Run, peekFinished, rememberFinished, type Setup } from "./debugging"

/** How long one slice of training may hold the page before it draws and lets go (ms). */
export const SLICE_MS = 14

/**
 * Trains a Run a slice at a time so the page stays live: `start(setup)` begins (or, if that setup was trained
 * before on this page, returns at once with the finished run), the component re-renders after every slice,
 * `run.done` says it is over. Starting again cancels the one in progress.
 */
export function useTrainedRun() {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0)
  const ref = React.useRef<{ run: Run | null; timer: ReturnType<typeof setTimeout> | null }>({ run: null, timer: null })

  const cancel = React.useCallback(() => {
    if (ref.current.timer !== null) clearTimeout(ref.current.timer)
    ref.current.timer = null
  }, [])

  const start = React.useCallback(
    (setup: Setup) => {
      cancel()
      const cached = peekFinished(setup)
      if (cached) {
        ref.current.run = cached
        redraw()
        return
      }
      const run = new Run(setup)
      ref.current.run = run
      const tick = () => {
        run.advanceFor(SLICE_MS)
        if (run.done) {
          rememberFinished(run)
          ref.current.timer = null
        } else ref.current.timer = setTimeout(tick, 0)
        redraw()
      }
      tick()
    },
    [cancel],
  )

  const clear = React.useCallback(() => {
    cancel()
    ref.current.run = null
    redraw()
  }, [cancel])

  React.useEffect(() => cancel, [cancel])
  return { run: ref.current.run, start, clear }
}
