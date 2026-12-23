import * as React from "react"
import { WEIGHTS_URL, makeTiny, type Tiny } from "./circuits-core"

let loading: Promise<Tiny> | null = null

/** The tiny copying model, fetched once. */
export function useTiny(): { tiny: Tiny | null; error: string | null } {
  const [state, setState] = React.useState<{ tiny: Tiny | null; error: string | null }>({ tiny: null, error: null })
  React.useEffect(() => {
    let live = true
    loading ??= fetch(WEIGHTS_URL).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${WEIGHTS_URL}: ${r.status}`)))).then(makeTiny)
    loading.then(
      (tiny) => live && setState({ tiny, error: null }),
      (e: Error) => {
        loading = null
        if (live) setState({ tiny: null, error: e.message })
      },
    )
    return () => void (live = false)
  }, [])
  return state
}
