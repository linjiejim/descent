import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { trace } from "@/lab/colors"
import { PENALTY, PICKS, POOL_SIZE, WEIGHTS, bestPick, curve, pickBest } from "./alignment-core"

export const LAB_TITLE = "分数涨了，事情做好了吗"

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

const W = 400
const H = 160

export function AlignmentLab() {
  const [w, setW] = React.useState<number>(0.5)
  const [i, setI] = React.useState(3)
  const points = curve(w)
  const now = pickBest(w, PICKS[i])
  const values = points.flatMap((p) => [p.score, p.value])
  const lo = Math.min(...values) - 0.3
  const hi = Math.max(...values) + 0.3
  const x = (k: number) => 8 + (k / (PICKS.length - 1)) * (W - 16)
  const y = (v: number) => H - 6 - ((v - lo) / (hi - lo)) * (H - 12)
  const line = (key: "score" | "value") => points.map((p, k) => `${k ? "L" : "M"}${x(k)} ${y(p[key])}`).join("")
  const best = bestPick(w)
  return (
    <Lab
      title={LAB_TITLE}
      hint="每次随机抽一批，挑打分最高的。两条线是反复这样挑的平均结果。拖滑块改变每次抽的个数。"
      actions={
        <Source
          kind="illustrative"
          detail={`${POOL_SIZE} 个编出来的候选回答，每个有「真有用」和「讨好读者」两个随机数。打分 = 有用 + w × 讨好，目标值 = 有用 − ${PENALTY} × 讨好。每抽一个都放回去。图上是挑分数最高者时两个量的期望值，在浏览器里现算。不是某个模型的数据。`}
        />
      }
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="打分规则" className="flex flex-wrap items-center gap-1">
          {WEIGHTS.map((o) => (
            <button key={o.w} type="button" aria-pressed={w === o.w} onClick={() => setW(o.w)} className={chip(w === o.w)}>
              {o.label}
            </button>
          ))}
        </div>
        <label className="flex flex-wrap items-center gap-2 text-small">
          <span className="text-caption text-muted-foreground">每次抽几个</span>
          <input type="range" min={0} max={PICKS.length - 1} step={1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="挑选范围" />
          <span className="tabular font-medium">{PICKS[i]} 个</span>
        </label>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="不同抽取数量下的平均打分和平均目标值">
          <line x1={x(i)} x2={x(i)} y1={0} y2={H} stroke="var(--border)" />
          <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--border)" strokeDasharray="3 3" />
          <path d={line("score")} fill="none" stroke={trace.data} strokeWidth={2} />
          <path d={line("value")} fill="none" stroke={trace.error} strokeWidth={2} />
          <circle cx={x(i)} cy={y(now.score)} r={4} fill={trace.data} />
          <circle cx={x(i)} cy={y(now.value)} r={4} fill={trace.error} />
        </svg>
        <p className="flex justify-between text-caption text-muted-foreground">
          <span>抽 {PICKS[0]} 个</span>
          <span>抽 {PICKS[PICKS.length - 1]} 个</span>
        </p>
        <p className="tabular text-small">
          <span style={{ color: trace.data }}>平均打分</span> {now.score.toFixed(2)}　<span style={{ color: trace.error }}>平均目标值</span> {now.value.toFixed(2)}
        </p>
        <p className="tabular text-caption text-muted-foreground">
          打分 = 有用 + {w} × 讨好，目标值 = 有用 − {PENALTY} × 讨好
        </p>
        <LabNote tone={w > 0 && now.value < best.value - 0.3 ? "warn" : undefined}>
          {w === 0
            ? "打分没掺讨好：挑得越多，两个量一起涨。"
            : now.value < pickBest(w, 1).value
              ? "平均打分还在涨，平均目标值已经不如随手拿一个。"
              : `在滑块给出的档位里，平均目标值在每次抽 ${best.n} 个时最高。`}
        </LabNote>
      </div>
    </Lab>
  )
}
