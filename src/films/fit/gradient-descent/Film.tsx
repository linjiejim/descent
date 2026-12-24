import * as React from "react"
import { rng } from "@/engine"
import { trace } from "@/lab/colors"
import { BEST, DEFAULT_LR, DEMO_LR, GOALS, LANDSCAPE, STARTS, advance, engineStep, gradAt, lossAt, startRun, stepsToReach, type Point } from "@/widgets/fit/descent"
import { f3, fLoss, fLr } from "@/widgets/fit/format"
import { LEVELS, MAP_FRAME, clipSegment } from "@/widgets/fit/plots"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, pulse, spring, type LessonFilmDef, type StageProps, type Vec3, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 梯度下降, 3 min 41 s, six chapters. One landscape carries the whole film: the real loss surface of the lesson's
 * twelve points over (w, b), drawn in 3D (height = a monotone squash of the loss, so the shape reads) and tilted
 * until it is the lesson's contour map (top view: the contours are the true ones, same levels as the experiment).
 *
 * 1 为什么需要梯度下降
 *   the contour map, left, with two knobs right; turning them walks a dot to the bottom (谷底) → the map tilts up
 *   into the 3D valley (air) → the two knobs split into a field of knobs (成千上万), then a finer field → 画不出图:
 *   the surface fades out → 不看全局: the knobs go, the camera swings onto start A, the surface comes back only
 *   round a ball (fog); a downhill arrow at its foot, a step, again, again (the real lr 0.1 run) → 梯度下降 (Term),
 *   then the two questions 往哪边挪 / 挪多大.
 * 2 梯度：往哪边挪            carried by the ball, which rolls back along its own steps to A, and the camera
 *   zoom in on A, fog still on → only w moves: its slice of the surface lights up, a marker nudges along it, the
 *   real partial −5.891 → the same for b, −1.577 → the two numbers slide into one column: 梯度 (Term) → an arrow
 *   up the slope (上升最快), turned round (反着走) → the camera tilts down to the contour map and the fog lifts (air):
 *   the arrow is square to the contour through A, the bottom is somewhere else, a round bowl (示意) where it would
 *   be aimed, the angle it misses by → the run steps round to the bottom.
 * 3 学习率：挪多大            carried by the map and the run, which stay; the right half becomes the rule
 *   the rule assembles word by word (学习率 is a Term) → 你来定的系数 → step length = 学习率 × 梯度的大小 → on the
 *   run, the first step (0.1 × 6.098 = 0.610) and one near the bottom (real numbers) light up.
 * 4 收敛和发散                carried by the map, which stays; the run fades, a loss chart takes the right half
 *   越大学得越快？ → three runs from A: 0.03 crawls, its step count runs to 186 as the loss crosses 0.1 → a larger
 *   rate jumps across the valley and back, closer each time → 收敛 (Term) → a still larger one jumps farther each
 *   time, out of the map; its loss leaves the chart → 发散 (Term) → 不降反升 ≠ a bug.
 * 5 狭长的山谷                carried by the map, which stays; the runs fade, two axes are drawn through the bottom
 *   弯得最急 axis → two cuts through the bottom as parabolas, one sharp, one gentle, 7.60 ÷ 0.374 ≈ 20 → one rate,
 *   one step on each: across the sharp one, an inch along the gentle one → on the map a fixed rate zigzags, a small
 *   one crawls → 长远看 / 上限 → 动量, named only.
 * 6 接下来动手做什么          carried by the camera: the contour map tilts back up into the 3D bowl (air)
 *   one lowest point → a bumpy curve (示意) for a network's landscape, a ball in a dip, a lower dip it cannot see →
 *   the closing card (fade): one step, the three goals (numbers from GOALS), what to watch.
 *
 * Every number on screen comes from @/widgets/fit/descent, the lesson's own data and engine; film.test.ts checks
 * the ones the narration says. Times come only from beats (b.*), so the picture follows the voice if lines move.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the lesson's experiment colours ─────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const PARAM = trace.weights // (w, b), the path walked
const GRAD = trace.fourth // the gradient
const LR = trace.third // the learning rate
const NEXT = trace.good // the new parameters, a step
const LOSS = trace.loss // contours, loss
const SLOW_C = trace.second
const MID_C = trace.weights
const BIG_C = trace.error
const SHARP_C = trace.fourth // the sharply curved direction
const GENTLE_C = trace.data // the gently curved one

// ── the model: everything below is computed, nothing typed in ───────────────
const A = STARTS.A
const LMIN = LANDSCAPE.minLoss
const [W0, W1] = MAP_FRAME.x
const [B0, B1] = MAP_FRAME.y
const TARGET = GOALS.quick.loss

/** The three rates chapter 4 tries from A, and the one chapter 5 zigzags with. */
const SLOW_LR = DEFAULT_LR
/** Past 1/λmax (every step overshoots along the sharp direction), well inside 2/λmax: bounces, converges. */
const MID_LR = 0.24
/** Past 2/λmax by a third: the sharp component grows 1.66× a step, so every jump is longer and the loss climbs. */
const BIG_LR = 0.35
/** Just inside 2/λmax: the sharp direction flips sign every step and shrinks slowly. */
const ZIG_LR = 0.26

const runFromA = (lr: number, n: number) => advance(startRun(A.w, A.b), lr, n).points
const SLOW_STEPS = stepsToReach(A.w, A.b, SLOW_LR, TARGET, 2000)
const DEMO = runFromA(DEMO_LR, 120)
const SLOW = runFromA(SLOW_LR, SLOW_STEPS)
const MID = runFromA(MID_LR, 40)
const BIG = runFromA(BIG_LR, 20)
const ZIG = runFromA(ZIG_LR, 60)
const AT_A = engineStep(A.w, A.b, 0)
const GRAD_LEN = (p: Point) => Math.hypot(p.gw, p.gb)
/** The step near the bottom chapter 3 points at: the first one taken once the loss is under 0.1. */
const NEAR = DEMO.findIndex((p) => p.loss < TARGET)
const stepLen = (pts: Point[], i: number) => Math.hypot(pts[i + 1].w - pts[i].w, pts[i + 1].b - pts[i].b)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  slowLr: SLOW_LR,
  midLr: MID_LR,
  bigLr: BIG_LR,
  zigLr: ZIG_LR,
  slowSteps: SLOW_STEPS,
  ratio: Math.round(LANDSCAPE.ratio),
  gradA: { gw: f3(AT_A.gw), gb: f3(AT_A.gb) },
  bigStep: { lr: fLr(DEMO_LR), grad: f3(GRAD_LEN(DEMO[0])), len: f3(stepLen(DEMO, 0)) },
  smallStep: { lr: fLr(DEMO_LR), grad: f3(GRAD_LEN(DEMO[NEAR])), len: f3(stepLen(DEMO, NEAR)) },
  curvature: { sharp: LANDSCAPE.steep.toFixed(2), gentle: LANDSCAPE.flat.toPrecision(3) },
  runs: { slow: SLOW, mid: MID, big: BIG, zig: ZIG },
}

// ── the landscape in 3D ──────────────────────────────────────────────────────
type P3 = Vec3 | null
/** Height on screen: the loss above its lowest value, squashed (monotone), so the walls don't swamp the floor. */
const lift = (L: number) => 0.85 * Math.log1p((L - LMIN) / 2)
const world = (w: number, b: number, L = lossAt(w, b)): Vec3 => [w - BEST.w, b - BEST.b, lift(L)]
const inFrame = (w: number, b: number) => w >= W0 - 1e-9 && w <= W1 + 1e-9 && b >= B0 - 1e-9 && b <= B1 + 1e-9

/** w lines every 0.5, b lines every 0.5, over the lesson's map. */
const GRID: P3[][] = (() => {
  const lines: P3[][] = []
  const n = 48
  for (let w = W0; w <= W1 + 1e-9; w += 0.5) lines.push(Array.from({ length: n + 1 }, (_, j) => world(w, B0 + ((B1 - B0) * j) / n)))
  for (let b = B0; b <= B1 + 1e-9; b += 0.5) lines.push(Array.from({ length: n + 1 }, (_, i) => world(W0 + ((W1 - W0) * i) / n, b)))
  return lines
})()

/** The contour `gap` above the lowest loss (an ellipse round the bottom, as in the lesson's map), at its height. */
function ring(gap: number, n = 240): P3[] {
  const rf = Math.sqrt((2 * gap) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * gap) / LANDSCAPE.steep)
  const [fw, fb] = LANDSCAPE.flatDir
  const [tw, tb] = LANDSCAPE.steepDir
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI
    const u = rf * Math.cos(a)
    const v = rs * Math.sin(a)
    const w = BEST.w + u * fw + v * tw
    const b = BEST.b + u * fb + v * tb
    return inFrame(w, b) ? world(w, b, LMIN + gap) : null
  })
}
const RINGS = LEVELS.map((g) => ring(g))
const RING_A = [ring(lossAt(A.w, A.b) - LMIN)]

