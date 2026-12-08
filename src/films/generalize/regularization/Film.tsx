import * as React from "react"
import { rng } from "@/engine"
import { trace } from "@/lab/colors"
import {
  GRID_X,
  NOISE_VAR,
  P_MAX,
  TRUE_CURVE,
  curveOf,
  expectedAt,
  expectedCurve,
  feature,
  fitAt,
  getDesign,
  meanFit,
  twentyDraws,
  weightsOf,
  yourData,
} from "@/widgets/generalize/regularization"
import { clippedCurve, fErr, fLambda, fNorm } from "@/widgets/generalize/regularizationPlots"
import { BIG_LAMBDA, TAME_LAMBDA } from "@/widgets/generalize/RegularizationNumbers"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 正则化与容量, 3 min 39 s (draft timing, no voice yet), five chapters. The lesson's 20 training points and its
 * model (a sum of waves, fitted by least squares; regularization.ts) carry the film: the data plot is the hero for
 * the fits, the error-over-feature-count chart for the curves, and each hands over to the other by shrinking aside.
 *
 * 1 容量：能画多少种形状
 *   the points of your batch, a 20-feature fit through every one of them (背下来) → a new batch of points beside
 *   them, its misses drawn as red segments (换一批新数据) → the curve goes; 模型该多大？ → the points again, the hidden
 *   curve dashed, the noise as short segments from the curve to each point → right, a column of waves (a flat line,
 *   the slowest pair, faster and lower ones) → 特征 (Term), each wave's weight beside it (the real 7-feature fit's),
 *   their sum drawn on the plot → the fit steps through 1, 2, 3, 5, 8, 13, 19 features; 容量 (Term).
 * 2 偏差和方差                carried by the plot, which stays; the waves go
 *   3 features: the fit too flat → the twenty draws' fits appear one by one, bunched; a band where they all miss →
 *   their average, bold, and the gap to the hidden curve shaded: 偏差 (Term) → the faint fits turn into 19-feature
 *   ones, wild; one batch's points with its own fit → spread bars at a few x: 方差 (Term) → the plot shrinks left;
 *   right, 平均测试误差 = 噪声 + 偏差² + 方差 for 3 and 19 features, term by term; the noise column lit → carried by
 *   the two totals, which drop onto the chart as its first two dots: bias², variance and the test error drawn over
 *   1–19 features, the U; 偏差和方差的权衡 (Term).
 * 3 正则化：给大权重记账      carried by the plot, which comes back big with the 19-feature fits
 *   the loss with its new term, word by word → 两头兼顾 → the coefficient slides 0 → 0.01 and the twenty fits calm
 *   down → 正则化 (Term) → seven weight bars, each step shrunk a little: 权重衰减 (Term) → the coefficient slides on to
 *   1: the fits flatten; bias² and variance at 0.01 and at 1 → 系数也要选.
 * 4 双下降                    carried by the chart, which comes back with the U
 *   经典的说法: a dashed "越大越差" past the U → the real curve keeps going: up to the peak at 20 (= 20 个点) →
 *   left, your batch with its 20-feature fit (只有一组权重); right of 20 shaded, training error 0; 插值阈值 (Term) →
 *   the curve on down to 400 features; 双下降 (Term) → the plot grows: three curves through every point at 40
 *   features (无数组), the smallest-weight one kept → 20, 40, 400 features with their weight sums → 从零出发的梯度下降
 *   → a card for the 2019 study → 还没有定论 → the chart again, with the regularised curve flat over the peak.
 * 5 接下来动手做什么          the closing card (fade): the two experiments by their titles on the page, what to drag
 *   and what to watch; the chart, small, right.
 *
 * Every number on screen comes from @/widgets/generalize (the experiments' own model and data); film.test.ts checks
 * the ones the narration says. Times come only from beats (b.*), so the picture follows the voice if lines move.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ───────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const PTS = trace.data
const FIT = trace.weights
const TRUTH = trace.theory
const TEST = trace.loss
const BIAS = trace.second
const VAR = trace.third
const MISS = trace.error

// ── the model: everything below is computed ─────────────────────────────────
const N = 20
const D = getDesign(N)
const YOURS = yourData(N)
const DRAWS = twentyDraws()
/** 「换一批新数据」: the next draw in the first experiment's twenty. */
const NEXT = DRAWS[1]
const curveFor = (p: number, y: readonly number[], lambda = 0) => curveOf(weightsOf(D, fitAt(D, p, y, lambda)))
const meanCurve = (p: number, lambda = 0) => curveOf(weightsOf(D, meanFit(D, p, lambda)))

const HOOK_P = 20
const HOOK = curveFor(HOOK_P, YOURS)
/** The waves the column shows and the fit they add up to. */
const COLUMN = 7
const COLUMN_FIT = fitAt(D, COLUMN, YOURS, 0)
const COLUMN_W = weightsOf(D, COLUMN_FIT)
/** The capacity sweep in chapter 1. */
const SWEEP = [1, 2, 3, 5, 8, 13, 19]
const SWEEP_CURVES = SWEEP.map((p) => curveFor(p, YOURS))
const SMALL_P = 3
const BIG_P = 19
const SMALL = DRAWS.map((y) => curveFor(SMALL_P, y))
const SMALL_MEAN = meanCurve(SMALL_P)
const BIG = DRAWS.map((y) => curveFor(BIG_P, y))
/** The draw whose points and fit chapter 2 shows passing through them. */
const SHOWN = 3
const E_SMALL = expectedAt(D, SMALL_P, 0)
const E_BIG = expectedAt(D, BIG_P, 0)
/** Chapter 3: the coefficient sweeps, as fits on the twenty draws at 19 features, one key a decade. */
const LAMBDA_KEYS = [0, 1e-6, 1e-5, 1e-4, 1e-3, TAME_LAMBDA, 0.1, BIG_LAMBDA]
/** Bias² and variance at each of them. */
const REG_E = LAMBDA_KEYS.map((l) => expectedAt(D, BIG_P, l))
const REG = LAMBDA_KEYS.map((l) => DRAWS.map((y) => curveFor(BIG_P, y, l)))
const E_TAME = expectedAt(D, BIG_P, TAME_LAMBDA)
const E_STRONG = expectedAt(D, BIG_P, BIG_LAMBDA)
/** The chart: the averaged test error, bias² and variance over every feature count, and with regularisation. */
const AVG = expectedCurve(D, 0)
const AVG_TAMED = expectedCurve(D, TAME_LAMBDA)
const PEAK = AVG.reduce((a, c) => (c.test > a.test ? c : a))
const FAR = AVG[AVG.length - 1]
/** Chapter 4: your batch at 20, 40 and 400 features. */
const WHY_P = [20, 40, 400]
const WHY = WHY_P.map((p) => {
  const f = fitAt(D, p, YOURS, 0)
  return { p, curve: curveOf(weightsOf(D, f)), norm2: f.norm2, train: f.train }
})
/** 「无数组」: at 40 features, the smallest-weight fit and two more that also pass through every point. */
const MANY_P = 40
const MANY = (() => {
  const l = D.levels.get(MANY_P)!
  const best = weightsOf(D, fitAt(D, MANY_P, YOURS, 0))
  const r = rng(7)
  const out: { curve: Float64Array; norm2: number }[] = []
  for (let k = 0; k < 2; k++) {
    // a random direction with its part the points can see removed: v − Φᵀ(ΦΦᵀ)⁻¹Φv
    const v = Array.from({ length: MANY_P }, () => r.normal())
    const phiV = Array.from({ length: N }, (_, i) => v.reduce((s, vj, j) => s + D.phi[i * P_MAX + j] * vj, 0))
    const coef = new Float64Array(N)
    for (let i = 0; i < N; i++) {
      let z = 0
      for (let a = 0; a < N; a++) z += l.U[a * N + i] * phiV[a]
      coef[i] = z / l.s[i]
    }
    const back = Array.from({ length: N }, (_, a) => {
      let t = 0
      for (let i = 0; i < N; i++) t += l.U[a * N + i] * coef[i]
      return t
    })
    const null_ = v.map((vj, j) => vj - back.reduce((s, ba, a) => s + D.phi[a * P_MAX + j] * ba, 0))
    const shape = curveOf(Float64Array.from(null_))
    const peak = Math.max(...Array.from(shape, Math.abs))
    const scale = (k === 0 ? 1.1 : -0.9) / peak
    const c = Float64Array.from(best, (bj, j) => bj + scale * null_[j])
    out.push({ curve: curveOf(c), norm2: c.reduce((s, cj) => s + cj * cj, 0) })
  }
  return { best: { curve: curveOf(best), norm2: best.reduce((s, cj) => s + cj * cj, 0) }, others: out }
})()

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  points: N,
  draws: DRAWS.length,
  hookP: HOOK_P,
  column: COLUMN,
  columnWeights: Array.from(COLUMN_W),
  sweep: SWEEP,
  smallP: SMALL_P,
  bigP: BIG_P,
  small: { test: E_SMALL.test, bias2: E_SMALL.bias2, variance: E_SMALL.variance },
  big: { test: E_BIG.test, bias2: E_BIG.bias2, variance: E_BIG.variance },
  noise: NOISE_VAR,
  tame: { lambda: TAME_LAMBDA, bias2: E_TAME.bias2, variance: E_TAME.variance },
  strong: { lambda: BIG_LAMBDA, bias2: E_STRONG.bias2, variance: E_STRONG.variance },
  peak: { p: PEAK.p, test: PEAK.test },
  far: { p: FAR.p, test: FAR.test },
  tamedPeak: AVG_TAMED.find((e) => e.p === PEAK.p)!.test,
  why: WHY.map((w) => ({ p: w.p, norm2: w.norm2, train: w.train })),
  many: { p: MANY_P, best: MANY.best.norm2, others: MANY.others.map((o) => o.norm2) },
  /** the twenty draws' fits the screen shows, for the tests to check against the experiment */
  curves: { hook: HOOK, small: SMALL, big: BIG, many: MANY },
}

