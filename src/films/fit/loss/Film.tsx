import * as React from "react"
import { trace } from "@/lab/colors"
import { BEST, LANDSCAPE, N, XS, YS } from "@/widgets/fit/descent"
import { f3, fLoss } from "@/widgets/fit/format"
import { FILM_OUTLIER, FLAT, MIN_SQUARE, START, Y_MEAN, errorsAt, filmOutlier, meanError, meanSqError, type Line } from "@/widgets/fit/loss"
import { LEVELS, MAP_FRAME, clipSegment } from "@/widgets/fit/plots"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Draw, Svg, T, Term, Wire, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, pulse, spring, type LessonFilmDef, type StageProps, type Vec3, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 损失, 3 min 29 s (draft timing, no voice yet), six chapters. The lesson's twelve points carry the film: one line
 * through them, its errors drawn as segments, then as bars, then as squares; then the same line as a dot on the
 * map of the mean squared error over (w, b), the map 梯度下降 opens with.
 *
 * 1 错了多少：一个数
 *   the scatter fades in; a line, two knobs (w, b) on the right; the knobs turn and the line sweeps (ghosts stay)
 *   → 哪一条更好 / 错了多少 → hollow dots on the line (预测), segments down to the points (减去真实的值), 误差 (Term)
 *   → the segments colour by sign (+ above, − below) → carried by the segments: each flies right and becomes a bar
 *   of a signed bar chart → a bracket under the bars, 损失 (Term) → 训练 = 找损失最小的旋钮位置.
 * 2 为什么不能直接平均        carried by the bars, which stay
 *   a dashed line at the bars' mean → 抵消: the up bars and the down bars flash in turn → the line on the left turns
 *   flat at the points' mean height, the bars follow it, the mean line slides to 0 (明显不对 / 正好是零, knock) →
 *   去掉正负号: the down bars flip up (绝对值), 或者平方.
 * 3 均方误差                  carried by the line, which turns back, and the squares growing on its errors
 *   squares on every error → 均方误差 (Term) → one square: 边长 = 误差的绝对值, 面积 = 误差的平方 → the squares fly right into
 *   a row and merge into their average (the number) → ① 不会小于零 → ② 大的更贵: a 1-square and a 2-square, four
 *   1-squares slide into the 2-square → 平均绝对误差 (Term): the two squares flatten into bars of 1 and 2.
 * 4 损失地形                  carried by the scatter, which shrinks left, and the line's dot on the map
 *   the line visits four places, each leaves a dot and its loss on the map → the contours draw in, one is picked
 *   out (一样大) → 损失地形 (Term): the map tilts up into the surface and back down (air) → 谷底 (the cross) → the
 *   dot walks to the bottom, the line on the left with it → 0.059, not zero.
 * 5 选损失，就是选什么算好    carried by the scatter, which grows back; the map fades
 *   one point rises far (离群点, Term) → its square against the other eleven's, as two bars (13 倍多) → the line is
 *   pulled up (the old one stays dashed) → back to the old line, the same with absolute values (1.3 倍) → 选哪种损失
 *   = 什么样的错更要紧.
 * 6 接下来动手做什么          the closing card (fade): the two experiments by their titles on the page, each with
 *   what to do and what to watch, left; right, two lines with their biggest squares, then the map with a few turns
 *   that stop short of the bottom.
 *
 * Every number on screen comes from @/widgets/fit/loss and descent, the lesson's own data and experiments;
 * film.test.ts checks the ones the narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the lesson's experiment colours ─────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const DATA = trace.data
const LINE_C = trace.weights // the line, its knobs, the dot on the map
const POS = trace.fourth // an error above the point
const NEG = trace.third // an error below it
const SQ = trace.loss // squares, the mean squared error, the contours
const ABS_C = trace.second // absolute values
const OUT_C = trace.error // the far point

// ── the model: everything below is computed, nothing typed in ───────────────
/** Chapters 1–3 use one line that is decent but not the best, so its errors are big enough to see. */
const LC: Line = { w: 0.9, b: 1.2 }
const LA: Line = { w: START.w, b: START.b }
/** The two places the knobs pass through in chapter 1 and visit again in chapter 4. */
const S1: Line = { w: 0.4, b: 2.2 }
const S2: Line = { w: 2.4, b: -0.5 }
const OUT = filmOutlier()
const LMIN = LANDSCAPE.minLoss
/** The highlighted point in chapter 1, where 预测 and 真实值 are named. */
const NAMED = 8
/** The demo contour of 一样大: the loss this much above the lowest. */
const SAME_GAP = 1

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  n: N,
  others: N - 1,
  lc: LC,
  lcMean: f3(meanError(LC.w, LC.b)),
  lcSquare: fLoss(meanSqError(LC.w, LC.b)),
  flatMean: f3(meanError(FLAT.w, FLAT.b)),
  flatHeight: Y_MEAN.toFixed(2),
  samples: [LA, S1, S2, LC].map((l) => fLoss(meanSqError(l.w, l.b))),
  same: fLoss(LMIN + SAME_GAP),
  bottom: MIN_SQUARE.toFixed(3),
  squareShare: OUT.squareShare,
  squareShareText: `${Math.floor(OUT.squareShare)} 倍多`,
  absShare: OUT.absShare.toFixed(1),
  pulled: OUT.pulled,
  outlier: FILM_OUTLIER,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)
const lerpLine = (a: Line, c: Line, p: number): Line => ({ w: lerp(a.w, c.w, p), b: lerp(a.b, c.b, p) })

/** A value moved through keys: from each key's time it eases to that key's line over `dur`. */
function keyed(t: number, start: Line, keys: { at: number; to: Line; dur: number }[], still: boolean): Line {
  let cur = start
  for (const k of keys) {
    const p = move(t, k.at, k.dur, still)
    if (p > 0) cur = lerpLine(cur, k.to, p)
  }
  return cur
}

/** The line through the points at time t. */
function lineAt(t: number, b: Beats, still: boolean): Line {
  return keyed(
    t,
    LA,
    [
      { at: b.knobs + 0.8, to: S1, dur: 0.9 },
      { at: b.knobs + 2.0, to: S2, dur: 0.9 },
      { at: b.knobs + 3.2, to: LC, dur: 0.9 },
      { at: b.flatLine, to: FLAT, dur: 1.4 },
      { at: b.mse, to: LC, dur: 1.0 },
      // chapter 4: the visits that leave dots on the map
      { at: b.turnK, to: LA, dur: 0.9 },
      { at: b.each - 0.6, to: S1, dur: 0.9 },
      { at: b.each + 0.8, to: S2, dur: 0.9 },
      { at: b.map + 0.2, to: LC, dur: 0.9 },
      { at: b.reach, to: { w: BEST.w, b: BEST.b }, dur: 1.6 },
      // chapter 5: pulled by the far point
      { at: b.refit + 0.4, to: OUT.pulled, dur: 1.2 },
      // 还是原来那条直线: back to it for the absolute values
      { at: b.switchAbs + 0.6, to: { w: BEST.w, b: BEST.b }, dur: 0.9 },
    ],
    still,
  )
}

/** The data's y at time t: the far point rises in chapter 5. */
function ysAt(t: number, b: Beats, still: boolean): number[] {
  const up = still ? (t >= b.far ? 1 : 0) : clamp01(spring(t, b.far))
  if (up <= 0) return YS as unknown as number[]
  const ys = YS.slice()
  ys[FILM_OUTLIER.index] += FILM_OUTLIER.rise * up
  return ys
}

