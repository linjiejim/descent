import * as React from "react"
import { trace } from "@/lab/colors"
import { BOUNDARY_COLOR, CLASS_COLOR, WRONG_COLOR, linesPath, regionPaths } from "@/widgets/generalize/BoundaryPlot"
import { LAB_TITLE as LAB2 } from "@/widgets/generalize/FeatureLab"
import { LAB_TITLE as LAB1 } from "@/widgets/generalize/LiftLab"
import {
  DATASETS,
  DATASET_ORDER,
  FEATURE_SETS,
  FRAMES,
  LAB_FEATURES,
  LONG_RUN,
  PLANE_START,
  TRAIN,
  classifier,
  dataset,
  fitOf,
  lift,
  picture,
  planeCircle,
  radiusCircle,
  radiusPlaneHeight,
  scoresAt,
  segmentInFrame,
  snapshots,
  spiralPhase,
  type Classifier,
  type DatasetId,
  type Frame,
} from "@/widgets/generalize/boundary"
import { f2, pct } from "@/widgets/generalize/boundary-format"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, spring, type LessonFilmDef, type StageProps, type Vec3, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 决策边界与特征, about 4 min (draft timing), five chapters. One actor carries the whole film: the 200 points,
 * each keeping its index and its class from start to end (all three data sets put class i % 2 on point i). They are
 * the moons, glide into the ring, are lifted into 3D and set down again, glide into the spirals, spread into the
 * spiral features' plane, go back to the spirals, and end as the ring under the closing card. The plot (left,
 * 60 × 45 units, 4 : 3) is the hero; the right third carries the words and the arithmetic; the legend sits on the
 * top row, right of the chapter mark.
 *
 * 1 决策边界
 *   one moons point ringed; right, its two class scores (the trained model's own) → softmax → two probability bars
 *   → 判成 → its (x₁, x₂) → all 200 points come in, two classes → the plot is painted column by column, the class the
 *   model gives each spot → the boundary appears where the colours meet (Term 决策边界) → a point on it: s₀ = s₁,
 *   各 0.50 → the score as a weighted sum plus a constant, 权重 → the two scores subtracted: 权重有差别时 → 是一条直线
 *   → the training replays: the line from the seeded start to step 600 (the real snapshots, blended between two of
 *   them, so the label says 第 a → b 步 until it rests on one), turning and sliding → 弯不了.
 * 2 一条直线分不开          carried by the points: each glides from its moons spot to its ring spot
 *   three lines tried, each with its count of wrong points (better side) → the trained line, its sides, the wrong
 *   points ringed, 53.5% lands; 随便猜 50% → Term 线性可分, 这一份：不是 → 600 步 53.5%, 4000 步 53.5% → 只画得出直线.
 * 3 加一个特征              carried by the points, which stay; the line fades
 *   Term 特征; the chips x₁ x₂, then an empty third → one point: its radius drawn, 0.xx² + 0.xx² = 0.xx, the third
 *   chip fills → the camera tilts the plot into 3D and the points rise to x₁² + x₂² (air) on the bowl's rings →
 *   the trained plane (x₁, x₂, x₁² + x₂²) slides down between the low and the high, with the circle where it cuts
 *   the bowl; the formula with its third term → 特征里：边界是平的 (still in 3D) → the camera tilts back to straight
 *   down: the same circle, now flat on the plot (glass) → 回到原来的平面：这次是圆 → 200 / 200.
 * 4 特征要对上形状          carried by the points: from the ring into the spirals
 *   the three second-degree chips → the trained boundary (a hyperbola here), the curve family named → 45.5%, wrong
 *   ringed (all gone at 「可如果知道」) → the drawing rule → θ − 3πr, one about 0 and one about π → the two spiral
 *   features → the points glide into the features' plane, one spiral
 *   left, one right, the trained line between them → 200 / 200 → Term 特征工程, no recipe → back into the spirals:
 *   the 2nd- and 3rd-degree boundaries one after the other (no accuracy: the experiment has it) →
 *   noise, 过拟合 → a diagram (示意): inputs → 前面几层 → 学出来的特征 → 各类的分数 → 分数最高的类.
 * 5 接下来动手做什么        carried by the points: from the spirals into the ring, smaller, on the left
 *   the first experiment's start (a level plane at height 1: a circle of radius 1) beside the closing card: the two
 *   experiments by their titles on the page, what to move, what to watch; at 「三份数据」 the points run through the
 *   three sets (points only). The film does not show how varying the first experiment's tilt moves or grows the
 *   circle, or how quadratic features perform on the moons: the two guesses on the page ask those.
 *
 * Every number comes from @/widgets/generalize/boundary, the experiments' own trained weights and functions;
 * film.test.ts checks the ones the narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
type Beats = StageProps["b"]

// ── colours ──────────────────────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const C0 = CLASS_COLOR[0]
const C1 = CLASS_COLOR[1]
const FEAT_C = trace.weights // features
const NUM_C = trace.second // a computed number

// ── the numbers: all computed ────────────────────────────────────────────────
const N = dataset("circles").points.length
const MOONS = classifier("moons", "linear")
const RING_LINE = classifier("circles", "linear")
const RING_R = classifier("circles", "radius")
const SPIRAL_Q = classifier("spirals", "quad")
const SPIRAL_C = classifier("spirals", "cubic")
const SPIRAL_F = classifier("spirals", "spiral")
const MOON_SNAPS = snapshots("moons", "linear")

function nearest(id: DatasetId, at: [number, number], cls: number) {
  const { points, labels } = dataset(id)
  let best = -1
  let d = Infinity
  points.forEach(([a, b], i) => {
    const e = Math.hypot(a - at[0], b - at[1])
    if (labels[i] === cls && e < d) {
      d = e
      best = i
    }
  })
  return best
}

/** The moons point chapter 1 asks the model about: the upper moon's point nearest (−0.3, 0.9). */
const HERO = nearest("moons", [-0.3, 0.9], 0)
const HERO_XY = dataset("moons").points[HERO]
const HERO_S = scoresAt("moons", "linear", HERO_XY[0], HERO_XY[1])
const softmax2 = ([a, b]: [number, number]) => {
  const m = Math.max(a, b)
  const ea = Math.exp(a - m)
  const eb = Math.exp(b - m)
  return [ea / (ea + eb), eb / (ea + eb)] as const
}
const HERO_P = softmax2(HERO_S)
/** A point on the moons boundary: the foot of the perpendicular from the plot's centre. There s₀ = s₁. */
const ON_LINE = (() => {
  const fr = FRAMES.moons
  const cx = (fr.x[0] + fr.x[1]) / 2
  const cy = (fr.y[0] + fr.y[1]) / 2
  const [w1, w2] = MOONS.w
  const k = (w1 * cx + w2 * cy + MOONS.c) / (w1 * w1 + w2 * w2)
  return [cx - k * w1, cy - k * w2] as const
})()
const ON_LINE_S = scoresAt("moons", "linear", ON_LINE[0], ON_LINE[1])
/** The ring point chapter 3 computes x₁² + x₂² for: the ring point nearest (0.85, 0.45). */
const EX = nearest("circles", [0.85, 0.45], 0)
const EX_XY = dataset("circles").points[EX]

/** Three lines tried on the ring in chapter 2 (normal angle, offset): each counted with the better side assignment. */
const TRIALS = [
  { a: 0, d: 0.05 },
  { a: 2.25, d: 0.55 },
  { a: -0.45, d: -0.35 },
].map(({ a, d }) => {
  const { points, labels } = dataset("circles")
  const side = points.map(([x, y]) => (x * Math.cos(a) + y * Math.sin(a) > d ? 1 : 0))
  const wrongA = side.filter((s, i) => s !== labels[i]).length
  return { a, d, wrong: Math.min(wrongA, N - wrongA) }
})

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  n: N,
  hero: { s0: f2(HERO_S[0]), s1: f2(HERO_S[1]), p0: f2(HERO_P[0]), p1: f2(HERO_P[1]), x: f2(HERO_XY[0]), y: f2(HERO_XY[1]), label: dataset("moons").labels[HERO] },
  onLine: { s0: f2(ON_LINE_S[0]), s1: f2(ON_LINE_S[1]) },
  moonSteps: MOON_SNAPS.map((s) => s.step),
  ringLine: { acc: pct(fitOf(RING_LINE).accuracy), right: fitOf(RING_LINE).right },
  long: { steps: LONG_RUN.steps, acc: pct(LONG_RUN.accuracy), trainSteps: TRAIN.steps },
  trials: TRIALS.map((t) => t.wrong),
  example: { x: f2(EX_XY[0]), y: f2(EX_XY[1]), h: f2(lift(EX_XY[0], EX_XY[1])) },
  radius: { right: fitOf(RING_R).right, circle: radiusCircle(RING_R) },
  spiralQuad: { acc: pct(fitOf(SPIRAL_Q).accuracy), right: fitOf(SPIRAL_Q).right },
  spiralFeat: { right: fitOf(SPIRAL_F).right },
  quadTerms: FEATURE_SETS.quad.names.slice(FEATURE_SETS.linear.names.length),
  labs: { first: LAB1, second: LAB2, data: DATASET_ORDER.length, features: LAB_FEATURES.length },
  endPlane: planeCircle(PLANE_START)!,
}

