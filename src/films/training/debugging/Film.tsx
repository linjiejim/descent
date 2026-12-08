import * as React from "react"
import { trace } from "@/lab/colors"
import { isolines, type Grid } from "@/widgets/fit/isolines"
import { CLASS_C, TRAIN_C, VAL_C } from "@/widgets/training/DebugCharts"
import { BOX, CASES, CHANCE, DATA, DATA_RECIPE, EVAL_EVERY, FILM_SETUPS, LR_STEPS, RESCUE_START, STEP_RANGE, TRAIN_SIZES, WIDTHS } from "@/widgets/training/debugging"
import { S, runs } from "@/widgets/training/DebugNum"
import { fLoss } from "@/widgets/training/debug-format"
import snapshot from "@/widgets/training/debugging-runs.json"
import { GRID_N, type SnapshotKey } from "@/widgets/training/snapshot"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, span, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 训练诊断, five chapters. One picture carries the film: the lesson's loss
 * chart (training loss solid, validation loss dashed, 瞎猜 0.693 as a line across), filled with the real runs of the
 * lesson's network on its two spirals. Every curve, every number on screen is read from debugging-runs.json, which
 * debugging.test.tsx retrains and checks; the film's own test (film.test.ts) checks the ones the narration says.
 *
 * 1 两条损失曲线        hook: two plain boxes (program ran, model worse), no error → the spiral comes up big, the
 *   400 training points → it slides to the right column as the chart's axes arrive at the left (carried by the
 *   spiral) → the training curve draws → 200 validation points ring in the spiral, the dashed curve ticks in every
 *   10 steps → both curves settle and the trained network's 50 / 50 line is drawn through the spiral.
 * 2 瞎猜的水平          carried by the chart: the curves dim; a bar of 200 + 200 points; the 0.693 line is drawn
 *   across the chart; the start of the curve is lit at 0.698 → the area under the line is tinted (比瞎猜强) → the
 *   healthy curves dissolve into a run whose labels were shuffled: training goes down, validation climbs over the line.
 * 3 学习率              carried by the chart, which stays: 0.0003 draws a slanting line (still falling at 600) → 0.1:
 *   up at step 1, settles at 0.202 beside the dim healthy line → the chart fades and two 4 × 4 grids of the 16
 *   neurons per layer take its place, the dead ones greying in one by one (9, 11), under them the comparison run
 *   (3, 1) → one grey cell says why (output 0 → gradient 0) and ties back to the 0.1.
 * 4 欠拟合和过拟合      the chart returns: the 2-wide net's two lines flat and close → the axis stretches from 600 to
 *   1000 steps as the long run's two lines draw: training to near zero, validation turns up at step 170 → the
 *   measured low is marked (0.070), then the end (0.158) → how to pick a checkpoint with early stopping.
 * 5 接下来动手做什么    five small charts (the lesson's cases), the four knobs and the goal, the card; then three
 *   things to watch, on a plain screen.
 *
 * Times come only from beats (b.*), so the picture follows the voice if the lines move.
 */

const CHAPTERS = chaptersOf(script, timing)

const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BAD = trace.error
const GOOD = trace.good

type Pts = readonly (readonly [number, number])[]
const trainPts = (k: SnapshotKey): Pts => runs[k].train.map((v, i) => [i, v] as const)
const valPts = (k: SnapshotKey): Pts => runs[k].val.map((v, i) => [i * EVAL_EVERY, v] as const)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  steps: FILM_SETUPS.healthy.steps,
  longSteps: FILM_SETUPS.long.steps,
  valPoints: DATA_RECIPE.val,
  perClass: DATA.train.labels.filter((l) => l === 0).length,
  healthy: S("healthy"),
  slow: S("slow"),
  big: S("big"),
  small: S("small"),
  long: S("long"),
  bug: S("bug"),
  /** the training loss of the 0.1 run at step 1 */
  bigStep1: runs.big.train[1],
}

// ── the chart ────────────────────────────────────────────────────────────────
interface Frame {
  x0: number
  x1: number
  yb: number
  yt: number
}
const MAIN: Frame = { x0: 8, x1: 58, yb: 46, yt: 10 }
/** The right column the chart leaves free: its left edge. */
const XR = 62
const yAt = (f: Frame, L: number) => f.yb - (f.yb - f.yt) * Math.min(Math.max(L, 0), 1.06)
const xAt = (f: Frame, step: number, max: number) => f.x0 + ((f.x1 - f.x0) * step) / max
const n2 = (v: number) => v.toFixed(2)

/** The polyline through the first `frac` of the points (the last segment cut short), in stage units. */
function pathOf(f: Frame, pts: Pts, max: number, frac: number): string {
  const m = clamp01(frac) * (pts.length - 1)
  const i1 = Math.floor(m)
  let d = ""
  for (let i = 0; i <= i1; i++) d += `${i ? "L" : "M"}${n2(xAt(f, pts[i][0], max))} ${n2(yAt(f, pts[i][1]))}`
  if (i1 < pts.length - 1 && m > i1) {
    const [xa, ya] = pts[i1]
    const [xb, yb] = pts[i1 + 1]
    const p = m - i1
    d += `L${n2(xAt(f, lerp(xa, xb, p), max))} ${n2(yAt(f, lerp(ya, yb, p)))}`
  }
  return d
}

function Curve({ f = MAIN, pts, max, frac = 1, color, dashed, o = 1, w = 0.6, dots, clip = "dbg-clip" }: { f?: Frame; pts: Pts; max: number; frac?: number; color: string; dashed?: boolean; o?: number; w?: number; dots?: boolean; clip?: string }) {
  if (o <= 0.01 || frac <= 0) return null
  const upTo = Math.floor(clamp01(frac) * (pts.length - 1))
  return (
    <g clipPath={`url(#${clip})`} opacity={o}>
      <path d={pathOf(f, pts, max, frac)} fill="none" stroke={color} strokeWidth={w} strokeDasharray={dashed ? "1.4 1" : undefined} strokeLinejoin="round" strokeLinecap="round" />
      {dots && pts.slice(0, upTo + 1).map(([s, v], i) => <circle key={i} cx={xAt(f, s, max)} cy={yAt(f, v)} r={0.38} fill={color} />)}
    </g>
  )
}

/**
 * Axes of the main chart: 0, 0.5, 1 up the side. Along the bottom, the 600-step labels (0, 300, 600) cross-fade into
 * the 1000-step ones (0, 500, 1000) as the axis stretches (`p` 0 → 1), so no label ever reads an in-between step.
 */
