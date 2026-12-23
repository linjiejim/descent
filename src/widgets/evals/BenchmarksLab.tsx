import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabStage, Segmented, Source, trace } from "@/lab"
import { BUDGET, CARD_NAMES, CASES, EXAMPLE, FRESH, N, PROBE_LABEL, contaminated, model, probe, score, type Case, type Probe } from "./benchmarks"

/*
 * 「四张成绩单，一张掺了水」: four tiny addition models and their scores on one exam of a hundred questions. One of them
 * read the exam during training. The reader has three pieces of forensics to spend, then names a card.
 */

export const LAB_TITLE = "四张成绩单，一张掺了水"
export const REVEAL_LABEL = "直接看答案"
export const NEXT_LABEL = "换一案"

const PROBES: Probe[] = ["dup", "reword", "fresh", "carry"]

/** The case's closing words, from the case's own numbers. */
export function verdict(c: Case, accused: number | null): string {
  const bad = c.cards.findIndex(contaminated)
  const id = c.cards[bad]
  const head = accused === null ? `掺水的是${CARD_NAMES[bad]}。` : accused === bad ? `指认对了：掺水的是${CARD_NAMES[bad]}。` : `掺水的是${CARD_NAMES[bad]}，不是${CARD_NAMES[accused]}。`
  const both = model(id).leak.includes("reworded")
  return `${head}它训练时读过考题${both ? "的两种说法" : "原文"}。换说法 ${score(id, "exam-plain")} → ${score(id, "exam-reworded")} 分，换新题 ${score(id, "exam-plain")} → ${score(id, "fresh-plain")} 分。${both ? "两种说法都漏了，这一次换说法没查出来。" : ""}`
}

export function BenchmarksLab() {
  const [which, setWhich] = React.useState(0)
  const [used, setUsed] = React.useState<{ card: number; p: Probe }[]>([])
  const [accused, setAccused] = React.useState<number | null>(null)
  const [revealed, setRevealed] = React.useState(false)
  const [target, setTarget] = React.useState("0")
  const c = CASES[which]
  const done = accused !== null || revealed
  const reset = (w: number) => {
    setWhich(w)
    setUsed([])
    setAccused(null)
    setRevealed(false)
    setTarget("0")
  }
  const has = (card: number, p: Probe) => used.some((u) => u.card === card && u.p === p)
  const left = BUDGET - used.length
  return (
    <Lab
      title={LAB_TITLE}
      hint={`选一张成绩单，做一项取证。一共 ${BUDGET} 次，用完指认哪一张掺了水。`}
      onReset={() => reset(0)}
      actions={<Source kind="precomputed" detail={`六个很小的加法模型，各训一次（scripts/data/evals/benchmarks-train.py，种子固定）。每题是两个 0 到 99 的整数相加。原卷 ${N} 道，新卷 ${FRESH.length} 道。换说法是把「${EXAMPLE.q}」写成「${EXAMPLE.reworded}」，每个模型训练时两种写法都见过别的题。成绩按每个模型自己的回答现数。`} />}
    >
      <LabStage>
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 @lg:grid-cols-4">
          {c.cards.map((id, i) => (
            <li key={id} className="flex flex-col gap-1 rounded-lg border p-2" style={done && contaminated(id) ? { borderColor: trace.error } : undefined}>
              <span className="text-small text-muted-foreground">模型{CARD_NAMES[i]}</span>
              <span className="text-heading font-semibold tabular">{score(id, "exam-plain")} 分</span>
              <span className="text-caption text-muted-foreground">
                {model(id).params.toLocaleString("zh-CN")} 个参数
              </span>
              {(revealed || accused !== null ? PROBES : PROBES.filter((p) => has(i, p))).map((p) => (
                <span key={p} className="text-caption" style={has(i, p) ? undefined : { color: "var(--muted-foreground)" }}>
                  <span className="font-medium">{PROBE_LABEL[p]}</span>：{probe(c, id, p)}
                </span>
              ))}
              <Button variant="secondary" size="sm" className="mt-auto" disabled={done} onClick={() => setAccused(i)}>
                指认{CARD_NAMES[i]}
              </Button>
            </li>
          ))}
        </ul>
      </LabStage>
      <LabControls>
        <div className="col-span-full flex flex-wrap items-center gap-2">
          <Segmented size="sm" value={target} onValueChange={setTarget} aria-label="对哪张成绩单取证" options={CARD_NAMES.map((n, i) => ({ value: String(i), label: n }))} />
          {PROBES.map((p) => (
            <Button key={p} variant="secondary" size="sm" disabled={done || left <= 0 || has(Number(target), p)} onClick={() => setUsed((u) => [...u, { card: Number(target), p }])}>
              {PROBE_LABEL[p]}
            </Button>
          ))}
          <span className="text-caption text-muted-foreground tabular">还能取证 {left} 次</span>
        </div>
        <div className="col-span-full flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={done} onClick={() => setRevealed(true)}>
            {REVEAL_LABEL}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => reset((which + 1) % CASES.length)}>
            {NEXT_LABEL}
          </Button>
        </div>
      </LabControls>
      <LabNote>{done ? verdict(c, accused) : `考卷 ${N} 道。分数最高的不一定是掺水的那个。`}</LabNote>
    </Lab>
  )
}