// ── the plot ─────────────────────────────────────────────────────────────────
interface Box {
  x: number
  y: number
  w: number
  h: number
}
/** The hero plot: 60 × 45 units (4 : 3, like every frame), top-left at (3, 7.5). */
const PLOT: Box = { x: 3, y: 7.5, w: 60, h: 45 }
/** The closing card's smaller plot. */
const SMALL: Box = { x: 3, y: 10, w: 42, h: 31.5 }
/** The right column's centre. */
const RX = 81.5

const toStage = (fr: Frame, [a, b]: readonly [number, number], box: Box = PLOT): [number, number] => [
  box.x + ((a - fr.x[0]) / (fr.x[1] - fr.x[0])) * box.w,
  box.y + box.h - ((b - fr.y[0]) / (fr.y[1] - fr.y[0])) * box.h,
]

/** The spiral features' plane (cos, sin of the phase): the unit circle fits with room, 4 : 3. */
const FEAT_FRAME: Frame = { x: [-1.6, 1.6], y: [-1.2, 1.2] }
const featAt = (x: number, y: number): [number, number] => {
  const p = spiralPhase(x, y)
  return [Math.cos(p), Math.sin(p)]
}

// 3D: the ring lifted. TOP is the plot itself seen straight down; TILT looks at it from the front and above.
const RF = FRAMES.circles
const S_TOP = PLOT.w / (RF.x[1] - RF.x[0])
const TOP: View3 = { yaw: 0, pitch: Math.PI / 2, scale: S_TOP, cx: PLOT.x - RF.x[0] * S_TOP, cy: PLOT.y + PLOT.h + RF.y[0] * S_TOP }
const TILT: View3 = { yaw: -0.5, pitch: 0.55, scale: S_TOP * 1.12, cx: PLOT.x + PLOT.w / 2, cy: PLOT.y + PLOT.h * 0.8 }
/** Heights on the stage: x₁² + x₂² times this. */
const HZ = 0.85

// ── time helpers ─────────────────────────────────────────────────────────────
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

// ── where the points are ─────────────────────────────────────────────────────
type Where = DatasetId | "features" | "end" | "endMoons" | "endSpirals"

interface Pose {
  /** stage x, y of every point */
  xy: [number, number][]
  /** how far the plot is tilted into 3D (0 flat, 1 TILT), how far the points are lifted */
  tilt: number
  rise: number
  view: View3
}

function flatSpot(where: Where, i: number): [number, number] {
  if (where === "features") return toStage(FEAT_FRAME, featAt(...dataset("spirals").points[i]))
  if (where === "end") return toStage(RF, dataset("circles").points[i], SMALL)
  if (where === "endMoons") return toStage(FRAMES.moons, dataset("moons").points[i], SMALL)
  if (where === "endSpirals") return toStage(FRAMES.spirals, dataset("spirals").points[i], SMALL)
  return toStage(FRAMES[where], dataset(where).points[i])
}

/** The points' path through the film: each glide to the next place, in time order. They start as the moons. */
function legs(b: Beats): { to: Where; at: number; dur: number }[] {
  return [
    { to: "circles", at: b.ring - 0.2, dur: 1.8 },
    { to: "spirals", at: b.spiral + 0.1, dur: 1.8 },
    { to: "features", at: b.inFeat - 0.2, dur: 1.8 },
    { to: "spirals", at: b.higher - 0.7, dur: 1.4 },
    { to: "end", at: b.todo1 - 0.3, dur: 1.6 },
    { to: "endMoons", at: b.threeData - 0.3, dur: 0.8 },
    { to: "endSpirals", at: b.threeData + 1.1, dur: 0.8 },
    { to: "end", at: b.howBent - 0.2, dur: 0.8 },
  ]
}

export function poseAt(t: number, b: Beats, still = false): Pose {
  // tilt up into 3D at 「当作高度」, back down at 「正上方」; the points rise with it and stay up (from straight above,
  // the height doesn't show), and come down when the spirals take over
  const tilt = move(t, b.height - 0.2, 1.6, still) * (1 - move(t, b.top - 0.3, 1.5, still))
  const rise = move(t, b.up - 0.1, 1.4, still) * (1 - enter(t, b.spiral, 0.3))
  const view = lerpView(TOP, TILT, tilt)
  const L = legs(b)
  const next = L.findIndex((l) => t < l.at)
  const k = next === -1 ? L.length - 1 : next - 1 // the glide under way or last finished; −1 before the first
  const from: Where = k <= 0 ? "moons" : L[k - 1].to
  const to: Where = k < 0 ? "moons" : L[k].to
  const p = k < 0 ? 0 : move(t, L[k].at, L[k].dur, still)
  const { points } = dataset("circles")
  const xy = points.map((_, i) => {
    const a = flatSpot(from, i)
    const c = flatSpot(to, i)
    return [lerp(a[0], c[0], p), lerp(a[1], c[1], p)] as [number, number]
  })
  // while the ring is on the plot (after it arrives, before the spirals leave) the points live in 3D
  if (to === "circles" && p >= 1) {
    points.forEach(([x, y], i) => {
      const [sx, sy] = project(view, [x, y, lift(x, y) * HZ * rise])
      xy[i] = [sx, sy]
    })
  }
  return { xy, tilt, rise, view }
}

// ── small parts ──────────────────────────────────────────────────────────────
function Mark({ x, y, cls, o = 1, r = 0.62 }: { x: number; y: number; cls: number; o?: number; r?: number }) {
  if (o <= 0.002) return null
  const c = CLASS_COLOR[cls]
  return cls === 0 ? <circle cx={x} cy={y} r={r} fill={c} fillOpacity={0.85 * o} stroke={c} strokeOpacity={o} strokeWidth={0.12} /> : <rect x={x - r * 0.88} y={y - r * 0.88} width={r * 1.76} height={r * 1.76} fill={c} fillOpacity={0.85 * o} stroke={c} strokeOpacity={o} strokeWidth={0.12} />
}

function Ring({ x, y, o, r = 1.05, color = WRONG_COLOR, width = 0.16 }: { x: number; y: number; o: number; r?: number; color?: string; width?: number }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={width} opacity={o} />
}

