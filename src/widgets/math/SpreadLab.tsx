import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, useWidth } from "@/lab"
import { pct, pts } from "./stat-format"
import { DEFAULT_N, EXAMS, N_STEPS, P_RANGE, SEED, TRUE_P, examCount, histogram, spread, standardError } from "./statistics"

/*
 * 「同一个模型，考一千次」: the reader sets how many questions an exam has (10 … 1600) and the model's true accuracy
 * (which only a simulation knows), and the model sits a thousand exams. Their estimates pile up into a hill round the
 * true accuracy; the band is ±1 standard error by the formula √(p(1 − p)/n). Readouts put the measured spread of the
 * thousand estimates next to the formula, and the standard error worked out from one exam alone. One exam is picked
 * out (这一次); 「换一次考试看看」 picks the next.
 */

export const LAB_TITLE = "同一个模型，考一千次"
export const N_LABEL = "每次考几道题"
export const P_LABEL = "模拟设定的真实正确率"
export const NEXT_LABEL = "换一次考试看看"

/** Colours, shared with the second experiment and the film. */
export const EST_C = trace.data
export const SE_C = trace.fourth
export const THIS_C = trace.third
export const TRUTH_C = "var(--foreground)"

const nIndex = (n: number) => Math.max(0, N_STEPS.indexOf(n as (typeof N_STEPS)[number]))

/** The plain-words reading of the hill. Exported for the tests. */
export function note(n: number, p: number): string {
  const se = standardError(p, n)
  const head = `每次 ${n} 道：一千个估计大多落在真实正确率 ${pct(p)} 两边，标准误 ${pts(se)} 个百分点。`
  const up = N_STEPS.find((m) => m === 4 * n)
  if (up) return `${head}题数变成 4 倍（${up} 道），它只减到一半，${pts(standardError(p, up))}。`
  const down = N_STEPS.find((m) => 4 * m === n)
  if (down) return `${head}从 ${down} 道到 ${n} 道，题数是 4 倍，它从 ${pts(standardError(p, down))} 只减到一半。`
  return `${head}题数要变成 4 倍，它才减到一半。`
}

function Hill({ n, p, which }: { n: number; p: number; which: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(560)
  const s = spread(n, p)
  const h = histogram(s.counts, n)
  const W = Math.max(280, width)
  const H = 220
  const L = 14
  const R = 14
  const top = 34
  const bottom = 30
  const sx = (v: number) => L + v * (W - L - R)
  const peak = Math.max(...h.bins.map((b) => b.count))
  const sy = (c: number) => H - bottom - (c / peak) * (H - top - bottom)
  const mine = examCount(which, n, p) / n
  const [bandLo, bandHi] = [Math.max(0, p - s.se), Math.min(1, p + s.se)]
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1]
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block h-auto w-full" role="img" aria-label={`每次 ${n} 道、真实正确率 ${pct(p)} 时一千个估计的分布，标准误 ${pts(s.se)} 个百分点`}>
        <rect x={sx(bandLo)} y={top - 6} width={Math.max(1, sx(bandHi) - sx(bandLo))} height={H - bottom - top + 6} fill={SE_C} opacity={0.16} />
        {h.bins.map((b) =>
          b.count > 0 ? <rect key={b.lo} x={sx(b.lo) + 0.5} y={sy(b.count)} width={Math.max(1, sx(b.hi) - sx(b.lo) - 1)} height={H - bottom - sy(b.count)} fill={EST_C} opacity={0.75} /> : null,
        )}
        <line x1={sx(p)} x2={sx(p)} y1={top - 8} y2={H - bottom} stroke={TRUTH_C} strokeWidth={1.25} strokeDasharray="4 3" />
        <text x={sx(p)} y={top - 14} textAnchor={p > 0.75 ? "end" : p < 0.25 ? "start" : "middle"} fontSize={12} fill="var(--foreground)" className="tabular">
          真实正确率 {pct(p)}
        </text>
        <text x={sx(bandHi) + 4} y={top + 6} fontSize={12} fill={SE_C} textAnchor="start" className="tabular" opacity={bandHi < 0.85 ? 1 : 0}>
          ±1 个标准误
        </text>
        {/* this exam */}
        <path d={`M${sx(mine)} ${H - bottom + 3}l-5 9h10z`} fill={THIS_C} />
        <line x1={L} x2={W - R} y1={H - bottom} y2={H - bottom} stroke="var(--border)" />
        {ticks.map((v) => (
          <text key={v} x={sx(v)} y={H - 6} fontSize={12} textAnchor={v === 0 ? "start" : v === 1 ? "end" : "middle"} fill="var(--muted-foreground)" className="tabular">
            {pct(v)}
          </text>
        ))}
      </svg>
    </div>
  )
}

export function SpreadLab() {
  const [n, setN] = React.useState<number>(DEFAULT_N)
  const [p, setP] = React.useState(TRUE_P)
  const [which, setWhich] = React.useState(0)
  const s = spread(n, p)
  const right = examCount(which, n, p)
  const mine = right / n
  const reset = () => {
    setN(DEFAULT_N)
    setP(TRUE_P)
    setWhich(0)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖动每次考几道题，看这座山怎么变窄；盯住标准误：题数变成 4 倍时，它减到多少。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`题库是设定出来的：真实正确率由滑条定（打开时是 ${pct(TRUE_P)}），题多到可以当成考不完，所以随机抽的每道题答对的机会都是它，各题相互独立。每次考试答对几道，按二项分布在你的浏览器里当场抽（一次考试一个带种子的伪随机数，种子 ${SEED}；把各场考试当成互相独立，是这个模拟的设定）；一千次考试的分布、标准差和标准误都是当场算的。`}
        />
      }
    >
      <LabStage>
        <Hill n={n} p={p} which={which} />
        <p className="m-0 mt-1 text-caption text-muted-foreground">
          蓝色柱子：柱越高，落在这里的考试越多；淡色带：真实正确率两边各 1 个标准误；<span style={{ color: THIS_C }}>▲</span> 这一次考试
        </p>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label={N_LABEL} value={nIndex(n)} onChange={(i) => setN(N_STEPS[Math.round(i)])} min={0} max={N_STEPS.length - 1} step={1} format={(i) => `${N_STEPS[Math.round(i)]} 道`} color={EST_C} />
        <SliderField label={P_LABEL} value={p} onChange={(v) => setP(Math.round(v * 100) / 100)} min={P_RANGE.min} max={P_RANGE.max} step={P_RANGE.step} format={pct} color={TRUTH_C} />
        <ControlField label="这一次" className="col-span-full">
          <Button variant="secondary" size="sm" onClick={() => setWhich((w) => (w + 1) % EXAMS)}>
            {NEXT_LABEL}
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="这一次答对" value={`${right} / ${n}（${pct(mine)}）`} color={THIS_C} sub={`第 ${which + 1} 次考试`} />
        <Readout label="实测：一千个估计散开多少" value={`${pts(s.sd)} 个百分点`} color={EST_C} sub="它们的标准差" />
        <Readout label="标准误（算式）" value={`${pts(s.se)} 个百分点`} color={SE_C} sub="√(真实正确率 × 错误率 ÷ 题数)" />
        <Readout label="只用这一次算" value={`${pts(standardError(mine, n))} 个百分点`} color={THIS_C} sub={right === 0 || right === n ? "代进算式，得 0：全对或全错时不能当真" : "把这一次的正确率代进算式"} />
      </LabReadouts>
      <LabNote>{note(n, p)}</LabNote>
    </Lab>
  )
}
