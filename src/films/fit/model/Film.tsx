import * as React from "react"
import { rng } from "@/engine"
import { trace } from "@/lab/colors"
import { N, XS } from "@/widgets/fit/descent"
import { f3 } from "@/widgets/fit/format"
import { B_RANGE, CURVE_GAP, DATASETS, LEARN, LEARNED, PROBE_X, RUNS, START, W_RANGE, curveAt, minimaxLine, predict, type Line } from "@/widgets/fit/model"
import { clipSegment } from "@/widgets/fit/plots"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Draw, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 模型就是带旋钮的函数, 3 min 26 s (draft timing, no voice yet), six chapters. Two things carry the film: a box,
 * the model, which takes an input and gives an output, and the lesson's twelve points with the line through them.
 * The box moves to the top right and its word 「模型」 becomes the formula ŷ = w × x + b; two knobs grow under it;
 * the line on the points follows the knobs, by hand in chapter 2 and by the engine's learning in chapters 3–5.
 *
 * 1 模型：给输入，算出预测
 *   the box in the middle, 前面的字 → 模型 → 下一个字 (the model the reader played with) → the labels turn into
 *   输入 / 输出 → carried by the box, which slides top right while the twelve points spring in on the left → one
 *   point's x and y → an input x = 2 on the axis, a hollow 「?」 above it, 预测 (Term) → the line draws in, 「模型」
 *   steps up above the box and the formula writes itself inside → x = 2 goes up to the line and across: ŷ = 3, the
 *   sum under the box → 函数 (Term).
 * 2 旋钮：参数                carried by the box: two knobs grow out under it
 *   w turns, the line tilts; a step triangle (1 across, w up) rides on the line → w goes negative, the triangle
 *   flips → b turns, the line slides; a dot marks (0, b) → the ghosts of the lines passed through, x = 2 on each:
 *   three predictions → 参数 (Term), the formula pulses (unchanged), the knob values pulse (changed).
 * 3 学习：改参数的值          carried by the line and the knobs, which now turn by themselves
 *   the points pulse → 学习 (Term), 也叫训练 → the engine's 200 steps from A replay on the line and the knobs, a step
 *   counter runs → w −1 → 1.47, b 3.5 → 0.56 → the checklist: points still, formula unchanged, only w and b → what
 *   the next two lessons do, named.
 * 4 学到的只是参数的值        carried by the knobs' numbers
 *   a card of 「如果……就……」 rules slides over the knobs → the formula above is lit, 学之前就写好的 → the card is
 *   struck out → the two numbers, large → the points move to the downward set, the line goes back to A and learns
 *   again; w ends negative → the box grows to hold a field of knobs (示意, the count is said on screen), GPT-3's
 *   175 billion parameters; the field's knobs all turn.
 * 5 式子定了能学成什么样      carried by the box, which shrinks back to the formula, and the points
 *   the points move to the curved set, the line learns from A again and stays straight; a faint parabola shows the
 *   curve → the line tries other places, the farthest point's gap in red with its size → the best it can do in
 *   that sense: three gaps of 1.55 → 学习只在直线里挑；要能弯，换式子.
 * 6 接下来动手做什么          the closing card (fade): the two experiments by their titles on the page, what to do
 *   and what to watch, left; right, a small copy of the points with the line turned by hand, then learning.
 *
 * Every number on screen comes from @/widgets/fit/model and descent, the lesson's data and the engine's runs;
 * film.test.ts checks the ones the narration says. Times come only from beats (b.*).
 */

/** A halo in the page colour, so a label stays legible when a data point passes behind it. */
const HALO = ["-0.15em 0", "0.15em 0", "0 -0.15em", "0 0.15em", "0 0 0.3em"].map((o) => `${o} var(--background)`).join(",")

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the lesson's experiment colours ─────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const DATA = trace.data
const INPUT_C = trace.data
const LINE_C = trace.weights // the line, its knobs, their values
const PRED_C = trace.second // a prediction ŷ
const BAD = trace.error

// ── the model: everything below is computed, nothing typed in ───────────────
const A = START
/** Chapter 1's line: w = 1, b = 1, so x = 2 gives 3. */
const L0: Line = { w: 1, b: 1 }
/** Chapter 2 turns w to 2, then to −1, then b to 3.5: it arrives at A, where learning starts. */
const W2: Line = { w: 2, b: 1 }
const WN: Line = { w: A.w, b: 1 }
const MAIN = LEARNED.main
const DOWN = LEARNED.down
const CURVE = LEARNED.curve
const MINIMAX = minimaxLine(DATASETS.curve.ys)
/** Two other places chapter 5 tries before the minimax line. */
const WANDER: Line[] = [
  { w: 0.9, b: 0.6 },
  { w: -0.7, b: 2.9 },
]
/** The point chapter 1 names. */
const NAMED = 8

const worstOf = (ys: readonly number[], l: Line) => {
  let at = 0
  let gap = -1
  XS.forEach((x, i) => {
    const g = Math.abs(predict(l, x) - ys[i])
    if (g > gap) {
      gap = g
      at = i
    }
  })
  return { at, gap }
}

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  n: N,
  probeX: PROBE_X,
  l0: L0,
  l0Pred: predict(L0, PROBE_X),
  ghostPreds: [L0, W2, A].map((l) => predict(l, PROBE_X)),
  start: A,
  steps: LEARN.steps,
  mainW: MAIN.w.toFixed(2),
  mainB: MAIN.b.toFixed(2),
  downW: DOWN.w.toFixed(2),
  downB: DOWN.b.toFixed(2),
  curveGap: (Math.floor(CURVE_GAP.gap * 100) / 100).toFixed(2),
  minimaxWorst: worstOf(DATASETS.curve.ys, MINIMAX).gap,
  wanderWorst: [CURVE, ...WANDER].map((l) => worstOf(DATASETS.curve.ys, l).gap),
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)
const two = (v: number) => (Math.abs(v) < 5e-3 ? "0.00" : v.toFixed(2).replace("-", "−"))
const lerpLine = (a: Line, c: Line, p: number): Line => ({ w: lerp(a.w, c.w, p), b: lerp(a.b, c.b, p) })

function keyed(t: number, start: Line, keys: { at: number; to: Line; dur: number }[], still: boolean): Line {
  let cur = start
  for (const k of keys) {
    const p = move(t, k.at, k.dur, still)
    if (p > 0) cur = lerpLine(cur, k.to, p)
  }
  return cur
}

/** The step of a learning run replayed between t0 and t1 (the run's own steps, never interpolated). */
function stepAt(t: number, t0: number, t1: number, still: boolean): number {
  const p = still ? (t >= (t0 + t1) / 2 ? 1 : 0) : clamp01((t - t0) / (t1 - t0))
  return Math.round(p * LEARN.steps)
}

