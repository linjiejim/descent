import type * as React from "react"
import { Button, LabStage } from "@/lab"
import type { PlayModel } from "./play-model"
import { usePlayModel } from "./usePlayModel"

/** What the reader downloads: the weights and the corpus, in MB (play.test.tsx checks it against the files). */
export const DOWNLOAD_MB = "1.8"

/** What an experiment shows until the model is in: loading, a button where the browser can't tell it's on screen, or the error. */
export function ModelGate({ children }: { children: (play: PlayModel) => React.ReactNode }) {
  const { ref, state, load } = usePlayModel()
  if (state.status === "ready") return <>{children(state.play)}</>
  return (
    <LabStage>
      <div ref={ref} className="flex min-h-32 flex-col items-center justify-center gap-3 text-center text-small text-muted-foreground">
        {state.status === "error" ? (
          <>
            <p className="m-0">模型没有载入：{state.error}</p>
            <Button size="sm" variant="secondary" onClick={load}>
              再试一次
            </Button>
          </>
        ) : state.status === "loading" ? (
          <p className="m-0">载入模型和诗集（约 {DOWNLOAD_MB} MB）…</p>
        ) : (
          <Button size="sm" variant="secondary" onClick={load}>
            载入模型和诗集（约 {DOWNLOAD_MB} MB）
          </Button>
        )}
      </div>
    </LabStage>
  )
}