const TICKS_600 = [300, 600]
const TICKS_1000 = [500, 1000]
function Axes({ max, o, p }: { max: number; o: number; p: number }) {
  const f = MAIN
  return (
    <>
      <Svg>
        <defs>
          <clipPath id="dbg-clip">
            <rect x={f.x0} y={f.yt - 1.3} width={f.x1 - f.x0 + 0.4} height={f.yb - f.yt + 1.3} />
          </clipPath>
        </defs>
        <g opacity={o}>
          <path d={`M${f.x0} ${f.yt - 1.3}V${f.yb}H${f.x1}`} fill="none" stroke="var(--input)" strokeWidth={0.3} />
          {[0.5, 1].map((v) => (
            <path key={v} d={`M${f.x0} ${n2(yAt(f, v))}H${f.x1}`} stroke="var(--border)" strokeWidth={0.2} />
          ))}
        </g>
      </Svg>
      {[0, 0.5, 1].map((v) => (
        <T key={v} x={f.x0 - 1} y={yAt(f, v)} size={2.4} anchor="end" color={FAINT} o={o} className="tabular">
          {v === 0 ? "0" : v.toFixed(1)}
        </T>
      ))}
      <T x={f.x0} y={f.yb + 2.8} size={2.4} anchor="start" color={FAINT} o={o} className="tabular">
        0
      </T>
      {[TICKS_600, TICKS_1000].map((ticks, k) =>
        ticks.map((step) => {
          const w = k === 0 ? 1 - p : p
          if (w <= 0.01) return null
          return (
            <T key={step} x={xAt(f, step, max)} y={f.yb + 2.8} size={2.4} color={FAINT} o={o * w} className="tabular">
              {String(step)}
            </T>
          )
        }),
      )}
      <T x={f.x1} y={f.yb + 5.6} size={2.4} anchor="end" color={MUTED} o={o}>
        步数
      </T>
      <T x={f.x0} y={f.yt - 3.4} size={2.4} anchor="start" color={MUTED} o={o}>
        损失
      </T>
    </>
  )
}

/** The 瞎猜 line: across the chart at ln 2, its label at the right end. */
function ChanceLine({ draw, o, label = true }: { draw: number; o: number; label?: boolean }) {
  const f = MAIN
  const y = yAt(f, CHANCE)
  return (
    <>
      <Svg>
        <path d={`M${f.x0} ${n2(y)}H${n2(lerp(f.x0, f.x1, draw))}`} stroke={FG} strokeWidth={0.3} strokeDasharray="1.2 0.9" opacity={o} />
      </Svg>
      {label && (
        <T x={f.x1} y={y - 1.9} size={2.4} anchor="end" color={MUTED} o={o * enter(draw, 0.85, 0.15)}>
          瞎猜 {fLoss(CHANCE)}
        </T>
      )}
    </>
  )
}

const during = (t: number, a: number, b: number, fi = 0.4, fo = 0.4) => span(t, a, b, fi, fo)

/**
 * How far the shuffled-labels run is drawn: both lines share this one step count (the validation line has a tenth of
 * the points, so the same fraction is the same step), and it gets to step 600 just as the narration says 没低于.
 */
const bugDrawEnd = (b: Record<string, number>) => b.never + 0.4
const BUG_FRAC = (t: number, b: Record<string, number>) => clamp01((t - b.trainDown) / (bugDrawEnd(b) - b.trainDown))
/** The long run likewise: one fraction for both lines. */
const longDrawStart = (b: Record<string, number>) => b.over + 0.6
const LONG_DRAW_SECONDS = 4.2
const LONG_FRAC = (t: number, b: Record<string, number>) => clamp01((t - longDrawStart(b)) / LONG_DRAW_SECONDS)
/** The slow run (0.0003) reaches step 600 at 还在降, and its label says 600 only then. */
const SLOW_FRAC = (t: number, b: Record<string, number>) => clamp01((t - b.lrWord - 0.3) / (b.still - b.lrWord - 0.3))
/** The 0.1 run starts drawing just before 往上一蹿, so the spike is on the chart before its number. */
const BIG_FRAC = (t: number, b: Record<string, number>) => clamp01((t - b.jump + 0.2) / (b.stuck - b.jump + 1.8))

// ── the spiral ───────────────────────────────────────────────────────────────
interface Place {
  cx: number
  cy: number
  k: number
}
const SPIRAL_BIG: Place = { cx: 50, cy: 28, k: 15.2 }
const SPIRAL_SIDE: Place = { cx: 80, cy: 27, k: 11.4 }
const placeAt = (p: number): Place => ({ cx: lerp(SPIRAL_BIG.cx, SPIRAL_SIDE.cx, p), cy: lerp(SPIRAL_BIG.cy, SPIRAL_SIDE.cy, p), k: lerp(SPIRAL_BIG.k, SPIRAL_SIDE.k, p) })
const px = (pl: Place, x: number) => pl.cx + x * pl.k
const py = (pl: Place, y: number) => pl.cy - y * pl.k

/** The network's 50 / 50 line through the spiral: the healthy run's map, isolines of the stored grid. */
const BOUNDARY: [number, number][][] = (() => {
  const g: Grid = { x: BOX.x, y: BOX.y, nx: GRID_N, ny: GRID_N, v: Float64Array.from(snapshot.grid) }
  return isolines(g, 0.5)
})()

function Spiral({ pl, o, valO, boundary }: { pl: Place; o: number; valO: number; boundary: number }) {
  if (o <= 0.01) return null
  const r = lerp(0.3, 0.48, (pl.k - SPIRAL_SIDE.k) / (SPIRAL_BIG.k - SPIRAL_SIDE.k))
  return (
    <Svg>
      <g opacity={o}>
        <rect x={px(pl, BOX.x[0])} y={py(pl, BOX.y[1])} width={(BOX.x[1] - BOX.x[0]) * pl.k} height={(BOX.y[1] - BOX.y[0]) * pl.k} fill="none" stroke="var(--border)" strokeWidth={0.2} />
        {DATA.train.points.map(([x, y], i) => (
          <circle key={i} cx={px(pl, x)} cy={py(pl, y)} r={r} fill={CLASS_C[DATA.train.labels[i]]} />
        ))}
        {valO > 0.01 &&
          DATA.val.points.map(([x, y], i) => (
            <circle key={i} cx={px(pl, x)} cy={py(pl, y)} r={r * 1.5} fill="none" stroke={FG} strokeWidth={0.13} opacity={valO * 0.75} />
          ))}
        {boundary > 0.01 &&
          BOUNDARY.map((line, i) => (
            <path key={i} d={line.map(([x, y], j) => `${j ? "L" : "M"}${n2(px(pl, x))} ${n2(py(pl, y))}`).join("")} fill="none" stroke={FG} strokeWidth={0.4} opacity={boundary} />
          ))}
      </g>
    </Svg>
  )
}