const fillCache = new WeakMap<Uint8Array, Map<string, [string, string]>>()
/** The two classes' regions of a classifier, as two filled paths over a box (stage units, origin at the box). */
function RegionFill({ cells, w, h }: { cells: Uint8Array; w: number; h: number }) {
  let byBox = fillCache.get(cells)
  if (!byBox) fillCache.set(cells, (byBox = new Map()))
  const key = `${w}x${h}`
  let d = byBox.get(key)
  if (!d) byBox.set(key, (d = regionPaths(cells, w, h)))
  return (
    <>
      <path d={d[0]} fill={C0} fillOpacity={0.13} stroke="none" />
      <path d={d[1]} fill={C1} fillOpacity={0.17} stroke="none" />
    </>
  )
}

/** A classifier's shaded regions and its boundary over its data's frame. */
function Regions({ m, o, box = PLOT, line = true, shade = true, lineO = 1 }: { m: Classifier; o: number; box?: Box; line?: boolean; shade?: boolean; lineO?: number }) {
  if (o <= 0.002) return null
  const pic = picture(m)
  return (
    <g opacity={o} transform={`translate(${box.x} ${box.y})`}>
      {shade && <RegionFill cells={pic.cells} w={box.w} h={box.h} />}
      {line && <path d={linesPath(pic.boundary, FRAMES[m.data], box.w, box.h)} fill="none" stroke={BOUNDARY_COLOR} strokeWidth={0.4} opacity={lineO} />}
    </g>
  )
}

/** A straight line w₁u + w₂v + c = 0 across a frame, on the plot. */
function LineIn({ w1, w2, c, frame, o, width = 0.4, dashed }: { w1: number; w2: number; c: number; frame: Frame; o: number; width?: number; dashed?: boolean }) {
  if (o <= 0.002) return null
  const seg = segmentInFrame(w1, w2, c, frame)
  if (!seg) return null
  const a = toStage(frame, seg[0])
  const d = toStage(frame, seg[1])
  return <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(d[0])} ${fx(d[1])}`} stroke={BOUNDARY_COLOR} strokeWidth={width} opacity={o} strokeDasharray={dashed ? "1 0.8" : undefined} />
}

/** A feature as a chip: its name in a rounded box. */
function Chip({ x, y, w, o, children, color = FEAT_C }: { x: number; y: number; w: number; o: number; children: React.ReactNode; color?: string }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - 2.2} width={w} height={4.4} rx={1} fill="none" stroke={color} strokeWidth={0.25} opacity={o} />
      </Svg>
      <T x={x} y={y} size={2.6} color={color} o={o}>
        {children}
      </T>
    </>
  )
}

/** A big result: the share, and n of 200 under it. */
function Score({ y, right, o, at, t, color = FG }: { y: number; right: number; o: number; at: number; t: number; color?: string }) {
  return (
    <>
      <T x={RX} y={y} size={4.4} weight={600} color={color} o={o} className="tabular" scale={lerp(1.2, 1, spring(t, at))}>
        {pct(right / N)}
      </T>
      <T x={RX} y={y + 4.6} size={2.4} color={MUTED} o={o} className="tabular">
        {N} 个点分对 {right} 个
      </T>
    </>
  )
}

/** Which mark is which class, on the top row right of the chapter mark. */
function Legend({ o, names }: { o: number; names: readonly string[] }) {
  if (o <= 0.002) return null
  const x = 66
  const y = 3.6
  const second = x + 3 + names[0].length * 2.4 + 2
  return (
    <>
      <Svg>
        <Mark x={x} y={y} cls={0} o={o} r={0.8} />
        <Mark x={second} y={y} cls={1} o={o} r={0.8} />
      </Svg>
      <T x={x + 1.6} y={y} size={2.4} anchor="start" o={o}>
        {names[0]}
      </T>
      <T x={second + 1.6} y={y} size={2.4} anchor="start" o={o}>
        {names[1]}
      </T>
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene {
  t: number
  b: Beats
  still: boolean
  pose: Pose
  /** ids for clip paths: several films (a contact sheet) share one page */
  uid: string
}

function Stage({ t, b, still }: StageProps) {
  const pose = poseAt(t, b, still)
  const uid = React.useId().replace(/[^A-Za-z0-9_-]/g, "")
  const s: Scene = { t, b, still, pose, uid }
  return (
    <>
      <Backdrops {...s} />
      <Points {...s} />
      <ChapterOne {...s} />
      <ChapterTwo {...s} />
      <ChapterThree {...s} />
      <ChapterFour {...s} />
      <ChapterFive {...s} />
      <Legends t={t} b={b} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

/** The legend of whichever data set is on the plot. */
function Legends({ t, b }: { t: number; b: Beats }) {
  return (
    <>
      <Legend o={during(t, b.twoKinds - 0.2, b.ring - 0.5)} names={DATASETS.moons.classes} />
      <Legend o={during(t, b.ring + 0.6, b.spiral - 0.2, 0.5, 0.3)} names={DATASETS.circles.classes} />
      <Legend o={during(t, b.spiral + 0.4, b.learn - 0.3)} names={DATASETS.spirals.classes} />
    </>
  )
}

/** What lies under the points: the plot's frame and every chapter's shading and boundaries. */
function Backdrops({ t, b, pose, uid }: Scene) {
  const frameO = enter(t, b.hook - 0.6, 0.6) * (1 - enter(t, b.learn - 0.3, 0.5)) * (1 - pose.tilt)
  // chapter 1: the moons model, painted column by column from 「每个位置」
  const sweep = clamp01((t - b.everywhere) / Math.max(0.8, b.meet - b.everywhere - 0.2))
  const train = during(t, b.train - 0.2, b.noBend + 0.2, 0.3, 0.6)
  const moonsShade = enter(t, b.everywhere, 0.2) * (1 - train) * (1 - enter(t, b.ring - 0.5, 0.5))
  const moonsLine = enter(t, b.meet - 0.1, 0.3) * (1 - train) * (1 - enter(t, b.ring - 0.5, 0.5))
  // chapter 2: the ring's trained line and its sides
  const ringLine = during(t, b.thisTime, b.feat - 0.2, 0.5, 0.6)
  // chapter 4: the spirals with three second-degree terms; later (「更高次」) the 2nd- then the 3rd-degree boundary
  const quadO = during(t, b.quadAdd + 0.3, b.ifKnow - 0.4, 0.6, 0.4)
  const bendQ = during(t, b.higher - 0.1, b.bendMore, 0.5, 0.4)
  const bendC = during(t, b.bendMore - 0.1, b.learn - 0.3, 0.5, 0.5)
  const featO = during(t, b.inFeat + 0.3, b.higher - 0.7, 0.6, 0.5)
  const clip = `db-sweep-${uid}`
  return (
    <Svg>
      <defs>
        <clipPath id={clip}>
          <rect x={PLOT.x} y={PLOT.y} width={PLOT.w * sweep} height={PLOT.h} />
        </clipPath>
      </defs>
      <rect x={PLOT.x} y={PLOT.y} width={PLOT.w} height={PLOT.h} fill="none" stroke="var(--border)" strokeWidth={0.2} opacity={frameO} />
      <g clipPath={`url(#${clip})`}>
        <Regions m={MOONS} o={moonsShade} line={false} />
      </g>
      <Regions m={MOONS} o={moonsLine} shade={false} />
      <TrainingLine t={t} b={b} />
      <Regions m={RING_LINE} o={ringLine} />
      <Regions m={SPIRAL_Q} o={quadO} />
      <Regions m={SPIRAL_Q} o={bendQ} shade={false} lineO={0.9} />
      <Regions m={SPIRAL_C} o={bendC} />
      <FeaturePlane t={t} b={b} o={featO} />
    </Svg>
  )
}