// ── the scatter: where it sits on the stage ──────────────────────────────────
interface Frame {
  x0: number
  x1: number
  /** stage y of data y = −1 and of data y = 6 */
  yb: number
  yt: number
}
const D_BIG: Frame = { x0: 7, x1: 49, yb: 48, yt: 9 }
const D_SMALL: Frame = { x0: 6, x1: 40, yb: 46, yt: 17 }
const DX: [number, number] = [0, 3.2]
const DY: [number, number] = [-1, 6]
const lerpFrame = (a: Frame, c: Frame, p: number): Frame => ({ x0: lerp(a.x0, c.x0, p), x1: lerp(a.x1, c.x1, p), yb: lerp(a.yb, c.yb, p), yt: lerp(a.yt, c.yt, p) })
const sxOf = (f: Frame) => (x: number) => f.x0 + ((x - DX[0]) / (DX[1] - DX[0])) * (f.x1 - f.x0)
const syOf = (f: Frame) => (y: number) => f.yb - ((y - DY[0]) / (DY[1] - DY[0])) * (f.yb - f.yt)
/** stage units per unit of y: a square on an error is |error| × this on each side */
const kyOf = (f: Frame) => (f.yb - f.yt) / (DY[1] - DY[0])

function frameAt(t: number, b: Beats, still: boolean): Frame {
  let f = D_BIG
  const small = move(t, b.func, 1.4, still)
  if (small > 0) f = lerpFrame(D_BIG, D_SMALL, small)
  const big = move(t, b.outlier, 1.2, still)
  if (big > 0) f = lerpFrame(f, D_BIG, big)
  return f
}

/** The line across the scatter's frame, cut to it. */
function linePath(f: Frame, l: Line): string {
  const c = clipSegment(DX[0], l.w * DX[0] + l.b, DX[1], l.w * DX[1] + l.b, { left: DX[0], right: DX[1], top: DY[0], bottom: DY[1] })
  if (!c) return ""
  const sx = sxOf(f)
  const sy = syOf(f)
  return `M${fx(sx(c[0]))} ${fx(sy(c[1]))}L${fx(sx(c[2]))} ${fx(sy(c[3]))}`
}

/** A rectangle cut to the frame, or null. */
function cutRect(f: Frame, x0: number, y0: number, x1: number, y1: number) {
  const a = Math.max(Math.min(x0, x1), f.x0)
  const c = Math.min(Math.max(x0, x1), f.x1)
  const d = Math.max(Math.min(y0, y1), f.yt)
  const e = Math.min(Math.max(y0, y1), f.yb)
  return c - a > 0.05 && e - d > 0.05 ? { x: a, y: d, width: c - a, height: e - d } : null
}

// ── small parts ──────────────────────────────────────────────────────────────
function Dot({ x, y, r = 0.9, color, o = 1, hollow }: { x: number; y: number; r?: number; color: string; o?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.3 : 0.2} opacity={o} />
}

function Cross({ x, y, s = 1, o = 1, width = 0.4 }: { x: number; y: number; s?: number; o?: number; width?: number }) {
  if (o <= 0.002) return null
  return <path d={`M${x - s} ${y - s}L${x + s} ${y + s}M${x - s} ${y + s}L${x + s} ${y - s}`} stroke={FG} strokeWidth={width} opacity={o} />
}

/** A knob: a dial with a pointer, `a` radians clockwise from straight up. */
function Knob({ x, y, r, a, o = 1 }: { x: number; y: number; r: number; a: number; o?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={FG} strokeWidth={Math.max(0.12, r * 0.05)} />
      <path d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * r * 0.78)} ${fx(y - Math.cos(a) * r * 0.78)}`} stroke={LINE_C} strokeWidth={Math.max(0.15, r * 0.12)} />
    </g>
  )
}
const knobAngle = (v: number, lo: number, hi: number) => -2.36 + ((v - lo) / (hi - lo)) * 4.72

// ── the stage ────────────────────────────────────────────────────────────────
interface Now {
  line: Line
  ys: number[]
  frame: Frame
  errors: number[]
}

function Stage({ t, b, still }: StageProps) {
  const line = lineAt(t, b, still)
  const ys = ysAt(t, b, still)
  const now: Now = { line, ys, frame: frameAt(t, b, still), errors: errorsAt(line.w, line.b, ys) }
  return (
    <>
      <Scatter t={t} b={b} still={still} now={now} />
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

// ── the scatter, from the first frame to the closing card ────────────────────
function Scatter({ t, b, still, now }: SceneProps) {
  const shown = enter(t, 0.2, 0.6) * (1 - enter(t, b.todo1 - 0.2, 0.6))
  if (shown <= 0.002) return null
  const f = now.frame
  const sx = sxOf(f)
  const sy = syOf(f)
  const ky = kyOf(f)
  const { line, ys, errors } = now
  // the line draws itself in, the ghosts of where the knobs passed linger
  const lineDraw = move(t, b.line - 0.2, 0.9, still)
  const ghosts = [
    { l: LA, at: b.knobs + 0.8 },
    { l: S1, at: b.knobs + 2.0 },
    { l: S2, at: b.knobs + 3.2 },
  ]
  // the errors as segments: chapter 1 to 3 on the line, and again in chapters 4 and 5
  const segIn = (i: number) => move(t, b.minus + i * 0.08, 0.5, still)
  const segOut = 1 - enter(t, b.oneNum - 0.1, 0.4) // they fly off as bars (ChapterOne draws them in flight)
  const segBack = enter(t, b.mse + 0.4, 0.5) * (1 - enter(t, b.func, 0.5)) // under the squares
  const segFlat = during(t, b.flatLine, b.mse + 0.5, 0.4, 0.4)
  const segBest = during(t, b.notOnLine - 0.2, b.outlier, 0.4, 0.4)
  const segAbs = enter(t, b.switchAbs, 0.5)
  const signed = enter(t, b.pos, 0.4)
  const hollow = during(t, b.pred, b.oneNum)
  // squares: chapter 3 (they fly off at avgArea) and chapter 5
  const sq3 = (i: number) => clamp01(spring(t, b.square + i * 0.06)) * (1 - enter(t, b.avgArea, 0.15))
  const sq5 = (i: number) => (i === FILM_OUTLIER.index ? clamp01(spring(t, b.alone)) : clamp01(spring(t, b.others + i * 0.04))) * (1 - enter(t, b.switchAbs, 0.5))
  const hiSq = NAMED // the square chapter 3 names: inside the frame, nothing to its left
  const farO = enter(t, b.far - 0.2, 0.4)
  return (
    <>
      <Svg>
        <g opacity={shown}>
          {/* axes */}
          <path d={`M${fx(f.x0)} ${fx(f.yt)}V${fx(f.yb)}H${fx(f.x1)}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={`M${fx(f.x0)} ${fx(sy(0))}H${fx(f.x1)}`} stroke="var(--border)" strokeWidth={0.15} strokeDasharray="0.6 0.6" />
          {/* ghosts of the lines the knobs passed through */}
          {ghosts.map((g, i) => (
            <path key={i} d={linePath(f, g.l)} stroke={LINE_C} strokeWidth={0.22} strokeDasharray="0.8 0.7" opacity={0.5 * during(t, g.at + 0.5, b.err, 0.3, 0.6)} />
          ))}
          {/* chapter 5: the best line before the far point, dashed once the line has moved */}
          <path d={linePath(f, BEST)} stroke={MUTED} strokeWidth={0.25} strokeDasharray="0.8 0.7" opacity={during(t, b.refit + 0.4, b.switchAbs + 0.9, 0.4, 0.5)} />
          {/* squares on the errors */}
          {XS.map((x, i) => {
            const k3 = t < b.func ? sq3(i) : 0
            const k5 = t > b.outlier ? sq5(i) : 0
            const k = Math.max(k3, k5)
            if (k <= 0.002) return null
            const side = Math.abs(errors[i]) * ky * k
            const y0 = sy(ys[i])
            const y1 = y0 - Math.sign(errors[i]) * side
            // a square that would run past the right edge is drawn to the left of its point, never cut
            const left = sx(x) + side > f.x1 ? sx(x) - side : sx(x)
            const r = cutRect(f, left, y0, left + side, y1)
            const out = i === FILM_OUTLIER.index && t > b.outlier
            const named = t < b.func && i === hiSq ? pulse(t, b.areaWord, 1.4) : 0
            return r ? <rect key={i} {...r} fill={out ? OUT_C : SQ} fillOpacity={0.12 + 0.3 * named} stroke={out ? OUT_C : SQ} strokeWidth={0.18 + 0.2 * named} opacity={0.9} /> : null
          })}
          {/* the error segments */}
          {XS.map((x, i) => {
            const o = Math.max(segIn(i) * segOut, segFlat, segBack, segBest, segAbs)
            if (o <= 0.002) return null
            const color = segAbs > 0.01 && t > b.outlier ? ABS_C : signed > 0.5 && t < b.mse ? (errors[i] > 0 ? POS : NEG) : t > b.mse ? SQ : MUTED
            const y0 = sy(ys[i])
            const y1 = lerp(y0, sy(ys[i] + errors[i]), t < b.oneNum ? segIn(i) : 1)
            const c = clipSegment(sx(x), y0, sx(x), y1, { left: f.x0 - 1, right: f.x1 + 1, top: f.yt, bottom: f.yb })
            if (!c) return null
            return <path key={i} d={`M${fx(c[0])} ${fx(c[1])}L${fx(c[2])} ${fx(c[3])}`} stroke={color} strokeWidth={segAbs > 0.01 && t > b.outlier ? 0.55 : 0.4 + 0.25 * segBest} opacity={o} />
          })}
          {/* the line */}
          <path d={linePath(f, line)} stroke={LINE_C} strokeWidth={0.45} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - lineDraw} opacity={lineDraw > 0.001 ? 1 : 0} />
          {/* predictions on the line */}
          {XS.map((x, i) => (
            <Dot key={`h${i}`} x={sx(x)} y={sy(line.w * x + line.b)} r={0.55} color={LINE_C} hollow o={hollow * enter(t, b.pred + i * 0.05, 0.3)} />
          ))}
          {/* the points */}
          {XS.map((x, i) => {
            const isFar = i === FILM_OUTLIER.index
            return <Dot key={`p${i}`} x={sx(x)} y={sy(ys[i])} r={isFar ? lerp(0.75, 1, farO) : 0.75} color={isFar && t > b.far - 0.2 ? OUT_C : DATA} o={enter(t, 0.3 + i * 0.06, 0.4)} />
          })}
        </g>
      </Svg>
      <T x={f.x0 + 1.4} y={f.yt + 0.6} size={2.4} font="var" color={MUTED} o={shown}>
        y
      </T>
      <T x={f.x1} y={f.yb + 2.2} size={2.4} font="var" anchor="end" color={MUTED} o={shown}>
        x
      </T>
    </>
  )
}