// ── neurons ──────────────────────────────────────────────────────────────────
/** A layer of 16 neurons as a 4 × 4 grid; the dead ones grey in, one after another from `at`, `gap` seconds apart. */
function Layer({ x, y, cell, dead, t, at, gap, o = 1 }: { x: number; y: number; cell: number; dead: readonly number[]; t: number; at: number; gap: number; o?: number }) {
  return (
    <Svg>
      <g opacity={o}>
        {Array.from({ length: 16 }, (_, j) => {
          const k = dead.indexOf(j)
          const off = k >= 0 ? enter(t, at + k * gap, 0.25) : 0
          return (
            <rect key={j} x={x + (j % 4) * cell} y={y + Math.floor(j / 4) * cell} width={cell * 0.82} height={cell * 0.82} rx={cell * 0.14} fill={off > 0 ? FAINT : "none"} fillOpacity={0.75 * off} stroke={off > 0.5 ? FAINT : TRAIN_C} strokeWidth={0.3} />
          )
        })}
      </g>
    </Svg>
  )
}

// ── Stage ────────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <ChartScenes t={t} b={b} still={still} />
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} />
      <ChapterThree t={t} b={b} />
      <ChapterFour t={t} b={b} />
      <ChapterFive t={t} b={b} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

/** The chart and its curves, which carry chapters 1–4: which run is drawn, how far, how bright. */
function ChartScenes({ t, b, still }: { t: number; b: Record<string, number>; still: boolean }) {
  // the chart is up from chapter 1's 曲线 to the end of chapter 4's early; it leaves just before the neurons come in
  // (they start at look − 1.0, so the grids are readable by the time the narration says 网络里面)
  const chartOn = span(t, b.curve + 0.4, b.cases - 0.2, 0.7, 0.5) * (1 - during(t, b.look - 1.4, b.facing - 0.2, 0.5, 0.5))
  // the axis stretches from 600 to 1000 steps as the long run starts (reduced motion: it is just there)
  const stretch = still ? (t >= b.over ? 1 : 0) : easeInOut(clamp01((t - b.over) / 1.2))
  const max = lerp(FILM_NUMBERS.steps, FILM_NUMBERS.longSteps, stretch)
  const healthyO = span(t, b.curve + 0.4, b.bug - 0.2, 0.01, 0.6)
  const healthyDim = 1 - 0.7 * enter(t, b.start, 0.6)
  const healthyRef = enter(t, b.stuck, 0.5) * (1 - enter(t, b.inside - 0.3, 0.3)) * 0.35
  const ln2 = enter(t, b.guess, 1.4)
  const lineOn = chartOn * enter(t, b.guess, 0.01)
  return (
    <>
      <Axes max={max} o={chartOn} p={stretch} />
      {lineOn > 0.01 && <ChanceLine draw={ln2} o={chartOn} />}
      <Svg>
        {/* ch1 + ch2: the healthy run */}
        <Curve pts={trainPts("healthy")} max={max} frac={clamp01((t - b.each) / (b.curveWord - b.each + 1.2))} color={TRAIN_C} o={healthyO * healthyDim * chartOn} />
        <Curve pts={valPts("healthy")} max={max} frac={clamp01((t - b.every10) / (b.both - b.every10 + 0.6))} color={VAL_C} dashed dots={t < b.start} o={healthyO * healthyDim * chartOn} w={0.55} />
        {/* ch2 end: the run whose labels were shuffled */}
        <Curve pts={trainPts("bug")} max={max} frac={BUG_FRAC(t, b)} color={TRAIN_C} o={span(t, b.trainDown, b.shape - 0.3, 0.4, 0.6) * chartOn} />
        <Curve pts={valPts("bug")} max={max} frac={BUG_FRAC(t, b)} color={VAL_C} dashed o={span(t, b.trainDown, b.shape - 0.3, 0.4, 0.6) * chartOn} />
        {/* ch3: too small, too big */}
        <Curve pts={trainPts("slow")} max={max} frac={SLOW_FRAC(t, b)} color={TRAIN_C} o={span(t, b.lrWord, b.big - 0.2, 0.3, 0.5) * chartOn} />
        <Curve pts={valPts("slow")} max={max} frac={SLOW_FRAC(t, b)} color={VAL_C} dashed o={span(t, b.lrWord, b.big - 0.2, 0.3, 0.5) * chartOn} w={0.55} />
        <Curve pts={trainPts("healthy")} max={max} color={FAINT} o={healthyRef * chartOn} w={0.45} />
        <Curve pts={trainPts("big")} max={max} frac={BIG_FRAC(t, b)} color={TRAIN_C} o={span(t, b.tooBig, b.inside - 0.1, 0.3, 0.3) * chartOn} />
        <Curve pts={valPts("big")} max={max} frac={BIG_FRAC(t, b)} color={VAL_C} dashed o={span(t, b.tooBig, b.inside - 0.1, 0.3, 0.3) * chartOn} w={0.55} />
        {/* ch4: too small a network, then too long a training */}
        <Curve pts={trainPts("small")} max={max} frac={clamp01((t - b.earlyFlat + 0.5) / 4)} color={TRAIN_C} o={span(t, b.facing, b.over, 0.3, 0.5) * chartOn} />
        <Curve pts={valPts("small")} max={max} frac={clamp01((t - b.earlyFlat + 0.5) / 4)} color={VAL_C} dashed o={span(t, b.facing, b.over, 0.3, 0.5) * chartOn} w={0.55} />
        <Curve pts={trainPts("long")} max={max} frac={LONG_FRAC(t, b)} color={TRAIN_C} o={span(t, b.over, b.cases - 0.2, 0.01, 0.6) * chartOn} />
        <Curve pts={valPts("long")} max={max} frac={LONG_FRAC(t, b)} color={VAL_C} dashed o={span(t, b.over, b.cases - 0.2, 0.01, 0.6) * chartOn} w={0.55} />
      </Svg>
      <ChartMarks t={t} b={b} on={chartOn} max={max} />
    </>
  )
}

