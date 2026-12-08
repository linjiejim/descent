import * as React from "react"
import { Plot, trace, type Series } from "@/lab"
import { isolines, type Grid } from "@/widgets/fit/isolines"
import { fLoss } from "./debug-format"
import { BOX, CHANCE, DATA, EVAL_EVERY, type Split } from "./debugging"

/*
 * The two pictures 训练诊断 draws. LossChart: training loss (solid) and validation loss (dashed) against the step,
 * with 瞎猜 (0.693, every point given 50 / 50) as a reference line. DecisionMap: the spiral points and which class the network gives
 * every place on the plane (the shading), with the 分界线, where it is 50 / 50.
 */

export const TRAIN_C = trace.loss
export const VAL_C = trace.second
/** The class colours on the map: the two spirals. */
export const CLASS_C = [trace.data, trace.fourth] as const

export interface Curves {
  train: readonly number[]
  val: readonly number[]
}

const trainPoints = (c: Curves) => c.train.map((v, i) => [i, v] as const)
const valPoints = (c: Curves) => c.val.map((v, i) => [i * EVAL_EVERY, v] as const)

/** The loss chart's y range: 0 to 1, so 0.693 sits two thirds up; a spike or a validation loss above 1 stretches it (the 20-point run's validation ends near 3.7), to `cap` at most. */
export const LOSS_Y = { min: 0, max: 1, cap: 5 }

/** The highest loss either curve reaches. */
export function lossTop(...curves: (Curves | null | undefined)[]): number {
  let top = 0
  for (const c of curves) if (c) for (const v of [...c.train, ...c.val]) if (Number.isFinite(v) && v > top) top = v
  return top
}

export function lossYMax(...curves: (Curves | null | undefined)[]): number {
  const top = lossTop(...curves)
  return top <= LOSS_Y.max ? LOSS_Y.max : Math.min(LOSS_Y.cap, Math.ceil(top * 2) / 2)
}

const yTicks = (yMax: number) => (yMax <= 1 ? [0, 0.2, 0.4, 0.6, 0.8, 1] : yMax <= 2.5 ? Array.from({ length: Math.round(yMax * 2) + 1 }, (_, i) => i / 2) : Array.from({ length: Math.floor(yMax) + 1 }, (_, i) => i))

export function LossChart({ run, before, steps, height = 220, label }: { run: Curves | null; before?: Curves | null; steps: number; height?: number; label: string }) {
  const series: Series[] = []
  const yMax = lossYMax(run, before)
  const top = lossTop(run, before)
  if (before) {
    series.push({ points: trainPoints(before), label: "改之前：训练损失", color: trace.ref })
    series.push({ points: valPoints(before), label: "改之前：验证损失", color: trace.ref, dashed: true })
  }
  if (run) {
    series.push({ points: trainPoints(run), label: before ? "改之后：训练损失" : "训练损失", color: TRAIN_C, width: 2 })
    series.push({ points: valPoints(run), label: before ? "改之后：验证损失" : "验证损失", color: VAL_C, dashed: true, width: 2 })
  }
  return (
    <>
      <Plot
      height={height}
      hover={false}
      ariaLabel={label}
      x={{ min: 0, max: steps, label: "步数" }}
      y={{ min: LOSS_Y.min, max: yMax, ticks: yTicks(yMax), format: (v) => (v === 0 ? "0" : v.toFixed(1)) }}
      series={series}
      lines={[{ y: CHANCE, label: `瞎猜 ${fLoss(CHANCE)}` }]}
      />
      {top > LOSS_Y.cap && <p className="m-0 mt-1 text-caption text-muted-foreground">有一段曲线超出了图的上沿（最高 {fLoss(top)}），读数在下面。</p>}
    </>
  )
}

/** The plane the map shows, in SVG units. */
const MAP = { W: 240, H: 240, pad: 6 }
const sx = (x: number) => MAP.pad + ((x - BOX.x[0]) / (BOX.x[1] - BOX.x[0])) * (MAP.W - 2 * MAP.pad)
const sy = (y: number) => MAP.H - MAP.pad - ((y - BOX.y[0]) / (BOX.y[1] - BOX.y[0])) * (MAP.H - 2 * MAP.pad)

/**
 * The spiral points and, when `grid` is given (P(class 1) on an (n + 1) × (n + 1) grid over BOX, row 0 at the
 * bottom), the network's answer everywhere: each cell tinted by the class it gives, faint where it is unsure, and
 * the 50 / 50 line.
 */
export function DecisionMap({ grid, n, split = DATA.val, label }: { grid: Float64Array | readonly number[] | null; n: number; split?: Split; label: string }) {
  const cells = React.useMemo(() => {
    if (!grid) return null
    const out: { x: number; y: number; w: number; h: number; c: number; o: number }[] = []
    const cw = (MAP.W - 2 * MAP.pad) / n
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        // the cell's mean probability from its four corners
        const p = (grid[j * (n + 1) + i] + grid[j * (n + 1) + i + 1] + grid[(j + 1) * (n + 1) + i] + grid[(j + 1) * (n + 1) + i + 1]) / 4
        out.push({ x: MAP.pad + i * cw, y: MAP.H - MAP.pad - (j + 1) * cw, w: cw + 0.3, h: cw + 0.3, c: p >= 0.5 ? 1 : 0, o: 0.1 + 0.25 * Math.abs(2 * p - 1) })
      }
    return out
  }, [grid, n])
  const boundary = React.useMemo(() => {
    if (!grid) return ""
    const g: Grid = { x: BOX.x, y: BOX.y, nx: n, ny: n, v: Float64Array.from(grid) }
    return isolines(g, 0.5)
      .map((line) => line.map(([x, y], k) => `${k ? "L" : "M"}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join(""))
      .join("")
  }, [grid, n])
  return (
    <svg viewBox={`0 0 ${MAP.W} ${MAP.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <rect x={MAP.pad} y={MAP.pad} width={MAP.W - 2 * MAP.pad} height={MAP.H - 2 * MAP.pad} fill="none" stroke="var(--border)" />
      {cells?.map((c, k) => <rect key={k} x={c.x} y={c.y} width={c.w} height={c.h} fill={CLASS_C[c.c]} opacity={c.o} />)}
      {boundary && <path d={boundary} fill="none" stroke="var(--foreground)" strokeWidth={1.2} />}
      {split.points.map(([x, y], k) => (
        <circle key={k} cx={sx(x)} cy={sy(y)} r={2.2} fill={CLASS_C[split.labels[k]]} stroke="var(--background)" strokeWidth={0.6} />
      ))}
    </svg>
  )
}
