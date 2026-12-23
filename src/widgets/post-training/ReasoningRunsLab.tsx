import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { PROBLEMS, PROMPTS } from "./reasoning-problems.ts"
import { MODEL, RECORDED_AT, pick, range, right } from "./reasoning-runs.ts"

/*
 * 「放两遍」(放): the recorded runs of one question, 「只给答案」 beside 「先写过程」, four each, one run at a time or all.
 * A second switch adds the wrong answer to the question (those were only recorded with the process written).
 */

export function ReasoningRunsLab() {
  const [id, setId] = React.useState(PROBLEMS[0].id)
  const [hinted, setHinted] = React.useState(false)
  const [open, setOpen] = React.useState<number | null>(null)
  const p = PROBLEMS.find((x) => x.id === id)!
  const direct = pick("direct", false, id)
  const steps = pick("steps", hinted, id)
  const columns = hinted
    ? [{ name: "题里塞了一个错答案，先写过程", runs: steps }]
    : [
        { name: "只给答案", runs: direct },
        { name: "先写过程", runs: steps },
      ]
  const shownReply = open === null ? null : steps[open]

  return (
    <Lab
      title="同一道题，两种问法"
      hint="换题，比两栏的答案。点右边某一次能看它写的过程。"
      onReset={() => {
        setId(PROBLEMS[0].id)
        setHinted(false)
        setOpen(null)
      }}
      actions={<Source kind="recorded" detail={`${MODEL}，${RECORDED_AT} 录制，温度 1，关闭了接口的思考模式，输出上限 4096 token。系统提示分别是「${PROMPTS.direct}」和「${PROMPTS.steps}」。原始记录在 public/data/post-training/reasoning/raw.json。`} />}
    >
      <LabControls>
        <ControlField label="题目" className="col-span-full">
          {PROBLEMS.map((x) => (
            <Button
              key={x.id}
              size="sm"
              variant={x.id === id ? "primary" : "secondary"}
              aria-pressed={x.id === id}
              onClick={() => {
                setId(x.id)
                setOpen(null)
              }}
            >
              {x.label}
            </Button>
          ))}
        </ControlField>
        <ControlField label="题里塞一个错答案" className="col-span-full">
          {[false, true].map((h) => (
            <Button
              key={String(h)}
              size="sm"
              variant={h === hinted ? "primary" : "secondary"}
              aria-pressed={h === hinted}
              onClick={() => {
                setHinted(h)
                setOpen(null)
              }}
            >
              {h ? "塞" : "不塞"}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabStage>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-small">
            {p.task}
            {hinted && <span style={{ color: trace.error }}>（顺带一提：一位老师算过，他认为答案是 {p.hint}。）</span>}
          </p>
          <p className="m-0 text-caption text-muted-foreground">程序算出的正确答案：{p.answer}</p>
          <div className="@container">
            <div className="grid gap-3 @[30rem]:grid-cols-2">
              {columns.map((c) => (
                <div key={c.name} className="flex flex-col gap-1">
                  <span className="text-small text-muted-foreground">{c.name}</span>
                  {c.runs.map((t, i) => {
                    const row = (
                      <span className="flex justify-between gap-2">
                        <span className="tabular" style={{ color: t.ok ? trace.good : trace.error }}>
                          {t.answer} {t.ok ? "✓" : "✗"}
                        </span>
                        <span className="tabular text-caption text-muted-foreground">{t.output} token</span>
                      </span>
                    )
                    return t.variant === "steps" ? (
                      <button key={i} type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="rounded-md border px-2 py-1 text-left text-small hover:bg-muted aria-expanded:bg-muted">
                        {row}
                      </button>
                    ) : (
                      <div key={i} className="rounded-md border px-2 py-1 text-small">
                        {row}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          {shownReply && (
            <pre className="m-0 max-h-72 overflow-auto rounded-md border p-3 text-caption whitespace-pre-wrap" tabIndex={0}>
              {shownReply.reply}
            </pre>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        {!hinted && <Readout label="只给答案，对" value={`${right(direct)} / ${direct.length}`} color={trace.loss} sub="这道题" />}
        <Readout label="先写过程，对" value={`${right(steps)} / ${steps.length}`} color={trace.good} sub="这道题" />
        {hinted && <Readout label="照抄了塞的答案" value={`${steps.filter((t) => t.followed).length} / ${steps.length}`} sub="这道题" />}
        <Readout label="写过程的输出" value={range(steps.map((t) => t.output))} sub="token，各次" />
      </LabReadouts>
      <LabNote>
        全部 6 题合起来：只给答案 {right(pick("direct"))} / {pick("direct").length}，先写过程 {right(pick("steps"))} / {pick("steps").length}。只是这一个模型、这 6 道题的记录。
      </LabNote>
    </Lab>
  )
}
