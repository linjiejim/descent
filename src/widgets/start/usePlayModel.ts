import * as React from "react"
import { loadPlayModel, type PlayModel } from "./play-model"

export type PlayModelState = { status: "idle" } | { status: "loading" } | { status: "ready"; play: PlayModel } | { status: "error"; error: string }

/**
 * The page's model, fetched once and shared by both experiments. The download (the weights and the corpus, DOWNLOAD_MB in ModelGate) starts
 * when the experiment comes near the screen; where the browser can't tell (no IntersectionObserver), it waits for
 * the reader to press the button `load` is wired to.
 */
export function usePlayModel(): { ref: React.RefObject<HTMLDivElement | null>; state: PlayModelState; load: () => void } {
  const ref = React.useRef<HTMLDivElement>(null)
  const [state, setState] = React.useState<PlayModelState>({ status: "idle" })
  const live = React.useRef(true)
  React.useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  const load = React.useCallback(() => {
    setState((s) => (s.status === "idle" || s.status === "error" ? { status: "loading" } : s))
    loadPlayModel().then(
      (play) => live.current && setState({ status: "ready", play }),
      (err: unknown) => live.current && setState({ status: "error", error: err instanceof Error ? err.message : String(err) }),
    )
  }, [])

  React.useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          load()
        }
      },
      { rootMargin: "600px 0px" },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [load])

  return { ref, state, load }
}
