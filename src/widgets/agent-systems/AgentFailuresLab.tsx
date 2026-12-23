import * as React from "react"
import { Lab, LabNote, Plot, SliderField, Source, trace } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { DOSSIER, GUARDS, chain, half, type Guard } from "./agent-failures-core"

export const LAB_CHAIN = "二十步以后还剩多少"
export const LAB_CASE = "一起事故，四处缺口"

const pct = (x: number) => (x < 0.001 ? "不到 0.1%" : `${(x * 100).toFixed(1)}%`)
const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function ChainLab() {
  const [p, setP] = React.useState(0.95)
  const [n, setN] = React.useState(20)
  const [c, setC] = React.useState(0)
  const series = [{ fn: (x: number) => chain(p, x), color: trace.error }, ...(c > 0 ? [{ fn: (x: number) => chain(p, x, c), color: trace.good }] : [])]
  const h = half(p, c)
  return (
    <Lab title={LAB_CHAIN} hint="拖单步成功率和步数；再把「错了能发现的比例」往上拖。" actions={<Source kind="live" detail="按 (单步成功率)^步数 现场算。前提：各步互不影响；一步错了、没被发现就补不回来。重做那一次和第一次成功率相同。" />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <SliderField label="单步成功率" min={0.8} max={1} step={0.005} value={p} onChange={setP} format={(v) => `${(v * 100).toFixed(1)}%`} />
        <SliderField label="步数" min={1} max={100} step={1} value={n} onChange={setN} />
        <SliderField label="错了能发现的比例" min={0} max={1} step={0.05} value={c} onChange={setC} format={(v) => `${Math.round(v * 100)}%`} />
      </div>
      <div className="px-4 py-3">
        <Plot height={160} hover={false} ariaLabel={`${n} 步全对的概率 ${pct(chain(p, n, c))}`} x={{ min: 0, max: 100 }} y={{ min: 0, max: 1, format: (v) => `${Math.round(v * 100)}%` }} series={series} markers={[{ x: n, y: chain(p, n, c), color: c > 0 ? trace.good : trace.error }]} />
        <LabNote tone={chain(p, n, c) < 0.5 ? "warn" : undefined}>
          {n} 步全对的概率：不检查 {pct(chain(p, n))}
          {c > 0 && <>，发现错了重做一次 {pct(chain(p, n, c))}</>}。成功率还有一半以上，最多走 {Number.isFinite(h) ? `${h} 步` : "任意多步"}。
        </LabNote>
      </div>
    </Lab>
  )
}

export function IncidentLab() {
  const [at, setAt] = React.useState(0)
  const [picks, setPicks] = React.useState<Record<string, Guard>>({})
  const [shown, setShown] = React.useState(false)
  const e = DOSSIER[at]
  const pick = picks[e.id]
  const done = shown || Object.keys(picks).length === DOSSIER.length
  const hits = DOSSIER.filter((d) => picks[d.id] === d.guard).length
  return (
    <Lab
      title={LAB_CASE}
      hint="四条是公开报告里的事实。每条选一道最对口的防线。"
      actions={<Source kind="illustrative" detail="事实取自 METR 2026 年 8 月 26 日的独立调查报告，做了压缩和改写；「对应哪道防线」是本课的归纳，不是报告的结论，一条事实也可能牵涉几道。" />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选事实" className="flex flex-wrap gap-1">
          {DOSSIER.map((d, i) => (
            <button key={d.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={chip(i === at)}>
              第 {i + 1} 条{picks[d.id] ? " ·已选" : ""}
            </button>
          ))}
        </div>
        <p className="text-small">{e.fact}</p>
        <div role="group" aria-label="选防线" className="flex flex-wrap gap-1">
          {GUARDS.map((g) => (
            <button key={g.id} type="button" aria-pressed={pick === g.id} disabled={shown} onClick={() => setPicks({ ...picks, [e.id]: g.id })} className={chip(pick === g.id)}>
              {g.label}
            </button>
          ))}
        </div>
        {!done && (
          <button type="button" className={cn(chip(false), "self-start")} onClick={() => setShown(true)}>
            直接看答案
          </button>
        )}
        {done && (
          <div aria-live="polite" className="flex flex-col gap-1">
            {!shown && <LabNote>四条里和本课的归纳一致 {hits} 条。</LabNote>}
            <ol className="flex flex-col gap-1">
              {DOSSIER.map((d, i) => (
                <li key={d.id} className="border-t pt-1 text-small">
                  第 {i + 1} 条：{GUARDS.find((g) => g.id === d.guard)!.label}。<span className="text-muted-foreground">{d.why}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </Lab>
  )
}
