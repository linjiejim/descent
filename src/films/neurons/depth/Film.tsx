import * as React from "react"
import { trace } from "@/lab/colors"
import { DATA, GOALS, dataset, layersOf, maxPiecesOneLayer, montufarPieces, picture, trainFull } from "@/widgets/neurons/depth"
import { SWEEP_RESULTS, SWEEP_SEEDS } from "@/widgets/neurons/depth-sweeps"
import { depthNumbers } from "@/widgets/neurons/DepthNumbers"
import { LAB_TITLE as LAB1 } from "@/widgets/neurons/DepthLab"
import { LAB_TITLE as LAB2 } from "@/widgets/neurons/FoldLab"
import { foldNet, pieces as pieces1, sample, wideNet } from "@/widgets/neurons/fold"
import { CLASS_C, CREASE_C } from "@/widgets/neurons/plane"
import { partition, type Layer, type Piece, type Pt } from "@/widgets/neurons/regions"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, pulse, spring, type LessonFilmDef, type StageProps, type Vec3, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 宽度与深度, five chapters. The networks are the course engine's MLPs trained on the experiment's 月牙 points
 * (depth.ts trainFull). The creases and facets come from geometrically partitioning the input (regions.ts).
 *
 * 1 一个神经元，一道折痕
 *   three boxes 乘矩阵、加偏置 slide together into one (只等于一层) → a question → 加权求和 written out (two coordinates, each
 *   times a weight, plus a bias) → the ReLU graph: it is the side view of one
 *   neuron's output over the plane (the first-layer neuron of the 1×6 network whose crease runs nearest the middle),
 *   so its kink is the crease seen end-on; 小于零 lights the flat half, 原样输出 the ramp → the camera swings round
 *   (air): the curve opens into the sheet, flat on the floor on one side, rising on the other → the seam lights up
 *   purple: 折痕 (Term).
 * 2 宽度：一层多几道折痕        carried by the crease: the camera tilts down to the top view, the line stays
 *   the other five first-layer creases come in one by one, each its own direction (宽度, Term) → the camera tilts up
 *   again and the output surface rises neuron by neuron (加起来, 叠在一起): a creased sheet of flat facets → the
 *   facets flash (一块一块), one fills (平平的斜面), all tint (拼起来) → down to the top view, the 200 points and the
 *   boundary, straight inside every piece, its corners on the creases → the moons go, ten creases of a 1×10 network
 *   set tangent to one circle (no three through a point) draw in; 1 + 10 + 45 = 56 lands.
 * 3 深度：把空间折起来          a fade, and a different network (told so on screen: 另一个网络): the trained 2×6
 *   network's top view on the left, a layer diagram
 *   on the right grows a second hidden column (加深, 深度 Term) → its second-layer creases draw in amber, bent → one
 *   is lit, its corners pulse on the purple ones (拐弯) → the plane goes; a strip of paper: two neurons fold it in half
 *   (air), two dots meet → a mark on the folded strip, unfolded it is on both halves → above the strip the graph: the
 *   tent, folded again and again (2, 4, 8, 16 pieces, each fold is the mirror map: reflect at ½, stretch) → under it,
 *   one layer of 8 (9 pieces), the lab's colours.
 * 4 上限不是常态                carried by the two graphs, which shrink into the corner and fade under a chart
 *   most pieces for N neurons on two inputs, log scale: one layer (exact) and N/8 layers of 8 (Montúfar's
 *   construction, at least) → the N = 32 ends: 529, 15 万 → the deep curve goes dashed (特意搭出来的) and the 2019 card
 *   comes in → the chart gives way to one smooth curve and one-layer fits of 3, 6, 24 pieces → a 32-piece saw: 10
 *   neurons deep (5 layers; the page's 押数 asks for 6), at least 31 in one layer → 起点 (Term) → two rows of 20 starts, filled where every point came out
 *   right: 10 and 0 (the seed sweep, depth-sweeps.ts).
 * 5 接下来动手做什么            (fade, a chapter change) the closing card: the two experiments by their titles on the
 *   page, the two goals' budgets, what to watch in each, with the 1-layer and 2-layer pictures side by side and the two
 *   fold graphs (3 layers of 2 against one layer of 6: the same 6 neurons, 8 and 7 pieces).
 *
 * Every number on screen comes from the widgets' code (depth.ts, fold.ts, DepthNumbers.tsx, depth-sweeps.ts);
 * film.test.ts checks the ones the narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ─────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const C1 = CREASE_C[0] // first layer, width
const C2 = CREASE_C[1] // later layers, depth
const GOOD = trace.good

// ── the networks and numbers: all computed ────────────────────────────────────
const MOONS = dataset("moons")
/** The 1×6 network of chapter 2 (and its first neuron in chapter 1), and the 2×6 one of chapter 3. */
export const NET1 = { width: 6, depth: 1, seed: 11 } as const
export const NET2 = { width: 6, depth: 2, seed: 2 } as const
const RUN1 = trainFull("moons", NET1.width, NET1.depth, NET1.seed)
const RUN2 = trainFull("moons", NET2.width, NET2.depth, NET2.seed)
const L1 = layersOf(RUN1.net)
const P1 = picture(RUN1)
const P2 = picture(RUN2)
const NUM = depthNumbers()

/** NET2's second-layer creases; the one lit in chapter 3 (the most bits), and where its bits meet (its corners). */
const SECOND = P2.creases.filter((c) => c.layer === 1)
const LIT = (() => {
  const ns = [...new Set(SECOND.map((c) => c.neuron))]
  const n = (o: number) => SECOND.filter((c) => c.neuron === o).length
  return ns.reduce((best, o) => (n(o) > n(best) ? o : best), ns[0])
})()
const BENDS: Pt[] = (() => {
  const bits = SECOND.filter((c) => c.neuron === LIT)
  const out: Pt[] = []
  for (let i = 0; i < bits.length; i++)
    for (let j = i + 1; j < bits.length; j++)
      for (const p of [bits[i].a, bits[i].b])
        for (const q of [bits[j].a, bits[j].b]) {
          // a corner: the two bits meet here and point different ways
          const di = Math.atan2(bits[i].b[1] - bits[i].a[1], bits[i].b[0] - bits[i].a[0])
          const dj = Math.atan2(bits[j].b[1] - bits[j].a[1], bits[j].b[0] - bits[j].a[0])
          if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4 && Math.abs(Math.sin(di - dj)) > 0.02) out.push(p)
        }
  return out
})()

const BOX = MOONS.box
const CX = (BOX.x0 + BOX.x1) / 2
const CY = (BOX.y0 + BOX.y1) / 2
const HALF = (BOX.x1 - BOX.x0) / 2

const relu = (v: number) => (v > 0 ? v : 0)
/** First-layer neuron i of NET1: pre-activation at (x, y). */
const pre1 = (i: number, x: number, y: number) => L1[0].W[i * 2] * x + L1[0].W[i * 2 + 1] * y + L1[0].b[i]

/** The neuron of chapter 1: the one whose crease passes nearest the middle of the picture. */
const N0 = (() => {
  let best = 0
  let dist = Infinity
  for (let i = 0; i < NET1.width; i++) {
    const d = Math.abs(pre1(i, CX, CY)) / Math.hypot(L1[0].W[i * 2], L1[0].W[i * 2 + 1])
    if (d < dist) {
      dist = d
      best = i
    }
  }
  return best
})()
const A0 = [L1[0].W[N0 * 2], L1[0].W[N0 * 2 + 1]] as const
const A0N = Math.hypot(A0[0], A0[1])

/** The first-layer creases of NET1, each a full line across the box, in the order they come in (N0 first). */
const ORDER1 = [N0, ...Array.from({ length: NET1.width }, (_, i) => i).filter((i) => i !== N0)]

/** Ten creases tangent to one circle at evenly spread directions: lines in general position. */
export const TEN = { n: 10, r: 1, half: 7 } as const
const TEN_LAYERS: Layer[] = (() => {
  const W: number[] = []
  const b: number[] = []
  for (let i = 0; i < TEN.n; i++) {
    const th = ((i + 0.5) * Math.PI) / TEN.n
    W.push(Math.cos(th), Math.sin(th))
    b.push(-TEN.r)
  }
  return [
    { W, b, nIn: 2, nOut: TEN.n },
    { W: Array.from({ length: TEN.n }, () => 1), b: [0], nIn: TEN.n, nOut: 1 },
  ]
})()
const TEN_PART = partition(TEN_LAYERS, { x0: -TEN.half, x1: TEN.half, y0: -TEN.half, y1: TEN.half }, 1e-9)

/** The chapter 4 chart: most pieces for N neurons on two inputs, one layer against N/8 layers of 8. */
const CHART_N = [8, 16, 24, 32]
const CHART = CHART_N.map((n) => ({ n, flat: maxPiecesOneLayer(n), deep: montufarPieces(Array.from({ length: n / 8 }, () => 8)) }))

/** The seed sweep: every start of the two 16-neuron spiral networks, and whether it got every point right. */
const ROWS = [
  { key: "spirals:1x16", label: "一层 16 个", ok: SWEEP_RESULTS["spirals:1x16"].mistakes.map((m) => m === 0) },
  { key: "spirals:4x4", label: "4 层 × 4 个", ok: SWEEP_RESULTS["spirals:4x4"].mistakes.map((m) => m === 0) },
]

