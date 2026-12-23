import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, useWidth } from "@/lab"
import { pct0, pts1, signed } from "./noise-format"
import { DISC, DISC_STEPS, GAP, N_STEPS, P_STRONG, P_WEAK, Z95, difference, exam, questionsFor, smallSampleCoverage, varPaired, varUnpaired, type Diff } from "./noise"

/*
 * 「同一批成绩，两种误差条」: one batch of simulated grades, its score difference, and two 95% intervals for it: one that
 * treats the two scores as two unrelated exams, one worked out question by question. More questions are added to the
 * same batch; the reader can also set how often the two models disagree.
 */

export const BARS_TITLE = "同一批成绩，两种误差条"
export const Q_LABEL = "考几道题"
export const DISC_LABEL = "只有一个模型答对的题占多少"
export const MORE_LABEL = "换一批题"
export const UNPAIRED = "不配对"
export const PAIRED = "配对"
export const SEED0 = 7100

export function barsOf(batch: number, n: number, disc: number) {
  const e = exam(SEED0 + batch, n, disc)
  return { e, d: difference(e) }
}

export function barsNote(n: number, d: Diff): string {
  const out = (se: number) => d.diff - Z95 * se > 0 || d.diff + Z95 * se < 0
  const u = out(d.seUnpaired)
  const p = out(d.sePaired)
  if (d.sePaired === 0) return "这一批里两个模型逐题一样，误差条缩成一个点，不能当真。换一批题。"
  if (!p && !u) return `${n} 道题：两条误差条都跨过了 0。这批成绩分不出谁强。`
  if (p && !u) return `${n} 道题：配对的误差条离开了 0，不配对的还跨着 0。成绩是同一批，差别只在算法。`
  if (p && u) return `${n} 道题：两条误差条都离开了 0${d.diff < 0 ? "，方向却和设定相反" : ""}。`
  return `${n} 道题：这一批里不配对的离开了 0，配对的没有。`
}

const RANGE = 0.15
function Bars({ d }: { d: Diff }) {
  const [ref, width] = useWidth<HTMLDivElement>(560)
  const W = Math.max(280, width)
  const H = 150
  const L = 56
  const R = 16
  const sx = (v: number) => L + ((Math.max(-RANGE, Math.min(RANGE, v)) + RANGE) / (2 * RANGE)) * (W - L - R)
  const rows = [
    { name: UNPAIRED, se: d.seUnpaired, y: 48, c: trace.fourth },
    { name: PAIRED, se: d.sePaired, y: 92, c: trace.data },
  ]
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block h-auto w-full" role="img" aria-label={`分差 ${signed(d.diff)} 个百分点；不配对的近似 95% 置信区间半宽 ${pts1(Z95 * d.seUnpaired)}，配对的 ${pts1(Z95 * d.sePaired)}`}>
        <line x1={sx(0)} x2={sx(0)} y1={24} y2={H - 30} stroke="var(--foreground)" strokeWidth={1.25} />
        <line x1={sx(GAP)} x2={sx(GAP)} y1={24} y2={H - 30} stroke="var(--foreground)" strokeWidth={1.25} strokeDasharray="3 3" />
        <text x={sx(0) - 4} y={16} textAnchor="end" fontSize={12} fill="var(--foreground)">
          0：一样强
        </text>
        <text x={sx(GAP) + 4} y={16} textAnchor="start" fontSize={12} fill="var(--foreground)">
          真实差距 {Math.round(GAP * 100)}
        </text>
        {rows.map((r) => {
          const lo = d.diff - Z95 * r.se
          const hi = d.diff + Z95 * r.se
          return (
            <g key={r.name}>
              <text x={8} y={r.y + 4} fontSize={12} fill={r.c}>
                {r.name}
              </text>
              <line x1={sx(lo)} x2={Math.max(sx(hi), sx(lo) + 1)} y1={r.y} y2={r.y} stroke={r.c} strokeWidth={6} strokeLinecap="round" opacity={0.7} />
              <circle cx={sx(d.diff)} cy={r.y} r={6} fill={r.c} />
              {lo < -RANGE && <path d={`M${sx(-RANGE) - 8} ${r.y}l7 -6v12z`} fill={r.c} />}
              {hi > RANGE && <path d={`M${sx(RANGE) + 8} ${r.y}l-7 -6v12z`} fill={r.c} />}
            </g>
          )
        })}
        <line x1={L} x2={W - R} y1={H - 26} y2={H - 26} stroke="var(--border)" />
        {[-15, -10, -5, 0, 5, 10, 15].map((v) => (
          <text key={v} x={sx(v / 100)} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {v > 0 ? `+${v}` : v}
          </text>
        ))}
      </svg>
    </div>
  )
}

