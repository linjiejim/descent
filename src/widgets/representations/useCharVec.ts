import * as React from "react"
import { trainedTable, untrainedTable, type CharVecDoc, type Table } from "./charvec"

/** Where the page gets the trained vectors (written by scripts/data/representations/train_char_vectors.py). */
export const CHAR_VECTORS_URL = "/data/representations/char-vectors.json"

export interface Loaded {
  doc: CharVecDoc
  trained: Table
  untrained: Table
}

/** What the reader sees when the vectors do not load (the reason goes to the console, not the page). */
export const LOAD_FAILED = "字向量没加载出来，可以刷新页面再试。"

export type CharVecState = { status: "loading" } | { status: "error"; error: string } | ({ status: "ready" } & Loaded)

export function loadedFrom(doc: CharVecDoc): Loaded {
  return { doc, trained: trainedTable(doc), untrained: untrainedTable(doc) }
}

let cache: Promise<Loaded> | null = null

/** Fetched once per page load, shared by both experiments. */
export function fetchCharVec(): Promise<Loaded> {
  cache ??= fetch(CHAR_VECTORS_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`${CHAR_VECTORS_URL}: ${r.status}`)
      return r.json() as Promise<CharVecDoc>
    })
    .then(loadedFrom)
  cache.catch(() => {
    cache = null
  })
  return cache
}

export function useCharVec(): CharVecState {
  const [state, setState] = React.useState<CharVecState>({ status: "loading" })
  React.useEffect(() => {
    let live = true
    fetchCharVec().then(
      (l) => live && setState({ status: "ready", ...l }),
      (e: unknown) => {
        console.error("char vectors failed to load", e)
        if (live) setState({ status: "error", error: LOAD_FAILED })
      },
    )
    return () => {
      live = false
    }
  }, [])
  return state
}
