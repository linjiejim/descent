import * as React from "react"
import { trace } from "@/lab/colors"
import { BEST, DIVERGED_LOSS, LANDSCAPE, STARTS } from "@/widgets/fit/descent"
import { f3, fLoss, fLr } from "@/widgets/fit/format"
import { LEVELS, clipSegment } from "@/widgets/fit/plots"
import { BAR, HORIZON, DECAY, FILM_SETTINGS, adamDefaultFastest, decayRun, firstStep, gdFastest, momentumGoal, optimize, type OptPoint } from "@/widgets/training/optimizers"
import { DECAY_COLORS, METHOD_COLORS } from "@/widgets/training/palette"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 优化器, 3 min 33 s (draft timing, no voice yet), five chapters. 梯度下降's narrow valley carries the first three:
 * the lesson's contour map, left, drawn flat in stage units (the window over (w, b) can close in on a spot and open
 * again, the frame stays put); the right half holds the words, a formula or a chart of how far the loss is from its
 * lowest value. Chapter 4 swaps the map for the second experiment's curves of one weight.
 *
 * 1 梯度下降：一个学习率   (the axes are named: 斜率 w across, 截距 b up; 稳定 = under the target line to step 400)
 *   the map draws in → 狭长的山谷: two arrows through the bottom, across (弯得很急) and along (弯得很缓) → 一个学习率,
 *   共用 → gradient descent at 0.26 zigzags across (大了), at 0.03 crawls along (小了) → both fade, A pulses, the
 *   fastest fixed rate walks from A while its curve falls on the chart to the target line: 42 步 →
 *   carried by the chart, which goes: 优化器 (Term), 梯度下降 the simplest, three names in a row.
 * 2 动量：把梯度攒起来        carried by the word 动量, which flies from the row up into its Term
 *   the rule assembles line by line (打个折, + 这一步的梯度, = 新的速度, 一步 = 学习率 × 速度, 动量系数) → the window closes
 *   in on the first steps of momentum at 0.1 / 0.6, each step drawn with the step gradient descent would take from
 *   there, dashed: the dashed ones swing across, the real ones turn along (时正时负 / 越攒越大) → the window opens,
 *   gradient descent at 0.1 dashed beside it, their curves on the chart: 104 步 and 35 步 (glass) →
 *   the chart holds 1.5 s+ after 35 步 (a gap on the line), then goes; a run at 0.95 overshoots the bottom and circles
 *   (knock), its readout gone before 第二种 begins.
 * 3 Adam：每个参数一个步长    carried by the map, which stays; the right half clears for the Term
 *   the two averages and the division, line by line → the window closes in on A: gradient descent's first step and
 *   Adam's, as arrows, and as bars (0.589 / 0.158 against 0.100 / 0.100) → the window opens, Adam walks at 0.1, its
 *   steps as bars under the learning rate → the chart again: Adam with the paper's coefficients at its fastest
 *   rate, 67 步, against gradient descent's 42.
 * 4 AdamW：衰减单独做         a cross-fade in the gap before 训练时 (the map goes as the axes come), the second experiment
 *   a weight at 1 with an arrow down (往零拉) → 做法一 加进梯度 → in Adam it is divided too: the L2 curve at σ = 10
 *   barely sinks → 做法二 AdamW: the decoupled curve sinks → their ends, 0.80 and 0.13 → GPT. The curves draw only
 *   while 「实验里…大小是十…零点八…零点一三」 is said, after the condition label is up.
 * 5 接下来动手做什么          the closing card (fade): the two experiments by their titles, the three goals, what to
 *   watch; the map, small, on the right.
 *
 * Every run and number comes from @/widgets/training/optimizers (the lesson's own experiments, the engine's SGD and
 * AdamW on 梯度下降's data); film.test.ts checks the ones the narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const GD_C = METHOD_COLORS.gd
const MOM_C = METHOD_COLORS.momentum
const ADAM_C = METHOD_COLORS.adam
const L2_C = DECAY_COLORS.l2
const W_C = DECAY_COLORS.decoupled
const LOSS_C = trace.loss
const ACROSS_C = trace.fourth
const ALONG_C = trace.data

// ── the runs: every one by the engine, from the lesson's module ─────────────
const BEST_GD = gdFastest()
const RUN = {
  zig: optimize(FILM_SETTINGS.zig),
  crawl: optimize(FILM_SETTINGS.crawl),
  best: optimize({ method: "gd", lr: BEST_GD.lr, beta: 0 }),
  gd01: optimize(FILM_SETTINGS.gd01),
  mom: optimize(FILM_SETTINGS.mom),
  wobble: optimize(FILM_SETTINGS.wobble),
  adam01: optimize(FILM_SETTINGS.adam01),
  adamFast: optimize({ method: "adam", lr: adamDefaultFastest().lr, beta: 0.9 }),
}
const DECAY_L2 = decayRun(DECAY.sigma.initial, "l2")
const DECAY_W = decayRun(DECAY.sigma.initial, "decoupled")
const GD_FIRST = firstStep(RUN.gd01)!
const ADAM_FIRST = firstStep(RUN.adam01)!
const A = STARTS.A
const LMIN = LANDSCAPE.minLoss
const steps = (r: { settled: number | null }) => r.settled ?? Infinity

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  zig: { lr: FILM_SETTINGS.zig.lr, overshoots: FILM_SETTINGS.zig.lr > LANDSCAPE.overshoot },
  crawl: { lr: FILM_SETTINGS.crawl.lr, overshoots: FILM_SETTINGS.crawl.lr > LANDSCAPE.overshoot },
  best: { lr: fLr(BEST_GD.lr), steps: steps(RUN.best) },
  gd01: steps(RUN.gd01),
  mom: { lr: FILM_SETTINGS.mom.lr, beta: FILM_SETTINGS.mom.beta, steps: steps(RUN.mom) },
  wobble: { lr: FILM_SETTINGS.wobble.lr, beta: FILM_SETTINGS.wobble.beta, steps: steps(RUN.wobble), firstBelow: RUN.wobble.points.findIndex((p) => p.loss < BAR) },
  first: { gdW: f3(GD_FIRST.dw), gdB: f3(GD_FIRST.db), adamW: f3(ADAM_FIRST.dw), adamB: f3(ADAM_FIRST.db), gradW: f3(RUN.gd01.points[0].gw), gradB: f3(RUN.gd01.points[0].gb) },
  adamFast: { lr: fLr(adamDefaultFastest().lr), steps: steps(RUN.adamFast) },
  decay: { sigma: DECAY.sigma.initial, l2: DECAY_L2[DECAY.steps], decoupled: DECAY_W[DECAY.steps] },
  runs: RUN,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
/** A run drawn from step 0 at `a` to step `n` at `z`, linearly (the step count reads like a counter). */
const walk = (t: number, a: number, z: number, n: number) => clamp01((t - a) / (z - a)) * n
const fx = (v: number) => v.toFixed(2)

// ── the map: the lesson's contours, drawn flat into a fixed frame ────────────
interface Box {
  x: number
  y: number
  w: number
  h: number
}
/** The window over (w, b): its centre and half its width (it is square, like the lesson's map). */
interface View {
  cw: number
  cb: number
  half: number
}
const FRAME: Box = { x: 4.5, y: 8, w: 43.2, h: 43.2 }
const FRAME_END: Box = { x: 62, y: 11, w: 33, h: 33 }
const FULL: View = { cw: 1, cb: 1.5, half: 3 }
/** Chapter 2: the first ten steps of momentum at 0.1 / 0.6. */
const ZOOM_MOM: View = { cw: 0.15, cb: 2.75, half: 1.3 }
/** Chapter 3: the first step from A. */
const ZOOM_A: View = { cw: -0.55, cb: 3.62, half: 0.85 }

const mixView = (a: View, c: View, p: number): View => ({ cw: lerp(a.cw, c.cw, p), cb: lerp(a.cb, c.cb, p), half: Math.exp(lerp(Math.log(a.half), Math.log(c.half), p)) })
const at = (F: Box, v: View, w: number, b: number): [number, number] => [F.x + ((w - v.cw + v.half) / (2 * v.half)) * F.w, F.y + ((v.cb + v.half - b) / (2 * v.half)) * F.h]
const rectOf = (F: Box) => ({ left: F.x, right: F.x + F.w, top: F.y, bottom: F.y + F.h })

/** A polyline in stage units, cut to the frame (pieces outside are dropped, not just hidden). */
function polyD(pts: [number, number][], F: Box): string {
  const r = rectOf(F)
  let d = ""
  let pen = ""
  for (let i = 1; i < pts.length; i++) {
    const c = clipSegment(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], r)
    if (!c) {
      pen = ""
      continue
    }
    const s = `${fx(c[0])} ${fx(c[1])}`
    if (pen !== s) d += `M${s}`
    pen = `${fx(c[2])} ${fx(c[3])}`
    d += `L${pen}`
  }
  return d
}