// views: the top view is the lesson's map (5 stage units per unit of w or b, the frame at x 9…44, y 8.5…48.5)
const S = 5
const MAP_BOX = { left: 9, top: 8.5 }
const MAP: View3 = { yaw: 0, pitch: Math.PI / 2, scale: S, cx: MAP_BOX.left + (BEST.w - W0) * S, cy: MAP_BOX.top + (B1 - BEST.b) * S }
const TILT: Omit<View3, "cx" | "cy" | "scale"> = { yaw: -0.5, pitch: 0.62 }
/** A view moved so world point `p` lands on stage point (x, y). */
function aim(v: Omit<View3, "cx" | "cy">, p: Vec3, x: number, y: number): View3 {
  const [sx, sy] = project({ ...v, cx: 0, cy: 0 }, p)
  return { ...v, cx: x - sx, cy: y - sy }
}
const V3_LEFT = aim({ ...TILT, scale: 4.6 }, [0, 0, 0], 27, 37)
const V3_BALL = aim({ ...TILT, scale: 13 }, world(A.w + 0.35, A.b - 0.1), 50, 32)
/** The closing card's map: the lesson's contour map again, on the right half. */
const MAP_END: View3 = { ...MAP, cx: MAP.cx + 53 }
const V3_NEAR = aim({ ...TILT, scale: 9 }, world(A.w, A.b), 27, 30)

const smooth = (x: number) => {
  const p = clamp01(x)
  return p * p * (3 - 2 * p)
}

interface Fog {
  /** world x, y of the clear spot */
  x: number
  y: number
  r: number
  /** 0 clear everywhere, 1 only the spot is clear */
  amount: number
}
const FOG_FLOOR = 0.07

function fogged(fog: Fog | undefined, x: number, y: number) {
  if (!fog || fog.amount <= 0) return 1
  const k = smooth((Math.hypot(x - fog.x, y - fog.y) - fog.r * 0.45) / (fog.r * 0.55))
  return 1 - fog.amount * k * (1 - FOG_FLOOR)
}

/**
 * Polylines in the world, faded with depth and by the fog, drawn as a handful of paths (one per opacity step) so
 * a full surface costs a few SVG elements, not a thousand.
 */
function Mesh({ view, lines, o = 1, color, width = 0.14, fade = 0.5, fog }: { view: View3; lines: P3[][]; o?: number; color: string; width?: number; fade?: number; fog?: Fog }) {
  if (o <= 0.002) return null
  const proj = lines.map((l) => l.map((p) => (p ? project(view, p) : null)))
  let near = Infinity
  let far = -Infinity
  for (const l of proj)
    for (const p of l)
      if (p) {
        near = Math.min(near, p[2])
        far = Math.max(far, p[2])
      }
  const N = 10
  const ds: string[] = new Array(N + 1).fill("")
  const ends: string[] = new Array(N + 1).fill("")
  lines.forEach((l, i) => {
    for (let j = 1; j < l.length; j++) {
      const a = proj[i][j - 1]
      const c = proj[i][j]
      const wa = l[j - 1]
      const wc = l[j]
      if (!a || !c || !wa || !wc) continue
      const depth = far > near ? ((a[2] + c[2]) / 2 - near) / (far - near) : 0
      const op = (1 - fade * depth) * fogged(fog, (wa[0] + wc[0]) / 2, (wa[1] + wc[1]) / 2)
      const bin = Math.round(op * N)
      if (bin <= 0) continue
      const s = `${a[0].toFixed(2)} ${a[1].toFixed(2)}`
      const e = `${c[0].toFixed(2)} ${c[1].toFixed(2)}`
      if (ends[bin] !== s) ds[bin] += `M${s}`
      ds[bin] += `L${e}`
      ends[bin] = e
    }
  })
  return (
    <g opacity={o} stroke={color} strokeWidth={width} fill="none">
      {ds.map((d, k) => (d ? <path key={k} d={d} opacity={k / N} /> : null))}
    </g>
  )
}

const xy = (v: View3, p: Vec3) => {
  const [x, y] = project(v, p)
  return [x, y] as const
}
const fx = (v: number) => v.toFixed(2)

/** An arrowhead at (x2, y2) pointing away from (x1, y1). */
function head(x1: number, y1: number, x2: number, y2: number, h = 1.5) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

function Arrow2({ x1, y1, x2, y2, color, o = 1, width = 0.4, h = 1.5, dashed }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number; dashed?: boolean }) {
  if (o <= 0.002 || Math.hypot(x2 - x1, y2 - y1) < 0.3) return null
  const len = Math.hypot(x2 - x1, y2 - y1)
  const k = Math.max(0, (len - h * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (x2 - x1) * k)} ${fx(y1 + (y2 - y1) * k)}`} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "0.8 0.7" : undefined} />
      <path d={head(x1, y1, x2, y2, h)} fill={color} stroke={color} strokeWidth={0.15} />
    </g>
  )
}

/** An arrow lying on the surface from (w, b), `len` units of (w, b) along `dir`. */
function SurfaceArrow({ view, w, b, dir, len, color, o = 1, width = 0.5 }: { view: View3; w: number; b: number; dir: [number, number]; len: number; color: string; o?: number; width?: number }) {
  if (o <= 0.002) return null
  const pts = Array.from({ length: 9 }, (_, i) => {
    const s = (i / 8) * len
    const [x, y, z] = world(w + dir[0] * s, b + dir[1] * s)
    return xy(view, [x, y, z + 0.04])
  })
  const [px, py] = pts[7]
  const [ex, ey] = pts[8]
  const shaft = pts
    .slice(0, 8)
    .map(([x, y], i) => `${i ? "L" : "M"}${fx(x)} ${fx(y)}`)
    .join("")
  return (
    <g opacity={o}>
      <path d={shaft} stroke={color} strokeWidth={width} />
      <path d={head(px, py, ex, ey, 1.6 * (width / 0.5))} fill={color} stroke={color} strokeWidth={0.15} />
    </g>
  )
}

/** A run's path from its start to (fractional) step `upto`, cut to the map's frame, in the view. */
function runPath(view: View3, pts: Point[], upto: number): string {
  const n = Math.min(pts.length - 1, upto)
  if (n <= 0) return ""
  let d = ""
  let pen = ""
  const last = Math.floor(n)
  for (let i = 1; i <= Math.ceil(n); i++) {
    const a = pts[i - 1]
    const full = pts[i]
    const f = i <= last ? 1 : n - last
    const bw = a.w + (full.w - a.w) * f
    const bb = a.b + (full.b - a.b) * f
    const c = clipSegment(a.w, a.b, bw, bb, { left: W0, right: W1, top: B0, bottom: B1 })
    if (!c) {
      pen = ""
      continue
    }
    const [x1, y1] = xy(view, world(c[0], c[1]))
    const [x2, y2] = xy(view, world(c[2], c[3]))
    const s = `${fx(x1)} ${fx(y1)}`
    if (pen !== s) d += `M${s}`
    pen = `${fx(x2)} ${fx(y2)}`
    d += `L${pen}`
  }
  return d
}

/** Where a run is at fractional step `at`. */
function runAt(pts: Point[], at: number) {
  const n = clamp01(at / (pts.length - 1)) * (pts.length - 1)
  const i = Math.min(pts.length - 2, Math.floor(n))
  const f = n - i
  return { w: lerp(pts[i].w, pts[i + 1].w, f), b: lerp(pts[i].b, pts[i + 1].b, f) }
}

/** Steps as a function of time: through the keys (t, step), linearly between them. */
function stepsAt(t: number, keys: [number, number][]): number {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, s1] = keys[i]
    const [t0, s0] = keys[i - 1]
    if (t <= t1) return s0 + (s1 - s0) * easeInOut((t - t0) / (t1 - t0))
  }
  return keys[keys.length - 1][1]
}

function Dot({ x, y, r = 0.9, color, o = 1, hollow }: { x: number; y: number; r?: number; color: string; o?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.35 : 0.2} opacity={o} />
}

function Cross({ x, y, s = 1, o = 1, width = 0.4 }: { x: number; y: number; s?: number; o?: number; width?: number }) {
  if (o <= 0.002) return null
  return <path d={`M${x - s} ${y - s}L${x + s} ${y + s}M${x - s} ${y + s}L${x + s} ${y - s}`} stroke={FG} strokeWidth={width} opacity={o} />
}

/** The map's frame and its ticks: the floor in 3D, the lesson's axes in the top view. */
function Frame({ view, o, ticks }: { view: View3; o: number; ticks: number }) {
  if (o <= 0.002) return null
  const c = [world(W0, B0, LMIN), world(W1, B0, LMIN), world(W1, B1, LMIN), world(W0, B1, LMIN)].map((p) => xy(view, [p[0], p[1], 0]))
  const at = (w: number, b: number) => xy(view, [w - BEST.w, b - BEST.b, 0])
  const named = Math.min(1, Math.max(0, (ticks - 0.75) / 0.25))
  return (
    <>
      <Svg>
        <path d={`M${c.map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L")}Z`} stroke="var(--border)" strokeWidth={0.2} opacity={o} />
      </Svg>
      {[-2, 0, 2, 4].map((w) => {
        const [x, y] = at(w, B0)
        return (
          <T key={`w${w}`} x={x} y={y + 2.2} size={2.4} color={FAINT} o={o * ticks} className="tabular">
            {String(w).replace("-", "−")}
          </T>
        )
      })}
      {[-2, 0, 2, 4].map((b) => {
        const [x, y] = at(W0, b)
        return (
          <T key={`b${b}`} x={x - 1.2} y={y} size={2.4} anchor="end" color={FAINT} o={o * ticks} className="tabular">
            {String(b).replace("-", "−")}
          </T>
        )
      })}
      {/* the axes' names come last, once the view has all but landed: mid-swing they drift off the stage and under "A" */}
      <T x={at(W1 - 0.35, B0 + 0.45)[0]} y={at(W1 - 0.35, B0 + 0.45)[1]} size={2.6} font="var" color={MUTED} o={o * named}>
        w
      </T>
      <T x={at(W0 + 0.35, B1 - 0.45)[0]} y={at(W0 + 0.35, B1 - 0.45)[1]} size={2.6} font="var" color={MUTED} o={o * named}>
        b
      </T>
    </>
  )
}

