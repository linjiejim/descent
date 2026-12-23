import * as React from "react"
import { Button, Lab, LabNote, LabStage, Source, trace } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { LAYER_NAMES, type Layer } from "./interp-activations"
import { PROPS, drawn, makeBank, runProbe, ROUNDS, OPTIONS, type PropId } from "./probing-core"

export const LAB_TITLE = "猜颜色，再让探针读"
const COLORS = [trace.data, trace.loss, trace.second, trace.third, trace.fourth, trace.weights]
const pc = (x: number) => `${Math.round(x * 100)}%`

function Scatter({ points, classes, picked, onPick }: { points: ReturnType<typeof drawn>; classes: number[]; picked: number | null; onPick: (i: number) => void }) {
  const xs = points.map((p) => p.xy[0])
  const ys = points.map((p) => p.xy[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const at = (i: number) => [10 + ((points[i].xy[0] - x0) / (x1 - x0)) * 300, 10 + ((y1 - points[i].xy[1]) / (y1 - y0)) * 220]
  return (
    <svg viewBox="0 0 320 240" className="w-full max-w-xl" role="img" aria-label="240 个位置的激活压成二维的散点图">
      {points.map((_, i) => {
        const [x, y] = at(i)
        return <circle key={i} cx={x} cy={y} r={i === picked ? 6 : 3.2} fill={COLORS[classes[i]]} stroke={i === picked ? "var(--foreground)" : "none"} strokeWidth={1.5} className="cursor-pointer" onClick={() => onPick(i)} />
      })}
    </svg>
  )
}

function Game({ play }: { play: PlayModel }) {
  const bank = React.useMemo(() => makeBank(play), [play])
  const points = React.useMemo(() => drawn(bank), [bank])
  const [round, setRound] = React.useState(0)
  const [choice, setChoice] = React.useState<PropId | null>(null)
  const [shown, setShown] = React.useState(false)
  const [picked, setPicked] = React.useState<number | null>(null)
  const prop = PROPS[ROUNDS[round]]
  const classes = React.useMemo(() => points.map((p) => prop.paint(p.point)), [points, prop])
  const table = React.useMemo(() => (shown ? ([0, 1, 2] as Layer[]).map((l) => runProbe(bank, prop.id, l)) : null), [bank, prop, shown])
  const next = () => {
    setRound((r) => (r + 1) % ROUNDS.length)
    setChoice(null)
    setShown(false)
  }
  const step = (d: number) => setPicked((p) => (p === null ? 0 : (p + d + points.length) % points.length))
  const p = picked === null ? null : points[picked].point
  const chars = p ? Array.from(play.corpus.poems[p.poem][2]) : []
  return (
    <LabStage>
      <div className="flex flex-col items-center gap-3">
        <p className="m-0 text-small font-medium tabular">第 {round + 1} / {ROUNDS.length} 题：颜色代表什么？</p>
        <Scatter points={points} classes={classes} picked={picked} onPick={setPicked} />
        <div className="flex flex-wrap items-center justify-center gap-2 text-small">
          <Button size="sm" variant="ghost" onClick={() => step(-1)}>上一个点</Button>
          <Button size="sm" variant="ghost" onClick={() => step(1)}>下一个点</Button>
          <span aria-live="polite">
            {p ? (
              <>
                {chars.map((c, i) => (i === p.at ? <strong key={i} className="rounded-sm bg-muted px-1 font-medium underline">{c}</strong> : <span key={i}>{c}</span>))}
                <span className="ml-2 inline-block size-3 rounded-full" style={{ background: COLORS[classes[picked!]] }} />
              </>
            ) : (
              <span className="text-muted-foreground">点一个点，看它是哪首诗的哪个字</span>
            )}
          </span>
        </div>
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="你的答案">
          {OPTIONS.map((id) => (
            <Button key={id} size="sm" variant={choice === id ? "primary" : "secondary"} disabled={shown} onClick={() => { setChoice(id); setShown(true) }}>
              {PROPS[id].name}
            </Button>
          ))}
        </div>
        {!shown && <Button size="sm" variant="ghost" onClick={() => setShown(true)}>直接看答案</Button>}
        {shown && table && (
          <>
            <LabNote tone={choice === null || choice === prop.id ? undefined : "warn"}>
              颜色是「{prop.name}」。{choice === null ? "" : choice === prop.id ? "你认出来了。" : `你选的是「${PROPS[choice].name}」。`}
              {prop.classes.map((c, i) => (
                <span key={c} className="ml-2 inline-flex items-center gap-1">
                  <span className="inline-block size-3 rounded-full" style={{ background: COLORS[i] }} />
                  {c}
                </span>
              ))}
            </LabNote>
            <table className="w-full max-w-xl text-small tabular">
              <caption className="pb-1 text-left text-muted-foreground">
                探针读 64 个数，在留出的诗上答对的比例（均匀乱猜约 {pc(1 / prop.classes.length)}）。
                {prop.balance && <>图上画出所有位置。打分时去掉标点{prop.id === "prevScenery" && "和句首"}，再从两类各抽 {table[0].testN / prop.classes.length} 处。随机标签沿用这些位置，两类未必一样多。</>}
              </caption>
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-left font-medium">读哪一层</th>
                  <th className="text-right font-medium">探针</th>
                  <th className="text-right font-medium">训练标签打乱</th>
                  <th className="text-right font-medium">每个字随机给标签</th>
                </tr>
              </thead>
              <tbody>
                {table.map((r, l) => (
                  <tr key={l}>
                    <td>{LAYER_NAMES[l]}</td>
                    <td className="text-right font-medium">{pc(r.real)}</td>
                    <td className="text-right">{pc(r.shuffled)}</td>
                    <td className="text-right">{pc(r.byChar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Button size="sm" variant="secondary" onClick={next}>{round + 1 < ROUNDS.length ? "下一题" : "从第 1 题再来"}</Button>
          </>
        )}
      </div>
    </LabStage>
  )
}

export function ProbingLab() {
  return (
    <Lab title={LAB_TITLE} hint="图上每个点是一个位置上的 64 个数，压成了二维（第 1 层之后）。先猜颜色，再看探针。" actions={<Source kind="live" detail="序章的唐诗小 GPT 在你的浏览器里算。探针用 240 首训练诗拟合（最小二乘的线性读出），在 120 首留出的诗上打分；图上画其中 10 首。二维是取变化最大的两个方向。" />}>
      <ModelGate>{(play) => <Game play={play} />}</ModelGate>
    </Lab>
  )
}