/** Labels, markers and the shaded area on the chart. */
function ChartMarks({ t, b, on, max }: { t: number; b: Record<string, number>; on: number; max: number }) {
  const f = MAIN
  const h = FILM_NUMBERS.healthy
  const lg = FILM_NUMBERS.long
  const step170 = lg.valMinStep
  const startX = xAt(f, 0, max)
  // 比瞎猜强: the area under the line
  const below = during(t, b.below - 0.2, b.bug - 0.4, 0.5, 0.5) * on
  const yl = yAt(f, CHANCE)
  const stop = enter(t, b.stopWord, 0.5) * (1 - enter(t, b.cases - 0.4, 0.4))
  return (
    <>
      <Svg>
        <rect x={f.x0} y={n2(yl)} width={f.x1 - f.x0} height={n2(f.yb - yl)} fill={GOOD} opacity={0.1 * below} />
        {/* the curve's first point, lit at 0.698 */}
        <circle cx={startX} cy={yAt(f, h.trainStart)} r={0.9 + 0.7 * pulse(t, b.here, 1.2)} fill={TRAIN_C} opacity={during(t, b.untrained, b.ruler + 0.5, 0.3, 0.5) * on} />
        {/* the lowest validation loss of the long run, and the stop mark at step 170 */}
        <path d={`M${n2(xAt(f, step170, max))} ${n2(yAt(f, 0.33))}V${f.yb}`} stroke={VAL_C} strokeWidth={0.25} strokeDasharray="0.8 0.8" opacity={enter(t, b.at170, 0.4) * (1 - enter(t, b.cases - 0.4, 0.4)) * on} />
        <circle cx={xAt(f, step170, max)} cy={yAt(f, lg.valMin)} r={0.9 + 0.6 * pulse(t, b.low, 1)} fill={VAL_C} opacity={enter(t, b.at170, 0.4) * (1 - enter(t, b.cases - 0.4, 0.4)) * on} />
        <circle cx={xAt(f, max, max)} cy={yAt(f, lg.valEnd)} r={0.9 + 0.6 * pulse(t, b.rise, 1)} fill={VAL_C} opacity={enter(t, b.rise, 0.4) * (1 - enter(t, b.cases - 0.4, 0.4)) * on} />
      </Svg>
      {/* chapter 1: which line is which */}
      <T x={xAt(f, 300, 600)} y={yAt(f, 0.46)} size={2.6} anchor="start" weight={600} color={TRAIN_C} o={during(t, b.trainLoss, b.start - 0.4, 0.4, 0.5) * on}>
        训练损失
      </T>
      <T x={xAt(f, 300, 600)} y={yAt(f, 0.34)} size={2.6} anchor="start" weight={600} color={VAL_C} o={during(t, b.valWord, b.start - 0.4, 0.4, 0.5) * on}>
        验证损失（虚线）
      </T>
      <T x={xAt(f, 600, 600)} y={yAt(f, 0.19)} size={2.4} anchor="end" color={MUTED} o={during(t, b.flat, b.start - 0.4, 0.4, 0.5) * on} className="tabular">
        <span style={{ color: TRAIN_C }}>训练 {fLoss(h.trainEnd)}</span>，<span style={{ color: VAL_C }}>验证 {fLoss(h.valEnd)}</span>
      </T>
      {/* chapter 2 */}
      <T x={f.x0 + 1.4} y={yAt(f, h.trainStart) - 2.6} size={2.4} anchor="start" color={MUTED} o={during(t, b.here, b.ruler, 0.3, 0.4) * on}>
        起点 {fLoss(h.trainStart)}
      </T>
      <T x={f.x1 - 1} y={yAt(f, 0.3)} size={2.6} anchor="end" weight={600} color={GOOD} o={below}>
        比瞎猜强
      </T>
      {/* chapter 3 */}
      <T x={f.x1 - 1} y={yAt(f, 0.5)} size={2.6} anchor="end" color={MUTED} o={during(t, b.stuck, b.inside - 0.3, 0.4, 0.4) * on} className="tabular">
        学习率 0.005：{fLoss(h.trainEnd)}
      </T>
      {/* chapter 4 */}
      <T x={f.x1 - 1} y={yAt(f, 0.4) - 2.8} size={2.6} anchor="end" color={MUTED} o={during(t, b.close, b.over - 0.3, 0.4, 0.4) * on} className="tabular">
        {fLoss(FILM_NUMBERS.small.trainEnd)} 和 {fLoss(FILM_NUMBERS.small.valEnd)}
      </T>
      <T x={xAt(f, step170, max) + 1.6} y={yAt(f, 0.43)} size={2.6} anchor="start" weight={600} color={VAL_C} o={enter(t, b.at170, 0.4) * (1 - enter(t, b.cases - 0.4, 0.4)) * on} className="tabular">
        第 {step170} 步，{fLoss(lg.valMin)}
      </T>
      <T x={xAt(f, max, max)} y={yAt(f, lg.valEnd) - 3.4} size={2.6} anchor="end" weight={600} color={VAL_C} o={enter(t, b.rise, 0.4) * (1 - enter(t, b.cases - 0.4, 0.4)) * on} className="tabular">
        {fLoss(lg.valEnd)}
      </T>
      <T x={xAt(f, step170, max) + 1.6} y={yAt(f, 0.34)} size={2.6} anchor="start" weight={600} color={FG} o={stop * on}>
        回看：量到的最低点
      </T>
    </>
  )
}

