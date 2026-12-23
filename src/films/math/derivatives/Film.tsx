import * as React from "react"
import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB2, DIST_LABEL } from "@/widgets/math/DownhillLab"
import { LAB_TITLE as LAB1 } from "@/widgets/math/SlopeLab"
import { f3, fx } from "@/widgets/math/derivFormat"
import { CORNER, FILM_FAR, FILM_HS, FILM_NEAR, FILM_NEG_X, FILM_WALK, FILM_X, FLATS, HILLS, OTHER, SQUARE, leftSlope, moveBy, rightSlope, walkDownhill, type Fn } from "@/widgets/math/derivatives"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 导数, about 4 min 10 s (draft timing), six chapters. One plane carries the film: a curve on the left two thirds of
 * the stage, a point standing on it, and the arithmetic on the right. The plane is a camera on the data: zooming is
 * done by narrowing the x and y ranges and redrawing, so lines stay thin at a thousand times. Two curves take turns,
 * morphing into each other: the lesson's 起伏的曲线 (its second experiment) and y = x² (its first experiment's default).
 *
 * 1 站在一点，往哪边走       the plane fades in with the hills curve drawn left to right (函数, 函数值 on the axes);
 *   a point lands on its right slope; two arrows, left and right, and a question mark (变低？) → the axis names turn
 *   into 旋钮 / 错了多少 for 「后面训练模型」 and back → 导数 (Term) on the right.
 * 2 导数：割线挤向切线     carried by the curve, which morphs into y = x², and the point, which slides to 1
 *   挪 1 to 2: the run and the rise drawn as legs (挪 1, 涨 3), the secant through both points; 3 ÷ 1 = 3; 斜率 and
 *   割线 (Terms) → the camera zooms in tenfold, then a hundredfold, as the far point slides to 1.1 and 1.01; a table
 *   on the right fills row by row (3, 2.1, 2.01) → the camera backs off to tenfold for the left-hand secants (1.9),
 *   in again (1.99); the table's arrow lands on 2 → 导数 (Term), 变化率 → at a hundredfold the curve is a straight
 *   line; the camera pulls out and the tangent is drawn along it (延长, 切线 Term) → the point sweeps the curve, the
 *   tangent rides along, the readout says 2x.
 * 3 正负指方向，大小说陡缓   carried by the point and its tangent, which stay
 *   at 1: two arrows on the curve, right (变大, red) and left (变小, green) → the point glides to −1: the tangent
 *   tips the other way, the arrows swap → the rule (反着导数的正负) lands on the right → 变化 ≈ 导数 × 挪的距离, and
 *   不是有多高 with a ghost of the point at the same height on the other side → back at 1, the camera zooms in on a
 *   step of 0.1 to the left: the estimate on the tangent and the curve, side by side (−0.2, −0.19).
 * 4 只管脚下，不管远处     carried by the camera, which pulls out on the same step made five times longer
 *   the tangent reaches 0 at 0.5, the curve is at 0.25: the two drops as bars, −1 against −0.75, the gap marked →
 *   只说明脚下 → a second curve (grey, dashed) slides in through the same point with the same tangent, its valley
 *   at −1, both valleys ringed → the rule for small steps, and 梯度下降 named.
 * 5 导数为零的地方           carried by the curve, which morphs back into the hills curve, the point on its right wall
 *   the point hops downhill in small steps (the real walk, rate 0.1) to the right valley; the tangent flattens:
 *   导数 = 0, two arrows up → it glides to the hilltop: flat again, two arrows down → both valleys labelled, the right
 *   one 局部最低点 (Term) → a small bowl on the right: flat at the bottom is the lowest point; 拟合直线 named.
 * 6 接下来动手做什么         the plane fades (a chapter change) into the closing card on the right
 *   for the first experiment, y = x² with its two secants closing in as the narration says 「一格格缩小」, then the
 *   corner of y = |x| with its two secants that never meet; for the second, the hills curve over its derivative,
 *   a cursor sweeping as if dragged, the derivative's three zeros ringed. No step is drawn: the prediction before
 *   that experiment asks what a long step does.
 *
 * Every curve and number comes from @/widgets/math/derivatives, the experiments' own functions; film.test.ts checks
 * the ones the narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FG_C = "var(--foreground)"
const CURVE_C = trace.data
const POINT_C = trace.weights
const SLOPE_C = trace.fourth
const RIGHT_C = trace.second
const LEFT_C = trace.third
const DOWN_C = trace.good
const UP_C = trace.error

// ── the numbers: all computed ────────────────────────────────────────────────
const NEAR = moveBy(SQUARE, FILM_X, FILM_NEAR)
const FAR = moveBy(SQUARE, FILM_X, FILM_FAR)
const WALK = walkDownhill(HILLS, FILM_WALK.from, FILM_WALK.rate, 12)
const [LOW, TOP, LOCAL] = FLATS
const OTHER_BOTTOM = -1

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  x: FILM_X,
  y: SQUARE.f(FILM_X),
  step1: { to: FILM_X + 1, y: SQUARE.f(FILM_X + 1), rise: SQUARE.f(FILM_X + 1) - SQUARE.f(FILM_X) },
  right: FILM_HS.map((h) => f3(rightSlope(SQUARE.f, FILM_X, h))),
  left: FILM_HS.map((h) => f3(leftSlope(SQUARE.f, FILM_X, h))),
  d: f3(SQUARE.d(FILM_X)!),
  neg: { x: FILM_NEG_X, d: f3(SQUARE.d(FILM_NEG_X)!), y: SQUARE.f(FILM_NEG_X) },
  near: { s: FILM_NEAR, est: f3(NEAR.estimate), act: f3(NEAR.actual), gap: f3(NEAR.actual - NEAR.estimate) },
  far: { s: FILM_FAR, est: f3(FAR.estimate), to: f3(FAR.y0 + FAR.estimate), act: f3(FAR.actual), gap: f3(FAR.actual - FAR.estimate) },
  other: { y: OTHER.f(FILM_X), d: f3(OTHER.d(FILM_X)!), bottom: OTHER_BOTTOM, bottomSlope: OTHER.d(OTHER_BOTTOM) },
  walk: WALK,
  flats: FLATS,
}

// ── the plane: a camera on the data ──────────────────────────────────────────
const PLOT = { x0: 5, x1: 63, y0: 7, y1: 48.5 }
const RC = 81 // the right column's centre
interface View {
  cx: number
  cy: number
  hw: number
  hh: number
}
const HV: View = { cx: 0, cy: 1.5, hw: 2.15, hh: 1.3 }
const SV: View = { cx: 0.25, cy: 1.65, hw: 2.3, hh: 2.95 }
const zoomOn = (cx: number, cy: number, hw: number): View => ({ cx, cy, hw, hh: hw * (SV.hh / SV.hw) })
const Z1 = zoomOn(1, 1, 0.25)
const Z2 = zoomOn(1, 1, 0.025)
const ZEX = zoomOn(0.94, 0.92, 0.17)

/**
 * From one view to another, the half-widths in log space. With a focus (the point the camera zooms on), the focus
 * slides evenly from where it sits in the first view to where it sits in the second, so it never leaves the picture
 * halfway through a zoom.
 */
function blend(a: View, c: View, k: number, focus?: readonly [number, number]): View {
  const hw = Math.exp(lerp(Math.log(a.hw), Math.log(c.hw), k))
  const hh = Math.exp(lerp(Math.log(a.hh), Math.log(c.hh), k))
  if (!focus) return { cx: lerp(a.cx, c.cx, k), cy: lerp(a.cy, c.cy, k), hw, hh }
  const [fx0, fy0] = focus
  const u = lerp((fx0 - a.cx) / a.hw, (fx0 - c.cx) / c.hw, k)
  const w = lerp((fy0 - a.cy) / a.hh, (fy0 - c.cy) / c.hh, k)
  return { cx: fx0 - u * hw, cy: fy0 - w * hh, hw, hh }
}

type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

/** A value driven through keyed moves, in time order: each move eases from where the last one left it. */
function track(t: number, start: number, moves: { at: number; dur: number; to: number }[], still: boolean) {
  let v = start
  for (const m of moves) v = lerp(v, m.to, move(t, m.at, m.dur, still))
  return v
}