/** Chapter 1, 「训练改的是这些权重」: the moons line through the real training snapshots, step 0 to 600. */
function trainingNow(t: number, b: Beats) {
  const a = b.train + 0.2
  const z = b.noBend - 0.5
  const u = clamp01((t - a) / (z - a)) * (MOON_SNAPS.length - 1)
  const k = Math.min(MOON_SNAPS.length - 2, Math.floor(u))
  const f = easeInOut(u - k)
  const A = MOON_SNAPS[k].m
  const B = MOON_SNAPS[k + 1].m
  // between two recorded snapshots the line is a blend of them: say the range, and the exact step only when it rests on one
  const sa = MOON_SNAPS[k].step
  const sb = MOON_SNAPS[k + 1].step
  const label = f === 0 ? `第 ${sa} 步` : f === 1 ? `第 ${sb} 步` : `第 ${sa} → ${sb} 步`
  return { w1: lerp(A.w[0], B.w[0], f), w2: lerp(A.w[1], B.w[1], f), c: lerp(A.c, B.c, f), label }
}
function TrainingLine({ t, b }: { t: number; b: Beats }) {
  const o = during(t, b.train - 0.1, b.ring - 0.5, 0.3, 0.5)
  if (o <= 0.002) return null
  const l = trainingNow(t, b)
  return <LineIn w1={l.w1} w2={l.w2} c={l.c} frame={FRAMES.moons} o={o} width={0.45} />
}

/** Chapter 4: the spiral features' plane: its axes, the unit circle every point lands on, the trained line. */
function FeaturePlane({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const fr = FEAT_FRAME
  const [cx, cy] = toStage(fr, [0, 0])
  const r = PLOT.w / (fr.x[1] - fr.x[0])
  const lineO = enter(t, b.oneLine - 0.2, 0.5)
  const shadeO = enter(t, b.oneLine + 0.3, 0.6)
  // the frame cut by the trained line: one side each class
  const corners: [number, number][] = [
    [fr.x[0], fr.y[0]],
    [fr.x[1], fr.y[0]],
    [fr.x[1], fr.y[1]],
    [fr.x[0], fr.y[1]],
  ]
  const z = (p: [number, number]) => SPIRAL_F.w[0] * p[0] + SPIRAL_F.w[1] * p[1] + SPIRAL_F.c
  const half = (sign: number) => {
    const out: [number, number][] = []
    for (let i = 0; i < 4; i++) {
      const p = corners[i]
      const q = corners[(i + 1) % 4]
      const zp = sign * z(p)
      const zq = sign * z(q)
      if (zp >= 0) out.push(p)
      if (zp * zq < 0) {
        const s = zp / (zp - zq)
        out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s])
      }
    }
    return `M${out.map((p) => toStage(fr, p).map(fx).join(" ")).join("L")}Z`
  }
  return (
    <g opacity={o}>
      <g opacity={shadeO}>
        <path d={half(-1)} fill={C0} fillOpacity={0.13} stroke="none" />
        <path d={half(1)} fill={C1} fillOpacity={0.17} stroke="none" />
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={FAINT} strokeWidth={0.2} strokeDasharray="0.8 0.8" />
      <path d={`M${PLOT.x} ${fx(cy)}H${PLOT.x + PLOT.w}M${fx(cx)} ${PLOT.y}V${PLOT.y + PLOT.h}`} stroke={FAINT} strokeWidth={0.15} />
      <LineIn w1={SPIRAL_F.w[0]} w2={SPIRAL_F.w[1]} c={SPIRAL_F.c} frame={fr} o={lineO} width={0.45} />
    </g>
  )
}

/** The 200 points wherever the pose puts them; in 3D, the bowl and the plane drawn between the low and the high. */
function Points({ t, b, pose }: Scene) {
  const { labels } = dataset("circles")
  // before 「两百个点」 only the point the model is asked about; the rest come in grey and take their class's colour
  // at 「分成两类」
  const dots = Math.min(1, enter(t, b.dots - 0.3, 0.8) * (1 - enter(t, b.learn - 0.3, 0.5)) + enter(t, b.todo1 - 0.2, 0.6))
  if (dots <= 0.002 && t < b.learn) return <HeroOnly t={t} b={b} pose={pose} />
  if (dots <= 0.002) return null
  const kinds = enter(t, b.twoKinds - 0.2, 0.6)
  const ringWrong = fitOf(RING_LINE).wrong
  const quadWrong = fitOf(SPIRAL_Q).wrong
  const ringWrongO = during(t, b.acc - 0.3, b.feat - 0.2, 0.5, 0.5)
  const quadWrongO = during(t, b.acc455 - 0.2, b.ifKnow - 0.4, 0.4, 0.4)
  const in3d = t > b.height - 0.3 && t < b.spiral
  const { points } = dataset("circles")
  const low: number[] = []
  const high: number[] = []
  points.forEach(([x, y], i) => (in3d && lift(x, y) < radiusPlaneHeight(RING_R, x, y) ? low : high).push(i))
  const mark = (i: number) =>
    kinds < 1 && i !== HERO ? (
      <g key={i}>
        <circle cx={pose.xy[i][0]} cy={pose.xy[i][1]} r={0.62} fill={MUTED} stroke="none" opacity={dots * (1 - kinds) * 0.7} />
        <Mark x={pose.xy[i][0]} y={pose.xy[i][1]} cls={labels[i]} o={dots * kinds} />
      </g>
    ) : (
      <Mark key={i} x={pose.xy[i][0]} y={pose.xy[i][1]} cls={labels[i]} o={i === HERO ? 1 : dots} r={i === HERO && t < b.everywhere ? 0.8 : 0.62} />
    )
  return (
    <Svg>
      {in3d && <Bowl t={t} b={b} pose={pose} />}
      {low.map(mark)}
      {in3d && <LiftPlane t={t} b={b} pose={pose} />}
      {high.map(mark)}
      {ringWrong.map((i) => (
        <Ring key={`r${i}`} x={pose.xy[i][0]} y={pose.xy[i][1]} o={ringWrongO} />
      ))}
      {quadWrong.map((i) => (
        <Ring key={`q${i}`} x={pose.xy[i][0]} y={pose.xy[i][1]} o={quadWrongO} />
      ))}
      <HeroRing t={t} b={b} pose={pose} />
      <ExampleRadius t={t} b={b} pose={pose} />
    </Svg>
  )
}

/** Before the other 199 come in: only the point the model is asked about. */
function HeroOnly({ t, b, pose }: { t: number; b: Beats; pose: Pose }) {
  const [x, y] = pose.xy[HERO]
  return (
    <Svg>
      <Mark x={x} y={y} cls={FILM_NUMBERS.hero.label} o={enter(t, b.hook - 0.4, 0.5)} r={0.8} />
      <HeroRing t={t} b={b} pose={pose} />
    </Svg>
  )
}

function HeroRing({ t, b, pose }: { t: number; b: Beats; pose: Pose }) {
  const o = during(t, b.hook - 0.2, b.everywhere, 0.4, 0.5)
  if (o <= 0.002) return null
  const [x, y] = pose.xy[HERO]
  return <Ring x={x} y={y} o={o} r={1.8} color={FG} width={0.25} />
}