/** The contour `gap` above the lowest loss, in (w, b): an ellipse round the bottom, as in the lesson's map. */
function ring(gap: number, n = 160): [number, number][] {
  const rf = Math.sqrt((2 * gap) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * gap) / LANDSCAPE.steep)
  const [fw, fb] = LANDSCAPE.flatDir
  const [tw, tb] = LANDSCAPE.steepDir
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI
    const u = rf * Math.cos(a)
    const v = rs * Math.sin(a)
    return [BEST.w + u * fw + v * tw, BEST.b + u * fb + v * tb]
  })
}
const RINGS = LEVELS.map((g) => ring(g))

function MapLayer({ F, v, o }: { F: Box; v: View; o: number }) {
  if (o <= 0.002) return null
  const [bx, by] = at(F, v, BEST.w, BEST.b)
  const inside = bx > F.x && bx < F.x + F.w && by > F.y && by < F.y + F.h
  const s = Math.min(1.1, (F.w / 43.2) * 1.1)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={F.x} y={F.y} width={F.w} height={F.h} fill="none" stroke="var(--border)" strokeWidth={0.15} />
          {RINGS.map((r, i) => (
            <path key={i} d={polyD(r.map(([w, b]) => at(F, v, w, b)), F)} fill="none" stroke={LOSS_C} strokeOpacity={0.45} strokeWidth={0.18} />
          ))}
          {inside && <path d={`M${fx(bx - s)} ${fx(by - s)}L${fx(bx + s)} ${fx(by + s)}M${fx(bx - s)} ${fx(by + s)}L${fx(bx + s)} ${fx(by - s)}`} stroke={FG} strokeWidth={0.35} />}
        </g>
      </Svg>
      <T x={F.x + F.w - 1} y={F.y + F.h - 1.8} size={2.4} anchor="end" color={MUTED} o={o}>
        斜率 <span style={{ fontStyle: "italic" }}>w</span>
      </T>
      <T x={F.x + F.w - 1} y={F.y + 2} size={2.4} anchor="end" color={MUTED} o={o}>
        截距 <span style={{ fontStyle: "italic" }}>b</span>
      </T>
    </>
  )
}

/** A run from its start up to (fractional) step `upto`, cut to the frame, with a dot where it is. */
function RunLine({ F, v, pts, upto, color, o = 1, dashed, width = 0.32, dot = true }: { F: Box; v: View; pts: OptPoint[]; upto: number; color: string; o?: number; dashed?: boolean; width?: number; dot?: boolean }) {
  if (o <= 0.002 || upto <= 0) return null
  const n = Math.min(pts.length - 1, upto)
  const k = Math.floor(n)
  const f = n - k
  const wb: [number, number][] = pts.slice(0, k + 1).map((p) => [p.w, p.b])
  if (f > 0 && k + 1 < pts.length) wb.push([lerp(pts[k].w, pts[k + 1].w, f), lerp(pts[k].b, pts[k + 1].b, f)])
  const xy = wb.map(([w, b]) => at(F, v, w, b))
  const [ex, ey] = xy[xy.length - 1]
  const r = rectOf(F)
  const showDot = dot && ex >= r.left && ex <= r.right && ey >= r.top && ey <= r.bottom
  return (
    <Svg>
      <g opacity={o}>
        <path d={polyD(xy, F)} fill="none" stroke={color} strokeWidth={width} strokeDasharray={dashed ? "0.9 0.7" : undefined} strokeLinejoin="round" />
        {showDot && <circle cx={ex} cy={ey} r={0.75} fill={color} stroke="var(--background)" strokeWidth={0.2} />}
      </g>
    </Svg>
  )
}

/** An arrowhead at (x2, y2) pointing away from (x1, y1). */
function head(x1: number, y1: number, x2: number, y2: number, h = 1.3) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.35, h = 1.3, dashed, both }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number; dashed?: boolean; both?: boolean }) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (o <= 0.002 || len < 0.3) return null
  const hh = Math.min(h, len * 0.45)
  const k = Math.max(0, (len - hh * 0.8) / len)
  const s = both ? 1 - k : 0
  return (
    <Svg>
      <g opacity={o}>
        <path d={`M${fx(x1 + (x2 - x1) * s)} ${fx(y1 + (y2 - y1) * s)}L${fx(x1 + (x2 - x1) * k)} ${fx(y1 + (y2 - y1) * k)}`} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "0.7 0.55" : undefined} />
        <path d={head(x1, y1, x2, y2, hh)} fill={color} stroke={color} strokeWidth={0.12} />
        {both && <path d={head(x2, y2, x1, y1, hh)} fill={color} stroke={color} strokeWidth={0.12} />}
      </g>
    </Svg>
  )
}

function Dot({ x, y, r = 0.8, color, o = 1, hollow }: { x: number; y: number; r?: number; color: string; o?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      <circle cx={x} cy={y} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.3 : 0.2} opacity={o} />
    </Svg>
  )
}

/** A short line in a legend: solid or dashed, in a colour. */
function Swatch({ x, y, color, o = 1, dashed }: { x: number; y: number; color: string; o?: number; dashed?: boolean }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      <path d={`M${x} ${y}h3.2`} stroke={color} strokeWidth={0.45} strokeDasharray={dashed ? "0.8 0.6" : undefined} opacity={o} />
    </Svg>
  )
}

// ── the chart: how far the loss is from its lowest value, log scale ─────────
interface Chart {
  x0: number
  x1: number
  y0: number
  y1: number
  /** steps across */
  n: number
}
const CHART: Chart = { x0: 61, x1: 95, y0: 13, y1: 40, n: 60 }
const DECADES = { lo: -6, hi: 2 }
const gapOf = (p: OptPoint) => Math.max(10 ** DECADES.lo, p.loss - LMIN)
const cy = (c: Chart, gap: number) => c.y1 - ((Math.log10(Math.min(10 ** DECADES.hi, Math.max(10 ** DECADES.lo, gap))) - DECADES.lo) / (DECADES.hi - DECADES.lo)) * (c.y1 - c.y0)
const cx = (c: Chart, k: number) => c.x0 + (k / c.n) * (c.x1 - c.x0)
const TICKS: [number, string][] = [
  [100, "100"],
  [1, "1"],
  [1e-2, "10⁻²"],
  [1e-4, "10⁻⁴"],
  [1e-6, "10⁻⁶"],
]

