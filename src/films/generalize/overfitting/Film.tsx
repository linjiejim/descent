import { BASE_N, GD, GD_CURVE, gdAt, GD_MARKS, GOALS, MAX_DEGREE, NEW_X, NEW_Y, SWEEP, TRAIN_X, TRAIN_Y, evalPoly, fitOf, gdCoef, truth } from "@/widgets/generalize/overfit"
import { fBar, fExact, fLoss, fSteps, fTimes } from "@/widgets/generalize/overfit-format"
import { OVERFIT_COLORS } from "@/widgets/generalize/overfit-plots"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, M, Svg, T, Term, V, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 过拟合, 3 min 24 s (draft timing, no voice yet), six chapters. One picture carries the film: the lesson's twelve
 * training points and the curves fitted to them, big on the left (the right column holds the two losses and the
 * terms); from chapter 4 it shrinks left and a chart of the two losses takes the right half.
 *
 * 1 背下来，不等于学会
 *   the frame, the twelve points land one by one (十二个点) → the 11th-degree curve draws itself through them, each
 *   point pings as it is threaded (每一个点) → right column: 训练损失 0 (Term, spring) → sixty hollow new points rain
 *   in (六十个新的点) → amber segments from each new point to the curve (错得离谱), many run off the frame → 新数据上的
 *   损失 8.83 (knock) → 泛化 (Term); both numbers flash on 背了下来.
 * 2 规律加噪声                carried by the plot, which stays; the readouts fade
 *   the curve and the new points dim → the wave the data came from draws itself, dashed (规律) → a short segment
 *   from the wave to each training point (抖动), 噪声 (Term) → the new points come back with their own segments,
 *   none like the old ones (各不相同) → the 11th-degree curve comes back to full, the training segments flash (记了下来)
 *   → segments from the new points to the curve (抖动全变了) → 过拟合 (Term).
 * 3 灵活程度：阶数            carried by the curve, which turns into the straight line and grows back
 *   the right column becomes the polynomial, one term a row (c₀, + c₁x, …): 1 阶 the line, 2 阶 a row more, 3 阶 the
 *   wave, then up to 11 阶 row by row while the curve on the left morphs through every least-squares fit → the twelve
 *   coefficients light up, the curve goes through all twelve points again → back to the line; its errors on the
 *   training points and the new points → 欠拟合 (Term).
 * 4 训练损失越低越好？         carried by the plot, which shrinks left (air); the losses' chart grows on the right
 *   degrees 0 → 11, one every ~0.7 s, the curve morphing on the left and a blue dot dropping onto the chart for each
 *   (训练损失一路往下, to the floor at 11: 0) → the amber line draws over the same degrees: 3 阶 ringed with 0.104,
 *   then up to 8.83, a bracket: 85 倍 → the column at 11 lit: 训练损失最低 / 新数据上最差 → the chart's x axis turns
 *   into training steps (1 … 100 万), the curve on the left flattens to the zero line → the run plays on a log
 *   clock, both lines drawing behind it, the curve bending on the left; it holds at step 8 (0.091) and runs on to
 *   100 万 steps (8.69) → 还在降 / 已经回升.
 * 5 留一份数据来打分          carried by the twelve training points, which leave the plot and line up; the chart stays
 *   手里的数据: the row in a box → three of them slide down into a second box and turn hollow amber (留出来) → 拿来训练 /
 *   只拿来打分 → on the chart, the amber line after step 8 thickens (不降反升), the gap between the lines shades in
 *   (越拉越开), 过拟合的信号 → everything fades: 参数多 ≠ 一定过拟合, in words, with what the narration says.
 * 6 接下来动手做什么          the closing card (fade): the two experiments by their titles on the page, the three goals
 *   (numbers from GOALS) and what to watch.
 *
 * Every number and every curve comes from @/widgets/generalize/overfit (the experiments' data and fits); film.test.ts
 * checks the ones the narration says. Times come only from beats (b.*), so the picture follows the voice.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const TRAIN_C = OVERFIT_COLORS.train
const TEST_C = OVERFIT_COLORS.test
const FIT_C = OVERFIT_COLORS.fit

// ── the data and the fits: everything below is computed, nothing typed in ────
const TX = TRAIN_X.slice(0, BASE_N)
const TY = TRAIN_Y.slice(0, BASE_N)
const SAMPLES = 220
const SX = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES)
const sample = (fn: (x: number) => number) => SX.map(fn)
const FIT = Array.from({ length: MAX_DEGREE + 1 }, (_, d) => fitOf(d, BASE_N))
const FIT_Y = FIT.map((f) => sample((x) => evalPoly(f.coef, x)))
const TRUTH_Y = sample(truth)
const ZERO_Y = sample(() => 0)
const gdY = (steps: number) => {
  const c = gdCoef(steps)
  return sample((x) => evalPoly(c, x))
}
const MEMO = SWEEP.memorized
const BEST = SWEEP.best
/** Chapter 5: the three training points that are held out (spread across the range). */
const HELD = [2, 6, 10]

/** For the tests: what the picture shows next to what the narration says. */
/** The thumbnail's example degrees on twelve points: neither passes the first goal (through every point) or the second (new-data loss under the bar). */
export const DEMO_DEGREES = [9, 6] as const

export const FILM_NUMBERS = {
  n: BASE_N,
  nNew: NEW_X.length,
  memorizedTrain: fLoss(MEMO.train),
  memorizedTest: fLoss(MEMO.test),
  bestDegree: BEST.degree,
  bestTest: fLoss(BEST.test),
  times: fTimes(MEMO.test / BEST.test),
  coefficients: MAX_DEGREE + 1,
  gdBestSteps: GD_MARKS.best.steps,
  gdBestTest: fLoss(GD_MARKS.best.test),
  gdEndSteps: fSteps(GD.maxSteps),
  gdEndTest: fLoss(GD_MARKS.end.test),
  bar: fBar(GOALS.good.bar),
  trainByDegree: FIT.map((f) => f.train),
  testByDegree: FIT.map((f) => f.test),
}

