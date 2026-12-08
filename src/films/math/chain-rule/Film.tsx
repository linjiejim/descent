import * as React from "react"
import { DIR_C, F_C, GRAD_C, JIA_C, NUDGE_C, SLOPE_C, YI_C } from "@/widgets/math/chain-draw"
import { LAB_TITLE as LAB2 } from "@/widgets/math/ChainStepThrough"
import { LAB_TITLE as LAB1 } from "@/widgets/math/DirectionLab"
import { LEVELS, LONG, NUDGE, START, chainSlope, contour, directional, fixedN, gradient, layers, nudge, num, partials, unit, valueAt } from "@/widgets/math/chain"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, World, camera, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, pulse, spring, type LessonFilmDef, type StageProps, type Vec3, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 偏导、梯度与链式法则, about 4 min 15 s (draft timing), five chapters. One function carries the whole film: the
 * lesson's bowl f(甲, 乙) = √(1 + 甲² + 2乙²), standing at (1, 1) where f = 2. Every number on screen is computed from
 * @/widgets/math/chain, the experiments' own functions; film.test.ts checks the ones the narration says.
 *
 * 1 偏导：只拧一个旋钮
 *   a one-input curve, big, with a knob under it (its input): turning the knob moves the point; the tangent at the
 *   point is 导数, and an arrow shows which way the value falls → the knob multiplies into a field of knobs (carry:
 *   the knob), the curve fades; three boxes in a row, 一层套一层, 斜率怎么求？ → the field gives way to two knobs, 甲
 *   and 乙; the bowl rises on the left as a 3D wireframe (air) → 只拧甲: 乙's knob greys (不动), 甲's turns and the
 *   point on the bowl moves with it; a cutting plane along 甲 through (1, 1) sweeps in, the cut lights up on the
 *   surface and comes out on the right as a graph (the hook's curve: it was this cut all along), 甲's knob shrinks
 *   into the graph's title; the tangent, 偏导 (Term), 0.5 → the same along 乙: a second plane, a second graph,
 *   slope 1 → 旋钮再多: the graphs give way to a row of knobs, one lit at a time, the others greyed; the two
 *   partials stay.
 * 2 梯度：最陡的方向           carried by the bowl, which tilts down into its contour map (top view); 等高线 is named
 *   here first: every ring joins points of one height
 *   the two partials (0.5 blue, 1 teal) slide together into (0.5, 1): 梯度 (Term) → drawn at the point as two legs
 *   (0.5 across, 1 up) and the arrow; 上升最快 → a pink direction arrow (length 1) appears at 0° and turns; on the
 *   right the slope along it, live, = 0.5 × cos + 1 × sin (梯度 · 方向), the gradient's projection on the direction
 *   drawn on the map and as a bar on a gauge → it turns onto the gradient: 1.12 lands (glass) → square to it,
 *   along the dashed contour: 0 → against it: −1.12, 下降最快.
 * 3 链式法则：斜率相乘          carried by the point's two numbers: the map fades, 甲 = 1 and 乙 = 1 fly off the point
 *   into three empty panels (the two squares, the sum, the root); each layer draws in as it is named, the values ride
 *   along (1, 1 → 4 → 2) → 复合函数 (Term) as the arrows between panels light in turn → 乙's square greys; a nudge
 *   on 甲 (a bar on its axis) goes up the square's tangent and comes out twice as long (×2), passes the sum as it is
 *   (×1), and the root's tangent shrinks it to a quarter (×0.25) → the three factors fly down into 2 × 1 × 0.25 =
 *   0.5 (glass), = 甲's partial from chapter 1 → 链式法则 (Term) → the camera pushes into the root's panel (knock),
 *   the rest fades: the slope at 4 (right) against the slope at 1 (crossed out).
 * 4 每个旋钮一条路              carried by the camera, which pulls back to the three panels
 *   甲's square greys, 乙's lights: ×2, ×2, ×0.25 → 2 × 2 × 0.25 = 1 → the panels give way to a sketch of many knobs
 *   and layers (示意): one knob's road lit, then a second road from the same knob → a row of twenty layers lights
 *   up fast (连发), the product runs down under a millionth (knock); a row of ×2 runs up past a million → the chapter
 *   1 graph of the cut along 甲 comes back: f before and after a nudge of 0.001, the change ÷ 0.001 ≈ 0.5002 against
 *   0.5 → one knob lit at a time: one try, one partial.
 * 5 接下来动手做什么            the closing card (fade): the two experiments by their titles on the page, what to
 *   watch in each, each beside a small picture of itself (the contour map with a turning direction; the three layers).
 *
 * Times come only from beats (b.*), so the picture follows the voice when it is recorded.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const BORDER = "var(--border)"
const BAD = "var(--muted-foreground)"

// ── the numbers: all computed ────────────────────────────────────────────────
const A = START.甲
const B = START.乙
const L0 = layers(A, B)
const P0 = partials(A, B)
const G0 = gradient(A, B)
const N0 = nudge(A, B, NUDGE)
const GDEG = G0.deg ?? 0
/** The slip chapter 3 warns about: the root's slope taken at 甲's own value instead of at the q it receives. */
const ROOT_AT_ONE = 1 / (2 * Math.sqrt(A))

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  at: [A, B] as [number, number],
  f: L0.f,
  q: L0.q,
  slopes: { 甲: P0.平方甲, 乙: P0.平方乙, s: P0.加s, t: P0.加t, root: P0.开根号 },
  partials: { 甲: num(P0.d甲), 乙: num(P0.d乙) },
  gradLen: G0.len.toFixed(2),
  gradDeg: GDEG,
  products: { 甲: `${num(P0.平方甲)} × ${num(P0.加s)} × ${num(P0.开根号)} = ${num(P0.d甲)}`, 乙: `${num(P0.平方乙)} × ${num(P0.加t)} × ${num(P0.开根号)} = ${num(P0.d乙)}` },
  wrongRoot: num(ROOT_AT_ONE),
  long: { n: LONG.n, small: chainSlope(LONG.small, LONG.n), big: chainSlope(LONG.big, LONG.n) },
  // seven decimals: enough that the change shown, divided by h, gives the quotient shown
  nudge: { h: NUDGE, f0: num(N0.f0, 7), f1: fixedN(N0.f甲, 7), df: fixedN(N0.f甲 - N0.f0, 7), measured: fixedN(N0.量甲, 4) },
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

/** A value driven through keyed moves, in time order: each move eases from where the last one left it. */
function track(t: number, start: number, moves: { at: number; dur: number; to: number }[], still: boolean) {
  let v = start
  for (const m of moves) v = lerp(v, m.to, move(t, m.at, m.dur, still))
  return v
}

/** The direction chapter 2 turns, in degrees from the 甲 axis. Exported for the tests. */
export function dirAt(t: number, b: Beats, still = false): number {
  return track(
    t,
    0,
    [
      { at: b.dirSlope, dur: 1.4, to: 35 },
      { at: b.same - 0.6, dur: 1.0, to: GDEG },
      { at: b.square - 0.6, dur: 1.0, to: GDEG + 90 },
      { at: b.back - 0.6, dur: 1.0, to: GDEG + 180 },
    ],
    still,
  )
}

/** How far 甲 and 乙 are turned off (1, 1) while chapter 1 turns one knob at a time: the bowl's point follows. */
export function wiggle(t: number, b: Beats, still = false): { da: number; db: number } {
  if (still) return { da: 0, db: 0 }
  const da = 0.35 * Math.sin(Math.max(0, t - b.onlyJia) * 2.2) * during(t, b.onlyJia, b.curve - 0.3, 0.4, 0.5)
  const db = 0.35 * Math.sin(Math.max(0, t - b.onlyYi) * 2.2) * during(t, b.onlyYi, b.cut2 - 0.3, 0.4, 0.5)
  return { da, db }
}

// ── small drawing parts ──────────────────────────────────────────────────────
const fx = (v: number) => v.toFixed(2)

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** An arrow between two stage points, drawn up to `p` of its length. */
function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.55, h = 1.6, p = 1 }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number; p?: number }) {
  if (o <= 0.002 || p <= 0.001) return null
  const ex = x1 + (x2 - x1) * clamp01(p)
  const ey = y1 + (y2 - y1) * clamp01(p)
  const len = Math.hypot(ex - x1, ey - y1)
  if (len < 0.2) return <circle cx={x1} cy={y1} r={width * 1.2} fill={color} opacity={o} />
  const hh = Math.min(h, len * 0.6)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (ex - x1) * k)} ${fx(y1 + (ey - y1) * k)}`} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={head(x1, y1, ex, ey, hh)} fill={color} />
    </g>
  )
}

/** A knob: a dial with a pointer `a` radians clockwise from straight up. `grey` (0–1) greys it: this knob stays put. */
function Knob({ x, y, r, a, o = 1, color = FG, grey = 0 }: { x: number; y: number; r: number; a: number; o?: number; color?: string; grey?: number }) {
  if (o <= 0.002) return null
  const c = grey > 0.5 ? MUTED : color
  return (
    <Svg>
      <g opacity={o * (1 - 0.45 * grey)}>
        <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={c} strokeWidth={Math.max(0.15, r * 0.08)} />
        <path d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * r * 0.78)} ${fx(y - Math.cos(a) * r * 0.78)}`} stroke={c} strokeWidth={Math.max(0.18, r * 0.14)} strokeLinecap="round" />
      </g>
    </Svg>
  )
}