export function NoiseBarsLab() {
  const [ni, setNi] = React.useState(0)
  const [di, setDi] = React.useState(() => DISC_STEPS.indexOf(DISC as (typeof DISC_STEPS)[number]))
  const [batch, setBatch] = React.useState(0)
  const n = N_STEPS[ni]
  const disc = DISC_STEPS[di]
  const { e, d } = barsOf(batch, n, disc)
  // Enumerate only sparse settings (at most 200 questions on these sliders).
  const coverage = React.useMemo(() => n * disc < 10 ? smallSampleCoverage(n, disc) : null, [n, disc])
  const needP = questionsFor(varPaired(disc))
  const needU = questionsFor(varUnpaired)
  return (
    <Lab
      title={BARS_TITLE}
      hint="拖动题数，盯住两条误差条哪一条先离开 0。"
      onReset={() => {
        setNi(0)
        setDi(DISC_STEPS.indexOf(DISC as (typeof DISC_STEPS)[number]))
        setBatch(0)
      }}
      actions={<Source kind="live" detail={`设定出来的模拟：两个模型真实正确率 ${pct0(P_STRONG)} 和 ${pct0(P_WEAK)}，答同一批题。题数拉大是在原有题目后面接着加题。正态近似的误差条是分差 ± ${Z95} 个标准误，标准误用这一批成绩估算：不配对按两场无关的考试算，配对按每道题的差（+1、−1、0）算。`} />}
    >
      <LabStage>
        <Bars d={d} />
        <p className="m-0 mt-1 text-caption text-muted-foreground">圆点是这一批的分差（强模型减弱模型，单位百分点），横条是用正态近似算的 95% 置信区间。只有一个模型答对的题太少时，配对区间可能明显偏窄。</p>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label={Q_LABEL} value={ni} onChange={(v) => setNi(Math.round(v))} min={0} max={N_STEPS.length - 1} step={1} format={(v) => `${N_STEPS[Math.round(v)]} 道`} color={trace.data} />
        <SliderField label={DISC_LABEL} value={di} onChange={(v) => setDi(Math.round(v))} min={0} max={DISC_STEPS.length - 1} step={1} format={(v) => (Math.round(v) === DISC_STEPS.length - 1 ? `${(DISC_STEPS[Math.round(v)] * 100).toFixed(1)}%（各错各的）` : pct0(DISC_STEPS[Math.round(v)]))} color={trace.fourth} />
        <div className="col-span-full">
          <Button variant="secondary" size="sm" onClick={() => setBatch((b) => b + 1)}>
            {MORE_LABEL}
          </Button>
        </div>
      </LabControls>
      <LabReadouts>
        <Readout label="这批的分差" value={`${signed(d.diff)} 分`} sub={`${e.strong} 对 ${e.weak}，共 ${n} 道`} />
        <Readout label="不配对的半宽" value={`±${pts1(Z95 * d.seUnpaired)}`} color={trace.fourth} sub="百分点" />
        <Readout label="配对的半宽" value={`±${pts1(Z95 * d.sePaired)}`} color={trace.data} sub="百分点" />
        <Readout label="半宽缩到 1 分要几题" value={`${needP}`} sub={`不配对要 ${needU}（按设定算）`} />
      </LabReadouts>
      <LabNote tone={coverage !== null || d.sePaired === 0 ? "warn" : "neutral"}>
        {barsNote(n, d)}
        {coverage !== null && ` 这组设定平均只有 ${Math.round(n * disc)} 道题一对一错。反复抽题，配对区间约有 ${pct0(coverage)} 能盖住真实分差。`}
      </LabNote>
    </Lab>
  )
}