// ── geometry ────────────────────────────────────────────────────────────────
interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}
const Y_LO = -2.4
const Y_HI = 2.4
/** Chapters 1–3: the plot is the picture. */
const BIG: Box = { x0: 5, x1: 66, y0: 8, y1: 47 }
/** Chapters 4–5: the plot moves left, the chart takes the right. */
const SMALL: Box = { x0: 4, x1: 42, y0: 15, y1: 40 }
/** The losses' chart. */
const CH: Box = { x0: 54, x1: 96, y0: 10, y1: 44 }
const lerpBox = (a: Box, c: Box, p: number): Box => ({ x0: lerp(a.x0, c.x0, p), x1: lerp(a.x1, c.x1, p), y0: lerp(a.y0, c.y0, p), y1: lerp(a.y1, c.y1, p) })
const bx = (B: Box, x: number) => B.x0 + x * (B.x1 - B.x0)
const by = (B: Box, y: number) => B.y1 - ((y - Y_LO) / (Y_HI - Y_LO)) * (B.y1 - B.y0)
const f2 = (v: number) => v.toFixed(2)

/** The part of a segment inside the box (Liang–Barsky), or null. */
function clip(x1: number, y1: number, x2: number, y2: number, B: Box): [number, number, number, number] | null {
  let t0 = 0
  let t1 = 1
  const dx = x2 - x1
  const dy = y2 - y1
  for (const [p, q] of [
    [-dx, x1 - B.x0],
    [dx, B.x1 - x1],
    [-dy, y1 - B.y0],
    [dy, B.y1 - y1],
  ] as const) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const r = q / p
    if (p < 0) t0 = Math.max(t0, r)
    else t1 = Math.min(t1, r)
    if (t0 > t1) return null
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy]
}
const sane = (v: number) => Math.max(-1e4, Math.min(1e4, v))

/** Sampled y values as a path in the box, cut at its edges; `upto` draws it from the left up to that fraction. */
function curveD(B: Box, ys: readonly number[], upto = 1): string {
  let d = ""
  let pen: [number, number] | null = null
  const last = Math.round(clamp01(upto) * (ys.length - 1))
  for (let i = 1; i <= last; i++) {
    const c = clip(bx(B, SX[i - 1]), sane(by(B, ys[i - 1])), bx(B, SX[i]), sane(by(B, ys[i])), B)
    if (!c) {
      pen = null
      continue
    }
    if (!pen || Math.abs(pen[0] - c[0]) > 0.01 || Math.abs(pen[1] - c[1]) > 0.01) d += `M${f2(c[0])} ${f2(c[1])}`
    d += `L${f2(c[2])} ${f2(c[3])}`
    pen = [c[2], c[3]]
  }
  return d
}
/** Where a sampled curve leaves the box's top or bottom (screen x, and whether it goes up). */
function curveExits(B: Box, ys: readonly number[]): { x: number; up: boolean }[] {
  const out: { x: number; up: boolean }[] = []
  let was = 0
  ys.forEach((y, i) => {
    const now = y > Y_HI ? 1 : y < Y_LO ? -1 : 0
    if (now !== 0 && now !== was) out.push({ x: bx(B, SX[i]), up: now > 0 })
    was = now
  })
  return out
}
/** A vertical segment from (x, ya) to (x, yb) in data units, cut to the box. */
function segD(B: Box, x: number, ya: number, yb: number): string {
  const c = clip(bx(B, x), sane(by(B, ya)), bx(B, x), sane(by(B, yb)), B)
  return c ? `M${f2(c[0])} ${f2(c[1])}L${f2(c[2])} ${f2(c[3])}` : ""
}
const lerpYs = (a: readonly number[], c: readonly number[], p: number) => (p <= 0 ? a : p >= 1 ? c : a.map((v, i) => lerp(v, c[i], p)))

// ── the chart: x is a degree (0…11) or a step count (1…10⁶, log); y is a loss on a log axis ────────────────
const LOSS_LO = 1e-4
const LOSS_HI = 20
const cy = (v: number) => CH.y1 - ((Math.log10(Math.min(LOSS_HI, Math.max(LOSS_LO, v))) - Math.log10(LOSS_LO)) / (Math.log10(LOSS_HI) - Math.log10(LOSS_LO))) * (CH.y1 - CH.y0)
const cxDeg = (d: number) => CH.x0 + 1.2 + (d / MAX_DEGREE) * (CH.x1 - CH.x0 - 2.4)
const STEP_HI = GD.maxSteps
const cxStep = (s: number) => CH.x0 + 1.2 + (Math.log10(Math.max(1, s)) / Math.log10(STEP_HI)) * (CH.x1 - CH.x0 - 2.4)
const GD_SHOWN = GD_CURVE.filter((p) => p.steps >= 1)

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

/** The degree the sweep of chapter 4 has reached (0…11), or −1 before it starts. */
function sweepDegree(t: number, b: Beats): number {
  const a = b.sweep + 0.3
  const z = b.atZero
  if (t < a) return -1
  return Math.min(MAX_DEGREE, Math.floor(((t - a) / (z - a)) * (MAX_DEGREE + 1)))
}

/** Chapter 4's run: the step count on screen, on a log clock that holds at the best step while it is named. */
function runSteps(t: number, b: Beats): number {
  const best = Math.log10(GD_MARKS.best.steps)
  const top = Math.log10(STEP_HI)
  let e: number
  if (t < b.gd) return 0
  if (t < b.step8) e = lerp(0, best, clamp01((t - b.gd) / (b.step8 - b.gd)))
  else if (t < b.v091 + 0.9) e = best
  else e = lerp(best, top, clamp01((t - (b.v091 + 0.9)) / (b.million + 0.3 - b.v091 - 0.9)))
  return Math.round(10 ** e)
}

// ── the plot: where it is, which curve it shows ──────────────────────────────
function plotBox(t: number, b: Beats, still: boolean): Box {
  return lerpBox(BIG, SMALL, move(t, b.myth + 0.2, 1.3, still))
}