function ChartAxes({ c, o, title, barLabel }: { c: Chart; o: number; title: React.ReactNode; barLabel?: React.ReactNode }) {
  if (o <= 0.002) return null
  const barY = cy(c, BAR - LMIN)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${c.x0} ${c.y0}V${c.y1}H${c.x1}`} fill="none" stroke="var(--border)" strokeWidth={0.18} />
          <path d={`M${c.x0} ${fx(barY)}H${c.x1}`} stroke={FG} strokeWidth={0.18} strokeDasharray="0.8 0.6" opacity={0.6} />
        </g>
      </Svg>
      {TICKS.map(([v, s]) => (
        <T key={s} x={c.x0 - 0.8} y={cy(c, v)} size={2.4} anchor="end" color={FAINT} o={o} className="tabular">
          {s}
        </T>
      ))}
      <T x={c.x0} y={c.y0 - 3} size={2.4} anchor="start" color={MUTED} o={o}>
        {title}
      </T>
      <T x={c.x0 + 1} y={cy(c, BAR - LMIN) - 1.8} size={2.4} anchor="start" color={MUTED} o={o} className="film-halo">
        {barLabel ?? "目标线"}
      </T>
      <T x={c.x1} y={c.y1 + 2.4} size={2.4} anchor="end" color={MUTED} o={o}>
        <span className="tabular">{c.n}</span> 步
      </T>
      <T x={c.x0} y={c.y1 + 2.4} size={2.4} anchor="start" color={FAINT} o={o} className="tabular">
        0
      </T>
    </>
  )
}

function ChartLine({ c, pts, upto, color, o = 1, dashed }: { c: Chart; pts: OptPoint[]; upto: number; color: string; o?: number; dashed?: boolean }) {
  if (o <= 0.002 || upto <= 0) return null
  const n = Math.min(pts.length - 1, upto, c.n)
  const k = Math.floor(n)
  const xy: [number, number][] = pts.slice(0, k + 1).map((p, i) => [cx(c, i), cy(c, gapOf(p))])
  if (n > k && k + 1 < pts.length) xy.push([cx(c, n), cy(c, lerp(gapOf(pts[k]), gapOf(pts[k + 1]), n - k))])
  const [ex, ey] = xy[xy.length - 1]
  return (
    <Svg>
      <g opacity={o}>
        <path d={`M${xy.map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L")}`} fill="none" stroke={color} strokeWidth={0.32} strokeDasharray={dashed ? "0.9 0.7" : undefined} strokeLinejoin="round" />
        <circle cx={ex} cy={ey} r={0.6} fill={color} />
      </g>
    </Svg>
  )
}

/** Where a run crosses the target line for good, on the chart. */
const crossAt = (c: Chart, k: number): [number, number] => [cx(c, k), cy(c, BAR - LMIN)]

// ── the stage ────────────────────────────────────────────────────────────────
function viewAt(t: number, b: Beats, still: boolean): View {
  let v = FULL
  const inMom = move(t, b.mom3 + 0.1, 1.3, still)
  if (inMom > 0) v = mixView(v, ZOOM_MOM, inMom)
  const outMom = move(t, b.mom4, 1.2, still)
  if (outMom > 0) v = mixView(v, FULL, outMom)
  const inA = move(t, b.adam4 + 0.1, 1.3, still)
  if (inA > 0) v = mixView(v, ZOOM_A, inA)
  const outA = move(t, b.adam6, 1.2, still)
  if (outA > 0) v = mixView(v, FULL, outA)
  return v
}