// ── 1 错了多少：一个数 ────────────────────────────────────────────────────────
/** The bar chart of the twelve errors, right: baseline at y 30, KB stage units per unit of error. */
const BAR = { x0: 58.4, gap: 3.1, w: 1.5, y: 30, k: 6 }
const barX = (i: number) => BAR.x0 + i * BAR.gap

function ChapterOne({ t, b, still, now }: SceneProps) {
  if (t > b.naive + 0.5) return null
  const f = now.frame
  const sx = sxOf(f)
  const sy = syOf(f)
  const { line, errors } = now
  const knobsO = during(t, b.knobs, b.err - 0.3)
  const angles = [knobAngle(line.w, MAP_FRAME.x[0], MAP_FRAME.x[1]), knobAngle(line.b, MAP_FRAME.y[0], MAP_FRAME.y[1])]
  // the segments fly right and become bars
  const fly = (i: number) => move(t, b.oneNum - 0.1 + i * 0.05, 0.9, still)
  const named = { x: sx(XS[NAMED]), y: sy(YS[NAMED]), yhat: sy(line.w * XS[NAMED] + line.b) }
  const outTop = 1 - enter(t, b.oneNum - 0.3, 0.4)
  return (
    <>
      <Svg>
        {KNOBS.map((k, i) => (
          <Knob key={k.label} x={k.x} y={k.y} r={6} a={angles[i]} o={knobsO} />
        ))}
        {/* segments in flight, then bars */}
        {t >= b.oneNum - 0.2 &&
          t < b.naive &&
          XS.map((x, i) => {
            const p = fly(i)
            const x1 = lerp(sx(x), barX(i), p)
            const top = lerp(sy(YS[i]), BAR.y, p)
            const bot = lerp(sy(YS[i] + errors[i]), BAR.y - errors[i] * BAR.k, p)
            const w = lerp(0.4, BAR.w, p)
            return <path key={i} d={`M${fx(x1)} ${fx(top)}L${fx(x1)} ${fx(bot)}`} stroke={errors[i] > 0 ? POS : NEG} strokeWidth={w} strokeLinecap="butt" />
          })}
        {/* the bars' baseline, and the bracket that makes them one number */}
        <path d={`M${BAR.x0 - 1.5} ${BAR.y}H${barX(N - 1) + 1.5}`} stroke={MUTED} strokeWidth={0.2} opacity={enter(t, b.oneNum + 0.6, 0.4)} />
        <path d={`M${BAR.x0 - 1} 41.5v1.2H${barX(N - 1) + 1}v-1.2M${(BAR.x0 + barX(N - 1)) / 2} 42.7v1.3`} stroke={FG} strokeWidth={0.25} opacity={during(t, b.lossWord - 0.3, b.naive)} />
      </Svg>
      {KNOBS.map((k) => (
        <T key={k.label} x={k.x} y={k.y + 9} size={3} font="var" color={MUTED} o={knobsO}>
          {k.label}
        </T>
      ))}
      <T x={75} y={37} size={3.2} weight={600} o={during(t, b.better, b.err - 0.3)}>
        哪一条更好？
      </T>
      <T x={75} y={43} size={2.8} o={during(t, b.howWrong, b.err - 0.3)}>
        先要说清：错了多少
      </T>
      {/* 预测 and 真实值 at one point */}
      <Svg>
        <circle cx={named.x} cy={named.y} r={1.7} stroke={DATA} strokeWidth={0.25} opacity={during(t, b.minus - 0.3, b.twelve) * outTop} />
        <circle cx={named.x} cy={named.yhat} r={1.7} stroke={LINE_C} strokeWidth={0.25} opacity={during(t, b.pred, b.twelve) * outTop} />
      </Svg>
      <T x={named.x + 2.2} y={named.yhat + 2.2} size={2.4} anchor="start" color={LINE_C} o={during(t, b.pred, b.twelve) * outTop}>
        预测
      </T>
      <T x={named.x - 2.2} y={named.y - 1.6} size={2.4} anchor="end" color={DATA} o={during(t, b.minus, b.twelve) * outTop}>
        真实值
      </T>
      <Term x={75} y={14} word="误差" gloss="预测 − 真实值" o={during(t, b.errWord, b.oneNum - 0.2)} scale={lerp(1.15, 1, spring(t, b.errWord))} />
      <T x={75} y={25} size={2.8} o={during(t, b.twelve, b.oneNum - 0.3)} className="tabular">
        {N} 个点，{N} 个误差
      </T>
      <T x={75} y={31} size={2.6} weight={600} color={POS} o={during(t, b.pos, b.oneNum - 0.3)}>
        + 直线比点高：误差是正的
      </T>
      <T x={75} y={36} size={2.6} weight={600} color={NEG} o={during(t, b.neg, b.oneNum - 0.3)}>
        − 直线比点低：误差是负的
      </T>
      <T x={75} y={13} size={2.8} o={during(t, b.oneNum, b.trainWord - 0.2)} className="tabular">
        {N} 个误差 → 合成一个数
      </T>
      <Term x={70} y={47.5} word="损失" o={during(t, b.lossWord, b.naive)} scale={lerp(1.2, 1, spring(t, b.lossWord))} />
      <T x={76} y={47.5} size={2.8} anchor="start" weight={600} o={during(t, b.smaller, b.naive)}>
        越小越好
      </T>
      <T x={75} y={9.5} size={2.6} o={during(t, b.trainWord, b.naive)}>
        训练：找让损失尽量小的旋钮位置
      </T>
      <T x={75} y={14} size={2.8} weight={600} o={during(t, b.matters, b.naive)}>
        这个数怎么算，很要紧
      </T>
    </>
  )
}
const KNOBS = [
  { x: 66, y: 21, label: "w" },
  { x: 84, y: 21, label: "b" },
]

