import * as React from "react"
import { rng } from "@/engine"
import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB2, MEASURE_LABEL } from "@/widgets/math/AlikeLab"
import { LAB_TITLE as LAB1 } from "@/widgets/math/DotLab"
import { f2, num } from "@/widgets/math/format"
import { CANDIDATES, JIA, TARGET, TARGET_VEC, YI_DOUBLE, YI_PAST, YI_SQUARE, YI_START, angleBetween, candidateVec, cosine, dot, length, polar, products, projection, projectionPoint, type Vec } from "@/widgets/math/vectors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, pulse, spring, type LessonFilmDef, type StageProps, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 向量与点积, about 3 min 26 s (draft timing), six chapters. One plane carries the film: the lesson's own 甲 (3, 1) and
 * 乙 (1, 2) on a grid on the left, the arithmetic on the right. 乙 is the actor: it is turned, stretched and shrunk
 * by the narration, and every number on the right is computed from where it is at that moment.
 *
 * 1 向量：一串数字
 *   two blank cards and a question (有多像 → 一个数) → the cards fill with 甲 (3, 1) and 乙 (1, 2) → 向量 (Term) →
 *   the cards fly to the right as a list while the plane fades in on the left (carry: the cards become the list):
 *   the origin, 3 to the right, 1 up, 甲's arrow; 乙's → 长度 (Term): the right triangle, 3² + 1² = 10, √10 ≈ 3.16
 *   → 维度 (Term) → the plane tilts into 3D (air) and a third number lifts an arrow off the floor, (3, 1, 2) → the
 *   picture fades under a row of 300 numbers: 画不出来 → the plane tilts back flat: the algorithm only needs the row.
 * 2 点积：对应相乘再相加     carried by the list, which drops into two rows of boxes under 点积 (Term)
 *   the columns multiply (3, 2), the products add (5, lands) → the 乙 row turns into 甲 again: 9 + 1 = 10, √10 is
 *   the length on the plane (pulse) → the boxes give way to three rows of the 300-number vectors, summed to one number.
 * 3 正负看方向               carried by the plane, which stays; the right half asks what 点积 = 5 says
 *   乙's tip flashes (箭头尖), 甲's line comes in (甲所在的直线), the perpendicular is drawn from the tip to it (垂线),
 *   the origin and the foot flash, the projection is drawn along the line (这一段, Term 投影) → the formula, 3.16 ×
 *   1.58 ≈ 5 → 乙 turns: live angle, projection and dot product on the right; 正 → at 90° a right-angle mark, the
 *   projection shrinks into the origin, 0 lands → on to 135°, (−2, 1): the projection on the far side, −5 lands.
 * 4 长度也算在里面           carried by 乙, which turns back to 45°
 *   乙 stretches to (2, 4): the projection doubles (1.58 → 3.16), the dot product 5 → 10 → 点积大：方向更近？或只是更长.
 * 5 余弦相似度：只看方向     carried by 乙, which shrinks back
 *   余弦相似度 (Term) = 点积 ÷ the two lengths → a −1…1 scale: 乙 swings to 0°, 90°, 180° and the marker follows
 *   (1, 0, −1) → back to 45°: 5 ÷ (3.16 × 2.24) ≈ 0.71 → stretched again, 10 ÷ (3.16 × 4.47) ≈ 0.71, the marker
 *   stays → the plane fades; three cards: a neuron, attention's score, a word-vector paper's nearest word.
 * 6 接下来动手做什么         the plane comes back (fade, a chapter change); 乙 sweeps round as if dragged
 *   the closing card: the two experiments by their titles on the page, and what to watch in each. For the second one
 *   the plane turns into its picture (carry: 甲 glides into the target, 乙 into No. 2, the experiments' own colours;
 *   Nos. 1, 3, 4 come in beside them), and No. 2 is stretched, turned and shrunk as the narration says, with no
 *   numbers on screen: the guess before that experiment asks how long No. 2 has to be.
 *
 * Every vector and number comes from @/widgets/math/vectors, the experiments' own functions; film.test.ts checks the
 * ones the narration says against where 乙 is at that beat. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const JIA_C = trace.data
const YI_C = trace.second
const PROJ_C = trace.fourth
const DOT_C = trace.third
const COS_C = trace.weights

// ── the numbers: all computed ────────────────────────────────────────────────
const JIA_DEG = (Math.atan2(JIA[1], JIA[0]) * 180) / Math.PI
const LEN_YI = length(YI_START)
const LEN_JIA = length(JIA)

/** The 300-number vectors of 「几百个数」: seeded whole numbers from −3 to 3. */
export const STRIP = (() => {
  const r = rng(20261207)
  const a = Array.from({ length: 300 }, () => r.int(7) - 3)
  const c = Array.from({ length: 300 }, () => r.int(7) - 3)
  return { a, c, prod: products(a, c), sum: dot(a, c) }
})()
const SHOWN = 8
/** The second experiment's candidates other than No. 2, for chapter 6. */
const OTHERS = CANDIDATES.filter((c) => c.id !== 2)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  jia: JIA,
  yi: YI_START,
  dot: dot(JIA, YI_START),
  products: products(JIA, YI_START),
  lenJia: f2(LEN_JIA),
  lenYi: f2(LEN_YI),
  self: dot(JIA, JIA),
  proj: f2(projection(JIA, YI_START) ?? 0),
  angle: Math.round(angleBetween(JIA, YI_START) ?? 0),
  cos: f2(cosine(JIA, YI_START) ?? 0),
  double: { v: YI_DOUBLE, dot: dot(JIA, YI_DOUBLE), proj: f2(projection(JIA, YI_DOUBLE) ?? 0), len: f2(length(YI_DOUBLE)), cos: f2(cosine(JIA, YI_DOUBLE) ?? 0) },
  square: dot(JIA, YI_SQUARE),
  past: dot(JIA, YI_PAST),
  strip: { dims: STRIP.a.length, sum: STRIP.sum },
}

// ── the plane ────────────────────────────────────────────────────────────────
/** The part of the plane shown: wide enough for every place 乙 goes (−2.2…2.3 across, −0.8…4 up). */
const X0 = -2.6
const X1 = 4
const Y0 = -1
const Y1 = 4.3
const FLAT: View3 = { yaw: 0, pitch: Math.PI / 2, scale: 7.2, cx: 5 + 2.6 * 7.2, cy: 12 + 4.3 * 7.2 }
const TILT: View3 = { yaw: -0.55, pitch: 0.95, scale: 6.2, cx: 25, cy: 38 }
const LIFTED: [number, number, number] = [3, 1, 2]