/** A knob: a dial with a pointer, `a` radians clockwise from straight up. */
function Knob({ x, y, r, a, o = 1, color = PARAM }: { x: number; y: number; r: number; a: number; o?: number; color?: string }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={FG} strokeWidth={Math.max(0.12, r * 0.05)} />
      <path d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * r * 0.78)} ${fx(y - Math.cos(a) * r * 0.78)}`} stroke={color} strokeWidth={Math.max(0.15, r * 0.12)} />
    </g>
  )
}
const knobAngle = (v: number, lo: number, hi: number) => -2.36 + ((v - lo) / (hi - lo)) * 4.72

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

// ── the camera on the landscape, the ball, the fog ───────────────────────────
function landscape(t: number, b: Beats, still: boolean) {
  // view
  let view = MAP
  const toTilt = move(t, b.many + 0.2, 1.8, still)
  if (toTilt > 0) view = lerpView(MAP, V3_LEFT, toTilt)
  const toBall = move(t, b.blind + 0.2, 1.6, still)
  if (toBall > 0) view = lerpView(view, V3_BALL, toBall)
  const toNear = move(t, b.ask + 0.1, 1.4, still)
  if (toNear > 0) view = lerpView(view, V3_NEAR, toNear)
  const toMap = move(t, b.local + 0.3, 1.9, still)
  if (toMap > 0) view = lerpView(view, MAP, toMap)
  const toBowl = move(t, b.bowl + 0.3, 2, still)
  if (toBowl > 0) view = lerpView(MAP, V3_LEFT, toBowl)
  const toEnd = move(t, b.todo1 + 0.1, 1.8, still)
  if (toEnd > 0) view = lerpView(view, MAP_END, toEnd)
  const top = clamp01((view.pitch - 1.25) / (Math.PI / 2 - 1.25))

  // the ball walks the lr 0.1 run in chapter 1, rolls back to A, and walks it again round to the bottom
  const walks = [b.step1, b.again2, b.gd + 0.9, b.gd + 2, b.gd + 3.1, b.whichWay + 0.4, b.howFar + 0.4]
  let at = 0
  walks.forEach((w, i) => {
    if (t >= w) at = i + move(t, w, 0.5, still)
  })
  const back = move(t, b.ask + 0.1, 1.2, still)
  at = at * (1 - back)
  const around = move(t, b.around, 2.4, still)
  at += around * (DEMO.length - 1)
  const ball = runAt(DEMO, at)

  const fogOn = enter(t, b.blind + 0.2, 1.2) * (1 - move(t, b.local + 0.3, 1.6, still))
  const fogR = lerp(2.1, 2.4, move(t, b.ask + 0.2, 1.2, still))
  const fog: Fog = { x: ball.w - BEST.w, y: ball.b - BEST.b, r: fogR, amount: fogOn }
  // the ball is bigger while the camera is close on it (chapter 1's fog)
  const ballR = 1.1 + 0.7 * toBall * (1 - toNear)
  return { view, top, ball, at, fog, toBowl, ballR }
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  const L = landscape(t, b, still)
  return (
    <>
      <Landscape t={t} b={b} L={L} />
      <ChapterOne t={t} b={b} still={still} L={L} />
      <ChapterTwo t={t} b={b} still={still} L={L} />
      <ChapterThree t={t} b={b} still={still} L={L} />
      <ChapterFour t={t} b={b} L={L} />
      <ChapterFive t={t} b={b} still={still} L={L} />
      <ChapterSix t={t} b={b} L={L} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface SceneProps extends StageProps {
  L: ReturnType<typeof landscape>
}

/** The surface, its contours, the frame and the bottom: on from the first frame to the closing card. */
function Landscape({ t, b, L }: Omit<SceneProps, "still">) {
  const { view, top, fog } = L
  const shown = enter(t, 0.2, 0.6)
  // 画不出图: the surface goes; 不看全局: it comes back only round the ball
  const gone = enter(t, b.nomap, 0.7) * (1 - enter(t, b.blind + 0.2, 0.8))
  const surface = shown * (1 - 0.92 * gone)
  const bottom = (1 - fog.amount) * shown * (1 - 0.92 * gone)
  const [bx, by] = xy(view, [0, 0, 0])
  const ballXY = xy(view, world(L.ball.w, L.ball.b))
  return (
    <>
      <Svg>
        <Mesh view={view} lines={GRID} color={MUTED} o={surface * (1 - top) * 0.75} fog={fog} />
        <Mesh view={view} lines={RINGS} color={LOSS} width={0.2} fade={0.3} o={surface * lerp(0.75, 0.6, top)} fog={fog} />
        <Cross x={bx} y={by} o={bottom} />
        <Dot x={ballXY[0]} y={ballXY[1] - 0.5 * (1 - top)} r={L.ballR} color={PARAM} o={enter(t, b.blind + 0.9, 0.5) * (1 - enter(t, b.myth, 0.6))} />
      </Svg>
      <Frame view={view} o={surface * (1 - fog.amount) * lerp(0.5, 1, top)} ticks={top} />
    </>
  )
}

// ── 1 为什么需要梯度下降 ──────────────────────────────────────────────────────
const KNOBS = [
  { x: 64, y: 22, label: "w" },
  { x: 84, y: 22, label: "b" },
]
/** The field of knobs 成千上万 splits into: a grid, two of whose cells the two big knobs become. */
const FIELD = (() => {
  const r = rng(11)
  const out: { x: number; y: number; a: number; d: number }[] = []
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 6; j++) {
      const x = 54 + i * 5
      const y = 10 + j * 5.4
      out.push({ x, y, a: r.uniform(-2.3, 2.3), d: Math.min(Math.hypot(x - 64, y - 20.8), Math.hypot(x - 84, y - 20.8)) })
    }
  return out
})()
const DUST = (() => {
  let d = ""
  for (let i = 0; i < 44; i++) for (let j = 0; j < 16; j++) d += `M${fx(52.5 + i * 1)} ${fx(8.6 + j * 2.1)}h0.01`
  return d
})()

function ChapterOne({ t, b, still, L }: SceneProps) {
  if (t > b.ask + 1.5) return null
  const { view, ball } = L
  // the hand on the knobs: a dot walks from A to the bottom while the knobs turn with it
  const walk = move(t, b.knobs + 0.3, b.bottom - b.knobs - 0.5, still)
  const kw = lerp(A.w, BEST.w, walk)
  const kb = lerp(A.b, BEST.b, walk)
  const [dx, dy] = xy(view, world(kw, kb))
  const split = move(t, b.millions - 0.1, 1.1, still)
  const knobsOut = 1 - enter(t, b.blind, 0.6)
  const big = enter(t, 0.8, 0.6) * knobsOut
  const cells = [FIELD.find((c) => c.x === 64 && c.y === 20.8) ?? FIELD[0], FIELD.find((c) => c.x === 84 && c.y === 20.8) ?? FIELD[1]]
  const angles = [knobAngle(kw, W0, W1), knobAngle(kb, B0, B1)]
  const g = gradAt(ball.w, ball.b)
  const gl = Math.hypot(g.gw, g.gb)
  // the arrow at the ball's foot before each step
  const asks = [b.foot, b.again1, b.gd + 0.4, b.gd + 1.5, b.gd + 2.6, b.whichWay - 0.1, b.howFar - 0.1]
  const steps = [b.step1, b.again2, b.gd + 0.9, b.gd + 2, b.gd + 3.1, b.whichWay + 0.4, b.howFar + 0.4]
  const arrowO = asks.reduce((o, a, i) => Math.max(o, during(t, a, steps[i] + 0.1, 0.3, 0.25)), 0) * (1 - enter(t, b.ask, 0.3))
  const ballO = enter(t, b.blind + 0.9, 0.5)
  return (
    <>
      <Svg>
        {/* the dot the knobs move, on the map */}
        <Dot x={dx} y={dy} r={0.9} color={PARAM} o={enter(t, b.knobs, 0.4) * (1 - enter(t, b.many + 0.2, 0.5))} />
        {/* two knobs, then a field of them */}
        {KNOBS.map((k, i) => (
          <Knob key={k.label} x={lerp(k.x, cells[i].x, split)} y={lerp(k.y, cells[i].y, split)} r={lerp(6, 1.9, split)} a={angles[i]} o={big} />
        ))}
        {FIELD.filter((c) => !cells.includes(c)).map((c, i) => (
          <Knob key={i} x={c.x} y={c.y} r={1.9 * spring(t, b.millions + 0.4 + c.d * 0.03)} a={c.a} o={enter(t, b.millions + 0.4 + c.d * 0.03, 0.3) * knobsOut * (1 - 0.6 * enter(t, b.millions + 2.2, 0.8))} />
        ))}
        <path d={DUST} stroke={PARAM} strokeWidth={0.42} opacity={0.55 * enter(t, b.millions + 2.2, 1) * knobsOut} />
        {/* the ball and the arrow at its foot */}
        <SurfaceArrow view={view} w={ball.w} b={ball.b} dir={[-g.gw / gl, -g.gb / gl]} len={0.62} color={GRAD} o={arrowO * ballO} width={0.8} />
      </Svg>
      {KNOBS.map((k) => (
        <T key={k.label} x={k.x} y={k.y + 9} size={3} font="var" color={MUTED} o={big * (1 - enter(t, b.millions - 0.1, 0.4))}>
          {k.label}
        </T>
      ))}
      <T x={xy(view, [0, 0, 0])[0] + 3.2} y={xy(view, [0, 0, 0])[1] - 2.6} size={2.6} anchor="start" weight={600} o={during(t, b.bottom - 0.1, b.many + 0.2)} className="film-halo">
        谷底
      </T>
      <T x={74} y={43} size={2.6} color={MUTED} o={during(t, b.millions + 0.3, b.blind)}>
        成千上万，甚至更多
      </T>
      <T x={27} y={52} size={2.8} weight={600} o={during(t, b.nomap, b.blind + 0.2)}>
        画不出图
      </T>
      <T x={50} y={9} size={3} weight={600} o={during(t, b.noGlobal - 0.1, b.name)}>
        不看全局，只问脚下
      </T>
      <Term x={50} y={8.5} word="梯度下降" gloss="只问脚下哪边是下坡，一小步一小步挪" o={during(t, b.gd, b.ask)} />
      <T x={33} y={50} size={2.8} weight={600} color={GRAD} o={during(t, b.whichWay, b.ask)}>
        往哪边挪
      </T>
      <T x={67} y={50} size={2.8} weight={600} color={LR} o={during(t, b.howFar, b.ask)}>
        挪多大
      </T>
    </>
  )
}

// ── 2 梯度：往哪边挪 ─────────────────────────────────────────────────────────
const UP_DIR: [number, number] = [AT_A.gw / Math.hypot(AT_A.gw, AT_A.gb), AT_A.gb / Math.hypot(AT_A.gw, AT_A.gb)]
const rot = ([x, y]: [number, number], a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
const ARROW_LEN = 1.4

/** The slice of the surface through A along w (or b): only that knob moves. */
function slice(view: View3, along: "w" | "b", half = 1.1) {
  const pts = Array.from({ length: 23 }, (_, i) => {
    const s = -half + (2 * half * i) / 22
    const [x, y, z] = along === "w" ? world(A.w + s, A.b) : world(A.w, A.b + s)
    return xy(view, [x, y, z + 0.02])
  })
  return pts.map(([x, y], i) => `${i ? "L" : "M"}${fx(x)} ${fx(y)}`).join("")
}

function ChapterTwo({ t, b, still, L }: SceneProps) {
  if (t < b.ask - 0.5 || t > b.rule + 1) return null
  const { view } = L
  const [ax, ay] = xy(view, world(A.w, A.b))
  // the two slices and their nudges
  const wSlice = during(t, b.ask + 2.6, b.together + 0.6)
  const bSlice = during(t, b.several, b.together + 0.6)
  const nudgeW = move(t, b.nudge, 0.9, still)
  const nudgeB = move(t, b.several + 0.4, 0.9, still)
  const [nwx, nwy] = xy(view, world(A.w + 0.45 * nudgeW, A.b))
  const [nbx, nby] = xy(view, world(A.w, A.b + 0.45 * nudgeB))
  // the right half: two partials, then one column
  const col = move(t, b.together, 0.9, still)
  const row1 = { x: lerp(94, 84, col), y: lerp(20, 28.5, col) }
  const row2 = { x: lerp(94, 84, col), y: lerp(28, 34.5, col) }
  const panel2 = 1 - enter(t, b.local + 0.2, 0.5)
  // the arrow: uphill, then turned round
  const flip = move(t, b.flip, 0.9, still)
  const dir = rot(UP_DIR, Math.PI * flip)
  const arrowO = enter(t, b.up - 0.1, 0.4) * (1 - enter(t, b.around + 0.6, 0.6))
  // in the top view: the contour through A, the bottom, the angle
  const topO = enter(t, b.local + 1.6, 0.6)
  const [bx, by] = xy(view, [0, 0, 0])
  const [tx, ty] = xy(view, world(A.w + dir[0] * ARROW_LEN, A.b + dir[1] * ARROW_LEN))
  const toBottom = Math.atan2(-(by - ay), bx - ax)
  const arrowAng = Math.atan2(-(ty - ay), tx - ax)
  const arcR = 4.2
  const arc = (a0: number, a1: number) => {
    const n = 16
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n
      return `${i ? "L" : "M"}${fx(ax + arcR * Math.cos(a))} ${fx(ay - arcR * Math.sin(a))}`
    }).join("")
  }
  // the contour is square to the arrow: a small right-angle mark at A
  const tanA = arrowAng + Math.PI / 2
  const m = 1.3
  const sq = `M${fx(ax + m * Math.cos(tanA))} ${fx(ay - m * Math.sin(tanA))}L${fx(ax + m * Math.cos(tanA) + m * Math.cos(arrowAng))} ${fx(ay - m * Math.sin(tanA) - m * Math.sin(arrowAng))}L${fx(ax + m * Math.cos(arrowAng))} ${fx(ay - m * Math.sin(arrowAng))}`
  const missO = during(t, b.notAimed - 0.1, b.around + 0.6) * topO
  return (
    <>
      <Svg>
        <path d={slice(view, "w")} stroke={PARAM} strokeWidth={0.45} opacity={wSlice * 0.9} />
        <path d={slice(view, "b")} stroke={PARAM} strokeWidth={0.45} opacity={bSlice * 0.9} strokeDasharray="1 0.6" />
        <Dot x={nwx} y={nwy - 0.4} r={0.75} color={PARAM} hollow o={during(t, b.nudge, b.together)} />
        <Dot x={nbx} y={nby - 0.4} r={0.75} color={PARAM} hollow o={during(t, b.several + 0.4, b.together)} />
        <Mesh view={view} lines={RING_A} color={LOSS} width={0.45} fade={0} o={during(t, b.steepest, b.around + 0.6) * topO} />
        <path d={sq} stroke={FG} strokeWidth={0.2} opacity={during(t, b.steepest + 0.3, b.notAimed) * topO} />
        <path d={`M${fx(ax)} ${fx(ay)}L${fx(bx)} ${fx(by)}`} stroke={MUTED} strokeWidth={0.3} strokeDasharray="0.9 0.7" opacity={during(t, b.noBottom + 0.2, b.around + 0.6) * topO} />
        <path d={arc(Math.min(arrowAng, toBottom), Math.max(arrowAng, toBottom))} stroke={FG} strokeWidth={0.3} opacity={missO} />
        <Cross x={bx} y={by} s={1.3} width={0.5} o={pulse(t, b.noBottom, 0.9) * topO} />
        {topO > 0 ? (
          <Arrow2 x1={ax} y1={ay} x2={tx} y2={ty} color={GRAD} o={arrowO} width={0.5} h={1.6} />
        ) : (
          <SurfaceArrow view={view} w={A.w} b={A.b} dir={dir} len={ARROW_LEN} color={GRAD} o={arrowO} />
        )}
        {/* a round bowl (示意): there the arrow does point at the bottom */}
        <RoundBowl t={t} b={b} />
      </Svg>
      <RoundBowlLabel t={t} b={b} />
      <T x={ax - lerp(2.2, -0.6, topO)} y={ay + lerp(-2.4, 3, topO)} size={2.6} anchor="end" weight={600} color={PARAM} o={during(t, b.ask + 1, b.around)}>
        A
      </T>
      {/* 拧大一点点: one partial per knob, then one column */}
      <T x={84} y={12.5} size={2.8} weight={600} o={during(t, b.partialWord, b.together)}>
        偏导
      </T>
      <T x={53} y={20} size={2.6} anchor="start" o={during(t, b.nudge, b.together)}>
        只拧大 <span style={{ color: PARAM, fontStyle: "italic", fontFamily: "KaTeX_Math, serif" }}>w</span>，损失的变化率
      </T>
      <T x={53} y={28} size={2.6} anchor="start" o={during(t, b.several + 0.3, b.together)}>
        只拧大 <span style={{ color: PARAM, fontStyle: "italic", fontFamily: "KaTeX_Math, serif" }}>b</span>，损失的变化率
      </T>
      <T x={row1.x} y={row1.y} size={3.2} anchor="end" weight={600} color={GRAD} o={enter(t, b.howFast, 0.4) * panel2} className="tabular" scale={lerp(1.25, 1, spring(t, b.howFast))}>
        {FILM_NUMBERS.gradA.gw}
      </T>
      <T x={row2.x} y={row2.y} size={3.2} anchor="end" weight={600} color={GRAD} o={enter(t, b.several + 1, 0.4) * panel2} className="tabular" scale={lerp(1.25, 1, spring(t, b.several + 1))}>
        {FILM_NUMBERS.gradA.gb}
      </T>
      <T x={94} y={23.6} size={2.4} anchor="end" color={MUTED} o={during(t, b.howFast + 0.4, b.together)}>
        负的：损失变小
      </T>
      <Svg>
        <path d="M72.5 24.8 h-1 v13.4 h1 M88.5 24.8 h1 v13.4 h-1" stroke={FG} strokeWidth={0.25} opacity={enter(t, b.together + 0.6, 0.4) * panel2} />
      </Svg>
      <T x={70} y={28.5} size={2.4} font="var" anchor="end" color={MUTED} o={enter(t, b.together + 0.6, 0.4) * panel2}>
        w
      </T>
      <T x={70} y={34.5} size={2.4} font="var" anchor="end" color={MUTED} o={enter(t, b.together + 0.6, 0.4) * panel2}>
        b
      </T>
      <Term x={80} y={13} word="梯度" gloss="偏导排在一起" color={GRAD} o={enter(t, b.gradWord, 0.4) * panel2} scale={lerp(1.15, 1, spring(t, b.gradWord))} />
      <T x={84} y={43} size={2.6} color={GRAD} o={during(t, b.up, b.flip + 0.3) * panel2}>
        指向上升最快的方向
      </T>
      <T x={84} y={43} size={2.6} weight={600} color={GRAD} o={enter(t, b.flip + 0.6, 0.4) * panel2}>
        反着走：下坡
      </T>
      {/* the top view: what the gradient does and doesn't tell */}
      <T x={74} y={12} size={2.6} o={during(t, b.steepest, b.rule)}>
        梯度只说明脚下哪边最陡
      </T>
      <T x={74} y={16.5} size={2.6} o={during(t, b.noBottom, b.rule)}>
        里面没有谷底在哪的信息
      </T>
      <T x={bx + 2.4} y={by + 2.6} size={2.6} anchor="start" weight={600} o={during(t, b.noBottom + 0.2, b.around) * topO} className="film-halo">
        谷底
      </T>
      <T x={ax + arcR + 1.2} y={ay + 4.6} size={2.6} anchor="start" weight={600} o={missO} className="film-halo">
        不正对着
      </T>
    </>
  )
}

/** 示意: a round bowl, where every arrow down the slope points at the middle. */
function RoundBowl({ t, b }: { t: number; b: Beats }) {
  const o = during(t, b.notRound - 0.2, b.rule)
  if (o <= 0.002) return null
  const cx = 74
  const cy = 33
  const a = 2.3
  const px = cx + 9 * Math.cos(a)
  const py = cy - 9 * Math.sin(a)
  return (
    <g opacity={o}>
      {[2.5, 5, 7.5, 10].map((r) => (
        <circle key={r} cx={cx} cy={cy} r={r} stroke={LOSS} strokeWidth={0.2} opacity={0.6} />
      ))}
      <Cross x={cx} y={cy} s={0.8} width={0.35} />
      <Arrow2 x1={px} y1={py} x2={cx + 2.2 * Math.cos(a)} y2={cy - 2.2 * Math.sin(a)} color={GRAD} width={0.45} />
      <Dot x={px} y={py} r={0.9} color={PARAM} />
    </g>
  )
}

function RoundBowlLabel({ t, b }: { t: number; b: Beats }) {
  return (
    <T x={74} y={47} size={2.4} color={MUTED} o={during(t, b.notRound - 0.2, b.rule)}>
      示意：正圆的碗，箭头正对谷底
    </T>
  )
}

// ── 3 学习率：挪多大 ─────────────────────────────────────────────────────────
function ChapterThree({ t, b, still, L }: SceneProps) {
  if (t < b.local || t > b.myth + 1) return null
  const { view, at } = L
  const out = 1 - enter(t, b.myth - 0.2, 0.5)
  const pathO = enter(t, b.around, 0.2) * (1 - enter(t, b.myth, 0.6))
  const step = (i: number, o: number) => {
    const [x1, y1] = xy(view, world(DEMO[i].w, DEMO[i].b))
    const [x2, y2] = xy(view, world(DEMO[i + 1].w, DEMO[i + 1].b))
    return (
      <g opacity={o}>
        <path d={`M${fx(x1)} ${fx(y1)}L${fx(x2)} ${fx(y2)}`} stroke={NEXT} strokeWidth={0.75} />
        <circle cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} r={Math.max(1.6, Math.hypot(x2 - x1, y2 - y1) / 2 + 0.9)} stroke={NEXT} strokeWidth={0.25} />
      </g>
    )
  }
  // the rule, word by word
  const Y = 14
  const piece = (when: number) => ({ o: enter(t, when, 0.3) * out, dy: still ? 0 : (1 - enter(t, when, 0.35)) * 1 })
  const nums = FILM_NUMBERS
  return (
    <>
      <Svg>
        <path d={runPath(view, DEMO, at)} stroke={PARAM} strokeWidth={0.32} opacity={pathO} />
        {DEMO.slice(1, 12).map((p, i) => {
          const [x, y] = xy(view, world(p.w, p.b))
          return <circle key={i} cx={x} cy={y} r={0.38} fill={PARAM} stroke="none" opacity={pathO * (at >= i + 1 ? 1 : 0)} />
        })}
        {step(0, during(t, b.bigStep - 0.1, b.myth - 0.2))}
        {step(NEAR, during(t, b.smallStep - 0.1, b.myth - 0.2))}
      </Svg>
      <T x={73} y={Y} size={3.2} weight={600} color={LR} o={during(t, b.rule + 0.3, b.newP - 0.3)}>
        挪多大？
      </T>
      <T x={51} y={Y} size={2.8} anchor="start" weight={600} color={NEXT} {...piece(b.newP)}>
        新参数
      </T>
      <T x={61.5} y={Y} size={2.8} anchor="start" {...piece(b.oldP - 0.15)}>
        =
      </T>
      <T x={64.5} y={Y} size={2.8} anchor="start" weight={600} color={PARAM} {...piece(b.oldP)}>
        旧参数
      </T>
      <T x={74.8} y={Y} size={2.8} anchor="start" {...piece(b.minus)}>
        −
      </T>
      <Term x={78} y={Y} size={2.8} anchor="start" word="学习率" color={LR} o={enter(t, b.lr, 0.3) * out} />
      <T x={87.4} y={Y} size={2.8} anchor="start" {...piece(b.timesG - 0.1)}>
        ×
      </T>
      <T x={90.2} y={Y} size={2.8} anchor="start" weight={600} color={GRAD} {...piece(b.timesG)}>
        梯度
      </T>
      <T x={82.2} y={Y + 3.6} size={2.4} color={LR} o={enter(t, b.coefWord, 0.4) * out}>
        你来定的系数
      </T>
      <T x={51} y={26} size={2.6} anchor="start" o={enter(t, b.stepLen - 0.2, 0.4) * out}>
        一步走多远 = <span style={{ color: LR }}>学习率</span> × <span style={{ color: GRAD }}>梯度的大小</span>
      </T>
      <T x={51} y={34} size={2.6} anchor="start" color={MUTED} o={enter(t, b.auto + 0.3, 0.4) * out}>
        同一个学习率 <span className="tabular" style={{ color: LR }}>{nums.bigStep.lr}</span>
      </T>
      <T x={51} y={40} size={2.8} anchor="start" o={enter(t, b.bigStep - 0.2, 0.4) * out} className="tabular">
        坡陡：<span style={{ color: LR }}>{nums.bigStep.lr}</span> × <span style={{ color: GRAD }}>{nums.bigStep.grad}</span> = <span style={{ color: NEXT, fontWeight: 600 }}>{nums.bigStep.len}</span>
      </T>
      <T x={51} y={46} size={2.8} anchor="start" o={enter(t, b.smallStep - 0.2, 0.4) * out} className="tabular">
        坡平：<span style={{ color: LR }}>{nums.smallStep.lr}</span> × <span style={{ color: GRAD }}>{nums.smallStep.grad}</span> = <span style={{ color: NEXT, fontWeight: 600 }}>{nums.smallStep.len}</span>
      </T>
    </>
  )
}

// ── 4 收敛和发散 ─────────────────────────────────────────────────────────────
// the loss chart, right: steps 0…200 across, loss on a log scale 0.05…20 up
const CH = { x0: 55, x1: 94, y0: 45, y1: 14, n: 200, lo: 0.05, hi: 20 }
const chX = (n: number) => CH.x0 + (n / CH.n) * (CH.x1 - CH.x0)
const chY = (loss: number) => CH.y0 - ((Math.log(loss) - Math.log(CH.lo)) / (Math.log(CH.hi) - Math.log(CH.lo))) * (CH.y0 - CH.y1)

function lossCurve(pts: Point[], upto: number) {
  let d = ""
  let pen = false
  const n = Math.min(pts.length - 1, upto)
  for (let i = 0; i <= Math.ceil(n); i++) {
    const j = Math.min(i, pts.length - 1)
    const f = i <= Math.floor(n) ? 1 : n - Math.floor(n)
    const loss = i === 0 ? pts[0].loss : Math.exp(lerp(Math.log(pts[j - 1].loss), Math.log(pts[j].loss), f))
    const x = chX(i === 0 ? 0 : i - 1 + f)
    const y = chY(loss)
    if (y < CH.y1) {
      // off the top: draw up to the edge, then stop
      if (pen && i > 0) {
        const prev = chY(pts[j - 1].loss)
        const k = (prev - CH.y1) / (prev - y)
        d += `L${fx(lerp(chX(i - 1), x, k))} ${fx(CH.y1)}`
      }
      break
    }
    d += `${pen ? "L" : "M"}${fx(x)} ${fx(y)}`
    pen = true
  }
  return d
}

function ChapterFour({ t, b, L }: Omit<SceneProps, "still">) {
  if (t < b.myth - 0.5 || t > b.where + 1) return null
  const { view } = L
  const out = 1 - enter(t, b.where - 0.3, 0.6)
  const axes = enter(t, b.three, 0.5) * out
  const slowN = stepsAt(t, [
    [b.lrSmall + 0.3, 0],
    [b.slow, 22],
    [b.steps186, SLOW_STEPS],
  ])
  const midN = stepsAt(t, [
    [b.over - 0.4, 0],
    [b.over + 0.1, 1],
    [b.bounce + 0.2, 3],
    [b.closer + 0.3, 6],
    [b.rest, MID.length - 1],
  ])
  const bigN = stepsAt(t, [
    [b.line - 0.3, 0],
    [b.line + 0.3, 1],
    [b.farther + 0.3, 2],
    [b.farther + 1.2, 3],
    [b.farther + 2.1, 4],
    [b.farther + 3, 5],
  ])
  const dimDone = 1 - 0.65 * enter(t, b.rising, 0.5)
  const runs = [
    { pts: SLOW, n: slowN, color: SLOW_C, o: enter(t, b.lrSmall, 0.3) * dimDone, dots: false },
    { pts: MID, n: midN, color: MID_C, o: enter(t, b.over - 0.4, 0.3) * dimDone, dots: true },
    { pts: BIG, n: bigN, color: BIG_C, o: enter(t, b.line - 0.3, 0.3), dots: true },
  ]
  const legend = [
    { label: fLr(SLOW_LR), color: SLOW_C, at: b.three },
    { label: "大一些", color: MID_C, at: b.three + 0.3 },
    { label: "再大", color: BIG_C, at: b.three + 0.6 },
  ]
  const shownN = Math.round(slowN)
  return (
    <>
      <Svg>
        {runs.map((r, k) => {
          const pos = runAt(r.pts, r.n)
          const [x, y] = xy(view, world(pos.w, pos.b))
          const inside = inFrame(pos.w, pos.b)
          return (
            <g key={k} opacity={r.o * out}>
              <path d={runPath(view, r.pts, r.n)} stroke={r.color} strokeWidth={0.36} />
              {r.dots &&
                r.pts.slice(1, Math.floor(r.n) + 1).map((p, i) => {
                  if (!inFrame(p.w, p.b) || i > 14) return null
                  const [px, py] = xy(view, world(p.w, p.b))
                  return <circle key={i} cx={px} cy={py} r={0.42} fill={r.color} stroke="none" />
                })}
              {inside && <Dot x={x} y={y} r={1} color={r.color} />}
              <path d={lossCurve(r.pts, r.n)} stroke={r.color} strokeWidth={0.4} />
            </g>
          )
        })}
        {/* the chart's axes and the 0.1 line */}
        <g opacity={axes}>
          <path d={`M${CH.x0} ${CH.y1}V${CH.y0}H${CH.x1}`} stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${CH.x0} ${fx(chY(TARGET))}H${CH.x1}`} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.8 0.7" />
        </g>
      </Svg>
      <T x={CH.x0 - 1} y={chY(TARGET)} size={2.4} anchor="end" color={MUTED} o={axes} className="tabular">
        {fLoss(TARGET)}
      </T>
      {[1, 10].map((v) => (
        <T key={v} x={CH.x0 - 1} y={chY(v)} size={2.4} anchor="end" color={FAINT} o={axes} className="tabular">
          {v}
        </T>
      ))}
      <T x={CH.x0 + 1} y={CH.y1 - 1.8} size={2.4} anchor="start" color={MUTED} o={axes}>
        损失（对数刻度）
      </T>
      {[0, 100, 200].map((v) => (
        <T key={v} x={chX(v)} y={CH.y0 + 2.2} size={2.4} color={FAINT} o={axes} className="tabular">
          {v}
        </T>
      ))}
      <T x={CH.x1} y={CH.y0 + 5} size={2.4} anchor="end" color={MUTED} o={axes}>
        步数
      </T>
      {legend.map((l, i) => (
        <T key={i} x={60 + i * 13} y={8.2} size={2.6} anchor="start" weight={600} color={l.color} o={enter(t, l.at, 0.4) * out} className="tabular">
          <span style={{ display: "inline-block", width: "1.1em", height: "0.14em", background: l.color, verticalAlign: "middle", marginRight: "0.35em" }} />
          {l.label}
        </T>
      ))}
      <T x={74} y={27} size={3.2} weight={600} o={during(t, b.myth + 0.8, b.three)}>
        越大，学得越快？
      </T>
      {/* 186 steps */}
      <T x={CH.x1} y={20} size={3.4} anchor="end" weight={600} color={SLOW_C} o={during(t, b.lrSmall + 0.3, b.both)} className="tabular" scale={t >= b.steps186 ? lerp(1.3, 1, spring(t, b.steps186)) : 1}>
        {shownN} 步
      </T>
      <T x={CH.x1} y={24.4} size={2.4} anchor="end" color={SLOW_C} o={during(t, b.steps186, b.both)} className="tabular">
        损失降到 {fLoss(TARGET)} 以下
      </T>
      <T x={chX(MID.length - 1) + 2} y={chY(TARGET) - 2.6} size={2.4} anchor="start" color={MID_C} o={during(t, b.rest, b.diverge)}>
        落到谷底
      </T>
      <Term x={80} y={21} word="收敛" gloss="参数最后都会靠近最低点" color={NEXT} o={during(t, b.convWord, b.diverge + 0.6)} scale={lerp(1.2, 1, spring(t, b.convWord))} />
      <T x={80} y={21} size={3} weight={600} color={BIG_C} o={during(t, b.farther, b.divWord - 0.1)}>
        越跳越远
      </T>
      <Term x={80} y={21} word="发散" gloss="越跳越远，损失早晚越来越大" color={BIG_C} o={during(t, b.divWord, b.notbug + 0.4)} scale={lerp(1.2, 1, spring(t, b.divWord))} />
      <T x={95} y={18.5} size={2.8} anchor="end" weight={600} color={BIG_C} o={enter(t, b.rising, 0.4) * out}>
        损失不降反升
      </T>
      <T x={95} y={23.5} size={2.6} anchor="end" o={enter(t, b.rising + 1.2, 0.4) * out}>
        不一定是程序写错了
      </T>
      <T x={95} y={28.5} size={2.6} anchor="end" weight={600} o={enter(t, b.tooBig, 0.4) * out}>
        也可能只是学习率太大
      </T>
    </>
  )
}

