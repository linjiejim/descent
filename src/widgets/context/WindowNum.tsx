/* Numbers and recorded replies the window lesson quotes, rendered from the record. */
import { formatCount } from "@/lab"
import { RUNS, SIZE, runOf } from "./window-core"

const VALUES = {
  tools: SIZE.tools,
  system: SIZE.system,
  full: runOf("answer-full").input,
  dropped: runOf("answer-dropped").input,
  cutMax: runOf("answer-cut").output,
}

export function WinNum({ k }: { k: keyof typeof VALUES }) {
  return <span className="tabular">{formatCount(VALUES[k])}</span>
}

export function WinReply({ id }: { id: string }) {
  return <>「{RUNS.runs.find((r) => r.id === id)!.text}」</>
}