export function viewAt(t: number, b: Beats, still = false): View {
  const P = [FILM_X, SQUARE.f(FILM_X)] as const
  const keys: { at: number; dur: number; to: View; focus?: readonly [number, number] }[] = [
    { at: b.simplest - 0.3, dur: 1.4, to: SV },
    { at: b.h01 - 0.4, dur: 1.2, to: Z1, focus: P },
    { at: b.h001 - 0.4, dur: 1.2, to: Z2, focus: P },
    { at: b.fromLeft - 0.2, dur: 1.0, to: Z1, focus: P },
    { at: b.s199 - 0.4, dur: 1.0, to: Z2, focus: P },
    { at: b.extend - 0.2, dur: 1.6, to: SV, focus: P },
    { at: b.left01 - 0.4, dur: 1.2, to: ZEX, focus: P },
    { at: b.far, dur: 1.2, to: SV, focus: P },
    { at: b.bumpy - 0.5, dur: 1.4, to: HV },
  ]
  let v = HV
  for (const k of keys) {
    const p = move(t, k.at, k.dur, still)
    if (p > 0) v = blend(v, k.to, p, k.focus)
  }
  return v
}

/** 0 for the hills curve, 1 for y = x², in between while one morphs into the other. */
export const mixAt = (t: number, b: Beats, still = false) => track(t, 0, [{ at: b.simplest - 0.3, dur: 1.4, to: 1 }, { at: b.bumpy - 0.5, dur: 1.4, to: 0 }], still)

const curveF = (m: number): Fn => (x) => lerp(HILLS.f(x), SQUARE.f(x), m)
const curveD = (m: number) => (x: number) => lerp(HILLS.d(x)!, SQUARE.d(x)!, m)

/** Where the point stands (x), following the narration. Exported for the tests. */
export function pointAt(t: number, b: Beats, still = false): number {
  // chapter 5: the walk, one hop every 0.25 s from 「一小步一小步」
  if (t >= b.walk && t < b.notAlways - 0.3) {
    const k = (t - b.walk) / 0.25
    if (k >= WALK.length - 1) return lerp(WALK[WALK.length - 1], LOCAL.x, move(t, Math.max(b.walk + 0.25 * (WALK.length - 1) + 0.3, b.putAt + 0.1), 0.8, still))
    const i = Math.floor(k)
    return still ? WALK[i] : lerp(WALK[i], WALK[i + 1], easeInOut((k - i) / 0.6))
  }
  return track(
    t,
    0.75,
    [
      { at: b.simplest - 0.3, dur: 1.4, to: FILM_X },
      // 2: the sweep of 「每一点都有导数」
      { at: b.every + 0.2, dur: 1.6, to: -1.5 },
      { at: b.every + 1.8, dur: 1.8, to: 1.5 },
      { at: b.double + 0.4, dur: 1.0, to: FILM_X },
      // 3: to −1 and back
      { at: b.atNeg - 0.2, dur: 1.0, to: FILM_NEG_X },
      { at: b.est - 0.2, dur: 1.0, to: FILM_X },
      // 5: onto the right wall for the walk, then the hilltop, then back to the right valley
      { at: b.fromRight - 0.4, dur: 0.01, to: FILM_WALK.from },
      { at: b.notAlways - 0.3, dur: 0.01, to: LOCAL.x },
      { at: b.notAlways - 0.3, dur: 1.2, to: TOP.x },
      { at: b.twoValleys - 0.3, dur: 1.0, to: LOCAL.x },
    ],
    still,
  )
}

/** Stage coordinates of a data point in a view. */
const toStage = (v: View) => ({
  sx: (x: number) => PLOT.x0 + ((x - (v.cx - v.hw)) / (2 * v.hw)) * (PLOT.x1 - PLOT.x0),
  sy: (y: number) => PLOT.y1 - ((y - (v.cy - v.hh)) / (2 * v.hh)) * (PLOT.y1 - PLOT.y0),
})

const n2 = (v: number) => (Number.isFinite(v) ? Math.max(-9999, Math.min(9999, v)) : 0).toFixed(2)