/** Chapter 3: the example point's distance from the centre, drawn. */
function ExampleRadius({ t, b, pose }: { t: number; b: Beats; pose: Pose }) {
  const o = during(t, b.oneMore, b.height - 0.2, 0.4, 0.4)
  if (o <= 0.002) return null
  const [ox, oy] = toStage(RF, [0, 0])
  const [x, y] = pose.xy[EX]
  const r = enter(t, b.dist - 0.2, 0.4)
  return (
    <g opacity={o}>
      <path d={`M${fx(ox)} ${fx(oy)}L${fx(x)} ${fx(y)}`} stroke={NUM_C} strokeWidth={0.4} opacity={r} />
      <circle cx={ox} cy={oy} r={0.45} fill={FG} stroke="none" opacity={r} />
      <circle cx={x} cy={y} r={1.6} fill="none" stroke={NUM_C} strokeWidth={0.3} />
    </g>
  )
}

/** Chapter 3: the bowl the points sit on, as rings at radii 0.3 … 1.2 and eight meridians. */
function Bowl({ t, b, pose }: { t: number; b: Beats; pose: Pose }) {
  const o = enter(t, b.up, 0.8) * (1 - enter(t, b.top - 0.2, 0.8)) * 0.8
  if (o <= 0.002) return null
  const v = pose.view
  const k = HZ * pose.rise
  const rings = [0.3, 0.6, 0.9, 1.2].map((r) => Array.from({ length: 73 }, (_, i) => [r * Math.cos((i / 72) * 2 * Math.PI), r * Math.sin((i / 72) * 2 * Math.PI), r * r * k] as Vec3))
  const meridians = Array.from({ length: 8 }, (_, j) =>
    Array.from({ length: 25 }, (_, i) => {
      const r = (i / 24) * 1.2
      const a = (j / 8) * 2 * Math.PI
      return [r * Math.cos(a), r * Math.sin(a), r * r * k] as Vec3
    }),
  )
  const path = (pts: Vec3[]) => pts.map((p, i) => `${i ? "L" : "M"}${project(v, p).slice(0, 2).map(fx).join(" ")}`).join("")
  return (
    <g opacity={o} fill="none" stroke={MUTED} strokeWidth={0.12}>
      {[...rings, ...meridians].map((l, i) => (
        <path key={i} d={path(l)} />
      ))}
    </g>
  )
}

/**
 * Chapter 3: the trained plane, sliding down into place, and the circle where it cuts the bowl. The circle is drawn
 * through the moving view, so when the camera comes back to straight down it is the boundary on the flat plot.
 */
function LiftPlane({ t, b, pose }: { t: number; b: Beats; pose: Pose }) {
  const v = pose.view
  const slide = 1 - move(t, b.planeIn - 0.3, 1.1, false)
  const planeO = enter(t, b.planeIn - 0.3, 0.5) * (1 - enter(t, b.top + 0.4, 0.8))
  const dz = slide * 0.7
  const H = 1.05
  const corner = (x: number, y: number): Vec3 => [x, y, (radiusPlaneHeight(RING_R, x, y) + dz) * HZ * pose.rise]
  const quad = [corner(-H, -H), corner(H, -H), corner(H, H), corner(-H, H)].map((p) => project(v, p).slice(0, 2).map(fx).join(" "))
  const c = radiusCircle(RING_R)
  const cut = Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * 2 * Math.PI
    const x = c.cx + c.r * Math.cos(a)
    const y = c.cy + c.r * Math.sin(a)
    return project(v, [x, y, radiusPlaneHeight(RING_R, x, y) * HZ * pose.rise]).slice(0, 2).map(fx).join(" ")
  })
  const cutO = enter(t, b.apart - 0.1, 0.5) * (1 - enter(t, b.spiral - 0.3, 0.4))
  return (
    <>
      {planeO > 0.002 && <path d={`M${quad.join("L")}Z`} fill={FG} fillOpacity={0.07 * planeO} stroke={FG} strokeWidth={0.2} strokeOpacity={planeO} />}
      {cutO > 0.002 && <path d={`M${cut.join("L")}`} fill="none" stroke={BOUNDARY_COLOR} strokeWidth={0.45} opacity={cutO} />}
    </>
  )
}

// ── 1 决策边界 ───────────────────────────────────────────────────────────────
function ChapterOne({ t, b }: Scene) {
  if (t > b.ring + 1) return null
  const { classes } = DATASETS.moons
  const askO = during(t, b.hook - 0.2, b.dots - 0.2, 0.4, 0.5)
  const scoreO = enter(t, b.score - 0.2, 0.4) * askO
  const barX = 79
  const barW = 11
  const bar = (p: number, y: number, c: string, label: string, at: number) => {
    const o = enter(t, at, 0.3) * askO
    return (
      <>
        <Svg>
          <rect x={barX} y={y - 1.2} width={barW} height={2.4} fill="none" stroke="var(--border)" strokeWidth={0.15} opacity={o} />
          <rect x={barX} y={y - 1.2} width={barW * p * clamp01((t - at) / 0.6)} height={2.4} fill={c} stroke="none" opacity={0.85 * o} />
        </Svg>
        <T x={barX - 1.2} y={y} size={2.4} anchor="end" color={c} o={o}>
          {label}
        </T>
        <T x={barX + barW + 1.2} y={y} size={2.4} anchor="start" o={enter(t, at + 0.4, 0.3) * askO} className="tabular">
          {f2(p)}
        </T>
      </>
    )
  }
  const [qx, qy] = toStage(FRAMES.moons, ON_LINE)
  const eqO = during(t, b.equal - 0.2, b.eachClass - 0.3, 0.4, 0.3)
  const stepLabel = trainingNow(t, b).label
  const trainO = during(t, b.train - 0.1, b.ring - 0.5, 0.4, 0.4)
  const sumO = during(t, b.eachClass + 0.1, b.train - 0.3, 0.4, 0.4)
  return (
    <>
      {/* the model asked about one point: two scores, softmax, two probabilities, a class */}
      <T x={RX} y={11} size={2.8} weight={600} o={askO}>
        分类模型
      </T>
      <T x={RX + 3} y={16.5} size={2.4} anchor="end" color={C0} o={scoreO}>
        {classes[0]}的分数
      </T>
      <T x={RX + 4.5} y={16.5} size={2.8} anchor="start" weight={600} color={C0} o={scoreO} className="tabular">
        {FILM_NUMBERS.hero.s0}
      </T>
      <T x={RX + 3} y={21} size={2.4} anchor="end" color={C1} o={enter(t, b.score + 0.2, 0.4) * askO}>
        {classes[1]}的分数
      </T>
      <T x={RX + 4.5} y={21} size={2.8} anchor="start" weight={600} color={C1} o={enter(t, b.score + 0.2, 0.4) * askO} className="tabular">
        {FILM_NUMBERS.hero.s1}
      </T>
      <T x={RX} y={26.5} size={2.6} o={enter(t, b.softmax - 0.1, 0.4) * askO}>
        softmax：变成概率
      </T>
      {bar(HERO_P[0], 31, C0, classes[0], b.softmax + 0.3)}
      {bar(HERO_P[1], 35, C1, classes[1], b.softmax + 0.5)}
      <T x={RX} y={41} size={3} weight={600} color={C0} o={enter(t, b.pick, 0.4) * askO}>
        判成：{classes[0]}
      </T>
      <T x={RX} y={46.5} size={2.6} color={MUTED} o={during(t, b.twoNums - 0.2, b.dots - 0.2, 0.4, 0.5)} className="tabular">
        这个点：({FILM_NUMBERS.hero.x}, {FILM_NUMBERS.hero.y})
      </T>
      <T x={RX} y={22} size={2.8} o={during(t, b.everywhere - 0.2, b.meet - 0.2, 0.4, 0.4)}>
        每个位置都问一遍
      </T>
      <T x={RX} y={27} size={2.4} color={MUTED} o={during(t, b.paintWord - 0.2, b.meet - 0.2, 0.4, 0.4)}>
        判成哪类，就涂哪类的颜色
      </T>
      {/* the boundary, and a point on it */}
      <Term x={RX} y={17} word="决策边界" gloss="两种颜色的交界" o={during(t, b.bWord - 0.1, b.eachClass - 0.3, 0.4, 0.3)} scale={lerp(1.15, 1, spring(t, b.bWord))} />
      <Svg>
        <circle cx={qx} cy={qy} r={1.3} fill="none" stroke={FG} strokeWidth={0.3} opacity={eqO} />
      </Svg>
      <T x={RX} y={30} size={2.4} color={MUTED} o={eqO}>
        圆圈处，两类的分数
      </T>
      <T x={RX} y={34.5} size={3} weight={600} o={eqO} className="tabular">
        <span style={{ color: C0 }}>{FILM_NUMBERS.onLine.s0}</span> = <span style={{ color: C1 }}>{FILM_NUMBERS.onLine.s1}</span>
      </T>
      <T x={RX} y={40} size={2.8} weight={600} o={during(t, b.half - 0.2, b.eachClass - 0.3, 0.4, 0.3)} className="tabular">
        概率各 0.50
      </T>
      {/* the score: a weighted sum plus a constant; two of them equal → a straight line */}
      <T x={RX} y={13} size={2.6} o={sumO}>
        每一类的分数
      </T>
      <T x={RX} y={18.5} size={3} o={sumO}>
        w₁x₁ + w₂x₂ <span style={{ opacity: enter(t, b.const - 0.1, 0.4) }}>+ b</span>
      </T>
      <T x={RX} y={23.5} size={2.4} color={MUTED} o={sumO}>
        加权和，再加一个常数
      </T>
      <T x={RX} y={27.5} size={2.4} color={MUTED} o={during(t, b.weight - 0.2, b.train - 0.3, 0.4, 0.4)}>
        w₁、w₂ 是权重：各乘一个坐标
      </T>
      <T x={RX} y={33.5} size={2.4} color={MUTED} o={during(t, b.minus - 0.3, b.train - 0.3, 0.4, 0.4)}>
        两类分数相减，仍是加权和加常数
      </T>
      <T x={RX} y={38} size={2.4} o={during(t, b.lineWord - 1.4, b.train - 0.3, 0.4, 0.4)}>
        权重有差别时，差为零的地方
      </T>
      <T x={RX} y={43.5} size={3.2} weight={600} o={during(t, b.lineWord - 0.1, b.train - 0.3, 0.4, 0.4)} scale={lerp(1.15, 1, spring(t, b.lineWord))}>
        是一条直线
      </T>
      {/* training replays */}
      <T x={RX} y={13} size={3} weight={600} o={trainO} className="tabular">
        训练{stepLabel}
      </T>
      <T x={RX} y={18.5} size={2.6} color={MUTED} o={trainO}>
        改的是权重和常数
      </T>
      <T x={RX - 6} y={27} size={3} weight={600} o={during(t, b.rotate - 0.1, b.ring - 0.5, 0.3, 0.4)}>
        会转
      </T>
      <T x={RX + 6} y={27} size={3} weight={600} o={during(t, b.shift - 0.1, b.ring - 0.5, 0.3, 0.4)}>
        会挪
      </T>
      <T x={RX} y={35} size={3.4} weight={600} color={WRONG_COLOR} o={during(t, b.noBend - 0.1, b.ring - 0.5, 0.3, 0.4)} scale={lerp(1.2, 1, spring(t, b.noBend))}>
        弯不了
      </T>
    </>
  )
}

