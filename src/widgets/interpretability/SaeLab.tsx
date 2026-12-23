import * as React from "react"
import { Button, Lab, LabNote, LabStage, Source } from "@/lab"
import { EXAMPLE_POEMS, LIT_DIVISOR, QUIZ_EACH, ROUNDS } from "./sae-core"
import STORED from "./sae-rounds.json"

export const LAB_TITLE = "给特征起名，再猜它亮不亮"

function Snippet({ before, at }: { before: string; at: string }) {
  return (
    <span>
      {before}
      <strong className="rounded-sm bg-muted px-1 font-medium underline">{at}</strong>
    </span>
  )
}

function Game() {
  const [round, setRound] = React.useState(0)
  const [name, setName] = React.useState<number | null>(null)
  const [picks, setPicks] = React.useState<(boolean | null)[]>(Array(2 * QUIZ_EACH).fill(null))
  const [shown, setShown] = React.useState(false)
  const [score, setScore] = React.useState<{ right: number; of: number }>({ right: 0, of: 0 })
  const r = ROUNDS[round]
  const { ex, items, periods } = STORED[round]
  const right = items.filter((s, i) => picks[i] === s.a > 0).length
  const answer = () => {
    setShown(true)
    if (picks.every((p) => p !== null)) setScore((s) => ({ right: s.right + right, of: s.of + items.length }))
  }
  const next = () => {
    setRound((v) => (v + 1) % ROUNDS.length)
    setName(null)
    setPicks(Array(2 * QUIZ_EACH).fill(null))
    setShown(false)
  }
  return (
    <LabStage>
      <div className="flex flex-col gap-3 text-small">
        <p className="m-0 font-medium tabular">第 {round + 1} / {ROUNDS.length} 个特征（编号 {r.f}）：从前 {EXAMPLE_POEMS} 首训练诗里，每首取最亮的一处，再选出最亮的 {ex.length} 处。</p>
        <ul className="m-0 grid list-none gap-1 p-0 @md:grid-cols-2">
          {ex.map((s, i) => (
            <li key={i} className="m-0">
              <Snippet before={s.before} at={s.at} />
            </li>
          ))}
        </ul>
        <p className="m-0 font-medium">1. 给它起个名字</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="名字">
          {r.options.map((o, i) => (
            <Button key={o} size="sm" variant={name === i ? "primary" : "secondary"} onClick={() => setName(i)}>
              {o}
            </Button>
          ))}
        </div>
        <p className="m-0 font-medium">2. 按你起的名字猜：下面这些没训练过的诗里，读到加粗的字时，它明显亮还是完全不亮？</p>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {items.map((s, i) => (
            <li key={i} className="m-0 flex flex-wrap items-center gap-2">
              <span className="min-w-36">
                <Snippet before={s.before} at={s.at} />
              </span>
              {[true, false].map((v) => (
                <Button key={String(v)} size="sm" variant={picks[i] === v ? "primary" : "ghost"} disabled={shown} onClick={() => setPicks((p) => p.map((q, j) => (j === i ? v : q)))}>
                  {v ? "亮" : "不亮"}
                </Button>
              ))}
              {shown && (
                <span className="tabular text-muted-foreground" aria-live="polite">
                  实际：{s.a > 0 ? `亮，强度 ${s.a.toFixed(1)}` : "不亮"}
                </span>
              )}
            </li>
          ))}
        </ul>
        {!shown ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={picks.some((p) => p === null)} onClick={answer}>
              用真激活打分
            </Button>
            <Button size="sm" variant="ghost" onClick={answer}>
              直接看答案
            </Button>
          </div>
        ) : (
          <>
            <LabNote>
              {picks.every((p) => p !== null) ? `这一题猜对 ${right} / ${items.length}，乱猜平均对 ${items.length / 2} 处。` : ""}
              <span className="tabular">这 {ex.length} 个例子的最高强度是 {ex[0].a.toFixed(1)}。题里 {QUIZ_EACH} 处明显亮，强度至少是它的 1/{LIT_DIVISOR}，另 {QUIZ_EACH} 处完全不亮。微弱的没考到。</span>
              {r.guess}
              {periods && <span className="tabular">留出的诗里，它亮了 {periods.lit} 处，{periods.hits === periods.lit ? "全是句号" : `其中 ${periods.hits} 处是句号`}。但 {periods.periods} 个句号里，有 {periods.missed} 个它没亮。</span>}
              {score.of > 0 && `累计猜对 ${score.right} / ${score.of}。`}
            </LabNote>
            <div>
              <Button size="sm" variant="secondary" onClick={next}>
                {round + 1 < ROUNDS.length ? "下一个特征" : "从第 1 个再来"}
              </Button>
            </div>
          </>
        )}
      </div>
    </LabStage>
  )
}

export function SaeLab() {
  return (
    <Lab title={LAB_TITLE} hint="先看例子起名字，再用这个名字预测新句子。" actions={<Source kind="precomputed" detail="在序章唐诗小 GPT 第 1 层之后的向量上，离线训了一个 256 个特征的稀疏自编码器（scripts/data/interpretability/sae-train.py，种子 1）。哪里亮、亮多强，是用这份权重在每首诗上算好存下的（scripts/data/interpretability/sae-film.ts）。4 个特征是我们挑的，不代表全部。" />}>
      <Game />
    </Lab>
  )
}
