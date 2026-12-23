import * as React from "react"
import { loadWeights } from "@/engine"
import { LabNote, LabStage } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { gptDrafter, tableDrafter, type Drafter, type DrafterId } from "./speculative-core"

export const DRAFT_URL = "/data/inference/speculative-draft.bin"
export const DRAFTER_LABEL: Record<DrafterId, string> = { table: "查表：只看前一个字", gpt: "小一号的模型" }
export type Drafters = Record<DrafterId, Drafter>

let pending: Promise<ArrayBuffer> | null = null
export const fetchDraft = () =>
  (pending ??= fetch(DRAFT_URL).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.arrayBuffer()
  })).catch((err: unknown) => {
    pending = null
    throw err
  })

function Loaded({ play, children }: { play: PlayModel; children: (play: PlayModel, drafters: Drafters) => React.ReactNode }) {
  const [drafters, setDrafters] = React.useState<Drafters | null>(null)
  const [error, setError] = React.useState("")
  React.useEffect(() => {
    let live = true
    fetchDraft().then(
      (buf) => live && setDrafters({ table: tableDrafter(play), gpt: gptDrafter(loadWeights(buf).model) }),
      (err: unknown) => live && setError(err instanceof Error ? err.message : String(err)),
    )
    return () => {
      live = false
    }
  }, [play])
  if (drafters) return <>{children(play, drafters)}</>
  return (
    <LabStage>
      <LabNote tone={error ? "bad" : undefined}>{error ? `草稿模型没有载入：${error}` : "载入草稿模型…"}</LabNote>
    </LabStage>
  )
}

/** The large model (with its corpus) and both drafters. */
export function DraftGate({ children }: { children: (play: PlayModel, drafters: Drafters) => React.ReactNode }) {
  return <ModelGate>{(play) => <Loaded play={play}>{children}</Loaded>}</ModelGate>
}