/** The fitted curve at time t, and how strongly it is drawn. */
function curveNow(t: number, b: Beats, still: boolean): { ys: readonly number[]; o: number; draw: number; degree: number | null } {
  // chapter 1: the 11th degree draws itself
  const draw = move(t, b.draw + 0.4, b.every + 0.6 - b.draw - 0.4, still)
  let ys: readonly number[] = FIT_Y[MAX_DEGREE]
  let degree: number | null = MAX_DEGREE
  const morph = (target: number, at: number, duration: number) => {
    const progress = move(t, at, duration, still)
    ys = lerpYs(ys, FIT_Y[target], progress)
    if (progress > 0) degree = progress === 1 ? target : null
  }
  // chapter 2: dims while the rule and the noise are shown, back on 穿过每一个点
  let o = 1 - 0.8 * enter(t, b.recipe + 0.2, 0.6) + 0.8 * enter(t, b.through - 0.2, 0.6)
  // chapter 3: 1, 2, 3 阶, then up to 11, then back to the line
  if (t >= b.poly) {
    morph(1, b.d1, 0.8)
    morph(2, b.d2, 0.7)
    morph(3, b.d3, 0.7)
    for (let d = 4; d <= MAX_DEGREE; d++) morph(d, b.d11 + (d - 4) * 0.32, 0.3)
    morph(1, b.line - 0.2, 0.8)
  }
  // chapter 4: the sweep over degrees, the U, then gradient descent from zero
  if (t >= b.myth) {
    const d = sweepDegree(t, b)
    if (d >= 0) {
      degree = d === 0 ? 1 : d - 1
      ys = FIT_Y[degree]
      morph(d, b.sweep + 0.3 + (d * (b.atZero - b.sweep - 0.3)) / (MAX_DEGREE + 1), 0.3)
    }
    morph(BEST.degree, b.best3 - 0.2, 0.6)
    morph(MAX_DEGREE, b.rise, 1.2)
    ys = lerpYs(ys, ZERO_Y, move(t, b.fromZero - 0.2, 0.8, still))
    if (t >= b.gd) ys = gdY(runSteps(t, b))
  }
  o *= 1 - enter(t, b.hold, 0.6)
  return { ys, o, draw, degree }
}

// ── small parts ──────────────────────────────────────────────────────────────
function Dot({ x, y, r = 0.85, color, o = 1, hollow }: { x: number; y: number; r?: number; color: string; o?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.22 : 0.18} opacity={o} />
}

