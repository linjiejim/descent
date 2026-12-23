import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, trace } from "@/lab"
import { CASES, MORE, SOURCES } from "./rl-landmarks-cases"

/* Diagnose five real systems: where the score comes from, and what it takes to get one more. */

type Answer = { source?: number; more?: number }

export function RlCasesLab() {
  const [at, setAt] = React.useState(0)
  const [answers, setAnswers] = React.useState<Record<string, Answer>>({})
  const [open, setOpen] = React.useState<string[]>([])
  const c = CASES[at]
  const a = answers[c.id] ?? {}
  const revealed = open.includes(c.id)
  const set = (patch: Answer) => setAnswers((x) => ({ ...x, [c.id]: { ...x[c.id], ...patch } }))
  const right = open.reduce((n, id) => {
    const k = CASES.find((x) => x.id === id)!
    return n + (answers[id]?.source === k.source ? 1 : 0) + (answers[id]?.more === k.more ? 1 : 0)
  }, 0)

  const row = (title: string, options: readonly string[], value: number | undefined, answer: number, pick: (i: number) => void) => (
    <div className="mt-2">
      <p className="m-0 mb-1 text-caption text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o, i) => (
          <Button key={o} size="sm" variant={value === i ? "primary" : "secondary"} aria-pressed={value === i} disabled={revealed} onClick={() => pick(i)}>
            {o}
            {revealed && i === answer ? "（答案）" : ""}
          </Button>
        ))}
      </div>
    </div>
  )

  return (
    <Lab
      title="看病历：它的分从哪来"
      hint="每个案例先选两项，再揭晓。"
      onReset={() => {
        setAt(0)
        setAnswers({})
        setOpen([])
      }}
      actions={<Source kind="illustrative" detail="案例里的事实来自书和论文（见本课的事实底稿），不是计算出来的数；这里没有现场跑的模型。" />}
    >
      <LabStage>
        <Segmented aria-label="案例" size="sm" value={String(at)} onValueChange={(v) => setAt(Number(v))} options={CASES.map((_, i) => ({ value: String(i), label: `${i + 1}` }))} />
        <p className="m-0 mt-2 font-medium">{c.name}</p>
        <p className="m-0 text-small text-muted-foreground">{c.what}</p>
        {row("奖励从哪来？", SOURCES, a.source, c.source, (source) => set({ source }))}
        {row("要核对这次表现到底好不好，最终靠什么？", MORE, a.more, c.more, (more) => set({ more }))}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={revealed} onClick={() => setOpen((o) => [...o, c.id])}>
            揭晓
          </Button>
          <Button size="sm" variant="ghost" disabled={at >= CASES.length - 1} onClick={() => setAt(at + 1)}>
            下一个
          </Button>
        </div>
        {revealed && (
          <p className="m-0 mt-2 text-small" style={{ borderLeft: `3px solid ${trace.weights}`, paddingLeft: 8 }} aria-live="polite">
            {c.fact}
          </p>
        )}
      </LabStage>
      <LabReadouts>
        <Readout label="看过几个" value={`${open.length} / ${CASES.length}`} />
        <Readout label="判对几项" value={`${right} / ${open.length * 2}`} />
      </LabReadouts>
      <LabNote>{open.length === CASES.length ? "五个里前四个由规则或模拟器判定；开放式的回答有没有帮助，很难靠现成规则判，要人来比。" : "先想：这件事，谁能说「这次做得好」？"}</LabNote>
    </Lab>
  )
}