/** Seconds the line stands still at start A, on the new points, before it learns again (step 0, w = −1, b = 3.5). */
export const HOLD = 1.0

/** The line through the points at time t, chapters 1–5. */
function lineAt(t: number, b: Beats, still: boolean): Line {
  if (t < b.steps)
    return keyed(
      t,
      L0,
      [
        { at: b.turnW + 0.2, to: W2, dur: 0.9 },
        { at: b.neg - 0.2, to: WN, dur: 1.2 },
        { at: b.turnB + 0.2, to: A, dur: 1.2 },
      ],
      still,
    )
  if (t < b.downPts) return RUNS.main[stepAt(t, b.steps, b.wTo, still)]
  if (t < b.again) return keyed(t, MAIN, [{ at: b.sameStart - 0.3, to: A, dur: 0.8 }], still)
  if (t < b.curvePts) return RUNS.down[stepAt(t, b.again + HOLD, b.wNeg - 0.3, still)]
  if (t < b.turnsAgain) return keyed(t, DOWN, [{ at: b.curvePts + 0.5, to: A, dur: 0.8 }], still)
  if (t < b.anywhere) return RUNS.curve[stepAt(t, b.turnsAgain + HOLD, b.miss - 0.2, still)]
  return keyed(
    t,
    CURVE,
    [
      { at: b.anywhere, to: WANDER[0], dur: 0.8 },
      { at: b.always, to: WANDER[1], dur: 0.8 },
      { at: b.gapNum - 1.0, to: MINIMAX, dur: 0.9 },
    ],
    still,
  )
}

/** The learning step on show (for the counter), or null when nothing is learning. */
function stepShown(t: number, b: Beats, still: boolean): number | null {
  if (t >= b.steps - 0.2 && t < b.road) return stepAt(t, b.steps, b.wTo, still)
  if (t >= b.again - 0.2 && t < b.bigWord) return stepAt(t, b.again + HOLD, b.wNeg - 0.3, still)
  if (t >= b.turnsAgain - 0.2 && t < b.anywhere) return stepAt(t, b.turnsAgain + HOLD, b.miss - 0.2, still)
  return null
}

/** The points' y at time t: the twelve, then the ones sloping down, then the curved ones. */
function ysAt(t: number, b: Beats, still: boolean): number[] {
  const a = move(t, b.downPts - 0.2, 1.2, still)
  const c = move(t, b.curvePts - 0.2, 1.2, still)
  return XS.map((_, i) => {
    let y = lerp(DATASETS.main.ys[i], DATASETS.down.ys[i], a)
    y = lerp(y, DATASETS.curve.ys[i], c)
    return y
  })
}

// ── the points: where they sit on the stage ──────────────────────────────────
interface Frame {
  x0: number
  x1: number
  /** stage y of data y = −1 and of data y = 6 */
  yb: number
  yt: number
}
const BIG: Frame = { x0: 7, x1: 49, yb: 48, yt: 9 }
const SMALL: Frame = { x0: 58, x1: 94, yb: 46, yt: 13 }
const DX: [number, number] = [0, 3.2]
const DY: [number, number] = [-1, 6]
const sxOf = (f: Frame) => (x: number) => f.x0 + ((x - DX[0]) / (DX[1] - DX[0])) * (f.x1 - f.x0)
const syOf = (f: Frame) => (y: number) => f.yb - ((y - DY[0]) / (DY[1] - DY[0])) * (f.yb - f.yt)

function linePath(f: Frame, l: Line): string {
  const c = clipSegment(DX[0], predict(l, DX[0]), DX[1], predict(l, DX[1]), { left: DX[0], right: DX[1], top: DY[0], bottom: DY[1] })
  if (!c) return ""
  const sx = sxOf(f)
  const sy = syOf(f)
  return `M${fx(sx(c[0]))} ${fx(sy(c[1]))}L${fx(sx(c[2]))} ${fx(sy(c[3]))}`
}
const inY = (y: number) => y >= DY[0] && y <= DY[1]

// ── small parts ──────────────────────────────────────────────────────────────
function Dot({ x, y, r = 0.9, color, o = 1, hollow }: { x: number; y: number; r?: number; color: string; o?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.3 : 0.2} opacity={o} />
}