// ── time helpers ────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

// ── the data plot ───────────────────────────────────────────────────────────
interface Frame {
  x0: number
  x1: number
  yt: number
  yb: number
}
const DY: [number, number] = [-2.5, 2.5]
const F_BIG: Frame = { x0: 6, x1: 60, yt: 8, yb: 50 }
const F_LEFT: Frame = { x0: 4, x1: 38, yt: 14, yb: 44 }
const F_TINY: Frame = { x0: 4, x1: 44, yt: 17, yb: 49 }
const lerpFrame = (a: Frame, c: Frame, p: number): Frame => ({ x0: lerp(a.x0, c.x0, p), x1: lerp(a.x1, c.x1, p), yt: lerp(a.yt, c.yt, p), yb: lerp(a.yb, c.yb, p) })
const sx = (f: Frame, x: number) => f.x0 + ((x + 1) / 2) * (f.x1 - f.x0)
const sy = (f: Frame, y: number) => f.yb - ((y - DY[0]) / (DY[1] - DY[0])) * (f.yb - f.yt)
const fitPath = (f: Frame, values: ArrayLike<number>) => clippedCurve(values, GRID_X, DY[0], DY[1], (x, y) => `${fx(sx(f, x))} ${fx(sy(f, y))}`)

/** Where the data plot is and how big. */
function plotFrame(t: number, b: Beats, still: boolean): Frame {
  let f = F_BIG
  f = lerpFrame(f, F_LEFT, move(t, b.split, 1.2, still))
  f = lerpFrame(f, F_BIG, move(t, b.reg - 0.2, 1.2, still))
  f = lerpFrame(f, F_TINY, move(t, b.only - 0.4, 1.2, still))
  // back to full size while it is hidden (the second descent is the chart's), for 「为什么又降」
  f = lerpFrame(f, F_BIG, t > b.down ? 1 : 0)
  return f
}
/** The largest of several shown-from-to windows. */
const windows = (t: number, spans: [number, number][]) => spans.reduce((o, [a, z]) => Math.max(o, during(t, a, z, 0.5, 0.5)), 0)
/** How visible the data plot is. */
function plotShown(t: number, b: Beats): number {
  return t < 0.5
    ? 1
    : windows(t, [
        [-1, b.ucurve],
        [b.reg - 0.1, b.dd - 0.3],
        [b.only - 0.4, b.down - 0.3],
        [b.why + 1.0, b.study - 0.1],
      ])
}

function PlotFrame({ f, o }: { f: Frame; o: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <rect x={f.x0} y={f.yt} width={f.x1 - f.x0} height={f.yb - f.yt} fill="none" stroke="var(--border)" strokeWidth={0.15} />
      <line x1={f.x0} y1={sy(f, 0)} x2={f.x1} y2={sy(f, 0)} stroke="var(--border)" strokeWidth={0.12} strokeDasharray="0.6 0.8" />
    </g>
  )
}

function Curve({ f, values, color, o = 1, width = 0.35, dashed }: { f: Frame; values: ArrayLike<number>; color: string; o?: number; width?: number; dashed?: boolean }) {
  if (o <= 0.002) return null
  return <path d={fitPath(f, values)} fill="none" stroke={color} strokeWidth={width} opacity={o} strokeDasharray={dashed ? "1 0.8" : undefined} strokeLinejoin="round" />
}

function Dots({ f, y, o = 1, color = PTS, r = 0.6, hollow }: { f: Frame; y: readonly number[]; o?: number; color?: string; r?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {D.x.map((x, i) => (
        <circle key={i} cx={sx(f, x)} cy={sy(f, y[i])} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.2 : 0.12} />
      ))}
    </g>
  )
}

/** The value of a curve sampled on GRID_X at x. */
function at(values: ArrayLike<number>, x: number): number {
  const u = ((x + 1) / 2) * (GRID_X.length - 1)
  const i = Math.max(0, Math.min(GRID_X.length - 2, Math.floor(u)))
  return lerp(values[i], values[i + 1], u - i)
}