interface GBox {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** Liang–Barsky: the part of a segment inside a box, or null. */
function clip(x1: number, y1: number, x2: number, y2: number, r: GBox): [number, number, number, number] | null {
  let t0 = 0
  let t1 = 1
  const dx = x2 - x1
  const dy = y2 - y1
  for (const [p, q] of [
    [-dx, x1 - r.x0],
    [dx, r.x1 - x1],
    [-dy, y1 - r.y0],
    [dy, r.y1 - y1],
  ] as const) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const s = q / p
    if (p < 0) t0 = Math.max(t0, s)
    else t1 = Math.min(t1, s)
    if (t0 > t1) return null
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy]
}

const scalesOf = (box: GBox, xr: [number, number], yr: [number, number]) => ({
  sx: (v: number) => box.x0 + ((v - xr[0]) / (xr[1] - xr[0])) * (box.x1 - box.x0),
  sy: (v: number) => box.y1 - ((v - yr[0]) / (yr[1] - yr[0])) * (box.y1 - box.y0),
})

/** A 2D graph on the stage: a function's curve in a box, cut to it; the point at `at` and (`tan`) its tangent. */
function Graph({
  box,
  xr,
  yr,
  fn,
  at,
  slope,
  color,
  o = 1,
  draw = 1,
  tan = 0,
  dot = 1,
  tanColor = SLOPE_C,
  tanHalf,
  children,
}: {
  box: GBox
  xr: [number, number]
  yr: [number, number]
  fn: (x: number) => number
  at: number
  slope: number
  color: string
  o?: number
  draw?: number
  tan?: number
  dot?: number
  tanColor?: string
  tanHalf?: number
  children?: (sx: (v: number) => number, sy: (v: number) => number) => React.ReactNode
}) {
  if (o <= 0.002) return null
  const { sx, sy } = scalesOf(box, xr, yr)
  const n = 90
  const upto = Math.round(n * clamp01(draw))
  let d = ""
  let pen = ""
  for (let i = 1; i <= upto; i++) {
    const xa = xr[0] + ((xr[1] - xr[0]) * (i - 1)) / n
    const xb = xr[0] + ((xr[1] - xr[0]) * i) / n
    const c = clip(sx(xa), sy(fn(xa)), sx(xb), sy(fn(xb)), box)
    if (!c) {
      pen = ""
      continue
    }
    const s = `${fx(c[0])} ${fx(c[1])}`
    if (pen !== s) d += `M${s}`
    pen = `${fx(c[2])} ${fx(c[3])}`
    d += `L${pen}`
  }
  const half = tanHalf ?? (xr[1] - xr[0]) * 0.3
  const tc = clip(sx(at - half), sy(fn(at) - slope * half), sx(at + half), sy(fn(at) + slope * half), box)
  return (
    <Svg>
      <g opacity={o}>
        <rect x={box.x0} y={box.y0} width={box.x1 - box.x0} height={box.y1 - box.y0} fill="none" stroke={BORDER} strokeWidth={0.18} />
        {d && <path d={d} fill="none" stroke={color} strokeWidth={0.5} strokeLinecap="round" />}
        {tc && tan > 0.002 && <path d={`M${fx(tc[0])} ${fx(tc[1])}L${fx(tc[2])} ${fx(tc[3])}`} stroke={tanColor} strokeWidth={0.45} opacity={tan} />}
        {dot > 0.002 && <circle cx={sx(at)} cy={sy(fn(at))} r={0.85} fill={FG} opacity={dot} />}
        {children?.(sx, sy)}
      </g>
    </Svg>
  )
}

// ── the bowl in 3D ───────────────────────────────────────────────────────────
const ZS = 1.3
const world = (a: number, c: number, f = valueAt(a, c)): Vec3 => [a, c, (f - 1) * ZS]
const SURF: Vec3[][] = (() => {
  const lines: Vec3[][] = []
  const n = 40
  for (let i = 0; i <= 16; i++) {
    const a = -2 + i * 0.25
    lines.push(Array.from({ length: n + 1 }, (_, j) => world(a, -2 + (4 * j) / n)))
    lines.push(Array.from({ length: n + 1 }, (_, j) => world(-2 + (4 * j) / n, a)))
  }
  return lines
})()
const SIDE: View3 = { yaw: -0.55, pitch: 0.5, scale: 7.6, cx: 30, cy: 47.5 }
const TOP: View3 = { yaw: 0, pitch: Math.PI / 2, scale: 10.5, cx: 30, cy: 30.5 }
const inDomain = (a: number, c: number) => Math.abs(a) <= 2.0001 && Math.abs(c) <= 2.0001

function viewAt(t: number, b: Beats, still: boolean): View3 {
  const down = move(t, b.top - 0.2, 1.8, still)
  return down > 0 ? lerpView(SIDE, TOP, down) : SIDE
}

/** Polylines of world points, faded with depth, as a handful of paths; `rise` scales the heights (the bowl rising). */
function Mesh({ view, lines, color, width = 0.12, o = 1, rise = 1 }: { view: View3; lines: Vec3[][]; color: string; width?: number; o?: number; rise?: number }) {
  if (o <= 0.002) return null
  const proj = lines.map((l) => l.map(([x, y, z]) => project(view, [x, y, z * rise])))
  let near = Infinity
  let far = -Infinity
  for (const l of proj)
    for (const p of l) {
      near = Math.min(near, p[2])
      far = Math.max(far, p[2])
    }
  const N = 8
  const ds: string[] = new Array(N + 1).fill("")
  proj.forEach((l) => {
    for (let j = 1; j < l.length; j++) {
      const depth = far > near ? ((l[j - 1][2] + l[j][2]) / 2 - near) / (far - near) : 0
      const bin = Math.round((1 - 0.6 * depth) * N)
      ds[bin] += `M${fx(l[j - 1][0])} ${fx(l[j - 1][1])}L${fx(l[j][0])} ${fx(l[j][1])}`
    }
  })
  return (
    <g opacity={o} stroke={color} strokeWidth={width} fill="none">
      {ds.map((d, k) => (d ? <path key={k} d={d} opacity={k / N} /> : null))}
    </g>
  )
}

const P3 = (v: View3, p: Vec3) => {
  const [x, y] = project(v, p)
  return [x, y] as const
}
const pathOf = (v: View3, pts: Vec3[]) =>
  pts
    .map((p, i) => {
      const [x, y] = project(v, p)
      return `${i ? "L" : "M"}${fx(x)} ${fx(y)}`
    })
    .join("")

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene extends StageProps {
  view: View3
}