// ── 5 狭长的山谷 ─────────────────────────────────────────────────────────────
// two cuts through the bottom, right: distance from the bottom across, loss up
const SL = { x0: 75, y0: 41.5, sx: 7.6, sy: 3.9 }
const cut = (dir: readonly [number, number], s: number) => lossAt(BEST.w + dir[0] * s, BEST.b + dir[1] * s)
const cutXY = (dir: readonly [number, number], s: number) => [SL.x0 + s * SL.sx, SL.y0 - cut(dir, s) * SL.sy] as const
function cutPath(dir: readonly [number, number], half: number, p = 1) {
  if (p <= 0.001) return ""
  const n = 60
  return Array.from({ length: Math.max(2, Math.round(n * p) + 1) }, (_, i) => {
    const s = -half + (2 * half * i) / n
    const [x, y] = cutXY(dir, s)
    return `${i ? "L" : "M"}${fx(x)} ${fx(y)}`
  }).join("")
}
/** One step of the rate on a cut: s minus rate × (the gradient along the cut), from the real gradient. */
function cutStep(dir: readonly [number, number], s: number, lr: number) {
  const g = gradAt(BEST.w + dir[0] * s, BEST.b + dir[1] * s)
  return s - lr * (g.gw * dir[0] + g.gb * dir[1])
}
const SHARP_HALF = 1.25
const GENTLE_HALF = 2.2
const SHARP_BALLS = [1]
const GENTLE_BALLS = [2]
for (let k = 0; k < 6; k++) {
  SHARP_BALLS.push(cutStep(LANDSCAPE.steepDir, SHARP_BALLS[k], ZIG_LR))
  GENTLE_BALLS.push(cutStep(LANDSCAPE.flatDir, GENTLE_BALLS[k], ZIG_LR))
}