// ── 2 一条直线分不开 ─────────────────────────────────────────────────────────
function ChapterTwo({ t, b }: Scene) {
  if (t < b.ring - 1 || t > b.feat + 1) return null
  const out = 1 - enter(t, b.feat - 0.3, 0.5)
  // three lines tried, one after another during 「放在哪」
  const span = Math.max(1.2, b.thisTime - b.anywhere - 0.2)
  const which = Math.min(2, Math.floor(clamp01((t - b.anywhere + 0.3) / span) * 3))
  const trialsO = during(t, b.anywhere - 0.3, b.thisTime - 0.25, 0.3, 0.25)
  const tr = TRIALS[which]
  const fit = fitOf(RING_LINE)
  return (
    <>
      <Svg>
        <LineIn w1={Math.cos(tr.a)} w2={Math.sin(tr.a)} c={-tr.d} frame={FRAMES.circles} o={trialsO} width={0.4} dashed />
      </Svg>
      <T x={RX} y={22} size={2.8} o={trialsO} className="tabular">
        这条线：分错 <span style={{ color: WRONG_COLOR, fontWeight: 600 }}>{tr.wrong}</span> 个
      </T>
      <T x={RX} y={14} size={2.6} o={during(t, b.thisTime, b.sepWord - 0.3) * out}>
        这一次训练出来的直线
      </T>
      <Score y={23} right={fit.right} o={during(t, b.acc - 0.2, b.sepWord - 0.3) * out} at={b.acc} t={t} color={WRONG_COLOR} />
      <T x={RX} y={35} size={2.6} color={MUTED} o={during(t, b.guess - 0.2, b.sepWord - 0.3) * out}>
        每点随机二选一，平均 50%
      </T>
      <Term x={RX} y={17} word="线性可分" gloss="一条直线能完全分开" o={during(t, b.sepWord - 0.1, b.again - 0.3) * out} scale={lerp(1.15, 1, spring(t, b.sepWord))} />
      <T x={RX} y={31} size={3} weight={600} color={WRONG_COLOR} o={during(t, b.notSep - 0.1, b.again - 0.3) * out}>
        这一份：不是
      </T>
      <T x={RX} y={16} size={2.8} o={during(t, b.again - 0.2, b.feat - 0.3)} className="tabular">
        训练 {FILM_NUMBERS.long.trainSteps} 步：{FILM_NUMBERS.ringLine.acc}
      </T>
      <T x={RX} y={21.5} size={2.8} o={during(t, b.steps - 0.2, b.feat - 0.3)} className="tabular">
        训练 {FILM_NUMBERS.long.steps} 步：{FILM_NUMBERS.long.acc}
      </T>
      <T x={RX} y={30} size={3.2} weight={600} o={during(t, b.onlyLine - 0.2, b.feat - 0.3)} scale={lerp(1.15, 1, spring(t, b.onlyLine))}>
        只画得出直线
      </T>
    </>
  )
}