/** A smooth curve on [0, 1] and its one-layer ReLU fits: the broken line through `s + 1` evenly spaced points. */
const SMOOTH = (x: number) => 0.5 + 0.3 * Math.sin(2 * Math.PI * (1.15 * x + 0.1)) + 0.12 * Math.sin(2 * Math.PI * 2.6 * x)
const FITS = [3, 6, 24]
/** The largest gap between the curve and its fit with `segs` straight pieces, on a fine grid. */
const fitGap = (segs: number) => {
  let m = 0
  for (let i = 0; i <= 2000; i++) {
    const x = i / 2000
    const u = x * segs
    const k = Math.min(segs - 1, Math.floor(u))
    m = Math.max(m, Math.abs(SMOOTH(x) - lerp(SMOOTH(k / segs), SMOOTH((k + 1) / segs), u - k)))
  }
  return m
}

/** The saw of chapter 4: 5 layers of 2 (the page asks about 6, so the film gives 5). */
const SAW_LAYERS = 5

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  tenPieces: TEN_PART.pieces.length,
  tenMax: maxPiecesOneLayer(TEN.n),
  folds: [1, 2, 3, 4].map((k) => pieces1(foldNet(k)).length),
  wide8: pieces1(wideNet(8)).length,
  chart: CHART,
  seeds: SWEEP_SEEDS,
  rows: ROWS.map((r) => ({ key: r.key, ok: r.ok.filter(Boolean).length })),
  saw: { neurons: 2 * SAW_LAYERS, pieces: pieces1(foldNet(SAW_LAYERS)).length, oneLayerAtLeast: pieces1(foldNet(SAW_LAYERS)).length - 1 },
  wide6: pieces1(wideNet(6)).length,
  fold3: pieces1(foldNet(3)).length,
  bends: BENDS.length,
  fitGaps: FITS.map(fitGap),
  net1Creases: new Set(P1.creases.filter((c) => c.layer === 0).map((c) => c.neuron)).size,
  net2: { first: new Set(P2.creases.filter((c) => c.layer === 0).map((c) => c.neuron)).size, second: new Set(P2.creases.filter((c) => c.layer === 1).map((c) => c.neuron)).size },
  num: NUM,
}

// ── geometry helpers ──────────────────────────────────────────────────────────
const fx = (v: number) => v.toFixed(2)
const world = (x: number, y: number, z = 0): Vec3 => [x - CX, y - CY, z]
const xy = (v: View3, p: Vec3) => {
  const [x, y] = project(v, p)
  return [x, y] as const
}

/** Where a line a·p + d = 0 crosses the box: its two ends, or null. */
function lineInBox(a: number, b: number, d: number, box = BOX): [Pt, Pt] | null {
  const pts: Pt[] = []
  const push = (x: number, y: number) => {
    if (x >= box.x0 - 1e-9 && x <= box.x1 + 1e-9 && y >= box.y0 - 1e-9 && y <= box.y1 + 1e-9) pts.push([x, y])
  }
  if (Math.abs(b) > 1e-12) {
    push(box.x0, -(a * box.x0 + d) / b)
    push(box.x1, -(a * box.x1 + d) / b)
  }
  if (Math.abs(a) > 1e-12) {
    push(-(b * box.y0 + d) / a, box.y0)
    push(-(b * box.y1 + d) / a, box.y1)
  }
  if (pts.length < 2) return null
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1])
  return [pts[0], pts[pts.length - 1]]
}
const CREASE_LINES = ORDER1.map((i) => lineInBox(L1[0].W[i * 2], L1[0].W[i * 2 + 1], L1[0].b[i]))

// ── views ─────────────────────────────────────────────────────────────────────
/** Side view along neuron N0's crease: its output over the plane collapses to the ReLU graph. */
const YAW0 = Math.atan2(-A0[1] / A0N, A0[0] / A0N)
/** Chapter 1 looks at a square of the plane round N0's crease: across it (u) and along it (v), ±R0 each. */
const R0 = 1.5
const AH = [A0[0] / A0N, A0[1] / A0N] as const
const DH = [-AH[1], AH[0]] as const
const M0 = (() => {
  const d = pre1(N0, CX, CY) / A0N
  return [CX - d * AH[0], CY - d * AH[1]] as const
})()
const at0 = (u: number, v: number): Pt => [M0[0] + u * AH[0] + v * DH[0], M0[1] + u * AH[1] + v * DH[1]]
/** A view moved so world point `p` lands on stage point (x, y). */
function aim(v: Omit<View3, "cx" | "cy">, p: Vec3, x: number, y: number): View3 {
  const [sx, sy] = project({ ...v, cx: 0, cy: 0 }, p)
  return { ...v, cx: x - sx, cy: y - sy }
}
const KINK_AT: [number, number] = [46, 40]
/** Side view along N0's crease: its output over the square collapses to the ReLU graph, kink at KINK_AT. */
const SIDE_V = aim({ yaw: YAW0, pitch: 0, scale: 15 }, world(M0[0], M0[1]), KINK_AT[0], KINK_AT[1])
const V3A = aim({ yaw: YAW0 + 0.6, pitch: 0.55, scale: 12 }, world(M0[0], M0[1]), 50, 33)
/** Chapter 2's 3D view: turned so NET1's output mostly slopes left to right across the screen, the folds side on. */
const YAW1 = (() => {
  let gx = 0
  let gy = 0
  for (const p of P1.pieces) {
    let a = 0
    for (let k = 0; k < p.pts.length; k++) {
      const [x1, y1] = p.pts[k]
      const [x2, y2] = p.pts[(k + 1) % p.pts.length]
      a += x1 * y2 - x2 * y1
    }
    gx += p.gx * Math.abs(a)
    gy += p.gy * Math.abs(a)
  }
  return Math.atan2(-gy, gx)
})()
const V3: View3 = { yaw: YAW1, pitch: 0.75, scale: 8.2, cx: 50, cy: 27 }
const TOP: View3 = { yaw: 0, pitch: Math.PI / 2, scale: 10, cx: 50, cy: 29.5 }
const TOP_LEFT: View3 = { ...TOP, cx: 30 }

/** N0's output over the square: 0 on one side of the crease, rising with slope 1 on the other (height = relu(u)). */
const SHEET: Vec3[][] = (() => {
  const lines: Vec3[][] = []
  const n = 10
  const s = 60
  const w = (u: number, v: number): Vec3 => {
    const [x, y] = at0(u, v)
    return world(x, y, relu(u))
  }
  for (let i = 0; i <= n; i++) {
    const u = -R0 + (2 * R0 * i) / n
    lines.push(Array.from({ length: s + 1 }, (_, j) => w(u, -R0 + (2 * R0 * j) / s)))
  }
  for (let j = 0; j <= n; j++) {
    const v = -R0 + (2 * R0 * j) / n
    lines.push(Array.from({ length: s + 1 }, (_, i) => w(-R0 + (2 * R0 * i) / s, v)))
  }
  return lines
})()
const SEAM: [Pt, Pt] = [at0(0, -R0), at0(0, R0)]

/** NET1's output height, with neuron i's sheet scaled by alpha[i] (the surface rising neuron by neuron). */
const OUT_SCALE = (() => {
  let m = 0
  for (const p of P1.pieces) for (const [x, y] of p.pts) m = Math.max(m, Math.abs(p.gx * x + p.gy * y + p.c))
  return 1.8 / m
})()
function height1(x: number, y: number, alpha: number[]): number {
  let s = 0
  let mean = 0
  for (let k = 0; k < NET1.width; k++) {
    const i = ORDER1[k]
    s += alpha[k] * L1[1].W[i] * relu(pre1(i, x, y))
    mean += alpha[k] / NET1.width
  }
  return OUT_SCALE * (s + mean * L1[1].b[0])
}

/** The largest facet of NET1, for 「平平的斜面」. */
const BIG = (() => {
  let best = 0
  let area = -1
  P1.pieces.forEach((p, i) => {
    let s = 0
    for (let k = 0; k < p.pts.length; k++) {
      const [x1, y1] = p.pts[k]
      const [x2, y2] = p.pts[(k + 1) % p.pts.length]
      s += x1 * y2 - x2 * y1
    }
    if (Math.abs(s) > area) {
      area = Math.abs(s)
      best = i
    }
  })
  return best
})()

/** The graphs the film draws from the engine's own forward pass of the lab's networks. */
const sampled = (pts: [number, number][]) => (x: number) => {
  const u = clamp01(x) * (pts.length - 1)
  const i = Math.min(pts.length - 2, Math.floor(u))
  return lerp(pts[i][1], pts[i + 1][1], u - i)
}
const WIDE8 = sampled(sample(wideNet(8), 2049))
const WIDE6 = sampled(sample(wideNet(6), 2049))
const SAW = sampled(sample(foldNet(SAW_LAYERS), 4097))

// ── time helpers ──────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