function Frame({ B, o }: { B: Box; o: number }) {
  if (o <= 0.002) return null
  const ticks = [0, 0.5, 1]
  return (
    <>
      <Svg>
        <rect x={B.x0} y={B.y0} width={B.x1 - B.x0} height={B.y1 - B.y0} stroke="var(--border)" strokeWidth={0.18} opacity={o} />
        <path d={`M${f2(B.x0)} ${f2(by(B, 0))}H${f2(B.x1)}`} stroke="var(--border)" strokeWidth={0.14} strokeDasharray="0.6 0.8" opacity={o} />
      </Svg>
      {ticks.map((x) => (
        <T key={x} x={bx(B, x)} y={B.y1 + 1.9} size={2.4} color={FAINT} o={o}>
          {x}
        </T>
      ))}
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  const B = plotBox(t, b, still)
  const C = curveNow(t, b, still)
  return (
    <>
      <Plot t={t} b={b} still={still} B={B} C={C} />
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} degree={C.degree} />
      <ChapterFour t={t} b={b} still={still} B={B} degree={C.degree} />
      <ChapterFive t={t} b={b} still={still} B={B} />
      <Caveat t={t} b={b} still={still} />
      <ChapterSix t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface PlotProps extends StageProps {
  B: Box
  C: ReturnType<typeof curveNow>
}

/** The frame, the points and the curve: on from the first moment to the end of chapter 4 (the points stay into 5). */
function Plot({ t, b, still, B, C }: PlotProps) {
  if (t > b.caveat + 1) return null
  const frameO = enter(t, 0.3, 0.6) * (1 - enter(t, b.hold, 0.6))
  // new points: rain in at 六十个新的点; dim while chapter 2 looks at the training points, and through chapter 3
  const newIn = (i: number) => enter(t, b.sixty + (i % 20) * 0.04 + Math.floor(i / 20) * 0.15, 0.3)
  const newDim = 1 - 0.75 * during(t, b.recipe + 0.2, b.newJit - 0.2) - 0.7 * during(t, b.poly, b.both - 0.2) - 0.6 * enter(t, b.myth, 0.6)
  const newOut = 1 - enter(t, b.hold, 0.5)
  // the training points: land one by one; in chapter 5 they leave for the row (ChapterFive draws them there)
  const leave = move(t, b.noNew - 0.3, 1.1, still)
  return (
    <>
      <Frame B={B} o={frameO} />
      <Svg>
        {/* the wave the data came from: chapter 2 */}
        <path d={curveD(B, TRUTH_Y, move(t, b.wave - 0.2, 1.6, still))} stroke={MUTED} strokeWidth={0.32} strokeDasharray="1 0.9" opacity={during(t, b.wave - 0.2, b.overWord) * (0.9 - 0.4 * enter(t, b.through, 0.6))} />
        {/* the jitter of each training point (chapter 2), and how it gets carried */}
        {TX.map((x, i) => (
          <path key={`j${i}`} d={segD(B, x, truth(x), TY[i])} stroke={TRAIN_C} strokeWidth={0.55 + 0.4 * pulse(t, b.kept + i * 0.06, 0.6)} opacity={during(t, b.jitter + i * 0.08, b.changed + 0.2)} />
        ))}
        {NEW_X.map((x, i) => (
          <path key={`nj${i}`} d={segD(B, x, truth(x), NEW_Y[i])} stroke={TEST_C} strokeWidth={0.32} opacity={0.85 * during(t, b.newJit + (i % 20) * 0.03, b.through)} />
        ))}
        {/* errors of the new points against the curve: 错得离谱 (1), 抖动全变了 (2) */}
        {NEW_X.map((x, i) => {
          const o = Math.max(during(t, b.wild + (i % 20) * 0.03, b.recipe), during(t, b.changed + (i % 20) * 0.03, b.over + 1.5))
          return o > 0.002 ? <path key={`e${i}`} d={segD(B, x, evalPoly(MEMO.coef, x), NEW_Y[i])} stroke={TEST_C} strokeWidth={0.24} strokeDasharray="0.5 0.4" opacity={0.7 * o} /> : null
        })}
        {/* chapter 3, 欠拟合: the line's errors on both kinds of points */}
        {TX.map((x, i) => (
          <path key={`le${i}`} d={segD(B, x, evalPoly(SWEEP.line.coef, x), TY[i])} stroke={TRAIN_C} strokeWidth={0.3} opacity={during(t, b.bend + i * 0.05, b.myth)} />
        ))}
        {NEW_X.map((x, i) => {
          const o = during(t, b.both + (i % 20) * 0.03, b.myth)
          return o > 0.002 ? <path key={`ln${i}`} d={segD(B, x, evalPoly(SWEEP.line.coef, x), NEW_Y[i])} stroke={TEST_C} strokeWidth={0.22} opacity={0.6 * o} /> : null
        })}
        {/* the fitted curve */}
        {C.o > 0.002 && C.draw > 0.002 && <path d={curveD(B, C.ys, C.draw)} stroke={FIT_C} strokeWidth={0.5} opacity={C.o} />}
        {/* where the curve leaves the frame (it is cut there): a small triangle on the edge */}
        {C.o > 0.002 && C.draw > 0.999 && curveExits(B, C.ys).map((e, i) => (
          <path key={`x${i}`} d={e.up ? `M${f2(e.x - 0.7)} ${f2(B.y0 + 1.5)}L${f2(e.x)} ${f2(B.y0 + 0.2)}L${f2(e.x + 0.7)} ${f2(B.y0 + 1.5)}Z` : `M${f2(e.x - 0.7)} ${f2(B.y1 - 1.5)}L${f2(e.x)} ${f2(B.y1 - 0.2)}L${f2(e.x + 0.7)} ${f2(B.y1 - 1.5)}Z`} fill={FIT_C} stroke="none" opacity={C.o} />
        ))}
        {/* new points, hollow */}
        {NEW_X.map((x, i) => (
          <Dot key={`n${i}`} x={bx(B, x)} y={by(B, NEW_Y[i])} r={0.55} color={TEST_C} hollow o={newIn(i) * newDim * newOut} />
        ))}
        {/* training points */}
        {TX.map((x, i) => {
          const land = spring(t, b.twelve + i * 0.12)
          const ping = pulse(t, b.every + 0.1 + i * 0.13, 0.5) + pulse(t, b.fits + i * 0.08, 0.5)
          return (
            <g key={`t${i}`} opacity={1 - leave}>
              {ping > 0.01 && <circle cx={bx(B, x)} cy={by(B, TY[i])} r={0.9 + 1.4 * ping} stroke={TRAIN_C} strokeWidth={0.2} opacity={0.8 * ping} />}
              <Dot x={bx(B, x)} y={by(B, TY[i])} r={0.95 * land} color={TRAIN_C} />
            </g>
          )
        })}
      </Svg>
    </>
  )
}

// ── 1 背下来，不等于学会 ──────────────────────────────────────────────────────
const COL = 83 // the right column's centre

function ChapterOne({ t, b }: StageProps) {
  if (t > b.recipe + 1) return null
  const out = 1 - enter(t, b.recipe, 0.6)
  const flash = pulse(t, b.memo, 0.8)
  return (
    <>
      <T x={COL} y={11} size={2.6} color={TRAIN_C} weight={500} o={enter(t, b.trainLoss - 0.1, 0.4) * out} className="film-halo">
        训练损失
      </T>
      <T x={COL} y={16.5} size={5} weight={600} color={TRAIN_C} o={enter(t, b.zero, 0.3) * out} scale={spring(t, b.zero) * (1 + 0.12 * flash)}>
        <span className="tabular">{FILM_NUMBERS.memorizedTrain}</span>
      </T>
      <T x={COL} y={24} size={2.6} color={TEST_C} weight={500} o={enter(t, b.testLoss - 0.1, 0.4) * out} className="film-halo">
        新数据上的损失
      </T>
      <T x={COL} y={29.5} size={5} weight={600} color={TEST_C} o={enter(t, b.big, 0.3) * out} scale={spring(t, b.big) * (1 + 0.12 * flash)}>
        <span className="tabular">{FILM_NUMBERS.memorizedTest}</span>
      </T>
      <T x={COL} y={21} size={2.4} color={MUTED} o={during(t, b.every + 0.6, b.testLoss) * out}>
        穿过全部 {BASE_N} 个训练点
      </T>
      <T x={COL} y={34.5} size={2.4} color={MUTED} o={enter(t, b.sixty + 0.3, 0.4) * out}>
        {FILM_NUMBERS.nNew} 个新点，同一条波浪线
      </T>
      <T x={COL} y={46.5} size={2.4} color={MUTED} o={during(t, b.dist - 0.1, b.wild - 0.2) * out}>
        损失 = 竖直距离²的平均
      </T>
      <T x={COL} y={46.5} size={2.4} color={MUTED} o={during(t, b.wild, b.genWord - 0.3) * out}>
        虚线 = 新点离曲线多远
      </T>
      <Term x={COL} y={41.5} word="泛化" gloss="新数据上做得好；这条没有" o={enter(t, b.genWord - 0.1, 0.4) * out} />
    </>
  )
}

// ── 2 规律加噪声 ─────────────────────────────────────────────────────────────
function ChapterTwo({ t, b }: StageProps) {
  if (t < b.recipe - 0.5 || t > b.poly + 1) return null
  const out = 1 - enter(t, b.poly, 0.5)
  return (
    <>
      <Svg>
        <path d={`M${COL - 9} 12H${COL - 4.5}`} stroke={MUTED} strokeWidth={0.32} strokeDasharray="1 0.9" opacity={enter(t, b.rule - 0.1, 0.4) * out} />
      </Svg>
      <T x={COL - 3.5} y={12} size={2.6} anchor="start" color={MUTED} o={enter(t, b.rule - 0.1, 0.4) * out}>
        规律
      </T>
      <T x={COL} y={46.5} size={2.4} color={MUTED} o={during(t, b.changed - 0.1, b.overWord) * out}>
        实线噪声，虚线误差
      </T>
      <Term x={COL} y={21} word="噪声" gloss="每个点上随机的抖动" o={enter(t, b.noise - 0.1, 0.4) * out} />
      <T x={COL} y={29.5} size={2.6} color={TEST_C} o={during(t, b.newJit, b.through - 0.3) * out}>
        新的点：抖动和上一批无关
      </T>
      <T x={COL} y={29.5} size={2.6} color={TRAIN_C} o={during(t, b.kept - 0.2, b.changed - 0.4) * out}>
        这条曲线也贴上了抖动
      </T>
      <T x={COL} y={29.5} size={2.6} color={TEST_C} o={during(t, b.changed - 0.1, b.overWord) * out}>
        新的点：抖动重新抽
      </T>
      <Term x={COL} y={39} word="过拟合" gloss="贴上噪声，新数据上变差" o={enter(t, b.overWord - 0.1, 0.4) * out} />
    </>
  )
}

// ── 3 灵活程度：阶数 ─────────────────────────────────────────────────────────
/** The k-th term of the polynomial, as the column shows it: c₀, + c₁x, + c₂x², … */
function PolyTerm({ k }: { k: number }) {
  const small = { fontSize: "0.62em" }
  return (
    <>
      {k > 0 && <M>+ </M>}
      <V>c</V>
      <sub style={small}>
        <M>{k}</M>
      </sub>
      {k > 0 && <V>x</V>}
      {k > 1 && (
        <sup style={small}>
          <M>{k}</M>
        </sup>
      )}
    </>
  )
}

function ChapterThree({ t, b, degree }: StageProps & { degree: number | null }) {
  if (t < b.poly - 0.5 || t > b.myth + 1) return null
  const out = 1 - enter(t, b.under, 0.5)
  const outLabel = 1 - enter(t, b.myth, 0.5)
  const lit = enter(t, b.twelveC - 0.1, 0.3) * (1 - enter(t, b.under, 0.4))
  return (
    <>
      <Term x={COL} y={9.5} word="多项式" o={during(t, b.polyWord - 0.1, b.d1 - 0.4, 0.4, 0.3)} size={3.4} />
      {degree !== null && t > b.d1 && (
        <T x={COL} y={9.5} size={3.2} weight={600} color={FIT_C} o={outLabel}>
          <span className="tabular">{degree} 阶</span>
        </T>
      )}
      {Array.from({ length: MAX_DEGREE + 1 }, (_, k) => {
        const col = k < 6 ? 0 : 1
        const row = k % 6
        const on = enter(t, k === 0 || k === 1 ? b.d1 : k === 2 ? b.d2 : k === 3 ? b.d3 : b.d11 + (k - 4) * 0.32, 0.25)
        const keep = t < b.line - 0.2 || k <= 1 ? 1 : 0.25
        return (
          <T key={k} x={col === 0 ? 71 : 84.5} y={15 + row * 4.2} size={3} anchor="start" font="math" color={lit > 0.01 ? FIT_C : FG} o={on * keep * out} scale={1 + 0.15 * pulse(t, b.twelveC + k * 0.05, 0.4)}>
            <PolyTerm k={k} />
          </T>
        )
      })}
      <T x={COL} y={41} size={2.8} weight={600} color={FIT_C} o={lit}>
        {FILM_NUMBERS.coefficients} 个系数
      </T>
      <T x={COL} y={45} size={2.4} color={MUTED} o={during(t, b.higher, b.twelveC - 0.1) * out}>
        阶数越高，曲线越灵活
      </T>
      <Term x={COL} y={31} word="欠拟合" gloss="太死板，跟不上规律" o={enter(t, b.underWord - 0.1, 0.4) * (1 - enter(t, b.myth, 0.5))} />
      <T x={COL} y={39.5} size={2.6} color={MUTED} o={during(t, b.both, b.myth)}>
        训练、新数据上都错得多
      </T>
    </>
  )
}

// ── 4 训练损失越低越好？ ──────────────────────────────────────────────────────
function ChartFrame({ t, b, o, steps }: { t: number; b: Beats; o: number; steps: number }) {
  const deg = 1 - steps
  return (
    <>
      <Svg>
        <path d={`M${CH.x0} ${CH.y0}V${CH.y1}H${CH.x1}`} stroke="var(--border)" strokeWidth={0.2} opacity={o} />
        {[0.001, 0.1, 10].map((v) => (
          <path key={v} d={`M${CH.x0} ${f2(cy(v))}H${CH.x1}`} stroke="var(--border)" strokeWidth={0.1} strokeDasharray="0.5 0.8" opacity={o} />
        ))}
      </Svg>
      {[0.001, 0.1, 10].map((v) => (
        <T key={v} x={CH.x0 - 0.8} y={cy(v)} size={2.4} anchor="end" color={FAINT} o={o}>
          {String(v)}
        </T>
      ))}
      {[0, 3, 6, 9, 11].map((d) => (
        <T key={`d${d}`} x={cxDeg(d)} y={CH.y1 + 2} size={2.4} color={FAINT} o={o * deg}>
          {d}
        </T>
      ))}
      <T x={CH.x1} y={CH.y1 + 5.2} size={2.4} anchor="end" color={MUTED} o={o * deg}>
        阶数
      </T>
      {[1, 100, 10000, STEP_HI].map((s) => (
        <T key={`s${s}`} x={cxStep(s)} y={CH.y1 + 2} size={2.4} color={FAINT} o={o * steps}>
          {fSteps(s)}
        </T>
      ))}
      <T x={CH.x1} y={CH.y1 + 5.2} size={2.4} anchor="end" color={MUTED} o={o * steps}>
        训练步数（对数刻度）
      </T>
      <T x={CH.x0 + 1} y={CH.y0 - 3.2} size={2.4} anchor="start" color={MUTED} o={o * (1 - during(t, b.picks11 - 0.4, b.time, 0.3, 0.4))}>
        损失（对数刻度）
      </T>
      <T x={(CH.x0 + CH.x1) / 2} y={CH.y0 - 3.2} size={2.8} weight={600} o={o * during(t, b.picks11, b.time)}>
        <span style={{ color: TRAIN_C }}>训练损失最低</span>
        <span style={{ color: TEST_C, opacity: enter(t, b.worst - 0.1, 0.3) }}>，新数据上最差</span>
      </T>
      <T x={CH.x0 + 1} y={CH.y1 - 1.6} size={2.4} anchor="start" color={FAINT} o={o * enter(t, b.atZero - 0.3, 0.3) * deg}>
        0 画在底边
      </T>
      <T x={CH.x0 + 1} y={CH.y1 - 1.6} size={2.4} anchor="start" color={FAINT} o={o * steps} className="film-halo">
        低于 0.0001 画在底边
      </T>
      <T x={CH.x0} y={CH.y1 + 5.2} size={2.4} anchor="start" color={MUTED} o={o * (1 - steps) * enter(t, b.sweep, 0.4)}>
        固定 {BASE_N} 个训练点
      </T>
    </>
  )
}

/** The first `u` segments of a polyline (u fractional: the last one partly drawn). */
function partial(pts: readonly (readonly [number, number])[], u: number): (readonly [number, number])[] {
  const k = Math.min(pts.length - 1, Math.floor(u))
  const out = pts.slice(0, k + 1)
  const f = u - k
  if (f > 0 && k + 1 < pts.length) out.push([lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f)])
  return out
}

function polyline(pts: readonly (readonly [number, number])[]): string {
  return pts.map(([x, y], i) => `${i ? "L" : "M"}${f2(x)} ${f2(y)}`).join("")
}

function ChapterFour({ t, b, still, B, degree }: StageProps & { B: Box; degree: number | null }) {
  if (t < b.myth - 0.5 || t > b.many + 0.5) return null
  const chartO = enter(t, b.myth + 0.6, 0.6) * (1 - enter(t, b.many - 0.6, 0.5))
  const toSteps = move(t, b.longer, 1.0, still)
  const degO = chartO * (1 - toSteps)
  const d = sweepDegree(t, b)
  // the degree series: blue dots one per degree swept, the amber line drawn over the degrees on 先降后升
  const train = FIT.slice(0, Math.max(0, d + 1)).map((f) => [cxDeg(f.degree), cy(f.train)] as const)
  // the amber line reaches 3 阶 as it is named, then climbs to 11
  const testDraw = lerp(0, BEST.degree, move(t, b.testU - 0.2, b.best3 - b.testU + 0.2, still)) + lerp(0, MAX_DEGREE - BEST.degree, move(t, b.v104 + 0.4, b.rise + 1.2 - b.v104 - 0.4, still))
  const testPts = FIT.map((f) => [cxDeg(f.degree), cy(f.test)] as const)
  // the run: both lines up to the step on the clock
  const s = runSteps(t, b)
  const runO = chartO * toSteps
  const runPts = GD_SHOWN.filter((p) => p.steps <= s)
  const now = s >= 1 ? gdAt(s) : null
  const bestX = cxStep(GD_MARKS.best.steps)
  const endX = cxStep(STEP_HI)
  const showDegLabel = during(t, b.sweep + 0.2, b.fromZero)
  return (
    <>
      <ChartFrame t={t} b={b} o={chartO} steps={toSteps} />
      <Svg>
        {/* degrees: training loss, one dot a degree */}
        {train.length > 1 && <path d={polyline(train)} stroke={TRAIN_C} strokeWidth={0.4} opacity={degO} />}
        {train.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.75 * spring(t, b.sweep + 0.3 + (i * (b.atZero - b.sweep - 0.3)) / (MAX_DEGREE + 1))} fill={TRAIN_C} opacity={degO} />
        ))}
        {/* new data, drawn over the degrees */}
        {testDraw > 0.01 && <path d={polyline(partial(testPts, testDraw))} stroke={TEST_C} strokeWidth={0.45} opacity={degO} />}
        {testPts.map(([x, y], i) => (
          <circle key={`t${i}`} cx={x} cy={y} r={0.65} fill="var(--background)" stroke={TEST_C} strokeWidth={0.25} opacity={testDraw <= 0.001 ? 0 : degO * clamp01((testDraw - i) * 4 + 1)} />
        ))}
        {/* 3 阶 ringed; 85 倍 bracket */}
        <circle cx={cxDeg(BEST.degree)} cy={cy(BEST.test)} r={1.6 + 0.4 * pulse(t, b.v104, 0.6)} stroke={TEST_C} strokeWidth={0.25} opacity={degO * enter(t, b.best3, 0.3)} />
        <path d={`M${f2(cxDeg(MAX_DEGREE) + 1.6)} ${f2(cy(BEST.test))}H${f2(cxDeg(MAX_DEGREE) + 2.2)}V${f2(cy(MEMO.test))}H${f2(cxDeg(MAX_DEGREE) + 1.6)}`} stroke={TEST_C} strokeWidth={0.25} opacity={degO * enter(t, b.x85 - 0.1, 0.3)} />
        <path d={`M${f2(cxDeg(BEST.degree) + 1.6)} ${f2(cy(BEST.test))}H${f2(cxDeg(MAX_DEGREE) + 1.6)}`} stroke={TEST_C} strokeWidth={0.15} strokeDasharray="0.5 0.6" opacity={degO * enter(t, b.x85 - 0.1, 0.3)} />
        {/* pick: the column at 11 */}
        <rect x={cxDeg(MAX_DEGREE) - 1.3} y={CH.y0} width={2.6} height={CH.y1 - CH.y0} fill={FG} stroke="none" opacity={0.07 * degO * during(t, b.picks11 - 0.1, b.time)} />
        {/* the run */}
        {runPts.length > 1 && <path d={polyline(runPts.map((p) => [cxStep(p.steps), cy(p.train)] as const))} stroke={TRAIN_C} strokeWidth={0.4} opacity={runO} />}
        {runPts.length > 1 && <path d={polyline(runPts.map((p) => [cxStep(p.steps), cy(p.test)] as const))} stroke={TEST_C} strokeWidth={0.45 + 0.35 * enter(t, b.heldRise, 0.4)} opacity={runO} />}
        {/* 越拉越开: the gap after the best step */}
        <path
          d={`${polyline(GD_SHOWN.filter((p) => p.steps >= GD_MARKS.best.steps).map((p) => [cxStep(p.steps), cy(p.test)] as const))}${GD_SHOWN.filter((p) => p.steps >= GD_MARKS.best.steps)
            .reverse()
            .map((p) => `L${f2(cxStep(p.steps))} ${f2(cy(p.train))}`)
            .join("")}Z`}
          fill={TEST_C}
          stroke="none"
          opacity={0.14 * runO * enter(t, b.apart - 0.1, 0.6)}
        />
        {now && (
          <>
            <circle cx={cxStep(s)} cy={cy(now.train)} r={0.75} fill={TRAIN_C} opacity={runO * (1 - enter(t, b.hold, 0.4))} />
            <circle cx={cxStep(s)} cy={cy(now.test)} r={0.75} fill={TEST_C} opacity={runO * (1 - enter(t, b.hold, 0.4))} />
          </>
        )}
        <path d={`M${f2(bestX)} ${CH.y0}V${CH.y1}`} stroke={MUTED} strokeWidth={0.15} strokeDasharray="0.5 0.6" opacity={runO * enter(t, b.step8, 0.3)} />
        <circle cx={bestX} cy={cy(GD_MARKS.best.test)} r={1.5 + 0.4 * pulse(t, b.step8, 0.6)} stroke={TEST_C} strokeWidth={0.25} opacity={runO * enter(t, b.step8, 0.3)} />
      </Svg>
      {/* labels on the degree chart */}
      <T x={cxDeg(BEST.degree)} y={cy(BEST.test) + 3.4} size={3} weight={600} color={TEST_C} o={degO * enter(t, b.v104 - 0.1, 0.3)}>
        <span className="tabular">{FILM_NUMBERS.bestTest}</span>
      </T>
      <T x={cxDeg(MAX_DEGREE) - 1.8} y={cy(MEMO.test) + 0.2} size={3} weight={600} anchor="end" color={TEST_C} o={degO * enter(t, b.rise + 0.6, 0.3)}>
        <span className="tabular">{FILM_NUMBERS.memorizedTest}</span>
      </T>
      <T x={CH.x1 + 0.3} y={(cy(BEST.test) + cy(MEMO.test)) / 2} size={3} weight={600} anchor="end" color={TEST_C} o={degO * enter(t, b.x85, 0.3)} scale={spring(t, b.x85)}>
        {FILM_NUMBERS.times} 倍
      </T>
      {/* legend */}
      <T x={CH.x0 + 1} y={CH.y0 + 1.6} size={2.4} anchor="start" color={TRAIN_C} o={chartO * enter(t, b.sweep, 0.4)} className="film-halo">
        训练损失
      </T>
      <T x={CH.x0 + 1} y={CH.y0 + 4.6} size={2.4} anchor="start" color={TEST_C} o={chartO * enter(t, b.testU - 0.3, 0.4) * (1 - enter(t, b.holdOut, 0.4))} className="film-halo">
        新数据上的损失
      </T>
      <T x={CH.x0 + 1} y={CH.y0 + 4.6} size={2.4} anchor="start" color={TEST_C} o={chartO * enter(t, b.holdOut + 0.2, 0.4)} className="film-halo">
        留出来的 {NEW_X.length} 个新点上的损失
      </T>
      {/* labels on the run */}
      <T x={bestX + 1} y={cy(0.0005)} size={3} weight={600} anchor="start" color={TEST_C} o={runO * enter(t, b.v091 - 0.1, 0.3) * (1 - enter(t, b.hold, 0.4))}>
        第 {GD_MARKS.best.steps} 步 <span className="tabular">{FILM_NUMBERS.gdBestTest}</span>
      </T>
      <T x={endX - 2} y={cy(GD_MARKS.end.test) - 0.6} size={3} weight={600} anchor="end" color={TEST_C} o={runO * enter(t, b.v869 - 0.1, 0.3)}>
        <span className="tabular">{FILM_NUMBERS.gdEndTest}</span>
      </T>
      <T x={cxStep(150000)} y={cy(0.0025)} size={2.6} color={TRAIN_C} o={runO * during(t, b.stillDown - 0.1, b.hold)}>
        还在降
      </T>
      <T x={cxStep(30000)} y={cy(0.12)} size={2.6} color={TEST_C} o={runO * during(t, b.backUp - 0.1, b.hold)}>
        已经回升
      </T>
      {/* the plot's caption: the degree, then the step */}
      {d >= 0 && degree !== null && (
        <T x={(B.x0 + B.x1) / 2} y={B.y0 - 2.6} size={2.8} weight={600} color={FIT_C} o={showDegLabel * (1 - enter(t, b.fromZero - 0.6, 0.3))}>
          <span className="tabular">{degree} 阶</span>
        </T>
      )}
      <T x={(B.x0 + B.x1) / 2} y={B.y0 - 2.6} size={2.8} weight={600} color={FIT_C} o={during(t, b.fromZero + 0.6, b.hold)}>
        11 阶 · 第 <span className="tabular">{fExact(s)}</span> 步
      </T>
      <T x={(B.x0 + B.x1) / 2} y={B.y1 + 5.4} size={2.6} color={MUTED} o={during(t, b.gd - 0.3, b.hold) * (1 - enter(t, b.keepDown + 1.2, 0.4))}>
        系数 ← 系数 − 学习率 × 梯度
      </T>
    </>
  )
}