// ── 1 两条损失曲线 ────────────────────────────────────────────────────────────
function ChapterOne({ t, b, still }: { t: number; b: Record<string, number>; still: boolean }) {
  const boxes = during(t, b.hook + 0.4, b.task + 0.3, 0.5, 0.6)
  const q = enter(t, b.where, 0.4)
  // the spiral slides to the right column (reduced motion: it is just there)
  const slide = still ? (t >= b.curve ? 1 : 0) : easeInOut(clamp01((t - b.curve) / 1.1))
  const pl = placeAt(slide)
  const spiralO = enter(t, b.spiral, 0.5) * (1 - enter(t, b.start + 1, 0.6))
  const valO = enter(t, b.held, 0.5) * (1 - enter(t, b.start + 1, 0.6))
  const bnd = enter(t, b.good + 1.2, 0.8) * (1 - enter(t, b.start + 1, 0.6))
  const net = during(t, b.task + 0.4, b.curve + 0.2, 0.4, 0.5)
  // the spiral's caption gives way to the one line about what a loss reads
  const capSpiral = during(t, b.spiral, b.prob - 0.2, 0.4, 0.4)
  const capLoss = during(t, b.prob, b.curve, 0.4, 0.5)
  return (
    <>
      {/* the program ran; the model did worse */}
      <T x={50} y={15} size={4.4} weight={600} o={enter(t, b.done, 0.5) * boxes}>
        网络训完了
      </T>
      <T x={50} y={23} size={4.4} weight={600} color={BAD} o={enter(t, b.done + 1.1, 0.5) * boxes}>
        效果不好
      </T>
      <T x={50} y={31} size={4.4} weight={600} o={enter(t, b.noError, 0.5) * boxes}>
        程序一句错也没报
      </T>
      <T x={50} y={37} size={2.8} color={MUTED} o={enter(t, b.many, 0.5) * boxes}>
        很多训练问题都是这样：程序照样跑完，只是训得差一些
      </T>
      <T x={50} y={44} size={4} weight={600} color={MUTED} o={q * boxes}>
        毛病出在哪？
      </T>
      {/* the task: a small network and two spirals */}
      <Spiral pl={pl} o={spiralO} valO={valO} boundary={bnd} />
      <T x={50} y={52} size={2.6} color={MUTED} o={capSpiral}>
        两条螺旋，每个点是一个训练点，颜色是它在哪条螺旋上
      </T>
      <T x={50} y={52} size={2.8} weight={600} o={capLoss}>
        模型给正确类的概率越小，这个点的损失越大
      </T>
      <T x={14} y={26} size={3.2} weight={600} o={net} anchor="middle">
        小网络
      </T>
      <T x={14} y={32} size={2.4} color={MUTED} o={net} anchor="middle">
        2 → 16 → 16 → 2
      </T>
      <T x={14} y={36} size={2.4} color={MUTED} o={net * enter(t, b.coords, 0.4)} anchor="middle">
        2 个坐标进，
      </T>
      <T x={14} y={39.6} size={2.4} color={MUTED} o={net * enter(t, b.coords, 0.4)} anchor="middle">
        两类的分数出
      </T>
      <T x={80} y={44.6} size={2.4} color={MUTED} o={valO * (1 - enter(t, b.good, 0.4))} anchor="middle">
        圆圈是 {FILM_NUMBERS.valPoints} 个验证点
      </T>
      <T x={80} y={48.2} size={2.4} color={MUTED} o={valO * (1 - enter(t, b.good, 0.4))} anchor="middle">
        不参与更新网络
      </T>
      <T x={80} y={44.6} size={2.6} weight={600} o={enter(t, b.good + 0.8, 0.5) * (1 - enter(t, b.start - 0.3, 0.4))} anchor="middle">
        学习率 0.005，训得好
      </T>
      <T x={80} y={48.2} size={2.4} color={MUTED} o={enter(t, b.good + 1.2, 0.5) * (1 - enter(t, b.start - 0.3, 0.4))} anchor="middle">
        分界线：网络给两类各 50%
      </T>
      <T x={80} y={9.4} size={2.4} color={MUTED} o={enter(t, b.every10, 0.5) * (1 - enter(t, b.start, 0.4))} anchor="middle">
        验证损失：每 {EVAL_EVERY} 步算一次
      </T>
    </>
  )
}

// ── 2 瞎猜的水平 ──────────────────────────────────────────────────────────────
function ChapterTwo({ t, b }: { t: number; b: Record<string, number> }) {
  const h = FILM_NUMBERS.healthy
  const per = FILM_NUMBERS.perClass
  const bar = during(t, b.origin, b.guess + 1, 0.4, 0.5)
  const guess = during(t, b.guess, b.init - 0.2, 0.4, 0.5)
  const init = during(t, b.init, b.ruler - 0.2, 0.4, 0.5)
  const ruler = during(t, b.ruler, b.bug - 0.3, 0.4, 0.5)
  const bug = during(t, b.bug, b.shape - 0.3, 0.4, 0.5)
  const bugS = FILM_NUMBERS.bug
  const xr = XR
  return (
    <>
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={bar}>
        训练点两类各占一半
      </T>
      <Svg>
        <g opacity={bar}>
          <rect x={xr} y={17} width={14.5 * enter(t, b.half, 0.5)} height={4.4} fill={CLASS_C[0]} opacity={0.85} />
          <rect x={xr + 15} y={17} width={14.5 * enter(t, b.half, 0.5)} height={4.4} fill={CLASS_C[1]} opacity={0.85} />
        </g>
      </Svg>
      <T x={xr + 7.2} y={25} size={2.6} o={bar * enter(t, b.half + 0.4, 0.4)} className="tabular">
        {per} 个
      </T>
      <T x={xr + 22.2} y={25} size={2.6} o={bar * enter(t, b.half + 0.4, 0.4)} className="tabular">
        {per} 个
      </T>
      <T x={xr} y={33} size={2.8} anchor="start" o={guess * enter(t, b.guess, 0.4)}>
        每个点都给两类各一半：
      </T>
      <T x={xr} y={40} size={4.4} weight={600} anchor="start" o={guess * enter(t, b.chance, 0.4)} className="tabular">
        损失 = {fLoss(CHANCE)}
      </T>
      <T x={xr} y={46.5} size={2.8} anchor="start" color={MUTED} o={guess * enter(t, b.ln2, 0.4)}>
        也就是 2 的自然对数
      </T>
      <T x={xr} y={12} size={2.8} weight={600} anchor="start" o={init}>
        没训练的网络
      </T>
      <T x={xr} y={17} size={2.6} anchor="start" color={MUTED} o={init * enter(t, b.untrained + 0.5, 0.4)}>
        输出接近各一半时，
      </T>
      {/* the rule of thumb leaves before the real start arrives, so the two never share a line */}
      <T x={xr} y={22} size={2.8} anchor="start" o={init * enter(t, b.untrained + 1.2, 0.4) * (1 - enter(t, b.here - 0.6, 0.3))} className="tabular">
        损失差不多是 {fLoss(CHANCE)}
      </T>
      <T x={xr} y={22} size={4.4} weight={600} anchor="start" color={TRAIN_C} o={init * enter(t, b.here, 0.4)} className="tabular">
        起点 {fLoss(h.trainStart)}
      </T>
      <T x={xr} y={29} size={2.8} anchor="start" color={GOOD} weight={600} o={init * enter(t, b.match, 0.4)}>
        对得上
      </T>
      <T x={xr} y={37} size={2.8} anchor="start" o={init * enter(t, b.far, 0.4)}>
        差得远：先别往下训，
      </T>
      <T x={xr} y={42} size={2.8} anchor="start" o={init * enter(t, b.check, 0.4)}>
        查初始化、标签、损失
      </T>
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={ruler}>
        这条线是一把尺子
      </T>
      <T x={xr} y={21} size={2.8} anchor="start" o={ruler * enter(t, b.below, 0.4)}>
        降到它下面，才比瞎猜强
      </T>
      <T x={xr} y={12} size={2.8} weight={600} anchor="start" o={bug}>
        我们打乱标签的一次
      </T>
      <T x={xr} y={20} size={2.8} anchor="start" weight={600} color={TRAIN_C} o={bug * enter(t, b.trainDown, 0.4)} className="tabular">
        训练损失在降
        <span style={{ opacity: enter(t, bugDrawEnd(b), 0.4) }}>：{fLoss(bugS.trainEnd)}</span>
      </T>
      <T x={xr} y={27} size={2.8} anchor="start" weight={600} color={VAL_C} o={bug * enter(t, bugDrawEnd(b), 0.4)} className="tabular">
        验证损失最低 {fLoss(bugS.valMin)}
      </T>
      <T x={xr} y={32} size={2.8} anchor="start" color={VAL_C} o={bug * enter(t, bugDrawEnd(b), 0.4)}>
        始终没低于瞎猜
      </T>
      <T x={xr} y={41} size={2.8} anchor="start" o={bug * enter(t, b.data, 0.4)}>
        先查数据：标签和点
      </T>
      <T x={xr} y={46} size={2.8} anchor="start" o={bug * enter(t, b.labels, 0.4)}>
        有没有对错
      </T>
    </>
  )
}