// ── 2 为什么不能直接平均 ─────────────────────────────────────────────────────
function ChapterTwo({ t, b, still, now }: SceneProps) {
  if (t < b.naive - 0.5 || t > b.mse + 1) return null
  const f = now.frame
  const sx = sxOf(f)
  const sy = syOf(f)
  const { line, errors } = now
  const out = 1 - enter(t, b.mse - 0.1, 0.6)
  // the down bars flip up: absolute values
  const flip = move(t, b.absWord - 0.2, 0.8, still)
  const shown = errors.map((e) => (e < 0 ? lerp(e, -e, flip) : e))
  const mean = meanError(line.w, line.b)
  const meanY = BAR.y - mean * BAR.k
  const meanO = during(t, b.avg, b.dropSign, 0.4, 0.4)
  const flashPos = pulse(t, b.cancelWord - 0.2, 0.8)
  const flashNeg = pulse(t, b.cancelWord + 0.5, 0.8)
  const zero = pulse(t, b.zero, 1.2)
  const flatStart = { x: sx(DX[0]), y: sy(line.w * DX[0] + line.b) }
  return (
    <>
      <Svg>
        <g opacity={out}>
          {t >= b.naive &&
            shown.map((e, i) => {
            const pos = errors[i] > 0
            const lit = pos ? flashPos : flashNeg
            return (
              <path
                key={i}
                d={`M${fx(barX(i))} ${BAR.y}L${fx(barX(i))} ${fx(BAR.y - e * BAR.k)}`}
                stroke={flip > 0.5 ? ABS_C : pos ? POS : NEG}
                strokeWidth={BAR.w + 0.6 * lit}
                strokeLinecap="butt"
              />
            )
          })}
          <path d={`M${BAR.x0 - 1.5} ${BAR.y}H${barX(N - 1) + 1.5}`} stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${BAR.x0 - 1.5} ${fx(meanY)}H${barX(N - 1) + 1.5}`} stroke={FG} strokeWidth={0.3 + 0.3 * zero} strokeDasharray="1 0.7" opacity={meanO} />
        </g>
      </Svg>
      <T x={75} y={48} size={2.8} weight={600} o={meanO * out} className="tabular" scale={1 + 0.3 * zero}>
        虚线：误差直接平均 {f3(mean)}
      </T>
      <T x={75} y={9.5} size={2.8} weight={600} o={during(t, b.cancelWord - 0.2, b.dropSign - 0.2)}>
        正的和负的，互相抵消
      </T>
      <T x={flatStart.x + 1} y={flatStart.y - 2.2} size={2.4} anchor="start" color={LINE_C} o={during(t, b.avgHeight, b.mse)} className="tabular">
        平均高度 {Y_MEAN.toFixed(2)}
      </T>
      <T x={28} y={13} size={3.2} weight={600} color={OUT_C} o={during(t, b.wrong, b.mse)}>
        明显不对
      </T>
      <T x={75} y={9.5} size={2.8} weight={600} o={during(t, b.dropSign, b.mse)}>
        先去掉正负号
      </T>
      <T x={66} y={14.5} size={2.8} color={ABS_C} weight={600} o={during(t, b.absWord, b.mse)}>
        取绝对值
      </T>
      <T x={84} y={14.5} size={2.8} color={SQ} weight={600} o={during(t, b.sqWord, b.mse)}>
        或者取平方
      </T>
    </>
  )
}

// ── 3 均方误差 ───────────────────────────────────────────────────────────────
const ROW = { x0: 57, x1: 94, base: 36, gap: 0.7 }

function ChapterThree({ t, b, still }: SceneProps) {
  if (t < b.mse - 0.5 || t > b.func + 0.8) return null
  const f = D_BIG
  const sx = sxOf(f)
  const sy = syOf(f)
  const ky = kyOf(f)
  const errs = errorsAt(LC.w, LC.b)
  // the row: the squares at a common scale that fits 57…94
  const sides = errs.map((e) => Math.abs(e) * ky)
  const k = Math.min(1, (ROW.x1 - ROW.x0 - ROW.gap * (N - 1)) / sides.reduce((s, v) => s + v, 0))
  const rowX: number[] = []
  sides.reduce((x, s) => (rowX.push(x), x + s * k + ROW.gap), ROW.x0)
  const avgSide = Math.sqrt(sides.reduce((s, v) => s + v * v, 0) / N) * k
  const flyP = (i: number) => move(t, b.avgArea + i * 0.04, 0.9, still)
  const merge = move(t, b.avgArea + 2.0, 1.0, still)
  const rowO = 1 - enter(t, b.pricier - 0.4, 0.4)
  // the demo: 1 and 2
  const U = 4.6
  const small = { x: 60, y: 37 - U }
  const big = { x: 76, y: 37 - 2 * U }
  const flatten = move(t, b.onlyTwo - 0.2, 0.9, still)
  const demoO = enter(t, b.double - 0.4, 0.4) * (1 - enter(t, b.func - 0.2, 0.5))
  const bigO = enter(t, b.double + 0.3, 0.4) * (1 - enter(t, b.func - 0.2, 0.5))
  const slide = (q: number) => move(t, b.fourOnes - 0.6 + q * 0.25, 0.8, still)
  const quads = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]
  const hx = sx(XS[NAMED])
  const hy = sy(YS[NAMED])
  return (
    <>
      <Svg>
        {/* the squares fly from the scatter into a row, then merge into their average */}
        {t >= b.avgArea - 0.1 &&
          sides.map((s, i) => {
            const p = flyP(i)
            const fromX = sx(XS[i]) + s > f.x1 ? sx(XS[i]) - s : sx(XS[i])
            const fromY = sy(YS[i]) - (errs[i] > 0 ? s : 0) // the square's top on the scatter
            const toX = lerp(rowX[i], 75 - avgSide / 2, merge)
            const side = lerp(lerp(s, s * k, p), avgSide, merge)
            const toY = ROW.base - side
            const x = lerp(fromX, toX, p)
            const y = lerp(fromY, toY, p)
            return <rect key={i} x={fx(x)} y={fx(y)} width={fx(side)} height={fx(side)} fill={SQ} fillOpacity={0.15 + 0.25 * merge} stroke={SQ} strokeWidth={0.18} opacity={rowO * (merge > 0.98 && i > 0 ? 0 : 1)} />
          })}
        {/* 1 and 2 */}
        <g opacity={demoO}>
          <rect x={small.x} y={lerp(small.y, 37 - 0.9, flatten)} width={U} height={lerp(U, 0.9, flatten)} fill={lerp(0, 1, flatten) > 0.5 ? ABS_C : SQ} fillOpacity={0.25} stroke={flatten > 0.5 ? ABS_C : SQ} strokeWidth={0.22} />
        </g>
        <g opacity={bigO}>
          <rect x={big.x} y={lerp(big.y, 37 - 0.9, flatten)} width={2 * U} height={lerp(2 * U, 0.9, flatten)} fill={flatten > 0.5 ? ABS_C : SQ} fillOpacity={0.25} stroke={flatten > 0.5 ? ABS_C : SQ} strokeWidth={0.22} />
          <path d={`M${big.x + U} ${big.y}V${big.y + 2 * U}M${big.x} ${big.y + U}H${big.x + 2 * U}`} stroke={SQ} strokeWidth={0.15} strokeDasharray="0.5 0.5" opacity={enter(t, b.four, 0.4) * (1 - flatten)} />
          {quads.map(([qx, qy], q) => {
            const p = slide(q)
            if (p <= 0.001 || flatten > 0.02) return null
            return <rect key={q} x={fx(lerp(small.x, big.x + qx * U, p))} y={fx(lerp(small.y, big.y + qy * U, p))} width={U} height={U} fill={SQ} fillOpacity={0.3} stroke={SQ} strokeWidth={0.2} />
          })}
        </g>
        {/* the named square on the scatter: its side is the error */}
        <path d={`M${fx(hx)} ${fx(hy)}V${fx(hy + Math.abs(errs[NAMED]) * ky)}`} stroke={FG} strokeWidth={0.5} opacity={during(t, b.sideLen, b.avgArea - 0.2)} />
      </Svg>
      <Term x={75} y={12} word="均方误差" gloss="误差平方的平均" color={SQ} o={during(t, b.mseWord, b.effect1 - 0.3)} scale={lerp(1.15, 1, spring(t, b.mseWord))} />
      <T x={hx - 1.2} y={hy - 1} size={2.4} anchor="end" o={during(t, b.sideLen, b.avgArea - 0.2)}>
        边长 = 误差的绝对值
      </T>
      <T x={hx - 1.2} y={hy + 2.6} size={2.4} anchor="end" color={SQ} weight={600} o={during(t, b.areaWord, b.avgArea - 0.2)}>
        面积 = 误差的平方
      </T>
      <T x={75} y={41} size={3.2} weight={600} color={SQ} o={enter(t, b.avgArea + 2.9, 0.4) * rowO} className="tabular">
        均方误差 {fLoss(meanSqError(LC.w, LC.b))}
      </T>
      <T x={75} y={45.5} size={2.4} color={MUTED} o={enter(t, b.avgArea + 3.1, 0.4) * rowO}>
        这些面积的平均
      </T>
      <T x={75} y={9.5} size={2.6} o={during(t, b.effect1, b.mae - 0.2)}>
        ① 平方不会小于零：没法抵消
      </T>
      <T x={75} y={14} size={2.6} weight={600} o={during(t, b.pricier, b.mae - 0.2)}>
        ② 大的误差更贵
      </T>
      <T x={small.x + U / 2} y={40.5} size={2.4} o={demoO} className="tabular">
        误差 1
      </T>
      <T x={big.x + U} y={40.5} size={2.4} o={bigO} className="tabular">
        误差 2
      </T>
      <T x={small.x + U / 2} y={44} size={2.6} weight={600} color={SQ} o={demoO * (1 - flatten)} className="tabular">
        平方 1
      </T>
      <T x={big.x + U} y={44} size={2.6} weight={600} color={SQ} o={bigO * enter(t, b.four - 0.1, 0.3) * (1 - flatten)} className="tabular">
        平方 4
      </T>
      <T x={75} y={49.5} size={2.8} weight={600} o={during(t, b.oneTwo + 0.4, b.maeWord - 0.2)}>
        一个误差 2，抵得上四个误差 1
      </T>
      <Term x={75} y={12} word="平均绝对误差" gloss="误差绝对值的平均" color={ABS_C} o={during(t, b.maeWord, b.func)} scale={lerp(1.15, 1, spring(t, b.maeWord))} />
      <T x={small.x + U / 2} y={44} size={2.6} weight={600} color={ABS_C} o={demoO * flatten} className="tabular">
        绝对值 1
      </T>
      <T x={big.x + U} y={44} size={2.6} weight={600} color={ABS_C} o={bigO * flatten} className="tabular">
        绝对值 2
      </T>
      <T x={75} y={49.5} size={2.8} weight={600} color={ABS_C} o={enter(t, b.onlyTwo, 0.4) * (1 - enter(t, b.func - 0.2, 0.5))}>
        两倍，也只是两倍
      </T>
    </>
  )
}

// ── the map of the mean squared error over (w, b), chapters 4 and 6 ──────────
type P3 = Vec3 | null
const [W0, W1] = MAP_FRAME.x
const [B0, B1] = MAP_FRAME.y
const lift = (L: number) => 0.85 * Math.log1p((L - LMIN) / 2)
const world = (w: number, b: number, L = meanSqError(w, b)): Vec3 => [w - BEST.w, b - BEST.b, lift(L)]
const inFrame = (w: number, b: number) => w >= W0 - 1e-9 && w <= W1 + 1e-9 && b >= B0 - 1e-9 && b <= B1 + 1e-9

/** The contour `gap` above the lowest loss: an ellipse round the bottom, at its height. */
function ring(gap: number, n = 200): P3[] {
  const rf = Math.sqrt((2 * gap) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * gap) / LANDSCAPE.steep)
  const [fw, fb] = LANDSCAPE.flatDir
  const [tw, tb] = LANDSCAPE.steepDir
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI
    const w = BEST.w + rf * Math.cos(a) * fw + rs * Math.sin(a) * tw
    const b = BEST.b + rf * Math.cos(a) * fb + rs * Math.sin(a) * tb
    return inFrame(w, b) ? world(w, b, LMIN + gap) : null
  })
}
const RINGS = LEVELS.map((g) => ring(g))
/** Where on the SAME_GAP ring the three dots of 一样大 sit. */
const SAME_AT = [0.15, 0.5, 0.85].map((u) => {
  const a = u * 2 * Math.PI
  const rf = Math.sqrt((2 * SAME_GAP) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * SAME_GAP) / LANDSCAPE.steep)
  return {
    w: BEST.w + rf * Math.cos(a) * LANDSCAPE.flatDir[0] + rs * Math.sin(a) * LANDSCAPE.steepDir[0],
    b: BEST.b + rf * Math.cos(a) * LANDSCAPE.flatDir[1] + rs * Math.sin(a) * LANDSCAPE.steepDir[1],
  }
})
/** Grid lines of the surface every 0.5, for the tilt. */
const GRID: Vec3[][] = (() => {
  const lines: Vec3[][] = []
  const n = 40
  for (let w = W0; w <= W1 + 1e-9; w += 0.5) lines.push(Array.from({ length: n + 1 }, (_, j) => world(w, B0 + ((B1 - B0) * j) / n)))
  for (let b = B0; b <= B1 + 1e-9; b += 0.5) lines.push(Array.from({ length: n + 1 }, (_, i) => world(W0 + ((W1 - W0) * i) / n, b)))
  return lines
})()

// the top view is the lesson's map: 4.6 stage units per unit of w or b, the frame at x 59…91.2, y 8…44.8
const S = 4.6
const BOX = { left: 59, top: 8, right: 59 + (W1 - W0) * S, bottom: 8 + (B1 - B0) * S }
const TOP: View3 = { yaw: 0, pitch: Math.PI / 2, scale: S, cx: BOX.left + (BEST.w - W0) * S, cy: BOX.top + (B1 - BEST.b) * S }
function aim(v: Omit<View3, "cx" | "cy">, p: Vec3, x: number, y: number): View3 {
  const [sx, sy] = project({ ...v, cx: 0, cy: 0 }, p)
  return { ...v, cx: x - sx, cy: y - sy }
}
const TILT = aim({ yaw: -0.5, pitch: 0.62, scale: 3.6 }, [0, 0, 0], 75, 36)

const xy = (v: View3, p: Vec3) => {
  const [x, y] = project(v, p)
  return [x, y] as const
}
/** A polyline in the world as a path, broken where points are missing. */
function pathOf(v: View3, pts: P3[]): string {
  let d = ""
  let pen = false
  for (const p of pts) {
    if (!p) {
      pen = false
      continue
    }
    const [x, y] = xy(v, p)
    d += `${pen ? "L" : "M"}${fx(x)} ${fx(y)}`
    pen = true
  }
  return d
}
const pieces = (pts: P3[]) => {
  const out: Vec3[][] = []
  let cur: Vec3[] = []
  for (const p of pts) {
    if (p) cur.push(p)
    else if (cur.length) {
      out.push(cur)
      cur = []
    }
  }
  if (cur.length) out.push(cur)
  return out
}
const RING_PIECES = RINGS.map(pieces)

function MapFrame({ v, o, top }: { v: View3; o: number; top: number }) {
  if (o <= 0.002) return null
  const c = [
    [W0, B0],
    [W1, B0],
    [W1, B1],
    [W0, B1],
  ].map(([w, b]) => xy(v, [w - BEST.w, b - BEST.b, 0]))
  const at = (w: number, b: number) => xy(v, [w - BEST.w, b - BEST.b, 0])
  return (
    <>
      <Svg>
        <path d={`M${c.map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L")}Z`} stroke="var(--border)" strokeWidth={0.2} opacity={o} />
      </Svg>
      {[-2, 0, 2, 4].map((w) => {
        const [x, y] = at(w, B0)
        return (
          <T key={`w${w}`} x={x} y={y + 2.2} size={2.4} color={FAINT} o={o * top} className="tabular">
            {String(w).replace("-", "−")}
          </T>
        )
      })}
      {[-2, 0, 2, 4].map((b) => {
        const [x, y] = at(W0, b)
        return (
          <T key={`b${b}`} x={x - 1.2} y={y} size={2.4} anchor="end" color={FAINT} o={o * top} className="tabular">
            {String(b).replace("-", "−")}
          </T>
        )
      })}
      <T x={at(W1 - 0.35, B0 + 0.5)[0]} y={at(W1 - 0.35, B0 + 0.5)[1]} size={2.6} font="var" color={MUTED} o={o * top}>
        w
      </T>
      <T x={at(W0 + 0.35, B1 - 0.5)[0]} y={at(W0 + 0.35, B1 - 0.5)[1]} size={2.6} font="var" color={MUTED} o={o * top}>
        b
      </T>
    </>
  )
}

// ── 4 损失地形 ───────────────────────────────────────────────────────────────
function ChapterFour({ t, b, still, now }: SceneProps) {
  if (t < b.func - 0.2 || t > b.outlier + 1) return null
  const out = 1 - enter(t, b.outlier - 0.2, 0.6)
  const shown = enter(t, b.func + 0.5, 0.6) * out
  // the tilt: up at 损失地形, back down for 谷底
  const up = move(t, b.terrainWord, 1.6, still)
  const down = move(t, b.inner + 1.4, 1.5, still)
  const tilt = up * (1 - down)
  const v = lerpView(TOP, TILT, tilt)
  const top = 1 - tilt
  const drawP = (k: number) => move(t, b.contour - 0.2 + (LEVELS.length - 1 - k) * 0.12, 0.9, still)
  const same = during(t, b.same, b.terrainWord - 0.3)
  // the dot: the line's (w, b)
  const [dx, dy] = xy(v, world(now.line.w, now.line.b))
  const samples = [
    { l: LA, at: b.turnK + 0.9 },
    { l: S1, at: b.each + 0.3 },
    { l: S2, at: b.each + 1.7 },
    { l: LC, at: b.map + 1.1 },
  ]
  const samplesO = (at: number) => enter(t, at, 0.3) * (1 - enter(t, b.terrainWord - 0.3, 0.4)) * out
  const labelsO = (at: number) => enter(t, at, 0.3) * (1 - enter(t, b.contour - 0.3, 0.4))
  const [bx, by] = xy(v, [0, 0, 0])
  const f = now.frame
  return (
    <>
      <Svg>
        <g opacity={shown}>
          <Wire view={v} lines={GRID} o={tilt * 0.6} fade={0.5} stroke={MUTED} strokeWidth={0.12} />
          {RING_PIECES.map((ps, k) =>
            tilt > 0.002 || !(drawP(k) < 1)
              ? ps.map((p, j) => <path key={`${k}-${j}`} d={pathOf(v, p)} stroke={SQ} strokeWidth={LEVELS[k] === SAME_GAP ? 0.2 + 0.4 * same : 0.2} opacity={0.75} />)
              : ps.map((p, j) => <Draw key={`${k}-${j}`} d={pathOf(v, p)} p={drawP(k)} stroke={SQ} strokeWidth={0.2} opacity={0.75} />),
          )}
          {SAME_AT.map((s, i) => {
            const [x, y] = xy(v, world(s.w, s.b))
            return <Dot key={i} x={x} y={y} r={0.65} color={SQ} o={during(t, b.same, b.terrainWord - 0.3)} />
          })}
          {samples.map((s, i) => {
            const [x, y] = xy(v, world(s.l.w, s.l.b))
            return <Dot key={i} x={x} y={y} r={0.6} color={LINE_C} o={samplesO(s.at)} />
          })}
          <Cross x={bx} y={by} s={0.9 + 0.5 * pulse(t, b.bottomWord, 1)} width={0.4} o={enter(t, b.bottomWord - 0.2, 0.4)} />
          <Dot x={dx} y={dy} r={0.95} color={LINE_C} o={enter(t, b.func + 0.8, 0.4) * out} />
        </g>
      </Svg>
      <MapFrame v={v} o={shown} top={top} />
      {samples.map((s, i) => {
        const [x, y] = xy(v, world(s.l.w, s.l.b))
        return (
          <T key={i} x={x + 1.3} y={y} size={2.4} anchor="start" color={LINE_C} o={labelsO(s.at)} className="tabular">
            {fLoss(meanSqError(s.l.w, s.l.b))}
          </T>
        )
      })}
      <T x={(f.x0 + f.x1) / 2} y={11} size={2.8} weight={600} o={during(t, b.dataStill, b.each - 0.2)}>
        数据不动，只拧旋钮
      </T>
      <T x={(f.x0 + f.x1) / 2} y={11} size={2.6} o={during(t, b.each, b.same - 0.2)}>
        每到一个位置，算出一个均方误差
      </T>
      <T x={4} y={11} size={2.4} anchor="start" color={SQ} weight={600} o={during(t, b.same, b.terrainWord - 0.3)} className="tabular">
        加粗的等高线上，均方误差都是 {FILM_NUMBERS.same}
      </T>
      <Term x={(f.x0 + f.x1) / 2} y={9} word="损失地形" gloss="每组旋钮位置的损失，画成一张图" color={SQ} o={during(t, b.terrainWord, b.reach)} scale={lerp(1.15, 1, spring(t, b.terrainWord))} />
      {/* the height is log-compressed (see lift), so say so while it is a surface */}
      <T x={75} y={54.6} size={2} color={MUTED} o={tilt}>
        为看清谷底，画面压低了高处
      </T>
      <T x={75} y={51} size={2.6} weight={600} o={during(t, b.inner, b.bottomWord)}>
        越往里，损失越小
      </T>
      <T x={bx + 2} y={by - 2.4} size={2.6} anchor="start" weight={600} o={during(t, b.bottomWord, b.outlier - 0.3)} className="film-halo">
        谷底
      </T>
      <T x={(f.x0 + f.x1) / 2} y={11} size={2.8} weight={600} color={LINE_C} o={during(t, b.bestLine, b.outlier - 0.3)}>
        均方误差下最好的直线
      </T>
      <T x={4} y={51.5} size={2.6} anchor="start" o={during(t, b.notOnLine, b.outlier - 0.3)}>
        点不在一条线上，最好的直线也有误差
      </T>
      <T x={75} y={51} size={2.6} weight={600} color={SQ} o={during(t, b.bottomVal - 0.1, b.outlier - 0.3)} className="tabular">
        谷底的均方误差
        <span style={{ display: "inline-block", fontSize: "1.3em", margin: "0 0.2em 0 0.35em", transform: `scale(${t >= b.bottomVal ? lerp(1.3, 1, spring(t, b.bottomVal)) : 1})` }}>{FILM_NUMBERS.bottom}</span>
        ，不是 0
      </T>
      <AxisNames t={t} b={b} v={v} top={top} out={out} />
    </>
  )
}

/** 横着是一个旋钮，竖着是另一个: the axes' names, said. */
function AxisNames({ t, b, v, top, out }: { t: number; b: Beats; v: View3; top: number; out: number }) {
  const [wx, wy] = xy(v, [W1 - BEST.w, B0 - BEST.b, 0])
  const [bx, by] = xy(v, [W0 - BEST.w, B1 - BEST.b, 0])
  const o = top * out
  return (
    <>
      <T x={wx} y={wy + 5.4} size={2.6} anchor="end" weight={600} color={LINE_C} o={during(t, b.axes, b.terrainWord - 0.3) * o}>
        横着：旋钮 w
      </T>
      <T x={bx} y={by - 2.6} size={2.6} anchor="start" weight={600} color={LINE_C} o={during(t, b.other, b.terrainWord - 0.3) * o}>
        竖着：旋钮 b
      </T>
    </>
  )
}

// ── 5 选损失，就是选什么算好 ─────────────────────────────────────────────────
const PAIR = { x0: 70, len: 24 }

function ChapterFive({ t, b, still, now }: SceneProps) {
  if (t < b.outlier - 0.5 || t > b.todo1 + 1) return null
  const out = 1 - enter(t, b.todo1 - 0.3, 0.6)
  const f = now.frame
  const sx = sxOf(f)
  const sy = syOf(f)
  const k = FILM_OUTLIER.index
  const farX = sx(XS[k])
  const farY = sy(now.ys[k])
  const pairs = [
    { head: "均方误差", y: 21, ratio: OUT.squareShare, label: FILM_NUMBERS.squareShareText, color: SQ, a: b.alone, c: b.others, r: b.thirteen },
    { head: "平均绝对误差", y: 36, ratio: OUT.absShare, label: `${FILM_NUMBERS.absShare} 倍`, color: ABS_C, a: b.switchAbs + 0.2, c: b.switchAbs + 0.8, r: b.onePoint3 },
  ]
  return (
    <>
      <Svg>
        {pairs.map((p, i) => {
          const one = move(t, p.a, 0.8, still)
          const rest = move(t, p.c, 0.8, still)
          return (
            <g key={i} opacity={out}>
              <path d={`M${PAIR.x0} ${p.y + 4}H${fx(PAIR.x0 + PAIR.len * one)}`} stroke={OUT_C} strokeWidth={1.6} strokeLinecap="butt" opacity={one > 0.001 ? 1 : 0} />
              <path d={`M${PAIR.x0} ${p.y + 8}H${fx(PAIR.x0 + (PAIR.len / p.ratio) * rest)}`} stroke={p.color} strokeWidth={1.6} strokeLinecap="butt" opacity={rest > 0.001 ? 1 : 0} />
            </g>
          )
        })}
      </Svg>
      <T x={75} y={9.5} size={2.8} weight={600} o={during(t, b.say, b.outWord - 0.2)}>
        平方让大的误差在损失里占大头
      </T>
      <T x={75} y={14} size={2.6} o={during(t, b.cost, b.outWord - 0.2)}>
        这也是它的代价
      </T>
      <T x={farX + 1.6} y={farY} size={2.4} anchor="start" color={OUT_C} o={during(t, b.typo, b.alone - 0.2)}>
        比如记错了的数据
      </T>
      <Term x={75} y={10.5} word="离群点" gloss="离别的点特别远的点" color={OUT_C} o={during(t, b.outWord, b.chooseLoss - 0.3)} scale={lerp(1.15, 1, spring(t, b.outWord))} />
      <T x={28} y={51.5} size={2.4} color={LINE_C} o={during(t, b.orig, b.refit + 0.4) * out}>
        紫线：原来那条最好的直线
      </T>
      <T x={28} y={51.5} size={2.4} color={LINE_C} o={during(t, b.refit + 1.2, b.switchAbs + 0.4)}>
        直线被往上拉，虚线是原来的
      </T>
      <T x={28} y={51.5} size={2.4} color={LINE_C} o={during(t, b.switchAbs + 0.9, b.todo1 - 0.3)}>
        回到原来那条直线，按绝对值算
      </T>
      {pairs.map((p, i) => (
        <React.Fragment key={i}>
          <T x={57} y={p.y} size={2.6} anchor="start" weight={600} color={p.color} o={enter(t, p.a - 0.2, 0.4) * out}>
            {p.head}
          </T>
          <T x={PAIR.x0 - 1} y={p.y + 4} size={2.4} anchor="end" color={OUT_C} o={enter(t, p.a, 0.4) * out}>
            这一个点
          </T>
          <T x={PAIR.x0 - 1} y={p.y + 8} size={2.4} anchor="end" color={MUTED} o={enter(t, p.c, 0.4) * out} className="tabular">
            另外 {N - 1} 个点
          </T>
          <T x={PAIR.x0 + PAIR.len} y={p.y} size={3.2} anchor="end" weight={600} o={enter(t, p.r - 0.1, 0.4) * out} className="tabular" scale={lerp(1.25, 1, spring(t, p.r))}>
            {p.label}
          </T>
        </React.Fragment>
      ))}
      <T x={75} y={50.5} size={2.6} weight={600} o={during(t, b.chooseLoss, b.todo1 - 0.3)}>
        选损失，就是在定什么样的错更要紧
      </T>
      <T x={75} y={9.5} size={2.6} o={during(t, b.moves, b.todo1 - 0.3)}>
        损失换了，最好的直线也可能跟着换
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
/** The first experiment in small: two lines on the data, each with a square on its biggest error. Not one of its rounds. */
const CARD_LINES: { name: string; l: Line; color: string }[] = [
  { name: "甲", l: LC, color: trace.second },
  { name: "乙", l: { w: 2, b: 0.2 }, color: trace.fourth },
]
const D_CARD: Frame = { x0: 57, x1: 95, yb: 49, yt: 9 }
/** The second experiment in small: a few turns, one knob at a time, that stop well short of the bottom. */
export const CARD_WAY: Line[] = [LA, { w: 0.2, b: 3.5 }, { w: 0.2, b: 2.4 }, { w: 0.8, b: 2.4 }, { w: 0.8, b: 1.7 }]
function wayAt(p: number): Line {
  const n = CARD_WAY.length - 1
  const x = clamp01(p) * n
  const i = Math.min(n - 1, Math.floor(x))
  return lerpLine(CARD_WAY[i], CARD_WAY[i + 1], x - i)
}

function CardRound({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const f = D_CARD
  const sx = sxOf(f)
  const sy = syOf(f)
  const grown = enter(t, b.reveal, 0.6)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${f.x0} ${f.yt}L${f.x0} ${f.yb}L${f.x1} ${f.yb}`} fill="none" stroke="var(--border)" strokeWidth={0.2} />
          {CARD_LINES.map(({ name, l, color }) => {
            const e = errorsAt(l.w, l.b)
            const k = e.reduce((m, v, i) => (Math.abs(v) > Math.abs(e[m]) ? i : m), 0)
            const side = Math.abs(e[k]) * kyOf(f) * grown
            const top = e[k] > 0 ? sy(YS[k]) - side : sy(YS[k])
            const left = sx(XS[k]) + side > f.x1 ? sx(XS[k]) - side : sx(XS[k])
            return (
              <g key={name}>
                {side > 0.05 && <rect x={left} y={top} width={side} height={side} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={0.3 + 0.35 * pulse(t, b.watchSq, 1.2)} />}
                <path d={linePath(f, l)} stroke={color} strokeWidth={0.4} fill="none" />
              </g>
            )
          })}
          {XS.map((x, i) => (
            <Dot key={i} x={sx(x)} y={sy(YS[i])} r={0.7} color={DATA} />
          ))}
        </g>
      </Svg>
      {CARD_LINES.map(({ name, l, color }) => (
        <T key={name} x={f.x1 + 1.8} y={sy(l.w * DX[1] + l.b)} size={2.6} weight={600} color={color} o={o}>
          {name}
        </T>
      ))}
    </>
  )
}

function ChapterSix({ t, b, still }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 + 0.3, 0.6)
  const second = enter(t, b.exp2 - 0.2, 0.6)
  const p = move(t, b.howLow - 0.4, 3, still)
  const at = wayAt(p)
  const v = TOP
  const [dx, dy] = xy(v, world(at.w, at.b))
  const steps = Math.max(1, Math.round(p * 60))
  const trail = Array.from({ length: steps + 1 }, (_, i) => wayAt((i / steps) * p)).map((l) => world(l.w, l.b))
  const [bx, by] = xy(v, [0, 0, 0])
  const rows: { at: number; y: number; text: React.ReactNode }[] = [
    { at: b.betFirst, y: 14.5, text: "图上两条线，先押哪条错得少" },
    { at: b.reveal, y: 18.5, text: "再揭晓；换个裁判，把远点挪一挪" },
    { at: b.hidden, y: 37, text: "图藏起来：两个旋钮，一个损失" },
    { at: b.howLow, y: 41, text: "看你能把它拧多低" },
  ]
  return (
    <>
      <CardRound t={t} b={b} o={card * (1 - second)} />
      <Svg>
        <g opacity={card * second}>
          {RING_PIECES.map((ps, k) => ps.map((pp, j) => <path key={`${k}-${j}`} d={pathOf(v, pp)} stroke={SQ} strokeWidth={0.2} opacity={0.6} />))}
          <Cross x={bx} y={by} s={0.9} width={0.4} />
          <path d={pathOf(v, trail)} stroke={LINE_C} strokeWidth={0.35 + 0.3 * pulse(t, b.watchPath, 1.2)} fill="none" opacity={0.8} />
          <Dot x={dx} y={dy} r={1 + 0.5 * pulse(t, b.watchPath, 1.2)} color={LINE_C} />
        </g>
      </Svg>
      <MapFrame v={v} o={card * second} top={1} />
      <T x={75} y={51.5} size={2.8} weight={600} color={SQ} o={card * second} className="tabular" scale={1 + 0.25 * pulse(t, b.watchNum, 1.2)}>
        损失 {fLoss(meanSqError(at.w, at.b))}
      </T>
      {[
        { n: 1, title: "两条线，谁错得少", y: 9.5, at: b.exp1 },
        { n: 2, title: "蒙着眼，把损失拧低", y: 32, at: b.exp2 },
      ].map((h) => (
        <T key={h.n} x={5} y={h.y} size={2.8} anchor="start" weight={600} o={card * enter(t, h.at - 0.2, 0.4)}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
            {h.n}
          </span>
          {h.title}
        </T>
      ))}
      {rows.map((r) => (
        <T key={r.y} x={8.6} y={r.y} size={2.4} anchor="start" color={MUTED} o={card * enter(t, r.at - 0.2, 0.4)}>
          {r.text}
        </T>
      ))}
      <T x={8.6} y={23} size={2.4} anchor="start" weight={600} o={card * enter(t, b.watchSq - 0.2, 0.4)}>
        盯住：<span style={{ color: SQ }}>最大的那个正方形</span>
      </T>
      <T x={8.6} y={45.5} size={2.4} anchor="start" weight={600} o={card * enter(t, b.watchNum - 0.2, 0.4)}>
        盯住：<span style={{ color: SQ }}>损失的读数</span>
        <span style={{ opacity: enter(t, b.watchPath - 0.1, 0.4) }}>
          ，和<span style={{ color: LINE_C }}>走过的路</span>
        </span>
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "损失",
  audio,
  timing,
  // the squares on the errors, with 均方误差 named
  poster: timing.beats.areaWord + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function LossFilm() {
  return <LessonFilm film={film} />
}