// ── 5 留一份数据来打分 ───────────────────────────────────────────────────────
const ROW_Y = 21
const HELD_Y = 35
const rowX = (i: number) => 7 + i * 3.1

function ChapterFive({ t, b, still, B }: StageProps & { B: Box }) {
  if (t < b.noNew - 0.6 || t > b.many + 0.5) return null
  const fly = move(t, b.noNew - 0.3, 1.1, still)
  const split = move(t, b.holdOut + 0.3, 1.0, still)
  const out = 1 - enter(t, b.many - 0.6, 0.5)
  const kept = TX.map((_, i) => i).filter((i) => !HELD.includes(i))
  return (
    <>
      <Svg>
        <rect x={4} y={ROW_Y - 4} width={41} height={8} rx={1} stroke={lerp(0, 1, split) > 0.5 ? TRAIN_C : MUTED} strokeWidth={0.2} opacity={enter(t, b.noNew + 0.6, 0.4) * out} />
        <rect x={4} y={HELD_Y - 4} width={41} height={8} rx={1} stroke={TEST_C} strokeWidth={0.2} opacity={enter(t, b.holdOut + 0.8, 0.4) * out} />
        {TX.map((x, i) => {
          const held = HELD.includes(i)
          // from the plot to the row: the kept points close up, the held ones drop to the second box
          const keptAt = kept.indexOf(i)
          const rx = rowX(i)
          const fx = held ? 12 + HELD.indexOf(i) * 6 : 7 + keptAt * 4.3
          const x0 = lerp(bx(B, x), rx, fly)
          const y0 = lerp(by(B, TY[i]), ROW_Y, fly)
          const px = lerp(x0, fx, split)
          const py = held ? lerp(y0, HELD_Y, split) : y0
          return <Dot key={i} x={px} y={py} r={0.95} color={held && split > 0.5 ? TEST_C : TRAIN_C} hollow={held && split > 0.5} o={fly * out} />
        })}
      </Svg>
      <T x={44.5} y={ROW_Y - 6} size={2.4} anchor="end" color={FAINT} o={enter(t, b.noNew + 0.6, 0.4) * out}>
        示意：分两份
      </T>
      <T x={75} y={53.5} size={2.4} color={FAINT} o={enter(t, b.noNew + 0.6, 0.4) * out}>
        右：上一幕的结果
      </T>
      <T x={4.5} y={ROW_Y - 6} size={2.6} anchor="start" color={MUTED} o={during(t, b.noNew + 0.6, b.noTrain - 0.6, 0.45, 0.3)}>
        手头的数据
      </T>
      <T x={4.5} y={ROW_Y - 6} size={2.6} anchor="start" color={TRAIN_C} weight={500} o={enter(t, b.noTrain - 0.1, 0.4) * out}>
        拿来训练
      </T>
      <T x={4.5} y={HELD_Y - 6} size={2.6} anchor="start" color={TEST_C} weight={500} o={enter(t, b.holdOut + 1.3, 0.4) * out}>
        留出来，拟合时不用
      </T>
      <T x={24.5} y={HELD_Y + 6.4} size={2.6} color={TEST_C} o={enter(t, b.score - 0.1, 0.4) * out}>
        拿来打分
      </T>
      <T x={cxStep(30000)} y={cy(0.12)} size={3} weight={600} color={TEST_C} o={enter(t, b.heldRise - 0.1, 0.3) * out}>
        不降反升
      </T>
      <T x={cxStep(300)} y={cy(0.02)} size={2.8} color={TEST_C} o={enter(t, b.apart - 0.1, 0.4) * out}>
        越拉越开
      </T>
      <T x={24.5} y={49} size={3.6} weight={600} o={enter(t, b.sign - 0.1, 0.4) * out}>
        常是过拟合的信号
      </T>
    </>
  )
}