// ── 3 加一个特征 ─────────────────────────────────────────────────────────────
function ChapterThree({ t, b, pose }: Scene) {
  if (t < b.feat - 1 || t > b.spiral + 1) return null
  const out = 1 - enter(t, b.spiral - 0.3, 0.5)
  const chipsO = during(t, b.feat + 0.2, b.height - 0.2, 0.4, 0.5)
  const third = enter(t, b.computed - 0.1, 0.4)
  const filled = enter(t, b.add, 0.4)
  const exO = during(t, b.sq - 0.2, b.height - 0.2, 0.4, 0.4)
  // where the two groups are once they are up, to name them
  const [lowX, lowY] = project(pose.view, [0.35, -0.35, 0.12 * HZ * pose.rise])
  // the rim's rightmost point on the stage: 「抬得高」 goes just right of it
  const [hiX, hiY] = Array.from({ length: 72 }, (_, i) => project(pose.view, [1.2 * Math.cos((i / 72) * 2 * Math.PI), 1.2 * Math.sin((i / 72) * 2 * Math.PI), 1.44 * HZ * pose.rise])).reduce((m, p) => (p[0] > m[0] ? p : m))
  const formulaO = during(t, b.stillSum - 0.2, b.top + 0.2, 0.4, 0.5)
  const upO = during(t, b.height - 0.1, b.planeIn - 0.3, 0.4, 0.4)
  return (
    <>
      <Term x={RX} y={12} word="特征" gloss="模型拿到的那几个数" o={during(t, b.featWord - 0.1, b.height - 0.2, 0.4, 0.5)} scale={lerp(1.15, 1, spring(t, b.featWord))} />
      <Chip x={70.5} y={22.5} w={7} o={chipsO}>
        x₁
      </Chip>
      <Chip x={79} y={22.5} w={7} o={chipsO}>
        x₂
      </Chip>
      <Chip x={90.5} y={22.5} w={13} o={chipsO * third} color={filled > 0.5 ? FEAT_C : FAINT}>
        {filled > 0.5 ? "x₁² + x₂²" : "？"}
      </Chip>
      <T x={74.75} y={27.5} size={2.4} color={MUTED} o={during(t, b.notRaw - 0.2, b.height - 0.2, 0.4, 0.4)}>
        原样的输入
      </T>
      <T x={90.5} y={27.5} size={2.4} color={MUTED} o={during(t, b.computed - 0.2, b.height - 0.2, 0.4, 0.4)}>
        从输入算出来
      </T>
      <T x={RX} y={35} size={3} o={exO} className="tabular">
        <span style={{ color: NUM_C }}>{FILM_NUMBERS.example.x}</span>² + <span style={{ color: NUM_C }}>{FILM_NUMBERS.example.y}</span>²<span style={{ opacity: filled }}> ≈ {FILM_NUMBERS.example.h}</span>
      </T>
      <T x={RX} y={40} size={2.4} color={MUTED} o={during(t, b.dist - 0.2, b.height - 0.2, 0.4, 0.4)}>
        离中心距离的平方
      </T>
      {/* lifted */}
      <T x={RX} y={12} size={3} weight={600} o={upO}>
        高度 = x₁² + x₂²
      </T>
      <T x={lowX + 4} y={lowY + 6} size={2.6} anchor="start" weight={600} color={C1} o={during(t, b.low - 0.1, b.planeIn - 0.3, 0.4, 0.4)}>
        抬得低
      </T>
      <T x={hiX + 1.5} y={hiY} size={2.6} anchor="start" weight={600} color={C0} o={during(t, b.high - 0.1, b.planeIn - 0.3, 0.4, 0.4)}>
        抬得高
      </T>
      <T x={RX} y={12} size={3} weight={600} o={during(t, b.apart - 0.2, b.flatIn - 0.3, 0.4, 0.4)}>
        一块隔板隔开两类
      </T>
      <T x={RX} y={19} size={2.6} o={formulaO}>
        还是加权求和：
      </T>
      <T x={RX} y={24} size={2.8} o={formulaO}>
        w₁x₁ + w₂x₂
      </T>
      <T x={RX} y={28.5} size={2.8} o={formulaO}>
        + <span style={{ color: FEAT_C, fontWeight: 600 }}>w₃(x₁² + x₂²)</span> + b
      </T>
      <T x={RX} y={33.5} size={2.4} color={FEAT_C} o={during(t, b.plusOne - 0.2, b.top + 0.2, 0.4, 0.5)}>
        多了一个特征
      </T>
      {/* from above: the circle */}
      <T x={RX} y={12} size={3} weight={600} o={during(t, b.flatIn - 0.1, b.top - 0.3, 0.4, 0.4)}>
        特征里：边界是平的
      </T>
      <T x={RX} y={13} size={3} weight={600} o={during(t, b.circle - 0.2, b.bentBack - 0.4, 0.4, 0.3) * out} scale={lerp(1.15, 1, spring(t, b.circle))}>
        从上往下看：一个圆
      </T>
      <T x={RX} y={18.5} size={2.8} o={during(t, b.bentBack - 0.2, b.spiral - 0.3) * out}>
        回到原来的平面：这次是圆
      </T>
      <Score y={29} right={FILM_NUMBERS.radius.right} o={during(t, b.all200 - 0.2, b.spiral - 0.3) * out} at={b.all200} t={t} />
    </>
  )
}

// ── 4 特征要对上形状 ─────────────────────────────────────────────────────────
function ChapterFour({ t, b }: Scene) {
  if (t < b.spiral - 1 || t > b.todo1 + 1) return null
  const chipsO = during(t, b.quadAdd - 0.2, b.ifKnow - 0.3, 0.4, 0.3)
  const conicO = during(t, b.conics - 0.6, b.ifKnow - 0.3, 0.4, 0.3)
  const knowO = during(t, b.ifKnow + 0.2, b.subWord - 0.3, 0.4, 0.3)
  const subO = during(t, b.subWord - 0.2, b.feWord - 0.6, 0.4, 0.4)
  const featO = during(t, b.inFeat + 0.6, b.higher - 0.7, 0.4, 0.4)
  const [axX, axY] = toStage(FEAT_FRAME, [0, 0])
  return (
    <>
      <T x={RX} y={12} size={2.8} o={chipsO}>
        加上三个二次项
      </T>
      {FILM_NUMBERS.quadTerms.map((n, i) => (
        <Chip key={n} x={71.5 + i * 10} y={18} w={8.5} o={chipsO * enter(t, b.quadAdd + i * 0.15, 0.3)}>
          {n}
        </Chip>
      ))}
      <T x={RX} y={24} size={2.4} color={MUTED} o={conicO}>
        这次的边界是二次曲线
      </T>
      <T x={RX} y={28.5} size={2.6} o={conicO}>
        还包括圆、椭圆、抛物线
      </T>
      <T x={RX} y={33} size={2.4} color={MUTED} o={enter(t, b.acc455 - 1.6, 0.4) * conicO}>
        这一次训练出来的是双曲线
      </T>
      <Score y={40} right={FILM_NUMBERS.spiralQuad.right} o={during(t, b.acc455 - 0.2, b.ifKnow - 0.3, 0.4, 0.3)} at={b.acc455} t={t} color={WRONG_COLOR} />
      {/* how the spirals were drawn, and the two features made from it */}
      <T x={RX} y={11} size={2.8} weight={600} o={knowO}>
        螺旋的画法
      </T>
      <T x={RX} y={15.5} size={2.4} color={MUTED} o={knowO}>
        第一条：转的弧度 = 3π × 半径
      </T>
      <T x={RX} y={19} size={2.4} color={MUTED} o={knowO}>
        另一条多转半圈
      </T>
      <T x={RX} y={22.5} size={2.4} color={MUTED} o={knowO}>
        最后给每个点的位置加一点扰动
      </T>
      <T x={RX} y={12} size={3} o={subO} className="tabular">
        每个点：θ − 3πr
      </T>
      <T x={RX} y={17.5} size={2.4} color={MUTED} o={during(t, b.zeroHalf - 0.2, b.feWord - 0.6, 0.4, 0.4)}>
        一条约 0，另一条约 π（半圈）
      </T>
      <Chip x={RX} y={25} w={26} o={during(t, b.twoF - 0.2, b.feWord - 0.6, 0.4, 0.4)}>
        特征 1：cos(θ − 3πr)
      </Chip>
      <Chip x={RX} y={30.5} w={26} o={during(t, b.twoF, b.feWord - 0.6, 0.4, 0.4)}>
        特征 2：sin(θ − 3πr)
      </Chip>
      <T x={RX} y={35} size={2.4} color={MUTED} o={during(t, b.twoF + 0.3, b.feWord - 0.6, 0.4, 0.4)}>
        θ、r：从点的坐标量出的
      </T>
      <T x={RX} y={38} size={2.4} color={MUTED} o={during(t, b.twoF + 0.3, b.feWord - 0.6, 0.4, 0.4)}>
        角度（弧度）和离中心距离
      </T>
      <T x={PLOT.x + PLOT.w - 1} y={axY - 1.8} size={2.4} anchor="end" color={MUTED} o={featO}>
        特征 1
      </T>
      <T x={axX - 1} y={PLOT.y + 2} size={2.4} anchor="end" color={MUTED} o={featO}>
        特征 2
      </T>
      <T x={RX} y={44} size={2.8} weight={600} o={during(t, b.clump - 0.2, b.all200b - 0.3, 0.4, 0.3)}>
        一左一右，分到两边
      </T>
      <Score y={44} right={FILM_NUMBERS.spiralFeat.right} o={during(t, b.all200b - 0.2, b.feWord - 0.6, 0.4, 0.4)} at={b.all200b} t={t} />
      {/* feature engineering */}
      <Term x={RX} y={14} word="特征工程" gloss="由人来想、来算特征" o={during(t, b.feWord - 0.1, b.higher - 0.5, 0.4, 0.4)} scale={lerp(1.15, 1, spring(t, b.feWord))} />
      <T x={RX} y={27} size={2.6} o={during(t, b.noRecipe - 0.2, b.higher - 0.5, 0.4, 0.4)}>
        好特征没有通用的配方
      </T>
      <T x={RX} y={32} size={2.6} o={during(t, b.knowData - 0.2, b.higher - 0.5, 0.4, 0.4)}>
        往往要先懂这份数据
      </T>
      {/* higher degrees: bends more, and may take the noise for a rule */}
      <T x={RX} y={13} size={2.6} o={during(t, b.higher - 0.2, b.learn - 0.3, 0.4, 0.4)}>
        加更高次的项：二次 → 三次
      </T>
      <T x={RX} y={19} size={3.2} weight={600} o={during(t, b.bendMore - 0.2, b.learn - 0.3, 0.4, 0.4)}>
        能选的边界更多
      </T>
      <T x={RX} y={26} size={2.6} o={during(t, b.noise - 0.4, b.learn - 0.3, 0.4, 0.4)}>
        也可能把噪声当成规律
      </T>
      <T x={RX} y={32} size={2.6} color={MUTED} o={during(t, b.nextLesson - 0.2, b.learn - 0.3, 0.4, 0.4)}>
        下一节：过拟合
      </T>
      <LearnDiagram t={t} b={b} />
    </>
  )
}