/** The part of a stage segment inside the plot (Liang–Barsky), or null. */
function clip(x1: number, y1: number, x2: number, y2: number): [number, number, number, number] | null {
  let t0 = 0
  let t1 = 1
  const dx = x2 - x1
  const dy = y2 - y1
  for (const [p, q] of [
    [-dx, x1 - PLOT.x0],
    [dx, PLOT.x1 - x1],
    [-dy, y1 - PLOT.y0],
    [dy, PLOT.y1 - y1],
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

/** A data-space curve over the view, cut to the plot. */
function curveD3(f: Fn, v: View, a = v.cx - v.hw, c = v.cx + v.hw, n = 180): string {
  const s = toStage(v)
  let d = ""
  let px = s.sx(a)
  let py = s.sy(f(a))
  let joined = false
  for (let i = 1; i <= n; i++) {
    const x = a + ((c - a) * i) / n
    const qx = s.sx(x)
    const qy = s.sy(f(x))
    const k = clip(px, py, qx, qy)
    if (k) {
      const startsHere = joined && Math.abs(k[0] - px) < 1e-6 && Math.abs(k[1] - py) < 1e-6
      d += `${startsHere ? "" : `M${n2(k[0])} ${n2(k[1])}`}L${n2(k[2])} ${n2(k[3])}`
      joined = Math.abs(k[2] - qx) < 1e-6 && Math.abs(k[3] - qy) < 1e-6
    } else joined = false
    px = qx
    py = qy
  }
  return d
}

/** A straight line through (x0, y0) with slope k across the view, cut to the plot. */
function lineD(v: View, x0: number, y0: number, k: number, a = v.cx - v.hw * 1.2, c = v.cx + v.hw * 1.2) {
  const s = toStage(v)
  const r = clip(s.sx(a), s.sy(y0 + k * (a - x0)), s.sx(c), s.sy(y0 + k * (c - x0)))
  return r ? `M${n2(r[0])} ${n2(r[1])}L${n2(r[2])} ${n2(r[3])}` : ""
}

/** A segment between two data points, cut to the plot. */
function segD(v: View, x1: number, y1: number, x2: number, y2: number) {
  const s = toStage(v)
  const r = clip(s.sx(x1), s.sy(y1), s.sx(x2), s.sy(y2))
  return r ? `M${n2(r[0])} ${n2(r[1])}L${n2(r[2])} ${n2(r[3])}` : ""
}

const inPlot = (x: number, y: number) => x >= PLOT.x0 - 0.01 && x <= PLOT.x1 + 0.01 && y >= PLOT.y0 - 0.01 && y <= PLOT.y1 + 0.01

/** Grid lines at a step that keeps four to ten across the view. */
function gridStep(span: number) {
  const raw = span / 6
  const p = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((m) => m * p).find((s) => span / s <= 10) ?? 10 * p
}

function Grid({ v, o }: { v: View; o: number }) {
  if (o <= 0.002) return null
  const s = toStage(v)
  const sx = gridStep(2 * v.hw)
  const sy = gridStep(2 * v.hh)
  const xs: number[] = []
  const ys: number[] = []
  for (let x = Math.ceil((v.cx - v.hw) / sx) * sx; x <= v.cx + v.hw; x += sx) xs.push(x)
  for (let y = Math.ceil((v.cy - v.hh) / sy) * sy; y <= v.cy + v.hh; y += sy) ys.push(y)
  return (
    <g opacity={o}>
      <rect x={PLOT.x0} y={PLOT.y0} width={PLOT.x1 - PLOT.x0} height={PLOT.y1 - PLOT.y0} fill="none" stroke="var(--border)" strokeWidth={0.18} />
      {xs.map((x) => (
        <path key={`x${x}`} d={`M${n2(s.sx(x))} ${PLOT.y0}V${PLOT.y1}`} stroke={Math.abs(x) < sx / 1e3 ? MUTED : "var(--border)"} strokeWidth={Math.abs(x) < sx / 1e3 ? 0.2 : 0.12} />
      ))}
      {ys.map((y) => (
        <path key={`y${y}`} d={`M${PLOT.x0} ${n2(s.sy(y))}H${PLOT.x1}`} stroke={Math.abs(y) < sy / 1e3 ? MUTED : "var(--border)"} strokeWidth={Math.abs(y) < sy / 1e3 ? 0.2 : 0.12} />
      ))}
    </g>
  )
}

/** An arrow along the curve from x to x + dx (a little arc), in data space. */
function CurveArrow({ v, f, x, dx, color, o }: { v: View; f: Fn; x: number; dx: number; color: string; o: number }) {
  if (o <= 0.002) return null
  const s = toStage(v)
  const pts = Array.from({ length: 13 }, (_, i) => {
    const xi = x + (dx * (0.18 + (0.82 * i) / 12))
    return [s.sx(xi), s.sy(f(xi))] as const
  })
  const lift = -2.2
  const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${n2(px)} ${n2(py + lift)}`).join("")
  const [ax, ay] = pts[pts.length - 1]
  const [bx, by] = pts[pts.length - 3]
  const len = Math.hypot(ax - bx, ay - by) || 1
  const ux = (ax - bx) / len
  const uy = (ay - by) / len
  const h = 1.4
  const head = `M${n2(ax + ux * 0.4)} ${n2(ay + lift + uy * 0.4)}L${n2(ax - ux * h - uy * h * 0.5)} ${n2(ay + lift - uy * h + ux * h * 0.5)}L${n2(ax - ux * h + uy * h * 0.5)} ${n2(ay + lift - uy * h - ux * h * 0.5)}Z`
  return (
    <g opacity={o}>
      <path d={d} stroke={color} strokeWidth={0.45} fill="none" strokeLinecap="round" />
      <path d={head} fill={color} />
    </g>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene extends StageProps {
  v: View
  m: number
  f: Fn
  d: (x: number) => number
  px: number
  plane: number
}

function Stage({ t, b, still }: StageProps) {
  const v = viewAt(t, b, still)
  const m = mixAt(t, b, still)
  const plane = enter(t, b.hook - 0.4, 0.7) * (1 - enter(t, b.labs - 0.5, 0.5))
  const s: Scene = { t, b, still, v, m, f: curveF(m), d: curveD(m), px: pointAt(t, b, still), plane }
  return (
    <>
      <Plane {...s} />
      <ChapterOne {...s} />
      <ChapterTwo {...s} />
      <ChapterThree {...s} />
      <ChapterFour {...s} />
      <ChapterFive {...s} />
      <ChapterSix {...s} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

/** The curve, the point, its tangent and the secants: on from the first line to the closing card. */
function Plane({ t, b, still, v, f, d, px, plane }: Scene) {
  if (plane <= 0.002) return null
  const s = toStage(v)
  const py = f(px)
  const P = [s.sx(px), s.sy(py)] as const
  // the curve draws itself left to right at the start
  const draw = still ? enter(t, b.curve - 0.3, 0.4) : clamp01((t - (b.curve - 0.6)) / 1.6)
  const drawTo = v.cx - v.hw + 2 * v.hw * draw
  const pointO = enter(t, b.valueWord - 0.1, 0.4) * (1 - during(t, b.fromRight - 0.7, b.fromRight - 0.35, 0.3, 0.3))
  // the secants of chapter 2: to the right from 「往右挪一」, from the left from 「从左边」; gone as the tangent is drawn
  const hR = track(t, 1, [{ at: b.h01 - 0.4, dur: 1.2, to: FILM_HS[1] }, { at: b.h001 - 0.4, dur: 1.2, to: FILM_HS[2] }], still)
  const hL = track(t, FILM_HS[1], [{ at: b.s199 - 0.4, dur: 1.0, to: FILM_HS[2] }], still)
  const secR = during(t, b.move1 + 0.3, b.extend + 0.6)
  const secL = during(t, b.fromLeft, b.extend + 0.6)
  const R = [px + hR, f(px + hR)] as const
  const L = [px - hL, f(px - hL)] as const
  // the legs of 「挪一，涨三」
  const legs = during(t, b.move1, b.near - 0.2)
  const run = move(t, b.move1, 0.8, false)
  const rise = move(t, b.four - 0.2, 0.8, false)
  // the tangent: from 「延长」 through chapter 4; in chapter 5 at the flat points
  const slope = d(px)
  // chapter 5 draws the tangent only where it is flat: it fades while the point glides between flat points
  const tan = during(t, b.extend, b.bumpy - 0.6) + during(t, b.flatT - 0.2, b.bowl - 0.2) * clamp01(1 - Math.abs(slope) / 0.05)
  const tanDraw = move(t, b.extend, 1.4, still)
  const tanSpan = v.hw * (0.25 + 1.1 * tanDraw)
  // 「导数只说明脚下」: only the curve round the point stays bright
  const foot = during(t, b.onlyFoot - 0.2, b.another - 0.4)
  // the zoom, while the camera is in
  const zoom = SV.hw / v.hw
  const zoomO = clamp01((zoom - 2) / 2) * during(t, b.near, b.bumpy)
  return (
    <>
      <Svg>
        <g opacity={plane}>
          <Grid v={v} o={1} />
          {/* chapter 4: the second curve through the same point */}
          <path d={curveD3(OTHER.f, v)} stroke={MUTED} strokeWidth={0.4} strokeDasharray="1.2 0.9" fill="none" opacity={during(t, b.another - 0.2, b.small + 1.5)} />
          <path d={curveD3(f, v, v.cx - v.hw, drawTo)} stroke={CURVE_C} strokeWidth={0.6} fill="none" strokeLinecap="round" opacity={1 - 0.75 * foot} />
          {foot > 0.002 && <path d={curveD3(f, v, px - 0.3, px + 0.3, 40)} stroke={CURVE_C} strokeWidth={0.6} fill="none" strokeLinecap="round" opacity={foot} />}
          {/* run and rise */}
          <g opacity={legs}>
            <path d={segD(v, px, py, px + run, py)} stroke={RIGHT_C} strokeWidth={0.3} strokeDasharray="0.8 0.6" />
            <path d={segD(v, px + 1, py, px + 1, py + (SQUARE.f(px + 1) - py) * rise)} stroke={RIGHT_C} strokeWidth={0.3} strokeDasharray="0.8 0.6" />
          </g>
          <path d={lineD(v, px, py, (R[1] - py) / (R[0] - px))} stroke={RIGHT_C} strokeWidth={0.35} opacity={secR} />
          <path d={lineD(v, px, py, (py - L[1]) / (px - L[0]))} stroke={LEFT_C} strokeWidth={0.35} opacity={secL} />
          {tan > 0.002 && <path d={lineD(v, px, py, slope, px - tanSpan, px + tanSpan)} stroke={SLOPE_C} strokeWidth={0.4} strokeDasharray="1.4 0.8" opacity={Math.min(1, tan)} />}
          {secR > 0.002 && inPlot(s.sx(R[0]), s.sy(R[1])) && <circle cx={s.sx(R[0])} cy={s.sy(R[1])} r={0.8} fill={RIGHT_C} opacity={secR} />}
          {secL > 0.002 && inPlot(s.sx(L[0]), s.sy(L[1])) && <circle cx={s.sx(L[0])} cy={s.sy(L[1])} r={0.8} fill={LEFT_C} opacity={secL} />}
          {inPlot(P[0], P[1]) && <circle cx={P[0]} cy={P[1]} r={1 + 0.6 * pulse(t, b.you, 0.9) + 0.6 * pulse(t, b.at1, 0.9) + 0.6 * pulse(t, b.reach, 0.9)} fill={POINT_C} opacity={pointO} />}
        </g>
      </Svg>
      {/* axis names */}
      <T x={(PLOT.x0 + PLOT.x1) / 2} y={PLOT.y1 + 2.4} size={2.4} color={MUTED} o={plane * during(t, b.curve, b.train - 0.2)}>
        横着：进去的数
      </T>
      <T x={(PLOT.x0 + PLOT.x1) / 2} y={PLOT.y1 + 2.4} size={2.4} color={MUTED} o={plane * during(t, b.knob, b.name)}>
        横着：模型的一个旋钮
      </T>
      <T x={s.sx(0) + 1} y={PLOT.y0 + 2.4} size={2.4} color={MUTED} anchor="start" o={plane * during(t, b.valueWord - 0.2, b.train - 0.2)}>
        竖着：函数值
      </T>
      <T x={s.sx(0) + 1} y={PLOT.y0 + 2.4} size={2.4} color={MUTED} anchor="start" o={plane * during(t, b.wrong - 0.4, b.name)}>
        竖着：模型错了多少
      </T>
      <T x={PLOT.x1 - 1} y={PLOT.y1 - 2.2} size={2.6} weight={600} color={MUTED} anchor="end" o={plane * zoomO} className="tabular">
        放大 {Math.round(zoom)} 倍
      </T>
    </>
  )
}

// ── 1 站在一点，往哪边走 ──────────────────────────────────────────────────────
/** The number put in at the start, and what the hills curve gives back: the point the narration stands on. */
const IN = 0.75

function ChapterOne({ t, b, v, f, px }: Scene) {
  if (t > b.square + 1) return null
  const out = 1 - enter(t, b.square - 0.4, 0.5)
  const ask = during(t, b.goLeft - 0.2, b.name + 0.4) * out
  // 「一个数进去，算出另一个数」: in → 函数 → out, until the curve takes over
  const io = during(t, b.hook + 0.2, b.stand - 0.3)
  return (
    <>
      <Svg>
        <CurveArrow v={v} f={f} x={px} dx={-0.75} color={MUTED} o={ask * enter(t, b.goLeft - 0.2, 0.3)} />
        <CurveArrow v={v} f={f} x={px} dx={0.75} color={MUTED} o={ask * enter(t, b.goRight - 0.2, 0.3)} />
        <g opacity={io}>
          <path d="M71.5 36H76" stroke={MUTED} strokeWidth={0.25} opacity={enter(t, b.hook + 0.6, 0.3)} />
          <path d="M76.6 36l-1.3 -0.8v1.6z" fill={MUTED} opacity={enter(t, b.hook + 0.6, 0.3)} />
          <rect x={77} y={33} width={8} height={6} rx={0.8} fill="none" stroke={FG_C} strokeWidth={0.22} opacity={enter(t, b.hook + 0.6, 0.3)} />
          <path d="M85.5 36H88.4" stroke={MUTED} strokeWidth={0.25} opacity={enter(t, b.fnWord - 1.2, 0.3)} />
          <path d="M89 36l-1.3 -0.8v1.6z" fill={MUTED} opacity={enter(t, b.fnWord - 1.2, 0.3)} />
        </g>
      </Svg>
      <T x={68} y={36} size={3} weight={600} color={POINT_C} o={io * enter(t, b.hook + 0.3, 0.3)} className="tabular">
        {fx(IN)}
      </T>
      <T x={81} y={36} size={2.6} weight={600} o={io * enter(t, b.hook + 0.6, 0.3)}>
        算
      </T>
      <T x={89.8} y={36} size={3} weight={600} color={POINT_C} anchor="start" o={io * enter(t, b.fnWord - 1.2, 0.3)} className="tabular">
        {f3(HILLS.f(IN))}
      </T>
      <T x={RC} y={42.5} size={3} weight={600} color={MUTED} o={ask * enter(t, b.lower - 0.2, 0.3)}>
        哪边变低？
      </T>
      <Term x={RC} y={20} word="函数" gloss="一个数进去，按规则出一个数" size={4} o={during(t, b.fnWord - 0.1, b.train - 0.3)} scale={lerp(1.15, 1, spring(t, b.fnWord))} />
      <T x={RC} y={33} size={2.6} color={MUTED} o={during(t, b.stand, b.train - 0.3)}>
        站在一点上
      </T>
      <T x={RC} y={37.5} size={3} weight={600} o={during(t, b.goLeft, b.train - 0.3)}>
        往左挪，还是往右挪？
      </T>
      <T x={RC} y={20} size={2.8} weight={600} o={during(t, b.train, b.name - 0.2)}>
        后面训练模型时
      </T>
      <T x={RC} y={26} size={2.6} color={MUTED} o={during(t, b.which - 0.3, b.name - 0.2)}>
        动某个旋钮，往哪边拧损失变小？
      </T>
      <T x={RC} y={18} size={2.6} color={MUTED} o={during(t, b.oneStep - 0.2, b.square - 0.4)}>
        往哪边挪一小步会变低
      </T>
      <T x={RC} y={22.5} size={2.6} color={MUTED} o={during(t, b.foot - 0.2, b.square - 0.4)}>
        只看脚下这一点
      </T>
      <T x={RC} y={27.5} size={2.4} color={MUTED} o={during(t, b.notZero0 - 0.2, b.square - 0.4)}>
        导数不是 0 时才答得出
      </T>
      <Term x={RC} y={33} word="导数" gloss="回答它的工具" color={SLOPE_C} size={4.6} o={during(t, b.derivName - 0.1, b.square - 0.4)} scale={lerp(1.2, 1, spring(t, b.derivName))} />
    </>
  )
}

// ── 2 导数：挪一点点的斜率 ────────────────────────────────────────────────────
const ROWS = { y0: 28, dy: 4.6, cols: [70, 82, 93] }

function ChapterTwo({ t, b, v, d, px }: Scene) {
  if (t < b.square - 0.5 || t > b.sign + 0.8) return null
  const s = toStage(v)
  const out = 1 - enter(t, b.sign - 0.3, 0.5)
  const tableO = during(t, b.near - 0.3, b.straight - 0.3)
  const rows = [
    { h: FILM_HS[0], r: FILM_NUMBERS.right[0], at: b.near - 0.3, rAt: b.near - 0.3, l: "", lAt: Infinity },
    { h: FILM_HS[1], r: FILM_NUMBERS.right[1], at: b.h01 - 0.1, rAt: b.s21 - 0.1, l: FILM_NUMBERS.left[1], lAt: b.s19 - 0.1 },
    { h: FILM_HS[2], r: FILM_NUMBERS.right[2], at: b.h001 - 0.1, rAt: b.s201 - 0.1, l: FILM_NUMBERS.left[2], lAt: b.s199 - 0.1 },
  ]
  // the sweep's readout: x to two decimals, and the derivative of that very x, so 2x reads true on screen
  const xr = Math.round(px * 100) / 100
  const live = d(xr)
  return (
    <>
      <T x={RC} y={14} size={3.6} weight={600} o={during(t, b.sq - 0.2, b.near - 0.4)}>
        y = x²
      </T>
      <T x={RC} y={19.5} size={2.6} color={MUTED} o={during(t, b.at1 - 0.1, b.near - 0.4)} className="tabular">
        站在 x = {fx(FILM_X)}，函数值 {fx(FILM_NUMBERS.y)}
      </T>
      {/* 挪 1，涨 3 on the legs */}
      <T x={s.sx(px + 0.5)} y={s.sy(FILM_NUMBERS.y) + 2.8} size={2.6} weight={600} color={RIGHT_C} o={during(t, b.move1 + 0.4, b.near - 0.2)} className="tabular">
        挪 {fx(1)}
      </T>
      <T x={s.sx(px + 1) + 1.2} y={s.sy((FILM_NUMBERS.y + FILM_NUMBERS.step1.y) / 2)} size={2.6} weight={600} color={RIGHT_C} anchor="start" o={during(t, b.rise3 - 0.2, b.near - 0.2)} className="tabular">
        涨 {fx(FILM_NUMBERS.step1.rise)}
      </T>
      {/* the new point's coordinates, with the narration's 「到二，函数值是四」 */}
      <T x={s.sx(FILM_NUMBERS.step1.to) - 1.6} y={s.sy(FILM_NUMBERS.step1.y) - 2.6} size={2.6} weight={600} color={RIGHT_C} anchor="end" o={during(t, b.to2 - 0.1, b.near - 0.2)} className="tabular">
        ({fx(FILM_NUMBERS.step1.to)}, {fx(FILM_NUMBERS.step1.y)})
      </T>
      <T x={RC} y={28} size={3.2} weight={600} o={during(t, b.div, b.near - 0.4)} className="tabular">
        涨 {fx(FILM_NUMBERS.step1.rise)} ÷ 挪 {fx(1)} = <span style={{ color: RIGHT_C, display: "inline-block", transform: `scale(${lerp(1.3, 1, spring(t, b.is3))})` }}>{FILM_NUMBERS.right[0]}</span>
      </T>
      <Term x={RC} y={36} word="斜率" gloss="函数值涨的 ÷ 横坐标挪的" size={3.4} o={during(t, b.slopeWord - 0.1, b.near - 0.4)} />
      <Term x={RC} y={45} word="割线" gloss="两点的连线，斜率同上" color={RIGHT_C} size={3.4} o={during(t, b.secantWord - 0.1, b.near - 0.4)} />
      {/* the table: how far, to the right, from the left */}
      <T x={ROWS.cols[0]} y={ROWS.y0 - 5} size={2.4} color={MUTED} o={tableO}>
        挪多远
      </T>
      <T x={ROWS.cols[1]} y={ROWS.y0 - 5} size={2.4} color={RIGHT_C} o={tableO}>
        往右割线
        <br />
        的斜率
      </T>
      <T x={ROWS.cols[2]} y={ROWS.y0 - 5} size={2.4} color={LEFT_C} o={tableO * enter(t, b.fromLeft - 0.2, 0.3)}>
        从左割线
        <br />
        的斜率
      </T>
      {rows.map((r, i) => (
        <React.Fragment key={i}>
          <T x={ROWS.cols[0]} y={ROWS.y0 + i * ROWS.dy} size={2.8} o={tableO * enter(t, r.at, 0.3)} className="tabular">
            {fx(r.h)}
          </T>
          <T x={ROWS.cols[1]} y={ROWS.y0 + i * ROWS.dy} size={2.8} weight={600} color={RIGHT_C} o={tableO * enter(t, r.rAt, 0.3)} className="tabular" scale={lerp(1.25, 1, spring(t, r.rAt))}>
            {r.r}
          </T>
          {r.l && (
            <T x={ROWS.cols[2]} y={ROWS.y0 + i * ROWS.dy} size={2.8} weight={600} color={LEFT_C} o={tableO * enter(t, r.lAt, 0.3)} className="tabular" scale={lerp(1.25, 1, spring(t, r.lAt))}>
              {r.l}
            </T>
          )}
        </React.Fragment>
      ))}
      <T x={(ROWS.cols[1] + ROWS.cols[2]) / 2} y={ROWS.y0 + 3 * ROWS.dy + 0.6} size={3.4} weight={600} color={SLOPE_C} o={tableO * enter(t, b.squeeze, 0.4)} className="tabular" scale={lerp(1.3, 1, spring(t, b.two))}>
        → {FILM_NUMBERS.d}
      </T>
      <Term x={RC} y={14} word="导数" gloss="两边都挤向的那个数" color={SLOPE_C} size={3.8} o={during(t, b.derivWord - 0.1, b.extend) * out} scale={lerp(1.15, 1, spring(t, b.derivWord))} />
      <T x={RC} y={47.5} size={2.6} color={MUTED} o={during(t, b.rate - 0.1, b.straight - 0.3)}>
        也叫这一点的变化率
      </T>
      {/* the tangent */}
      <T x={RC} y={22} size={2.8} weight={600} o={during(t, b.straight - 0.2, b.extend + 0.2)}>
        放大看：看起来几乎是直的
      </T>
      <Term x={RC} y={24} word="切线" gloss="过这一点、斜率是导数的直线" color={SLOPE_C} size={3.8} o={during(t, b.tangentWord - 0.1, b.every - 0.2)} scale={lerp(1.15, 1, spring(t, b.tangentWord))} />
      <T x={RC} y={36} size={3} weight={600} o={during(t, b.isSlope - 0.2, b.every - 0.2)}>
        导数 = 切线的斜率
      </T>
      {/* every point has one: 2x */}
      <T x={RC} y={17} size={2.6} color={MUTED} o={during(t, b.every - 0.3, b.sign - 0.3)}>
        在这条 y = x² 上
      </T>
      <T x={RC} y={22.5} size={3.2} weight={600} o={during(t, b.every - 0.3, b.sign - 0.3)}>
        每一点都有导数
      </T>
      <T x={RC} y={30} size={3} weight={600} color={SLOPE_C} o={during(t, b.double - 0.3, b.sign - 0.3)}>
        y = x² 的导数：2x
      </T>
      <T x={RC} y={37} size={2.8} o={during(t, b.every + 0.2, b.sign - 0.3)} className="tabular">
        x = {f3(xr)}
      </T>
      <T x={RC} y={41.5} size={2.8} o={during(t, b.every + 0.2, b.sign - 0.3)} className="tabular">
        导数 <span style={{ color: SLOPE_C }}>{f3(live)}</span>
      </T>
    </>
  )
}

// ── 3 正负指方向，大小说陡缓 ───────────────────────────────────────────────────
function ChapterThree({ t, b, v, f, px }: Scene) {
  if (t < b.sign - 0.5 || t > b.far + 0.8) return null
  const s = toStage(v)
  const atPos = during(t, b.upright - 0.2, b.atNeg - 0.3)
  const atNeg = during(t, b.downright - 0.3, b.rule + 0.2)
  // 「不是有多高」: while the point stands at −1, a ghost at 1, as high, its tangent the other way
  const ghost = during(t, b.notHeight - 0.2, b.est - 0.3)
  const ex = during(t, b.left01, b.far - 0.2)
  const E = [NEAR.to, NEAR.y0 + NEAR.estimate] as const
  const A = [NEAR.to, NEAR.y0 + NEAR.actual] as const
  return (
    <>
      <Svg>
        {/* the arrows of 「往右挪一点点变大，往左挪一点点变小」, then at −1 */}
        <CurveArrow v={v} f={f} x={px} dx={0.45} color={UP_C} o={atPos * enter(t, b.rUp - 0.3, 0.3)} />
        <CurveArrow v={v} f={f} x={px} dx={-0.45} color={DOWN_C} o={atPos * enter(t, b.lDown - 0.3, 0.3)} />
        <CurveArrow v={v} f={f} x={px} dx={0.45} color={DOWN_C} o={atNeg * enter(t, b.rDown - 0.3, 0.3)} />
        <CurveArrow v={v} f={f} x={px} dx={-0.45} color={UP_C} o={atNeg * enter(t, b.rDown, 0.3)} />
        {/* the same height on both sides */}
        <g opacity={ghost}>
          <path d={segD(v, -1.6, 1, 1.6, 1)} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.6 0.5" />
          <path d={lineD(v, -FILM_NEG_X, SQUARE.f(-FILM_NEG_X), SQUARE.d(-FILM_NEG_X)!, 0.45, 1.55)} stroke={SLOPE_C} strokeWidth={0.35} strokeDasharray="1.4 0.8" />
          <circle cx={s.sx(-FILM_NEG_X)} cy={s.sy(SQUARE.f(-FILM_NEG_X))} r={0.9} fill="none" stroke={POINT_C} strokeWidth={0.3} />
        </g>
        {/* the step of 0.1 to the left: the estimate on the tangent, the curve */}
        <g opacity={ex}>
          <path d={segD(v, E[0] - 0.03, NEAR.y0, NEAR.from + 0.03, NEAR.y0)} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.6 0.5" />
          <path d={segD(v, E[0] - 0.006, NEAR.y0, E[0] - 0.006, E[1])} stroke={SLOPE_C} strokeWidth={0.9} opacity={0.55} />
          <path d={segD(v, A[0] + 0.006, NEAR.y0, A[0] + 0.006, A[1])} stroke={CURVE_C} strokeWidth={0.5} />
          <circle cx={s.sx(E[0])} cy={s.sy(E[1])} r={0.8} fill="var(--background)" stroke={SLOPE_C} strokeWidth={0.35} opacity={enter(t, b.est02 - 0.2, 0.3)} />
          <circle cx={s.sx(A[0])} cy={s.sy(A[1])} r={0.8} fill={CURVE_C} opacity={enter(t, b.act019 - 0.2, 0.3)} />
        </g>
      </Svg>
      <T x={RC} y={16} size={3} weight={600} o={during(t, b.sign, b.atNeg - 0.3)} className="tabular">
        x = {fx(FILM_X)}：导数 <span style={{ color: SLOPE_C }}>{FILM_NUMBERS.d}</span>，正的
      </T>
      <T x={RC} y={16} size={3} weight={600} o={during(t, b.atNeg, b.rule - 0.2)} className="tabular">
        x = {fx(FILM_NEG_X)}：导数 <span style={{ color: SLOPE_C }}>{FILM_NUMBERS.neg.d}</span>，负的
      </T>
      <T x={RC} y={23} size={2.8} color={UP_C} o={during(t, b.rUp - 0.2, b.atNeg - 0.3)}>
        往右挪一点点：变大
      </T>
      <T x={RC} y={28} size={2.8} color={DOWN_C} o={during(t, b.lDown - 0.2, b.atNeg - 0.3)}>
        往左挪一点点：变小
      </T>
      <T x={RC} y={23} size={2.8} color={DOWN_C} o={during(t, b.rDown - 0.2, b.rule - 0.2)}>
        往右挪一点点：变小
      </T>
      <T x={RC} y={13.5} size={2.4} color={MUTED} o={during(t, b.whichWay - 0.2, b.size - 0.2)}>
        导数不是 0 时
      </T>
      <T x={RC} y={18} size={3} weight={600} o={during(t, b.whichWay - 0.2, b.size - 0.2)}>
        往哪边挪一点点会变小？
      </T>
      <T x={RC} y={25} size={3.4} weight={600} color={DOWN_C} o={during(t, b.against - 0.2, b.size - 0.2)} scale={lerp(1.2, 1, spring(t, b.against))}>
        反着导数的正负走
      </T>
      <T x={RC} y={16} size={2.8} weight={600} o={during(t, b.steep - 0.2, b.far - 0.3)}>
        导数离 0 越远，越陡
      </T>
      <T x={RC} y={21} size={2.6} color={MUTED} o={during(t, b.notHeight - 0.2, b.example - 0.3)}>
        和曲线有多高无关
      </T>
      <T x={RC} y={25.5} size={2.4} color={MUTED} o={during(t, b.notHeight + 0.3, b.example - 0.3)} className="tabular">
        x = ±1 一样高，导数 {FILM_NUMBERS.d} 和 {FILM_NUMBERS.neg.d}
      </T>
      <T x={RC} y={31} size={2.4} weight={600} o={during(t, b.est - 0.2, b.far - 0.3)}>
        变化 ≈ 导数 × 横坐标的变化
      </T>
      <T x={RC} y={34.6} size={2.4} color={MUTED} o={during(t, b.signed - 0.2, b.far - 0.3)}>
        往右为正，往左为负
      </T>
      <T x={RC} y={38} size={2.6} o={ex * enter(t, b.left01 - 0.2, 0.3)} className="tabular">
        往左挪 {fx(-FILM_NEAR)}
      </T>
      <T x={RC} y={43} size={2.5} weight={600} color={SLOPE_C} o={ex * enter(t, b.est02 - 0.3, 0.3)} className="tabular">
        估算变化 {FILM_NUMBERS.d} × ({fx(FILM_NEAR)}) = {FILM_NUMBERS.near.est}
      </T>
      <T x={RC} y={48} size={2.5} weight={600} color={CURVE_C} o={ex * enter(t, b.act019 - 0.3, 0.3)} className="tabular">
        实际变化 {FILM_NUMBERS.near.act}
      </T>
    </>
  )
}

// ── 4 只在脚下准 ─────────────────────────────────────────────────────────────
function ChapterFour({ t, b, v }: Scene) {
  if (t < b.far - 0.5 || t > b.flat + 0.8) return null
  const s = toStage(v)
  const step = during(t, b.left05 - 0.2, b.local - 0.2)
  const E = [FAR.to, FAR.y0 + FAR.estimate] as const
  const A = [FAR.to, FAR.y0 + FAR.actual] as const
  const estBar = move(t, b.est1 - 0.3, 0.8, false)
  const actBar = move(t, b.act075 - 0.4, 0.8, false)
  const twin = during(t, b.another - 0.2, b.small - 0.2)
  const rings = enter(t, b.elsewhere - 0.3, 0.4) * twin
  return (
    <>
      <Svg>
        <g opacity={step}>
          <path d={segD(v, E[0] - 0.12, FAR.y0, FAR.from + 0.08, FAR.y0)} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.6 0.5" />
          <path d={segD(v, E[0] - 0.035, FAR.y0, E[0] - 0.035, FAR.y0 + FAR.estimate * estBar)} stroke={SLOPE_C} strokeWidth={1} opacity={0.55} />
          <path d={segD(v, A[0] + 0.035, FAR.y0, A[0] + 0.035, FAR.y0 + FAR.actual * actBar)} stroke={CURVE_C} strokeWidth={0.6} />
          <circle cx={s.sx(E[0])} cy={s.sy(E[1])} r={0.9} fill="var(--background)" stroke={SLOPE_C} strokeWidth={0.35} opacity={enter(t, b.toZero - 0.3, 0.3)} />
          <circle cx={s.sx(A[0])} cy={s.sy(A[1])} r={0.9} fill={CURVE_C} opacity={enter(t, b.act075 - 0.3, 0.3)} />
          {/* the gap, between the two bars' ends */}
          <path d={segD(v, E[0], E[1], E[0], A[1])} stroke={UP_C} strokeWidth={0.45} opacity={enter(t, b.bend - 0.2, 0.3)} />
        </g>
        <g opacity={rings}>
          <circle cx={s.sx(0)} cy={s.sy(0)} r={1.2} fill="none" stroke={CURVE_C} strokeWidth={0.35} />
          <circle cx={s.sx(OTHER_BOTTOM)} cy={s.sy(OTHER.f(OTHER_BOTTOM))} r={1.2} fill="none" stroke={MUTED} strokeWidth={0.35} />
        </g>
      </Svg>
      <T x={s.sx(E[0]) + 1.6} y={s.sy(E[1]) + 2.6} size={2.4} weight={600} color={UP_C} anchor="start" o={step * enter(t, b.bend - 0.2, 0.3)} className="tabular">
        差 {FILM_NUMBERS.far.gap}
      </T>
      <T x={s.sx(OTHER_BOTTOM)} y={s.sy(OTHER.f(OTHER_BOTTOM)) + 3.4} size={2.4} weight={600} color={MUTED} o={rings} className="tabular">
        谷底在 {fx(OTHER_BOTTOM)}
      </T>
      <T x={s.sx(0)} y={s.sy(0) - 3.2} size={2.4} weight={600} color={CURVE_C} o={rings} className="tabular film-halo">
        谷底在 0
      </T>
      <T x={RC} y={14} size={2.8} weight={600} o={during(t, b.onlyNear - 0.3, b.local - 0.3)}>
        起点附近大致准，远了可能不准
      </T>
      <T x={RC} y={21} size={2.6} o={during(t, b.left05 - 0.2, b.local - 0.3)} className="tabular">
        往左挪 {fx(-FILM_FAR)}
      </T>
      <T x={RC} y={26.5} size={2.8} weight={600} color={SLOPE_C} o={during(t, b.est1 - 0.3, b.local - 0.3)} className="tabular">
        估算变化 {FILM_NUMBERS.far.est}，落到 {FILM_NUMBERS.far.to}
      </T>
      <T x={RC} y={32} size={2.8} weight={600} color={CURVE_C} o={during(t, b.act075 - 0.3, b.local - 0.3)} className="tabular">
        实际变化 {FILM_NUMBERS.far.act}
      </T>
      <T x={RC} y={38} size={2.6} o={during(t, b.worse - 0.4, b.local - 0.3)} className="tabular">
        挪 {fx(-FILM_NEAR)}：差 {FILM_NUMBERS.near.gap}
      </T>
      <T x={RC} y={42} size={2.6} o={during(t, b.worse - 0.4, b.local - 0.3)} className="tabular">
        挪 {fx(-FILM_FAR)}：差 {FILM_NUMBERS.far.gap}
      </T>
      <T x={RC} y={47} size={2.8} weight={600} color={UP_C} o={during(t, b.worse - 0.2, b.local - 0.3)}>
        这条曲线上，越远差越多
      </T>
      <T x={RC} y={14} size={2.8} weight={600} o={during(t, b.onlyFoot - 0.2, b.small - 0.3)}>
        导数只说明脚下
      </T>
      <T x={RC} y={19.5} size={2.4} color={MUTED} o={during(t, b.onlyFoot + 0.3, b.small - 0.3)}>
        不是 0 时：挪一点哪边低、多陡
      </T>
      <T x={RC} y={25} size={2.6} color={MUTED} o={during(t, b.whereBottom - 0.2, b.small - 0.3)}>
        谷底在哪、离多远：没有
      </T>
      <T x={RC} y={32} size={2.6} weight={600} color={MUTED} o={during(t, b.another, b.small - 0.3)}>
        另一条曲线（虚线）
      </T>
      <T x={RC} y={36} size={2.4} color={MUTED} o={during(t, b.another, b.small - 0.3)} className="tabular">
        {OTHER.formula}
      </T>
      <T x={RC} y={41} size={2.6} o={during(t, b.sameD - 0.2, b.small - 0.3)} className="tabular">
        过同一点，导数也是 <span style={{ color: SLOPE_C }}>{FILM_NUMBERS.other.d}</span>
      </T>
      <T x={RC} y={46} size={2.8} weight={600} color={MUTED} o={during(t, b.elsewhere - 0.2, b.small - 0.3)} className="tabular">
        谷底却在 {fx(OTHER_BOTTOM)}
      </T>
      <T x={RC} y={16} size={2.6} o={during(t, b.notZero - 0.2, b.flat - 0.3)}>
        导数不是 0 时
      </T>
      <T x={RC} y={21.5} size={3} weight={600} color={DOWN_C} o={during(t, b.smallStep - 0.2, b.flat - 0.3)}>
        反着挪足够小的一步
      </T>
      <T x={RC} y={26.5} size={3} weight={600} color={DOWN_C} o={during(t, b.lowerSure - 0.2, b.flat - 0.3)}>
        一定变低
      </T>
      <T x={RC} y={33} size={2.8} weight={600} color={UP_C} o={during(t, b.bigStep - 0.2, b.flat - 0.3)}>
        步子大了：不保证
      </T>
      <T x={RC} y={40} size={2.6} color={MUTED} o={during(t, b.gd - 0.2, b.flat - 0.3)}>
        梯度下降：反着导数小步走
      </T>
    </>
  )
}

// ── 5 导数为零的地方 ─────────────────────────────────────────────────────────
function ChapterFive({ t, b, v, f, d, px }: Scene) {
  if (t < b.flat - 0.5 || t > b.labs + 0.5) return null
  const s = toStage(v)
  const out = 1 - enter(t, b.labs - 0.5, 0.5)
  const trail = during(t, b.walk, b.top - 0.2)
  const walked = Math.min(WALK.length, Math.max(0, Math.floor((t - b.walk) / 0.25) + 1))
  const up = during(t, b.bothUp - 0.3, b.notAlways - 0.2)
  const down = during(t, b.hilltop + 0.2, b.localMin - 0.2)
  const labels = during(t, b.twoValleys - 0.2, b.labs - 0.5)
  // 「只是平一下」: y = x³ at 0, flat there and still rising on both sides
  const level = during(t, b.levelOff - 0.2, b.localMin - 0.3)
  const CW = { cx: RC, cy: 40, w: 10, h: 7 }
  const cubicPath = Array.from({ length: 41 }, (_, i) => {
    const u = -1 + i / 20
    return `${i ? "L" : "M"}${n2(CW.cx + u * CW.w)} ${n2(CW.cy - u * u * u * CW.h)}`
  }).join("")
  const k = d(px)
  // the bowl, on the right
  const bowl = during(t, b.bowlShape - 0.3, b.labs - 0.5)
  const BW = { cx: RC, cy: 36, w: 12, h: 10 }
  const bowlPath = Array.from({ length: 41 }, (_, i) => {
    const u = -1 + i / 20
    return `${i ? "L" : "M"}${n2(BW.cx + u * BW.w)} ${n2(BW.cy - u * u * BW.h)}`
  }).join("")
  return (
    <>
      <Svg>
        {/* the walk's footprints */}
        <g opacity={trail}>
          {WALK.slice(0, walked).map((x, i) => (
            <circle key={i} cx={s.sx(x)} cy={s.sy(f(x))} r={0.45} fill={POINT_C} opacity={0.45} />
          ))}
        </g>
        <CurveArrow v={v} f={f} x={LOCAL.x} dx={0.42} color={UP_C} o={up} />
        <CurveArrow v={v} f={f} x={LOCAL.x} dx={-0.42} color={UP_C} o={up} />
        <CurveArrow v={v} f={f} x={TOP.x} dx={0.5} color={DOWN_C} o={down} />
        <CurveArrow v={v} f={f} x={TOP.x} dx={-0.5} color={DOWN_C} o={down} />
        <g opacity={labels}>
          <circle cx={s.sx(LOW.x)} cy={s.sy(LOW.y)} r={1.1} fill="none" stroke={CURVE_C} strokeWidth={0.3} />
          <circle cx={s.sx(LOCAL.x)} cy={s.sy(LOCAL.y)} r={1.1} fill="none" stroke={POINT_C} strokeWidth={0.3} />
        </g>
        <g opacity={level}>
          <path d={cubicPath} stroke={CURVE_C} strokeWidth={0.5} fill="none" />
          <path d={`M${CW.cx - 6} ${CW.cy}H${CW.cx + 6}`} stroke={SLOPE_C} strokeWidth={0.4} strokeDasharray="1.2 0.7" />
          <circle cx={CW.cx} cy={CW.cy} r={0.9} fill={POINT_C} />
        </g>
        <g opacity={bowl}>
          <path d={bowlPath} stroke={CURVE_C} strokeWidth={0.5} fill="none" />
          <path d={`M${BW.cx - 5} ${BW.cy}H${BW.cx + 5}`} stroke={SLOPE_C} strokeWidth={0.4} strokeDasharray="1.2 0.7" />
          <circle cx={BW.cx} cy={BW.cy} r={0.9} fill={POINT_C} />
        </g>
      </Svg>
      <T x={s.sx(LOW.x)} y={s.sy(LOW.y) + 3.6} size={2.6} weight={600} color={CURVE_C} o={labels * enter(t, b.notLowest - 0.4, 0.4)}>
        整条曲线最低
      </T>
      <T x={s.sx(LOW.x)} y={s.sy(LOW.y) + 6.9} size={2.4} color={CURVE_C} o={labels * enter(t, b.localWord - 0.1, 0.4)}>
        也是局部最低点
      </T>
      <Term x={s.sx(LOCAL.x)} y={s.sy(LOCAL.y) + 4} word="局部最低点" gloss="比附近都低" color={POINT_C} size={2.8} o={labels * enter(t, b.localWord - 0.1, 0.4)} scale={lerp(1.15, 1, spring(t, b.localWord))} />
      <T x={RC} y={16} size={2.8} weight={600} o={during(t, b.walk - 0.2, b.top - 0.3) * out}>
        一小步一小步往下坡挪
      </T>
      <T x={RC} y={22} size={2.8} o={during(t, b.walk - 0.2, b.top - 0.3) * out} className="tabular">
        导数 <span style={{ color: SLOPE_C }}>{f3(k)}</span>
      </T>
      <T x={RC} y={30} size={3.4} weight={600} color={SLOPE_C} o={during(t, b.zero - 0.2, b.top - 0.3)}>
        导数 = 0：切线放平
      </T>
      <T x={RC} y={36} size={2.6} color={UP_C} o={during(t, b.bothUp - 0.2, b.top - 0.3)}>
        左右各挪一点点都变高：谷底
      </T>
      <T x={RC} y={30} size={2.8} color={MUTED} o={during(t, b.flatT - 0.2, b.putAt - 0.2)} className="tabular">
        已经很接近：导数 {f3(d(WALK[WALK.length - 1]))}
      </T>
      <T x={RC} y={42} size={2.4} weight={600} color={POINT_C} o={during(t, b.putAt - 0.2, b.top - 0.3)} className="tabular">
        再补一小段：点放到谷底 {fx(LOCAL.x)}
      </T>
      <T x={RC} y={16} size={3} weight={600} o={during(t, b.notAlways - 0.2, b.localMin - 0.3)}>
        导数为 0，不一定是谷底
      </T>
      <T x={RC} y={23} size={2.8} color={DOWN_C} o={during(t, b.hilltop - 0.2, b.localMin - 0.3)}>
        山顶：切线也是平的
      </T>
      <T x={RC} y={29.5} size={2.6} color={MUTED} o={level}>
        也有：只是平一下，两边仍往上
      </T>
      <T x={RC} y={16} size={2.8} weight={600} o={during(t, b.twoValleys - 0.2, b.bowlShape - 0.8)}>
        两个谷底，导数都是 0
      </T>
      <T x={RC} y={22} size={2.6} color={MUTED} o={during(t, b.reach - 0.2, b.bowlShape - 0.8)}>
        从右边出发，到的是它
      </T>
      <T x={RC} y={18} size={2.8} weight={600} o={bowl}>
        像碗一样只往上弯
      </T>
      <T x={RC} y={23} size={2.6} color={SLOPE_C} o={bowl * enter(t, b.lowestPt - 0.5, 0.4)}>
        导数为 0 处就是最低点
      </T>
      <T x={RC} y={42} size={2.6} color={MUTED} o={bowl * enter(t, b.fit - 0.2, 0.4)}>
        后面用均方误差拟合直线
      </T>
      <T x={RC} y={46} size={2.6} color={MUTED} o={bowl * enter(t, b.fit - 0.2, 0.4)}>
        两个旋钮的变化率都为 0
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ─────────────────────────────────────────────────────────
/** The closing card's two small pictures, in stage units. */
const MINI = { x0: 5, x1: 48, y0: 9, y1: 47 }

function miniPath(fn: Fn, xr: [number, number], yr: [number, number], box: { x0: number; x1: number; y0: number; y1: number }, n = 120) {
  const sx = (x: number) => box.x0 + ((x - xr[0]) / (xr[1] - xr[0])) * (box.x1 - box.x0)
  const sy = (y: number) => box.y1 - ((y - yr[0]) / (yr[1] - yr[0])) * (box.y1 - box.y0)
  const pts: string[] = []
  for (let i = 0; i <= n; i++) {
    const x = xr[0] + ((xr[1] - xr[0]) * i) / n
    const y = Math.max(yr[0], Math.min(yr[1], fn(x)))
    pts.push(`${i ? "L" : "M"}${n2(sx(x))} ${n2(sy(y))}`)
  }
  return { d: pts.join(""), sx, sy }
}

export const CARD = { lab1: LAB1, lab2: LAB2, dist: DIST_LABEL }

function ChapterSix({ t, b, still }: Scene) {
  if (t < b.todo1 - 0.4) return null
  const card = enter(t, b.todo1 + 0.1, 0.5)
  // picture 1: y = x² at 1, its secants closing in; then the corner of |x|
  const one = during(t, b.todo1 - 0.2, b.lab2 - 0.3, 0.6, 0.4)
  const sq = 1 - enter(t, b.corner - 0.4, 0.5)
  // the experiment's own steps, from 1 down: 0.5, 0.2, 0.1
  const h = track(t, 1, [{ at: b.shrink - 0.2, dur: 0.6, to: 0.5 }, { at: b.shrink + 0.5, dur: 0.6, to: 0.2 }, { at: b.shrink + 1.2, dur: 0.6, to: 0.1 }], still)
  const box1 = { x0: MINI.x0, x1: MINI.x1, y0: MINI.y0 + 2, y1: MINI.y1 - 2 }
  const sqM = miniPath(SQUARE.f, [-0.4, 2.1], [-0.3, 4.6], box1)
  const cnM = miniPath(CORNER.f, [-1.6, 1.6], [-0.4, 1.8], box1)
  const secant = (m: ReturnType<typeof miniPath>, x0: number, y0: number, k: number, xr: [number, number]) => `M${n2(m.sx(xr[0]))} ${n2(m.sy(y0 + k * (xr[0] - x0)))}L${n2(m.sx(xr[1]))} ${n2(m.sy(y0 + k * (xr[1] - x0)))}`
  // picture 2: the hills curve over its derivative, a cursor sweeping
  const two = enter(t, b.lab2 - 0.2, 0.5)
  const top = miniPath(HILLS.f, [-2, 2], [0.3, 2.7], { x0: MINI.x0, x1: MINI.x1, y0: MINI.y0, y1: 28 })
  const bot = miniPath((x) => HILLS.d(x)!, [-2, 2], [-5.75, 4.5], { x0: MINI.x0, x1: MINI.x1, y0: 31, y1: MINI.y1 })
  const cx = track(t, -1.6, [{ at: b.watchSign - 0.2, dur: 2.6, to: 1.7 }, { at: b.threeZeros + 1.2, dur: 1.6, to: -1 }], still)
  const rowO = (at: number) => card * enter(t, at - 0.2, 0.4)
  const X = 54
  return (
    <>
      <Svg>
        <g opacity={one * sq}>
          <path d={sqM.d} stroke={CURVE_C} strokeWidth={0.55} fill="none" />
          <path d={secant(sqM, 1, 1, rightSlope(SQUARE.f, 1, h), [0.2, Math.min(2.1, 1 + h + 0.15)])} stroke={RIGHT_C} strokeWidth={0.35} />
          <path d={secant(sqM, 1, 1, leftSlope(SQUARE.f, 1, h), [Math.max(-0.4, 1 - h - 0.15), 1.8])} stroke={LEFT_C} strokeWidth={0.35} />
          <circle cx={sqM.sx(1 + h)} cy={sqM.sy(SQUARE.f(1 + h))} r={0.7} fill={RIGHT_C} />
          <circle cx={sqM.sx(1 - h)} cy={sqM.sy(SQUARE.f(1 - h))} r={0.7} fill={LEFT_C} />
          <circle cx={sqM.sx(1)} cy={sqM.sy(1)} r={0.9} fill={POINT_C} />
        </g>
        <g opacity={one * (1 - sq)}>
          <path d={cnM.d} stroke={CURVE_C} strokeWidth={0.55} fill="none" />
          <path d={secant(cnM, 0, 0, rightSlope(CORNER.f, 0, 0.5), [0, 1.5])} stroke={RIGHT_C} strokeWidth={0.4} strokeDasharray="1 0.6" />
          <path d={secant(cnM, 0, 0, leftSlope(CORNER.f, 0, 0.5), [-1.5, 0])} stroke={LEFT_C} strokeWidth={0.4} strokeDasharray="1 0.6" />
          <circle cx={cnM.sx(0)} cy={cnM.sy(0)} r={0.9} fill={POINT_C} />
        </g>
        <g opacity={two}>
          <path d={`M${MINI.x0} ${n2(bot.sy(0))}H${MINI.x1}`} stroke={MUTED} strokeWidth={0.18} />
          <path d={top.d} stroke={CURVE_C} strokeWidth={0.55} fill="none" />
          <path d={bot.d} stroke={SLOPE_C} strokeWidth={0.5} fill="none" />
          <path d={`M${n2(top.sx(cx))} ${MINI.y0}V${MINI.y1}`} stroke={POINT_C} strokeWidth={0.2} opacity={0.6} />
          <circle cx={top.sx(cx)} cy={top.sy(HILLS.f(cx))} r={0.9} fill={POINT_C} />
          <circle cx={bot.sx(cx)} cy={bot.sy(HILLS.d(cx)!)} r={0.8} fill={POINT_C} />
          {FLATS.map((p) => (
            <circle key={p.x} cx={bot.sx(p.x)} cy={bot.sy(0)} r={0.8 + 0.5 * pulse(t, b.threeZeros, 1.2)} fill="none" stroke={MUTED} strokeWidth={0.3} opacity={enter(t, b.threeZeros - 0.3, 0.4)} />
          ))}
        </g>
      </Svg>
      <T x={cnM.sx(0.75) + 1.5} y={cnM.sy(0.75)} size={2.6} weight={600} color={RIGHT_C} anchor="start" o={one * (1 - sq)} className="tabular">
        {f3(rightSlope(CORNER.f, 0, 0.5))}
      </T>
      <T x={cnM.sx(-0.75) - 1.5} y={cnM.sy(0.75)} size={2.6} weight={600} color={LEFT_C} anchor="end" o={one * (1 - sq)} className="tabular">
        {f3(leftSlope(CORNER.f, 0, 0.5))}
      </T>
      <T x={(MINI.x0 + MINI.x1) / 2} y={MINI.y1 + 2.8} size={2.4} color={MUTED} o={two}>
        上：起伏的曲线 下：它的导数
      </T>
      {/* the card */}
      <T x={X} y={10} size={3} weight={600} anchor="start" o={rowO(b.lab1)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={X + 3.6} y={14.8} size={2.4} anchor="start" color={MUTED} o={rowO(b.shrink)}>
        把「挪多远」一格格缩小
      </T>
      <T x={X + 3.6} y={19.2} size={2.6} anchor="start" o={rowO(b.watchSecants)}>
        盯住两条割线的斜率
      </T>
      <T x={X + 3.6} y={23.4} size={2.6} anchor="start" o={rowO(b.sameNum)}>
        挤向哪个数
      </T>
      <T x={X + 3.6} y={27.6} size={2.4} anchor="start" color={MUTED} o={rowO(b.corner)}>
        折线的尖角：挤不到一起
      </T>
      <T x={X} y={34} size={3} weight={600} anchor="start" o={rowO(b.lab2)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={X + 3.6} y={38.8} size={2.6} anchor="start" o={rowO(b.watchSign)}>
        盯住导数的正负
      </T>
      <T x={X + 3.6} y={43} size={2.6} anchor="start" o={rowO(b.threeZeros)}>
        和它为零的三个地方
      </T>
      <T x={X + 3.6} y={47.2} size={2.4} anchor="start" color={MUTED} o={rowO(b.dist)}>
        再选「{DIST_LABEL}」
      </T>
      <T x={X + 3.6} y={51} size={2.4} anchor="start" color={MUTED} o={rowO(b.compare)}>
        比一比估算和实际
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "导数",
  audio,
  timing,
  // y = x² with its tangent drawn at 1, 「导数 = 切线的斜率」 beside it
  poster: timing.beats.isSlope + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function DerivativesFilm() {
  return <LessonFilm film={film} />
}