// ── 3 学习率 ──────────────────────────────────────────────────────────────────
function ChapterThree({ t, b }: { t: number; b: Record<string, number> }) {
  const slow = during(t, b.shape, b.big - 0.2, 0.5, 0.5)
  const big = during(t, b.big, b.inside - 0.2, 0.4, 0.4)
  const sl = FILM_NUMBERS.slow
  const bg = FILM_NUMBERS.big
  const hl = FILM_NUMBERS.healthy
  const xr = XR
  // the neurons
  // the grids come in before the narration says 网络里面 (look − 0.5), while the chart goes
  const lk = b.look - 1.0
  const neurons = during(t, lk, b.pair - 0.3, 0.5, 0.6)
  const cell = 4.2
  const gx1 = 18
  const gx2 = 52
  const g1y = 16
  const g2y = 39
  const cell2 = 2.7
  const bigDead = runs.big.deadIdx
  const okDead = runs.healthy.deadIdx
  return (
    <>
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={slow * enter(t, b.shape, 0.4)}>
        学习率：更新量的系数
      </T>
      <T x={xr} y={20} size={4.4} weight={600} anchor="start" o={slow * enter(t, b.tooSmall, 0.4)} className="tabular">
        0.0003
      </T>
      <T x={xr} y={26.5} size={2.8} anchor="start" color={MUTED} o={slow * enter(t, b.tooSmall, 0.4)}>
        小到这个程度
      </T>
      <T x={xr} y={34} size={2.8} anchor="start" o={slow * enter(t, b.slope, 0.4)}>
        像一条斜线
      </T>
      <T x={xr} y={41} size={2.8} weight={600} anchor="start" color={TRAIN_C} o={slow * enter(t, b.still, 0.4)} className="tabular">
        {FILM_NUMBERS.steps} 步，还在降：{fLoss(sl.trainEnd)}
      </T>
      <T x={xr} y={20} size={4.4} weight={600} anchor="start" o={big * enter(t, b.tooBig, 0.4)} className="tabular">
        0.1
      </T>
      <T x={xr} y={26.5} size={2.8} anchor="start" color={MUTED} o={big * enter(t, b.tooBig, 0.4)}>
        大到这个程度
      </T>
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={big}>
        学习率：更新量的系数
      </T>
      <T x={xr} y={34} size={2.8} anchor="start" weight={600} color={BAD} o={big * enter(t, b.jump + 0.3, 0.4)} className="tabular">
        第 1 步蹿到 {fLoss(FILM_NUMBERS.bigStep1)}
      </T>
      <T x={xr} y={41} size={2.8} anchor="start" weight={600} color={TRAIN_C} o={big * enter(t, b.high, 0.4)} className="tabular">
        最后停在 {fLoss(bg.trainEnd)}
      </T>
      <T x={xr} y={46.5} size={2.6} anchor="start" color={MUTED} o={big * enter(t, b.high, 0.4)} className="tabular">
        0.005 那次是 {fLoss(hl.trainEnd)}
      </T>
      {/* inside the stuck network, as it was when training ended */}
      <T x={4} y={9} size={2.8} weight={600} anchor="start" color={BAD} o={neurons * enter(t, lk, 0.4)}>
        学习率 0.1，训完时
      </T>
      <Layer x={gx1} y={g1y} cell={cell} dead={bigDead[0]} t={t} at={b.layer1} gap={0.16} o={neurons * enter(t, lk, 0.5)} />
      <Layer x={gx2} y={g1y} cell={cell} dead={bigDead[1]} t={t} at={b.layer2} gap={0.12} o={neurons * enter(t, lk, 0.5)} />
      <T x={gx1 + 8.4} y={g1y - 2.4} size={2.4} color={MUTED} o={neurons * enter(t, lk, 0.5)}>
        第一层，16 个神经元
      </T>
      <T x={gx2 + 8.4} y={g1y - 2.4} size={2.4} color={MUTED} o={neurons * enter(t, lk, 0.5)}>
        第二层，16 个神经元
      </T>
      <T x={gx1 + 8.4} y={g1y + 17.8} size={3.2} weight={600} color={BAD} o={neurons * enter(t, b.layer1 + 1.8, 0.4)} className="tabular">
        {bg.dead[0]} 个只输出零
      </T>
      <T x={gx2 + 8.4} y={g1y + 17.8} size={3.2} weight={600} color={BAD} o={neurons * enter(t, b.layer2 + 1.6, 0.4)} className="tabular">
        {bg.dead[1]} 个只输出零
      </T>
      <T x={4} y={g2y + 2.4} size={2.4} anchor="start" color={MUTED} o={neurons * enter(t, b.normal, 0.4)}>
        对照
      </T>
      <T x={4} y={g2y + 5.6} size={2.4} anchor="start" weight={600} o={neurons * enter(t, b.normal, 0.4)}>
        学习率
      </T>
      <T x={4} y={g2y + 8.8} size={2.4} anchor="start" weight={600} o={neurons * enter(t, b.normal, 0.4)} className="tabular">
        0.005
      </T>
      <Layer x={gx1 + 4} y={g2y} cell={cell2} dead={okDead[0]} t={t} at={b.normal + 0.2} gap={0.15} o={neurons * enter(t, b.normal, 0.4)} />
      <Layer x={gx2 + 4} y={g2y} cell={cell2} dead={okDead[1]} t={t} at={b.normal + 0.8} gap={0.15} o={neurons * enter(t, b.normal, 0.4)} />
      <T x={gx1 + 16} y={g2y + 4.8} size={3.2} weight={600} anchor="start" color={MUTED} o={neurons * enter(t, b.normal + 0.8, 0.4)} className="tabular">
        {hl.dead[0]} 个
      </T>
      <T x={gx2 + 16} y={g2y + 4.8} size={3.2} weight={600} anchor="start" color={MUTED} o={neurons * enter(t, b.normal + 1.4, 0.4)} className="tabular">
        {hl.dead[1]} 个
      </T>
      <T x={40} y={52.6} size={2.4} color={MUTED} o={neurons * enter(t, b.layer1, 0.5)}>
        灰格：训练结束时，对所有训练点输出 0
      </T>
      {/* what a ReLU does, and why a neuron that outputs 0 on every point stays put */}
      <T x={85} y={11} size={2.6} weight={600} o={neurons * enter(t, b.neg, 0.4)} className="tabular">
        ReLU：负数 → 0
      </T>
      <T x={85} y={15} size={2.6} weight={600} o={neurons * enter(t, b.pos, 0.4)}>
        正数 → 原样输出
      </T>
      <T x={85} y={22} size={2.8} weight={600} o={neurons * enter(t, b.out0 - 0.2, 0.4)}>
        输出 0
      </T>
      <T x={85} y={26} size={2.4} color={MUTED} o={neurons * enter(t, b.out0, 0.4)}>
        （训完时，对所有训练点）
      </T>
      <T x={85} y={31} size={2.8} o={neurons * enter(t, b.gradZero, 0.4)}>
        这条分支往前传的梯度
      </T>
      <T x={85} y={35} size={2.8} o={neurons * enter(t, b.gradZero + 0.3, 0.4)}>
        也是 0
      </T>
      <Term x={85} y={41} word="死掉的 ReLU" size={3.2} color={BAD} o={neurons * enter(t, b.deadWord, 0.4)} />
      <T x={85} y={46.5} size={2.8} o={neurons * enter(t, b.cause, 0.4)}>
        学习率太大，
      </T>
      <T x={85} y={50.5} size={2.8} o={neurons * enter(t, b.cause + 0.4, 0.4)}>
        就可能死掉很多
      </T>
    </>
  )
}

