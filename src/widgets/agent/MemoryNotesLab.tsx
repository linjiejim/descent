import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { NOTES, NOTE_GRADES, NOTE_MODES, QUESTIONS, TODAY, VISITS, bookOf, noteTrial, right } from "./memory-skills-core"

export const LAB_TITLE = "两周后，他又来了"

const DETAIL = (
  <>
    模型 {NOTES.model}，{NOTES.recordedAt} 录制，关掉思考模式，温度 0，每种情况问一次，共 {NOTES.totalCalls} 次模型调用（含写和改记事本）。顾客和对话是编的。对错是我们人工判的。原文在 public/data/agent/memory-notes.raw.json。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function MemoryNotesLab() {
  const [mode, setMode] = React.useState<string>("none")
  const [q, setQ] = React.useState<string>(QUESTIONS[0].id)
  const i = QUESTIONS.findIndex((x) => x.id === q)
  const t = noteTrial(mode, q)
  const g = NOTE_GRADES[mode][i]
  return (
    <Lab title={LAB_TITLE} hint="换一种记忆，再换一个问题。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        {VISITS.map((v) => (
          <details key={v.day} className="rounded-md border px-2.5 py-1.5">
            <summary className="cursor-pointer text-small">{v.day}的对话</summary>
            <p className="mt-1 text-small whitespace-pre-wrap">{v.text}</p>
          </details>
        ))}
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选记忆" className="flex flex-wrap gap-1">
          {NOTE_MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className={chip(mode === m.id)}>
              {m.label}　<span className="tabular">{right(NOTE_GRADES[m.id])}/3</span>
            </button>
          ))}
        </div>
        <p className="rounded-md bg-sunken px-2.5 py-1.5 text-small whitespace-pre-wrap">{bookOf(mode) || "（没有记事本）"}</p>
        <div role="group" aria-label="选问题" className="flex flex-wrap gap-1">
          {QUESTIONS.map((x) => (
            <button key={x.id} type="button" aria-pressed={q === x.id} onClick={() => setQ(x.id)} className={chip(q === x.id)}>
              {x.short}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <p className="text-small">
          {TODAY}，顾客：{QUESTIONS[i].q}
        </p>
        <p className="text-small whitespace-pre-wrap">客服：{t.answer}</p>
        <LabNote tone={g === "答对" ? undefined : "warn"}>
          {g}。应当是：{QUESTIONS[i].expect}。
        </LabNote>
      </div>
    </Lab>
  )
}