function Stage({ t, b, still }: StageProps) {
  const view = viewAt(t, b, still)
  const s: Scene = { t, b, still, view }
  return (
    <>
      <Bowl {...s} />
      <ChapterOne {...s} />
      <ChapterTwo {...s} />
      <ChapterThree {...s} />
      <ChapterFour {...s} />
      <ChapterFive {...s} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── the slice graphs (chapter 1, and the cut along 甲 again in chapter 4) ─────
const SLICE_XR: [number, number] = [-1, 3]
const SLICE_YR: [number, number] = [0.95, 3.15]
const cutJia = (x: number) => valueAt(x, B)
const cutYi = (y: number) => valueAt(A, y)
const HOOK_BOX: GBox = { x0: 22, x1: 78, y0: 8, y1: 39 }
const G1: GBox = { x0: 62, x1: 95, y0: 9, y1: 27 }
const G2: GBox = { x0: 62, x1: 95, y0: 32.5, y1: 50.5 }
/** Where the two knobs stand big (chapter 1, before each moves into its graph's title). */
const KNOB_J = { x: 70, y: 31 }
const KNOB_Y = { x: 85, y: 31 }

// ── 1 偏导：只拧一个旋钮 ──────────────────────────────────────────────────────
function ChapterOne({ t, b, still }: Scene) {
  if (t > b.grad + 0.4) return null
  // the hook: one input, its curve big in the middle, the knob under it; turning the knob moves the point
  const hookO = 1 - enter(t, b.many - 0.1, 0.6)
  const turn = track(t, 0, [{ at: b.smaller - 0.5, dur: 0.9, to: -0.45 }, { at: b.smaller + 1.0, dur: 0.8, to: 0 }], still)
  const at = A + turn
  const hookKnob = (1 - enter(t, b.many + 0.6, 0.5)) * enter(t, b.oneIn - 0.2, 0.5)
  const { sx: hx, sy: hy } = scalesOf(HOOK_BOX, SLICE_XR, SLICE_YR)
  // the field of knobs grows out of the hook's knob, then gives way to 甲 and 乙
  const field = during(t, b.many + 0.2, b.jiayi - 0.1, 0.4, 0.5)
  const layersO = during(t, b.layered - 0.2, b.bowl - 0.1)
  const two = enter(t, b.jiayi - 0.3, 0.5)
  // 甲 moves into the first graph's title when it appears, 乙 into the second's
  const inJ = move(t, b.curve - 0.2, 0.9, still)
  const inY = move(t, b.cut2 - 0.3, 0.9, still)
  const graphsOut = 1 - enter(t, b.more - 0.3, 0.6)
  const kJ = { x: lerp(KNOB_J.x, G1.x0 + 1.8, inJ), y: lerp(KNOB_J.y, G1.y0 + 2.4, inJ), r: lerp(4.2, 1.3, inJ) }
  const kY = { x: lerp(KNOB_Y.x, G2.x0 + 1.8, inY), y: lerp(KNOB_Y.y, G2.y0 + 2.4, inY), r: lerp(4.2, 1.3, inY) }
  const w = wiggle(t, b, still)
  const greyY = during(t, b.onlyJia - 0.2, b.onlyYi - 0.3, 0.3, 0.3)
  const greyJ = during(t, b.onlyYi - 0.2, b.more - 0.3, 0.3, 0.3)
  // the graphs of the two cuts
  const g1 = enter(t, b.curve - 0.1, 0.6) * graphsOut
  const g2 = enter(t, b.cut2 - 0.1, 0.6) * graphsOut
  // 旋钮再多: a row of knobs, one lit at a time
  const row = during(t, b.more - 0.1, b.top - 0.3)
  const lit = Math.floor(clamp01((t - b.still) / Math.max(0.5, b.top - 0.6 - b.still)) * 6.999)
  // the two partials: named with the Term, valued when the narration says them; chapter 2 takes them over
  const handOver = t < b.grad - 0.3 ? 1 : 0
  return (
    <>
      {/* hook */}
      <Graph box={HOOK_BOX} xr={SLICE_XR} yr={SLICE_YR} fn={cutJia} at={at} slope={partials(at, B).d甲} color={F_C} o={hookO} draw={move(t, b.hook - 0.6, 1.6, false)} tan={enter(t, b.deriv, 0.4)} dot={enter(t, b.hook + 0.6, 0.4)} tanHalf={0.9}>
        {() => (
          <g opacity={enter(t, b.smaller - 0.2, 0.4)}>
            <path d={`M${fx(hx(A))} ${fx(HOOK_BOX.y1 - 3)}L${fx(hx(A - 0.8))} ${fx(HOOK_BOX.y1 - 3)}`} stroke={GRAD_C} strokeWidth={0.45} />
            <path d={head(hx(A), HOOK_BOX.y1 - 3, hx(A - 0.8), HOOK_BOX.y1 - 3, 1.4)} fill={GRAD_C} />
          </g>
        )}
      </Graph>
      <T x={HOOK_BOX.x1 - 1} y={HOOK_BOX.y1 - 1.8} size={2.4} color={MUTED} anchor="end" o={hookO * enter(t, b.oneIn, 0.4)}>
        输入 →
      </T>
      <T x={HOOK_BOX.x0 + 1} y={HOOK_BOX.y0 + 1.8} size={2.4} color={MUTED} anchor="start" o={hookO * enter(t, b.oneIn, 0.4)}>
        函数值 ↑
      </T>
      <T x={hx(A) + 4} y={hy(cutJia(A)) + 4.5} size={2.8} weight={600} color={SLOPE_C} anchor="start" o={hookO * enter(t, b.deriv + 0.2, 0.4)}>
        导数：这一点的斜率
      </T>
      <T x={hx(A - 0.4)} y={HOOK_BOX.y1 + 2.4} size={2.6} color={GRAD_C} o={hookO * enter(t, b.smaller - 0.1, 0.4)}>
        往这边挪一点，函数值变小
      </T>
      <Knob x={50} y={47.6} r={3.6} a={turn * 2.4} o={hookKnob} color={FG} />
      <T x={30} y={51} size={2.4} color={MUTED} o={during(t, b.height + 0.5, b.onlyYi) + during(t, b.more - 0.1, b.top - 0.4)}>
        站在 甲 = {num(A)}、乙 = {num(B)}
      </T>
      {/* 成千上万个旋钮, 一层套一层 */}
      <KnobField t={t} b={b} o={field} />
      <LayerRow t={t} b={b} o={layersO} />
      <T x={77} y={38} size={3.4} weight={600} o={during(t, b.how - 0.2, b.bowl - 0.1)}>
        斜率怎么求？
      </T>
      {/* 甲 and 乙 */}
      <Knob x={kJ.x} y={kJ.y} r={kJ.r} a={w.da * 2.6} o={two * graphsOut} color={JIA_C} grey={greyJ} />
      <Knob x={kY.x} y={kY.y} r={kY.r} a={w.db * 2.6} o={two * graphsOut} color={YI_C} grey={greyY} />
      <T x={KNOB_J.x} y={KNOB_J.y + 6.6} size={2.8} weight={600} color={JIA_C} o={two * (1 - inJ)}>
        甲
      </T>
      <T x={KNOB_Y.x} y={KNOB_Y.y + 6.6} size={2.8} weight={600} color={greyY > 0.5 ? MUTED : YI_C} o={two * (1 - inY)}>
        {greyY > 0.5 ? "乙 · 不动" : "乙"}
      </T>
      {/* the cuts as graphs */}
      <Graph box={G1} xr={SLICE_XR} yr={SLICE_YR} fn={cutJia} at={A} slope={P0.d甲} color={JIA_C} o={g1} draw={move(t, b.curve - 0.1, 1.0, false)} tan={enter(t, b.slope, 0.4)} />
      <Graph box={G2} xr={SLICE_XR} yr={SLICE_YR} fn={cutYi} at={B} slope={P0.d乙} color={YI_C} o={g2} draw={move(t, b.cut2 - 0.1, 1.0, false)} tan={enter(t, b.cut2 + 1.2, 0.4)} />
      <T x={G1.x0 + 3.8} y={G1.y0 + 2.4} size={2.4} color={JIA_C} anchor="start" o={g1}>
        乙不动，只拧甲
      </T>
      <T x={G2.x0 + 3.8} y={G2.y0 + 2.4} size={2.4} color={YI_C} anchor="start" o={g2}>
        甲不动，只拧乙
      </T>
      <T x={G1.x1 - 1} y={G1.y1 - 2.4} size={2.6} weight={600} color={SLOPE_C} anchor="end" o={during(t, b.slope, b.pd - 0.1) * graphsOut}>
        这一点的斜率
      </T>
      <Term x={30} y={7.5} word="偏导" gloss="只拧一个旋钮时，函数值变化的斜率" size={3.4} color={FG} o={during(t, b.pd - 0.1, b.top - 0.4)} scale={lerp(1.15, 1, spring(t, b.pd))} />
      <T x={G1.x1 - 1} y={G1.y1 - 2.4} size={3} weight={600} color={JIA_C} anchor="end" o={enter(t, b.pd, 0.4) * handOver} scale={1 + 0.25 * pulse(t, b.half, 1)} className="tabular">
        甲的偏导 <span style={{ opacity: enter(t, b.half - 0.1, 0.3) }}>{FILM_NUMBERS.partials.甲}</span>
      </T>
      <T x={G2.x1 - 1} y={G2.y1 - 2.4} size={3} weight={600} color={YI_C} anchor="end" o={enter(t, b.pdYi, 0.4) * handOver} scale={1 + 0.25 * pulse(t, b.one, 1)} className="tabular">
        乙的偏导 <span style={{ opacity: enter(t, b.one - 0.1, 0.3) }}>{FILM_NUMBERS.partials.乙}</span>
      </T>
      {/* 旋钮再多 */}
      {Array.from({ length: 7 }, (_, i) => (
        <Knob key={i} x={62 + i * 5.3} y={31} r={1.9} a={i === lit ? Math.sin(t * 3) * 0.6 : 0} o={row} color={i === lit ? FG : MUTED} grey={i === lit ? 0 : enter(t, b.still, 0.4)} />
      ))}
      <T x={78} y={37} size={2.6} o={row * enter(t, b.still, 0.4)}>
        别的都不动，只拧这一个
      </T>
      <T x={78} y={42} size={3} weight={600} o={row * enter(t, b.fast, 0.4)}>
        往上还是往下，变得多快？
      </T>
    </>
  )
}

/** 成千上万个旋钮: a field of small knobs grown out of the hook's one. */
function KnobField({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const cols = 13
  const rows = 6
  const knobs: React.ReactNode[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      const born = enter(t, b.many + 0.2 + (i % 29) * 0.06, 0.5)
      const x = lerp(50, 8 + c * 3.5, born)
      const y = lerp(46, 13 + r * 4.4, born)
      knobs.push(<circle key={`c${i}`} cx={x} cy={y} r={1.2} fill="var(--background)" stroke={MUTED} strokeWidth={0.15} opacity={born} />)
      const a = ((i * 37) % 11) * 0.55 - 2.7
      knobs.push(<path key={`p${i}`} d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * 0.95)} ${fx(y - Math.cos(a) * 0.95)}`} stroke={MUTED} strokeWidth={0.18} opacity={born} />)
    }
  return (
    <>
      <Svg>
        <g opacity={o}>{knobs}</g>
      </Svg>
      <T x={30} y={43} size={2.8} weight={600} o={o * enter(t, b.knobs, 0.4)}>
        成千上万个旋钮
      </T>
    </>
  )
}

/** 一层套一层: three boxes in a row, the knobs going in, one number coming out. */
function LayerRow({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const xs = [63, 74, 85]
  return (
    <>
      <Svg>
        <g opacity={o}>
          <Arrow x1={54} y1={24} x2={58.8} y2={24} color={MUTED} width={0.3} h={1.1} />
          {xs.map((x, i) => (
            <React.Fragment key={i}>
              <rect x={x - 3.6} y={20} width={7.2} height={8} rx={0.8} fill="var(--background)" stroke={FG} strokeWidth={0.22} opacity={enter(t, b.layered - 0.2 + i * 0.25, 0.3)} />
              <Arrow x1={x + 3.8} y1={24} x2={x + 7.2} y2={24} color={MUTED} width={0.3} h={1.1} o={enter(t, b.layered + i * 0.25, 0.3)} />
            </React.Fragment>
          ))}
        </g>
      </Svg>
      {xs.map((x, i) => (
        <T key={i} x={x} y={24} size={2.4} color={MUTED} o={o * enter(t, b.layered - 0.2 + i * 0.25, 0.3)}>
          层
        </T>
      ))}
      <T x={94.4} y={24} size={2.8} weight={600} color={F_C} o={o * enter(t, b.layered + 0.8, 0.3)} anchor="start">
        f
      </T>
    </>
  )
}

/** The bowl: rises in chapter 1, is cut along 甲 and along 乙, tilts into the contour map in chapter 2. */
function Bowl({ t, b, view, still }: Scene) {
  const on = enter(t, b.height - 0.2, 0.6) * (1 - enter(t, b.layers - 0.2, 0.8))
  if (on <= 0.002) return null
  const rise = move(t, b.height - 0.2, 1.6, still)
  const w = wiggle(t, b, still)
  // the two cutting planes and the cuts
  const plane1 = during(t, b.onlyJia + 0.2, b.onlyYi + 0.4)
  const cut1 = enter(t, b.curve - 0.2, 0.5) * (1 - enter(t, b.more - 0.3, 0.6))
  const plane2 = during(t, b.onlyYi + 0.2, b.more - 0.4)
  const cut2 = enter(t, b.cut2 - 0.2, 0.5) * (1 - enter(t, b.more - 0.3, 0.6))
  const WALL = 1.9 // the cutting planes stop inside the bowl's frame, so no corner reaches the stage's edge
  const zTop = (3.65 - 1) * ZS
  const wall = (pts: Vec3[]) => `${pathOf(view, pts)}Z`
  const yCut = lerp(-2.0, B, move(t, b.onlyJia + 0.2, 0.9, still))
  const xCut = lerp(-2.0, A, move(t, b.onlyYi + 0.2, 0.9, still))
  const P = P3(view, world(A + w.da, B + w.db))
  const tanJ = during(t, b.slope, b.more - 0.3)
  const tanY = during(t, b.cut2 + 1.2, b.more - 0.3)
  const tangent = (dx: number, dy: number, k: number) => pathOf(view, [world(A - dx * 0.8, B - dy * 0.8, L0.f - k * 0.8), world(A + dx * 0.8, B + dy * 0.8, L0.f + k * 0.8)])
  // chapter 2: the contours on the surface turn into the lesson's map as the view tilts down
  const top = clamp01((view.pitch - 1.0) / (Math.PI / 2 - 1.0))
  const contoursO = enter(t, b.top - 0.2, 1.0)
  const meshO = 1 - 0.8 * top
  const dotO = enter(t, b.height + 0.6, 0.4)
  return (
    <Svg>
      <g opacity={on}>
        <Mesh view={view} lines={SURF} color={MUTED} width={0.11} o={meshO} rise={rise} />
        <g opacity={contoursO} fill="none" stroke={F_C} strokeWidth={0.22}>
          {LEVELS.map((L) => {
            let d = ""
            let pen = false
            for (const [a, c] of contour(L, 240)) {
              if (!inDomain(a, c)) {
                pen = false
                continue
              }
              const [x, y] = P3(view, world(a, c, L))
              d += `${pen ? "L" : "M"}${fx(x)} ${fx(y)}`
              pen = true
            }
            return <path key={L} d={d} opacity={L === L0.f ? 0.95 : 0.5} strokeDasharray={L === L0.f ? "0.9 0.6" : undefined} />
          })}
        </g>
        <path d={wall([world(-WALL, yCut, 1), world(WALL, yCut, 1), [WALL, yCut, zTop], [-WALL, yCut, zTop]])} fill={JIA_C} fillOpacity={0.1} stroke={JIA_C} strokeWidth={0.15} opacity={plane1} />
        <path d={wall([world(xCut, -WALL, 1), world(xCut, WALL, 1), [xCut, WALL, zTop], [xCut, -WALL, zTop]])} fill={YI_C} fillOpacity={0.1} stroke={YI_C} strokeWidth={0.15} opacity={plane2} />
        <path d={pathOf(view, Array.from({ length: 61 }, (_, i) => world(-2 + (4 * i) / 60, B)))} fill="none" stroke={JIA_C} strokeWidth={0.6} opacity={cut1} />
        <path d={pathOf(view, Array.from({ length: 61 }, (_, i) => world(A, -2 + (4 * i) / 60)))} fill="none" stroke={YI_C} strokeWidth={0.6} opacity={cut2} />
        <path d={tangent(1, 0, P0.d甲)} stroke={SLOPE_C} strokeWidth={0.45} opacity={tanJ} />
        <path d={tangent(0, 1, P0.d乙)} stroke={SLOPE_C} strokeWidth={0.45} opacity={tanY} />
        <circle cx={P[0]} cy={P[1]} r={0.9} fill={FG} opacity={dotO * (1 - enter(t, b.layers - 0.3, 0.3))} />
      </g>
    </Svg>
  )
}

// ── 2 梯度：最陡的方向 ─────────────────────────────────────────────────────────
const RX = 76
/** How far from (a, c) along the unit vector (u, v) the line stays inside the map's square (|knob| ≤ 2), capped at 2.2. */
function reachFwd(a: number, c: number, u: number, v: number) {
  let r = 2.2
  if (u > 1e-9) r = Math.min(r, (2 - a) / u)
  if (u < -1e-9) r = Math.min(r, (-2 - a) / u)
  if (v > 1e-9) r = Math.min(r, (2 - c) / v)
  if (v < -1e-9) r = Math.min(r, (-2 - c) / v)
  return Math.max(0, r)
}
const reachBack = (a: number, c: number, u: number, v: number) => reachFwd(a, c, -u, -v)
/** Two decimals, in brackets when negative: 0.45, (−0.51). */
const br = (v: number) => (num(v, 2).startsWith("−") ? `(${num(v, 2)})` : num(v, 2))
const GAUGE = { x0: 61, x1: 91, y: 33.5 }

function ChapterTwo({ t, b, view, still }: Scene) {
  if (t < b.top - 0.6 || t > b.layers + 1) return null
  const out = 1 - enter(t, b.layers - 0.3, 0.6)
  const P = P3(view, world(A, B))
  const at = (a: number, c: number) => P3(view, world(a, c, L0.f))
  // the two partials slide together into the gradient
  const join = move(t, b.together - 0.2, 0.9, still)
  const nums = (t >= b.grad - 0.3 ? 1 : 0) * out
  // on the map: two legs, then the arrow
  const legs = enter(t, b.drawArrow - 0.2, 0.4)
  const leg1 = move(t, b.drawArrow - 0.2, 0.6, false)
  const leg2 = move(t, b.drawArrow + 0.4, 0.6, false)
  const arrowP = move(t, b.drawArrow + 0.9, 0.6, false)
  const GT = at(A + P0.d甲, B + P0.d乙)
  const L1 = at(A + P0.d甲, B)
  // the direction, its slope, the gradient's projection on it
  const d = dirAt(t, b, still)
  const [ux, uy] = unit(d)
  const dirO = enter(t, b.anyDir - 0.2, 0.4) * out
  const DT = at(A + ux, B + uy)
  const slope = directional(A, B, d)
  const foot = at(A + ux * slope, B + uy * slope)
  const projO = enter(t, b.dot, 0.4) * out
  const live = enter(t, b.dirSlope - 0.2, 0.4) * out
  // the direction's own straight line, cut to the map (the contour map covers −2 … 2 on both knobs)
  const lineEnds = [at(A - ux * reachBack(A, B, ux, uy), B - uy * reachBack(A, B, ux, uy)), at(A + ux * reachFwd(A, B, ux, uy), B + uy * reachFwd(A, B, ux, uy))]
  const landMax = spring(t, b.val)
  const fmt2 = (v: number) => (Math.abs(v) < 0.005 ? "0" : num(v, 2))
  // the written-out sum uses the two-decimal numbers shown beside it: say ≈ when that does not give the big number
  const dotShown = Number(num(P0.d甲)) * Number(fmt2(ux).replace("−", "-")) + Number(num(P0.d乙)) * Number(fmt2(uy).replace("−", "-"))
  const dotSign = fmt2(dotShown) === fmt2(slope) ? "=" : "≈"
  const gx = (v: number) => GAUGE.x0 + ((v + 1.25) / 2.5) * (GAUGE.x1 - GAUGE.x0)
  return (
    <>
      <Svg>
        <g opacity={out}>
          <g opacity={legs * (1 - 0.6 * enter(t, b.anyDir, 0.4))}>
            <path d={`M${fx(P[0])} ${fx(P[1])}L${fx(lerp(P[0], L1[0], leg1))} ${fx(lerp(P[1], L1[1], leg1))}`} stroke={JIA_C} strokeWidth={0.4} strokeDasharray="0.8 0.6" />
            {leg2 > 0 && <path d={`M${fx(L1[0])} ${fx(L1[1])}L${fx(lerp(L1[0], GT[0], leg2))} ${fx(lerp(L1[1], GT[1], leg2))}`} stroke={YI_C} strokeWidth={0.4} strokeDasharray="0.8 0.6" />}
          </g>
          <path d={`M${fx(lineEnds[0][0])} ${fx(lineEnds[0][1])}L${fx(lineEnds[1][0])} ${fx(lineEnds[1][1])}`} stroke={DIR_C} strokeWidth={0.18} strokeDasharray="0.7 0.7" opacity={projO * 0.8} />
          <path d={`M${fx(GT[0])} ${fx(GT[1])}L${fx(foot[0])} ${fx(foot[1])}`} stroke={GRAD_C} strokeWidth={0.22} strokeDasharray="0.5 0.5" opacity={projO} />
          <path d={`M${fx(P[0])} ${fx(P[1])}L${fx(foot[0])} ${fx(foot[1])}`} stroke={DIR_C} strokeWidth={1.6} strokeLinecap="round" opacity={projO * 0.45} />
          <Arrow x1={P[0]} y1={P[1]} x2={GT[0]} y2={GT[1]} color={GRAD_C} width={0.7} h={2} p={arrowP} />
          <Arrow x1={P[0]} y1={P[1]} x2={DT[0]} y2={DT[1]} color={DIR_C} width={0.5} h={1.6} o={dirO} />
          <circle cx={P[0]} cy={P[1]} r={0.9} fill={FG} />
        </g>
      </Svg>
      {/* beside the direction's tip, on the side away from the gradient (clockwise of the arrow) */}
      <T x={DT[0] + uy * 2.6} y={DT[1] + ux * 2.6} size={2.4} color={DIR_C} anchor="start" o={during(t, b.anyDir, b.same - 0.8) * out}>
        方向（长 1）
      </T>
      <T x={76} y={6} size={2.4} color={MUTED} o={during(t, b.contourWord - 0.2, b.drawArrow - 0.3) * out}>
        每一圈：同样高的点，叫等高线
      </T>
      <T x={GT[0] + 1.4} y={GT[1] + 0.4} size={2.6} weight={600} color={GRAD_C} anchor="start" o={out * enter(t, b.drawArrow + 1.2, 0.4)}>
        梯度
      </T>
      <T x={GT[0] + 1.4} y={GT[1] + 3.6} size={2.4} color={GRAD_C} anchor="start" o={out * during(t, b.fastest, b.anyDir - 0.2)}>
        上坡的斜率最陡
      </T>
      {/* the two partials → the gradient */}
      <T x={lerp(G1.x1 - 1, RX - 3.6, join)} y={lerp(G1.y1 - 2.4, 12, join)} size={3} weight={600} color={JIA_C} anchor={join > 0.5 ? "middle" : "end"} o={nums * (1 - enter(t, b.together + 0.6, 0.3))} className="tabular">
        {join > 0.5 ? FILM_NUMBERS.partials.甲 : `甲的偏导 ${FILM_NUMBERS.partials.甲}`}
      </T>
      <T x={lerp(G2.x1 - 1, RX + 3, join)} y={lerp(G2.y1 - 2.4, 12, join)} size={3} weight={600} color={YI_C} anchor={join > 0.5 ? "middle" : "end"} o={nums * (1 - enter(t, b.together + 0.6, 0.3))} className="tabular">
        {join > 0.5 ? FILM_NUMBERS.partials.乙 : `乙的偏导 ${FILM_NUMBERS.partials.乙}`}
      </T>
      <T x={RX} y={12} size={3.6} weight={600} o={nums * enter(t, b.together + 0.6, 0.3)} className="tabular">
        (<span style={{ color: JIA_C }}>{FILM_NUMBERS.partials.甲}</span>, <span style={{ color: YI_C }}>{FILM_NUMBERS.partials.乙}</span>)
      </T>
      <Term x={RX} y={21} word="梯度" gloss="各个偏导排成的向量" size={3.6} color={GRAD_C} o={during(t, b.gradWord, b.anyDir - 0.3) * out} scale={lerp(1.15, 1, spring(t, b.gradWord))} />
      {/* the slope along the direction, live */}
      <T x={RX} y={20.5} size={2.6} color={DIR_C} o={live}>
        这个方向的斜率
      </T>
      <T x={RX} y={26.2} size={4.2} weight={600} color={DIR_C} o={live} scale={1 + 0.3 * (1 - landMax) * during(t, b.val, b.val + 0.8, 0.05, 0.1)} className="tabular">
        {fmt2(slope)}
      </T>
      <Svg>
        <g opacity={live}>
          <path d={`M${GAUGE.x0} ${GAUGE.y}H${GAUGE.x1}`} stroke={BORDER} strokeWidth={0.3} />
          <path d={`M${fx(gx(0))} ${GAUGE.y - 1}V${GAUGE.y + 1}`} stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${fx(gx(0))} ${GAUGE.y}H${fx(gx(slope))}`} stroke={DIR_C} strokeWidth={1.4} opacity={0.55} />
          <circle cx={gx(slope)} cy={GAUGE.y} r={0.8} fill={DIR_C} />
          <path d={`M${fx(gx(G0.len))} ${GAUGE.y - 1}V${GAUGE.y + 1}M${fx(gx(-G0.len))} ${GAUGE.y - 1}V${GAUGE.y + 1}`} stroke={GRAD_C} strokeWidth={0.25} />
        </g>
      </Svg>
      <T x={gx(0)} y={GAUGE.y + 2.8} size={2.4} color={FAINT} o={live} className="tabular">
        0
      </T>
      <T x={gx(G0.len)} y={GAUGE.y + 2.8} size={2.4} color={GRAD_C} o={live * enter(t, b.len, 0.4)} className="tabular">
        {FILM_NUMBERS.gradLen}
      </T>
      <T x={gx(-G0.len)} y={GAUGE.y + 2.8} size={2.4} color={GRAD_C} o={live * enter(t, b.back, 0.4)} className="tabular">
        −{FILM_NUMBERS.gradLen}
      </T>
      <T x={RX} y={39.6} size={2.4} color={DIR_C} o={projO} className="tabular">
        方向（长 1）：横 {br(ux)}，竖 {br(uy)}
      </T>
      <T x={RX} y={43.4} size={2.6} weight={600} o={projO}>
        = 梯度 · 方向
      </T>
      <T x={RX} y={47.4} size={2.6} o={projO} className="tabular">
        {dotSign} {FILM_NUMBERS.partials.甲} × {br(ux)} + {FILM_NUMBERS.partials.乙} × {br(uy)}
      </T>
      <T x={RX} y={51.4} size={2.6} weight={600} color={GRAD_C} o={during(t, b.len - 0.2, b.square - 0.6)}>
        同向：斜率 = 梯度的长度，上坡最陡
      </T>
      <T x={RX} y={51.4} size={2.6} weight={600} color={F_C} o={during(t, b.contour - 0.2, b.back - 0.6)}>
        垂直：顺着等高线的切线，斜率是 0
      </T>
      <T x={RX} y={51.4} size={2.6} weight={600} color={DIR_C} o={enter(t, b.down - 0.3, 0.4) * out}>
        反着梯度：下坡的斜率最陡
      </T>
    </>
  )
}

// ── 3 链式法则：斜率相乘 (and 乙's path in 4) ──────────────────────────────────
// three panels left to right: the two squares stacked, the sum, the root
const SQ_J: GBox = { x0: 7, x1: 30, y0: 17, y1: 30.5 }
const SQ_Y: GBox = { x0: 7, x1: 30, y0: 36, y1: 49.5 }
const SUM = { x: 47, y: 33, w: 22, h: 15 }
const RT: GBox = { x0: 64, x1: 95, y0: 17, y1: 47 }
const SQ_XR: [number, number] = [-2.2, 2.2]
const SQ_YR: [number, number] = [0, 4.6]
const RT_XR: [number, number] = [0, 9]
const RT_YR: [number, number] = [0, 3.2]
/** The nudge drawn on 甲's axis, big enough to see; its images are drawn along the tangents (×2, ×1, ×0.25). */
const DRAW_NUDGE = 0.5

function ChapterThree({ t, b, view, still }: Scene) {
  if (t < b.layers - 0.6 || t > b.general + 1.2) return null
  const panelsOut = 1 - enter(t, b.general - 0.3, 0.6)
  // the three panels: their frames first, each layer drawn in as it is named
  const frames = enter(t, b.layers + 0.2, 0.5) * panelsOut
  const drawSq = move(t, b.sq - 0.3, 0.9, false)
  const pSum = enter(t, b.add - 0.2, 0.5) * panelsOut
  const drawRt = move(t, b.root - 0.3, 0.9, false)
  const formula = during(t, b.layerWord - 0.3, b.composite - 0.3) * panelsOut
  // the point's two numbers fly off the map into the squares' titles
  const P = P3(view, world(A, B))
  const flyIn = move(t, b.layers - 0.2, 1.3, still)
  // camera: into the root's panel for 「要当心」, back out for 乙's path
  const cam = camera(
    t,
    [
      { t: 0, x: 50, y: 28.125, zoom: 1 },
      { t: b.careful - 0.1, x: 79.5, y: 32, zoom: 1.35, dur: 1.0 },
      { t: b.yi - 0.4, x: 50, y: 28.125, zoom: 1, dur: 1.0 },
    ],
    still,
  )
  const care = during(t, b.careful - 0.1, b.yi - 0.5)
  // the rest of the panels stay hidden until the camera is back out, or they would hang off the stage
  const rest = 1 - during(t, b.careful - 0.1, b.yi + 0.5)
  const ghost = enter(t, b.notOne - 0.3, 0.4) * care
  // whose path: 甲 through chapter 3, 乙 from 「乙走的是另一条路」
  const yiPath = enter(t, b.path - 0.3, 0.5)
  const jaO = 1 - 0.75 * yiPath
  const yiO = 1 - 0.75 * enter(t, b.nudgeJia - 0.2, 0.4) * (1 - yiPath)
  // the nudge's bars
  const n1 = move(t, b.nudgeJia, 0.6, false)
  const n2 = move(t, b.x2 - 0.5, 0.8, false)
  const n3 = move(t, b.x1 - 0.4, 0.8, false)
  const n4 = move(t, b.quarter - 0.6, 0.8, false)
  const nOut = (1 - enter(t, b.rule - 0.2, 0.5)) * (1 - yiPath)
  // the factors and their products
  const f1 = enter(t, b.x2, 0.3)
  const f2 = enter(t, b.x1, 0.3)
  const f3 = enter(t, b.quarter, 0.3)
  const fly = move(t, b.mulUp - 0.1, 0.9, still)
  const factorsJ = (1 - enter(t, b.times - 0.1, 0.2)) * (1 - yiPath)
  const prodJ = enter(t, b.times - 0.1, 0.3) * panelsOut * (1 - yiPath)
  const yf = [enter(t, b.y1 - 0.2, 0.3), enter(t, b.y2 - 0.2, 0.3), enter(t, b.y3 - 0.2, 0.3)]
  const prodY = enter(t, b.yOne - 0.2, 0.3) * panelsOut
  const sxJ = (v: number) => SQ_J.x0 + ((v - SQ_XR[0]) / (SQ_XR[1] - SQ_XR[0])) * (SQ_J.x1 - SQ_J.x0)
  const syJ = (v: number) => SQ_J.y1 - ((v - SQ_YR[0]) / (SQ_YR[1] - SQ_YR[0])) * (SQ_J.y1 - SQ_J.y0)
  const sxR = (v: number) => RT.x0 + ((v - RT_XR[0]) / (RT_XR[1] - RT_XR[0])) * (RT.x1 - RT.x0)
  const syR = (v: number) => RT.y1 - ((v - RT_YR[0]) / (RT_YR[1] - RT_YR[0])) * (RT.y1 - RT.y0)
  const dS = DRAW_NUDGE * P0.平方甲
  const dF = dS * P0.加s * P0.开根号
  const sqMid = (box: GBox) => (box.x0 + box.x1) / 2
  const chipJ = { x: lerp(P[0], SQ_J.x0, flyIn), y: lerp(P[1], SQ_J.y0 - 1.9, flyIn) }
  const chipY = { x: lerp(P[0], SQ_Y.x0, flyIn), y: lerp(P[1] + 3, SQ_Y.y0 - 1.9, flyIn) }
  return (
    <>
      {/* the formula, splitting into layers; the two terms (on the stage, not in the camera's world: 链式法则 stays up while the camera pushes in) */}
      <T x={50} y={8.5} size={3.4} weight={600} o={formula}>
        f = √(1 + <span style={{ color: JIA_C }}>甲</span>² + 2 × <span style={{ color: YI_C }}>乙</span>²)
      </T>
      <Term x={50} y={8} word="复合函数" gloss="一层的输出，是下一层的输入" size={3.4} o={during(t, b.composite, b.rule - 0.3) * panelsOut} scale={lerp(1.15, 1, spring(t, b.composite))} />
      <Term x={50} y={8} word="链式法则" gloss="各层都求得出斜率时：斜率 = 各层斜率相乘" size={3.4} color={SLOPE_C} o={during(t, b.chain, b.careful + 0.3) * panelsOut} scale={lerp(1.15, 1, spring(t, b.chain))} />
      <World cam={cam}>
        {/* layer 1: the two squares */}
        <Graph box={SQ_J} xr={SQ_XR} yr={SQ_YR} fn={(x) => x * x} at={A} slope={P0.平方甲} color={MUTED} o={frames * jaO * rest} draw={drawSq} dot={drawSq} tan={enter(t, b.x2 - 0.6, 0.4) * (1 - yiPath)} />
        <Graph box={SQ_Y} xr={SQ_XR} yr={SQ_YR} fn={(x) => x * x} at={B} slope={P0.平方乙} color={MUTED} o={frames * yiO * rest} draw={drawSq} dot={drawSq} tan={yf[0]} />
        <T x={chipJ.x} y={chipJ.y} size={2.4} weight={600} color={JIA_C} anchor="start" o={enter(t, b.layers - 0.3, 0.3) * jaO * rest * panelsOut}>
          甲 = {num(A)}
        </T>
        <T x={chipY.x} y={chipY.y} size={2.4} weight={600} color={YI_C} anchor="start" o={enter(t, b.layers - 0.3, 0.3) * yiO * rest * panelsOut}>
          乙 = {num(B)}
        </T>
        <T x={SQ_J.x0 + 7.2} y={SQ_J.y0 - 1.9} size={2.4} weight={600} color={JIA_C} anchor="start" o={enter(t, b.sq, 0.4) * jaO * rest * panelsOut}>
          → 平方 → s = {num(L0.s)}
        </T>
        <T x={SQ_Y.x0 + 7.2} y={SQ_Y.y0 - 1.9} size={2.4} weight={600} color={YI_C} anchor="start" o={enter(t, b.sq, 0.4) * yiO * rest * panelsOut}>
          → 平方 → t = {num(L0.t)}
        </T>
        {/* layer 2: the sum */}
        <Svg>
          <g opacity={rest}>
            <rect x={SUM.x - SUM.w / 2} y={SUM.y - SUM.h / 2} width={SUM.w} height={SUM.h} rx={1} fill="var(--background)" stroke={pSum > 0.01 ? FG : BORDER} strokeWidth={0.22} opacity={Math.max(frames * 0.6, pSum)} />
            <Arrow x1={SQ_J.x1 + 1} y1={(SQ_J.y0 + SQ_J.y1) / 2} x2={SUM.x - SUM.w / 2 - 0.6} y2={SUM.y - 1.5} color={JIA_C} width={0.3} h={1.1} o={pSum * jaO * (0.5 + 0.5 * pulse(t, b.outIn, 1))} />
            <Arrow x1={SQ_Y.x1 + 1} y1={(SQ_Y.y0 + SQ_Y.y1) / 2} x2={SUM.x - SUM.w / 2 - 0.6} y2={SUM.y + 1.5} color={YI_C} width={0.3} h={1.1} o={pSum * yiO * (0.5 + 0.5 * pulse(t, b.outIn, 1))} />
            <Arrow x1={SUM.x + SUM.w / 2 + 0.6} y1={SUM.y} x2={RT.x0 - 0.8} y2={SUM.y} color={MUTED} width={0.3} h={1.1} o={enter(t, b.root - 0.2, 0.4) * panelsOut * (0.5 + 0.5 * pulse(t, b.outIn + 0.4, 1))} />
          </g>
        </Svg>
        <T x={SUM.x} y={SUM.y - 4.6} size={2.8} weight={600} o={pSum * rest} className="tabular">
          q = 1 + s + 2t
        </T>
        <T x={SUM.x} y={SUM.y - 1.2} size={2.4} color={MUTED} o={pSum * rest * enter(t, b.plus1, 0.4)} className="tabular">
          = 1 + {num(L0.s)} + 2 × {num(L0.t)}
        </T>
        <T x={SUM.x} y={SUM.y + 2} size={2.8} weight={600} o={pSum * rest * enter(t, b.plus1, 0.4)} className="tabular">
          = {num(L0.q)}
        </T>
        <T x={SUM.x} y={SUM.y + 12.6} size={2.4} color={SLOPE_C} o={pSum * rest * enter(t, b.x1 - 0.2, 0.4)} className="tabular">
          只动甲 ×{num(P0.加s)}，只动乙 ×{num(P0.加t)}
        </T>
        <T x={SUM.x} y={SUM.y - SUM.h / 2 - 2} size={2.4} color={MUTED} o={frames * rest}>
          加起来
        </T>
        {/* layer 3: the root */}
        <Graph box={RT} xr={RT_XR} yr={RT_YR} fn={(q) => Math.sqrt(Math.max(0, q))} at={L0.q} slope={P0.开根号} color={MUTED} o={frames} draw={drawRt} dot={drawRt} tan={Math.max(enter(t, b.quarter - 0.6, 0.4), yf[2], care)} tanHalf={2.4}>
          {(sx, sy) => (
            <g opacity={ghost}>
              {/* the slip: the slope at 甲's own value 1 */}
              <path d={`M${fx(sx(1 - 1.2))} ${fx(sy(1 - ROOT_AT_ONE * 1.2))}L${fx(sx(1 + 1.2))} ${fx(sy(1 + ROOT_AT_ONE * 1.2))}`} stroke={BAD} strokeWidth={0.35} strokeDasharray="0.7 0.5" />
              <circle cx={sx(1)} cy={sy(1)} r={0.7} fill={BAD} />
              <path d={`M${fx(sx(1) - 1.3)} ${fx(sy(1) - 1.3)}L${fx(sx(1) + 1.3)} ${fx(sy(1) + 1.3)}M${fx(sx(1) - 1.3)} ${fx(sy(1) + 1.3)}L${fx(sx(1) + 1.3)} ${fx(sy(1) - 1.3)}`} stroke={BAD} strokeWidth={0.3} />
            </g>
          )}
        </Graph>
        <T x={RT.x0} y={RT.y0 - 1.9} size={2.4} weight={600} anchor="start" o={enter(t, b.root, 0.4) * rest * panelsOut} className="tabular">
          开根号：√{num(L0.q)} = {num(L0.f)}
        </T>
        <T x={sxR(L0.q) + 1.6} y={syR(L0.f) + 3.4} size={2.6} weight={600} color={SLOPE_C} anchor="start" o={enter(t, b.received, 0.4) * care} className="tabular">
          收到 {num(L0.q)}：斜率 {num(P0.开根号)}
        </T>
        <T x={sxR(1) + 2.2} y={syR(1) + 2.4} size={2.6} weight={600} color={BAD} anchor="start" o={ghost} className="tabular">
          不是甲的 {num(A)}：那里斜率 {num(ROOT_AT_ONE)}
        </T>
        {/* the nudge: a bar on 甲's axis, its image up the square's tangent (×2), through the sum (×1), down the root's (×0.25) */}
        <Svg>
          <g opacity={nOut}>
            {n1 > 0 && <path d={`M${fx(sxJ(A))} ${fx(SQ_J.y1)}H${fx(sxJ(A + DRAW_NUDGE * n1))}`} stroke={NUDGE_C} strokeWidth={1.1} />}
            {n2 > 0 && <path d={`M${fx(SQ_J.x0)} ${fx(syJ(L0.s))}V${fx(syJ(L0.s + dS * n2))}`} stroke={NUDGE_C} strokeWidth={1.1} />}
            <path d={`M${fx(sxJ(A + DRAW_NUDGE))} ${fx(SQ_J.y1)}V${fx(syJ(L0.s + dS))}H${fx(SQ_J.x0)}`} fill="none" stroke={NUDGE_C} strokeWidth={0.18} strokeDasharray="0.5 0.5" opacity={n2} />
            {n3 > 0 && <path d={`M${fx(sxR(L0.q))} ${fx(RT.y1)}H${fx(sxR(L0.q + dS * P0.加s * n3))}`} stroke={NUDGE_C} strokeWidth={1.1} />}
            {n4 > 0 && <path d={`M${fx(RT.x0)} ${fx(syR(L0.f))}V${fx(syR(L0.f + dF * n4))}`} stroke={NUDGE_C} strokeWidth={1.1} />}
            <path d={`M${fx(sxR(L0.q + dS))} ${fx(RT.y1)}V${fx(syR(L0.f + dF))}H${fx(RT.x0)}`} fill="none" stroke={NUDGE_C} strokeWidth={0.18} strokeDasharray="0.5 0.5" opacity={n4} />
          </g>
        </Svg>
        <T x={sqMid(SQ_J)} y={SQ_J.y0 + 3} size={2.6} weight={600} color={NUDGE_C} o={nOut * during(t, b.nudgeJia, b.x2 - 0.3)}>
          拧一点点
        </T>
        <T x={50} y={52.4} size={2.4} color={MUTED} o={nOut * during(t, b.nudgeJia, b.mulUp - 0.1, 0.4, 0.3)}>
          示意：沿切线估算，变化画大了
        </T>
        {/* the factors, by their layers, then flying down into the product */}
        <Factor x={lerp(sqMid(SQ_J), 34, fly)} y={lerp(SQ_J.y0 + 3, 52, fly)} o={f1 * factorsJ} text={`×${num(P0.平方甲)}`} />
        <Factor x={lerp(SUM.x, 42, fly)} y={lerp(SUM.y + 9.4, 52, fly)} o={f2 * factorsJ} text={`×${num(P0.加s)}`} />
        <Factor x={lerp(RT.x0 + 8, 52, fly)} y={lerp(RT.y0 + 4, 52, fly)} o={f3 * factorsJ} text={`×${num(P0.开根号)}`} />
        <T x={50} y={52} size={3.2} weight={600} o={prodJ * rest} scale={lerp(1.2, 1, spring(t, b.half2))} className="tabular">
          甲：{FILM_NUMBERS.products.甲.replace(/= .*$/, "= ")}
          <span style={{ color: JIA_C }}>{FILM_NUMBERS.partials.甲}</span>
          <span style={{ color: MUTED, fontWeight: 400, fontSize: "0.8em", marginLeft: "0.8em", opacity: enter(t, b.match - 0.2, 0.4) }}>= 第一章切出来的甲的偏导</span>
        </T>
        {/* 乙's path */}
        <Factor x={sqMid(SQ_Y)} y={SQ_Y.y0 + 3} o={yf[0] * panelsOut} text={`×${num(P0.平方乙)}`} />
        <Factor x={SUM.x} y={SUM.y + 9.4} o={yf[1] * panelsOut} text={`×${num(P0.加t)}`} />
        <Factor x={RT.x0 + 8} y={RT.y0 + 4} o={yf[2] * panelsOut} text={`×${num(P0.开根号)}`} />
        <T x={50} y={52} size={3.2} weight={600} o={prodY} scale={lerp(1.2, 1, spring(t, b.yOne))} className="tabular">
          乙：{FILM_NUMBERS.products.乙.replace(/= .*$/, "= ")}
          <span style={{ color: YI_C }}>{FILM_NUMBERS.partials.乙}</span>
        </T>
      </World>
      <T x={50} y={51.5} size={2.8} weight={600} color={SLOPE_C} o={during(t, b.careful, b.yi - 0.5)}>
        每一层的斜率，取在这一层收到的数上
      </T>
    </>
  )
}

function Factor({ x, y, o, text }: { x: number; y: number; o: number; text: string }) {
  if (o <= 0.002) return null
  return (
    <T x={x} y={y} size={3} weight={600} color={SLOPE_C} o={o} className="tabular">
      {text}
    </T>
  )
}

// ── 4: roads, long chains, the check ─────────────────────────────────────────
function ChapterFour({ t, b, still }: Scene) {
  if (t < b.general - 0.6 || t > b.todo1 + 0.6) return null
  const out = 1 - enter(t, b.todo1 - 0.3, 0.5)
  // after the panels have gone (they leave from 「旋钮再多」)
  const sketch = during(t, b.moreKnobs + 0.35, b.deep - 0.3) * out
  const rows = during(t, b.deep - 0.1, b.checkQ - 0.3) * out
  const check = enter(t, b.checkQ - 0.2, 0.6) * out
  return (
    <>
      <Roads t={t} b={b} o={sketch} />
      <LongRows t={t} b={b} o={rows} still={still} />
      <Check t={t} b={b} o={check} />
    </>
  )
}

/** Which knobs feed which first-layer boxes, and which first-layer boxes feed which second-layer boxes (index pairs). */
const EDGES_1: [number, number][] = [[0, 0], [0, 2], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [4, 1], [4, 2]]
const EDGES_2: [number, number][] = [[0, 0], [1, 1], [2, 0], [2, 1]]

/** 顺着旋钮通到输出的路: knobs, two layers, the output (a sketch); one knob's road, then a second road from it. */
function Roads({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const knobs = [14, 22, 30, 38, 46].map((y) => ({ x: 14, y }))
  const l1 = [17, 30, 43].map((y) => ({ x: 38, y }))
  const l2 = [21, 39].map((y) => ({ x: 62, y }))
  const outP = { x: 84, y: 30 }
  const road1 = [knobs[1], l1[0], l2[0], outP]
  const road2 = [knobs[1], l1[1], l2[1], outP]
  const r1 = enter(t, b.road - 0.2, 0.6)
  const r2 = enter(t, b.sum - 0.3, 0.6)
  const seg = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("")
  return (
    <>
      <Svg>
        <g opacity={o}>
          {/* the lit knob (index 1) has exactly two roads; the other knobs connect elsewhere */}
          {EDGES_1.map(([i, j]) => (
            <path key={`a${i}-${j}`} d={`M${knobs[i].x} ${knobs[i].y}L${l1[j].x} ${l1[j].y}`} stroke={BORDER} strokeWidth={0.15} />
          ))}
          {EDGES_2.map(([i, j]) => (
            <path key={`b${i}-${j}`} d={`M${l1[i].x} ${l1[i].y}L${l2[j].x} ${l2[j].y}`} stroke={BORDER} strokeWidth={0.15} />
          ))}
          {l2.map((k) => (
            <path key={`c${k.y}`} d={`M${k.x} ${k.y}L${outP.x} ${outP.y}`} stroke={BORDER} strokeWidth={0.15} />
          ))}
          <path d={seg(road1)} fill="none" stroke={SLOPE_C} strokeWidth={0.6} opacity={r1} />
          <path d={seg(road2)} fill="none" stroke={GRAD_C} strokeWidth={0.6} opacity={r2} />
          {[...l1, ...l2].map((m) => (
            <rect key={`${m.x}-${m.y}`} x={m.x - 3} y={m.y - 2.4} width={6} height={4.8} rx={0.7} fill="var(--background)" stroke={FG} strokeWidth={0.2} />
          ))}
          <circle cx={outP.x} cy={outP.y} r={2.2} fill="var(--background)" stroke={F_C} strokeWidth={0.3} />
        </g>
      </Svg>
      {knobs.map((k, i) => (
        <Knob key={i} x={k.x} y={k.y} r={1.9} a={0} o={o} color={i === 1 ? FG : MUTED} />
      ))}
      <T x={outP.x} y={outP.y} size={2.6} weight={600} color={F_C} o={o}>
        f
      </T>
      <T x={14} y={51} size={2.4} color={MUTED} o={o}>
        旋钮
      </T>
      <T x={50} y={51} size={2.4} color={MUTED} o={o}>
        一层又一层（示意）
      </T>
      <T x={50} y={8.5} size={2.8} weight={600} color={SLOPE_C} o={o * r1}>
        一条路：把路上的斜率乘起来（示意）
      </T>
      <T x={70} y={45} size={2.6} weight={600} color={GRAD_C} o={o * r2}>
        同一个旋钮的两条路：各乘各的，再加起来
      </T>
    </>
  )
}

/** 二十层: a row of layers with slope 0.5 and a row with slope 2, lighting up fast, with the running product. */
function LongRows({ t, b, o, still }: { t: number; b: Beats; o: number; still: boolean }) {
  if (o <= 0.002) return null
  const n = LONG.n
  const w = 4.2
  const x0 = 50 - (n * w) / 2 + w / 2
  const fill = (at: number) => (still ? (t >= at + 1 ? n : 0) : Math.floor(clamp01((t - at) / 2.2) * n + 1e-9))
  const k1 = Math.min(n, fill(b.twenty - 0.2))
  const k2 = Math.min(n, fill(b.huge - 2.0))
  const r2 = enter(t, b.huge - 2.3, 0.3)
  const v1 = chainSlope(LONG.small, k1)
  const v2 = chainSlope(LONG.big, k2)
  const wan = (v: number) => (v >= 10000 ? `约 ${Math.round(v / 10000)} 万` : String(v))
  const dec = (v: number) => v.toFixed(8).replace(/0+$/, "").replace(/\.$/, "")
  const box = (i: number, y: number, on: boolean, op: number) => (
    <rect key={`${y}-${i}`} x={x0 + i * w - w / 2 + 0.3} y={y} width={w - 0.6} height={4} rx={0.5} fill={on ? SLOPE_C : "var(--background)"} fillOpacity={on ? 0.25 : 1} stroke={on ? SLOPE_C : BORDER} strokeWidth={0.2} opacity={op} />
  )
  return (
    <>
      <Svg>
        <g opacity={o}>
          {Array.from({ length: n }, (_, i) => box(i, 12.5, i < k1, 1))}
          {Array.from({ length: n }, (_, i) => box(i, 35.5, i < k2, r2))}
        </g>
      </Svg>
      <T x={50} y={9} size={2.6} color={MUTED} o={o}>
        假设 {LONG.n} 层，每层的斜率都是 {num(LONG.small)}
      </T>
      <T x={50} y={21} size={3.6} weight={600} o={o} className="tabular">
        {k1 < n ? `已乘 ${k1} / ${n} 层` : `${n} 层乘出来约 ${dec(v1)}`}
      </T>
      <T x={50} y={25.6} size={2.8} weight={600} color={GRAD_C} o={o * enter(t, b.tiny, 0.4) * (k1 >= n ? 1 : 0)}>
        不到百万分之一
      </T>
      <T x={50} y={32} size={2.6} color={MUTED} o={o * r2}>
        假设 {LONG.n} 层，每层的斜率都是 {num(LONG.big)}
      </T>
      <T x={50} y={44} size={3.6} weight={600} o={o * r2} className="tabular">
        {k2 < n ? `已乘 ${k2} / ${n} 层` : `${n} 层乘出来${wan(v2)}`}
      </T>
      <T x={50} y={48.6} size={2.8} weight={600} color={GRAD_C} o={o * enter(t, b.huge + 0.2, 0.4) * (k2 >= n ? 1 : 0)}>
        超过一百万
      </T>
    </>
  )
}

/** The check: the cut along 甲 again; f before and after a nudge of 0.001, the change ÷ 0.001. */
function Check({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const box: GBox = { x0: 6, x1: 40, y0: 10, y1: 46 }
  const k = FILM_NUMBERS.nudge
  const rows = [
    { at: b.real, label: "拧之前", value: `f(1, 1) = ${k.f0}` },
    { at: b.milli, label: `拧大 ${k.h}`, value: `f(1.001, 1) ≈ ${k.f1}` },
    { at: b.diff, label: "变了", value: `≈ ${k.df}` },
    { at: b.divide, label: `再除以 ${k.h}`, value: `≈ ${k.measured}` },
  ]
  const one = during(t, b.oneKnob - 0.3, b.todo1 - 0.5)
  const lit = Math.floor(clamp01((t - b.oneKnob) / 1.6) * 5.999)
  return (
    <>
      <Graph box={box} xr={[A - 1.5, A + 1.5]} yr={[L0.f - 1.5, L0.f + 1.5]} fn={cutJia} at={A} slope={P0.d甲} color={JIA_C} o={o} tan={enter(t, b.approx - 0.2, 0.4)} />
      <T x={box.x0 + 1} y={box.y0 + 2.4} size={2.4} color={JIA_C} anchor="start" o={o}>
        乙不动，只拧甲
      </T>
      <T x={box.x1 - 1} y={box.y1 - 2.4} size={2.4} color={SLOPE_C} anchor="end" o={o * enter(t, b.approx - 0.2, 0.4)} className="tabular">
        切线斜率 {FILM_NUMBERS.partials.甲}
      </T>
      {rows.map((r, i) => (
        <React.Fragment key={i}>
          <T x={45} y={13 + i * 6.4} size={2.6} color={MUTED} anchor="start" o={o * enter(t, r.at - 0.2, 0.4) * (1 - one)}>
            {r.label}
          </T>
          <T x={96} y={13 + i * 6.4} size={2.8} weight={600} color={i === 3 ? NUDGE_C : FG} anchor="end" o={o * enter(t, r.at, 0.4) * (1 - one)} className="tabular">
            {r.value}
          </T>
        </React.Fragment>
      ))}
      <T x={72} y={40} size={3} weight={600} o={o * enter(t, b.almost - 0.4, 0.4) * (1 - one)} className="tabular">
        乘出来的：<span style={{ color: JIA_C }}>{FILM_NUMBERS.partials.甲}</span>
      </T>
      <T x={72} y={45} size={2.6} color={MUTED} o={o * enter(t, b.almost, 0.4) * (1 - one)}>
        几乎一样
      </T>
      {Array.from({ length: 6 }, (_, i) => (
        <Knob key={i} x={55 + i * 6} y={22} r={2.2} a={i === lit ? Math.sin(t * 3) * 0.6 : 0} o={o * one} color={i === lit ? JIA_C : MUTED} grey={i === lit ? 0 : 1} />
      ))}
      <T x={70} y={30} size={2.8} weight={600} o={o * one}>
        每试一次，只核对一个旋钮
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ────────────────────────────────────────────────────────
const MINI: View3 = { yaw: 0, pitch: Math.PI / 2, scale: 6.2, cx: 20, cy: 20.5 }
const MINI_SQ: GBox = { x0: 5, x1: 15, y0: 37, y1: 48 }
const MINI_RT: GBox = { x0: 25, x1: 35, y0: 37, y1: 48 }

function ChapterFive({ t, b }: Scene) {
  if (t < b.todo1 - 0.6) return null
  const card = enter(t, b.todo1 - 0.2, 0.6)
  const one = card * enter(t, b.labs, 0.5)
  const two = card * enter(t, b.labs + 0.6, 0.5)
  const d = Math.max(0, t - b.turn) * 40
  const [ux, uy] = unit(d)
  const P = P3(MINI, [A, B, 0])
  const G = P3(MINI, [A + P0.d甲, B + P0.d乙, 0])
  const D = P3(MINI, [A + ux, B + uy, 0])
  return (
    <>
      <Svg>
        <g opacity={one}>
          {LEVELS.slice(0, 3).map((L) => (
            <path key={L} d={pathOf(MINI, contour(L, 120).map(([a, c]) => [a, c, 0] as Vec3))} fill="none" stroke={F_C} strokeWidth={0.2} opacity={L === L0.f ? 0.95 : 0.5} />
          ))}
          <Arrow x1={P[0]} y1={P[1]} x2={G[0]} y2={G[1]} color={GRAD_C} width={0.55} h={1.5} />
          <Arrow x1={P[0]} y1={P[1]} x2={D[0]} y2={D[1]} color={DIR_C} width={0.45} h={1.3} o={enter(t, b.turn - 0.2, 0.4)} />
          <circle cx={P[0]} cy={P[1]} r={0.65} fill={FG} />
        </g>
      </Svg>
      <Graph box={MINI_SQ} xr={SQ_XR} yr={SQ_YR} fn={(x) => x * x} at={A} slope={P0.平方甲} color={MUTED} o={two} tan={enter(t, b.slopes - 0.2, 0.4)} tanHalf={0.8} />
      <Graph box={MINI_RT} xr={RT_XR} yr={RT_YR} fn={(q) => Math.sqrt(Math.max(0, q))} at={L0.q} slope={P0.开根号} color={MUTED} o={two} tan={enter(t, b.slopes - 0.2, 0.4)} tanHalf={2.4} />
      <Svg>
        <g opacity={two}>
          <rect x={17} y={40} width={6} height={5} rx={0.6} fill="var(--background)" stroke={FG} strokeWidth={0.2} />
          <path d="M15.4 42.5H16.6M23.4 42.5H24.6" stroke={MUTED} strokeWidth={0.25} />
        </g>
      </Svg>
      <T x={40} y={9} size={3} weight={600} anchor="start" o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={44} y={14.5} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.turn - 0.1, 0.4)}>
        换方向，盯住两个斜率是否一直一样：
      </T>
      <T x={44} y={19} size={2.6} anchor="start" o={card * enter(t, b.measured - 0.1, 0.4)}>
        <span style={{ color: DIR_C }}>顺着方向测出来的</span>
      </T>
      <T x={44} y={23.2} size={2.6} anchor="start" o={card * enter(t, b.byDot - 0.1, 0.4)}>
        <span style={{ color: GRAD_C }}>梯度和方向的点积</span>
      </T>
      <T x={40} y={33} size={3} weight={600} anchor="start" o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={44} y={37.6} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.fwd - 0.1, 0.4)}>
        正着算一遍 → 每一层的斜率
      </T>
      <T x={44} y={41.2} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.paths - 0.1, 0.4)}>
        → 甲、乙各乘各的 → 排成梯度
      </T>
      <T x={44} y={44.8} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.verify - 0.1, 0.4)}>
        → 拧一点点核对
      </T>
      <T x={44} y={49.5} size={2.8} weight={600} anchor="start" color={SLOPE_C} o={card * enter(t, b.watch - 0.2, 0.4)}>
        盯住：每一层的斜率，取在哪个数上
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "偏导、梯度与链式法则",
  audio,
  timing,
  // the three layers with 甲's nudge gone through them, the product landed
  poster: timing.beats.match + 0.5,
  Stage,
  chapters: CHAPTERS,
}

export default function ChainRuleFilm() {
  return <LessonFilm film={film} />
}
