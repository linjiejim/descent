import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, trace } from "@/lab"
import { CASES, STAGES, WHO, tally, type Stage } from "./ai-for-research-cases"

/* Five published results: for each step, guess whether a person, a model or a fixed program did it. */

export function AiForResearchLab() {
  const [at, setAt] = React.useState(0)
  const [picks, setPicks] = React.useState<Record<string, number>>({})
  const [open, setOpen] = React.useState<string[]>([])
  const c = CASES[at]
  const revealed = open.includes(c.id)
  const shown = CASES.filter((x) => open.includes(x.id))
  let picked = 0
  let right = 0
  for (const x of shown)
    x.steps.forEach((s, i) => {
      const p = picks[`${x.id}:${i}`]
      if (p === undefined) return
      picked++
      if (p === s.who) right++
    })
  const all = shown.length === CASES.length

  return (
    <Lab
      title="这一步是谁做的"
      hint="每一步先选人、模型或程序，再揭晓。"
      onReset={() => {
        setAt(0)
        setPicks({})
        setOpen([])
      }}
      actions={<Source kind="illustrative" detail="案例里的事实来自每张卡下面列的论文；把每一步归给人、模型还是程序，是本课对论文正文的读法。没有现场运行的模型。" />}
    >
      <LabStage>
        <Segmented aria-label="案例" size="sm" value={String(at)} onValueChange={(v) => setAt(Number(v))} options={CASES.map((_, i) => ({ value: String(i), label: `${i + 1}` }))} />
        <p className="m-0 mt-2 font-medium">{c.name}</p>
        <p className="m-0 text-small text-muted-foreground">{c.what}</p>
        <ol className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
          {c.steps.map((s, i) => {
            const key = `${c.id}:${i}`
            return (
              <li key={key} className="m-0">
                <p className="m-0 mb-1 text-small">
                  {i + 1}. {s.text}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WHO.map((w, k) => (
                    <Button key={w} size="sm" variant={picks[key] === k ? "primary" : "secondary"} aria-pressed={picks[key] === k} disabled={revealed} onClick={() => setPicks((p) => ({ ...p, [key]: k }))}>
                      {w}
                    </Button>
                  ))}
                </div>
                {revealed && (
                  <p className="m-0 mt-1 text-small text-muted-foreground" style={{ borderLeft: `3px solid ${trace.weights}`, paddingLeft: 8 }}>
                    <span className="font-medium text-foreground">{WHO[s.who]}。</span>
                    {s.why}
                  </p>
                )}
              </li>
            )
          })}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={revealed} onClick={() => setOpen((o) => [...o, c.id])}>
            揭晓
          </Button>
          <Button size="sm" variant="ghost" disabled={at >= CASES.length - 1} onClick={() => setAt(at + 1)}>
            下一张
          </Button>
        </div>
        {revealed && (
          <div className="mt-2 text-small" aria-live="polite">
            <p className="m-0">{c.after}</p>
            <p className="m-0 mt-1 text-muted-foreground">
              出处：{c.source}。
              {c.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="mr-2 underline">
                  {l.label}
                </a>
              ))}
            </p>
          </div>
        )}
        {all && (
          <table className="mt-3 w-full text-small">
            <caption className="text-left text-muted-foreground">五张卡合起来，每类步骤由谁做（数的是步数）</caption>
            <thead>
              <tr>
                <th className="text-left font-medium">步骤</th>
                {WHO.map((w) => (
                  <th key={w} className="text-right font-medium">
                    {w}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STAGES.map((name, i) => (
                <tr key={name}>
                  <td>{name}</td>
                  {tally(i as Stage).map((n, k) => (
                    <td key={k} className="tabular text-right">
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </LabStage>
      <LabReadouts>
        <Readout label="揭晓了几张" value={`${shown.length} / ${CASES.length}`} />
        <Readout label="已选步骤中，和本课归法一致" value={`${right} / ${picked}`} />
      </LabReadouts>
      <LabNote>
        {all
          ? "这五例里，定问题和标准都是人做的。能写成程序的检查交给了程序；写不成的，要靠人核。这是五个例子，不是全部科研。"
          : "先想：这一步要是做错了，谁会发现？"}
      </LabNote>
    </Lab>
  )
}
