import * as React from "react"
import { Button, Lab, LabNote, LabStage, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { EXAMPLE_POEMS, LIT_DIVISOR, QUIZ_EACH, ROUNDS, around, labPoems, makeRound, warm, type Sae, type Spot } from "./sae-core"
import { useSae } from "./use-sae"

export const LAB_TITLE = "给特征起名，再猜它亮不亮"

function Snippet({ play, s }: { play: PlayModel; s: Spot }) {
  const { before, at } = around(play, s)
  return (
    <span>
      {before}
      <strong className="rounded-sm bg-muted px-1 font-medium underline">{at}</strong>
    </span>
  )
}

function Game({ play, sae }: { play: PlayModel; sae: Sae }) {
  const [round, setRound] = React.useState(0)
  const [name, setName] = React.useState<number | null>(null)
  const [picks, setPicks] = React.useState<(boolean | null)[]>(Array(2 * QUIZ_EACH).fill(null))
  const [shown, setShown] = React.useState(false)
  const [score, setScore] = React.useState<{ right: number; of: number }>({ right: 0, of: 0 })
  const r = ROUNDS[round]
  const { ex, items, periods } = React.useMemo(() => makeRound(play, sae, r.f), [play, sae, r.f])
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
          {ex.map((s) => (
            <li key={`${s.poem}-${s.t}`} className="m-0">
              <Snippet play={play} s={s} />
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
                <Snippet play={play} s={s} />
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

const STEP = 5

function Loaded({ play }: { play: PlayModel }) {
  const sae = useSae()
  if (sae.error) return <LabNote tone="bad">稀疏自编码器没有载入：{sae.error}</LabNote>
  const poems = React.useMemo(() => labPoems(play), [play])
  const [done, setDone] = React.useState(0)
  React.useEffect(() => {
    if (done >= poems.length) return
    const id = setTimeout(() => {
      warm(play, poems.slice(done, done + STEP))
      setDone(done + STEP)
    }, 0)
    return () => clearTimeout(id)
  }, [play, poems, done])
  if (!sae.sae) return <LabNote>载入稀疏自编码器（约 0.25 MB）…</LabNote>
  if (done < poems.length)
    return (
      <LabNote>
        先在 {poems.length} 首诗上算一遍模型的激活：<span className="tabular">{Math.min(done, poems.length)}</span> 首
      </LabNote>
    )
  return <Game play={play} sae={sae.sae} />
}

export function SaeLab() {
  return (
    <Lab title={LAB_TITLE} hint="先看例子起名字，再用这个名字预测新句子。" actions={<Source kind="live" detail="在序章唐诗小 GPT 第 1 层之后的向量上，离线训了一个 256 个特征的稀疏自编码器（scripts/data/interpretability/sae-train.py，种子 1）。哪里亮、亮多强，在你的浏览器里现算。4 个特征是我们挑的，不代表全部。" />}>
      <ModelGate>{(play) => <Loaded play={play} />}</ModelGate>
    </Lab>
  )
}