function ChapterFive({ t, b, still, L }: SceneProps) {
  if (t < b.where - 0.5 || t > b.bowl + 1) return null
  const { view } = L
  const out = 1 - enter(t, b.bowl, 0.6)
  const axis = (dir: readonly [number, number], o: number, color: string) => {
    const r = 3
    const c = clipSegment(BEST.w - dir[0] * r, BEST.b - dir[1] * r, BEST.w + dir[0] * r, BEST.b + dir[1] * r, { left: W0, right: W1, top: B0, bottom: B1 })
    if (!c) return null
    const [x1, y1] = xy(view, world(c[0], c[1]))
    const [x2, y2] = xy(view, world(c[2], c[3]))
    return <path d={`M${fx(x1)} ${fx(y1)}L${fx(x2)} ${fx(y2)}`} stroke={color} strokeWidth={0.45} opacity={o} />
  }
  const sharpAxis = enter(t, b.steepDir, 0.5) * (1 - 0.6 * enter(t, b.limit, 0.5)) * out
  const gentleAxis = enter(t, b.along, 0.5) * (1 - 0.6 * enter(t, b.limit, 0.5)) * out
  const [, sy] = xy(view, world(BEST.w + LANDSCAPE.steepDir[0] * 2.4, BEST.b + LANDSCAPE.steepDir[1] * 2.4))
  const [, gy] = xy(view, world(BEST.w + LANDSCAPE.flatDir[0] * 2.8, BEST.b + LANDSCAPE.flatDir[1] * 2.8))
  const cuts = (1 - enter(t, b.limit, 0.5)) * out
  const sharpDraw = move(t, b.across, 0.8, still)
  const gentleDraw = move(t, b.along, 0.9, still)
  // one rate, one step on each cut, the steps together
  const ballsO = during(t, b.giveIn - 0.3, b.limit)
  const stepTimes = Array.from({ length: 6 }, (_, k) => b.giveIn + 0.4 + k * 1.15)
  let k = 0
  let f = 0
  stepTimes.forEach((st, i) => {
    if (t >= st) {
      k = i
      f = move(t, st, 0.45, still)
    }
  })
  if (t < stepTimes[0]) f = 0
  const ballOn = (dir: readonly [number, number], arr: number[]) => {
    const s = lerp(arr[k], arr[k + 1], f)
    const [x, y] = cutXY(dir, s)
    const hop = Math.sin(Math.PI * f) * Math.min(3, Math.abs(arr[k + 1] - arr[k]) * 1.6)
    return [x, y - 0.9 - hop] as const
  }
  const [b1x, b1y] = ballOn(LANDSCAPE.steepDir, SHARP_BALLS)
  const [b2x, b2y] = ballOn(LANDSCAPE.flatDir, GENTLE_BALLS)
  // fixed rates on the map: one zigzags, one crawls
  const zigN = stepsAt(t, [
    [b.limit + 0.8, 0],
    [b.zigzag + 0.8, 40],
  ])
  const creepN = stepsAt(t, [
    [b.creep - 0.3, 0],
    [b.creep + 1.6, 60],
  ])
  const pathsO = (1 - enter(t, b.bowl - 0.2, 0.5))
  const nums = FILM_NUMBERS
  return (
    <>
      <Svg>
        {axis(LANDSCAPE.steepDir, sharpAxis, SHARP_C)}
        {axis(LANDSCAPE.flatDir, gentleAxis, GENTLE_C)}
        <Mesh view={view} lines={RINGS.slice(0, 3)} color={LOSS} width={0.5} fade={0} o={pulse(t, b.narrow, 1.4) * out} />
        <path d={runPath(view, ZIG, zigN)} stroke={MID_C} strokeWidth={0.34} opacity={enter(t, b.limit + 0.8, 0.3) * pathsO} />
        <path d={runPath(view, SLOW, creepN)} stroke={SLOW_C} strokeWidth={0.4} opacity={enter(t, b.creep - 0.3, 0.3) * pathsO} />
        <Dot x={xy(view, world(A.w, A.b))[0]} y={xy(view, world(A.w, A.b))[1]} r={1} color={PARAM} hollow o={enter(t, b.limit + 0.6, 0.3) * pathsO} />
        {/* the two cuts */}
        <g opacity={cuts * enter(t, b.across - 0.2, 0.4)}>
          <path d={`M${SL.x0 - GENTLE_HALF * SL.sx - 1} ${SL.y0}H${SL.x0 + GENTLE_HALF * SL.sx + 1}`} stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${SL.x0} ${SL.y0 + 0.8}V${SL.y0 - 1}`} stroke={MUTED} strokeWidth={0.2} />
        </g>
        <path d={cutPath(LANDSCAPE.steepDir, SHARP_HALF, sharpDraw)} stroke={SHARP_C} strokeWidth={0.5} opacity={cuts} />
        <path d={cutPath(LANDSCAPE.flatDir, GENTLE_HALF, gentleDraw)} stroke={GENTLE_C} strokeWidth={0.5} opacity={cuts} />
        <Dot x={b1x} y={b1y} r={0.9} color={SHARP_C} o={ballsO} />
        <Dot x={b2x} y={b2y} r={0.9} color={GENTLE_C} o={ballsO} />
      </Svg>
      <T x={45.5} y={sy} size={2.6} anchor="start" weight={600} color={SHARP_C} o={sharpAxis}>
        弯得最急
      </T>
      <T x={45.5} y={gy} size={2.6} anchor="start" weight={600} color={GENTLE_C} o={gentleAxis}>
        弯得最缓
      </T>
      <T x={74} y={11} size={2.8} o={during(t, b.smaller - 0.2, b.narrow - 0.2)}>
        弯得越急，能用的学习率越小
      </T>
      <T x={74} y={11} size={3.2} weight={600} o={during(t, b.narrow, b.giveIn - 0.4)}>
        狭长的山谷
      </T>
      <T x={74} y={11} size={2.8} o={during(t, b.giveIn - 0.2, b.limit)}>
        同一个学习率，各走一步
      </T>
      <T x={75} y={15.4} size={2.6} color={SHARP_C} o={enter(t, b.across + 0.3, 0.4) * cuts} className="tabular">
        横着：弯得很急 <span style={{ fontWeight: 600 }}>{nums.curvature.sharp}</span>
      </T>
      <T x={75} y={46} size={2.6} color={GENTLE_C} o={enter(t, b.along + 0.3, 0.4) * cuts} className="tabular">
        顺着：弯得很缓 <span style={{ fontWeight: 600 }}>{nums.curvature.gentle}</span>
      </T>
      <T x={75} y={51} size={2.6} o={during(t, b.twenty - 0.3, b.giveIn - 0.4) * cuts} className="tabular">
        弯曲程度 {nums.curvature.sharp} ÷ {nums.curvature.gentle} ≈{" "}
        <span style={{ fontSize: "1.35em", fontWeight: 600 }}>{nums.ratio} 倍</span>
      </T>
      <T x={97} y={33.5} size={2.6} anchor="end" weight={600} color={GENTLE_C} o={during(t, b.crawl - 0.2, b.limit)}>
        只够挪一点点
      </T>
      <T x={74} y={18} size={2.8} weight={600} color={MID_C} o={enter(t, b.zigzag - 0.2, 0.4) * pathsO}>
        要么在谷壁之间来回跳
      </T>
      <T x={74} y={24} size={2.8} weight={600} color={SLOW_C} o={enter(t, b.creep - 0.2, 0.4) * pathsO}>
        要么小步慢慢挪
      </T>
      <T x={74} y={33} size={2.8} o={enter(t, b.longRun, 0.4) * pathsO}>
        长远看，学习率怎么选
      </T>
      <T x={74} y={38} size={2.8} o={enter(t, b.longRun + 1.6, 0.4) * pathsO}>
        也快不过山谷形状定下的
        <span style={{ fontWeight: 600, display: "inline-block", transform: `scale(${t >= b.cap ? lerp(1.35, 1, spring(t, b.cap)) : 1})` }}>上限</span>
      </T>
      <Term x={74} y={46} size={3.2} word="动量" gloss="后面会讲，专门对付这种地形" o={enter(t, b.momWord, 0.4) * pathsO} />
    </>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
// 示意: a hand-made bumpy curve standing in for a network's landscape (not computed from any model)
const bumpy = (u: number) => 0.55 + 0.2 * Math.cos(2 * Math.PI * 2.1 * u + 0.4) + 0.1 * Math.cos(2 * Math.PI * 4.6 * u + 1.2) - 0.32 * Math.exp(-(((u - 0.74) / 0.07) ** 2))
const BX = (u: number) => 56 + 40 * u
const BY = (u: number) => 40 - 22 * bumpy(u)
const BUMPY_D = Array.from({ length: 121 }, (_, i) => `${i ? "L" : "M"}${fx(BX(i / 120))} ${fx(BY(i / 120))}`).join("")
/** The curve's dips, found on it: the ball sits in the first, the lowest is the one it cannot see. */
const DIPS = (() => {
  const out: number[] = []
  for (let i = 1; i < 400; i++) {
    const u = i / 400
    if (bumpy(u) < bumpy(u - 1 / 400) && bumpy(u) <= bumpy(u + 1 / 400)) out.push(u)
  }
  const lowest = out.reduce((m, u) => (bumpy(u) < bumpy(m) ? u : m), out[0])
  return { ball: out[0] === lowest ? out[1] : out[0], lowest }
})()

function ChapterSix({ t, b, L }: Omit<SceneProps, "still">) {
  if (t < b.bowl - 0.5) return null
  const { view } = L
  const curves = 1 - enter(t, b.todo1 - 0.3, 0.6)
  const [bx, by] = xy(view, [0, 0, 0])
  const draw = move(t, b.notBowl - 0.2, 1.2, false)
  const card = enter(t, b.todo1 + 0.3, 0.6)
  const ballO = enter(t, b.notBowl + 1.4, 0.4) * curves
  const endPath = enter(t, b.todo1 + 1.6, 0.5)
  const [ex0, ey0] = xy(view, world(A.w, A.b))
  const [ex1, ey1] = xy(view, world(DEMO[DEMO.length - 1].w, DEMO[DEMO.length - 1].b))
  const goals = [
    { at: b.g1, head: "让损失快点降下来", text: `从 A 出发，${GOALS.quick.steps} 步以内降到 ${fLoss(GOALS.quick.loss)} 以下` },
    { at: b.g2, head: "让它发散", text: `连走 ${GOALS.diverge.rising} 步，每一步损失都在变大` },
    { at: b.g3, head: "把步数压到最少", text: `同一个学习率，${GOALS.fast.steps} 步以内降到 ${fLoss(GOALS.fast.loss)} 以下` },
  ]
  return (
    <>
      <Svg>
        <Cross x={bx} y={by} s={1.4} width={0.55} o={pulse(t, b.oneMin, 1) * curves} />
        <g opacity={curves}>
          <path d={BUMPY_D} stroke={FG} strokeWidth={0.45} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} opacity={draw > 0.001 ? 1 : 0} />
        </g>
        <Dot x={BX(DIPS.ball)} y={BY(DIPS.ball) - 1} r={1} color={PARAM} o={ballO} />
        <path d={`M${fx(BX(DIPS.ball) - 3)} ${fx(BY(DIPS.ball) + 0.6)}H${fx(BX(DIPS.ball) + 3)}`} stroke={GRAD} strokeWidth={0.5} opacity={ballO} />
      </Svg>
      <T x={27} y={7.5} size={2.8} weight={600} o={during(t, b.lineMse - 0.1, b.todo1 - 0.3)}>
        直线 + 均方误差：一个碗
      </T>
      <T x={27} y={51.5} size={2.6} weight={600} o={during(t, b.oneMin, b.todo1 - 0.3)}>
        只有一个最低点
      </T>
      <T x={76} y={9} size={2.8} weight={600} o={during(t, b.notBowl, b.todo1 - 0.3)}>
        神经网络的地形：不是碗
      </T>
      <T x={96} y={13} size={2.4} anchor="end" color={MUTED} o={during(t, b.notBowl, b.todo1 - 0.3)}>
        示意
      </T>
      <T x={BX(DIPS.ball)} y={BY(DIPS.ball) + 3.6} size={2.4} color={GRAD} o={during(t, b.notBowl + 1.6, b.todo1 - 0.3)}>
        只看脚下
      </T>
      <T x={BX(DIPS.lowest)} y={BY(DIPS.lowest) - 4} size={3.2} weight={600} color={MUTED} o={during(t, b.elsewhere, b.todo1 - 0.3)}>
        ？
      </T>
      <T x={76} y={49} size={2.4} o={during(t, b.elsewhere + 0.5, b.todo1 - 0.3)}>
        别处有没有更低，从梯度里看不出来
      </T>
      {/* the closing card: the steps on the left, the lesson's map with a walk to the bottom on the right */}
      <Svg>
        <path d={runPath(view, DEMO, DEMO.length - 1)} stroke={PARAM} strokeWidth={0.4 + 0.35 * pulse(t, b.watchPath, 1.2)} opacity={endPath} />
        <Dot x={ex0} y={ey0} r={1} color={PARAM} hollow o={endPath} />
        <Dot x={ex1} y={ey1} r={1.1} color={PARAM} o={endPath} />
      </Svg>
      <T x={ex0 - 1.6} y={ey0 + 2.8} size={2.6} anchor="end" weight={600} color={PARAM} o={endPath}>
        A
      </T>
      <T x={5} y={9} size={2.8} anchor="start" weight={600} o={card * enter(t, b.oneStep - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        一步一步看：一步是怎么算出来的
      </T>
      <T x={8.6} y={13.6} size={2.4} anchor="start" o={card * enter(t, b.oneStep + 0.6, 0.4)}>
        <span style={{ color: NEXT, fontWeight: 600 }}>新参数</span> = <span style={{ color: PARAM, fontWeight: 600 }}>旧参数</span> − <span style={{ color: LR, fontWeight: 600 }}>学习率</span> × <span style={{ color: GRAD, fontWeight: 600 }}>梯度</span>
      </T>
      <T x={5} y={20.5} size={2.8} anchor="start" weight={600} o={card * enter(t, b.goals - 0.3, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        你来选学习率，闯三关
      </T>
      {goals.map((g, i) => (
        <React.Fragment key={i}>
          <T x={8.6} y={25.4 + i * 7.6} size={2.6} anchor="start" weight={600} color={[NEXT, BIG_C, LR][i]} o={card * enter(t, g.at - 0.1, 0.4)}>
            {g.head}
          </T>
          <T x={8.6} y={28.9 + i * 7.6} size={2.4} anchor="start" color={MUTED} o={card * enter(t, g.at + 0.1, 0.4)} className="tabular">
            {g.text}
          </T>
        </React.Fragment>
      ))}
      <T x={5} y={50.5} size={2.8} anchor="start" weight={600} o={card * enter(t, b.watchCurve - 0.2, 0.4)}>
        盯住：<span style={{ color: LOSS }}>损失曲线</span>
        <span style={{ opacity: enter(t, b.watchPath - 0.1, 0.4) }}>
          ，<span style={{ color: PARAM }}>路径有没有来回跳</span>
        </span>
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "梯度下降",
  audio,
  timing,
  // the 3D valley, the ball at A and the gradient turned round to point downhill
  poster: timing.beats.flip + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function GradientDescentFilm() {
  return <LessonFilm film={film} />
}