// ── 4 欠拟合和过拟合 ──────────────────────────────────────────────────────────
function ChapterFour({ t, b }: { t: number; b: Record<string, number> }) {
  const under = during(t, b.pair, b.over - 0.2, 0.4, 0.5)
  const over = during(t, b.over, b.minstep - 0.2, 0.4, 0.5)
  const lg = FILM_NUMBERS.long
  const xr = XR
  return (
    <>
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={under * enter(t, b.facing, 0.4)}>
        两条线对着看
      </T>
      <T x={xr} y={20} size={2.8} anchor="start" o={under * enter(t, b.earlyFlat, 0.4)}>
        早早走平，停在高处
      </T>
      <T x={xr} y={27} size={2.8} anchor="start" o={under * enter(t, b.close, 0.4)}>
        两条线挨得很近
      </T>
      <T x={xr} y={34} size={2.8} anchor="start" o={under * enter(t, b.twoN, 0.4)}>
        这一次每个隐藏层 2 个
      </T>
      <Term x={xr + 11} y={43} word="欠拟合" size={4.2} color={TRAIN_C} o={under * enter(t, b.underWord, 0.4)} />
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={over}>
        另一种：训练得太久
      </T>
      <T x={xr} y={20} size={2.8} anchor="start" color={TRAIN_C} weight={600} o={over * enter(t, Math.max(b.trainLow, longDrawStart(b) + LONG_DRAW_SECONDS), 0.4)} className="tabular">
        训练损失降到 {fLoss(lg.trainEnd)}
      </T>
      <T x={xr} y={27} size={2.8} anchor="start" color={VAL_C} weight={600} o={over * enter(t, b.turn, 0.4)}>
        验证损失掉头往上
      </T>
      <T x={xr} y={34} size={2.8} anchor="start" o={over * enter(t, b.newWorse, 0.4)}>
        训练点上的损失降得很低，
      </T>
      <T x={xr} y={39} size={2.8} anchor="start" o={over * enter(t, b.newWorse + 0.4, 0.4)}>
        新的点上损失反而升高
      </T>
      <Term x={xr + 11} y={47} word="过拟合" size={4.2} color={VAL_C} o={over * enter(t, b.overWord, 0.4)} />
      <T x={xr} y={13} size={2.8} weight={600} anchor="start" o={during(t, b.minstep, b.cases - 0.4, 0.4, 0.5)}>
        这一次，每 10 步量一次
      </T>
      <T x={xr} y={20} size={2.8} anchor="start" o={during(t, b.minstep, b.cases - 0.4, 0.4, 0.5) * enter(t, b.at170, 0.4)} className="tabular">
        第 {lg.valMinStep} 步量到最低
      </T>
      <T x={xr} y={27} size={2.8} anchor="start" o={during(t, b.minstep, b.cases - 0.4, 0.4, 0.5) * enter(t, b.rise, 0.4)} className="tabular">
        最后涨到 {fLoss(lg.valEnd)}
      </T>
      <Term x={xr + 18} y={37} word="提前停止" gloss="停训，取回此前最低的一版" size={4.2} o={during(t, b.stopWord, b.cases - 0.4, 0.4, 0.5)} />
      <T x={xr} y={47} size={2.8} anchor="start" weight={600} color={BAD} o={during(t, b.notLearned, b.cases - 0.4, 0.4, 0.5)}>
        训练损失低，
      </T>
      <T x={xr} y={52} size={2.8} anchor="start" weight={600} color={BAD} o={during(t, b.notLearned, b.cases - 0.4, 0.4, 0.5)}>
        不等于学会了
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ─────────────────────────────────────────────────────────
const MINI: Frame = { x0: 0, x1: 17.6, yb: 0, yt: -22 }
const KNOBS = ["学习率", "训练步数", "隐藏层神经元", "训练点数"]
const KNOB_RANGES = [`${LR_STEPS[0]} 到 ${LR_STEPS[LR_STEPS.length - 1]}`, `${STEP_RANGE.min} 到 ${STEP_RANGE.max}`, `${WIDTHS[0]} 到 ${WIDTHS[WIDTHS.length - 1]}`, TRAIN_SIZES.join(" / ")]

function ChapterFive({ t, b }: { t: number; b: Record<string, number> }) {
  const cases = span(t, b.cases, b.rescue - 0.2, 0.6, 0.5)
  const dim = 1
  const rescue = span(t, b.rescue, b.watch - 0.3, 0.5, 0.5)
  const watch = enter(t, b.watch - 0.1, 0.5)
  const w = 17.6
  const gap = 1.6
  const x0 = 2.8
  const knobW = 21
  const items = [
    { at: b.w1, head: "起点", text: "离瞎猜线多远", color: TRAIN_C },
    { at: b.w2, head: "训练损失", text: "最后还在降吗", color: GOOD },
    { at: b.w3, head: "验证损失", text: "在哪次检查最低", color: VAL_C },
  ]
  return (
    <>
      <T x={4.6} y={9} size={2.8} weight={600} anchor="start" o={cases * dim * enter(t, b.cases, 0.4)}>
        先押一个结果；再看五份病历
      </T>
      <Svg>
        <defs>
          {CASES.map((c) => (
            <clipPath key={c.id} id={`dbg-mini-${c.id}`}>
              <rect x={0} y={-22.6} width={MINI.x1 + 0.2} height={22.6} />
            </clipPath>
          ))}
        </defs>
        {CASES.map((c, i) => {
          const k = `case${c.id}` as SnapshotKey
          const o = cases * dim * enter(t, b.five + i * 0.35, 0.5)
          return (
            <g key={c.id} transform={`translate(${x0 + i * (w + gap)} 36)`} opacity={o}>
              <path d={`M0 -22.6V0H${MINI.x1}`} fill="none" stroke="var(--input)" strokeWidth={0.25} />
              <path d={`M0 ${n2(yAt(MINI, CHANCE))}H${MINI.x1}`} stroke={FG} strokeWidth={0.2} strokeDasharray="0.9 0.7" />
              <Curve f={MINI} pts={trainPts(k)} max={c.setup.steps} color={TRAIN_C} w={0.5} clip={`dbg-mini-${c.id}`} />
              <Curve f={MINI} pts={valPts(k)} max={c.setup.steps} color={VAL_C} dashed w={0.5} clip={`dbg-mini-${c.id}`} />
            </g>
          )
        })}
      </Svg>
      {CASES.map((c, i) => (
        <T key={c.id} x={x0 + i * (w + gap) + w / 2} y={39.4} size={2.4} color={MUTED} o={cases * dim * enter(t, b.five + i * 0.35 + 0.2, 0.4)}>
          {c.label}
        </T>
      ))}
      {/* case three's first step goes to 2.07, above the mini charts' top: say so on the chart */}
      <T x={x0 + 2 * (w + gap) + w / 2} y={29} size={2.4} color={BAD} o={cases * dim * enter(t, b.five + 2 * 0.35 + 0.4, 0.4)} className="tabular">
        第 1 步蹿到 {fLoss(S("case3" as SnapshotKey).trainMax)}
      </T>
      <T x={x0 + 2 * (w + gap) + w / 2} y={32.6} size={2.4} color={BAD} o={cases * dim * enter(t, b.five + 2 * 0.35 + 0.4, 0.4)}>
        超出图框
      </T>
      <T x={4.6} y={45} size={2.8} anchor="start" o={cases * dim * enter(t, b.diagnose, 0.4)}>
        看曲线和读数，选诊断；诊对了，点「改一处」下的按钮
      </T>
      <T x={4.6} y={50} size={2.6} anchor="start" color={MUTED} o={cases * dim * enter(t, b.real, 0.4)}>
        都是这种小网络在这份螺旋数据上真跑出来的
      </T>
      {/* the rescue */}
      <T x={4.6} y={9} size={2.8} weight={600} anchor="start" o={rescue * enter(t, b.you, 0.4)}>
        救一个网络
      </T>
      {KNOBS.map((k, i) => (
        <React.Fragment key={k}>
          <Svg>
            <rect x={4.6 + i * (knobW + 1.6)} y={13} width={knobW} height={7} rx={1} fill="none" stroke="var(--input)" strokeWidth={0.3} opacity={rescue * enter(t, b.knobs + i * 0.25, 0.4)} />
          </Svg>
          <T x={4.6 + i * (knobW + 1.6) + knobW / 2} y={16.5} size={2.6} o={rescue * enter(t, b.knobs + i * 0.25, 0.4)}>
            {k}
          </T>
        </React.Fragment>
      ))}
      {KNOB_RANGES.map((r, i) => (
        <T key={i} x={4.6 + i * (knobW + 1.6) + knobW / 2} y={24} size={2.4} color={MUTED} o={rescue * enter(t, b.knobs + 1 + i * 0.25, 0.4)} className="tabular">
          {r}
        </T>
      ))}
      <T x={4.6} y={30} size={2.6} anchor="start" color={MUTED} o={rescue * enter(t, b.knobs + 2.2, 0.4)} className="tabular">
        默认设置：学习率 {RESCUE_START.lr}，每个隐藏层 {RESCUE_START.width} 个，{RESCUE_START.steps} 步，{DATA_RECIPE.train} 个训练点
      </T>
      <T x={4.6} y={46} size={3.4} weight={600} anchor="start" color={VAL_C} o={rescue * enter(t, b.goal, 0.4)} className="tabular">
        目标：最后一步验证损失低于 {fLoss(0.1)}
      </T>
      <T x={4.6} y={51} size={2.8} anchor="start" o={rescue * enter(t, b.save, 0.4)}>
        存下这次的设置和成绩，进「我的模型」
      </T>
      <T x={50} y={38} size={4.4} weight={600} o={rescue * enter(t, b.oneThing - 0.8, 0.4)} anchor="middle">
        从默认设置只改一项
      </T>
      {/* what to watch */}
      <T x={50} y={9} size={3.2} weight={600} o={watch * enter(t, b.watch, 0.4)}>
        往下动手时盯住
      </T>
      {items.map((it, i) => (
        <React.Fragment key={i}>
          <Svg>
            <circle cx={22} cy={21 + i * 10} r={1.3} fill={it.color} opacity={watch * enter(t, it.at, 0.4)} />
          </Svg>
          <T x={26} y={21 + i * 10} size={3.4} weight={600} anchor="start" o={watch * enter(t, it.at, 0.4)}>
            {it.head}
            <span style={{ fontWeight: 400, marginLeft: "0.6em" }} className="tabular">
              {it.text}
            </span>
          </T>
        </React.Fragment>
      ))}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "训练诊断",
  audio,
  timing,
  // both curves down and the trained network's line through the spiral
  poster: timing.beats.good + 3,
  Stage,
  chapters: CHAPTERS,
}

export default function DebuggingFilm() {
  return <LessonFilm film={film} />
}