function Stage({ t, b, still }: StageProps) {
  const v = viewAt(t, b, still)
  const mapO = enter(t, 0.2, 0.8) * (1 - enter(t, b.wd1 - 0.9, 0.5))
  return (
    <>
      <MapLayer F={FRAME} v={v} o={mapO} />
      <ChapterOne t={t} b={b} v={v} still={still} />
      <ChapterTwo t={t} b={b} v={v} still={still} />
      <ChapterThree t={t} b={b} v={v} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface SceneProps extends StageProps {
  v: View
}

/** The start A on the map, hollow, with its name. */
function StartA({ v, o, pulseAt, t }: { v: View; o: number; pulseAt?: number; t: number }) {
  if (o <= 0.002) return null
  const [x, y] = at(FRAME, v, A.w, A.b)
  const r = rectOf(FRAME)
  if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null
  const p = pulseAt === undefined ? 0 : pulse(t, pulseAt, 0.9)
  return (
    <>
      <Dot x={x} y={y} r={0.9 + 0.5 * p} color={FG} hollow o={o} />
      <T x={x - 1.6} y={y - 1.7} size={2.4} anchor="end" color={MUTED} o={o}>
        A
      </T>
    </>
  )
}

// ── 1 一个学习率不够用 ────────────────────────────────────────────────────────
const RX = 55 // the right half's left edge for words

function ChapterOne({ t, b, v, still }: SceneProps) {
  if (t > b.momWord + 1.2) return null
  const [bx, by] = at(FRAME, v, BEST.w, BEST.b)
  const [sw, sb] = LANDSCAPE.steepDir
  const [fw, fb] = LANDSCAPE.flatDir
  const ax = (s: number) => at(FRAME, v, BEST.w + sw * s, BEST.b + sb * s)
  const al = (s: number) => at(FRAME, v, BEST.w + fw * s, BEST.b + fb * s)
  const axesOut = 1 - enter(t, b.big, 0.5)
  const acrossO = enter(t, b.across, 0.5) * axesOut
  const alongO = enter(t, b.along, 0.5) * axesOut
  const titles = 1 - enter(t, b.oneLr - 0.2, 0.5)
  // the two rates, then the fastest one with its curve
  const runsOut = 1 - enter(t, b.fromA, 0.5)
  const zig = walk(t, b.big, b.big + 2.4, 30)
  const crawl = walk(t, b.small, b.small + 3, 150)
  const bestUpto = walk(t, b.run, b.s42, BEST_GD.steps) + move(t, b.s42 + 0.2, 1.2, still) * (CHART.n - BEST_GD.steps)
  const chartO = during(t, b.fromA + 0.2, b.optWord - 0.3)
  const bestO = enter(t, b.run - 0.2, 0.3) * (1 - 0.65 * enter(t, b.optWord, 0.5)) * (1 - enter(t, b.momWord, 0.6))
  const named = 1 - enter(t, b.momWord - 0.1, 0.4)
  const [kx, ky] = crossAt(CHART, BEST_GD.steps)
  const k42 = spring(t, b.s42)
  const ruleO = during(t, b.simplest, b.momWord - 0.1)
  const rowX = [64, 76, 89]
  const rowO = (i: number) => enter(t, b.three + 0.3 * i, 0.4)
  return (
    <>
      {/* 狭长的山谷: across and along, through the bottom */}
      <Arrow x1={ax(-0.85)[0]} y1={ax(-0.85)[1]} x2={ax(0.85)[0]} y2={ax(0.85)[1]} color={ACROSS_C} o={acrossO} width={0.4} both />
      <Arrow x1={al(-2.5)[0]} y1={al(-2.5)[1]} x2={al(2.5)[0]} y2={al(2.5)[1]} color={ALONG_C} o={alongO} width={0.4} both />
      <Dot x={bx} y={by} r={0.5} color={FG} o={Math.max(acrossO, alongO)} />
      <T x={RX} y={15} size={4} anchor="start" weight={600} o={enter(t, b.valley, 0.5) * titles}>
        狭长的山谷
      </T>
      <T x={RX} y={32} size={2.6} anchor="start" color={MUTED} o={enter(t, b.valley, 0.5) * titles}>
        图上每个点是一条直线
      </T>
      <T x={RX} y={36.2} size={2.6} anchor="start" color={MUTED} o={enter(t, b.axes, 0.5) * titles}>
        横轴：斜率 <span style={{ fontStyle: "italic" }}>w</span>，纵轴：截距 <span style={{ fontStyle: "italic" }}>b</span>
      </T>
      <T x={RX} y={22} size={2.8} anchor="start" color={ACROSS_C} o={enter(t, b.across, 0.5) * titles}>
        斜着的两个方向，横着：弯得很急
      </T>
      <T x={RX} y={27} size={2.8} anchor="start" color={ALONG_C} o={enter(t, b.along, 0.5) * titles}>
        顺着：弯得很缓
      </T>
      {/* one rate for every direction */}
      <T x={RX} y={15} size={4} anchor="start" weight={600} o={during(t, b.oneLr, b.fromA)}>
        一个学习率
      </T>
      <T x={RX} y={20} size={2.8} anchor="start" color={MUTED} o={during(t, b.shared - 0.1, b.fromA)}>
        各个方向共用
      </T>
      <RunLine F={FRAME} v={v} pts={RUN.zig.points} upto={zig} color={GD_C} o={runsOut} />
      <RunLine F={FRAME} v={v} pts={RUN.crawl.points} upto={crawl} color={GD_C} o={runsOut} dashed />
      <Swatch x={RX} y={28} color={GD_C} o={during(t, b.big, b.fromA)} />
      <T x={RX + 4.4} y={28} size={2.8} anchor="start" o={during(t, b.big, b.fromA)}>
        大了（<span className="tabular">{fLr(FILM_SETTINGS.zig.lr)}</span>）：横着来回跳
      </T>
      <Swatch x={RX} y={33} color={GD_C} dashed o={during(t, b.small, b.fromA)} />
      <T x={RX + 4.4} y={33} size={2.8} anchor="start" o={during(t, b.small, b.fromA)}>
        小了（<span className="tabular">{fLr(FILM_SETTINGS.crawl.lr)}</span>）：顺着慢慢挪
      </T>
      <StartA v={v} o={enter(t, b.big - 0.4, 0.4) * named} pulseAt={b.fromA} t={t} />
      {/* the fastest fixed rate, on the map and on the chart */}
      <RunLine F={FRAME} v={v} pts={RUN.best.points} upto={bestUpto} color={GD_C} o={bestO} />
      <ChartAxes
        c={CHART}
        o={chartO}
        title="损失离最低值还差多少（对数刻度）"
      />
      <T x={RX} y={46} size={2.4} anchor="start" color={MUTED} o={chartO * enter(t, b.run, 0.4)}>
        目标线：损失 <span className="tabular">{fLoss(BAR)}</span>，比最低高约 <span className="tabular">0.001</span>
      </T>
      <T x={RX} y={50} size={2.4} anchor="start" color={MUTED} o={chartO * enter(t, b.run + 0.3, 0.4)}>
        稳定＝降到线下，到第 <span className="tabular">{HORIZON}</span> 步都不回去
      </T>
      <ChartLine c={CHART} pts={RUN.best.points} upto={bestUpto} color={GD_C} o={chartO * enter(t, b.run - 0.2, 0.3)} />
      <T x={kx} y={ky + 4.6} size={4} weight={600} color={GD_C} o={chartO * enter(t, b.s42, 0.3)} scale={0.8 + 0.2 * k42}>
        <span className="tabular">{BEST_GD.steps}</span> 步
      </T>
      <T x={kx} y={ky + 8.4} size={2.4} color={MUTED} o={chartO * enter(t, b.s42 + 0.3, 0.4)}>
        学习率 <span className="tabular">{FILM_NUMBERS.best.lr}</span>
      </T>
      {/* 优化器, and the three improvements */}
      <Term x={76} y={17} word="优化器" gloss="把梯度变成一步怎么走的规则" o={during(t, b.optWord, b.mom1 - 0.2)} />
      <T x={76} y={28} size={2.6} color={MUTED} o={ruleO}>
        梯度下降：最简单的一种
      </T>
      <T x={76} y={32.5} size={2.6} o={ruleO}>
        参数 ← 参数 − 学习率 × 梯度
      </T>
      {(["Adam", "AdamW"] as const).map((w, i) => (
        <T key={w} x={rowX[i + 1]} y={41} size={3.4} weight={600} color={i === 0 ? ADAM_C : W_C} o={rowO(i + 1) * (1 - enter(t, b.momWord - 0.2, 0.4))} scale={0.8 + 0.2 * spring(t, b.three + 0.3 * (i + 1))}>
          {w}
        </T>
      ))}
    </>
  )
}

// ── 2 动量：把梯度攒起来 ──────────────────────────────────────────────────────
function ChapterTwo({ t, b, v, still }: SceneProps) {
  if (t < b.three - 0.5 || t > b.adamWord + 1) return null
  // 动量 comes from the row of three and becomes the Term
  const fly = move(t, b.momWord, 0.9, still)
  const wordO = enter(t, b.three, 0.4) * (1 - enter(t, b.mom4 - 0.2, 0.4))
  const glossO = during(t, b.carry, b.mom3)
  const ruleO = (beat: number) => during(t, beat, b.mom3)
  const coef = pulse(t, b.coefWord, 1)
  // the first steps, close up
  const close = during(t, b.mom3 + 0.2, b.mom4 + 0.3)
  const momUpto = walk(t, b.flip - 0.2, b.grow + 0.8, 10) + move(t, b.faster + 0.3, 1.6, still) * (RUN.mom.points.length - 11)
  const stepO = (k: number) => enter(t, b.flip - 0.2 + ((b.grow + 0.8 - b.flip + 0.2) * (k - 0.6)) / 10, 0.3) * close
  // the whole runs and their curves
  const C2: typeof CHART = { ...CHART, n: 120 }
  const chartO = during(t, b.faster + 0.3, b.mom5 - 0.2)
  const gdUpto = walk(t, b.g104 - 1.2, b.g104 + 0.2, steps(RUN.gd01))
  const momChart = walk(t, b.m06, b.s35, steps(RUN.mom))
  const runsO = enter(t, b.flip - 0.3, 0.4) * (1 - enter(t, b.mom5, 0.5))
  const wob = walk(t, b.overshoot - 0.3, b.settle + 0.6, Math.min(RUN.wobble.points.length - 1, steps(RUN.wobble) + 10))
  const wobO = enter(t, b.overshoot - 0.4, 0.4) * (1 - enter(t, b.adam1 - 0.4, 0.4))
  const wobbleNote = (at: number) => during(t, at, b.adam1 - 0.4)
  const [gx104, gy104] = crossAt(C2, steps(RUN.gd01))
  const [mx35, my35] = crossAt(C2, steps(RUN.mom))
  const lr = RUN.mom.settings.lr
  return (
    <>
      <T x={lerp(64, 76, fly)} y={lerp(41, 15.5, fly)} size={lerp(3.4, 4.4, fly)} weight={600} color={MOM_C} o={wordO} scale={t < b.momWord ? 0.8 + 0.2 * spring(t, b.three) : 1}>
        动量
      </T>
      <T x={76} y={19.7} size={2.6} color={MUTED} o={glossO}>
        带着前面几步的梯度
      </T>
      {/* the rule */}
      <T x={RX} y={26} size={2.8} anchor="start" o={ruleO(b.discount - 0.2)}>
        上一步的速度 × <span style={{ color: MOM_C, fontWeight: 600, opacity: 0.6 + 0.4 * (1 - coef) }}>动量系数</span>
        <span style={{ color: MUTED }}>（打个折）</span>
      </T>
      <T x={RX} y={30.5} size={2.8} anchor="start" o={ruleO(b.plusG - 0.1)}>
        ＋ 这一步的梯度
      </T>
      <T x={RX} y={35} size={2.8} anchor="start" weight={600} o={ruleO(b.vel - 0.1)}>
        ＝ 新的速度（带着方向）
      </T>
      <T x={RX} y={41.5} size={2.8} anchor="start" o={ruleO(b.stepLen - 0.1)}>
        参数 ← 参数 − 学习率 × 速度
      </T>
      <T x={RX} y={47} size={2.6} anchor="start" color={MOM_C} o={ruleO(b.coefWord - 0.1)} scale={1 + 0.06 * coef}>
        动量系数：打几折
      </T>
      {/* close up: each step, and the step gradient descent would take from the same place */}
      {RUN.mom.points.slice(1, 10).map((p, i) => {
        const k = i + 1
        const [x1, y1] = at(FRAME, v, p.w, p.b)
        const [x2, y2] = at(FRAME, v, p.w - lr * p.gw, p.b - lr * p.gb)
        return <Arrow key={k} x1={x1} y1={y1} x2={x2} y2={y2} color={MUTED} dashed o={stepO(k)} width={0.28} h={1} />
      })}
      <RunLine F={FRAME} v={v} pts={RUN.gd01.points} upto={gdUpto} color={GD_C} dashed o={runsO * enter(t, b.g104 - 1.2, 0.3)} width={0.28} dot={false} />
      <RunLine F={FRAME} v={v} pts={RUN.mom.points} upto={momUpto} color={MOM_C} o={runsO} width={0.4} />
      <StartA v={v} o={runsO} t={t} />
      <T x={RX} y={22} size={2.4} anchor="start" color={MUTED} o={during(t, b.flip - 0.3, b.mom4)}>
        这一次：学习率 <span className="tabular">{fLr(lr)}</span>，动量系数 <span className="tabular">{FILM_SETTINGS.mom.beta}</span>
      </T>
      <Swatch x={RX} y={27} color={MUTED} dashed o={during(t, b.flip, b.mom4)} />
      <T x={RX + 4.4} y={27} size={2.6} anchor="start" o={during(t, b.flip, b.mom4)}>
        只按这一步的梯度，会走的一步
      </T>
      <Swatch x={RX} y={31.5} color={MOM_C} o={during(t, b.flip + 0.6, b.mom4)} />
      <T x={RX + 4.4} y={31.5} size={2.6} anchor="start" o={during(t, b.flip + 0.6, b.mom4)}>
        动量实际走的一步
      </T>
      <T x={RX} y={38} size={2.8} anchor="start" color={ACROSS_C} o={during(t, b.cancel - 0.1, b.mom4)}>
        横着：时正时负，会抵消一部分
      </T>
      <T x={RX} y={43} size={2.8} anchor="start" color={ALONG_C} o={during(t, b.same - 0.1, b.mom4)}>
        顺着：方向不变，叠加起来
      </T>
      {/* the two whole runs, and their curves */}
      <ChartAxes c={C2} o={chartO} title={<>学习率 <span className="tabular">{fLr(lr)}</span>：损失离最低值还差多少</>} />
      <ChartLine c={C2} pts={RUN.gd01.points} upto={gdUpto} color={GD_C} dashed o={chartO} />
      <ChartLine c={C2} pts={RUN.mom.points} upto={momChart} color={MOM_C} o={chartO * enter(t, b.m06 - 0.2, 0.3)} />
      <T x={Math.min(gx104, 86)} y={gy104 + 4.2} size={2.8} color={GD_C} o={chartO * enter(t, b.g104, 0.3)}>
        梯度下降 <span className="tabular">{steps(RUN.gd01)}</span> 步
      </T>
      <T x={mx35 - 1.5} y={my35 + 4.2} size={4} anchor="middle" weight={600} color={MOM_C} o={chartO * enter(t, b.s35, 0.3)} scale={0.8 + 0.2 * spring(t, b.s35)}>
        <span className="tabular">{steps(RUN.mom)}</span> 步
      </T>
      <T x={C2.x0 + 1} y={my35 + 9.1} size={2.4} anchor="start" color={MOM_C} o={chartO * enter(t, b.s35, 0.3)}>
        加上 <span className="tabular">{FILM_SETTINGS.mom.beta}</span> 的动量
      </T>
      {/* too much: a run that overshoots and circles */}
      <RunLine F={FRAME} v={v} pts={RUN.wobble.points} upto={wob} color={MOM_C} o={wobO} width={0.32} />
      <StartA v={v} o={wobO} t={t} />
      <T x={RX} y={16} size={3.2} anchor="start" weight={600} o={wobbleNote(b.extra - 0.1)}>
        代价：多一个要选的数
      </T>
      <T x={RX} y={24} size={2.8} anchor="start" color={MOM_C} o={wobbleNote(b.tooBig - 0.2)}>
        动量系数 <span className="tabular">{FILM_SETTINGS.wobble.beta}</span>
        <span style={{ color: MUTED }}>
          （学习率 <span className="tabular">{fLr(FILM_SETTINGS.wobble.lr)}</span>）
        </span>
      </T>
      <T x={RX} y={29} size={2.8} anchor="start" o={wobbleNote(b.overshoot)}>
        这一组：冲过谷底，来回晃
      </T>
      <T x={RX} y={34} size={2.6} anchor="start" color={MUTED} o={wobbleNote(b.settle)}>
        第 <span className="tabular">{steps(RUN.wobble)}</span> 步起才稳定在线下
      </T>
    </>
  )
}

// ── 3 Adam：每个参数一个步长 ──────────────────────────────────────────────────
function ChapterThree({ t, b, v }: SceneProps) {
  if (t < b.adamWord - 0.5 || t > b.wd1 + 0.5) return null
  const out = (z: number) => (beat: number) => during(t, beat, z)
  const rule = out(b.exact)
  const termO = during(t, b.adamWord, b.exact)
  // the first step from A, close up
  const firstO = during(t, b.lr01 - 0.3, b.adam6 + 0.2)
  const lrLabelO = during(t, b.lr01 - 0.1, b.adam6)
  const [ax0, ay0] = at(FRAME, v, A.w, A.b)
  const gdEnd = at(FRAME, v, RUN.gd01.points[1].w, RUN.gd01.points[1].b)
  const adEnd = at(FRAME, v, RUN.adam01.points[1].w, RUN.adam01.points[1].b)
  const gdGrow = spring(t, b.lr01 + 0.2)
  const adGrow = spring(t, b.adamBoth)
  const barsO = during(t, b.gdW - 0.3, b.adam6)
  const BAR_X = 66
  const BAR_K = 38 // stage units per unit of step
  const bar = (y: number, len: number, color: string, o: number, grow: number, label: string) => (
    <>
      <Svg>
        <rect x={BAR_X} y={y - 0.8} width={Math.max(0.01, len * BAR_K * clamp01(grow))} height={1.6} fill={color} opacity={o} />
      </Svg>
      <T x={BAR_X + len * BAR_K * clamp01(grow) + 0.8} y={y} size={2.6} anchor="start" color={color} o={o * clamp01(grow)} className="tabular">
        {label}
      </T>
    </>
  )
  // Adam walking at 0.1, and how long each of its steps is against the learning rate
  const adamUpto = walk(t, b.adam6 + 0.4, b.serve + 1.2, steps(RUN.adam01))
  const adamO = enter(t, b.adam6 + 0.3, 0.4) * (1 - enter(t, b.adam7, 0.5))
  const stripO = during(t, b.bound - 0.2, b.adam7)
  const STRIP = { x0: 56, x1: 95, y0: 35, y1: 46, n: 30 }
  const lr = RUN.adam01.settings.lr
  const shownSteps = Math.min(STRIP.n, Math.floor(adamUpto))
  // the fastest Adam with the paper's coefficients, against the fastest gradient descent
  const C3: typeof CHART = { ...CHART, n: 100 }
  const c3O = during(t, b.adam7 + 0.2, b.wd1 - 0.9)
  const fastUpto = walk(t, b.defaults, b.s67, steps(RUN.adamFast))
  const gdUpto = walk(t, b.notAlways + 0.2, b.defaults, steps(RUN.best))
  const k67 = steps(RUN.adamFast)
  const ax67 = cx(C3, k67)
  const ay67 = cy(C3, gapOf(RUN.adamFast.points[k67]))
  const label67O = c3O * enter(t, b.s67, 0.3)
  const [ax42, ay42] = crossAt(C3, steps(RUN.best))
  const mapRunsO = enter(t, b.adam7 + 0.2, 0.4) * (1 - enter(t, b.wd1 - 0.9, 0.4))
  return (
    <>
      <Term x={76} y={15.5} word="Adam" gloss="按参数调步子：每个参数单独定" color={ADAM_C} o={termO} scale={0.85 + 0.15 * spring(t, b.adamWord)} />
      <T x={RX} y={22.8} size={2.2} anchor="start" color={MUTED} o={rule(b.mAvg - 0.1)}>
        两个平均，都是修正后的
      </T>
      <T x={RX} y={26} size={2.8} anchor="start" o={rule(b.mAvg - 0.1)}>
        ① 梯度的平均<span style={{ color: MUTED, opacity: enter(t, b.likeMom - 0.1, 0.4) }}>，相当于动量</span>
      </T>
      <T x={RX} y={31} size={2.8} anchor="start" o={rule(b.vAvg - 0.1)}>
        ② 梯度平方的平均，开根号
      </T>
      <T x={RX} y={35.2} size={2.6} anchor="start" color={MUTED} o={rule(b.rms - 0.1)}>
        ≈ 这个参数近来的梯度通常有多大
      </T>
      <T x={RX} y={41.5} size={2.6} anchor="start" weight={600} o={rule(b.divide - 0.1)}>
        参数 ← 参数 − <span style={{ color: ADAM_C, opacity: 0.55 + 0.45 * (1 - pulse(t, b.timesLr, 0.9)) }}>学习率</span> × ① ÷ (② ＋ ε)
      </T>
      <T x={RX} y={47} size={2.6} anchor="start" color={MUTED} o={rule(b.bigDiv - 0.1)}>
        近来梯度大，被除得多<span style={{ opacity: enter(t, b.smallDiv - 0.1, 0.4) }}>；小，被除得少</span>
      </T>
      {/* the first step from A */}
      <T x={76} y={13.5} size={3} weight={600} o={during(t, b.exact, b.adam6)}>
        第一步，梯度比 ε 大得多时，
      </T>
      <T x={76} y={17.8} size={3} weight={600} o={during(t, b.exact + 0.4, b.adam6)}>
        每个参数约挪一个<span style={{ color: ADAM_C }}>学习率</span>
      </T>
      <StartA v={v} o={during(t, b.exact, b.adam6 + 0.2)} t={t} />
      <Arrow x1={ax0} y1={ay0} x2={lerp(ax0, gdEnd[0], gdGrow)} y2={lerp(ay0, gdEnd[1], gdGrow)} color={GD_C} o={firstO} width={0.4} />
      <Arrow x1={ax0} y1={ay0} x2={lerp(ax0, adEnd[0], adGrow)} y2={lerp(ay0, adEnd[1], adGrow)} color={ADAM_C} o={firstO * enter(t, b.adamBoth - 0.1, 0.2)} width={0.45} h={1} />
      <T x={RX} y={24} size={2.6} anchor="start" color={MUTED} o={lrLabelO}>
        学习率 <span className="tabular">{fLr(lr)}</span>，第一步挪了多远
      </T>
      <T x={RX} y={30.6} size={2.6} anchor="start" o={barsO}>
        斜率 <span style={{ fontStyle: "italic" }}>w</span>
      </T>
      <T x={RX} y={38} size={2.6} anchor="start" o={barsO}>
        截距 <span style={{ fontStyle: "italic" }}>b</span>
      </T>
      {bar(29.4, GD_FIRST.dw, GD_C, barsO, enter(t, b.gdW - 0.1, 0.6), f3(GD_FIRST.dw))}
      {bar(36.8, GD_FIRST.db, GD_C, barsO, enter(t, b.gdB - 0.1, 0.6), f3(GD_FIRST.db))}
      {bar(31.8, ADAM_FIRST.dw, ADAM_C, barsO, enter(t, b.adamBoth - 0.1, 0.6), f3(ADAM_FIRST.dw))}
      {bar(39.2, ADAM_FIRST.db, ADAM_C, barsO, enter(t, b.adamBoth - 0.1, 0.6), f3(ADAM_FIRST.db))}
      <Swatch x={RX} y={44} color={GD_C} o={barsO} />
      <T x={RX + 4.4} y={44} size={2.6} anchor="start" o={barsO}>
        梯度下降
      </T>
      <Swatch x={RX + 18} y={44} color={ADAM_C} o={barsO * enter(t, b.adamBoth - 0.1, 0.4)} />
      <T x={RX + 22.4} y={44} size={2.6} anchor="start" o={barsO * enter(t, b.adamBoth - 0.1, 0.4)}>
        Adam
      </T>
      <T x={RX} y={48.5} size={2.4} anchor="start" color={MUTED} o={barsO}>
        这里的梯度：<span className="tabular">{f3(RUN.gd01.points[0].gw)}</span> 和 <span className="tabular">{f3(RUN.gd01.points[0].gb)}</span>
      </T>
      {/* afterwards */}
      <RunLine F={FRAME} v={v} pts={RUN.adam01.points} upto={adamUpto} color={ADAM_C} o={adamO} width={0.36} />
      <StartA v={v} o={adamO} t={t} />
      <T x={RX} y={18} size={2.6} anchor="start" o={during(t, b.bound - 0.2, b.adam7)}>
        这次从 A 出发，前 30 步
      </T>
      <T x={RX} y={24} size={2.8} anchor="start" weight={600} o={during(t, b.serve - 0.1, b.adam7)}>
        梯度大小差得很远的参数，
      </T>
      <T x={RX} y={28.2} size={2.8} anchor="start" weight={600} o={during(t, b.serve + 0.2, b.adam7)}>
        可以共用一个学习率
      </T>
      <Svg>
        <g opacity={stripO}>
          <path d={`M${STRIP.x0} ${STRIP.y0}H${STRIP.x1}`} stroke={FG} strokeWidth={0.18} strokeDasharray="0.8 0.6" opacity={0.6} />
          <path d={`M${STRIP.x0} ${STRIP.y1}H${STRIP.x1}`} stroke="var(--border)" strokeWidth={0.18} />
          {RUN.adam01.points.slice(1, shownSteps + 1).map((p, i) => {
            const q = RUN.adam01.points[i]
            const w0 = (STRIP.x1 - STRIP.x0) / STRIP.n
            const hW = (Math.abs(p.w - q.w) / lr) * (STRIP.y1 - STRIP.y0)
            const hB = (Math.abs(p.b - q.b) / lr) * (STRIP.y1 - STRIP.y0)
            const x = STRIP.x0 + i * w0
            return (
              <g key={i}>
                <rect x={x + w0 * 0.12} y={STRIP.y1 - hW} width={w0 * 0.36} height={hW} fill={ADAM_C} />
                <rect x={x + w0 * 0.52} y={STRIP.y1 - hB} width={w0 * 0.36} height={hB} fill={ADAM_C} opacity={0.45} />
              </g>
            )
          })}
        </g>
      </Svg>
      <T x={STRIP.x1} y={STRIP.y0 - 1.6} size={2.4} anchor="end" color={MUTED} o={stripO}>
        学习率
      </T>
      <T x={STRIP.x0} y={STRIP.y1 + 2.4} size={2.4} anchor="start" color={MUTED} o={stripO}>
        前 <span className="tabular">{STRIP.n}</span> 步：浓色斜率 w、淡色截距 b
      </T>
      {/* not faster everywhere */}
      <RunLine F={FRAME} v={v} pts={RUN.best.points} upto={gdUpto} color={GD_C} dashed o={mapRunsO} width={0.28} dot={false} />
      <RunLine F={FRAME} v={v} pts={RUN.adamFast.points} upto={fastUpto} color={ADAM_C} o={mapRunsO} width={0.36} />
      <StartA v={v} o={mapRunsO} t={t} />
      <T x={RX} y={9.5} size={2.8} anchor="start" weight={600} o={c3O}>
        不是哪里都更快
      </T>
      <ChartAxes c={C3} o={c3O} title="" />
      <T x={C3.x0 + 3} y={C3.y1 + 2.4} size={2.4} anchor="start" color={MUTED} o={c3O}>
        损失比最低值高多少
      </T>
      <ChartLine c={C3} pts={RUN.best.points} upto={gdUpto} color={GD_C} dashed o={c3O} />
      <ChartLine c={C3} pts={RUN.adamFast.points} upto={fastUpto} color={ADAM_C} o={c3O * enter(t, b.defaults - 0.2, 0.3)} />
      <T x={ax42} y={ay42 + 4.2} size={2.6} color={GD_C} o={c3O * enter(t, b.defaults - 0.3, 0.4)}>
        梯度下降最快 <span className="tabular">{steps(RUN.best)}</span> 步
      </T>
      {label67O > 0.002 && (
        <Svg>
          <path d={`M${fx(ax67)} ${fx(ay67)}l1.4 -2.3h1.2`} fill="none" stroke={ADAM_C} strokeWidth={0.22} opacity={label67O} />
        </Svg>
      )}
      <T x={ax67 + 3.2} y={ay67 - 2.3} size={4} anchor="start" weight={600} color={ADAM_C} o={label67O} scale={0.8 + 0.2 * spring(t, b.s67)}>
        <span className="tabular">{k67}</span> 步
      </T>
      <T x={RX} y={46.6} size={2.4} anchor="start" color={ADAM_C} o={c3O * enter(t, b.defaults, 0.4)}>
        论文推荐的两个系数：β1 0.9、β2 0.999
      </T>
      <T x={RX} y={50.2} size={2.4} anchor="start" color={ADAM_C} o={c3O * enter(t, b.defaults + 0.3, 0.4)}>
        本实验的学习率示例：<span className="tabular">{FILM_NUMBERS.adamFast.lr}</span>
      </T>
    </>
  )
}

// ── 4 AdamW：衰减单独做 ───────────────────────────────────────────────────────
const DC = { x0: 9, x1: 40, y0: 12, y1: 46, n: DECAY.steps }
const dx = (k: number) => DC.x0 + (k / DC.n) * (DC.x1 - DC.x0)
const dy = (w: number) => DC.y1 - (w / 1.05) * (DC.y1 - DC.y0)

function DecayLine({ ws, upto, color, o }: { ws: number[]; upto: number; color: string; o: number }) {
  if (o <= 0.002 || upto <= 0) return null
  const n = Math.min(ws.length - 1, Math.floor(upto))
  const pts: string[] = []
  for (let k = 0; k <= n; k += 10) pts.push(`${fx(dx(k))} ${fx(dy(ws[k]))}`)
  pts.push(`${fx(dx(n))} ${fx(dy(ws[n]))}`)
  return (
    <Svg>
      <g opacity={o}>
        <path d={`M${pts.join("L")}`} fill="none" stroke={color} strokeWidth={0.4} strokeLinejoin="round" />
        <circle cx={dx(n)} cy={dy(ws[n])} r={0.7} fill={color} />
      </g>
    </Svg>
  )
}

function ChapterFour({ t, b }: StageProps) {
  if (t < b.wd1 - 1 || t > b.todo1 + 1) return null
  const all = enter(t, b.wd1 - 0.6, 0.6) * (1 - enter(t, b.todo1 - 0.3, 0.5))
  const pull = during(t, b.pull - 0.1, b.weaker)
  // the curves draw while the numbers are said: the L2 one up to 「零点八」, then AdamW's up to 「零点一三」
  const l2Upto = walk(t, b.ten + 0.3, b.l2End - 0.2, DECAY.steps)
  const wUpto = walk(t, b.l2End + 0.3, b.wEnd - 0.2, DECAY.steps)
  const one = (beat: number, z: number) => during(t, beat, z) * all
  const endL2 = DECAY_L2[DECAY.steps]
  const endW = DECAY_W[DECAY.steps]
  return (
    <>
      <Svg>
        <g opacity={all}>
          <path d={`M${DC.x0} ${DC.y0}V${DC.y1}H${DC.x1}`} fill="none" stroke="var(--border)" strokeWidth={0.18} />
          <path d={`M${DC.x0} ${fx(dy(1))}H${DC.x1}`} stroke="var(--border)" strokeWidth={0.12} strokeDasharray="0.6 0.6" />
        </g>
      </Svg>
      {[0, 0.5, 1].map((w) => (
        <T key={w} x={DC.x0 - 0.8} y={dy(w)} size={2.4} anchor="end" color={FAINT} o={all} className="tabular">
          {w}
        </T>
      ))}
      <T x={DC.x0} y={DC.y0 - 3} size={2.4} anchor="start" color={MUTED} o={all}>
        权重 <span style={{ fontStyle: "italic" }}>w</span>
        <span style={{ opacity: enter(t, b.exp - 0.1, 0.4) }}>
          ：构造的梯度，一正一负、大小 <span className="tabular">{DECAY.sigma.initial}</span>，从 <span className="tabular">{DECAY.w0}</span> 出发；学习率 <span className="tabular">{DECAY.lr}</span>，衰减系数 <span className="tabular">{DECAY.wd}</span>
        </span>
      </T>
      <T x={DC.x0} y={DC.y1 + 2.4} size={2.4} anchor="start" color={FAINT} o={all} className="tabular">
        0
      </T>
      <T x={DC.x1} y={DC.y1 + 2.4} size={2.4} anchor="end" color={MUTED} o={all}>
        <span className="tabular">{DECAY.steps}</span> 步
      </T>
      <Dot x={dx(0)} y={dy(1)} r={0.9} color={FG} o={all * (1 - enter(t, b.weaker, 0.4))} />
      <Arrow x1={dx(0) + 2.5} y1={dy(1) + 1} x2={dx(0) + 2.5} y2={dy(1) + 1 + 6 * spring(t, b.pull)} color={FG} o={pull * all} width={0.4} />
      <T x={dx(0) + 4.5} y={dy(1) + 5} size={2.6} anchor="start" o={pull * all}>
        往零拉一点
      </T>
      <Term x={76} y={15.5} word="权重衰减" gloss="每一步把权重按比例缩小" o={all * enter(t, b.wdWord, 0.5)} />
      {/* 做法一 */}
      <T x={RX} y={25.5} size={2.8} anchor="start" weight={600} color={L2_C} o={one(b.into - 0.2, b.adamw)}>
        L2 正则化：加进梯度里
      </T>
      <T x={RX} y={30} size={2.6} anchor="start" o={one(b.into + 0.3, b.adamw)}>
        梯度 ＋ 衰减系数 × <span style={{ fontStyle: "italic" }}>w</span>
      </T>
      <T x={RX} y={34.5} size={2.6} anchor="start" color={MUTED} o={one(b.oneThing - 0.2, b.wd3)}>
        梯度下降里：和单独缩权重一样
      </T>
      <T x={RX} y={34.5} size={2.6} anchor="start" o={one(b.divided - 0.2, b.adamw)}>
        Adam 里：跟着梯度一起被除
      </T>
      <T x={RX} y={39} size={2.6} anchor="start" color={MUTED} o={one(b.weaker - 0.2, b.adamw)}>
        后面的实验里：梯度大，L2 的拉力弱
      </T>
      <T x={RX} y={43.5} size={2.4} anchor="start" color={MUTED} o={one(b.into + 0.6, b.adamw)}>
        （L2：损失里加一项权重的平方）
      </T>
      {/* 做法二: AdamW */}
      <T x={RX} y={25.5} size={2.8} anchor="start" weight={600} color={W_C} o={one(b.adamwWord - 0.1, b.todo1)}>
        AdamW：单独做权重衰减
      </T>
      <T x={RX} y={30} size={2.6} anchor="start" o={one(b.ratio - 0.2, b.todo1)}>
        <span style={{ fontStyle: "italic" }}>w</span> × (1 − 学习率 × 衰减系数)
      </T>
      <T x={RX} y={34.5} size={2.6} anchor="start" color={MUTED} o={one(b.noMatter - 0.2, b.todo1)}>
        同样设置的参数，缩的比例一样
      </T>
      <DecayLine ws={DECAY_L2} upto={l2Upto} color={L2_C} o={all} />
      <DecayLine ws={DECAY_W} upto={wUpto} color={W_C} o={all} />
      <T x={dx(DECAY.steps) + 1.2} y={dy(endL2) + 3.4} size={2.4} anchor="start" color={L2_C} o={all * enter(t, b.l2End - 0.1, 0.3)}>
        加进梯度
      </T>
      <T x={dx(DECAY.steps) + 1.2} y={dy(endW) + 3.4} size={2.4} anchor="start" color={W_C} o={all * enter(t, b.wEnd - 0.1, 0.3)}>
        AdamW
      </T>
      <T x={dx(DECAY.steps) + 1.2} y={dy(endL2)} size={3.2} anchor="start" weight={600} color={L2_C} o={all * enter(t, b.l2End - 0.1, 0.3)} className="tabular">
        {endL2.toFixed(2)}
      </T>
      <T x={dx(DECAY.steps) + 1.2} y={dy(endW)} size={3.2} anchor="start" weight={600} color={W_C} o={all * enter(t, b.wEnd - 0.1, 0.3)} className="tabular">
        {endW.toFixed(2)}
      </T>
      <T x={RX} y={45} size={2.6} anchor="start" o={all * enter(t, b.gptWord - 0.2, 0.4)}>
        后面训练小 GPT：用的是 <span style={{ color: W_C, fontWeight: 600 }}>AdamW</span>
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterFive({ t, b }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 - 0.2, 0.6)
  const row = (beat: number) => card * enter(t, beat - 0.2, 0.4)
  const lx = 5
  const ix = 8.6
  return (
    <>
      <MapLayer F={FRAME_END} v={FULL} o={card} />
      <RunLine F={FRAME_END} v={FULL} pts={RUN.best.points} upto={RUN.best.points.length} color={GD_C} o={card * 0.8} dashed width={0.25} dot={false} />
      <RunLine F={FRAME_END} v={FULL} pts={RUN.mom.points} upto={RUN.mom.points.length} color={MOM_C} o={card} width={0.3} dot={false} />
      <RunLine F={FRAME_END} v={FULL} pts={RUN.adam01.points} upto={RUN.adam01.points.length} color={ADAM_C} o={card} width={0.3} dot={false} />
      {(() => {
        const [x, y] = at(FRAME_END, FULL, A.w, A.b)
        return (
          <>
            <Dot x={x} y={y} r={0.8} color={FG} hollow o={card} />
            <T x={x - 1.4} y={y - 1.6} size={2.4} anchor="end" color={MUTED} o={card}>
              A
            </T>
          </>
        )
      })()}
      <T x={FRAME_END.x} y={FRAME_END.y + FRAME_END.h + 2.8} size={2.4} anchor="start" color={MUTED} o={card}>
        <span style={{ color: GD_C }}>梯度下降</span> · <span style={{ color: MOM_C }}>动量</span> · <span style={{ color: ADAM_C }}>Adam</span>
      </T>
      <T x={lx} y={11.5} size={2.8} anchor="start" weight={600} o={card}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        同一条山谷，三种走法
      </T>
      <T x={ix} y={16} size={2.4} anchor="start" color={MUTED} o={row(b.switch)}>
        梯度下降、动量、Adam 之间切换，
      </T>
      <T x={ix} y={19.8} size={2.4} anchor="start" color={MUTED} o={row(b.switch + 0.8)}>
        选学习率和动量系数，闯三关：
      </T>
      <T x={ix} y={23.8} size={2.4} anchor="start" o={row(b.goals)}>
        ① 动量：<span className="tabular">{momentumGoal()}</span> 步以内稳定在目标线以下
      </T>
      <T x={ix} y={27.6} size={2.4} anchor="start" o={row(b.goals + 0.4)}>
        ② 同学习率，动量更慢（两边都稳定）
      </T>
      <T x={ix} y={31.4} size={2.4} anchor="start" o={row(b.goals + 0.8)}>
        ③ {HORIZON} 步内梯度下降损失达 {DIVERGED_LOSS}，Adam 稳定
      </T>
      <T x={ix} y={36} size={2.4} anchor="start" weight={600} o={row(b.watchPath)}>
        盯住：路径有没有来回跳，
      </T>
      <T x={ix} y={39.8} size={2.4} anchor="start" weight={600} o={row(b.watchStep)}>
        第一步每个参数各挪了多远
      </T>
      <T x={lx} y={45.5} size={2.8} anchor="start" weight={600} o={card}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        L2 正则化和权重衰减
      </T>
      <T x={ix} y={50} size={2.4} anchor="start" color={MUTED} o={row(b.drag)}>
        拖动梯度大小，看 L2 和 AdamW 各缩了多少
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "优化器",
  audio,
  timing,
  // gradient descent at 0.1 dashed, momentum beside it, and their curves: 104 and 35 steps
  poster: timing.beats.s35 + 1.2,
  Stage,
  chapters: CHAPTERS,
}

export default function OptimizersFilm() {
  return <LessonFilm film={film} />
}