/** Whole-number grid lines across the shown part. */
const GRID: [number, number][][] = (() => {
  const out: [number, number][][] = []
  for (let x = Math.ceil(X0); x <= X1; x++)
    out.push([
      [x, Y0],
      [x, Y1],
    ])
  for (let y = Math.ceil(Y0); y <= Y1; y++)
    out.push([
      [X0, y],
      [X1, y],
    ])
  return out
})()

const fx = (v: number) => v.toFixed(2)
const P = (view: View3, v: readonly number[]) => {
  const [x, y] = project(view, [v[0], v[1], v[2] ?? 0])
  return [x, y] as const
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

/** Where 乙 is: its angle from 甲 (degrees) and its length, both following the narration. Exported for the tests. */
export function yiAt(t: number, b: Beats, still = false): { rel: number; len: number; v: Vec } {
  const rel = track(
    t,
    45,
    [
      // 3: turn it, to 90°, on to 135°
      { at: b.turn, dur: 1.6, to: 70 },
      { at: b.square - 0.5, dur: 0.8, to: 90 },
      { at: b.further, dur: 1.2, to: 135 },
      // 4: back to where it started
      { at: b.stretch + 0.2, dur: 1.2, to: 45 },
      // 5: same direction, square, opposite, and back
      { at: b.sameDir - 0.45, dur: 0.7, to: 0 },
      { at: b.perp0 - 0.45, dur: 0.7, to: 90 },
      { at: b.oppDir - 0.45, dur: 0.7, to: 180 },
      { at: b.why - 0.2, dur: 1.2, to: 45 },
      // 6: swept round as if dragged
      { at: b.lab1 + 0.2, dur: 1.2, to: 100 },
      { at: b.signs, dur: 1.0, to: 150 },
      { at: b.signs + 1.6, dur: 1.4, to: 45 },
    ],
    still,
  )
  const len = track(
    t,
    LEN_YI,
    [
      { at: b.twice, dur: 0.9, to: 2 * LEN_YI },
      { at: b.onlyDir, dur: 0.9, to: LEN_YI },
      { at: b.stretch2, dur: 0.9, to: 2 * LEN_YI },
      { at: b.uses + 0.6, dur: 0.6, to: LEN_YI },
    ],
    still,
  )
  return { rel, len, v: polar(len, JIA_DEG + rel) }
}

// ── small drawing parts ──────────────────────────────────────────────────────
function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** An arrow from (x1, y1) to (x2, y2), drawn up to `p` of its length. */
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

/** A line segment drawn up to `p`. */
function Seg({ a, b, p = 1, ...rest }: { a: readonly [number, number]; b: readonly [number, number]; p?: number } & React.SVGProps<SVGPathElement>) {
  if (p <= 0.001) return null
  const q = clamp01(p)
  return <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(a[0] + (b[0] - a[0]) * q)} ${fx(a[1] + (b[1] - a[1]) * q)}`} fill="none" {...rest} />
}

/** A number in a box (the rows of chapter 2). */
function Box({ x, y, w = 6, h = 4.6, o, color = FG, children, scale = 1, size = 2.8 }: { x: number; y: number; w?: number; h?: number; o: number; color?: string; children: React.ReactNode; scale?: number; size?: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={0.8} fill="var(--background)" stroke={color} strokeWidth={0.22} opacity={o} />
      </Svg>
      <T x={x} y={y} size={size} weight={600} color={color} o={o} scale={scale} className="tabular">
        {children}
      </T>
    </>
  )
}

/** The plane's grid and axes, in whatever view. */
function Grid({ view, o }: { view: View3; o: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {GRID.map(([a, c], i) => {
        const axis = (a[0] === 0 && c[0] === 0) || (a[1] === 0 && c[1] === 0)
        const [x1, y1] = P(view, a)
        const [x2, y2] = P(view, c)
        return <path key={i} d={`M${fx(x1)} ${fx(y1)}L${fx(x2)} ${fx(y2)}`} stroke={axis ? MUTED : "var(--border)"} strokeWidth={axis ? 0.22 : 0.14} />
      })}
    </g>
  )
}

/** A label past a vector's tip, along its direction (stage units). */
function tipLabel(view: View3, v: readonly number[], dist = 2.6) {
  const [x0, y0] = P(view, [0, 0])
  const [x1, y1] = P(view, v)
  const n = Math.hypot(x1 - x0, y1 - y0) || 1
  return [x1 + ((x1 - x0) / n) * dist, y1 + ((y1 - y0) / n) * dist] as const
}

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene extends StageProps {
  view: View3
  yi: ReturnType<typeof yiAt>
  plane: number
}

function viewAt(t: number, b: Beats, still: boolean): View3 {
  let v = FLAT
  const up = move(t, b.three - 0.2, 1.4, still)
  if (up > 0) v = lerpView(FLAT, TILT, up)
  const down = move(t, b.fine - 0.3, 1.4, still)
  if (down > 0) v = lerpView(v, FLAT, down)
  return v
}

function Stage({ t, b, still }: StageProps) {
  const view = viewAt(t, b, still)
  const yi = yiAt(t, b, still)
  // the plane: in from 「平面上的箭头」, faint under the row of 300 numbers, out for the three cards, back for the end
  const plane =
    enter(t, b.plane, 0.7) * (1 - 0.85 * during(t, b.hundreds, b.fine - 0.2, 0.6, 0.6)) * (1 - enter(t, b.uses - 0.2, 0.6)) +
    enter(t, b.todo1, 0.7)
  const s: Scene = { t, b, still, view, yi, plane: Math.min(1, plane) }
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

/** The plane with 甲 and 乙 on it, the projection and its perpendicular: on from 「平面上的箭头」 to the end. */
/** No. 2 of the second experiment in chapter 6: its length and its angle from the target, as the narration drags them. */
export function twoAt(t: number, b: Beats, still = false): Vec {
  const two = CANDIDATES.find((c) => c.id === 2)!
  const len = track(
    t,
    two.len,
    [
      { at: b.twoLen, dur: 0.5, to: two.len + 0.4 },
      { at: b.twoLen + 0.6, dur: 0.6, to: two.len },
      { at: b.stretchTwo - 0.1, dur: 0.7, to: 3.5 },
      { at: b.shrinkTwo, dur: 0.9, to: 2.2 },
      { at: b.ranks + 0.8, dur: 1.0, to: two.len },
    ],
    still,
  )
  const off = track(
    t,
    two.off,
    [
      { at: b.twoDir, dur: 0.5, to: two.off + 20 },
      { at: b.twoDir + 0.6, dur: 0.6, to: two.off },
    ],
    still,
  )
  return polar(len, TARGET.deg + off)
}

const mix = (a: readonly number[], c: readonly number[], k: number): Vec => a.map((x, i) => lerp(x, c[i], k))

function Plane({ t, b, still, view, yi, plane }: Scene) {
  if (plane <= 0.002) return null
  // chapter 6: 甲 glides into the second experiment's target, 乙 into its No. 2
  const toTarget = move(t, b.target - 0.2, 1.0, still)
  const toTwo = move(t, b.four - 0.2, 1.0, still)
  const jiaV = toTarget > 0 ? mix(JIA, TARGET_VEC, toTarget) : JIA
  const yiV = toTwo > 0 ? mix(yi.v, twoAt(t, b, still), toTwo) : yi.v
  const O = P(view, [0, 0])
  const J = P(view, jiaV)
  const Y = P(view, yiV)
  // 甲: the two legs first (3 right, 1 up), then the arrow
  const legs = during(t, b.right - 0.1, b.dim, 0.3, 0.5)
  const right = move(t, b.right, 0.7, false)
  const up = move(t, b.up, 0.5, false)
  const jia = move(t, b.up + 0.5, 0.6, false)
  const yiDraw = move(t, b.up + 1.4, 0.6, false)
  const R3 = P(view, [3, 0])
  // the projection: chapter 3 on, gone for the three cards
  const foot = P(view, projectionPoint(JIA, yi.v))
  // 箭头尖 → 甲所在的直线 → the perpendicular drawn from the tip, finished as 「垂线」 is said
  const perpAt = b.line + 0.3
  const perp = move(t, perpAt, Math.max(0.6, b.perp + 0.3 - perpAt), false)
  const projDraw = move(t, b.segment - 0.1, 0.9, false)
  const tipFlash = pulse(t, b.tip, 1.0)
  const footFlash = pulse(t, b.landing, 1.0)
  const leave6 = 1 - enter(t, b.target - 0.4, 0.4)
  const projO = enter(t, b.line, 0.3) * (1 - enter(t, b.cos - 0.3, 0.5)) + enter(t, b.todo1 + 0.4, 0.5) * leave6
  const lineO = during(t, b.line - 0.1, b.cos - 0.3) + enter(t, b.todo1 + 0.4, 0.5) * leave6
  // the line through 甲, cut to the frame
  const lineEnds = [P(view, [X0, (X0 * JIA[1]) / JIA[0]]), P(view, [X1, (X1 * JIA[1]) / JIA[0]])]
  // a right-angle mark where the perpendicular meets 甲's line
  const ux = (J[0] - O[0]) / Math.hypot(J[0] - O[0], J[1] - O[1])
  const uy = (J[1] - O[1]) / Math.hypot(J[0] - O[0], J[1] - O[1])
  const side = Math.sign((Y[0] - foot[0]) * -uy + (Y[1] - foot[1]) * ux) || 1
  const m = 0.9
  const nx = -uy * side
  const ny = ux * side
  const backX = -ux * Math.sign((foot[0] - O[0]) * ux + (foot[1] - O[1]) * uy || 1)
  const backY = -uy * Math.sign((foot[0] - O[0]) * ux + (foot[1] - O[1]) * uy || 1)
  const sq = `M${fx(foot[0] + nx * m)} ${fx(foot[1] + ny * m)}L${fx(foot[0] + nx * m + backX * m)} ${fx(foot[1] + ny * m + backY * m)}L${fx(foot[0] + backX * m)} ${fx(foot[1] + backY * m)}`
  const footFar = Math.hypot(foot[0] - O[0], foot[1] - O[1]) > 1.4 && Math.hypot(Y[0] - foot[0], Y[1] - foot[1]) > 1.4
  const [jlx, jly] = tipLabel(view, jiaV)
  const [ylx0, yly0] = tipLabel(view, yiV)
  // chapter 6: the other candidates, and No. 2 named
  const cands = enter(t, b.four, 0.5)
  const twoPulse = pulse(t, b.no2, 1.0)
  // 乙 lying along 甲: lift its name off 甲's arrow
  const nudge = 2.6 * clamp01(1 - Math.abs(yi.rel) / 14)
  const ylx = ylx0 + uy * nudge
  const yly = yly0 - ux * nudge
  // a right angle at the origin while 乙 is square to 甲 (chapters 3 and 5)
  const square = (during(t, b.square + 0.2, b.further) + during(t, b.perp0 + 0.2, b.oppDir - 0.45, 0.3, 0.2)) * clamp01(1 - Math.abs(yi.rel - 90) / 4)
  const wLen = Math.hypot(Y[0] - O[0], Y[1] - O[1]) || 1
  const wx = (Y[0] - O[0]) / wLen
  const wy = (Y[1] - O[1]) / wLen
  const rm = 1.3
  const rightMark = `M${fx(O[0] + ux * rm)} ${fx(O[1] + uy * rm)}L${fx(O[0] + ux * rm + wx * rm)} ${fx(O[1] + uy * rm + wy * rm)}L${fx(O[0] + wx * rm)} ${fx(O[1] + wy * rm)}`
  // the 45° between them, when chapter 5 names the cosine
  const arcO = during(t, b.angle45 - 0.3, b.uses - 0.2)
  const a0 = Math.atan2(-(J[1] - O[1]), J[0] - O[0])
  const a1 = Math.atan2(-(Y[1] - O[1]), Y[0] - O[0])
  const arcR = 5
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / 12
    return `${i ? "L" : "M"}${fx(O[0] + arcR * Math.cos(a))} ${fx(O[1] - arcR * Math.sin(a))}`
  }).join("")
  const mid = (a0 + a1) / 2
  // 甲's length (√10) along it, chapter 1 and when chapter 2 comes back to it
  const lenO = during(t, b.lenVal, b.dim) + during(t, b.sameLen - 0.2, b.many)
  const lenPulse = pulse(t, b.sameLen, 1.2)
  // the third number: an arrow off the floor
  const lift = during(t, b.space - 0.3, b.hundreds + 0.4)
  const L3 = P(view, LIFTED)
  const L0 = P(view, [LIFTED[0], LIFTED[1], 0])
  return (
    <>
      <Svg>
        <g opacity={plane}>
          <Grid view={view} o={1} />
          <circle cx={O[0]} cy={O[1]} r={0.55 + 0.6 * pulse(t, b.origin, 0.9) + 0.6 * pulse(t, b.proj, 0.9)} fill={FG} />
          {/* the line through 甲, the perpendicular from 乙's tip, the projection */}
          <Seg a={lineEnds[0]} b={lineEnds[1]} p={1} stroke={JIA_C} strokeWidth={0.2} strokeDasharray="0.8 0.7" opacity={Math.min(1, lineO) * 0.7} />
          <g opacity={Math.min(1, projO)}>
            <Seg a={Y} b={foot} p={perp} stroke={PROJ_C} strokeWidth={0.22} strokeDasharray="0.6 0.5" />
            {footFar && <path d={sq} fill="none" stroke={PROJ_C} strokeWidth={0.18} opacity={enter(t, b.perp + 0.7, 0.3)} />}
            <Seg a={O} b={foot} p={projDraw} stroke={PROJ_C} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
            <circle cx={foot[0]} cy={foot[1]} r={0.5 + 0.7 * footFlash} fill={PROJ_C} opacity={footFlash} />
          </g>
          {/* 「箭头尖」: 乙's tip flashes */}
          <circle cx={Y[0]} cy={Y[1]} r={0.6 + 1.4 * tipFlash} fill={YI_C} opacity={0.45 * tipFlash} />
          {/* 甲's legs: 3 right, 1 up */}
          <g opacity={legs}>
            <Seg a={O} b={R3} p={right} stroke={JIA_C} strokeWidth={0.25} strokeDasharray="0.7 0.5" />
            <Seg a={R3} b={J} p={up} stroke={JIA_C} strokeWidth={0.25} strokeDasharray="0.7 0.5" />
          </g>
          <path d={rightMark} fill="none" stroke={FG} strokeWidth={0.22} opacity={square} />
          <path d={arc} fill="none" stroke={MUTED} strokeWidth={0.25} opacity={arcO} />
          {OTHERS.map((c) => {
            const [x, y] = P(view, candidateVec(c))
            return <Arrow key={c.id} x1={O[0]} y1={O[1]} x2={x} y2={y} color={MUTED} width={0.42} h={1.3} o={cands} />
          })}
          <Arrow x1={O[0]} y1={O[1]} x2={J[0]} y2={J[1]} color={JIA_C} p={jia} width={0.6 + 0.35 * lenPulse} />
          <Arrow x1={O[0]} y1={O[1]} x2={Y[0]} y2={Y[1]} color={YI_C} p={yiDraw} width={0.55 + 0.35 * twoPulse} />
          {/* (3, 1, 2): a third number lifts the tip off the floor */}
          <g opacity={lift}>
            <Seg a={L0} b={L3} p={1} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.5 0.4" />
            <Arrow x1={O[0]} y1={O[1]} x2={L3[0]} y2={L3[1]} color={FG} width={0.5} />
          </g>
        </g>
      </Svg>
      <T x={O[0] - 1.6} y={O[1] + 2.4} size={2.4} color={MUTED} o={plane * during(t, b.origin - 0.1, b.dim)}>
        原点
      </T>
      <T x={(O[0] + R3[0]) / 2} y={O[1] + 2.4} size={2.6} weight={600} color={JIA_C} o={plane * legs * enter(t, b.right + 0.3, 0.3)} className="tabular">
        3
      </T>
      <T x={R3[0] + 1.6} y={(R3[1] + J[1]) / 2 + 0.3} size={2.6} weight={600} color={JIA_C} o={plane * legs * enter(t, b.up + 0.2, 0.3)} className="tabular">
        1
      </T>
      <T x={jlx} y={jly} size={2.8} weight={600} color={JIA_C} o={plane * enter(t, b.up + 0.8, 0.4) * (1 - toTarget)}>
        甲
      </T>
      <T x={ylx} y={yly} size={2.8} weight={600} color={YI_C} o={plane * enter(t, b.up + 1.7, 0.4) * (1 - toTwo)}>
        乙
      </T>
      {/* chapter 6: the second experiment's names */}
      <T x={jlx} y={jly} size={2.6} weight={600} color={JIA_C} o={plane * toTarget}>
        目标
      </T>
      <T x={ylx0} y={yly0} size={2.8} weight={600} color={YI_C} o={plane * toTwo} className="tabular" scale={1 + 0.2 * twoPulse}>
        2
      </T>
      {OTHERS.map((c) => {
        const v = candidateVec(c)
        // No. 1 lies along the target: its name goes above the line, beside its tip, instead of past it
        const [lx, ly] = c.off === 0 ? (([x, y]) => [x - 0.9, y - 2.4])(P(view, v)) : tipLabel(view, v, 2.2)
        return (
          <T key={c.id} x={lx} y={ly} size={2.6} weight={600} color={MUTED} o={plane * cands} className="tabular">
            {c.id}
          </T>
        )
      })}
      <T x={(O[0] + J[0]) / 2 - 0.6} y={(O[1] + J[1]) / 2 - 2.4} size={2.6 + 0.6 * lenPulse} weight={600} color={JIA_C} o={plane * lenO} className="tabular">
        {FILM_NUMBERS.lenJia}
      </T>
      <T x={L3[0] + 1.2} y={L3[1] - 2.2} size={2.6} weight={600} o={plane * lift * enter(t, b.space, 0.4)} anchor="start" className="tabular">
        (3, 1, 2)
      </T>
      <T x={O[0] + (arcR + 2.4) * Math.cos(mid)} y={O[1] - (arcR + 2.4) * Math.sin(mid)} size={2.4} color={MUTED} o={plane * arcO} className="tabular">
        {FILM_NUMBERS.angle}°
      </T>
    </>
  )
}

// ── 1 向量：一串数字 ──────────────────────────────────────────────────────────
function ChapterOne({ t, b, still }: Scene) {
  if (t > b.dotIs + 1) return null
  // the two cards, centre stage, until they fly right as the list
  const fly = move(t, b.plane - 0.2, 1.1, still)
  const cardsO = 1
  const cards = [
    { x: lerp(36, 76, fly), y: lerp(25, 15, fly), name: "甲", nums: JIA, at: b.jia, color: JIA_C },
    { x: lerp(64, 76, fly), y: lerp(25, 20.5, fly), name: "乙", nums: YI_START, at: b.yi, color: YI_C },
  ]
  const boxO = 1 - fly
  const listOut = 1 - enter(t, b.dotIs - 0.1, 0.5)
  return (
    <>
      <Svg>
        {cards.map((c) => (
          <rect key={c.name} x={c.x - 9} y={c.y - 6} width={18} height={12} rx={1.4} fill="none" stroke={MUTED} strokeWidth={0.22} opacity={cardsO * boxO} />
        ))}
        {/* 有多像 → 一个数 */}
        <path d="M50 32.5 V38.5" stroke={MUTED} strokeWidth={0.25} opacity={during(t, b.oneNum - 0.2, b.write)} />
        <path d={head(50, 32.5, 50, 39.2, 1.2)} fill={MUTED} opacity={during(t, b.oneNum - 0.2, b.write)} />
        <rect x={44} y={40.5} width={12} height={6} rx={1} fill="none" stroke={DOT_C} strokeWidth={0.25} opacity={during(t, b.oneNum, b.write)} />
      </Svg>
      <T x={50} y={25} size={4} weight={600} color={MUTED} o={during(t, b.two, b.write)}>
        ？
      </T>
      <T x={50} y={13.5} size={3} weight={600} o={during(t, b.two - 0.2, b.write)}>
        两个东西有多像
      </T>
      <T x={50} y={43.5} size={3} weight={600} color={DOT_C} o={during(t, b.oneNum, b.write)}>
        一个数
      </T>
      {cards.map((c) => (
        <React.Fragment key={c.name}>
          <T x={c.x - lerp(0, 9.5, fly)} y={c.y - lerp(3, 0, fly)} size={lerp(2.8, 2.8, fly)} weight={600} color={c.color} o={enter(t, c.at, 0.4) * listOut} anchor={fly > 0.5 ? "start" : "middle"}>
            {c.name}
          </T>
          <T x={c.x + lerp(0, 3, fly)} y={c.y + lerp(1.4, 0, fly)} size={lerp(3.6, 2.8, fly)} weight={600} o={enter(t, c.at + 0.3, 0.4) * listOut} className="tabular" scale={lerp(1.15, 1, spring(t, c.at + 0.3))}>
            ({c.nums.map(num).join(", ")})
          </T>
        </React.Fragment>
      ))}
      {cards.map((c) => (
        <T key={`ph${c.name}`} x={c.x} y={c.y + 1.4} size={3.6} color={FAINT} o={during(t, b.write - 0.2, c.at + 0.2, 0.4, 0.3)}>
          ( … )
        </T>
      ))}
      <T x={50} y={36.5} size={2.4} color={MUTED} o={during(t, b.howNum, b.plane - 0.3)}>
        怎么写成数字：后面的课再讲
      </T>
      <Term x={50} y={43} word="向量" gloss="一串有顺序的数" color={FG} o={during(t, b.vector, b.plane - 0.3)} scale={lerp(1.15, 1, spring(t, b.vector))} />
      {/* 长度 */}
      <Term x={76} y={29} word="长度" gloss="勾股定理" color={JIA_C} size={3.6} o={during(t, b.lenQ, b.dimWord - 0.3)} />
      <T x={76} y={38} size={2.8} o={during(t, b.ten - 0.6, b.dimWord - 0.3)} className="tabular">
        3² + 1² = <span style={{ fontWeight: 600 }}>10</span>
      </T>
      <T x={76} y={43} size={3} weight={600} color={JIA_C} o={during(t, b.root, b.dimWord - 0.3)} className="tabular">
        √10 ≈ {FILM_NUMBERS.lenJia}
      </T>
      {/* 维度 */}
      <Term x={76} y={29} word="维度" gloss="一串里有几个数" size={3.6} o={during(t, b.dimWord, b.hundreds - 0.2)} scale={lerp(1.15, 1, spring(t, b.dimWord))} />
      <T x={76} y={38} size={2.6} o={during(t, b.dimWord + 0.6, b.hundreds - 0.2)} className="tabular">
        甲、乙：2 维
      </T>
      <T x={76} y={43} size={2.6} o={during(t, b.space, b.hundreds - 0.2)} className="tabular">
        (3, 1, 2)：3 维
      </T>
      {/* 几百个数 */}
      <Strip t={t} y={33} rows={[{ v: STRIP.a, at: b.hundreds }]} o={during(t, b.hundreds, b.dotIs - 0.2)} />
      <T x={76} y={27.5} size={2.6} weight={600} o={during(t, b.hundreds + 0.3, b.dotIs - 0.2)}>
        {STRIP.a.length} 维：{STRIP.a.length} 个数
      </T>
      <T x={24} y={28} size={3} weight={600} color={MUTED} o={during(t, b.cant, b.fine)}>
        画不出箭头
      </T>
      <T x={76} y={41} size={2.6} o={during(t, b.onlyNums, b.dotIs - 0.2)}>
        算法只用这串数
      </T>
      <T x={76} y={46} size={2.8} weight={600} o={during(t, b.anyDim, b.dotIs - 0.2)}>
        几维都一样算
      </T>
    </>
  )
}

/** Rows of a long vector: the first few numbers, then … */
function Strip({ t, y, rows, o, x = 58, step = 3.7 }: { t: number; y: number; rows: { v: number[]; at: number; color?: string; label?: string }[]; o: number; x?: number; step?: number }) {
  if (o <= 0.002) return null
  return (
    <>
      {rows.map((r, j) =>
        r.v.slice(0, SHOWN).map((n, i) => (
          <T key={`${j}-${i}`} x={x + i * step} y={y + j * 5} size={2.4} color={r.color ?? FG} o={o * enter(t, r.at + i * 0.05, 0.25)} className="tabular">
            {num(n)}
          </T>
        )),
      )}
      {rows.map((r, j) => (
        <T key={`d${j}`} x={x + SHOWN * step + 0.6} y={y + j * 5} size={2.4} color={MUTED} o={o * enter(t, r.at + SHOWN * 0.05, 0.25)} anchor="start">
          …
        </T>
      ))}
    </>
  )
}

// ── 2 点积：对应相乘再相加 ─────────────────────────────────────────────────────
const COL = [71, 80]
const ROW = { a: 30, b: 36, p: 43 }

function ChapterTwo({ t, b, still }: Scene) {
  if (t < b.dotIs - 0.5 || t > b.shadow + 0.6) return null
  const out = 1 - enter(t, b.shadow - 0.3, 0.5)
  const boxes = during(t, b.align - 0.2, b.manyDim - 0.3, 0.45, 0.3) * out
  // the 乙 row becomes 甲 for 「甲和自己做点积」
  const self = move(t, b.selfQ, 0.7, still)
  const rowB = self > 0.5 ? JIA : YI_START
  const prod = self > 0.5 ? products(JIA, JIA) : FILM_NUMBERS.products
  const sum = self > 0.5 ? FILM_NUMBERS.self : FILM_NUMBERS.dot
  const prodO = enter(t, b.mult + 0.3, 0.4) * (1 - during(t, b.selfQ, b.selfTen - 0.3, 0.3, 0.3))
  const sumO = enter(t, b.eq5 - 0.1, 0.3) * (1 - during(t, b.selfQ, b.selfTen, 0.3, 0.2))
  const sumAt = self > 0.5 ? b.selfTen : b.eq5
  const col = [pulse(t, b.p1, 1), pulse(t, b.p2, 1)]
  // the boxes leave first, then the long rows come in
  const many = enter(t, b.manyDim + 0.05, 0.4) * out
  return (
    <>
      <Term x={76} y={19} word="点积" gloss="对应相乘，再相加" color={DOT_C} size={3.8} o={during(t, b.dotWord, b.manyDim - 0.3, 0.4, 0.3) * out} scale={lerp(1.15, 1, spring(t, b.dotWord))} />
      {/* the rows, column by column */}
      <T x={64} y={ROW.a} size={2.6} weight={600} color={JIA_C} o={boxes * (1 - many)} anchor="end">
        甲
      </T>
      <T x={64} y={ROW.b} size={2.6} weight={600} color={self > 0.5 ? JIA_C : YI_C} o={boxes * (1 - many)} anchor="end">
        {self > 0.5 ? "甲" : "乙"}
      </T>
      <T x={64} y={ROW.p} size={2.4} color={MUTED} o={prodO * boxes * (1 - many)} anchor="end">
        乘积
      </T>
      {JIA.map((v, i) => (
        <React.Fragment key={i}>
          <Box x={COL[i]} y={ROW.a} o={boxes * (1 - many)} color={JIA_C} scale={1 + 0.15 * col[i]}>
            {num(v)}
          </Box>
          <Box x={COL[i]} y={ROW.b} o={boxes * (1 - many)} color={self > 0.5 ? JIA_C : YI_C} scale={1 + 0.15 * col[i]}>
            {num(rowB[i])}
          </Box>
          <T x={COL[i]} y={(ROW.b + ROW.p) / 2 + 0.6} size={2.4} color={MUTED} o={enter(t, b.mult, 0.3) * boxes * (1 - many)}>
            ×
          </T>
          <Box x={COL[i]} y={ROW.p} o={prodO * boxes * (1 - many)} color={FG} scale={lerp(1.2, 1, spring(t, b.mult + 0.3))}>
            {num(prod[i])}
          </Box>
        </React.Fragment>
      ))}
      <T x={(COL[0] + COL[1]) / 2} y={ROW.p} size={2.6} weight={600} o={enter(t, b.sum, 0.3) * prodO * boxes * (1 - many)}>
        +
      </T>
      <T x={86} y={ROW.p} size={3.4} weight={600} o={sumO * boxes * (1 - many)} anchor="start" className="tabular">
        = <span style={{ color: DOT_C, display: "inline-block", transform: `scale(${lerp(1.3, 1, spring(t, sumAt))})` }}>{num(sum)}</span>
      </T>
      <T x={76} y={49.5} size={2.6} o={during(t, b.inOut, b.selfQ - 0.2) * out}>
        两个向量进去，一个数出来
      </T>
      <T x={76} y={49.5} size={2.6} color={JIA_C} o={during(t, b.sameLen - 0.2, b.manyDim - 0.3, 0.45, 0.3) * out} className="tabular">
        √{FILM_NUMBERS.self} ≈ {FILM_NUMBERS.lenJia}：正好是甲的长度
      </T>
      {/* 几百维: three rows of the 300-number vectors and their sum */}
      <T x={76} y={20} size={2.8} weight={600} o={many}>
        {STRIP.a.length} 维的两个向量
      </T>
      <Strip
        t={t}
        y={28}
        o={many}
        rows={[
          { v: STRIP.a, at: b.manyDim + 0.05 },
          { v: STRIP.c, at: b.manyDim + 0.4 },
          { v: STRIP.prod, at: b.manyProd, color: MUTED },
        ]}
      />
      <Svg>
        <path d="M57 35.5 H93" stroke={MUTED} strokeWidth={0.18} opacity={many * enter(t, b.manyProd, 0.3)} />
      </Svg>
      <T x={76} y={45} size={3.2} weight={600} o={many * enter(t, b.oneSum, 0.4)} className="tabular">
        {STRIP.a.length} 个乘积加起来 = <span style={{ color: DOT_C }}>{num(STRIP.sum)}</span>
      </T>
    </>
  )
}

// ── 3 正负看方向 ──────────────────────────────────────────────────────────────
function ChapterThree({ t, b, yi }: Scene) {
  if (t < b.shadow - 0.5 || t > b.stretch + 1) return null
  const out = 1 - enter(t, b.stretch - 0.2, 0.5)
  const d = dot(JIA, yi.v)
  const pr = projection(JIA, yi.v) ?? 0
  const live = enter(t, b.turn + 0.25, 0.4) * out
  const formula = during(t, b.lenJia - 0.2, b.turn - 0.25, 0.45, 0.4) * out
  const sign = (at: number, z: number) => during(t, at, z, 0.3, 0.3) * out
  // 「这个数说明了什么」: the dot product of 甲 and 乙 asks its question until the formula takes its place
  const asks = during(t, b.shadow, b.lenJia - 0.3, 0.45, 0.4) * out
  return (
    <>
      <T x={76} y={30} size={3.2} weight={600} o={asks} className="tabular">
        <span style={{ color: DOT_C }}>点积</span> = {num(FILM_NUMBERS.dot)}
      </T>
      <T x={76} y={36} size={2.8} color={MUTED} o={asks * enter(t, b.meaning, 0.4)}>
        说明了什么？
      </T>
      <Term x={76} y={16} word="投影" gloss="像乙投下的影子" color={PROJ_C} size={3.8} o={enter(t, b.projWord, 0.4) * out} scale={lerp(1.15, 1, spring(t, b.projWord))} />
      <T x={76} y={30} size={2.8} o={formula}>
        点积 = <span style={{ color: JIA_C }}>甲的长度</span> × <span style={{ color: PROJ_C }}>投影</span>
      </T>
      <T x={76} y={37} size={3.2} weight={600} o={formula * enter(t, b.timesProj, 0.4)} className="tabular">
        <span style={{ color: JIA_C }}>{FILM_NUMBERS.lenJia}</span> × <span style={{ color: PROJ_C }}>{FILM_NUMBERS.proj}</span> ≈ <span style={{ color: DOT_C }}>{num(FILM_NUMBERS.dot)}</span>
      </T>
      {/* live, while 乙 turns */}
      <T x={66} y={29} size={2.6} color={MUTED} o={live} anchor="start">
        夹角
      </T>
      <T x={92} y={29} size={2.8} weight={600} o={live} anchor="end" className="tabular">
        {Math.round(angleBetween(JIA, yi.v) ?? 0)}°
      </T>
      <T x={66} y={34} size={2.6} color={PROJ_C} o={live} anchor="start">
        投影
      </T>
      <T x={92} y={34} size={2.8} weight={600} color={PROJ_C} o={live} anchor="end" className="tabular">
        {f2(pr)}
      </T>
      <T x={66} y={40} size={2.8} color={DOT_C} o={live} anchor="start">
        点积
      </T>
      <T x={92} y={40} size={3.4} weight={600} color={DOT_C} o={live} anchor="end" className="tabular">
        {f2(d)}
      </T>
      <T x={76} y={47.5} size={3.2} weight={600} color={DOT_C} o={sign(b.positive - 0.1, b.square)}>
        小于 90°：正的
      </T>
      <T x={76} y={47.5} size={3.2} weight={600} color={DOT_C} o={sign(b.zeroVal - 0.1, b.further)} scale={lerp(1.2, 1, spring(t, b.zeroVal - 0.1))}>
        垂直：正好是 0
      </T>
      <T x={76} y={47.5} size={3.2} weight={600} color={DOT_C} o={sign(b.negative - 0.1, b.stretch - 0.2)}>
        大于 90°：负的
      </T>
      <T x={76} y={52} size={2.4} color={MUTED} o={sign(b.opposite, b.stretch - 0.2)}>
        投影落在甲的反方向，记成负数
      </T>
    </>
  )
}

// ── 4 长度也算在里面 ──────────────────────────────────────────────────────────
function ChapterFour({ t, b, yi }: Scene) {
  if (t < b.stretch - 0.5 || t > b.cos + 1) return null
  const out = 1 - enter(t, b.cos - 0.2, 0.5)
  const d = dot(JIA, yi.v)
  const pr = projection(JIA, yi.v) ?? 0
  const o = enter(t, b.keepDir - 0.3, 0.4) * out
  const after = enter(t, b.twice + 0.5, 0.4)
  return (
    <>
      <T x={76} y={16} size={3} weight={600} o={enter(t, b.notOnly, 0.4) * out}>
        点积不只看方向
      </T>
      <T x={66} y={24} size={2.6} color={YI_C} o={o} anchor="start">
        乙的长度
      </T>
      <T x={92} y={24} size={2.8} weight={600} color={YI_C} o={o} anchor="end" className="tabular">
        {f2(length(yi.v))}
      </T>
      <T x={66} y={29.5} size={2.6} color={PROJ_C} o={o} anchor="start">
        投影
      </T>
      <T x={92} y={29.5} size={2.8} weight={600} color={PROJ_C} o={o} anchor="end" className="tabular">
        {f2(pr)}
      </T>
      <T x={66} y={35.5} size={2.8} color={DOT_C} o={o} anchor="start">
        点积
      </T>
      <T x={92} y={35.5} size={3.4} weight={600} color={DOT_C} o={o} anchor="end" className="tabular" scale={lerp(1.25, 1, spring(t, b.ten2))}>
        {f2(d)}
      </T>
      <T x={76} y={41} size={2.4} color={MUTED} o={o * after} className="tabular">
        方向不变：长度、投影、点积都 × 2
      </T>
      <T x={76} y={46.5} size={2.8} weight={600} o={during(t, b.closer - 0.2, b.cos - 0.2) * out}>
        点积大：方向更近？
      </T>
      <T x={76} y={50.8} size={2.8} weight={600} color={DOT_C} o={during(t, b.longer - 0.1, b.cos - 0.2) * out}>
        也可能只是更长
      </T>
    </>
  )
}

// ── 5 余弦相似度：只看方向 ─────────────────────────────────────────────────────
const BAR = { x0: 60, x1: 92, y: 38 }
const barX = (c: number) => lerp(BAR.x0, BAR.x1, (c + 1) / 2)

function ChapterFive({ t, b, yi }: Scene) {
  if (t < b.cos - 0.5 || t > b.todo1 + 1) return null
  const out = 1 - enter(t, b.uses - 0.2, 0.5)
  const c = cosine(JIA, yi.v) ?? 0
  const barO = enter(t, b.between - 0.3, 0.4) * out
  const named = (at: number) => enter(t, at, 0.3) * barO * (1 - enter(t, b.why - 0.2, 0.4))
  const stretched = enter(t, b.stretch2 + 0.6, 0.3)
  const values = during(t, b.cos71 - 0.4, b.uses - 0.2)
  const [lenA, lenB, d] = [f2(LEN_JIA), f2(length(yi.v)), dot(JIA, yi.v)]
  // the three cards: where the dot product and the cosine come back later
  // each line of a card comes in as it is said; the last line of each is the point, in colour
  const cards = [
    { x: 18, at: b.uses + 0.5, head: "一个神经元", body: [["输入和它那一串权重", b.uses + 0.8], ["先做点积", b.uses + 1.2]] as const, c: DOT_C },
    { x: 50, at: b.attn, head: "注意力", body: [["给每个位置打分", b.attn + 0.3], ["用的也是点积", b.alsoDot - 0.1]] as const, c: DOT_C },
    { x: 82, at: b.wordVec, head: "一篇词向量的论文", body: [["回答类比题时", b.analogy - 0.1], ["找离算出的向量最近的词", b.nearest - 0.8], ["比远近用余弦", b.byCos - 0.2]] as const, c: COS_C },
  ]
  const cardsO = during(t, b.uses, b.todo1 - 0.3)
  return (
    <>
      <T x={76} y={15} size={3.2} weight={600} o={during(t, b.onlyDir, b.cosWord - 0.2, 0.4, 0.3)}>
        只想比方向
      </T>
      <Term x={76} y={15} word="余弦相似度" gloss="只看方向" color={COS_C} size={3.8} o={enter(t, b.cosWord, 0.4) * out} scale={lerp(1.15, 1, spring(t, b.cosWord))} />
      <T x={76} y={26} size={2.6} o={enter(t, b.divide, 0.4) * out}>
        <span style={{ color: DOT_C }}>点积</span> ÷ (<span style={{ color: JIA_C }}>甲的长度</span> × <span style={{ color: YI_C }}>乙的长度</span>)
      </T>
      {/* −1 … 1 */}
      <Svg>
        <path d={`M${BAR.x0} ${BAR.y}H${BAR.x1}`} stroke={MUTED} strokeWidth={0.3} opacity={barO} />
        {[-1, 0, 1].map((v) => (
          <path key={v} d={`M${barX(v)} ${BAR.y - 1}V${BAR.y + 1}`} stroke={MUTED} strokeWidth={0.25} opacity={barO} />
        ))}
        <circle cx={barX(c)} cy={BAR.y} r={1.1} fill={COS_C} opacity={barO * enter(t, b.between + 0.2, 0.3)} />
      </Svg>
      {[-1, 0, 1].map((v) => (
        <T key={v} x={barX(v)} y={BAR.y + 3} size={2.6} color={MUTED} o={barO} className="tabular">
          {num(v)}
        </T>
      ))}
      <T x={barX(c)} y={BAR.y - 3} size={2.8} weight={600} color={COS_C} o={barO * enter(t, b.between + 0.2, 0.3)} className="tabular">
        {f2(c)}
      </T>
      <T x={76} y={46} size={2.6} o={named(b.sameDir)}>
        方向相同 1
      </T>
      <T x={76} y={49.5} size={2.6} o={named(b.perp0)}>
        互相垂直 0
      </T>
      <T x={76} y={53} size={2.6} o={named(b.oppDir)}>
        方向相反 −1
      </T>
      <T x={76} y={30.5} size={2.6} color={MUTED} o={during(t, b.angle45 - 0.2, b.uses - 0.2)} className="tabular">
        夹角 {Math.round(angleBetween(JIA, yi.v) ?? 0)}°，余弦 {f2(c)}
      </T>
      <T x={76} y={46.5} size={3} weight={600} o={values} className="tabular">
        <span style={{ color: DOT_C }}>{f2(d)}</span> ÷ ({lenA} × <span style={{ color: YI_C }}>{lenB}</span>) ≈ <span style={{ color: COS_C }}>{f2(c)}</span>
      </T>
      <T x={76} y={51.5} size={2.8} weight={600} color={COS_C} o={during(t, b.removed - 0.1, b.uses - 0.2) * stretched}>
        长度被除掉了
      </T>
      {/* where it comes back */}
      <T x={50} y={16} size={3} weight={600} color={MUTED} o={cardsO}>
        后面的课里
      </T>
      <Svg>
        {cards.map((k) => (
          <rect key={k.x} x={k.x - 15} y={21} width={30} height={22} rx={1.4} fill="none" stroke={MUTED} strokeWidth={0.22} opacity={cardsO * enter(t, k.at - 0.1, 0.4)} />
        ))}
      </Svg>
      {cards.map((k) => (
        <React.Fragment key={k.x}>
          <T x={k.x} y={26.8} size={3} weight={600} o={cardsO * enter(t, k.at - 0.1, 0.4)}>
            {k.head}
          </T>
          {k.body.map(([line, at], i) => {
            const last = i === k.body.length - 1
            return (
              <T key={i} x={k.x} y={32.6 + i * 3.9} size={line.length > 9 ? 2.4 : 2.6} color={last ? k.c : MUTED} weight={last ? 600 : 400} o={cardsO * enter(t, at, 0.4)}>
                {line}
              </T>
            )
          })}
        </React.Fragment>
      ))}
    </>
  )
}

// ── 6 接下来动手做什么 ─────────────────────────────────────────────────────────
function ChapterSix({ t, b, yi }: Scene) {
  if (t < b.todo1 - 0.3) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  const d = dot(JIA, yi.v)
  const sign = d > 1e-9 ? "正" : d < -1e-9 ? "负" : "0"
  return (
    <>
      <T x={24} y={9} size={2.8} weight={600} color={DOT_C} o={card * enter(t, b.lab1, 0.4) * (1 - enter(t, b.target - 0.4, 0.4))} className="tabular">
        点积 {f2(d)}（{sign}）
      </T>
      <T x={56} y={12} size={2.8} anchor="start" weight={600} o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={59.6} y={16.6} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.signs - 0.2, 0.4)}>
        点积什么时候为正、为零、为负
      </T>
      <T x={59.6} y={22} size={2.6} anchor="start" o={card * enter(t, b.twoWays - 0.2, 0.4)}>
        盯住两种算法的得数：
      </T>
      <T x={59.6} y={26.2} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.way1 - 0.1, 0.4)}>
        对应相乘，再相加
      </T>
      <T x={63} y={29.8} size={2.6} anchor="start" weight={600} o={card * enter(t, b.way1 + 0.2, 0.4)} className="tabular">
        {JIA.map((v, i) => `${num(v)} × ${num(YI_START[i])}`).join(" + ")} = {num(FILM_NUMBERS.dot)}
      </T>
      <T x={59.6} y={33.8} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.way2 - 0.1, 0.4)}>
        甲的长度 × 投影
      </T>
      <T x={63} y={37.4} size={2.6} anchor="start" weight={600} o={card * enter(t, b.way2 + 0.2, 0.4)} className="tabular">
        {FILM_NUMBERS.lenJia} × {FILM_NUMBERS.proj} ≈ {num(FILM_NUMBERS.dot)}
      </T>
      <T x={56} y={43} size={2.8} anchor="start" weight={600} o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={59.6} y={47.2} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.toggle - 0.1, 0.4)}>
        {MEASURE_LABEL.dot} ⇄ {MEASURE_LABEL.cos}
      </T>
      <T x={59.6} y={51} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.stretchTwo - 0.1, 0.4)}>
        把 2 号拉长、缩短，看名次变不变
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "向量与点积",
  audio,
  timing,
  // 乙's projection drawn on 甲's line, the formula beside it
  poster: timing.beats.timesProj + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function VectorsFilm() {
  return <LessonFilm film={film} />
}