// ── the chart: error over the feature count ─────────────────────────────────
const C_FULL: Frame = { x0: 12, x1: 92, yt: 9, yb: 45 }
const C_SIDE: Frame = { x0: 56, x1: 95, yt: 12, yb: 44 }
const C_CARD: Frame = { x0: 60, x1: 95, yt: 13, yb: 41 }
const EY: [number, number] = [0.003, 20]
const cx = (f: Frame, p: number) => f.x0 + (Math.log(p) / Math.log(400)) * (f.x1 - f.x0)
const cy = (f: Frame, e: number) => f.yb - (Math.log(e / EY[0]) / Math.log(EY[1] / EY[0])) * (f.yb - f.yt)
/** A chart series up to feature count `upto` (fractional, along the stops), kept inside the chart. */
function seriesPath(f: Frame, pts: { p: number; v: number }[], upto = Infinity): string {
  const cut = pts.filter((q) => q.p <= upto)
  const next = pts.find((q) => q.p > upto)
  if (next && cut.length) {
    const prev = cut[cut.length - 1]
    const k = (Math.log(upto) - Math.log(prev.p)) / (Math.log(next.p) - Math.log(prev.p))
    cut.push({ p: upto, v: Math.exp(lerp(Math.log(Math.max(prev.v, 1e-9)), Math.log(Math.max(next.v, 1e-9)), k)) })
  }
  if (cut.length < 2) return ""
  return clippedCurve(
    cut.map((q) => Math.log(Math.max(q.v, 1e-9))),
    cut.map((q) => Math.log(q.p)),
    Math.log(EY[0]),
    Math.log(EY[1]),
    (lp, lv) => `${fx(cx(f, Math.exp(lp)))} ${fx(cy(f, Math.exp(lv)))}`,
  )
}
const TEST_PTS = AVG.map((e) => ({ p: e.p, v: e.test }))
const BIAS_PTS = AVG.map((e) => ({ p: e.p, v: e.bias2 }))
const VAR_PTS = AVG.map((e) => ({ p: e.p, v: e.variance }))
const TAMED_PTS = AVG_TAMED.map((e) => ({ p: e.p, v: e.test }))

function chartFrame(t: number, b: Beats, still: boolean): Frame {
  let f = C_FULL
  f = lerpFrame(f, C_SIDE, move(t, b.only - 0.4, 1.2, still))
  f = lerpFrame(f, C_FULL, move(t, b.down - 0.3, 1.2, still))
  // beside the card about the 2019 study (it is hidden in between), then smaller beside the closing card
  f = lerpFrame(f, C_SIDE, t > b.why + 1.4 ? 1 : 0)
  f = lerpFrame(f, C_CARD, move(t, b.todo1, 1.2, still))
  return f
}
function chartShown(t: number, b: Beats): number {
  return windows(t, [
    [b.ucurve, b.reg + 0.2],
    [b.dd - 0.3, b.why + 0.9],
    [b.study - 0.3, Infinity],
  ])
}

