import * as React from "react"
import { loadWeights } from "@/engine"
import { LOAD_FAILED, modelUrl, type Kind, type Layers, type Models } from "./position-model"

const WHICH: [Layers, Kind][] = [
  [1, "pos"],
  [1, "nopos"],
  [2, "pos"],
  [2, "nopos"],
]

let cache: Promise<Models> | null = null

/** The four small models, fetched once per page load. */
export function fetchPositionModels(): Promise<Models> {
  cache ??= Promise.all(
    WHICH.map(async ([layers, kind]) => {
      const url = modelUrl(layers, kind)
      const r = await fetch(url)
      if (!r.ok) throw new Error(`${url}: ${r.status}`)
      return [`${layers}-${kind}`, loadWeights(await r.arrayBuffer())] as const
    }),
  ).then((entries) => Object.fromEntries(entries) as Models)
  cache.catch(() => {
    cache = null
  })
  return cache
}

export type ModelsState = { status: "loading" } | { status: "error"; error: string } | { status: "ready"; models: Models }

export function usePositionModels(): ModelsState {
  const [state, setState] = React.useState<ModelsState>({ status: "loading" })
  React.useEffect(() => {
    let live = true
    fetchPositionModels().then(
      (models) => live && setState({ status: "ready", models }),
      (e: unknown) => {
        console.error("position models failed to load", e)
        if (live) setState({ status: "error", error: LOAD_FAILED })
      },
    )
    return () => {
      live = false
    }
  }, [])
  return state
}