/** 示意: where a network's learned features sit, as boxes. No numbers. */
function LearnDiagram({ t, b }: { t: number; b: Beats }) {
  const o = during(t, b.learn - 0.1, b.todo1 - 0.3, 0.5, 0.4)
  if (o <= 0.002) return null
  const boxes = [
    { x: 9, w: 13, text: "x₁、x₂", at: b.learn },
    { x: 26, w: 15, text: "前面几层", at: b.layers - 0.3 },
    { x: 46, w: 19, text: "学出来的特征", at: b.layers + 0.3 },
    { x: 68, w: 15, text: "各类的分数", at: b.layers + 0.8 },
    { x: 89, w: 17, text: "分数最高的类", at: b.layers + 1.2 },
  ]
  const y = 28
  return (
    <>
      <Svg>
        {boxes.map((bx, i) => {
          const next = boxes[i + 1]
          const x1 = bx.x + bx.w / 2 + 0.6
          const x2 = next ? next.x - next.w / 2 - 0.8 : 0
          return (
            <g key={bx.text}>
              <rect x={bx.x - bx.w / 2} y={y - 3.4} width={bx.w} height={6.8} rx={1.2} fill="none" stroke={i === 2 ? FEAT_C : FG} strokeWidth={i === 2 ? 0.4 : 0.25} opacity={o * enter(t, bx.at, 0.4)} />
              {next && (
                <g opacity={o * enter(t, next.at - 0.2, 0.4)}>
                  <path d={`M${fx(x1)} ${y}H${fx(x2)}`} stroke={MUTED} strokeWidth={0.25} />
                  <path d={`M${fx(x2 + 0.6)} ${y}l-1.2 -0.7v1.4z`} fill={MUTED} stroke="none" />
                </g>
              )}
            </g>
          )
        })}
      </Svg>
      {boxes.map((bx, i) => (
        <T key={bx.text} x={bx.x} y={y} size={2.6} weight={i === 2 ? 600 : 400} color={i === 2 ? FEAT_C : FG} o={o * enter(t, bx.at, 0.4)}>
          {bx.text}
        </T>
      ))}
      <T x={50} y={14} size={3.2} weight={600} o={o}>
        让模型自己学特征
      </T>
      <T x={42} y={37.5} size={2.6} color={MUTED} o={o * enter(t, b.nnWord, 0.4)}>
        神经网络：第二阶段讲
      </T>
      <T x={50} y={46} size={2.4} color={MUTED} o={o * enter(t, b.layers, 0.4)}>
        示意图，不是真实的网络
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterFive({ t, b }: Scene) {
  if (t < b.todo1 - 1) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  const c = FILM_NUMBERS.endPlane
  const [cx, cy] = toStage(RF, [c.cx, c.cy], SMALL)
  const r = c.r * (SMALL.w / (RF.x[1] - RF.x[0]))
  // the plane's circle only while the points are the ring
  const circleO = card * enter(t, b.raise, 0.5) * (1 - during(t, b.threeData - 0.5, b.howBent + 0.7, 0.3, 0.5))
  const x0 = 52
  const x1 = 55.6
  return (
    <>
      <Svg>
        <rect x={SMALL.x} y={SMALL.y} width={SMALL.w} height={SMALL.h} fill="none" stroke="var(--border)" strokeWidth={0.2} opacity={card} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={BOUNDARY_COLOR} strokeWidth={0.4} opacity={circleO} />
      </Svg>
      <T x={SMALL.x + SMALL.w / 2} y={SMALL.y + SMALL.h + 3.2} size={2.4} color={MUTED} o={circleO}>
        高度 {f2(PLANE_START.c)}、倾斜 {f2(PLANE_START.k)}：俯视是这个圆
      </T>
      <T x={x0} y={12} size={2.8} anchor="start" weight={600} o={card * enter(t, b.exp1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={x1} y={16.6} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.raise - 0.1, 0.4)}>
        拖「隔板的高度」和「隔板的倾斜」
      </T>
      <T x={x1} y={20.6} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.shapeQ - 0.2, 0.4)}>
        看俯视图里，边界怎么变
      </T>
      <T x={x0} y={28} size={2.8} anchor="start" weight={600} o={card * enter(t, b.exp2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={x1} y={32.4} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.threeData - 0.2, 0.4)}>
        数据：{DATASET_ORDER.map((d) => DATASETS[d].name).join("、")}
      </T>
      <T x={x1} y={36.2} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.threeF - 0.2, 0.4)}>
        特征：{FEATURE_SETS[LAB_FEATURES[0]].label}
      </T>
      <T x={x1 + 7.2} y={39.8} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.threeF + 0.2, 0.4)}>
        {LAB_FEATURES.slice(1)
          .map((f) => FEATURE_SETS[f].label)
          .join("、")}
      </T>
      <T x={x0} y={45} size={2.8} anchor="start" weight={600} o={card * enter(t, b.watchShape - 0.2, 0.4)}>
        盯住：边界的形状
      </T>
      <T x={x0 + 8.4} y={49.3} size={2.8} anchor="start" weight={600} o={card * enter(t, b.watchCount - 0.2, 0.4)} className="tabular">
        {N} 个点里分对了几个
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "决策边界与特征",
  audio,
  timing,
  // the ring lifted into 3D, the plane between the low and the high, the cut drawn on it
  poster: timing.beats.stillSum + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function DecisionBoundaryFilm() {
  return <LessonFilm film={film} />
}