function ChartAxes({ f, o }: { f: Frame; o: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${f.x0} ${f.yt}V${f.yb}H${f.x1}`} fill="none" stroke="var(--border)" strokeWidth={0.18} />
          {[1, 10, 100].map((p) => (
            <line key={p} x1={cx(f, p)} y1={f.yb} x2={cx(f, p)} y2={f.yb + 0.8} stroke="var(--border)" strokeWidth={0.15} />
          ))}
          <line x1={f.x0} y1={cy(f, NOISE_VAR)} x2={f.x1} y2={cy(f, NOISE_VAR)} stroke={FAINT} strokeWidth={0.15} strokeDasharray="0.8 0.8" />
        </g>
      </Svg>
      {[1, 10, 100, 400].map((p) => (
        <T key={p} x={cx(f, p)} y={f.yb + 2.6} size={2.4} color={FAINT} o={o} className="tabular">
          {p}
        </T>
      ))}
      {[0.01, 0.1, 1, 10].map((e) => (
        <T key={e} x={f.x0 - 0.8} y={cy(f, e) + 0.8} size={2.4} anchor="end" color={FAINT} o={o} className="tabular">
          {e}
        </T>
      ))}
      <T x={(f.x0 + f.x1) / 2} y={f.yb + 5.4} size={2.4} color={MUTED} o={o}>
        特征数（横竖都是 10 倍一格）
      </T>
      <T x={f.x0 + 1} y={cy(f, NOISE_VAR) + 1.7} size={2.4} anchor="start" color={FAINT} o={o * (f.x1 - f.x0 > 36 ? 1 : 0)}>
        噪声方差 {fErr(NOISE_VAR)}
      </T>
    </>
  )
}

// ── the stage ───────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  const f = plotFrame(t, b, still)
  const pf = plotShown(t, b)
  const cf = chartFrame(t, b, still)
  const cs = chartShown(t, b)
  return (
    <>
      <Svg>
        <PlotFrame f={f} o={pf} />
        <Curve f={f} values={TRUE_CURVE} color={TRUTH} o={pf * enter(t, b.hidden, 0.8)} width={0.3} dashed />
      </Svg>
      <ChapterOne t={t} b={b} still={still} f={f} o={pf} />
      <ChapterTwo t={t} b={b} still={still} f={f} o={pf} cf={cf} />
      <ChartAxes f={cf} o={cs} />
      <Chart t={t} b={b} still={still} f={cf} o={cs} />
      <ChapterThree t={t} b={b} still={still} f={f} o={pf} />
      <ChapterFour t={t} b={b} still={still} f={f} o={pf} cf={cf} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface SceneProps extends StageProps {
  f: Frame
  o: number
  cf?: Frame
}

// ── 1 容量 ──────────────────────────────────────────────────────────────────
/** The wave column on the right: row j shows feature j. */
const COL = { x0: 72, x1: 94, y0: 11.5, gap: 5.4, amp: 2.1 }
const COLUMN_CURVE = curveOf(COLUMN_W)
function wavePath(j: number, y: number): string {
  let d = ""
  for (let i = 0; i <= 120; i++) {
    const x = -1 + i / 60
    const px = COL.x0 + ((x + 1) / 2) * (COL.x1 - COL.x0)
    const py = y - feature(j, x) * COL.amp
    d += `${i ? "L" : "M"}${fx(px)} ${fx(py)}`
  }
  return d
}
/** When row j of the column appears. */
function rowAt(j: number, b: Beats) {
  if (j === 0) return b.flat
  if (j <= 2) return b.slow + (j - 1) * 0.3
  return b.faster + (j - 3) * 0.45
}
/** Which of the sweep's feature counts is on at t. */
function sweepIndex(t: number, b: Beats) {
  const slot = (b.small - 0.4 - b.shapes) / SWEEP.length
  return Math.max(0, Math.min(SWEEP.length - 1, Math.floor((t - b.shapes) / slot)))
}

function ChapterOne({ t, b, f, o }: SceneProps) {
  if (t > b.twentyTimes + 1) return null
  const hookFit = o * during(t, b.memo - 0.4, b.ask + 0.4)
  const nextPts = o * during(t, b.newData, b.ask + 0.4)
  // your points: from the start to the twenty draws, dimmed while the new batch is up
  const yoursO = o * (1 - 0.7 * during(t, b.newData, b.ask + 0.4)) * (1 - enter(t, b.twentyTimes, 0.5))
  const noiseO = o * during(t, b.noise, b.waves + 1)
  const column = during(t, b.waves + 0.2, b.capacity + 0.6)
  const sumO = o * during(t, b.times + 0.6, b.shapes)
  const k = sweepIndex(t, b)
  const sweepO = o * during(t, b.shapes, b.small, 0.3, 0.3)
  return (
    <>
      <Svg>
        {/* 背下来: a 20-feature fit through every point; then a new batch and its misses */}
        <Curve f={f} values={HOOK} color={FIT} o={hookFit} width={0.4} />
        {nextPts > 0.002 && (
          <g opacity={nextPts}>
            {D.x.map((x, i) => (
              <line key={i} x1={sx(f, x)} y1={sy(f, NEXT[i])} x2={sx(f, x)} y2={sy(f, Math.max(DY[0], Math.min(DY[1], at(HOOK, x))))} stroke={MISS} strokeWidth={0.25} opacity={enter(t, b.newData + 0.4 + i * 0.04, 0.3)} />
            ))}
          </g>
        )}
        <Dots f={f} y={NEXT} o={nextPts} color={MISS} hollow />
        <Dots f={f} y={YOURS} o={yoursO} r={0.6 + 0.2 * pulse(t, b.twenty, 0.8)} />
        {/* 噪声: from the hidden curve to each point */}
        {noiseO > 0.002 && (
          <g opacity={noiseO}>
            {D.x.map((x, i) => (
              <line key={i} x1={sx(f, x)} y1={sy(f, at(TRUE_CURVE, x))} x2={sx(f, x)} y2={sy(f, YOURS[i])} stroke={MUTED} strokeWidth={0.22} />
            ))}
          </g>
        )}
        {/* the column of waves */}
        {column > 0.002 &&
          Array.from({ length: COLUMN }, (_, j) => {
            const y = COL.y0 + j * COL.gap
            const oj = column * enter(t, rowAt(j, b), 0.5)
            return (
              <g key={j}>
                <line x1={COL.x0} y1={y} x2={COL.x1} y2={y} stroke="var(--border)" strokeWidth={0.1} opacity={column} />
                <path d={wavePath(j, y)} fill="none" stroke={FIT} strokeWidth={0.3} opacity={oj} />
              </g>
            )
          })}
        <Curve f={f} values={COLUMN_CURVE} color={FIT} o={sumO} width={0.45} />
        <Curve f={f} values={SWEEP_CURVES[k]} color={FIT} o={sweepO} width={0.45} />
      </Svg>
      <T x={63} y={20} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.memo, b.newData - 0.1)}>
        穿过每一个训练点
      </T>
      <T x={63} y={20} size={2.6} anchor="start" color={MISS} o={o * during(t, b.newData + 0.3, b.ask + 0.2)}>
        换一批新数据：错得很多
      </T>
      <T x={80} y={24} size={4.4} weight={600} o={during(t, b.howBig, b.data + 0.4)}>
        模型该多大？
      </T>
      <T x={80} y={31} size={2.8} color={MUTED} o={during(t, b.grow, b.data + 0.4)}>
        从小加到很大
      </T>
      <T x={63} y={14} size={3} anchor="start" weight={600} color={PTS} o={o * during(t, b.twenty, b.waves - 0.2)} className="tabular">
        {N} 个点
      </T>
      <T x={63} y={19.5} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.hidden, b.waves - 0.2)}>
        虚线：藏起来的曲线
      </T>
      <T x={63} y={24} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.noise, b.waves - 0.2)}>
        短竖线：噪声
      </T>
      {Array.from({ length: COLUMN }, (_, j) => (
        <T key={j} x={70.8} y={COL.y0 + j * COL.gap} size={2.4} anchor="end" color={FIT} o={column * enter(t, b.times + j * 0.12, 0.4)} className="tabular">
          × {signed(COLUMN_W[j])}
        </T>
      ))}
      <Term x={83} y={5.6} word="特征" size={3.4} o={column * enter(t, b.feat, 0.4)} />
      <T x={COL.x1} y={COL.y0 - 3.6} size={2.4} anchor="end" color={MUTED} o={column * during(t, b.flat, b.faster)}>
        水平线：管整条曲线的高低
      </T>
      <T x={83} y={COL.y0 + COLUMN * COL.gap + 0.8} size={2.6} color={FIT} weight={600} o={column * enter(t, b.knobCount, 0.4)} className="tabular">
        {COLUMN} 个特征 = {COLUMN} 个旋钮
      </T>
      <T x={63} y={14} size={3.4} anchor="start" weight={600} color={FIT} o={sweepO} className="tabular">
        {SWEEP[k]} 个特征
      </T>
      <Term x={79} y={27} word="容量" gloss="能画出的形状范围" o={o * during(t, b.capWord, b.small)} scale={lerp(0.92, 1, spring(t, b.capWord))} />
      <T x={79} y={37} size={2.6} color={MUTED} o={o * during(t, b.more, b.small)}>
        特征越多，容量越大
      </T>
    </>
  )
}
const signed = (v: number) => (v < 0 ? `(−${Math.abs(v).toFixed(2)})` : v.toFixed(2))

// ── 2 偏差和方差 ─────────────────────────────────────────────────────────────
/** Where the 3-feature fits all miss the hidden curve most: the band chapter 2 lights. */
const MISS_X = (() => {
  let best = 0
  let bx = 0
  GRID_X.forEach((x, i) => {
    const g = Math.abs(SMALL_MEAN[i] - TRUE_CURVE[i])
    if (g > best) {
      best = g
      bx = x
    }
  })
  return bx
})()
/** x where chapter 2 draws the spread of the 19-feature fits. */
const SPREAD_X = [-0.7, -0.2, 0.2, 0.6]
function spreadAt(x: number, curves: Float64Array[]) {
  const vs = curves.map((c) => at(c, x))
  const m = vs.reduce((s, v) => s + v, 0) / vs.length
  const sd = Math.sqrt(vs.reduce((s, v) => s + (v - m) ** 2, 0) / vs.length)
  return { m, sd }
}
/** The shaded gap between the 3-feature average and the hidden curve. */
function gapPath(f: Frame) {
  let d = ""
  GRID_X.forEach((x, i) => {
    d += `${i ? "L" : "M"}${fx(sx(f, x))} ${fx(sy(f, SMALL_MEAN[i]))}`
  })
  for (let i = GRID_X.length - 1; i >= 0; i--) d += `L${fx(sx(f, GRID_X[i]))} ${fx(sy(f, TRUE_CURVE[i]))}`
  return `${d}Z`
}

function ChapterTwo({ t, b, still, f, o }: SceneProps) {
  if (t < b.small - 1 || t > b.reg + 1) return null
  const smallFit = o * during(t, b.small, b.twentyTimes + 0.2)
  const fits = o * during(t, b.again, b.ucurve + 0.2)
  const toBig = move(t, b.nearTwenty, 0.8, still)
  const shown = (i: number) => enter(t, b.twentyTimes + i * ((b.together - b.twentyTimes) / DRAWS.length), 0.3)
  // the 3-feature picture (fits, their average, the gap) and its label all leave on the same stroke as the 19-feature fits arrive
  const meanO = o * during(t, b.avg, b.nearTwenty + 1) * (1 - toBig)
  const gapO = o * during(t, b.biasWord - 0.2, b.nearTwenty + 1) * (1 - toBig)
  const band = o * during(t, b.sameWrong, b.bias + 0.2)
  const ownO = o * during(t, b.through, b.var + 0.2)
  const sprO = o * during(t, b.shake, b.split + 0.9)
  return (
    <>
      <Svg>
        <Curve f={f} values={SMALL[0]} color={FIT} o={smallFit} width={0.45} />
        {band > 0.002 && <rect x={sx(f, MISS_X) - 2.4} y={f.yt} width={4.8} height={f.yb - f.yt} fill={MISS} stroke="none" opacity={0.12 * band} />}
        {fits > 0.002 &&
          DRAWS.map((_, i) => (
            <g key={i} opacity={fits * shown(i) * 0.45}>
              {toBig < 1 && <path d={fitPath(f, SMALL[i])} fill="none" stroke={FIT} strokeWidth={0.2} opacity={1 - toBig} />}
              {toBig > 0 && <path d={fitPath(f, BIG[i])} fill="none" stroke={FIT} strokeWidth={0.2} opacity={toBig} />}
            </g>
          ))}
        {gapO > 0.002 && <path d={gapPath(f)} fill={BIAS} opacity={0.3 * gapO} stroke="none" />}
        <Curve f={f} values={SMALL_MEAN} color={FIT} o={meanO} width={0.6} />
        {/* one batch with its own 19-feature fit */}
        <Curve f={f} values={BIG[SHOWN]} color={FIT} o={ownO} width={0.5} />
        <Dots f={f} y={DRAWS[SHOWN]} o={ownO} />
        {/* the spread of the twenty fits, at a few x */}
        {sprO > 0.002 &&
          SPREAD_X.map((x) => {
            const { m, sd } = spreadAt(x, BIG)
            const y0 = sy(f, Math.max(DY[0], m - sd))
            const y1 = sy(f, Math.min(DY[1], m + sd))
            return (
              <g key={x} opacity={sprO}>
                <line x1={sx(f, x)} y1={y0} x2={sx(f, x)} y2={y1} stroke={VAR} strokeWidth={0.7} />
                <line x1={sx(f, x) - 0.8} y1={y0} x2={sx(f, x) + 0.8} y2={y0} stroke={VAR} strokeWidth={0.3} />
                <line x1={sx(f, x) - 0.8} y1={y1} x2={sx(f, x) + 0.8} y2={y1} stroke={VAR} strokeWidth={0.3} />
              </g>
            )
          })}
      </Svg>
      <T x={63} y={14} size={3.4} anchor="start" weight={600} color={FIT} o={o * during(t, b.three, b.split) * (1 - toBig)} className="tabular">
        {SMALL_P} 个特征
      </T>
      <T x={63} y={14} size={3.4} anchor="start" weight={600} color={FIT} o={o * during(t, b.nearTwenty - 0.1, b.split) * toBig} className="tabular">
        {BIG_P} 个特征
      </T>
      <T x={63} y={19.5} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.tooFlat, b.again)}>
        太平，跟不上起伏
      </T>
      <T x={63} y={19.5} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.twentyTimes, b.avg)} className="tabular">
        {DRAWS.length} 批数据，各拟合一次
      </T>
      <T x={63} y={24} size={2.6} anchor="start" color={MISS} o={o * during(t, b.sameWrong, b.avg)}>
        挤在一起，错在同样的地方
      </T>
      <Term x={79} y={27} word="偏差" gloss="平均起来，离真实曲线多远" o={o * during(t, b.biasWord, b.nearTwenty)} color={BIAS} scale={lerp(0.92, 1, spring(t, b.biasWord))} />
      <T x={63} y={19.5} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.avg, b.nearTwenty + 1) * (1 - toBig)}>
        粗线：换无穷多批，再平均
      </T>
      <T x={63} y={19.5} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.through, b.split)}>
        每条都快穿过自己的点
      </T>
      <T x={63} y={24} size={2.6} anchor="start" color={MISS} o={o * during(t, b.apart, b.split)}>
        彼此却差得很远
      </T>
      <Term x={79} y={31} word="方差" gloss="同一横位置上，拟合晃多少" o={o * during(t, b.varWord, b.split + 0.9)} color={VAR} scale={lerp(0.92, 1, spring(t, b.varWord))} />
      <T x={63} y={37.5} size={2.4} anchor="start" color={VAR} o={sprO * during(t, b.shake, b.split)}>
        竖条：这 20 次的晃动范围
      </T>
      <T x={63} y={41} size={2.4} anchor="start" color={VAR} o={sprO * during(t, b.shake, b.split)}>
        （±1 个标准差，不是方差本身）
      </T>
      <Split t={t} b={b} still={still} f={f} o={o} />
    </>
  )
}

/** 平均测试误差 = 噪声 + 偏差² + 方差, for 3 and 19 features; the totals then fly to the chart. */
const SPLIT = { x: [49, 66, 77.5, 89], head: 15, rows: [25, 34] }
function Split({ t, b, still }: SceneProps) {
  // the card comes in a beat after the 方差 label has had its time on screen
  const at0 = b.split + 1.2
  const card = during(t, at0, b.ucurve + 0.2)
  const fly = move(t, b.ucurve - 0.1, 1, still)
  if (card <= 0.002 && (t < b.ucurve - 0.2 || t > b.ucurve + 1.4)) return null
  const heads = [
    { s: "测试误差", at: Math.max(b.newErr, at0), c: TEST },
    { s: "噪声", at: b.pNoise, c: MUTED },
    { s: "偏差²", at: b.pBias, c: BIAS },
    { s: "方差", at: b.pVar, c: VAR },
  ]
  const rows = [
    { p: SMALL_P, e: E_SMALL },
    { p: BIG_P, e: E_BIG },
  ]
  const lit = pulse(t, b.noiseBlock, 1.6)
  const carry = during(t, at0, b.ucurve + 1.1, 0.45, 0.3)
  return (
    <>
      {heads.map((h, i) => (
        <T key={h.s} x={SPLIT.x[i]} y={SPLIT.head} size={2.8} weight={600} color={h.c} o={card * enter(t, h.at, 0.4)}>
          {h.s}
        </T>
      ))}
      {[0, 1, 2].map((i) => (
        <T key={i} x={(SPLIT.x[i] + SPLIT.x[i + 1]) / 2 + (i === 0 ? 1 : 0)} y={SPLIT.head} size={2.8} color={MUTED} o={card * enter(t, heads[i + 1].at, 0.4)}>
          {i === 0 ? "=" : "+"}
        </T>
      ))}
      {rows.map((r, k) => {
        // the total flies from its cell to its dot on the chart
        const x = lerp(SPLIT.x[0], cx(C_FULL, r.p), fly)
        const y = lerp(SPLIT.rows[k], cy(C_FULL, r.e.test) - 2.6, fly)
        return (
          <React.Fragment key={r.p}>
            <T x={SPLIT.x[0] - 6} y={SPLIT.rows[k] - 4.2} size={2.4} anchor="start" color={FIT} o={card * enter(t, b.newErr + 0.3, 0.4)} className="tabular">
              {r.p} 个特征
            </T>
            <T x={x} y={y} size={3.4} weight={600} color={TEST} o={carry * enter(t, b.newErr + 0.3, 0.4)} className="tabular">
              {fErr(r.e.test)}
            </T>
            <T x={SPLIT.x[1]} y={SPLIT.rows[k]} size={3.2} color={MUTED} o={card * enter(t, b.pNoise, 0.4)} scale={1 + 0.15 * lit} className="tabular">
              {fErr(NOISE_VAR)}
            </T>
            <T x={SPLIT.x[2]} y={SPLIT.rows[k]} size={3.2} color={BIAS} o={card * enter(t, b.pBias, 0.4)} className="tabular">
              {fErr(r.e.bias2)}
            </T>
            <T x={SPLIT.x[3]} y={SPLIT.rows[k]} size={3.2} color={VAR} o={card * enter(t, b.pVar, 0.4)} className="tabular">
              {fErr(r.e.variance)}
            </T>
          </React.Fragment>
        )
      })}
      <T x={69} y={41} size={2.6} color={MUTED} o={card * enter(t, b.noiseBlock, 0.4)}>
        噪声：新点自己的扰动
      </T>
      <T x={69} y={44.8} size={2.4} color={MUTED} o={card * enter(t, b.noiseBlock + 0.3, 0.4)}>
        只知道横位置，猜不到它
      </T>
      <T x={69} y={49} size={2.4} color={FAINT} o={card * enter(t, b.threeParts, 0.4)}>
        均方误差，对很多批数据求平均
      </T>
    </>
  )
}

// ── the chart (chapters 2 and 4) ────────────────────────────────────────────
function Chart({ t, b, still, f, o }: SceneProps) {
  if (o <= 0.002) return null
  const reach = (from: number, to: number, a: number, dur: number) => Math.exp(lerp(Math.log(from), Math.log(to), move(t, a, dur, still)))
  // chapter 2 draws up to 19 features; chapter 4 goes on to the peak, then to 400
  let upto = reach(1, BIG_P, b.ucurve + 0.6, 1.6)
  if (t > b.peak) upto = reach(BIG_P, PEAK.p, b.atTwenty - 0.6, 1.2)
  if (t > b.down) upto = reach(PEAK.p, 400, b.fallsAgain - 0.3, 3)
  const bv = during(t, b.biasDown - 0.3, b.reg + 0.2) * (1 - 0.65 * enter(t, b.uShape + 0.6, 0.6))
  const bias = enter(t, b.biasDown - 0.3, 0.6) * bv
  const vari = enter(t, b.varUp - 0.3, 0.6) * bv
  const test = enter(t, b.uShape - 0.6, 0.6)
  const testUpto = t < b.dd ? Math.min(upto, reach(1, BIG_P, b.uShape - 0.6, 1.4)) : upto
  const classic = during(t, b.classic + 0.3, b.keepGoing + 0.4)
  const shade = during(t, b.fromHere, b.down + 0.5)
  const tamed = enter(t, b.flatten - 0.4, 1)
  const dots = during(t, b.ucurve + 0.7, b.biasDown + 0.6)
  // the dashed 「越大越差」 a classical reading would draw on past the U
  const guess = `M${fx(cx(f, BIG_P))} ${fx(cy(f, E_BIG.test))}L${fx(cx(f, 30))} ${fx(cy(f, 18))}`
  return (
    <>
      <Svg>
        <g opacity={o}>
          {shade > 0.002 && <rect x={cx(f, PEAK.p)} y={f.yt} width={f.x1 - cx(f, PEAK.p)} height={f.yb - f.yt} fill={TEST} stroke="none" opacity={0.07 * shade} />}
          {t > b.peak - 0.5 && <line x1={cx(f, PEAK.p)} y1={f.yt} x2={cx(f, PEAK.p)} y2={f.yb} stroke={FAINT} strokeWidth={0.18} strokeDasharray="0.8 0.8" opacity={enter(t, b.peak, 0.5)} />}
          {bias > 0.002 && <path d={seriesPath(f, BIAS_PTS, Math.min(upto, BIG_P))} fill="none" stroke={BIAS} strokeWidth={0.35} opacity={bias} />}
          {vari > 0.002 && <path d={seriesPath(f, VAR_PTS, Math.min(upto, BIG_P))} fill="none" stroke={VAR} strokeWidth={0.35} opacity={vari} />}
          {test > 0.002 && <path d={seriesPath(f, TEST_PTS, testUpto)} fill="none" stroke={TEST} strokeWidth={0.55} opacity={test} />}
          {classic > 0.002 && <path d={guess} fill="none" stroke={MUTED} strokeWidth={0.4} strokeDasharray="1 0.8" opacity={classic} />}
          {tamed > 0.002 && <path d={seriesPath(f, TAMED_PTS)} fill="none" stroke={FIT} strokeWidth={0.5} opacity={tamed} />}
          {dots > 0.002 && (
            <>
              <circle cx={cx(f, SMALL_P)} cy={cy(f, E_SMALL.test)} r={0.8} fill={TEST} stroke="none" opacity={dots} />
              <circle cx={cx(f, BIG_P)} cy={cy(f, E_BIG.test)} r={0.8} fill={TEST} stroke="none" opacity={dots} />
            </>
          )}
          {t > b.top - 0.3 && t < b.todo1 && <circle cx={cx(f, PEAK.p)} cy={cy(f, PEAK.test)} r={0.9 * spring(t, b.top)} fill={TEST} stroke="none" />}
        </g>
      </Svg>
      <T x={f.x0 + 1} y={f.yt + 1.6} size={2.4} anchor="start" color={MUTED} o={o * (t < b.study ? 1 : 0)}>
        平均测试误差
      </T>
      <T x={f.x0 + 1} y={f.yt + 1.6} size={2.4} anchor="start" color={MUTED} o={o * during(t, b.study, b.todo1)}>
        平均测试误差
      </T>
      <T x={cx(f, 1.3)} y={cy(f, 1.6)} size={2.6} anchor="start" color={BIAS} o={o * bias * (1 - enter(t, b.uShape + 0.6, 0.6))}>
        偏差²
      </T>
      <T x={cx(f, 1.3)} y={cy(f, 0.0035) - 1.6} size={2.6} anchor="start" color={VAR} o={o * vari * (1 - enter(t, b.uShape + 0.6, 0.6))}>
        方差
      </T>
      <T x={cx(f, 16)} y={cy(f, 0.0035) - 1.6} size={2.4} anchor="start" color={BIAS} o={o * during(t, b.biasDown + 0.5, b.uShape + 0.6)}>
        偏差² 到 0，在图底以下
      </T>
      <T x={cx(f, 7)} y={cy(f, 0.5)} size={4.4} weight={600} color={TEST} o={o * during(t, b.uShape, b.reg + 0.2)}>
        U
      </T>
      <Term x={cx(f, 110)} y={f.yt + 9} word="偏差和方差的权衡" size={3.4} o={o * during(t, b.tradeoff, b.reg + 0.2)} />
      <T x={cx(f, 32)} y={cy(f, 16)} size={2.6} anchor="start" color={MUTED} o={o * classic}>
        经典图常画成 U 形：再大就越差？
      </T>
      <T x={cx(f, PEAK.p) + 1} y={f.yt + 2} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.atTwenty, b.only - 0.5)} className="tabular">
        {PEAK.p} 个特征
      </T>
      <T x={cx(f, PEAK.p) + 1} y={f.yt + 5.6} size={2.6} anchor="start" color={MUTED} o={o * during(t, b.sameCount, b.only - 0.5)} className="tabular">
        = {N} 个训练点
      </T>
      <T x={cx(f, PEAK.p) - 1.4} y={cy(f, PEAK.test)} size={3.4} weight={600} anchor="end" color={TEST} o={o * during(t, b.top, b.only - 0.5)} className="tabular">
        {fErr(PEAK.test)}
      </T>
      <Term x={Math.min(cx(f, 190), f.x1 - 11.5)} y={f.yt + 3} word="插值阈值" gloss="往右都能穿过每个点" size={3} o={o * during(t, b.thrWord, b.why + 0.9)} />
      <T x={f.x1} y={cy(f, NOISE_VAR) + 2.4} size={3} anchor="end" weight={600} color={TEST} o={o * during(t, b.fallsAgain + 2.4, b.why + 0.9)} className="tabular">
        {FAR.p} 个特征：{fErr(FAR.test)}
      </T>
      <Term x={Math.min(cx(f, 190), f.x1 - 11.5)} y={f.yt + 11} word="双下降" gloss="先降、再升、又降" size={3.4} o={o * during(t, b.ddWord, b.why + 0.9)} scale={lerp(0.92, 1, spring(t, b.ddWord))} />
      <T x={f.x1} y={f.yt + 3.5} size={2.6} anchor="end" weight={600} color={FIT} o={o * tamed} className="tabular">
        正则化 {fLambda(TAME_LAMBDA)}
      </T>
      <T x={f.x1} y={f.yt + 7} size={2.6} anchor="end" color={FIT} o={o * tamed * (1 - enter(t, b.todo1 - 0.3, 0.3))}>
        峰压平了
      </T>
      <T x={f.x1} y={f.yt + 7} size={2.4} anchor="end" color={TEST} o={o * enter(t, b.todo1 + 0.2, 0.4)}>
        不加正则化
      </T>
    </>
  )
}

// ── 3 正则化 ─────────────────────────────────────────────────────────────────
/** The coefficient over chapter 3, as a position in LAMBDA_KEYS (fractional). */
function lambdaIndex(t: number, b: Beats, still: boolean): number {
  const tame = LAMBDA_KEYS.indexOf(TAME_LAMBDA)
  const strong = LAMBDA_KEYS.indexOf(BIG_LAMBDA)
  return tame * move(t, b.smallW - 0.4, 2.2, still) + (strong - tame) * move(t, b.bigger + 0.2, 2.6, still)
}
/** The slider moves a decade at a time: it rests on each key and crosses to the next one quickly, so every number on screen belongs to a curve that has arrived. */
function restOnKeys(k: number): number {
  const k0 = Math.floor(k)
  const u = Math.max(0, Math.min(1, (k - k0 - 0.6) / 0.4))
  return k0 + easeInOut(u)
}
function blend(a: Float64Array, c: Float64Array, w: number): Float64Array {
  if (w <= 0) return a
  if (w >= 1) return c
  return Float64Array.from(a, (v, i) => lerp(v, c[i], w))
}

function ChapterThree({ t, b, still, f, o }: SceneProps) {
  if (t < b.reg - 1 || t > b.dd + 0.5) return null
  const scene = o * during(t, b.reg - 0.2, b.dd - 0.2)
  const k = restOnKeys(lambdaIndex(t, b, still))
  const k0 = Math.min(LAMBDA_KEYS.length - 2, Math.floor(k))
  const w = k - k0
  // the coefficient the slider shows: the key it is nearest
  const shown = LAMBDA_KEYS[Math.round(k)]
  const bars = during(t, b.plainGd, b.tune + 0.8)
  const steps = Math.floor(Math.max(0, t - b.pull) / 0.5)
  const shrink = Math.pow(0.88, Math.min(6, steps))
  // the readout follows the key on screen; it steps aside while the two terms are named
  const e = REG_E[Math.round(k)]
  const arrived = 1 - Math.min(1, Math.abs(k - Math.round(k)) / 0.12)
  const readout = scene * arrived * windows(t, [[b.smallW - 0.2, b.names], [b.tune + 1.1, b.dd]])
  return (
    <>
      <Svg>
        {DRAWS.map((_, i) => (
          <path key={i} d={fitPath(f, blend(REG[k0][i], REG[k0 + 1][i], w))} fill="none" stroke={FIT} strokeWidth={0.22} opacity={scene * 0.45} />
        ))}
        {bars > 0.002 && (
          <g opacity={bars * scene}>
            <line x1={66} y1={50} x2={93} y2={50} stroke="var(--border)" strokeWidth={0.15} />
            {Array.from(COLUMN_W).map((c, j) => {
              const h = Math.max(-3, Math.min(3, c * 2.8 * shrink))
              return <rect key={j} x={67 + j * 3.7} y={h >= 0 ? 50 - h : 50} width={2.4} height={Math.abs(h)} fill={FIT} stroke="none" />
            })}
          </g>
        )}
      </Svg>
      <T x={63} y={11} size={2.8} anchor="start" o={scene * enter(t, b.reg, 0.4)}>
        损失 = 均方误差
      </T>
      <T x={63} y={15.5} size={2.8} anchor="start" weight={600} color={FIT} o={scene * enter(t, b.addTerm, 0.4)}>
        + 系数 × 权重的平方和
      </T>
      <T x={63} y={21} size={2.6} anchor="start" color={MUTED} o={scene * during(t, b.notFewer, b.twoEnds)} className="tabular">
        特征还是 {BIG_P} 个
      </T>
      <T x={63} y={21} size={2.6} anchor="start" color={MUTED} o={scene * during(t, b.twoEnds, b.names)}>
        贴近数据，也让权重小
      </T>
      <T x={63} y={26} size={3} anchor="start" weight={600} color={FIT} o={scene * enter(t, b.smallW - 0.4, 0.4)} className="tabular">
        系数：{shown === 0 ? "关" : fLambda(shown)}
      </T>
      <Term x={80} y={32} word="正则化" gloss="为了新数据上的误差更小" size={3.6} o={scene * during(t, b.regWord, b.decay)} scale={lerp(0.92, 1, spring(t, b.regWord))} />
      <T x={80} y={38} size={2.4} color={MUTED} o={scene * during(t, b.common, b.decay)}>
        加权重平方和：很常用的一种
      </T>
      <Term x={80} y={31} word="权重衰减" gloss="每一步把权重往零拉一点" size={3.4} o={scene * during(t, b.decayWord, b.tune + 0.8)} scale={lerp(0.92, 1, spring(t, b.decayWord))} />
      <T x={80} y={38} size={2.4} color={MUTED} o={scene * bars}>
        学习率和系数不大时，每步
      </T>
      <T x={80} y={41} size={2.4} color={MUTED} o={scene * bars}>
        先乘略小于 1 的数，再走
      </T>
      <T x={80} y={44} size={2.4} color={MUTED} o={scene * bars}>
        梯度那一步（示意只画乘）
      </T>
      <T x={63} y={33} size={2.8} anchor="start" color={BIAS} o={readout} className="tabular">
        偏差² {fErr(e.bias2)}
      </T>
      <T x={63} y={37.5} size={2.8} anchor="start" color={VAR} o={readout} className="tabular">
        方差 {fErr(e.variance)}
      </T>
      <T x={63} y={43} size={2.6} anchor="start" color={MISS} o={scene * during(t, b.tooBig, b.dd)}>
        太大：曲线被压平
      </T>
      <T x={63} y={48} size={3} anchor="start" weight={600} o={scene * during(t, b.choose, b.dd)}>
        系数也要选
      </T>
    </>
  )
}

// ── 4 双下降 ─────────────────────────────────────────────────────────────────
function ChapterFour({ t, b, f, o }: SceneProps) {
  if (t < b.only - 1 || t > b.todo1 + 0.5) return null
  const peakFit = o * windows(t, [[b.onlyOne - 0.2, b.down - 0.3], [b.why + 1.0, b.infinite]])
  const many = o * during(t, b.infinite - 0.3, b.smaller - 0.2)
  const keepBest = enter(t, b.minSum, 0.6)
  const seq = o * during(t, b.smaller - 0.2, b.study - 0.6)
  const k = Math.min(WHY.length - 1, Math.floor(Math.max(0, t - (b.smaller - 0.2)) / 1.2))
  const card = during(t, b.study - 0.3, b.todo1)
  return (
    <>
      <Svg>
        <Curve f={f} values={WHY[0].curve} color={FIT} o={peakFit} width={0.4} />
        {many > 0.002 && MANY.others.map((m, i) => <path key={i} d={fitPath(f, m.curve)} fill="none" stroke={FIT} strokeWidth={0.3} strokeDasharray="1 0.7" opacity={many * (1 - keepBest)} />)}
        <Curve f={f} values={MANY.best.curve} color={FIT} o={many} width={0.5} />
        <Curve f={f} values={WHY[k].curve} color={FIT} o={seq} width={0.5} />
        <Dots f={f} y={YOURS} o={o * windows(t, [[b.only - 0.4, b.down - 0.3], [b.why + 1.0, b.study - 0.1]])} />
      </Svg>
      <T x={(f.x0 + f.x1) / 2} y={f.yt - 2.6} size={2.6} color={FIT} o={o * during(t, b.onlyOne, b.down - 0.4)} className="tabular">
        你这一批数据的拟合，{WHY[0].p} 个特征
      </T>
      <T x={63} y={13} size={3.4} anchor="start" weight={600} color={FIT} o={many} className="tabular">
        {MANY_P} 个特征
      </T>
      <T x={63} y={18.5} size={2.6} anchor="start" color={MUTED} o={many}>
        不加正则化，都穿过每一个点
      </T>
      <T x={63} y={23} size={2.6} anchor="start" color={MUTED} o={many * (1 - keepBest)}>
        能穿过的权重有无数组
      </T>
      <T x={63} y={23} size={2.6} anchor="start" color={FIT} o={many * keepBest}>
        挑平方和最小的那一组
      </T>
      <T x={63} y={13} size={2.6} anchor="start" color={MUTED} o={seq}>
        你这批数据的权重平方和
      </T>
      {WHY.map((w, i) => (
        <React.Fragment key={w.p}>
          <T x={63} y={19 + i * 5} size={3} anchor="start" color={FIT} weight={i === k ? 600 : 400} o={seq * enter(t, b.smaller - 0.2 + i * 1.2, 0.4)} className="tabular">
            {w.p} 个特征
          </T>
          <T x={95} y={19 + i * 5} size={3} anchor="end" color={FIT} weight={i === k ? 600 : 400} o={seq * enter(t, b.smaller - 0.2 + i * 1.2, 0.4)} className="tabular">
            {fNorm(w.norm2)}
          </T>
        </React.Fragment>
      ))}
      <T x={63} y={36} size={2.6} anchor="start" color={MUTED} o={seq * enter(t, b.calmer, 0.4)}>
        特征越多，曲线越平缓
      </T>
      <T x={63} y={41.5} size={2.6} anchor="start" o={o * during(t, b.fromZero, b.study - 0.6)}>
        这个线性模型不加罚项，
      </T>
      <T x={63} y={45} size={2.6} anchor="start" o={o * during(t, b.fromZero, b.study - 0.6)}>
        权重从零开始，学习率合适、
      </T>
      <T x={63} y={48.5} size={2.6} anchor="start" o={o * during(t, b.lrSmall - 0.2, b.study - 0.6)}>
        跑到收敛，也停在这一组
      </T>
      {/* the 2019 study, left; the chart of this lesson's experiment stays right */}
      <T x={6} y={13} size={3.2} anchor="start" weight={600} o={card}>
        2019 年底的一项研究
      </T>
      <T x={6} y={19} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.netsWord - 0.6, 0.4)}>
        识别图像、做翻译的神经网络上
      </T>
      <T x={6} y={23} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.netsWord - 0.3, 0.4)}>
        也看到了这个峰
      </T>
      <T x={6} y={28} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.labelNoise - 0.2, 0.4)}>
        图像分类对照里弄错一些
      </T>
      <T x={6} y={32} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.labelNoise - 0.2, 0.4)}>
        训练标签，峰更明显
      </T>
      <T x={6} y={37} size={3} anchor="start" weight={600} color={MISS} o={card * enter(t, b.noVerdict - 0.2, 0.4)}>
        深度网络上为什么出现：
      </T>
      <T x={6} y={41.5} size={3} anchor="start" weight={600} color={MISS} o={card * enter(t, b.noVerdict, 0.4)}>
        还没有定论
      </T>
      <T x={6} y={46.5} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.notAlways - 0.2, 0.4)}>
        也不是每次都看得到
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterFive({ t, b }: StageProps) {
  const card = enter(t, b.todo1 + 0.3, 0.6)
  if (card <= 0.002) return null
  return (
    <>
      <T x={6} y={12} size={3.4} anchor="start" weight={600} o={card}>
        下面两个实验
      </T>
      <T x={6} y={19} size={3} anchor="start" weight={600} o={card * enter(t, b.lab1 - 0.3, 0.4)}>
        <span className="tabular" style={{ marginRight: "0.6em" }}>
          1
        </span>
        同一个模型，换二十批数据
      </T>
      <T x={8.6} y={23.5} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.dragP - 0.3, 0.4)}>
        拖动特征数，
      </T>
      <T x={8.6} y={27.5} size={2.6} anchor="start" weight={600} o={card * enter(t, b.seesaw - 0.3, 0.4)}>
        盯住：偏差和方差此消彼长
      </T>
      <T x={6} y={35} size={3} anchor="start" weight={600} o={card * enter(t, b.lab2 - 0.3, 0.4)}>
        <span className="tabular" style={{ marginRight: "0.6em" }}>
          2
        </span>
        把模型一直加大
      </T>
      <T x={8.6} y={39.5} size={2.6} anchor="start" weight={600} o={card * enter(t, b.watchPeak - 0.3, 0.4)}>
        盯住：测试误差的峰
      </T>
      <T x={8.6} y={43.5} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.tuneReg - 0.3, 0.4)}>
        再调正则化系数、换训练点数，
      </T>
      <T x={8.6} y={47.5} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.howMoves - 0.3, 0.4)}>
        看峰怎么变
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "正则化与容量",
  audio,
  timing,
  // the chart at the peak, 双下降 named
  poster: timing.beats.ddWord + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function RegularizationFilm() {
  return <LessonFilm film={film} />
}

