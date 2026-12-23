import * as React from "react"
import { SAE_URL, type Sae } from "./sae-core"

let loading: Promise<Sae> | null = null

/** The autoencoder's weights, fetched once. */
export function useSae(): { sae: Sae | null; error: string | null } {
  const [state, setState] = React.useState<{ sae: Sae | null; error: string | null }>({ sae: null, error: null })
  React.useEffect(() => {
    let live = true
    loading ??= fetch(SAE_URL).then((r) => (r.ok ? (r.json() as Promise<Sae>) : Promise.reject(new Error(`${SAE_URL}: ${r.status}`))))
    loading.then(
      (sae) => live && setState({ sae, error: null }),
      (e: Error) => {
        loading = null
        if (live) setState({ sae: null, error: e.message })
      },
    )
    return () => void (live = false)
  }, [])
  return state
}