/** A knob: a dial with a pointer, `a` radians clockwise from straight up. */
function Knob({ x, y, r, a, o = 1, glow = 0 }: { x: number; y: number; r: number; a: number; o?: number; glow?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={glow > 0.01 ? LINE_C : FG} strokeWidth={Math.max(0.12, r * 0.05) + 0.3 * glow} />
      <path d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * r * 0.78)} ${fx(y - Math.cos(a) * r * 0.78)}`} stroke={LINE_C} strokeWidth={Math.max(0.15, r * 0.12)} strokeLinecap="round" />
    </g>
  )
}
const knobAngle = (v: number, lo: number, hi: number) => -2.36 + ((v - lo) / (hi - lo)) * 4.72

// ── the box: where it sits ───────────────────────────────────────────────────
interface Box {
  cx: number
  cy: number
  w: number
  h: number
}
const BOX_MID: Box = { cx: 50, cy: 26, w: 30, h: 12 }
const BOX_TOP: Box = { cx: 75, cy: 14, w: 26, h: 8 }
const BOX_BIG: Box = { cx: 50, cy: 28.5, w: 84, h: 33 }
const lerpBox = (a: Box, c: Box, p: number): Box => ({ cx: lerp(a.cx, c.cx, p), cy: lerp(a.cy, c.cy, p), w: lerp(a.w, c.w, p), h: lerp(a.h, c.h, p) })

function boxAt(t: number, b: Beats, still: boolean): Box {
  let box = lerpBox(BOX_MID, BOX_TOP, move(t, b.simplest, 1.2, still))
  const grow = move(t, b.bigWord, 1.2, still)
  if (grow > 0) box = lerpBox(box, BOX_BIG, grow)
  const back = move(t, b.fixed - 0.3, 1.2, still)
  if (back > 0) box = lerpBox(box, BOX_TOP, back)
  return box
}

const KNOBS = [
  { x: 68, y: 29, label: "w" },
  { x: 82, y: 29, label: "b" },
]
const KR = 4.6

// ── the stage ────────────────────────────────────────────────────────────────
interface Now {
  line: Line
  ys: number[]
  box: Box
}

function Stage({ t, b, still }: StageProps) {
  const now: Now = { line: lineAt(t, b, still), ys: ysAt(t, b, still), box: boxAt(t, b, still) }
  return (
    <>
      <Points t={t} b={b} still={still} now={now} />
      <Machine t={t} b={b} still={still} now={now} />
      <Knobs t={t} b={b} still={still} now={now} />
      <ChapterOne t={t} b={b} still={still} now={now} />
      <ChapterTwo t={t} b={b} still={still} now={now} />
      <ChapterThree t={t} b={b} still={still} now={now} />
      <ChapterFour t={t} b={b} still={still} now={now} />
      <ChapterFive t={t} b={b} still={still} now={now} />
      <ChapterSix t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface SceneProps extends StageProps {
  now: Now
}

// ── the points and the line, chapters 1–5 ────────────────────────────────────
/** How visible the points are: in at 十二个点, dimmed while the big model fills the stage, out for the closing card. */
const pointsShown = (t: number, b: Beats) => enter(t, b.twelve - 0.6, 0.6) * (1 - 0.85 * during(t, b.bigWord + 0.2, b.fixed - 0.4, 0.8, 0.8)) * (1 - enter(t, b.todo1 - 0.3, 0.5))

function Points({ t, b, still, now }: SceneProps) {
  const shown = pointsShown(t, b)
  if (shown <= 0.002) return null
  const f = BIG
  const sx = sxOf(f)
  const sy = syOf(f)
  const lineDraw = move(t, b.lineWord - 0.2, 0.9, still)
  const look = pulse(t, b.lookPts - 0.1, 1.2) + pulse(t, b.ptsStill - 0.1, 1.2)
  return (
    <>
      <Svg>
        <g opacity={shown}>
          <path d={`M${fx(f.x0)} ${fx(f.yt)}V${fx(f.yb)}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={`M${fx(f.x0)} ${fx(sy(0))}H${fx(f.x1)}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={linePath(f, now.line)} stroke={LINE_C} strokeWidth={0.45} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - lineDraw} opacity={lineDraw > 0.001 ? 1 : 0} />
          {XS.map((x, i) => (
            <Dot key={i} x={sx(x)} y={sy(now.ys[i])} r={0.75 + 0.3 * Math.min(1, look)} color={DATA} o={enter(t, b.twelve - 0.6 + i * 0.07, 0.4)} />
          ))}
        </g>
      </Svg>
      <T x={f.x0 + 1.4} y={f.yt + 0.6} size={2.4} font="var" color={MUTED} o={shown}>
        y
      </T>
      <T x={f.x1} y={sy(0) + 2.2} size={2.4} font="var" anchor="end" color={MUTED} o={shown}>
        x
      </T>
    </>
  )
}

// ── the box: the model ───────────────────────────────────────────────────────
function Machine({ t, b, still, now }: SceneProps) {
  const o = enter(t, b.played - 0.3, 0.5) * (1 - enter(t, b.todo1 - 0.3, 0.5))
  if (o <= 0.002) return null
  const { cx, cy, w, h } = now.box
  const big = move(t, b.bigWord, 1.2, still) * (1 - move(t, b.fixed - 0.3, 1.2, still))
  const mid = 1 - move(t, b.simplest, 1.2, still)
  // arrows in and out, scaled with the box
  const arrow = Math.max(4, w * 0.2) * (1 - big)
  const inX0 = cx - w / 2 - 1 - arrow
  const outX1 = cx + w / 2 + 1 + arrow
  const inO = enter(t, b.inWord - 0.2, 0.4) * (1 - big)
  const outO = enter(t, b.outWord - 0.2, 0.4) * (1 - big)
  const formulaO = enter(t, b.formula - 0.1, 0.4) * (1 - enter(t, b.bigWord, 0.6)) + enter(t, b.fixed + 0.6, 0.6) * (t > b.fixed ? 1 : 0)
  const wordInside = 1 - enter(t, b.formula - 0.3, 0.4)
  const lit = pulse(t, b.same - 0.1, 1.2) + pulse(t, b.formulaStill - 0.1, 1.2) + pulse(t, b.before - 0.1, 1.4) + pulse(t, b.stillFormula - 0.1, 1.2) + pulse(t, b.fixed + 0.8, 1.2)
  const wPulse = pulse(t, b.wb - 0.1, 1.2)
  const size = lerp(3.0, 3.6, mid)
  // labels: 前面的字 / 下一个字 → 输入 / 输出 → x / ŷ
  const phase1 = enter(t, b.input - 0.4, 0.4)
  const phase2 = enter(t, b.simplest + 0.6, 0.4)
  const lbl = (a: number) => a * (1 - big)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={fx(cx - w / 2)} y={fx(cy - h / 2)} width={fx(w)} height={fx(h)} rx={1.2} fill="var(--background)" stroke={lit > 0.01 ? LINE_C : FG} strokeWidth={0.3 + 0.35 * Math.min(1, lit)} />
          <path d={`M${fx(inX0)} ${fx(cy)}H${fx(cx - w / 2 - 0.6)}`} stroke={INPUT_C} strokeWidth={0.35} opacity={inO} />
          <path d={`M${fx(cx - w / 2 - 1.6)} ${fx(cy - 0.8)}L${fx(cx - w / 2 - 0.5)} ${fx(cy)}L${fx(cx - w / 2 - 1.6)} ${fx(cy + 0.8)}`} stroke={INPUT_C} strokeWidth={0.35} opacity={inO} />
          <path d={`M${fx(cx + w / 2 + 0.6)} ${fx(cy)}H${fx(outX1)}`} stroke={PRED_C} strokeWidth={0.35} opacity={outO} />
          <path d={`M${fx(outX1 - 1.1)} ${fx(cy - 0.8)}L${fx(outX1)} ${fx(cy)}L${fx(outX1 - 1.1)} ${fx(cy + 0.8)}`} stroke={PRED_C} strokeWidth={0.35} opacity={outO} />
        </g>
      </Svg>
      {/* inside: the word, then the formula */}
      <T x={cx} y={cy} size={size} weight={600} o={o * wordInside}>
        模型
      </T>
      <T x={cx} y={cy - h / 2 - 1.8} size={2.4} color={MUTED} o={o * (1 - wordInside) * (1 - big)}>
        模型
      </T>
      <T x={cx} y={cy} size={3.2} font="var" o={o * formulaO * (1 - big)} className="tabular">
        <span style={{ color: PRED_C }}>ŷ</span> =<span style={{ opacity: enter(t, b.wx - 0.1, 0.3), color: LINE_C, fontWeight: 400 + Math.round(wPulse) * 200, marginLeft: "0.3em" }}>w</span>
        <span style={{ opacity: enter(t, b.wx - 0.1, 0.3) }}> × </span>
        <span style={{ opacity: enter(t, b.wx - 0.1, 0.3), color: INPUT_C }}>x</span>
        <span style={{ opacity: enter(t, b.plusB - 0.1, 0.3) }}> + </span>
        <span style={{ opacity: enter(t, b.plusB - 0.1, 0.3), color: LINE_C, fontWeight: 400 + Math.round(wPulse) * 200 }}>b</span>
      </T>
      {/* outside: what goes in and what comes out */}
      <T x={inX0 - 1} y={cy} size={2.8} anchor="end" color={MUTED} o={o * inO * lbl(1 - phase1)}>
        前面的字
      </T>
      <T x={outX1 + 1} y={cy} size={2.8} anchor="start" color={MUTED} o={o * outO * lbl(1 - phase1)}>
        下一个字的概率
      </T>
      <T x={inX0 - 1} y={cy} size={2.8} anchor="end" color={INPUT_C} weight={600} o={o * inO * lbl(phase1 * (1 - phase2))}>
        输入
      </T>
      <T x={outX1 + 1} y={cy} size={2.8} anchor="start" color={PRED_C} weight={600} o={o * outO * lbl(phase1 * (1 - phase2))}>
        输出
      </T>
      <T x={inX0 - 0.8} y={cy} size={2.8} anchor="end" font="var" color={INPUT_C} o={o * inO * lbl(phase2)}>
        x
      </T>
      <T x={outX1 + 0.8} y={cy} size={2.8} anchor="start" font="var" color={PRED_C} o={o * outO * lbl(phase2)}>
        ŷ
      </T>
    </>
  )
}

// ── the knobs, chapters 2–5 ──────────────────────────────────────────────────
function Knobs({ t, b, now }: SceneProps) {
  const away = during(t, b.bigWord, b.fixed + 0.2, 0.6, 0.8)
  const under = during(t, b.think - 0.4, b.all - 0.4, 0.5, 0.5)
  const o = enter(t, b.twoKnobs - 0.4, 0.5) * (1 - enter(t, b.todo1 - 0.3, 0.5)) * (1 - away) * (1 - under)
  if (o <= 0.002) return null
  const { line } = now
  const grow = clamp01(spring(t, b.twoKnobs - 0.4))
  const angles = [knobAngle(line.w, W_RANGE.min, W_RANGE.max), knobAngle(line.b, B_RANGE.min, B_RANGE.max)]
  const glow = [pulse(t, b.turnW, 1.4) + pulse(t, b.paramVals - 0.1, 1.2) + pulse(t, b.onlyTwo - 0.1, 1.4), pulse(t, b.turnB, 1.4) + pulse(t, b.paramVals - 0.1, 1.2) + pulse(t, b.onlyTwo - 0.1, 1.4)]
  // the values under the knobs: small, then large once they are 「学到的全部」
  const bigNums = during(t, b.twoNums - 0.2, b.bigWord, 0.4, 0.4)
  const values = [line.w, line.b]
  const n = [pulse(t, b.n1 - 0.1, 1.2) + pulse(t, b.wNeg - 0.1, 1.2), pulse(t, b.n2 - 0.1, 1.2)]
  return (
    <>
      <Svg>
        {KNOBS.map((k, i) => (
          <Knob key={k.label} x={k.x} y={k.y} r={KR * grow} a={angles[i]} o={o} glow={Math.min(1, glow[i])} />
        ))}
      </Svg>
      {KNOBS.map((k, i) => (
        <React.Fragment key={k.label}>
          <T x={k.x - KR - 1.2} y={k.y} size={3} font="var" anchor="end" color={LINE_C} o={o}>
            {k.label}
          </T>
          <T x={k.x} y={k.y + KR + 3} size={lerp(2.6, 3.4, bigNums)} weight={bigNums > 0.5 ? 600 : 400} color={LINE_C} o={o * enter(t, b.twoKnobs, 0.4)} className="tabular" scale={1 + 0.25 * Math.min(1, n[i])}>
            {two(values[i])}
          </T>
        </React.Fragment>
      ))}
    </>
  )
}

// ── 1 模型：给输入，算出预测 ─────────────────────────────────────────────────
function ChapterOne({ t, b, still, now }: SceneProps) {
  if (t > b.knobs + 1) return null
  const f = BIG
  const sx = sxOf(f)
  const sy = syOf(f)
  const out = 1 - enter(t, b.knobs - 0.3, 0.5)
  const px = sx(PROBE_X)
  const y0 = sy(0)
  const yhat = predict(now.line, PROBE_X)
  const up = move(t, b.xTwo, 0.8, still)
  const across = move(t, b.compute - 0.4, 0.7, still)
  const named = { x: sx(XS[NAMED]), y: sy(now.ys[NAMED]) }
  const guessO = during(t, b.guess - 0.2, b.lineWord + 0.4)
  // before there is a line the guess has no height yet: it drifts up and down, and lands only once the formula is worked out
  // (kept low, under the points at x ≈ 2, so the marker never lands on a blue dot)
  const guessY = still ? 1.4 : 1.4 + 0.8 * Math.sin((t - b.guess) * 2.4)
  return (
    <>
      <Svg>
        <g opacity={out}>
          {/* one point named */}
          <circle cx={named.x} cy={named.y} r={1.6} stroke={DATA} strokeWidth={0.25} opacity={during(t, b.xy - 0.2, b.giveX)} />
          {/* the input on the axis */}
          <Dot x={px} y={y0} r={0.85} color={INPUT_C} hollow o={enter(t, b.giveX - 0.2, 0.4)} />
          {/* a guess, before there is a line */}
          <circle cx={px} cy={sy(guessY)} r={1.2} stroke={PRED_C} strokeWidth={0.3} strokeDasharray="0.5 0.4" opacity={guessO} />
          {/* x = 2 up to the line and across */}
          <Draw d={`M${fx(px)} ${fx(y0)}L${fx(px)} ${fx(sy(yhat))}`} p={up} stroke={INPUT_C} strokeWidth={0.3} strokeDasharray="0.7 0.5" />
          <Draw d={`M${fx(px)} ${fx(sy(yhat))}L${fx(f.x0)} ${fx(sy(yhat))}`} p={across} stroke={PRED_C} strokeWidth={0.3} strokeDasharray="0.7 0.5" />
          <Dot x={px} y={sy(yhat)} r={0.95} color={PRED_C} o={enter(t, b.compute - 0.5, 0.3)} />
        </g>
      </Svg>
      <T x={named.x - 2.2} y={named.y - 2.6} size={2.4} anchor="end" color={DATA} o={during(t, b.xy - 0.1, b.giveX) * out} className="tabular">
        这个点：x = {XS[NAMED].toFixed(2)}，y = {DATASETS.main.ys[NAMED].toFixed(2)}
      </T>
      <T x={px} y={y0 + 2.6} size={2.4} color={INPUT_C} o={enter(t, b.giveX, 0.4) * out} className="tabular">
        x = {PROBE_X}
      </T>
      <T x={px + 1.8} y={sy(guessY)} size={2.6} weight={600} anchor="start" color={PRED_C} o={guessO * out}>
        ŷ = ?
      </T>
      <Term x={75} y={45} word="预测" gloss="对 y 的猜测，写成 ŷ，读作 y 帽" color={PRED_C} o={during(t, b.predWord, b.xTwo - 0.2) * out} scale={lerp(1.15, 1, spring(t, b.predWord))} />
      <T x={f.x0 + 1.6} y={sy(yhat) - 1.8} size={2.6} weight={600} anchor="start" color={PRED_C} o={enter(t, b.compute - 0.2, 0.4) * out} className="tabular">
        {f3(yhat).replace(/\.?0+$/, "")}
      </T>
      <T x={75} y={22.5} size={2.8} o={enter(t, b.compute - 0.3, 0.4) * out} className="tabular">
        <span style={{ color: PRED_C }}>ŷ</span> = <span style={{ color: LINE_C }}>{L0.w}</span> × <span style={{ color: INPUT_C }}>{PROBE_X}</span> + <span style={{ color: LINE_C }}>{L0.b}</span> = <span style={{ color: PRED_C, fontWeight: 600 }}>{FILM_NUMBERS.l0Pred}</span>
      </T>
      <Term x={75} y={45} word="函数" gloss="旋钮定下，每个输入只对应一个输出" o={during(t, b.funcTerm - 2.4, b.knobs) * out} scale={lerp(1.15, 1, spring(t, b.funcTerm - 2.4))} />
    </>
  )
}

// ── 2 旋钮：参数 ─────────────────────────────────────────────────────────────
function ChapterTwo({ t, b, now }: SceneProps) {
  if (t < b.knobs - 0.5 || t > b.learn + 1) return null
  const f = BIG
  const sx = sxOf(f)
  const sy = syOf(f)
  const out = 1 - enter(t, b.learn - 0.3, 0.5)
  const { line } = now
  // the step triangle on the line: one across from x = 1, w up
  const triO = during(t, b.perOne - 0.3, b.turnB, 0.4, 0.4)
  const t0 = { x: sx(1), y: sy(predict(line, 1)) }
  const t1 = { x: sx(2), y: sy(predict(line, 1)) }
  const t2 = { x: sx(2), y: sy(predict(line, 2)) }
  // (0, b)
  const bO = during(t, b.atZero - 0.2, b.positions, 0.4, 0.4)
  const by = sy(line.b)
  // the ghosts and their predictions at x = 2
  const ghosts = [L0, W2]
  const ghostO = during(t, b.positions - 0.2, b.paramWord, 0.4, 0.5)
  const probeO = during(t, b.sameX - 0.3, b.paramWord, 0.4, 0.5)
  const preds = [...ghosts, line].map((l) => predict(l, PROBE_X))
  return (
    <>
      <Svg>
        <g opacity={out}>
          {ghosts.map((g, i) => (
            <path key={i} d={linePath(f, g)} stroke={LINE_C} strokeWidth={0.25} strokeDasharray="0.8 0.7" opacity={0.6 * ghostO} />
          ))}
          <path d={`M${fx(t0.x)} ${fx(t0.y)}H${fx(t1.x)}V${fx(t2.y)}`} stroke={FG} strokeWidth={0.3} opacity={triO} />
          <path d={`M${fx(sx(PROBE_X))} ${fx(sy(0))}V${fx(sy(Math.max(...preds.filter(inY))))}`} stroke={INPUT_C} strokeWidth={0.3} strokeDasharray="0.7 0.5" opacity={probeO} />
          {preds.map((p, i) => (inY(p) ? <Dot key={i} x={sx(PROBE_X)} y={sy(p)} r={0.85} color={PRED_C} o={probeO * enter(t, b.diffPred - 0.2 + i * 0.25, 0.3)} /> : null))}
          <Dot x={sx(0)} y={by} r={1} color={LINE_C} o={bO} />
        </g>
      </Svg>
      <T x={(t0.x + t1.x) / 2 + 1} y={t0.y + (t2.y < t0.y ? 4.4 : -2.0)} size={2.4} o={triO * out} className="tabular">
        <span style={{ textShadow: HALO }}>1</span>
      </T>
      {/* w sits inside the triangle, by the right angle, so no data point can crowd it */}
      <T x={t1.x - 1.2} y={t0.y + (t2.y < t0.y ? -3.2 : 3.2)} size={2.6} font="var" anchor="end" color={LINE_C} o={triO * out}>
        w
      </T>
      <T x={75} y={45.5} size={2.8} weight={600} o={during(t, b.perOne, b.turnB - 0.2) * out}>
        x 增加 1，预测就变化 <span style={{ color: LINE_C }}>w</span>
      </T>
      <T x={75} y={50} size={2.6} o={during(t, b.neg - 1.0, b.turnB - 0.2) * out}>
        <span style={{ color: LINE_C }}>w</span> 为正往上斜，为负往下斜
      </T>
      <T x={75} y={45.5} size={2.8} weight={600} o={during(t, b.slide - 0.3, b.positions - 0.2) * out}>
        拧 <span style={{ color: LINE_C }}>b</span>：整条线上下平移
      </T>
      <T x={sx(0) + 2} y={by - 2.2} size={2.4} anchor="start" color={LINE_C} o={bO * out}>
        b = x 为 0 时的预测
      </T>
      {preds.map((p, i) =>
        inY(p) ? (
          <T key={i} x={sx(PROBE_X) + 1.6} y={sy(p)} size={2.4} anchor="start" weight={600} color={PRED_C} o={probeO * enter(t, b.diffPred - 0.2 + i * 0.25, 0.3) * out} className="tabular">
            {f3(p).replace(/\.?0+$/, "")}
          </T>
        ) : null,
      )}
      <T x={75} y={45.5} size={2.6} o={during(t, b.lines - 0.2, b.paramWord - 0.2) * out}>
        不同的旋钮位置：不同的直线
      </T>
      <T x={75} y={50} size={2.6} o={during(t, b.diffPred - 0.2, b.paramWord - 0.2) * out}>
        同一个 <span style={{ color: INPUT_C }}>x = {PROBE_X}</span>，不同的<span style={{ color: PRED_C }}>预测</span>
      </T>
      <Term x={75} y={45} word="参数" gloss="式子里能拧的数：旋钮" color={LINE_C} o={during(t, b.paramWord, b.learn - 0.3) * out} scale={lerp(1.15, 1, spring(t, b.paramWord))} />
      <T x={75} y={21.6} size={2.4} weight={600} o={during(t, b.same - 0.1, b.learn - 0.3) * out}>
        式子：一直没变
      </T>
    </>
  )
}

// ── 3 学习：改参数的值 ───────────────────────────────────────────────────────
function ChapterThree({ t, b, still }: SceneProps) {
  if (t < b.learn - 0.5 || t > b.myth + 1) return null
  const out = 1 - enter(t, b.myth - 0.3, 0.5)
  const k = stepShown(t, b, still)
  const listO = (at: number) => during(t, at - 0.1, b.howTurn - 0.2, 0.4, 0.4) * out
  return (
    <>
      <Term x={75} y={45} word="学习" color={LINE_C} o={during(t, b.learnWord - 0.1, b.machine - 0.2) * out} scale={lerp(1.15, 1, spring(t, b.learnWord))} />
      <T x={75} y={49.6} size={2.6} color={MUTED} o={during(t, b.trainWord - 0.1, b.machine - 0.2) * out}>
        也叫训练
      </T>
      <T x={75} y={45} size={2.8} weight={600} o={during(t, b.which, b.close - 0.5, 0.45, 0.3) * out}>
        哪条直线好？<span style={{ color: DATA, opacity: enter(t, b.lookPts - 0.1, 0.4) }}>拿这些点来比</span>
      </T>
      <T x={75} y={45} size={2.6} o={during(t, b.close - 0.2, b.learnWord - 0.2) * out}>
        整批点的误差，合成一个分数
      </T>
      <T x={75} y={49.4} size={2.6} o={during(t, b.close + 0.6, b.learnWord - 0.2) * out}>
        拧旋钮，把分数降下来
      </T>
      <T x={75} y={21.8} size={2.4} color={MUTED} o={during(t, b.machine, b.road) * out}>
        机器来拧
      </T>
      <T x={75} y={43.5} size={2.6} color={MUTED} o={(k !== null && t < b.road ? 1 : 0) * enter(t, b.steps - 0.3, 0.3) * out} className="tabular">
        第 {k ?? 0} 步
      </T>
      <T x={75} y={47.4} size={2.8} weight={600} o={during(t, b.wFrom - 0.1, b.road) * out} className="tabular">
        <span style={{ color: LINE_C }}>w</span>：{two(START.w)} → <span style={{ opacity: enter(t, b.wTo - 0.1, 0.3) }}>{FILM_NUMBERS.mainW}</span>
      </T>
      <T x={75} y={51.2} size={2.8} weight={600} o={during(t, b.bFrom - 0.1, b.road) * out} className="tabular">
        <span style={{ color: LINE_C }}>b</span>：{two(START.b)} → <span style={{ opacity: enter(t, b.bTo - 0.1, 0.3) }}>{FILM_NUMBERS.mainB}</span>
      </T>
      <T x={75} y={43.4} size={2.6} o={listO(b.ptsStill)}>
        <span style={{ color: DATA }}>点</span>：一个没动
      </T>
      <T x={75} y={47.3} size={2.6} o={listO(b.formulaStill)}>
        式子：一个字没改
      </T>
      <T x={75} y={51.2} size={2.8} weight={600} o={listO(b.onlyTwo)}>
        这里变的：只有 <span style={{ color: LINE_C }}>w</span> 和 <span style={{ color: LINE_C }}>b</span> 的值
      </T>
      <T x={75} y={43.4} size={2.6} weight={600} o={during(t, b.howTurn - 0.1, b.myth - 0.3) * out}>
        每一步往哪边拧：后面两节
      </T>
      <T x={75} y={47.3} size={2.6} o={during(t, b.oneNum - 0.2, b.myth - 0.3) * out}>
        先把错了多少变成一个分数
      </T>
      <T x={75} y={51.2} size={2.6} o={during(t, b.smaller - 0.2, b.myth - 0.3) * out}>
        再把分数降下来
      </T>
      <T x={75} y={54.4} size={2.0} color={FAINT} o={during(t, b.wTo - 0.1, b.road) * out}>
        屏幕上取两位小数；计算用的位数更多
      </T>
    </>
  )
}

// ── 4 学到的只是参数的值 ─────────────────────────────────────────────────────
/** The big model's knobs: a field of small dials (not to scale: the count is on screen). */
const FIELD = (() => {
  const r = rng(5)
  const cols = 22
  const rows = 8
  const out: { x: number; y: number; a: number; col: number }[] = []
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) out.push({ x: 13 + i * 3.5, y: 15.5 + j * 3.5, a: r.uniform(-2.3, 2.3), col: i })
  return out
})()
export const FIELD_COUNT = FIELD.length

function ChapterFour({ t, b, still, now }: SceneProps) {
  if (t < b.myth - 0.5 || t > b.shape + 1.5) return null
  const k = stepShown(t, b, still)
  const card = during(t, b.think - 0.2, b.all - 0.9, 0.5, 0.5)
  const slide = move(t, b.think - 0.2, 0.8, still)
  const strike = move(t, b.noAdd - 0.1, 0.6, still)
  const bigO = during(t, b.bigWord + 0.4, b.fixed - 0.2, 0.6, 0.6)
  const fieldAt = b.bigWord + 0.7
  const { box } = now
  const turn = move(t, b.trainVals, 1.6, still)
  const cardX = lerp(60, 55.5, slide)
  return (
    <>
      <Svg>
        {/* the rules card */}
        <g opacity={card}>
          <rect x={fx(cardX)} y={23} width={41} height={25} rx={1} fill="var(--background)" stroke={BAD} strokeWidth={0.25} strokeDasharray="0.9 0.6" />
          <path d={`M${fx(cardX + 2)} 25L${fx(cardX + 2 + 37 * strike)} ${fx(25 + 21 * strike)}M${fx(cardX + 39)} 25L${fx(cardX + 39 - 37 * strike)} ${fx(25 + 21 * strike)}`} stroke={BAD} strokeWidth={0.4} opacity={strike > 0.01 ? 1 : 0} />
        </g>
        {/* the big model's field of knobs */}
        {FIELD.map((d, i) => {
          const o = bigO * enter(t, fieldAt + d.col * 0.08, 0.3)
          if (o <= 0.002) return null
          const a = d.a + turn * 1.4 * Math.sin(i * 1.7)
          return (
            <g key={i} opacity={o}>
              <circle cx={d.x} cy={d.y} r={1.25} fill="var(--background)" stroke={FG} strokeWidth={0.12} />
              <path d={`M${fx(d.x)} ${fx(d.y)}L${fx(d.x + Math.sin(a) * 0.95)} ${fx(d.y - Math.cos(a) * 0.95)}`} stroke={LINE_C} strokeWidth={0.22} strokeLinecap="round" />
            </g>
          )
        })}
      </Svg>
      <T x={cardX + 20.5} y={27.2} size={2.6} color={MUTED} o={card}>
        学会了，里面多了……
      </T>
      <T x={cardX + 20.5} y={31.4} size={2.8} weight={600} color={BAD} o={card * enter(t, b.rules - 0.2, 0.4)}>
        一条条写好的规则？
      </T>
      {[0, 1, 2].map((i) => (
        <T key={i} x={cardX + 20.5} y={36.4 + i * 3.9} size={2.6} color={MUTED} o={card * enter(t, b.rules + i * 0.25, 0.4)}>
          如果……，就……
        </T>
      ))}
      <T x={75} y={41.2} size={2.4} color={MUTED} o={(k !== null && t >= b.again - 0.2 && t < b.bigWord - 0.2 ? 1 : 0) * enter(t, b.again - 0.2, 0.3)} className="tabular">
        第 {k ?? 0} 步
      </T>
      <T x={75} y={21.6} size={2.4} weight={600} o={during(t, b.before - 0.1, b.notChanged - 0.2)}>
        式子：学之前就写好了
      </T>
      <T x={75} y={21.6} size={2.4} weight={600} o={during(t, b.notChanged - 0.1, b.all - 0.3)}>
        学习没有改它，也没往里加规则
      </T>
      <T x={75} y={48} size={2.8} weight={600} o={during(t, b.all - 0.1, b.downPts - 0.2)}>
        学到的全部：两个数
      </T>
      <T x={75} y={45.8} size={2.6} o={during(t, b.downPts - 0.2, b.bigWord - 0.2)}>
        换成往下斜的点，从起点 A 再学
      </T>
      <T x={75} y={50} size={2.6} o={during(t, b.stillFormula - 0.1, b.bigWord - 0.2)}>
        式子还是那一个
      </T>
      <T x={75} y={21.6} size={2.4} color={MUTED} o={during(t, b.downPts - 0.2, b.bigWord - 0.2)} className="tabular">
        前一批向上斜的点：w = {FILM_NUMBERS.mainW}，b = {FILM_NUMBERS.mainB}
      </T>
      <T x={box.cx} y={box.cy - box.h / 2 - 2.2} size={2.6} weight={600} o={during(t, b.bigWord + 0.5, b.fixed - 0.4)}>
        GPT-3：<span style={{ opacity: enter(t, b.calc - 0.2, 0.4) }}>一个写好的计算</span>
        <span style={{ opacity: enter(t, b.many - 0.2, 0.4) }}>，加上很多参数</span>
      </T>
      <T x={50} y={51.4} size={3.4} weight={600} o={during(t, b.year - 0.1, b.fixed - 0.4)} className="tabular">
        2020 年的论文：<span style={{ color: LINE_C, opacity: enter(t, b.count - 0.1, 0.3) }}>1750 亿个可训练参数</span>
      </T>
      <T x={91} y={47.6} size={2.4} anchor="end" color={FAINT} o={bigO} className="tabular">
        示意：这里只画了 {FIELD_COUNT} 个
      </T>
      <T x={9.5} y={47.6} size={2.6} anchor="start" color={LINE_C} weight={600} o={during(t, b.trainVals - 0.1, b.fixed - 0.4)}>
        训练改动的：这些参数的值
      </T>
    </>
  )
}

// ── 5 式子定了能学成什么样 ───────────────────────────────────────────────────
function ChapterFive({ t, b, still, now }: SceneProps) {
  if (t < b.shape - 0.5 || t > b.todo1 + 1) return null
  const k = stepShown(t, b, still)
  const f = BIG
  const sx = sxOf(f)
  const sy = syOf(f)
  const out = 1 - enter(t, b.todo1 - 0.3, 0.5)
  const curveO = during(t, b.stillStraight - 0.3, b.todo1 - 0.3, 0.6, 0.5) * 0.7
  const curve = Array.from({ length: 41 }, (_, i) => DX[0] + ((DX[1] - DX[0]) * i) / 40)
    .map((x, i) => `${i ? "L" : "M"}${fx(sx(x))} ${fx(sy(curveAt(x)))}`)
    .join("")
  // the farthest point from the line, in red, while the line tries places
  const gapO = during(t, b.miss - 0.1, b.pick - 0.5, 0.4, 0.5)
  const ys = DATASETS.curve.ys
  const worst = worstOf(ys, now.line)
  const settled = enter(t, b.gapNum - 0.1, 0.4)
  // the readout is only for a line that has stopped: hide it while the line is on its way to the next place
  const resting = [b.anywhere, b.always, b.gapNum - 1.0].some((m) => t >= m && t < m + 1.0) ? 0 : 1
  const shownGaps = XS.map((x, i) => ({ i, g: Math.abs(predict(now.line, x) - ys[i]) })).filter(({ i, g }) => i === worst.at || (settled > 0 && g > worst.gap - 1e-6))
  return (
    <>
      <Svg>
        <g opacity={out}>
          <path d={curve} stroke={MUTED} strokeWidth={0.25} strokeDasharray="0.6 0.6" opacity={curveO} />
          {shownGaps.map(({ i }) => {
            const c = clipSegment(sx(XS[i]), sy(ys[i]), sx(XS[i]), sy(predict(now.line, XS[i])), { left: f.x0, right: f.x1, top: f.yt, bottom: f.yb })
            return c ? <path key={i} d={`M${fx(c[0])} ${fx(c[1])}L${fx(c[2])} ${fx(c[3])}`} stroke={BAD} strokeWidth={0.5} opacity={gapO} /> : null
          })}
        </g>
      </Svg>
      <T x={sx(1.5)} y={sy(curveAt(1.5)) + 3} size={2.4} color={MUTED} o={curveO * out}>
        点是弯的
      </T>
      <T x={75} y={45.5} size={2.6} o={during(t, b.canBe - 0.2, b.curvePts - 0.2)}>
        式子定下了：能学成什么样
      </T>
      <T x={75} y={45.5} size={2.6} o={during(t, b.curvePts - 0.1, b.however - 0.2)}>
        换成弯的点，从起点 A 再学
      </T>
      <T x={75} y={41.2} size={2.4} color={MUTED} o={(k !== null && t >= b.turnsAgain - 0.2 && t < b.stillStraight - 0.1 ? 1 : 0) * enter(t, b.turnsAgain - 0.2, 0.3)} className="tabular">
        第 {k ?? 0} 步
      </T>
      <T x={75} y={43.4} size={2.8} weight={600} o={during(t, b.stillStraight - 0.1, b.anywhere - 0.2)}>
        直线还是直的
      </T>
      <T x={75} y={47.3} size={2.8} weight={600} color={BAD} o={during(t, b.miss - 0.1, b.anywhere - 0.2)}>
        贴不上这些点
      </T>
      {/* the gap shown always belongs to the line on screen, and the label says which line that is */}
      <T x={75} y={51.2} size={2.4} o={during(t, b.miss, b.anywhere - 0.2, 0.4, 0.3)} className="tabular">
        学出来的这条：差最多的点，差 <span style={{ color: BAD }}>{worst.gap.toFixed(2)}</span>
      </T>
      <T x={75} y={43.4} size={2.6} o={during(t, b.anywhere - 0.1, b.gapNum - 1.0, 0.4, 0.3) * resting} className="tabular">
        再试别的位置：差最多的点，差 <span style={{ color: BAD }}>{worst.gap.toFixed(2)}</span>
      </T>
      <T x={75} y={43.4} size={2.6} o={during(t, b.gapNum - 0.9, b.pick - 0.5, 0.4, 0.3) * resting} className="tabular">
        最远的点尽量近的一条：差 <span style={{ color: BAD }}>{worst.gap.toFixed(2)}</span>
      </T>
      <T x={75} y={47.3} size={2.6} o={during(t, b.gapNum - 0.1, b.pick - 0.5, 0.45, 0.3)}>
        这一批点，不管旋钮拧到哪，
      </T>
      <T x={75} y={51.2} size={3} weight={600} o={during(t, b.gapNum - 0.1, b.pick - 0.5, 0.45, 0.3)} className="tabular">
        总有一个点竖着差 <span style={{ color: BAD }}>{FILM_NUMBERS.curveGap}</span> 以上
      </T>
      <T x={75} y={43.4} size={2.6} weight={600} o={during(t, b.pick, b.outA - 0.2)}>
        学习只在直线里挑
      </T>
      <T x={75} y={47.8} size={2.6} o={during(t, b.bend - 0.1, b.outA - 0.2)}>
        要能弯：换成能画弯线的式子
      </T>
      <T x={75} y={51.4} size={2.4} color={MUTED} o={during(t, b.later - 0.1, b.outA - 0.2)}>
        （后面几章）
      </T>
      <T x={75} y={43.4} size={2.6} weight={600} o={during(t, b.outA - 0.1, b.todo1 - 0.3)}>
        x 超出这些点见过的范围
      </T>
      <T x={75} y={47.8} size={2.6} o={during(t, b.outB - 0.1, b.todo1 - 0.3)}>
        式子照样算得出数
      </T>
      <T x={75} y={51.4} size={2.6} o={during(t, b.outC - 0.1, b.todo1 - 0.3)}>
        准不准：要靠新数据核对
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterSix({ t, b, still }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  const f = SMALL
  const sx = sxOf(f)
  const sy = syOf(f)
  // the first experiment: the knobs turned by hand, then the input dragged
  const byHand = keyed(
    t,
    A,
    [
      { at: b.toPts - 0.9, to: { w: 1.5, b: A.b }, dur: 0.9 },
      { at: b.toPts + 0.2, to: { w: 1.5, b: 0.55 }, dur: 0.9 },
    ],
    still,
  )
  const x = lerp(lerp(PROBE_X, 0.6, move(t, b.dragX, 0.9, still)), 2.8, move(t, b.dragX + 1.0, 1.2, still))
  // the second: back to A, then learning from there
  const learning = t >= b.press
  const k = stepAt(t, b.press, b.watchStill, still)
  const line = learning ? RUNS.main[k] : keyed(t, byHand, [{ at: b.exp2, to: A, dur: 0.8 }], still)
  const probeO = during(t, b.dragX - 0.3, b.exp2, 0.4, 0.4)
  const yhat = predict(line, x)
  return (
    <>
      <Svg>
        <g opacity={card}>
          <path d={`M${fx(f.x0)} ${fx(f.yt)}V${fx(f.yb)}H${fx(f.x1)}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={linePath(f, line)} stroke={LINE_C} strokeWidth={0.4} />
          <path d={`M${fx(sx(x))} ${fx(sy(0))}V${fx(sy(yhat))}`} stroke={INPUT_C} strokeWidth={0.3} strokeDasharray="0.7 0.5" opacity={probeO} />
          {XS.map((xi, i) => (
            <Dot key={i} x={sx(xi)} y={sy(DATASETS.main.ys[i])} r={0.7} color={DATA} />
          ))}
          <Dot x={sx(x)} y={sy(0)} r={0.75} color={INPUT_C} hollow o={probeO} />
          <Dot x={sx(x)} y={sy(yhat)} r={0.9} color={PRED_C} o={probeO} />
        </g>
      </Svg>
      <T x={76} y={50.5} size={2.6} color={LINE_C} o={card} className="tabular">
        ŷ = {two(line.w)}x {line.b < 0 ? "−" : "+"} {two(Math.abs(line.b))}
      </T>
      <T x={76} y={9.5} size={2.4} color={MUTED} o={card * (learning ? 1 : 0)} className="tabular">
        第 {k} 步
      </T>
      <T x={5} y={10} size={2.8} anchor="start" weight={600} o={card * enter(t, b.exp1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        拧两个旋钮
      </T>
      <T x={8.6} y={14.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.toPts - 0.3, 0.4)}>
        拧 w 和 b，把直线拧到点中间
      </T>
      <T x={8.6} y={18.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.dragX - 0.3, 0.4)}>
        拖动输入 x，看预测怎么走
      </T>
      <T x={5} y={27} size={2.8} anchor="start" weight={600} o={card * enter(t, b.exp2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        让机器自己拧
      </T>
      <T x={8.6} y={31.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.press - 0.3, 0.4)}>
        按「开始学习」
      </T>
      <T x={8.6} y={35.5} size={2.4} anchor="start" weight={600} o={card * enter(t, b.watchChange - 0.2, 0.4)}>
        盯住：哪些数在变，哪些不变
      </T>
      <T x={8.6} y={39.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.swap - 0.3, 0.4)}>
        再换一批点，或者打开「拿走这些点」（模拟）
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "模型就是带旋钮的函数",
  audio,
  timing,
  // the knobs under the formula, the ghost lines and their three predictions at x = 2
  poster: timing.beats.diffPred + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function ModelFilm() {
  return <LessonFilm film={film} />
}