/** The caveat that closes chapter 5: in words, as the narration says them. */
function Caveat({ t, b }: StageProps) {
  if (t < b.caveat - 0.5 || t > b.todo1 + 1) return null
  const out = 1 - enter(t, b.todo1, 0.5)
  return (
    <>
      <T x={50} y={17} size={4.4} weight={600} o={enter(t, b.many - 0.1, 0.4) * out}>
        参数多，<span style={{ opacity: enter(t, b.notAlways - 0.1, 0.4) }}>不一定过拟合</span>
      </T>
      <T x={50} y={28} size={3} o={enter(t, b.bigNet - 0.1, 0.4) * out}>
        很大的神经网络，参数可以比训练数据的个数还多
      </T>
      <T x={50} y={34} size={3} o={enter(t, b.fine - 0.1, 0.4) * out}>
        在新数据上照样做得不错
      </T>
      <T x={50} y={44} size={2.8} color={MUTED} o={enter(t, b.nextLesson - 0.1, 0.4) * out}>
        下一节《正则化与容量》接着讲
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterSix({ t, b, still }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const goals = [
    `只用 ${GOALS.memorize.n} 个训练点，让曲线穿过每一个训练点`,
    `只用 ${GOALS.good.n} 个训练点，让新数据上的损失低于 ${FILM_NUMBERS.bar}`,
    `用 ${GOALS.more.degree} 阶，让新数据上的损失也低于 ${FILM_NUMBERS.bar}`,
  ]
  const at = [b.g1, b.g2, b.g3]
  // the first thumbnail only shows the degree knob at work, with settings that clear neither of the first two goals
  const ys1 = lerpYs(lerpYs(FIT_Y[1], FIT_Y[DEMO_DEGREES[0]], move(t, b.g1, 0.8, still)), FIT_Y[DEMO_DEGREES[1]], move(t, b.g2, 0.8, still))
  // the second runs the training: from the zero line to a million steps while todo4 is spoken
  const run = clamp01((t - b.drag) / (b.bends + 1 - b.drag))
  const ys2 = gdY(run <= 0 ? 0 : Math.round(10 ** (run * Math.log10(GD.maxSteps))))
  return (
    <>
      <T x={5} y={9} size={2.8} anchor="start" color={MUTED} o={enter(t, b.lab1 - 0.1, 0.4)}>
        实验一
      </T>
      <T x={15} y={9} size={3.8} anchor="start" weight={600} o={enter(t, b.lab1, 0.4)}>
        背下来，还是学会了
      </T>
      <T x={5} y={15} size={2.8} anchor="start" color={MUTED} o={enter(t, b.knobs, 0.4)}>
        拖：阶数、训练点的个数
      </T>
      {goals.map((g, i) => (
        <T key={i} x={5} y={21 + i * 4.8} size={2.8} anchor="start" o={enter(t, at[i] - 0.2, 0.4)}>
          <span className="tabular" style={{ marginRight: "0.6em", color: "var(--muted-foreground)" }}>
            {i + 1}
          </span>
          {g}
        </T>
      ))}
      <T x={5} y={37} size={3} anchor="start" weight={500} o={enter(t, b.watch - 0.1, 0.4)}>
        盯住：<span style={{ color: TRAIN_C }}>训练损失</span>、<span style={{ color: TEST_C }}>新数据上的损失</span>
      </T>
      <T x={5} y={45} size={2.8} anchor="start" color={MUTED} o={enter(t, b.lab2 - 0.1, 0.4)}>
        实验二
      </T>
      <T x={15} y={45} size={3.8} anchor="start" weight={600} o={enter(t, b.lab2, 0.4)}>
        练得越久越好吗
      </T>
      <T x={5} y={50.5} size={2.8} anchor="start" color={MUTED} o={enter(t, b.drag - 0.1, 0.4)}>
        拖：训练步数
      </T>
      <Thumb B={{ x0: 73, x1: 96, y0: 9, y1: 31 }} ys={ys1} o={enter(t, b.knobs, 0.6) * (1 - enter(t, b.g3 - 0.3, 0.5))} />
      <Thumb B={{ x0: 73, x1: 96, y0: 36, y1: 52 }} ys={ys2} o={enter(t, b.drag, 0.6)} />
      <T x={84.5} y={33.8} size={2.4} color={MUTED} o={enter(t, b.drag, 0.6)}>
        第 <span className="tabular">{fExact(run <= 0 ? 0 : Math.round(10 ** (run * Math.log10(GD.maxSteps))))}</span> 步
      </T>
    </>
  )
}

/** A small copy of the plot: the twelve points and a curve. */
function Thumb({ B, ys, o }: { B: Box; ys: readonly number[]; o: number }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      <rect x={B.x0} y={B.y0} width={B.x1 - B.x0} height={B.y1 - B.y0} stroke="var(--border)" strokeWidth={0.15} opacity={o} />
      <path d={curveD(B, ys)} stroke={FIT_C} strokeWidth={0.4} opacity={o} />
      {TX.map((x, i) => (
        <Dot key={i} x={bx(B, x)} y={by(B, TY[i])} r={0.65} color={TRAIN_C} o={o} />
      ))}
    </Svg>
  )
}

export const film: LessonFilmDef = {
  title: "过拟合",
  audio,
  timing,
  // the 11th degree through every point, its errors on the new points, 0 next to 8.83
  poster: timing.beats.big + 1.2,
  Stage,
  chapters: CHAPTERS,
}

export default function OverfittingFilm() {
  return <LessonFilm film={film} />
}
