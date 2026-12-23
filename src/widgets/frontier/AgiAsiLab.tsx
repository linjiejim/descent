import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, trace } from "@/lab"
import { CARDS, LENSES, MAX_PICKS, agrees } from "./agi-asi-cards"

/* Six definitions with the source hidden: which yardstick is each one holding? */

export function AgiAsiLab() {
  const [at, setAt] = React.useState(0)
  const [picks, setPicks] = React.useState<Record<string, number[]>>({})
  const [open, setOpen] = React.useState<string[]>([])
  const c = CARDS[at]
  const mine = picks[c.id] ?? []
  const revealed = open.includes(c.id)
  const toggle = (i: number) =>
    setPicks((p) => {
      const now = p[c.id] ?? []
      return { ...p, [c.id]: now.includes(i) ? now.filter((x) => x !== i) : [...now, i] }
    })
  const tried = CARDS.filter((x) => open.includes(x.id) && (picks[x.id]?.length ?? 0) > 0)
  const same = tried.filter((x) => agrees(picks[x.id], x)).length

  return (
    <Lab
      title="这把尺子量什么"
      hint="每段选一类或两类，再揭晓出处。"
      onReset={() => {
        setAt(0)
        setPicks({})
        setOpen([])
      }}
      actions={<Source kind="illustrative" detail="六段话是按原文意思用本课的话复述的，不是引文；归成哪一类是本课按下面的标准归的。" />}
    >
      <LabStage>
        <ul className="m-0 mb-2 list-none p-0 text-small text-muted-foreground">
          {LENSES.map((l) => (
            <li key={l.name} className="m-0">
              <span className="font-medium text-foreground">{l.name}</span>：{l.rule}
            </li>
          ))}
        </ul>
        <Segmented aria-label="第几段" size="sm" value={String(at)} onValueChange={(v) => setAt(Number(v))} options={CARDS.map((_, i) => ({ value: String(i), label: `${i + 1}` }))} />
        <p className="m-0 mt-2 font-medium">{c.text}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LENSES.map((l, i) => (
            <Button key={l.name} size="sm" variant={mine.includes(i) ? "primary" : "secondary"} aria-pressed={mine.includes(i)} disabled={revealed || (!mine.includes(i) && mine.length >= MAX_PICKS)} onClick={() => toggle(i)}>
              {l.name}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={revealed} onClick={() => setOpen((o) => [...o, c.id])}>
            揭晓
          </Button>
          <Button size="sm" variant="ghost" disabled={at >= CARDS.length - 1} onClick={() => setAt(at + 1)}>
            下一段
          </Button>
        </div>
        {revealed && (
          <div className="mt-2 text-small" style={{ borderLeft: `3px solid ${trace.weights}`, paddingLeft: 8 }} aria-live="polite">
            <p className="m-0">
              <span className="font-medium">本课归为：{c.lenses.map((l) => LENSES[l].name).join("、")}。</span>
              {c.why}
            </p>
            <p className="m-0 mt-1">
              出处：
              <a href={c.href} target="_blank" rel="noreferrer" className="underline">
                {c.who}
              </a>
            </p>
            <p className="m-0 mt-1">怎么衡量：{c.measure}</p>
            <p className="m-0 mt-1 text-muted-foreground">要争的地方：{c.dispute}</p>
          </div>
        )}
      </LabStage>
      <LabReadouts>
        <Readout label="揭晓了几段" value={`${open.length} / ${CARDS.length}`} />
        <Readout label="和本课归法一致" value={`${same} / ${tried.length}`} />
      </LabReadouts>
      <LabNote>{open.length === CARDS.length ? "六段话拿着三种尺子，有的一段拿两种。说「达到了」之前，先说用的是哪一把。" : "先想：照这段话去查，要查什么才算数？"}</LabNote>
    </Lab>
  )
}