/** The camera on the moons plane, chapters 1–3. */
function camera(t: number, b: Beats, still: boolean): View3 {
  let v = SIDE_V
  const open = move(t, b.everyPoint, 2.2, still)
  if (open > 0) v = lerpView(SIDE_V, V3A, open)
  const down = move(t, b.wide, 1.8, still)
  if (down > 0) v = lerpView(v, TOP, down)
  const up = move(t, b.addUp - 0.3, 1.6, still)
  if (up > 0) v = lerpView(TOP, V3, up)
  const flat = move(t, b.boundary - 0.4, 1.6, still)
  if (flat > 0) v = lerpView(V3, TOP, flat)
  return v
}

// ── small drawing parts ───────────────────────────────────────────────────────
function Line({ a, b, color, w = 0.35, o = 1, dash }: { a: readonly [number, number]; b: readonly [number, number]; color: string; w?: number; o?: number; dash?: string }) {
  if (o <= 0.002) return null
  return <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(b[0])} ${fx(b[1])}`} stroke={color} strokeWidth={w} opacity={o} strokeDasharray={dash} strokeLinecap="round" fill="none" />
}

function Dot({ x, y, r = 0.6, color, o = 1 }: { x: number; y: number; r?: number; color: string; o?: number }) {
  if (o <= 0.002) return null
  return <circle cx={fx(x)} cy={fx(y)} r={r} fill={color} stroke="var(--background)" strokeWidth={0.15} opacity={o} />
}

/** The box's floor, in any view. */
function Floor({ v, o }: { v: View3; o: number }) {
  if (o <= 0.002) return null
  const c = [world(BOX.x0, BOX.y0), world(BOX.x1, BOX.y0), world(BOX.x1, BOX.y1), world(BOX.x0, BOX.y1)].map((p) => xy(v, p))
  return <path d={`M${c.map(([x, y]) => `${fx(x)} ${fx(y)}`).join("L")}Z`} stroke="var(--border)" strokeWidth={0.2} fill="none" opacity={o} />
}

function poly(v: View3, pts: Vec3[]) {
  return `M${pts.map((p) => xy(v, p).map(fx).join(" ")).join("L")}Z`
}

// ── the stage ─────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  const v = camera(t, b, still)
  return (
    <>
      <ChapterOne t={t} b={b} still={still} v={v} />
      <ChapterTwo t={t} b={b} still={still} v={v} />
      <Ten t={t} b={b} o={during(t, b.count + 0.1, b.deep - 0.2, 0.5, 0.5)} />
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface SceneProps extends StageProps {
  v: View3
}

/** Where chapter 1's two labels go in the 3D view: under the flat half, above the ramp. */
const FLAT_LABEL = (() => {
  const pts = [at0(-R0, -R0), at0(-R0, R0), at0(0, -R0), at0(0, R0)].map((p) => xy(V3A, world(p[0], p[1], 0)))
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, Math.max(...pts.map((p) => p[1])) + 3.5] as const
})()
const RAMP_LABEL = (() => {
  const pts = [at0(R0, -R0), at0(R0, R0), at0(R0 / 2, -R0), at0(R0 / 2, R0)].map((p, i) => xy(V3A, world(p[0], p[1], i < 2 ? R0 : R0 / 2)))
  return [Math.min(68, Math.max(...pts.map((p) => p[0])) + 2), Math.min(...pts.map((p) => p[1])) + 2] as const
})()

// ── 1 一个神经元，一道折痕 ──────────────────────────────────────────────────────
function ChapterOne({ t, b, still, v }: SceneProps) {
  // three linear boxes slide into one
  const boxes = during(t, 0.3, b.sumdef - 0.2)
  const merge = move(t, b.oneLayer - 0.2, 0.9, still)
  const ask = during(t, b.what - 0.2, b.sumdef - 0.2)
  // 加权求和 written out, before the ReLU
  const sumO = during(t, b.sumdef, b.relu - 0.2, 0.4, 0.4)
  // the ReLU graph = the side view of the sheet; then the sheet in 3D, until the camera reaches the top in chapter 2
  const sheetO = during(t, b.relu, b.wide + 1.2, 0.6, 0.6)
  const side = 1 - clamp01((v.pitch - 0.02) / 0.3) // axes and labels only while seen from the side
  const axesO = sheetO * side * enter(t, b.reluWord - 0.4, 0.5)
  const kink = KINK_AT
  const sMin = -R0 * SIDE_V.scale
  const sMax = R0 * SIDE_V.scale
  const left = enter(t, b.below, 0.4) * side
  const right = enter(t, b.above, 0.4) * side
  const creaseLit = enter(t, b.line - 0.2, 0.5)
  const seam = SEAM
  return (
    <>
      {/* 叠多少层，都只等于一层 */}
      {boxes > 0.002 && (
        <>
          {[0, 1, 2].map((i) => {
            const x0 = 23 + i * 20
            const x = lerp(x0, 43, merge)
            return (
              <React.Fragment key={i}>
                <Svg>
                  <rect x={x} y={14} width={14} height={14} rx={1.2} fill="var(--background)" stroke={MUTED} strokeWidth={0.35} opacity={boxes * (i === 1 ? 1 : 1 - 0.6 * merge)} />
                  {i < 2 && <Line a={[x0 + 14.5, 21]} b={[x0 + 19.5, 21]} color={FAINT} w={0.3} o={boxes * (1 - merge)} />}
                </Svg>
                <T x={x + 7} y={19} size={2.6} color={MUTED} o={boxes * (1 - merge)}>
                  乘矩阵
                </T>
                <T x={x + 7} y={23} size={2.6} color={MUTED} o={boxes * (1 - merge)}>
                  加偏置
                </T>
              </React.Fragment>
            )
          })}
          <T x={50} y={21} size={3.4} weight={600} o={boxes * merge}>
            一层
          </T>
          <T x={50} y={33} size={3} color={MUTED} o={boxes * enter(t, b.noNonlin, 0.5)}>
            中间没有非线性：叠起来还是一层
          </T>
          <T x={50} y={43} size={4} weight={600} o={ask}>
            加上非线性，多了什么本事？
          </T>
        </>
      )}

      <T x={50} y={22} size={4} weight={600} o={sumO * enter(t, b.wsum - 0.2, 0.4)}>
        加权求和
      </T>
      <T x={50} y={30} size={3} color={MUTED} o={sumO}>
        横坐标 × 权重 + 纵坐标 × 权重 + 偏置
      </T>

      {/* the sheet: from the side it is the ReLU graph */}
      <Svg>
        {sheetO > 0.002 && (
          <g opacity={sheetO}>
            {SHEET.map((l, i) => (
              <path key={i} d={l.map((p, j) => `${j ? "L" : "M"}${xy(v, p).map(fx).join(" ")}`).join("")} stroke={MUTED} strokeWidth={side > 0.5 ? 0.45 : 0.14} fill="none" opacity={side > 0.5 ? 1 : 0.7} />
            ))}
          </g>
        )}
        <Line a={xy(v, world(...seam[0]))} b={xy(v, world(...seam[1]))} color={C1} w={0.6} o={sheetO * creaseLit} />
        {/* the graph's axes, side view only */}
        <Line a={[kink[0] + sMin - 2, kink[1]]} b={[kink[0] + sMax + 2, kink[1]]} color={FAINT} w={0.2} o={axesO} />
        <Line a={[kink[0], kink[1] + 3]} b={[kink[0], kink[1] - sMax - 2]} color={FAINT} w={0.2} o={axesO} />
        <Line a={[kink[0] + sMin, kink[1]]} b={[kink[0], kink[1]]} color={C1} w={0.7} o={axesO * left} />
        <Line a={[kink[0], kink[1]]} b={[kink[0] + sMax, kink[1] - sMax]} color={C1} w={0.7} o={axesO * right * enter(t, b.asIs, 0.4)} />
      </Svg>
      <T x={kink[0] + sMax + 2} y={kink[1] + 2.6} size={2.4} anchor="end" color={MUTED} o={axesO}>
        加权求和
      </T>
      <T x={kink[0] + 1} y={kink[1] - sMax - 3} size={2.4} anchor="start" color={MUTED} o={axesO}>
        输出
      </T>
      <Term x={72} y={14} word="ReLU" o={axesO * enter(t, b.reluWord, 0.4)} />
      <T x={kink[0] + sMin / 2} y={kink[1] - 3} size={2.6} color={C1} o={axesO * left}>
        小于零：输出 0
      </T>
      <T x={kink[0] + sMax * 0.55 + 2} y={kink[1] - sMax * 0.55 + 1} size={2.6} anchor="start" color={C1} o={axesO * right * enter(t, b.asIs, 0.4)}>
        大于零：原样输出
      </T>
      {/* in 3D: what is flat, what rises */}
      <T x={FLAT_LABEL[0]} y={FLAT_LABEL[1]} size={2.6} color={MUTED} o={during(t, b.flat, b.wide)}>
        这一半：输出 0，平铺在地上
      </T>
      <T x={RAMP_LABEL[0]} y={RAMP_LABEL[1]} size={2.6} anchor="start" color={MUTED} o={during(t, b.ramp, b.wide)}>
        这一半：斜着升起来
      </T>
      <Term x={84} y={40} word="折痕" gloss="加权求和 = 0 的直线" color={C1} o={during(t, b.creaseWord - 0.1, b.wide + 1.6)} />
    </>
  )
}

// ── 2 宽度：一层多几道折痕 ──────────────────────────────────────────────────────
/** Grid lines over the box, lifted to NET1's output with each neuron's sheet scaled by alpha. */
function surfaceGrid(alpha: number[]): Vec3[][] {
  const lines: Vec3[][] = []
  const n = 10
  const s = 80
  for (let i = 0; i <= n; i++) {
    const x = BOX.x0 + ((BOX.x1 - BOX.x0) * i) / n
    lines.push(Array.from({ length: s + 1 }, (_, j) => {
      const y = BOX.y0 + ((BOX.y1 - BOX.y0) * j) / s
      return world(x, y, height1(x, y, alpha))
    }))
  }
  for (let j = 0; j <= n; j++) {
    const y = BOX.y0 + ((BOX.y1 - BOX.y0) * j) / n
    lines.push(Array.from({ length: s + 1 }, (_, i) => {
      const x = BOX.x0 + ((BOX.x1 - BOX.x0) * i) / s
      return world(x, y, height1(x, y, alpha))
    }))
  }
  return lines
}

/** How lit a facet is, from its slope: flat facets pale, tilted ones darker, so the folds read. */
function shade(pts: Vec3[]): number {
  if (pts.length < 3) return 0
  const [a, b, c] = pts
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
  const len = Math.hypot(n[0], n[1], n[2]) || 1
  const nz = Math.abs(n[2]) / len
  const lx = (n[0] / len) * Math.sign(n[2] || 1)
  return clamp01(0.55 * (1 - nz) * 3 + 0.25 * lx)
}

function ChapterTwo({ t, b, still, v }: SceneProps) {
  const on = during(t, b.wide - 0.2, b.count + 0.3, 0.5, 0.5)
  if (on <= 0.002) return null
  // the creases come in one by one (N0's is already there)
  const lineAt = (k: number) => (k === 0 ? enter(t, b.wide + 0.3, 0.8) : enter(t, b.sideBySide + 0.4 + (k - 1) * 0.75, 0.5))
  // the surface rises neuron by neuron, then lies flat again as the camera looks straight down
  const alpha = ORDER1.map((_, k) => move(t, b.addUp + k * 0.42, 0.7, still))
  const up = move(t, b.addUp - 0.3, 1.6, still)
  const flat = move(t, b.boundary - 0.4, 1.6, still)
  const in3d = up * (1 - flat)
  const facetsFlash = pulse(t, b.cut, 1.4)
  const oneFacet = during(t, b.plane - 0.2, b.edge)
  const allTint = during(t, b.tiles - 0.2, b.edge + 0.6)
  const pointsO = enter(t, b.boundary + 0.6, 0.6)
  const edgeP = clamp01((t - b.boundary - 0.9) / 1.6)
  const cornersO = pulse(t, b.segment, 1.6)
  const lift = (p: Pt): Vec3 => world(p[0], p[1], height1(p[0], p[1], alpha))
  const facets = P1.pieces.map((p) => p.pts.map(lift))
  const grid = in3d > 0.01 ? surfaceGrid(alpha) : []
  return (
    <>
      <Svg>
        <g opacity={on}>
          <Floor v={v} o={1} />
          {/* facets: the flat pieces of the output, lifted and shaded by their slope */}
          {in3d > 0.01 &&
            facets.map((pts, i) => {
              const sh = shade(pts)
              const fill = (0.05 + 0.3 * sh) * in3d + (i === BIG ? oneFacet * 0.35 : 0) + allTint * 0.08 + facetsFlash * (i % 2 ? 0.2 : 0.06)
              return <path key={i} d={poly(v, pts)} fill={C1} fillOpacity={Math.min(0.7, fill)} stroke="none" />
            })}
          {grid.map((l, i) => (
            <path key={`g${i}`} d={l.map((p, j) => `${j ? "L" : "M"}${xy(v, p).map(fx).join(" ")}`).join("")} stroke={MUTED} strokeWidth={0.12} fill="none" opacity={0.75 * in3d} />
          ))}
          {/* the creases, on the surface */}
          {CREASE_LINES.map((seg, k) => {
            if (!seg) return null
            const pts = Array.from({ length: 41 }, (_, j) => lift([lerp(seg[0][0], seg[1][0], j / 40), lerp(seg[0][1], seg[1][1], j / 40)]))
            return <path key={k} d={pts.map((p, j) => `${j ? "L" : "M"}${xy(v, p).map(fx).join(" ")}`).join("")} stroke={C1} strokeWidth={0.5} fill="none" opacity={lineAt(k)} />
          })}
          {/* the points and the boundary, once flat */}
          {MOONS.points.map(([x, y], i) => {
            const [sx, sy] = xy(v, world(x, y))
            return <Dot key={i} x={sx} y={sy} r={0.5} color={CLASS_C[MOONS.labels[i]]} o={pointsO} />
          })}
          {BOUNDARY_BITS.map(([a, c], i) => {
            const p = clamp01(edgeP * BOUNDARY_BITS.length - i)
            if (p <= 0) return null
            const A = xy(v, world(...a))
            const C = xy(v, world(...c))
            return <Line key={i} a={A} b={[lerp(A[0], C[0], p), lerp(A[1], C[1], p)]} color={FG} w={0.55} o={pointsO} />
          })}
          {BOUNDARY_BITS.map(([a, c], i) => (
            <React.Fragment key={`c${i}`}>
              <Dot x={xy(v, world(...a))[0]} y={xy(v, world(...a))[1]} r={0.6} color={FG} o={cornersO * pointsO} />
              <Dot x={xy(v, world(...c))[0]} y={xy(v, world(...c))[1]} r={0.6} color={FG} o={cornersO * pointsO} />
            </React.Fragment>
          ))}
        </g>
      </Svg>
      <Term x={14} y={22} word="宽度" gloss="一层里神经元的个数" color={C1} o={during(t, b.widthWord - 0.1, b.sum)} />
      <T x={14} y={30} size={3} weight={600} color={C1} o={during(t, b.widthWord, b.sum)} className="tabular">
        这里是 {NET1.width}
      </T>
      <T x={96} y={20} size={2.6} anchor="end" color={MUTED} o={during(t, b.own, b.sum)}>
        方向各不相同
      </T>
      <T x={3} y={12} size={2.6} anchor="start" color={MUTED} o={during(t, b.stack, b.cut)}>
        一个一个加上去
      </T>
      <T x={96} y={12} size={2.8} anchor="end" color={C1} o={during(t, b.plane, b.edge)}>
        每一块：一个平面
      </T>
      <T x={3} y={44} size={2.6} anchor="start" color={MUTED} o={during(t, b.edge, b.segment)}>
        输出大于 0 归一类
      </T>
      <T x={3} y={48} size={2.4} anchor="start" color={MUTED} o={during(t, b.edge, b.segment)}>
        其余归另一类
      </T>
      <T x={3} y={44} size={2.6} anchor="start" color={MUTED} o={during(t, b.segment, b.count)}>
        穿过块时是直线
      </T>
      <T x={3} y={48} size={2.4} anchor="start" color={FAINT} o={during(t, b.segment, b.count)}>
        拐弯都在折痕上
      </T>
    </>
  )
}

/** The boundary of NET1, one straight bit per piece it crosses, left to right so it draws in one sweep. */
const BOUNDARY_BITS: [Pt, Pt][] = P1.pieces
  .map(zeroSeg)
  .filter((s): s is [Pt, Pt] => s !== null)
  .sort((a, c) => Math.min(a[0][0], a[1][0]) - Math.min(c[0][0], c[1][0]))

/** The boundary inside one piece: where its plane is 0. */
function zeroSeg(p: Piece): [Pt, Pt] | null {
  const v = p.pts.map(([x, y]) => p.gx * x + p.gy * y + p.c)
  const cross: Pt[] = []
  for (let i = 0; i < p.pts.length; i++) {
    const j = (i + 1) % p.pts.length
    if ((v[i] > 0 && v[j] < 0) || (v[i] < 0 && v[j] > 0)) {
      const s = v[i] / (v[i] - v[j])
      cross.push([p.pts[i][0] + s * (p.pts[j][0] - p.pts[i][0]), p.pts[i][1] + s * (p.pts[j][1] - p.pts[i][1])])
    }
  }
  return cross.length >= 2 ? [cross[0], cross[1]] : null
}

const TEN_S = 3.1
const TEN_C = { x: 38, y: 29.5 }
const tenXY = (p: Pt) => [TEN_C.x + p[0] * TEN_S, TEN_C.y - p[1] * TEN_S] as const
function Ten({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const lines = Array.from({ length: TEN.n }, (_, i) => {
    const th = ((i + 0.5) * Math.PI) / TEN.n
    return lineInBox(Math.cos(th), Math.sin(th), -TEN.r, { x0: -TEN.half, x1: TEN.half, y0: -TEN.half, y1: TEN.half })
  })
  const k = TEN.n
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={TEN_C.x - TEN.half * TEN_S} y={TEN_C.y - TEN.half * TEN_S} width={2 * TEN.half * TEN_S} height={2 * TEN.half * TEN_S} fill="none" stroke="var(--border)" strokeWidth={0.2} />
          {lines.map((seg, i) => (seg ? <Line key={i} a={tenXY(seg[0])} b={tenXY(seg[1])} color={C1} w={0.35} o={enter(t, b.count + 0.3 + i * 0.2, 0.4)} /> : null))}
        </g>
      </Svg>
      <T x={78} y={18} size={3} weight={600} color={C1} o={o * enter(t, b.ten, 0.4)} className="tabular">
        {k} 道直线
      </T>
      <T x={78} y={27} size={2.8} color={MUTED} o={o * enter(t, b.fiftySix - 0.3, 0.4)} className="tabular">
        1 + {k} + {(k * (k - 1)) / 2}
      </T>
      <T x={78} y={35} size={4.4} weight={600} o={o * enter(t, b.fiftySix, 0.3)} scale={0.9 + 0.1 * spring(t, b.fiftySix)} className="tabular">
        最多 {maxPiecesOneLayer(k)} 块
      </T>
      <T x={78} y={42} size={2.4} color={FAINT} o={o * enter(t, b.fiftySix + 0.6, 0.4)}>
        没有三条交于一点、没有平行时
      </T>
    </>
  )
}

// ── 3 深度：把空间折起来 ────────────────────────────────────────────────────────
const DIAG = { x: 72, y: 29, dx: 7, dy: 4.2 }
function Diagram({ t, b, still, o }: { t: number; b: Beats; still: boolean; o: number }) {
  if (o <= 0.002) return null
  const grow = move(t, b.deeper - 0.2, 0.9, still)
  const ys = (n: number) => Array.from({ length: n }, (_, i) => DIAG.y + (i - (n - 1) / 2) * DIAG.dy)
  const xIn = DIAG.x - DIAG.dx
  const x1 = DIAG.x
  const x2 = DIAG.x + DIAG.dx * grow
  const xOut = DIAG.x + DIAG.dx * (1 + grow)
  const edges = (xa: number, na: number, xb: number, nb: number, op: number, key: string) =>
    ys(na).flatMap((y1, i) => ys(nb).map((y2, j) => <Line key={`${key}${i}-${j}`} a={[xa, y1]} b={[xb, y2]} color={FAINT} w={0.1} o={op} />))
  const nodes = (x: number, n: number, color: string, op: number, key: string) => ys(n).map((y, i) => <circle key={`${key}${i}`} cx={fx(x)} cy={fx(y)} r={1.1} fill="var(--background)" stroke={color} strokeWidth={0.35} opacity={op} />)
  return (
    <Svg>
      <g opacity={o}>
        {edges(xIn, 2, x1, 6, 1, "a")}
        {edges(x1, 6, xOut, 1, 1 - grow, "b")}
        {edges(x1, 6, x2, 6, grow, "c")}
        {edges(x2, 6, xOut, 1, grow, "d")}
        {nodes(xIn, 2, MUTED, 1, "i")}
        {nodes(x1, 6, C1, 1, "h")}
        {nodes(x2, 6, C2, grow, "g")}
        {nodes(xOut, 1, MUTED, 1, "o")}
      </g>
    </Svg>
  )
}

/** The graph of a 1D network on [0, 1], in a box. */
const STRIP = { x0: 16, x1: 80 }
function graphPath(f: (x: number) => number, box: { x0: number; x1: number; y0: number; y1: number }, n = 512) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = i / n
    return `${i ? "L" : "M"}${fx(lerp(box.x0, box.x1, x))} ${fx(lerp(box.y1, box.y0, f(x)))}`
  }).join("")
}
const tent = (x: number) => (x <= 0.5 ? 2 * x : 2 - 2 * x)
const tentK = (k: number) => (x: number) => {
  let v = x
  for (let i = 0; i < k; i++) v = tent(v)
  return v
}
/** From tentK(k) to tentK(k+1) as one fold: reflect what is above ½ down over the line at ½, then stretch × 2. */
function folding(k: number, p: number) {
  const f = tentK(k)
  const turn = clamp01(p / 0.6)
  const stretch = clamp01((p - 0.6) / 0.4)
  return (x: number) => {
    const y = f(x)
    const r = y > 0.5 ? 0.5 + (y - 0.5) * Math.cos(Math.PI * turn) : y
    return r * lerp(1, 2, stretch)
  }
}
const kinksOf = (k: number) => Array.from({ length: 2 ** k - 1 }, (_, i) => (i + 1) / 2 ** k)
const wideKinks = (n: number) => Array.from({ length: n }, (_, j) => (j + 1) / (n + 1))

function ChapterThree({ t, b, still }: StageProps) {
  // the 2×6 network, top view on the left
  const planeO = during(t, b.deep + 0.1, b.strip - 0.2, 0.6, 0.5)
  const v = TOP_LEFT
  const secondP = clamp01((t - b.secondLayer - 0.4) / 2.4)
  const lit = during(t, b.drawBack, b.strip)
  const turnPulse = pulse(t, b.meet, 2.2)
  const second = SECOND
  const litNeuron = LIT
  const ends = BENDS

  // the strip and the graphs
  const stripO = during(t, b.strip + 0.2, b.bound - 0.3, 0.5, 0.5)
  const fold = move(t, b.foldWord, 1.4, still) * (1 - move(t, b.unfold - 0.3, 1.2, still))
  const markO = during(t, b.onFolded - 0.2, b.double)
  const twiceO = enter(t, b.twice - 0.4, 0.4)
  const graphO = during(t, b.double - 0.3, b.bound - 0.3, 0.5, 0.5)
  const steps = [b.l1, b.l2, b.l3, b.l4]
  let k = 1
  let pFold = 0
  for (let i = 1; i < steps.length; i++)
    if (t >= steps[i] - 0.9) {
      k = i
      pFold = still ? (t >= steps[i] ? 1 : 0) : clamp01((t - (steps[i] - 0.9)) / 0.9)
    }
  const shown = pFold >= 1 ? k + 1 : k
  // while a fold is under way the old count and ticks are stale: say so instead
  const busy = pFold > 0 && pFold < 1
  const f = pFold > 0 && pFold < 1 ? folding(k, pFold) : tentK(shown)
  const wideO = during(t, b.same8 - 0.2, b.bound - 0.3, 0.5, 0.5)
  const squeeze = move(t, b.same8 - 0.3, 0.9, still)
  const deepBox = { x0: STRIP.x0, x1: STRIP.x1, y0: lerp(9, 8, squeeze), y1: lerp(30, 21, squeeze) }
  const wideBox = { x0: STRIP.x0, x1: STRIP.x1, y0: 30, y1: 42 }
  const stripY = lerp(30, deepBox.y1 + 3.5, move(t, b.double - 0.3, 0.8, still))
  const half = (STRIP.x1 - STRIP.x0) / 2
  const mid = STRIP.x0 + half
  // the folding strip: the right half swings over onto the left
  const cos = Math.cos(Math.PI * fold)
  const rightEnd = mid + half * cos
  const ticks = enter(t, b.double, 0.4) * (busy ? 0 : 1)
  const kinks = pFold >= 1 || pFold === 0 ? kinksOf(shown) : kinksOf(k)
  const count = 2 ** shown
  const at = (u: number) => lerp(STRIP.x0, STRIP.x1, u)
  const strips = graphO > 0.01
  // the strip is fat while it is folded, thin once it sits under a graph
  const SH = 2.2
  const LIFT = 9
  const shrink = lerp(1, 0.55, move(t, b.double - 0.3, 0.8, still))
  return (
    <>
      <Svg>
        <g opacity={planeO}>
          <rect x={xy(v, world(BOX.x0, BOX.y1))[0]} y={xy(v, world(BOX.x0, BOX.y1))[1]} width={(BOX.x1 - BOX.x0) * v.scale} height={(BOX.y1 - BOX.y0) * v.scale} fill="none" stroke="var(--border)" strokeWidth={0.2} />
          {P2.creases
            .filter((c) => c.layer === 0)
            .map((c, i) => (
              <Line key={i} a={xy(v, world(...c.a))} b={xy(v, world(...c.b))} color={C1} w={0.4} />
            ))}
          {second.map((c, i) => {
            const p = clamp01(secondP * second.length - i * 0.6)
            if (p <= 0) return null
            const A = xy(v, world(...c.a))
            const B = xy(v, world(...c.b))
            const isLit = c.neuron === litNeuron
            return <Line key={`s${i}`} a={A} b={[lerp(A[0], B[0], p), lerp(A[1], B[1], p)]} color={C2} w={isLit ? lerp(0.45, 0.95, lit) : 0.45} o={isLit ? 1 : 1 - 0.6 * lit} />
          })}
          {ends.map((p, i) => {
            const [x, y] = xy(v, world(...p))
            return <circle key={i} cx={fx(x)} cy={fx(y)} r={0.9 + 0.6 * turnPulse} fill="none" stroke={C2} strokeWidth={0.35} opacity={turnPulse} />
          })}
        </g>
      </Svg>
      <T x={30} y={52.2} size={2.4} color={MUTED} o={planeO * enter(t, b.deep + 0.2, 0.5)}>
        另一个网络：两层，每层 6 个
      </T>
      <Diagram t={t} b={b} still={still} o={planeO} />
      <Term x={DIAG.x} y={45.5} word="深度" gloss="输入和输出之间的层数" color={C2} o={during(t, b.depthWord - 0.1, b.sees + 0.5) * planeO} />
      <T x={DIAG.x} y={12} size={2.4} color={MUTED} o={during(t, b.deeper, b.depthWord - 0.2) * planeO}>
        输入 → 第 1 层 → 第 2 层 → 输出
      </T>
      <T x={DIAG.x} y={50} size={2.6} color={C2} o={during(t, b.notPlane, b.strip) * planeO}>
        第 2 层看的是第 1 层的输出
      </T>
      <T x={DIAG.x} y={12} size={2.6} color={C2} o={during(t, b.meet - 0.3, b.strip) * planeO}>
        这一道：碰到紫色的折痕，拐了弯
      </T>

      {/* the strip of paper */}
      <Svg>
        <g opacity={stripO}>
          <rect x={STRIP.x0} y={stripY - SH * shrink} width={strips ? STRIP.x1 - STRIP.x0 : mid - STRIP.x0} height={2 * SH * shrink} fill={C2} fillOpacity={0.15} stroke={C2} strokeWidth={0.25} />
          {!strips && (
            <path d={`M${fx(mid)} ${fx(stripY - SH)}L${fx(rightEnd)} ${fx(stripY - SH - LIFT * Math.sin(Math.PI * fold))}L${fx(rightEnd)} ${fx(stripY + SH - LIFT * Math.sin(Math.PI * fold))}L${fx(mid)} ${fx(stripY + SH)}Z`} fill={C2} fillOpacity={0.15 + 0.1 * fold} stroke={C2} strokeWidth={0.25} />
          )}
          {/* two dots that land on each other */}
          {!strips && (
            <>
              <Dot x={at(0.2)} y={stripY} r={1.2} color={CLASS_C[0]} o={enter(t, b.twoN, 0.4) * (1 - markO)} />
              <Dot x={mid + (at(0.8) - mid) * cos} y={stripY - LIFT * Math.sin(Math.PI * fold)} r={1.2} color={CLASS_C[1]} o={enter(t, b.twoN, 0.4) * (1 - markO)} />
            </>
          )}
          {/* a mark made on the folded strip, on both halves once unfolded */}
          {!strips && (
            <>
              <path d={`M${fx(at(0.3) - 1.4)} ${fx(stripY + SH + 2.6)}L${fx(at(0.3) + 1.4)} ${fx(stripY + SH + 2.6)}L${fx(at(0.3))} ${fx(stripY + SH + 0.5)}Z`} fill={FG} opacity={markO} />
              <path d={`M${fx(mid + (at(0.7) - mid) * cos - 1.4)} ${fx(stripY + SH + 2.6)}L${fx(mid + (at(0.7) - mid) * cos + 1.4)} ${fx(stripY + SH + 2.6)}L${fx(mid + (at(0.7) - mid) * cos)} ${fx(stripY + SH + 0.5)}Z`} fill={FG} opacity={markO * twiceO} />
            </>
          )}
          {strips && kinks.map((u, i) => <Line key={i} a={[at(u), stripY - SH * shrink - 0.8]} b={[at(u), stripY + SH * shrink + 0.8]} color={C2} w={0.25} o={ticks} />)}
        </g>
        {/* the graph above it: folded again and again */}
        <g opacity={graphO}>
          <Line a={[deepBox.x0, deepBox.y1]} b={[deepBox.x1, deepBox.y1]} color="var(--border)" w={0.2} />
          <path d={graphPath(f, deepBox)} stroke={C2} strokeWidth={0.45} fill="none" strokeLinejoin="round" />
          <Line a={[deepBox.x0, lerp(deepBox.y1, deepBox.y0, 0.5)]} b={[deepBox.x1, lerp(deepBox.y1, deepBox.y0, 0.5)]} color={FAINT} w={0.15} dash="0.6 0.6" o={pFold > 0 && pFold < 0.7 ? 1 : 0} />
        </g>
        {/* one layer of 8 */}
        <g opacity={wideO}>
          <Line a={[wideBox.x0, wideBox.y1]} b={[wideBox.x1, wideBox.y1]} color="var(--border)" w={0.2} />
          <path d={graphPath(WIDE8, wideBox)} stroke={C1} strokeWidth={0.45} fill="none" strokeLinejoin="round" />
          {wideKinks(8).map((u, i) => (
            <Line key={i} a={[at(u), wideBox.y1 + 1.2]} b={[at(u), wideBox.y1 + 3.6]} color={C1} w={0.25} />
          ))}
          <rect x={STRIP.x0} y={wideBox.y1 + 1.2} width={STRIP.x1 - STRIP.x0} height={2.4} fill={C1} fillOpacity={0.12} stroke={C1} strokeWidth={0.2} />
        </g>
      </Svg>
      <T x={48} y={stripY + 8} size={2.8} color={MUTED} o={stripO * during(t, b.stripWord, b.double - 0.3)}>
        一维：输入是 0 到 1 之间的一个数
      </T>
      <T x={48} y={stripY - 13} size={3} color={C2} o={stripO * during(t, b.twoN, b.mirror)}>
        两个神经元：对折一次
      </T>
      <T x={48} y={stripY - 13} size={3} color={MUTED} o={stripO * during(t, b.onFolded, b.double - 0.3)}>
        {twiceO > 0.5 ? "展开：两半上各一个" : "在折好的纸条上做个记号"}
      </T>
      <T x={STRIP.x1 + 2} y={lerp(deepBox.y0, deepBox.y1, 0.45)} size={2.8} anchor="start" color={C2} weight={600} o={graphO} className="tabular">
        {busy ? "正在对折" : `${shown} 层`}
      </T>
      <T x={STRIP.x1 + 2} y={lerp(deepBox.y0, deepBox.y1, 0.45) + 4} size={3.4} anchor="start" color={C2} weight={600} o={graphO} scale={0.92 + 0.08 * spring(t, steps[shown - 1] ?? b.l1)} className="tabular">
        {busy ? "…" : `${count} 段`}
      </T>
      <T x={STRIP.x0 - 2} y={lerp(deepBox.y0, deepBox.y1, 0.45)} size={2.4} anchor="end" color={MUTED} o={graphO}>
        每层 2 个
      </T>
      <T x={STRIP.x1 + 2} y={lerp(wideBox.y0, wideBox.y1, 0.4)} size={2.8} anchor="start" color={C1} weight={600} o={wideO} className="tabular">
        1 层 8 个
      </T>
      <T x={STRIP.x1 + 2} y={lerp(wideBox.y0, wideBox.y1, 0.4) + 4} size={3.4} anchor="start" color={C1} weight={600} o={wideO * enter(t, b.nine - 0.2, 0.3)} className="tabular">
        {FILM_NUMBERS.wide8} 段
      </T>
      <T x={STRIP.x0 - 2} y={lerp(wideBox.y0, wideBox.y1, 0.4)} size={2.4} anchor="end" color={MUTED} o={wideO}>
        同样 8 个
      </T>
    </>
  )
}

const ROW_X = 24
const ROW_STEP = 2.95

// ── 4 上限不是常态 ────────────────────────────────────────────────────────────
const CH = { x0: 15, x1: 55, y0: 10, y1: 34 }
const LOG = { lo: 1, hi: 6 } // 10¹ … 10⁶
const chX = (n: number) => lerp(CH.x0, CH.x1, (n - 8) / 24)
const chY = (v: number) => lerp(CH.y1, CH.y0, (Math.log10(v) - LOG.lo) / (LOG.hi - LOG.lo))
function chartPath(key: "flat" | "deep", upto: number) {
  const pts = CHART.map((c) => [chX(c.n), chY(c[key])] as const)
  let d = `M${fx(pts[0][0])} ${fx(pts[0][1])}`
  const seg = upto * (pts.length - 1)
  for (let i = 1; i < pts.length; i++) {
    const p = clamp01(seg - (i - 1))
    if (p <= 0) break
    d += `L${fx(lerp(pts[i - 1][0], pts[i][0], p))} ${fx(lerp(pts[i - 1][1], pts[i][1], p))}`
  }
  return d
}

function ChapterFour({ t, b }: StageProps) {
  const chartO = during(t, b.bound + 0.2, b.uat + 0.2, 0.6, 0.5)
  const deepP = clamp01((t - b.most) / 2.6)
  const flatP = clamp01((t - b.slow + 0.4) / 1.2)
  const dashed = enter(t, b.onlyMost - 0.1, 0.5)
  const cardO = during(t, b.paper19 - 0.2, b.uat + 0.2)
  const last = CHART[CHART.length - 1]
  // one-layer fits of a smooth curve
  const fitO = during(t, b.uat + 0.2, b.save + 0.2, 0.6, 0.5)
  const fitBox = { x0: 10, x1: 62, y0: 12, y1: 42 }
  const fitIdx = t >= b.anyFn - 0.3 ? 2 : t >= b.bounded - 0.3 ? 1 : 0
  const segs = FITS[fitIdx]
  const fitAt = (x: number) => {
    const u = x * segs
    const i = Math.min(segs - 1, Math.floor(u))
    return lerp(SMOOTH(i / segs), SMOOTH((i + 1) / segs), u - i)
  }
  // the saw example, one fold fewer than the prediction asks about
  const sawO = during(t, b.save + 0.2, b.start - 0.2, 0.6, 0.5)
  const sawBox = { x0: 16, x1: 70, y0: 16, y1: 34 }
  // starts
  const startO = during(t, b.start - 0.1, b.todo1 - 0.2, 0.5, 0.5)
  const rowsP = clamp01((t - b.random + 0.3) / 1.4)
  const rowsFill = [enter(t, b.one16, 0.6), enter(t, b.four4, 0.6)]
  return (
    <>
      {/* the chart */}
      <Svg>
        <g opacity={chartO}>
          <Line a={[CH.x0, CH.y1]} b={[CH.x1, CH.y1]} color="var(--border)" w={0.2} />
          <Line a={[CH.x0, CH.y1]} b={[CH.x0, CH.y0]} color="var(--border)" w={0.2} />
          {[1, 2, 3, 4, 5, 6].map((e) => (
            <Line key={e} a={[CH.x0, chY(10 ** e)]} b={[CH.x1, chY(10 ** e)]} color={FAINT} w={0.08} o={0.6} />
          ))}
          <path d={chartPath("deep", deepP)} stroke={C2} strokeWidth={0.55} fill="none" strokeDasharray={dashed > 0.5 ? "1 0.8" : undefined} opacity={1 - 0.45 * dashed} />
          <path d={chartPath("flat", flatP)} stroke={C1} strokeWidth={0.55} fill="none" />
          {CHART.map((c, i) => (
            <React.Fragment key={c.n}>
              <Dot x={chX(c.n)} y={chY(c.deep)} r={0.6} color={C2} o={clamp01(deepP * 3 - i)} />
              <Dot x={chX(c.n)} y={chY(c.flat)} r={0.6} color={C1} o={clamp01(flatP * 3 - i)} />
            </React.Fragment>
          ))}
        </g>
      </Svg>
      {CHART.map((c) => (
        <T key={c.n} x={chX(c.n)} y={CH.y1 + 2.6} size={2.4} color={FAINT} o={chartO} className="tabular">
          {c.n}
        </T>
      ))}
      <T x={(CH.x0 + CH.x1) / 2} y={CH.y1 + 6} size={2.4} color={MUTED} o={chartO}>
        神经元总数
      </T>
      {[2, 4, 6].map((e) => (
        <T key={e} x={CH.x0 - 1} y={chY(10 ** e)} size={2.4} anchor="end" color={FAINT} o={chartO} className="tabular">
          {e === 2 ? "100" : e === 4 ? "1 万" : "100 万"}
        </T>
      ))}
      <T x={CH.x0} y={CH.y0 - 3.5} size={2.6} anchor="start" color={MUTED} o={chartO}>
        能切出几块（两个输入）；纵轴每格乘 10
      </T>
      <T x={CH.x1 + 1.5} y={chY(last.deep) + 0.2} size={2.6} anchor="start" color={C2} o={chartO * enter(t, b.most - 0.2, 0.4)}>
        每层 8 个，按构造至少能达到
      </T>
      <T x={CH.x1 + 1.5} y={chY(last.deep) + 8.2} size={2.4} anchor="start" color={MUTED} o={chartO * enter(t, b.fourByEight - 0.3, 0.4)}>
        32 个 = 4 层，每层 8 个
      </T>
      <T x={CH.x1 + 1.5} y={chY(last.flat) + 0.2} size={2.6} anchor="start" color={C1} o={chartO * enter(t, b.slow - 0.55, 0.4)}>
        加宽：全放一层，确切上限
      </T>
      <T x={CH.x1 + 1.5} y={chY(last.deep) + 4.2} size={3.4} anchor="start" color={C2} weight={600} o={chartO * enter(t, b.fifteenWan - 0.2, 0.3)} className="tabular">
        至少 {NUM.deep4x8 >= 150000 ? "15 万" : String(NUM.deep4x8)}
        <span style={{ fontSize: "0.7em", fontWeight: 400, marginLeft: "0.5em" }}>{last.deep}</span>
      </T>
      <T x={CH.x1 + 1.5} y={chY(last.flat) + 4} size={3.4} anchor="start" color={C1} weight={600} o={chartO * enter(t, b.five29 - 0.2, 0.3)} className="tabular">
        最多 {last.flat}
      </T>
      <T x={CH.x0 + 2} y={CH.y0 + 3} size={2.4} anchor="start" color={FAINT} o={chartO * enter(t, b.paper14, 0.5) * (1 - cardO)}>
        2014 年，Montúfar 等
      </T>
      <T x={CH.x1 + 1.5} y={chY(last.deep) - 4} size={2.6} anchor="start" color={MUTED} o={chartO * dashed}>
        虚线：特意搭出来的权重
      </T>
      {/* 2019 */}
      <T x={50} y={44} size={2.6} color={FG} o={cardO} className="tabular">
        <span style={{ fontWeight: 600 }}>2019 年，Hanin 和 Rolnick：</span>
        <span style={{ opacity: enter(t, b.average - 0.3, 0.4) }}>常见的初始化下，平均块数有个上限</span>
      </T>
      <T x={50} y={48} size={2.6} color={FG} o={cardO * enter(t, b.total - 0.3, 0.4)}>
        输入个数固定时<span style={{ opacity: enter(t, b.notDepth - 0.3, 0.4) }}>，上限里没有层数</span>
      </T>
      <T x={50} y={52} size={2.4} color={MUTED} o={cardO * enter(t, b.afterTrain - 0.3, 0.4)}>
        他们的训练实验里，块数也远没有指数增长
      </T>

      {/* one wide layer gets as close as you like */}
      <Svg>
        <g opacity={fitO}>
          <Line a={[fitBox.x0, fitBox.y1]} b={[fitBox.x1, fitBox.y1]} color="var(--border)" w={0.2} />
          <path d={graphPath(SMOOTH, fitBox)} stroke={MUTED} strokeWidth={0.4} strokeDasharray="0.8 0.6" fill="none" />
          <path d={graphPath(fitAt, fitBox, 600)} stroke={C1} strokeWidth={0.5} fill="none" strokeLinejoin="round" />
        </g>
      </Svg>
      <T x={66} y={20} size={2.6} anchor="start" color={MUTED} o={fitO}>
        虚线：一条连续曲线
      </T>
      <T x={66} y={26} size={2.8} anchor="start" color={C1} weight={600} o={fitO}>
        这三条，段越多越贴近
      </T>
      <T x={66} y={31} size={3.4} anchor="start" color={C1} weight={600} o={fitO} scale={0.94 + 0.06 * spring(t, fitIdx === 0 ? b.wideEnough : fitIdx === 1 ? b.bounded - 0.3 : b.anyFn - 0.3)} className="tabular">
        {segs} 段
      </T>
      <T x={(fitBox.x0 + fitBox.x1) / 2} y={fitBox.y1 + 3.5} size={2.4} color={FAINT} o={fitO * enter(t, b.bounded, 0.4)}>
        从 0 到 1，两个端点也算上
      </T>

      {/* depth saves neurons on some functions */}
      <Svg>
        <g opacity={sawO}>
          <Line a={[sawBox.x0, sawBox.y1]} b={[sawBox.x1, sawBox.y1]} color="var(--border)" w={0.2} />
          <path d={graphPath(SAW, sawBox, 1024)} stroke={C2} strokeWidth={0.35} fill="none" />
        </g>
      </Svg>
      <T x={(sawBox.x0 + sawBox.x1) / 2} y={sawBox.y0 - 4} size={2.8} color={FG} o={sawO * enter(t, b.someFn - 0.3, 0.4)} className="tabular">
        这条 {FILM_NUMBERS.saw.pieces} 段的锯齿（对折 {SAW_LAYERS} 次）
      </T>
      <T x={sawBox.x1 + 3} y={22} size={2.8} anchor="start" color={C2} weight={600} o={sawO * enter(t, b.fewer - 0.3, 0.4)} className="tabular">
        加深：{FILM_NUMBERS.saw.neurons} 个神经元
      </T>
      <T x={sawBox.x1 + 3} y={28} size={2.8} anchor="start" color={C1} weight={600} o={sawO * enter(t, b.more - 0.3, 0.4)} className="tabular">
        一层：至少 {FILM_NUMBERS.saw.oneLayerAtLeast} 个
      </T>
      <T x={(sawBox.x0 + sawBox.x1) / 2} y={40} size={2.6} color={MUTED} o={sawO * enter(t, b.notCan - 0.2, 0.4)}>
        宽度够用，一层也能逼近<span style={{ opacity: enter(t, b.saveWord - 0.2, 0.4) }}>；深度理论上的一个好处是省</span>
      </T>

      {/* starts */}
      <Term x={50} y={13} word="起点" gloss="训练开始时随机给的权重和偏置" o={startO * during(t, b.startWord - 0.1, b.spiral - 0.5)} />
      <T x={50} y={13} size={2.8} color={MUTED} o={startO * enter(t, b.spiral + 0.1, 0.4)}>
        螺旋上，同样 16 个神经元，每个起点训练一次
      </T>
      <T x={50} y={13} size={4} weight={600} o={startO * during(t, b.start + 0.1, b.startWord - 0.5)}>
        能表达，不等于训得出来
      </T>
      <Svg>
        {ROWS.map((row, r) =>
          row.ok.map((ok, i) => {
            const show = clamp01(rowsP * 1.5 * SWEEP_SEEDS - i)
            const x = ROW_X + i * ROW_STEP
            const y = 25 + r * 11
            return <rect key={`${r}-${i}`} x={x} y={y} width={2.4} height={2.4} rx={0.35} fill={ok ? GOOD : "var(--background)"} fillOpacity={ok ? rowsFill[r] : 1} stroke={ok && rowsFill[r] > 0.5 ? GOOD : FAINT} strokeWidth={0.2} opacity={startO * show} />
          }),
        )}
      </Svg>
      {ROWS.map((row, r) => (
        <React.Fragment key={row.key}>
          <T x={ROW_X - 2} y={26.2 + r * 11} size={2.8} anchor="end" color={r === 0 ? C1 : C2} weight={600} o={startO * rowsP * (r === 0 ? enter(t, b.one16 - 0.4, 0.4) : enter(t, b.four4 - 0.4, 0.4))}>
            {row.label}
          </T>
          <T x={ROW_X + SWEEP_SEEDS * ROW_STEP + 1.5} y={26.2 + r * 11} size={3.4} anchor="start" color={r === 0 ? C1 : C2} weight={600} o={startO * enter(t, r === 0 ? b.ten10 - 0.2 : b.none - 0.2, 0.3)} scale={0.92 + 0.08 * spring(t, r === 0 ? b.ten10 : b.none)} className="tabular">
            {row.ok.filter(Boolean).length} / {SWEEP_SEEDS}
          </T>
        </React.Fragment>
      ))}
      <T x={ROW_X} y={21} size={2.4} anchor="start" color={FAINT} o={startO * rowsP}>
        起点 1
      </T>
      <T x={ROW_X + (SWEEP_SEEDS - 1) * ROW_STEP + 2.4} y={21} size={2.4} anchor="end" color={FAINT} o={startO * rowsP} className="tabular">
        起点 {SWEEP_SEEDS}
      </T>
      <T x={50} y={47} size={2.4} color={FAINT} o={startO * rowsFill[0]}>
        实心：{DATA.n} 个点全部分对
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ──────────────────────────────────────────────────────────
function MiniPlane({ x, y, s, part, o, firstOnly }: { x: number; y: number; s: number; part: typeof P1; o: number; firstOnly?: boolean }) {
  if (o <= 0.002) return null
  const at = (p: Pt) => [x + ((p[0] - BOX.x0) / (2 * HALF)) * s, y + ((BOX.y1 - p[1]) / (2 * HALF)) * s] as const
  return (
    <Svg>
      <g opacity={o}>
        <rect x={x} y={y} width={s} height={s} fill="none" stroke="var(--border)" strokeWidth={0.2} />
        {part.creases.filter((c) => !firstOnly || c.layer === 0).map((c, i) => (
          <Line key={i} a={at(c.a)} b={at(c.b)} color={c.layer === 0 ? C1 : C2} w={0.3} />
        ))}
      </g>
    </Svg>
  )
}

/** A dataset's points in a small square. */
function MiniPoints({ x, y, s, id, o }: { x: number; y: number; s: number; id: "circles" | "spirals"; o: number }) {
  if (o <= 0.002) return null
  const d = dataset(id)
  const w = d.box.x1 - d.box.x0
  return (
    <Svg>
      <g opacity={o}>
        <rect x={x} y={y} width={s} height={s} fill="none" stroke="var(--border)" strokeWidth={0.2} />
        {d.points.map(([px, py], i) => (
          <circle key={i} cx={fx(x + ((px - d.box.x0) / w) * s)} cy={fx(y + ((d.box.y1 - py) / w) * s)} r={0.32} fill={CLASS_C[d.labels[i]]} />
        ))}
      </g>
    </Svg>
  )
}

function ChapterFive({ t, b }: StageProps) {
  const card = enter(t, b.todo1, 0.7)
  if (card <= 0.002) return null
  const g = (at: number) => card * enter(t, at - 0.2, 0.4)
  const miniBox = (y0: number) => ({ x0: 56, x1: 80, y0, y1: y0 + 7 })
  return (
    <>
      <T x={5} y={10} size={2.6} anchor="start" color={MUTED} o={g(b.twoLabs)}>
        实验一 · 闯关
      </T>
      <T x={5} y={15} size={3.2} anchor="start" weight={600} o={g(b.twoLabs)}>
        {LAB1}
      </T>
      <T x={5} y={20.5} size={2.6} anchor="start" color={MUTED} o={g(b.pick)}>
        选层数、每层几个神经元，训练
      </T>
      <T x={5} y={24} size={2.6} anchor="start" color={MUTED} o={g(b.ring)} className="tabular">
        {dataset(GOALS.ring.data).name}：只用 {GOALS.ring.depth} 层，神经元有上限
      </T>
      <T x={5} y={28} size={2.6} anchor="start" color={MUTED} o={g(b.spiral2)} className="tabular">
        {dataset(GOALS.spiral.data).name}：一共不超过 {GOALS.spiral.maxNeurons} 个
      </T>
      <T x={5} y={31.5} size={2.6} anchor="start" color={MUTED} o={g(b.allRight) * (1 - enter(t, b.watch, 0.4))}>
        两关都要训完全对
      </T>
      <T x={5} y={32.5} size={2.6} anchor="start" weight={600} o={g(b.watch + 0.6)}>
        盯住折痕：第一层是直线，后面的可能拐弯
      </T>
      <T x={5} y={36.5} size={2.6} anchor="start" color={MUTED} o={g(b.reseed)}>
        训完还有错：点「换一个起点」
      </T>
      <MiniPoints x={59} y={8} s={16} id="circles" o={g(b.challenge) * (1 - enter(t, b.watch - 0.2, 0.4))} />
      <MiniPoints x={78} y={8} s={16} id="spirals" o={g(b.challenge) * (1 - enter(t, b.watch - 0.2, 0.4))} />
      <T x={67} y={26.5} size={2.4} color={MUTED} o={g(b.ring) * (1 - enter(t, b.watch - 0.2, 0.4))}>
        {dataset("circles").name}
      </T>
      <T x={86} y={26.5} size={2.4} color={MUTED} o={g(b.spiral2) * (1 - enter(t, b.watch - 0.2, 0.4))}>
        {dataset("spirals").name}
      </T>
      <MiniPlane x={59} y={8} s={16} part={P1} o={g(b.straightAll)} firstOnly />
      <MiniPlane x={78} y={8} s={16} part={P2} o={g(b.bends)} />
      <T x={67} y={26.5} size={2.4} color={C1} o={g(b.straightAll)}>
        一层 6 个：全是直线
      </T>
      <T x={86} y={26.5} size={2.4} color={C2} o={g(b.bends)}>
        两层各 6 个
      </T>
      <T x={86} y={29.5} size={2.4} color={C2} o={g(b.bends)}>
        这一个里拐了弯
      </T>
      <T x={5} y={41} size={2.6} anchor="start" color={MUTED} o={g(b.strip2)}>
        实验二
      </T>
      <T x={5} y={46} size={3.2} anchor="start" weight={600} o={g(b.strip2)}>
        {LAB2}
      </T>
      <T x={5} y={51} size={2.6} anchor="start" color={MUTED} o={g(b.drag)}>
        拖动层数，数一数各折出几段
      </T>
      <Svg>
        <path d={graphPath(tentK(3), miniBox(34))} stroke={C2} strokeWidth={0.35} fill="none" opacity={g(b.compare)} />
        <path d={graphPath(WIDE6, miniBox(44))} stroke={C1} strokeWidth={0.35} fill="none" opacity={g(b.compare)} />
      </Svg>
      <T x={82} y={36} size={2.4} anchor="start" color={C2} o={g(b.compare)} className="tabular">
        加深：3 层
      </T>
      <T x={82} y={39.5} size={2.4} anchor="start" color={C2} o={g(b.compare)} className="tabular">
        6 个，{FILM_NUMBERS.fold3} 段
      </T>
      <T x={82} y={46} size={2.4} anchor="start" color={C1} o={g(b.compare)} className="tabular">
        加宽：一层
      </T>
      <T x={82} y={49.5} size={2.4} anchor="start" color={C1} o={g(b.compare)} className="tabular">
        6 个，{FILM_NUMBERS.wide6} 段
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "宽度与深度",
  audio,
  timing,
  // the sheet in 3D with its crease lit, before the camera tilts down
  poster: timing.beats.creaseWord + 0.5,
  Stage,
  chapters: CHAPTERS,
}

export default function DepthFilm() {
  return <LessonFilm film={film} />
}
