import * as React from "react"
import { rng } from "@/engine"
import { trace } from "@/lab/colors"
import { BEST, DEMO_LR, LANDSCAPE, STARTS, XS, YS, advance, startRun } from "@/widgets/fit/descent"
import { fLoss, fLr } from "@/widgets/fit/format"
import { MY_MODEL_STAGES } from "@/lab/MyModel"
import { clipSegment, clippedPath, type Rect } from "@/widgets/fit/plots"
import { BAR, DECAY_TO, MIN_LOSS, SPOTS, batchOrder, engineBatchStep, spread, train, trainFast, type Grad, type SgdRun, type Spread } from "@/widgets/fit/sgd"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 小批量与随机性, 3 min 43 s (draft timing, no voice yet), five chapters. The lesson's twelve points and its loss map
 * carry the film: first the points and a line, then the gradients they give (a fan of arrows round one spot), then
 * the map with whole runs on it, then the map pushed in on the bottom.
 *
 * 1 一步要看多少数据
 *   the scatter (large, left) with the line at A; all twelve errors draw in, one after another, and the line moves one
 *   gradient-descent step; a ledger on the right: 算 12 个点 → 走 1 步 → 假如有 100 万个点: a crowd of dots floods
 *   the scatter (示意, labelled) and the ledger says 算 100 万个点 (knock) → the crowd drains; three points are
 *   circled, only their errors light, the line moves by their step: 算 3 个点 → 小批量, 批大小 (Terms) → the two
 *   questions.
 * 2 一小批的梯度             carried by the scatter, which shrinks to the top left as its line goes back to A
 *   a fan round the purple spot A: all twelve points light and the amber arrow (downhill for all twelve) draws →
 *   each point flashes in the thumbnail as its own arrow shoots out (twelve in a row) → four turn red (上坡, knock)
 *   → the twelve tips glide together onto the amber tip (平均, glass), then spring back: 会偏 / 不偏 → the batch size
 *   steps 1 → 3 → 6 → 12 at one scale, the dashed circle (散开程度) shrinking with it, the cost per step counting up
 *   → one batch of three picked out → 随机梯度下降 (Term).
 * 3 用同样多的数据比         carried by the twelve points, which fly out of the thumbnail into a row of numbered cards
 *   the loss map comes up on the left; the cards shuffle (on arcs), split into fours of three, each batch lights as
 *   its step lands on the map → 一轮 (Term) → the cards reshuffle for real (the second epoch's order) → the ledger: 一轮 = 看 12 个点; 全批量 1 步, 批大小 1 12 步 → the
 *   race at 0.1: the ledger's two lines become its legend; full batch 5 steps (1.87), batch size 1 60 steps; a strip
 *   of where 100 random orders ended (log axis, all under 0.45, glass) → the full batch's step × 12 shoots off the
 *   map (发散, knock).
 * 4 谷底附近停不下来         carried by the map: the camera pushes in on the bottom (air)
 *   full-batch steps near the bottom, each shorter, with what the last lesson said on the right → at the cross, the
 *   twelve one-point arrows round a zero (整批 = 0, knock) → the batch-size-1 run at a fixed 0.1 scribbles round the
 *   cross; its loss curve on the right is a band (bracketed) → the same at 0.03: narrower, slower at first → 学习率
 *   衰减 (Term): the run that settles on the cross, its curve coming down under the others → two fans at the
 *   bottom at one scale, batch 1 and 6: 越散, 学习率可能要越小.
 * 5 接下来动手做什么         carried by the close-up map, which slides right and stays; the closing card comes in
 *   on the left: the two experiments by their titles on the page, what to do in each; 我的模型 and its six stations;
 *   what to watch.
 *
 * Every number and path on screen comes from @/widgets/fit/sgd and descent, the lesson's own data and engine;
 * film.test.ts checks the ones the narration says. Times come only from beats (b.*), so the picture follows the voice.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the lesson's experiment colours ─────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const DATA = trace.data
const PARAM = trace.weights // (w, b), the line, the batch-size-1 run
const FULL = trace.fourth // all twelve points: the full gradient, the full-batch run
const ERR = trace.error // uphill, divergence
const LOSS = trace.loss // contours, loss curves
const GOOD = trace.good // the bar, the run that settles
const SLOW_C = trace.second // the smaller fixed rate

// ── the numbers: everything below is computed, nothing typed in ──────────────
const A = STARTS.A
const N = XS.length
/** The film's random orders: one seed for every run it draws, not the record's (the lesson's second experiment). */
export const FILM_SEED = 1
const LR = DEMO_LR
const RACE_EPOCHS = 5
const RACE_SEEDS = 100

// chapter 1: one step of gradient descent from A, then one batch of three from there. The batch is the first of the
// four the film's first epoch deals (chapter 3 shows them), fixed by the seed, not picked for how well its step goes:
// a real batch and a real step, which may well pull the line the wrong way.
const GD_FROM_A = advance(startRun(A.w, A.b), LR, 1).points[1]
const BATCH3 = batchOrder(3, FILM_SEED, 1)[0]
const B3_STEP = engineBatchStep(GD_FROM_A.w, GD_FROM_A.b, BATCH3, LR)

// chapter 2: the fans at A
const FAN = { 1: spread(A.w, A.b, 1), 3: spread(A.w, A.b, 3), 6: spread(A.w, A.b, 6), 12: spread(A.w, A.b, 12) }
const UPHILL = FAN[1].batches.map((g, i) => ({ g, i })).filter(({ g }) => g.gw * FAN[1].full.gw + g.gb * FAN[1].full.gb <= 0)
/** The batch of three chapter 2 picks out: the film's first batch of three, as chapter 1 grabbed. */
const PICK = combIndex(BATCH3)

/** Index of a sorted subset of 0…11 in combinations(12, k)'s lexicographic order. */
function combIndex(subset: number[]): number {
  const s = [...subset].sort((x, y) => x - y)
  const k = s.length
  const choose = (n: number, r: number) => {
    if (r < 0 || r > n) return 0
    let c = 1
    for (let i = 0; i < r; i++) c = (c * (n - i)) / (i + 1)
    return Math.round(c)
  }
  let idx = 0
  let prev = -1
  for (let j = 0; j < k; j++) {
    for (let v = prev + 1; v < s[j]; v++) idx += choose(N - 1 - v, k - 1 - j)
    prev = s[j]
  }
  return idx
}

// chapter 3: the race at 0.1 from A, five epochs
const RACE_FULL = advance(startRun(A.w, A.b), LR, RACE_EPOCHS).points
const RACE_ONE = train({ batch: 1, lr: LR, decay: false, seed: FILM_SEED }, RACE_EPOCHS)
const RACE_ALL = Array.from({ length: RACE_SEEDS }, (_, i) => trainFast({ batch: 1, lr: LR, decay: false, seed: i + 1 }, RACE_EPOCHS).losses.at(-1)!)
/** The bar the narration says: the highest of the hundred, rounded up to two decimals. */
const RACE_UNDER = Math.ceil(Math.max(...RACE_ALL) * 100) / 100
const EPOCH_ORDER = batchOrder(3, FILM_SEED, 1).flat()
/** The second epoch's order: 「下一轮再打乱一次」 really reshuffles the cards. */
const EPOCH_ORDER2 = batchOrder(3, FILM_SEED, 2).slice(4).flat()
/** One epoch of batches of three, from A, for the cards in chapter 3. */
const EPOCH3 = train({ batch: 3, lr: LR, decay: false, seed: FILM_SEED }, 1)
/** The full batch's step at twelve times the rate: past the line. */
const TIMES12 = LR * 12

// chapter 4: near the bottom
const GD_LONG = advance(startRun(A.w, A.b), LR, 200).points
const JITTER = train({ batch: 1, lr: LR, decay: false, seed: FILM_SEED })
const SLOWER_LR = 0.03
const SLOWER = train({ batch: 1, lr: SLOWER_LR, decay: false, seed: FILM_SEED })
/**
 * The decaying run starts at 0.05, a setting that settles to a narrow band but does NOT get under the bar, so the film
 * never plays a passing setting of the page's rescue lab (experiment two); the reader finds that one.
 */
const DECAY_LR = 0.05
const DECAYED = train({ batch: 1, lr: DECAY_LR, decay: true, seed: FILM_SEED })
const DECAY_END = DECAY_TO
const BOTTOM = SPOTS.bottom
const FAN_BOTTOM = { 1: spread(BOTTOM.w, BOTTOM.b, 1), 6: spread(BOTTOM.w, BOTTOM.b, 6) }

const lastEpoch = (r: SgdRun) => {
  const l = r.points.slice(-r.stepsPerEpoch).map((p) => p.loss)
  return { min: Math.min(...l), max: Math.max(...l) }
}

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  n: N,
  lr: LR,
  uphill: UPHILL.length,
  fan: FAN,
  raceEpochs: RACE_EPOCHS,
  raceFullSteps: RACE_FULL.length - 1,
  raceFullLoss: fLoss(RACE_FULL[RACE_FULL.length - 1].loss),
  /** as the narration says it and the screen shows it: two decimals */
  raceFullShown: RACE_FULL[RACE_FULL.length - 1].loss.toFixed(2),
  raceOneSteps: RACE_ONE.points.length - 1,
  raceOneLoss: fLoss(RACE_ONE.points[RACE_ONE.points.length - 1].loss),
  raceSeeds: RACE_SEEDS,
  raceAll: RACE_ALL,
  raceUnder: RACE_UNDER,
  times12: TIMES12,
  threshold: LANDSCAPE.threshold,
  jitter: lastEpoch(JITTER),
  slower: lastEpoch(SLOWER),
  decayed: lastEpoch(DECAYED),
  runs: { jitter: JITTER, slower: SLOWER, decayed: DECAYED, raceOne: RACE_ONE },
  fanBottom: FAN_BOTTOM,
  batch3: BATCH3,
  pick: PICK,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

// ── drawing helpers ──────────────────────────────────────────────────────────
function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.4, h = 1.4, dashed }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number; dashed?: boolean }) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (o <= 0.002 || len < 0.2) return null
  const hh = Math.min(h, len * 0.5)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (x2 - x1) * k)} ${fx(y1 + (y2 - y1) * k)}`} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "0.8 0.7" : undefined} />
      <path d={head(x1, y1, x2, y2, hh)} fill={color} stroke={color} strokeWidth={0.1} />
    </g>
  )
}

function Dot({ x, y, r = 0.9, color, o = 1, hollow }: { x: number; y: number; r?: number; color: string; o?: number; hollow?: boolean }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill={hollow ? "var(--background)" : color} stroke={hollow ? color : "var(--background)"} strokeWidth={hollow ? 0.3 : 0.18} opacity={o} />
}

function Cross({ x, y, s = 1, o = 1, width = 0.4 }: { x: number; y: number; s?: number; o?: number; width?: number }) {
  if (o <= 0.002) return null
  return <path d={`M${x - s} ${y - s}L${x + s} ${y + s}M${x - s} ${y + s}L${x + s} ${y - s}`} stroke={FG} strokeWidth={width} opacity={o} />
}

// ── the scatter: data x 0…3.2, y −0.5…5.5 into a box on the stage ────────────
interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}
const SCATTER_BIG: Box = { x0: 7, x1: 55, y0: 7, y1: 51 }
const SCATTER_SMALL: Box = { x0: 4, x1: 27, y0: 9, y1: 30 }
const lerpBox = (a: Box, z: Box, p: number): Box => ({ x0: lerp(a.x0, z.x0, p), x1: lerp(a.x1, z.x1, p), y0: lerp(a.y0, z.y0, p), y1: lerp(a.y1, z.y1, p) })
const sxOf = (bx: Box) => (x: number) => bx.x0 + (x / 3.2) * (bx.x1 - bx.x0)
const syOf = (bx: Box) => (y: number) => bx.y1 - ((y + 0.5) / 6) * (bx.y1 - bx.y0)

/** 示意: a crowd of points from the same recipe as the lesson's twelve (the line 1.5x + 0.5 plus noise), for 「假如有 100 万个点」. */
const CROWD = (() => {
  const r = rng(29)
  return Array.from({ length: 900 }, () => {
    const x = r.uniform(0.05, 3)
    return [x, 1.5 * x + 0.5 + r.normal(0, 0.35)] as const
  })
})()

// ── the loss map: (w, b) → stage, a centre, a scale and where the centre lands ─
interface MapView {
  cw: number
  cb: number
  /** stage units per unit of w or b */
  s: number
  X: number
  Y: number
}
const proj = (v: MapView, w: number, b: number) => [v.X + (w - v.cw) * v.s, v.Y - (b - v.cb) * v.s] as const
const lerpView = (a: MapView, z: MapView, p: number): MapView => {
  // scale in log space, and the centre moving so the zoom looks like a camera
  const s = a.s * (z.s / a.s) ** p
  return { cw: lerp(a.cw, z.cw, p), cb: lerp(a.cb, z.cb, p), s, X: lerp(a.X, z.X, p), Y: lerp(a.Y, z.Y, p) }
}
/** The lesson's map, cropped to where the runs go (w −1.7…3.5, b −1.2…4.3), left of the stage. */
const MAP_FULL: MapView = { cw: 0.9, cb: 1.6, s: 7.5, X: 27, Y: 30 }
/** Pushed in on the bottom. */
const MAP_ZOOM: MapView = { cw: 1.47, cb: 0.56, s: 19, X: 26, Y: 30 }
/** The close-up, smaller, on the right of the closing card. */
const MAP_CARD: MapView = { cw: 1.47, cb: 0.56, s: 12, X: 80.5, Y: 25.5 }
const CARD_BOX: Rect = { left: 64, right: 97, top: 9, bottom: 42 }
const MAP_FRAME_WB = { w0: -1.7, w1: 3.5, b0: -1.2, b1: 4.3 }

function boxOf(v: MapView): Rect {
  const [l, t] = proj(v, MAP_FRAME_WB.w0, MAP_FRAME_WB.b1)
  const [r, bt] = proj(v, MAP_FRAME_WB.w1, MAP_FRAME_WB.b0)
  return { left: l, right: r, top: t, bottom: bt }
}

const RING_LEVELS = [BAR - MIN_LOSS, 0.02, 0.05, 0.2, 0.5, 1, 2, 4, 8, 16, 32]
function ringWB(gap: number, n = 200): [number, number][] {
  const rf = Math.sqrt((2 * gap) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * gap) / LANDSCAPE.steep)
  const [fw, fb] = LANDSCAPE.flatDir
  const [tw, tb] = LANDSCAPE.steepDir
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * 2 * Math.PI
    return [BEST.w + rf * Math.cos(a) * fw + rs * Math.sin(a) * tw, BEST.b + rf * Math.cos(a) * fb + rs * Math.sin(a) * tb]
  })
}
const RINGS = RING_LEVELS.map((g) => ({ g, pts: ringWB(g) }))

function pathOn(v: MapView, pts: readonly { w: number; b: number }[], box: Rect, upto = pts.length - 1): string {
  const n = Math.max(0, Math.min(pts.length - 1, upto))
  const last = Math.floor(n)
  const xy: (readonly [number, number])[] = []
  for (let i = 0; i <= last; i++) xy.push(proj(v, pts[i].w, pts[i].b))
  if (n > last && last + 1 < pts.length) {
    const f = n - last
    const a = pts[last]
    const z = pts[last + 1]
    xy.push(proj(v, lerp(a.w, z.w, f), lerp(a.b, z.b, f)))
  }
  return xy.length > 1 ? clippedPath(xy, box) : ""
}

function at(pts: readonly { w: number; b: number }[], n: number) {
  const k = Math.max(0, Math.min(pts.length - 1, n))
  const i = Math.min(pts.length - 2, Math.floor(k))
  if (i < 0) return pts[0]
  const f = k - i
  return { w: lerp(pts[i].w, pts[i + 1].w, f), b: lerp(pts[i].b, pts[i + 1].b, f) }
}

function MapLayer({ v, o, box, rings = RING_LEVELS, bar = 0 }: { v: MapView; o: number; box: Rect; rings?: number[]; bar?: number }) {
  if (o <= 0.002) return null
  const [cx, cy] = proj(v, BEST.w, BEST.b)
  return (
    <g opacity={o}>
      <path d={`M${fx(box.left)} ${fx(box.top)}H${fx(box.right)}V${fx(box.bottom)}H${fx(box.left)}Z`} stroke="var(--border)" strokeWidth={0.2} fill="none" />
      {RINGS.filter((r) => rings.includes(r.g) && r.g !== RING_LEVELS[0]).map((r) => (
        <path key={r.g} d={clippedPath(r.pts.map(([w, b]) => proj(v, w, b)), box)} stroke={LOSS} strokeWidth={0.2} opacity={0.55} fill="none" />
      ))}
      {bar > 0.002 && <path d={clippedPath(RINGS[0].pts.map(([w, b]) => proj(v, w, b)), box)} stroke={GOOD} strokeWidth={0.3} strokeDasharray="0.8 0.6" opacity={bar} fill="none" />}
      <Cross x={cx} y={cy} s={0.9} width={0.35} />
    </g>
  )
}

// ── a fan of gradients round a spot, in a box on the stage ────────────────────
interface Fan {
  scale: number
  ox: number
  oy: number
}
/** Fits the one-point tips (and the spot) into the box: every batch's tip is inside their hull. */
function fanView(one: Spread, bx: Box): Fan {
  let x0 = 0
  let x1 = 0
  let y0 = 0
  let y1 = 0
  for (const g of [...one.batches, one.full]) {
    x0 = Math.min(x0, -g.gw)
    x1 = Math.max(x1, -g.gw)
    y0 = Math.min(y0, -g.gb)
    y1 = Math.max(y1, -g.gb)
  }
  const scale = Math.min((bx.x1 - bx.x0) / Math.max(1e-9, x1 - x0), (bx.y1 - bx.y0) / Math.max(1e-9, y1 - y0))
  return { scale, ox: (bx.x0 + bx.x1) / 2 - ((x0 + x1) / 2) * scale, oy: (bx.y0 + bx.y1) / 2 + ((y0 + y1) / 2) * scale }
}
const tipOf = (f: Fan, g: Grad) => [f.ox - g.gw * f.scale, f.oy + g.gb * f.scale] as const
/** The batches' tips fitted to ±hw, ±hh round a given origin (a spot on the map), not centred on their own hull. */
function fanAt(one: Spread, ox: number, oy: number, hw: number, hh: number): Fan {
  const gw = Math.max(...one.batches.map((g) => Math.abs(g.gw)))
  const gb = Math.max(...one.batches.map((g) => Math.abs(g.gb)))
  return { scale: Math.min(hw / gw, hh / gb), ox, oy }
}

/** Many thin arrows as one path, for a cloud of batches. */
function Cloud({ f, s, o, color = DATA }: { f: Fan; s: Spread; o: number; color?: string }) {
  if (o <= 0.002) return null
  let d = ""
  let dots = ""
  for (const g of s.batches) {
    const [x, y] = tipOf(f, g)
    d += `M${fx(f.ox)} ${fx(f.oy)}L${fx(x)} ${fx(y)}`
    dots += `M${fx(x - 0.35)} ${fx(y)}a0.35 0.35 0 1 0 0.7 0a0.35 0.35 0 1 0 -0.7 0`
  }
  const lineO = Math.max(0.12, Math.min(0.7, 3 / Math.sqrt(s.batches.length)))
  return (
    <g opacity={o}>
      <path d={d} stroke={color} strokeWidth={0.15} opacity={lineO} fill="none" />
      <path d={dots} fill={color} opacity={Math.min(1, 0.5 + lineO)} />
    </g>
  )
}

function Ring({ x, y, r, o }: { x: number; y: number; r: number; o: number }) {
  if (o <= 0.002 || r < 0.05) return null
  return <circle cx={x} cy={y} r={r} fill="none" stroke={MUTED} strokeWidth={0.22} strokeDasharray="0.9 0.7" opacity={o} />
}

// ── a loss curve: the loss above its lowest, log scale, by epoch ──────────────
const CURVE: Box = { x0: 60, x1: 94, y0: 13, y1: 35.5 }
const LOG_LO = -4
const LOG_HI = 1
function curveXY(epochs: number, gap: number) {
  const x = CURVE.x0 + (epochs / 20) * (CURVE.x1 - CURVE.x0)
  const l = Math.log10(Math.max(10 ** LOG_LO, Math.min(10 ** LOG_HI, gap)))
  return [x, CURVE.y1 - ((l - LOG_LO) / (LOG_HI - LOG_LO)) * (CURVE.y1 - CURVE.y0)] as const
}
function curvePath(run: SgdRun, upto: number): string {
  const n = Math.min(run.points.length - 1, Math.floor(upto))
  let d = ""
  for (let k = 0; k <= n; k++) {
    const [x, y] = curveXY(k / run.stepsPerEpoch, run.points[k].loss - MIN_LOSS)
    d += `${k ? "L" : "M"}${fx(x)} ${fx(y)}`
  }
  return d
}

function CurveAxes({ o, title = 1 }: { o: number; title?: number }) {
  if (o <= 0.002) return null
  const ticks = [0.001, 0.01, 0.1, 1]
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${CURVE.x0} ${CURVE.y0}V${CURVE.y1}H${CURVE.x1}`} stroke="var(--border)" strokeWidth={0.2} fill="none" />
        </g>
      </Svg>
      {ticks.map((v) => (
        <T key={v} x={CURVE.x0 - 0.8} y={curveXY(0, v)[1]} size={2.4} anchor="end" color={FAINT} o={o} className="tabular">
          {String(v)}
        </T>
      ))}
      {[0, 10, 20].map((e) => (
        <T key={e} x={curveXY(e, 1)[0]} y={CURVE.y1 + 2.4} size={2.4} color={FAINT} o={o} className="tabular">
          {e}
        </T>
      ))}
      <T x={CURVE.x1 + 2.6} y={CURVE.y1 + 2.4} size={2.4} anchor="start" color={MUTED} o={o}>
        轮
      </T>
      <T x={CURVE.x0} y={CURVE.y0 - 1.4} size={2.4} anchor="start" color={MUTED} o={o * title}>
        批大小 1：比最低点高出多少
      </T>
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 一步要看多少数据 ────────────────────────────────────────────────────────
/** The scatter's box over chapters 1 and 2: large, then a thumbnail in the top left. */
const scatterBox = (t: number, b: Beats, still: boolean) => lerpBox(SCATTER_BIG, SCATTER_SMALL, move(t, b.full - 0.2, 1.4, still))

/** Where the line is: A, one full step, one batch step. */
function lineAt(t: number, b: Beats, still: boolean) {
  const s1 = spring(t, b.move1)
  const s2 = still ? (t >= b.go + 0.3 ? 1 : 0) : spring(t, b.go)
  const back = move(t, b.full - 0.2, 1.2, still)
  const w = lerp(lerp(lerp(A.w, GD_FROM_A.w, s1), B3_STEP.nextW, s2), A.w, back)
  const bb = lerp(lerp(lerp(A.b, GD_FROM_A.b, s1), B3_STEP.nextB, s2), A.b, back)
  return { w, b: bb }
}

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.atA + 1) return null
  const box = scatterBox(t, b, still)
  const sx = sxOf(box)
  const sy = syOf(box)
  const shown = enter(t, 0.2, 0.6) * (1 - enter(t, b.full + 0.4, 0.8))
  const line = lineAt(t, b, still)
  const big = 1 - move(t, b.full - 0.2, 1.4, still)
  // the twelve errors, drawn in one after another, against the line at A
  const errs = XS.map((x, i) => {
    const o = during(t, b.allPts + i * 0.12, b.move1 + 0.2, 0.2, 0.4)
    const yl = line.w * x + line.b
    return { x: sx(x), y1: sy(YS[i]), y2: sy(yl), o }
  })
  // the crowd: 假如有 100 万个点
  const crowd = during(t, b.million - 0.2, b.handful - 0.6, 0.6, 0.6)
  let crowdD = ""
  for (const [x, y] of CROWD) crowdD += `M${fx(sx(x) - 0.22)} ${fx(sy(y))}a0.22 0.22 0 1 0 0.44 0a0.22 0.22 0 1 0 -0.44 0`
  // the handful
  const grab = enter(t, b.handful, 0.4) * (1 - enter(t, b.full - 0.2, 0.6))
  const picked = new Set(BATCH3)
  const batchErr = during(t, b.handful + 0.4, b.bsize, 0.3, 0.5)
  const ledger = (1 - enter(t, b.full - 0.4, 0.5)) * big
  const lx = 76
  return (
    <>
      <Svg>
        <g opacity={shown}>
          {/* axes */}
          <path d={`M${fx(box.x0)} ${fx(sy(0))}H${fx(box.x1)}M${fx(box.x0)} ${fx(box.y0)}V${fx(box.y1)}`} stroke="var(--border)" strokeWidth={0.2} />
          {/* the crowd (示意) */}
          <path d={crowdD} fill={DATA} opacity={crowd * 0.45} />
          {/* the line */}
          <path d={`M${fx(sx(0))} ${fx(sy(line.b))}L${fx(sx(3.2))} ${fx(sy(line.w * 3.2 + line.b))}`} stroke={PARAM} strokeWidth={0.45} />
          {errs.map((e, i) => (
            <path key={i} d={`M${fx(e.x)} ${fx(e.y1)}V${fx(e.y2)}`} stroke={LOSS} strokeWidth={0.35} opacity={Math.max(e.o, picked.has(i) ? batchErr : 0)} />
          ))}
          {XS.map((x, i) => (
            <Dot key={i} x={sx(x)} y={sy(YS[i])} r={lerp(0.55, 0.95, big)} color={DATA} o={1 - 0.75 * grab * (picked.has(i) ? 0 : 1)} />
          ))}
          {BATCH3.map((i) => (
            <circle key={i} cx={sx(XS[i])} cy={sy(YS[i])} r={2.1} fill="none" stroke={FG} strokeWidth={0.3} opacity={grab * spring(t, b.handful + 0.1 * BATCH3.indexOf(i))} />
          ))}
        </g>
      </Svg>
      <T x={(box.x0 + box.x1) / 2} y={box.y0 + 2} size={2.6} color={DATA} o={crowd}>
        假如有 100 万个点（示意）
      </T>
      {/* the ledger: how many points for one step */}
      <T x={lx} y={17} size={4.4} weight={600} color={LOSS} o={during(t, b.twelve, b.million - 0.3) * ledger} className="tabular">
        算 12 个点
      </T>
      <T x={lx} y={17} size={4.4} weight={600} color={ERR} o={during(t, b.million, b.handful) * ledger} scale={lerp(1.15, 1, spring(t, b.million))} className="tabular">
        算 100 万个点
      </T>
      <T x={lx} y={17} size={4.4} weight={600} color={LOSS} o={enter(t, b.handful + 0.4, 0.4) * ledger} scale={lerp(1.15, 1, spring(t, b.handful + 0.4))} className="tabular">
        算 3 个点
      </T>
      <T x={lx} y={23.5} size={3} color={MUTED} o={enter(t, b.twelve + 0.3, 0.4) * ledger}>
        ↓
      </T>
      <T x={lx} y={30} size={4.4} weight={600} color={PARAM} o={enter(t, b.move1 - 0.2, 0.4) * ledger} className="tabular">
        走 1 步
      </T>
      <T x={lx} y={36} size={2.6} color={ERR} o={during(t, b.costly, b.handful) * ledger}>
        每一步都要先算完
      </T>
      <Term x={lx} y={36} word="小批量" gloss="每一步只用的一小把点" color={FG} o={during(t, b.mini, b.full - 0.4)} scale={lerp(1.15, 1, spring(t, b.mini))} />
      <T x={lx} y={45.5} size={3} weight={600} o={during(t, b.bsize, b.why - 0.3)} className="tabular">
        批大小 = 3
      </T>
      <T x={lx} y={49} size={2.4} color={MUTED} o={during(t, b.bsize, b.why - 0.3)}>
        一批里有几个点
      </T>
      <T x={lx} y={44} size={3} weight={600} o={during(t, b.why, b.full - 0.4)}>
        为什么也能学会？
      </T>
      <T x={lx} y={49} size={3} weight={600} color={MUTED} o={during(t, b.cost, b.full - 0.4)}>
        要付出什么？
      </T>
    </>
  )
}

// ── 2 一小批的梯度 ────────────────────────────────────────────────────────────
const FAN_BOX: Box = { x0: 34, x1: 96, y0: 9, y1: 51 }
const FAN_A = fanView(FAN[1], FAN_BOX)

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.full - 0.5 || t > b.epoch + 1.5) return null
  const box = scatterBox(t, b, still)
  const sx = sxOf(box)
  const sy = syOf(box)
  const thumb = enter(t, b.full + 0.4, 0.6) * (1 - enter(t, b.epoch, 0.6))
  const f = FAN_A
  const axes = enter(t, b.full + 1, 0.5) * (1 - enter(t, b.epoch, 0.6))
  const [fullX, fullY] = tipOf(f, FAN[1].full)
  const fullO = enter(t, b.all12, 0.4) * (1 - enter(t, b.epoch, 0.6))
  const fullDraw = move(t, b.all12, 0.8, still)
  const allLit = during(t, b.all12, b.onePt, 0.3, 0.4)
  // the twelve one-point arrows: shot one after another, then gathered onto their mean, then back
  const shoot = (i: number) => b.arrows - 1.4 + i * 0.22
  const gather = move(t, b.average, 1.2, still) * (1 - move(t, b.biased - 0.3, 0.9, still))
  const oneO = 1 - enter(t, b.more, 0.5)
  // the batch size steps: 1 → 3 → 6 → 12
  const steps: [number, 1 | 3 | 6 | 12][] = [
    [b.more, 3],
    [b.tighter + 0.3, 6],
    [b.pay + 0.4, 12],
  ]
  let size: 1 | 3 | 6 | 12 = 1
  for (const [when, s] of steps) if (t >= when) size = s
  const rmsR = (s: 1 | 3 | 6 | 12) => FAN[s].rms * f.scale
  let r = rmsR(1)
  for (let k = 0; k < steps.length; k++) {
    const [when, s] = steps[k]
    const prev = k === 0 ? 1 : steps[k - 1][1]
    if (t >= when) r = lerp(rmsR(prev), rmsR(s), move(t, when, 0.7, still))
  }
  const ringO = enter(t, b.differ, 0.5) * (1 - enter(t, b.draw + 0.6, 0.5)) * (1 - gather)
  const cloud = (s: 3 | 6) => during(t, steps.find(([, x]) => x === s)![0], s === 3 ? b.tighter + 0.3 : b.pay + 0.4, 0.4, 0.3)
  // the pick: one batch of three, highlighted, from the cloud of threes
  const pickO = during(t, b.draw, b.epoch, 0.4, 0.5)
  const pickTip = tipOf(f, FAN[3].batches[PICK])
  const [ax, ay] = [f.ox, f.oy]
  return (
    <>
      <Svg>
        {/* the thumbnail: the twelve points, each lighting as its arrow shoots */}
        <g opacity={thumb}>
          <path d={`M${fx(box.x0)} ${fx(sy(0))}H${fx(box.x1)}M${fx(box.x0)} ${fx(box.y0)}V${fx(box.y1)}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={`M${fx(sx(0))} ${fx(sy(A.b))}L${fx(sx(3.2))} ${fx(sy(A.w * 3.2 + A.b))}`} stroke={PARAM} strokeWidth={0.35} />
          {XS.map((x, i) => {
            const lit = Math.max(pulse(t, shoot(i), 0.6), allLit)
            const isPick = FAN_PICK.has(i) ? pickO : 0
            return <Dot key={i} x={sx(x)} y={sy(YS[i])} r={0.6 + 0.6 * lit + 0.35 * isPick} color={UPHILL_SET.has(i) && t > b.four && t < b.more ? ERR : DATA} />
          })}
        </g>
        {/* axes through A */}
        <g opacity={axes}>
          <path d={`M${FAN_BOX.x0 - 2} ${fx(ay)}H${FAN_BOX.x1 + 1}M${fx(ax)} ${FAN_BOX.y0 - 2}V${FAN_BOX.y1 + 1.5}`} stroke="var(--border)" strokeWidth={0.2} />
        </g>
        <Ring x={fullX} y={fullY} r={r} o={ringO} />
        {/* the clouds of batches of three and six */}
        <Cloud f={f} s={FAN[3]} o={cloud(3) * (1 - pickO * 0.75)} />
        <Cloud f={f} s={FAN[6]} o={cloud(6)} />
        {/* the twelve one-point arrows */}
        {FAN[1].batches.map((g, i) => {
          const [x, y] = tipOf(f, g)
          const shot = still ? (t >= shoot(i) ? 1 : 0) : clamp01((t - shoot(i)) / 0.3)
          const tx = lerp(lerp(ax, x, shot), fullX, gather)
          const ty = lerp(lerp(ay, y, shot), fullY, gather)
          const red = UPHILL_SET.has(i) ? enter(t, b.four + 0.35 * [...UPHILL_SET].indexOf(i), 0.3) : 0
          return <Arrow key={i} x1={ax} y1={ay} x2={tx} y2={ty} color={red > 0.5 ? ERR : DATA} width={0.3} h={1.1} o={(shot > 0 ? 0.9 : 0) * oneO * (1 - 0.6 * gather)} />
        })}
        {/* the batch picked: one arrow out of the 220 */}
        <Arrow x1={ax} y1={ay} x2={pickTip[0]} y2={pickTip[1]} color={DATA} width={0.55} h={1.6} o={pickO} />
        {/* all twelve */}
        <Arrow x1={ax} y1={ay} x2={lerp(ax, fullX, fullDraw)} y2={lerp(ay, fullY, fullDraw)} color={FULL} width={0.7 + 0.5 * pulse(t, b.same, 0.9)} h={2} o={fullO * (1 - 0.6 * pickO)} />
        <Dot x={ax} y={ay} r={1} color={PARAM} o={axes} />
      </Svg>
      <T x={ax - 1.5} y={ay - 2.4} size={2.6} weight={600} anchor="end" color={PARAM} o={axes * enter(t, b.atA - 0.2, 0.4)}>
        起点 A
      </T>
      <T x={FAN_BOX.x1} y={ay + 3.2} size={2.4} anchor="end" color={MUTED} o={axes}>
        w（斜率）变大 →
      </T>
      <T x={ax + 1} y={FAN_BOX.y0 - 2.6} size={2.4} anchor="start" color={MUTED} o={axes}>
        ↑ b（截距）变大
      </T>
      <T x={(box.x0 + box.x1) / 2} y={box.y1 + 3.4} size={2.4} color={MUTED} o={thumb}>
        左：数据和这条线
      </T>
      <T x={FAN_BOX.x1} y={FAN_BOX.y1 - 0.5} size={2.4} anchor="end" color={MUTED} o={Math.max(cloud(3), cloud(6)) * (1 - pickO)}>
        每个点：一种抽法的箭头尖
      </T>
      <T x={fullX + 1} y={fullY + 3.4} size={2.6} anchor="start" weight={600} color={FULL} o={fullO * (1 - enter(t, b.onePt, 0.4)) + during(t, b.same, b.biased, 0.4, 0.4)}>
        全部 12 个点
      </T>
      <T x={UP_LABEL[0]} y={UP_LABEL[1]} size={2.8} weight={600} color={ERR} anchor="end" o={during(t, b.up - 0.2, b.average, 0.3, 0.4)}>
        4 根指向上坡
      </T>
      <T x={UP_LABEL[0]} y={UP_LABEL[1] + 3.2} size={2.4} color={MUTED} anchor="end" o={during(t, b.up - 0.2, b.average, 0.3, 0.4)}>
        对全部 12 个点来说
      </T>
      <T x={fullX + 1} y={fullY - 3.6} size={3} weight={600} anchor="start" color={FULL} o={during(t, b.same, b.biased, 0.3, 0.4)} scale={lerp(1.15, 1, spring(t, b.same))}>
        12 根的平均 = 全部点的那一根
      </T>
      <T x={14.5} y={37} size={2.8} weight={600} color={DATA} o={during(t, b.biased, b.more, 0.3, 0.4)}>
        单抽一批：可能偏
      </T>
      <T x={14.5} y={42} size={2.8} weight={600} color={FULL} o={during(t, b.unbiased, b.more, 0.3, 0.4)}>
        所有抽法平均：不偏
      </T>
      {/* the batch size, and what one step costs */}
      {([1, 3, 6, 12] as const).map((s) => (
        <React.Fragment key={s}>
          <T x={14.5} y={37} size={3.2} weight={600} o={s === size && t >= b.more - 0.2 ? enter(t, s === 1 ? b.more - 0.2 : steps.find(([, x]) => x === s)![0], 0.3) * (1 - enter(t, b.draw, 0.4)) : 0} className="tabular">
            批大小 {s}
          </T>
          <T x={14.5} y={42} size={2.6} color={MUTED} o={s === size && t >= b.pay ? enter(t, Math.max(b.pay, s === 12 ? b.pay + 0.4 : b.pay), 0.3) * (1 - enter(t, b.draw, 0.4)) : 0} className="tabular">
            每走一步算 {s} 个点
          </T>
        </React.Fragment>
      ))}
      <T x={fullX + r * 0.72 + 1} y={fullY + r * 0.72 + 1.4} size={2.4} anchor="start" color={MUTED} o={ringO * enter(t, b.differ + 0.3, 0.4) * (r > 3 ? 1 : 0)}>
        虚线圈：散开程度
      </T>
      <T x={14.5} y={37} size={3} weight={600} color={DATA} o={during(t, b.draw, b.sgdWord - 0.2, 0.3, 0.3)}>
        随机抽一批，走一步
      </T>
      <Term x={14.5} y={39} word="随机梯度下降" gloss="每一步用随机抽的一小批" size={3.6} color={FG} o={during(t, b.sgdWord, b.epoch, 0.4, 0.5)} scale={lerp(1.15, 1, spring(t, b.sgdWord))} />
    </>
  )
}
const UPHILL_SET = new Set(UPHILL.map((u) => u.i))
const FAN_PICK = new Set(BATCH3)
/** Where 「上坡」 is written: left of the uphill arrows' tips. */
const UP_LABEL = (() => {
  const tips = UPHILL.map((u) => tipOf(FAN_A, u.g))
  const x = Math.min(...tips.map((p) => p[0])) - 1.5
  const y = Math.max(...tips.map((p) => p[1])) + 1
  return [Math.max(30, x), Math.min(49, y)] as const
})()

// ── 3 按看过的数据算账 ────────────────────────────────────────────────────────
/** The cards: the twelve points in a row on the right, in the order they are stored, then shuffled. */
const CARDS = { x0: 53, dx: 3.6, y: 14 }
const cardX = (slot: number) => CARDS.x0 + slot * CARDS.dx
/** The strip: where a hundred random orders ended after five epochs, on a log axis 0.05…5. */
const STRIP = { x0: 55, x1: 95, y: 39, lo: 0.05, hi: 5 }
const stripX = (L: number) => STRIP.x0 + (Math.log(Math.min(STRIP.hi, Math.max(STRIP.lo, L)) / STRIP.lo) / Math.log(STRIP.hi / STRIP.lo)) * (STRIP.x1 - STRIP.x0)
const STRIP_JITTER = (() => {
  const r = rng(3)
  return RACE_ALL.map(() => r.uniform(-1.5, 1.5))
})()
/** When the map hands over from chapter 3 to chapter 4 (which pushes in on the bottom). */
const handOver = (b: Beats) => b.trouble - 0.6

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.epoch - 0.5 || t > b.trouble + 1) return null
  const v = MAP_FULL
  const box = boxOf(v)
  const out = 1 - enter(t, b.trouble - 0.8, 0.5)
  const mapO = enter(t, b.epoch - 0.2, 0.6)
  const mine = t < handOver(b)
  // the cards: from the thumbnail's points, into a row in the order they are stored, shuffled, cut into threes
  const toRow = move(t, b.epoch - 0.3, 1.1, still)
  const shuffle = move(t, b.shuffle, 1, still)
  const reshuffle = move(t, b.reshuffle, 0.8, still)
  const split = move(t, b.split, 0.6, still)
  const cardsO = (1 - enter(t, b.ledger - 0.2, 0.5)) * (t > b.epoch - 0.5 ? 1 : 0)
  const thumb = SCATTER_SMALL
  // where card i sits: stored order → the first epoch's shuffle, in threes → the second epoch's shuffle
  const slotOf = (i: number) => {
    const s1 = EPOCH_ORDER.indexOf(i)
    const s2 = EPOCH_ORDER2.indexOf(i)
    return lerp(lerp(i, s1 + Math.floor(s1 / 3) * 0.4 * split, shuffle), s2 + Math.floor(s2 / 3) * 0.4 * split, reshuffle)
  }
  /** the numbers are hidden while the cards are on the move, so they never pile up */
  const settled = (p: number) => clamp01(1 - 20 * p * (1 - p))
  // one epoch of batches of three, stepping on the map as each batch lights
  const stepAt = (k: number) => b.step + 0.2 + k * 0.6
  let epochSteps = 0
  for (let k = 0; k < 4; k++) if (t >= stepAt(k)) epochSteps = k + move(t, stepAt(k), 0.4, still)
  const epochO = during(t, b.step, b.ledger + 0.3)
  const lit = (i: number) => {
    const s = EPOCH_ORDER.indexOf(i)
    const k = Math.floor(s / 3)
    return t >= stepAt(k) - 0.15 && t < stepAt(k) + 0.55 ? epochO : 0
  }
  // the race
  const raceT = move(t, b.fullFive - 0.4, 3, still)
  const raceT1 = move(t, b.sixty - 0.6, 3, still)
  const raceO = enter(t, b.fullFive - 0.4, 0.4) * out
  const [ax, ay] = proj(v, A.w, A.b)
  const fullEnd = RACE_FULL[RACE_FULL.length - 1]
  // the full batch at twelve times the rate: the step, cut where it leaves the map
  const g12 = proj(v, A.w - TIMES12 * gradA.gw, A.b - TIMES12 * gradA.gb)
  const cut = clipSegment(ax, ay, g12[0], g12[1], box)
  const shoot12 = move(t, b.times12, 0.9, still)
  const end12 = cut ? [lerp(ax, cut[2], shoot12), lerp(ay, cut[3], shoot12)] : [ax, ay]
  const o12 = during(t, b.times12, b.trouble - 0.8) 
  const stripO = enter(t, b.hundred - 0.2, 0.4) * (1 - enter(t, b.times12 - 0.4, 0.4))
  // the ledger: the two lines become the race's legend
  const ledgerO = enter(t, b.ledger, 0.4) * out
  const legend = (a: number, z: number) => enter(t, a, 0.4) * (1 - enter(t, z, 0.3)) * out
  return (
    <>
      <Svg>
        <g opacity={out}>
          {mine && <MapLayer v={v} o={mapO} box={box} />}
          <Dot x={ax} y={ay} r={1} color={PARAM} hollow o={mapO} />
          {/* one epoch of batches of three */}
          <path d={pathOn(v, EPOCH3.points, box, epochSteps)} stroke={PARAM} strokeWidth={0.45} fill="none" opacity={epochO} />
          {EPOCH3.points.slice(1, Math.floor(epochSteps) + 1).map((p, k) => {
            const [x, y] = proj(v, p.w, p.b)
            return <Dot key={k} x={x} y={y} r={0.65} color={PARAM} o={epochO} />
          })}
          {/* the race: full batch five steps, batch size one sixty steps */}
          <path d={pathOn(v, RACE_ONE.points, box, raceT1 * (RACE_ONE.points.length - 1))} stroke={PARAM} strokeWidth={0.28} fill="none" opacity={enter(t, b.sixty - 0.6, 0.4) * out} />
          <path d={pathOn(v, RACE_FULL, box, raceT * RACE_EPOCHS)} stroke={FULL} strokeWidth={0.6} fill="none" opacity={raceO} />
          {RACE_FULL.slice(1, Math.floor(raceT * RACE_EPOCHS) + 1).map((p, k) => {
            const [x, y] = proj(v, p.w, p.b)
            return <Dot key={k} x={x} y={y} r={0.7} color={FULL} o={raceO} />
          })}
          {/* × 12: off the map */}
          <Arrow x1={ax} y1={ay} x2={end12[0]} y2={end12[1]} color={ERR} width={0.5} h={1.8} dashed o={o12} />
        </g>
        {/* the cards */}
        <g opacity={cardsO}>
          {XS.map((x, i) => {
            const cx = lerp(sxOf(thumb)(x), cardX(slotOf(i)), toRow)
            const dir = Math.sign(EPOCH_ORDER.indexOf(i) - i)
            const dir2 = Math.sign(EPOCH_ORDER2.indexOf(i) - EPOCH_ORDER.indexOf(i))
            const cy = lerp(syOf(thumb)(YS[i]), CARDS.y, toRow) - dir * 2.2 * Math.sin(Math.PI * shuffle) - dir2 * 2.2 * Math.sin(Math.PI * reshuffle)
            return <Dot key={i} x={cx} y={cy} r={lerp(0.6, 1.2, toRow) + 0.4 * lit(i)} color={DATA} />
          })}
          {[0, 1, 2, 3].map((k) => {
            const x0 = cardX(k * 3.4) - 1.4
            const x1 = cardX(k * 3.4 + 2) + 1.4
            return <path key={k} d={`M${fx(x0)} ${CARDS.y + 5}v0.8H${fx(x1)}v-0.8`} stroke={MUTED} strokeWidth={0.22} fill="none" opacity={split} />
          })}
        </g>
        {/* the strip */}
        <g opacity={stripO}>
          <path d={`M${STRIP.x0} ${STRIP.y + 2.4}H${STRIP.x1}`} stroke="var(--border)" strokeWidth={0.2} />
          {[0.1, 1].map((v2) => (
            <path key={v2} d={`M${fx(stripX(v2))} ${STRIP.y + 2.4}v0.8`} stroke="var(--border)" strokeWidth={0.2} />
          ))}
          {RACE_ALL.map((L, k) => (
            <circle key={k} cx={stripX(L)} cy={STRIP.y + STRIP_JITTER[k]} r={0.4} fill={PARAM} opacity={0.7 * clamp01((t - b.hundred - k * 0.012) / 0.2)} />
          ))}
          <path d={`M${fx(stripX(RACE_UNDER))} ${STRIP.y - 2.4}V${STRIP.y + 2.4}`} stroke={GOOD} strokeWidth={0.35} strokeDasharray="0.7 0.5" opacity={enter(t, b.under - 0.2, 0.4)} />
          <path d={`M${fx(stripX(fullEnd.loss))} ${STRIP.y - 2}V${STRIP.y + 2}`} stroke={FULL} strokeWidth={0.7} />
        </g>
      </Svg>
      <T x={ax - 1.4} y={ay - 2.2} size={2.6} anchor="end" weight={600} color={PARAM} o={mapO * out}>
        A
      </T>
      {/* which point each card is: its place in the stored order */}
      {XS.map((_, i) => (
        <T key={i} x={cardX(slotOf(i))} y={CARDS.y + 3.4} size={2.1} color={MUTED} o={cardsO * toRow * settled(shuffle) * settled(reshuffle)} className="tabular">
          {i + 1}
        </T>
      ))}
      {/* the cards' words */}
      <T x={CARDS.x0 - 1.3} y={CARDS.y + 8.6} size={2.6} anchor="start" color={MUTED} o={cardsO * enter(t, b.epoch + 0.6, 0.4) * (1 - enter(t, b.shuffle - 0.35, 0.25))}>
        12 个点，按存放的顺序
      </T>
      <T x={CARDS.x0 - 1.3} y={CARDS.y + 8.6} size={2.6} anchor="start" color={MUTED} o={cardsO * enter(t, b.shuffle, 0.3) * (1 - enter(t, b.split - 0.35, 0.25))}>
        打乱
      </T>
      <T x={CARDS.x0 - 1.3} y={CARDS.y + 8.6} size={2.6} anchor="start" color={MUTED} o={cardsO * enter(t, b.split, 0.4) * (1 - enter(t, b.reshuffle - 0.3, 0.3))}>
        3 个一批，一批走一步
      </T>
      <T x={CARDS.x0 - 1.3} y={CARDS.y + 8.6} size={2.6} anchor="start" color={MUTED} o={cardsO * enter(t, b.reshuffle, 0.3)}>
        下一轮：再打乱一次
      </T>
      <Term x={75} y={28} word="一轮" gloss="12 个点各用一次" size={4} color={FG} o={during(t, b.epochWord, b.ledger - 0.2, 0.4, 0.4)} scale={lerp(1.15, 1, spring(t, b.epochWord))} />
      {/* the ledger, then the race */}
      <T x={54} y={10} size={3} anchor="start" weight={600} o={ledgerO * (1 - enter(t, b.lr - 0.3, 0.3))}>
        一轮 = 看 12 个点
      </T>
      <T x={54} y={10} size={2.8} anchor="start" weight={600} o={enter(t, b.lr - 0.1, 0.4) * out} className="tabular">
        从 A 出发，学习率都取 {fLr(LR)}
      </T>
      <T x={54} y={14} size={2.8} anchor="start" color={MUTED} weight={600} o={enter(t, b.five, 0.4) * out} className="tabular">
        两边都用 {RACE_EPOCHS} 轮
      </T>
      <T x={54} y={20} size={3} anchor="start" color={FULL} weight={600} o={legend(b.fullOne - 0.2, b.fullFive)} className="tabular">
        全批量：一轮 1 步
      </T>
      <T x={54} y={26} size={3} anchor="start" color={PARAM} weight={600} o={legend(b.b1Twelve - 0.2, b.sixty - 0.2)} className="tabular">
        批大小 1：一轮 12 步
      </T>
      <T x={54} y={20} size={3} anchor="start" color={FULL} weight={600} o={enter(t, b.fullFive - 0.2, 0.4) * out} className="tabular">
        全批量 {RACE_EPOCHS} 步
        <span style={{ opacity: enter(t, b.fullLoss - 0.2, 0.4) }}>：损失 {FILM_NUMBERS.raceFullShown}</span>
      </T>
      <T x={54} y={26} size={3} anchor="start" color={PARAM} weight={600} o={enter(t, b.sixty - 0.2, 0.4) * out} className="tabular">
        批大小 1，{FILM_NUMBERS.raceOneSteps} 步
      </T>
      <T x={STRIP.x0} y={STRIP.y - 8.4} size={2.4} anchor="start" color={MUTED} o={stripO} className="tabular">
        {RACE_SEEDS} 种随机顺序，{RACE_EPOCHS} 轮后的损失
      </T>
      {[0.1, 1].map((v2) => (
        <T key={v2} x={stripX(v2)} y={STRIP.y + 5} size={2.4} color={FAINT} o={stripO} className="tabular">
          {String(v2)}
        </T>
      ))}
      <T x={stripX(RACE_UNDER)} y={STRIP.y + 8.6} size={3} weight={600} color={GOOD} o={stripO * enter(t, b.under - 0.2, 0.4)} scale={lerp(1.15, 1, spring(t, b.under - 0.2))} className="tabular">
        都在 {RACE_UNDER} 以下
      </T>
      <T x={stripX(fullEnd.loss)} y={STRIP.y - 4.2} size={2.4} color={FULL} o={stripO} className="tabular">
        全批量 {FILM_NUMBERS.raceFullShown}
      </T>
      {/* × 12 */}
      <T x={54} y={37} size={3.2} anchor="start" weight={600} color={ERR} o={o12} className="tabular">
        学习率 × 12 = {fLr(TIMES12)}
      </T>
      <T x={54} y={42.5} size={2.8} anchor="start" color={ERR} o={o12 * enter(t, b.line - 0.2, 0.4)} className="tabular">
        超过全批量的上限 {fLr(LANDSCAPE.threshold)}：发散
      </T>
    </>
  )
}
const gradA = { gw: FAN[1].full.gw, gb: FAN[1].full.gb }

// ── 4 谷底附近停不下来 ────────────────────────────────────────────────────────
const ZOOM_BOX: Rect = { left: 4, right: 49, top: 7, bottom: 53 }
/** The right panel's three rows under the curve. */
const ROW = [41.6, 45.6, 49.6]
/** The band the fixed rate keeps to over its last five epochs: from the 10th to the 90th percentile of the gap. */
const BAND = (() => {
  const g = JITTER.points.slice(-5 * JITTER.stepsPerEpoch).map((p) => p.loss - MIN_LOSS).sort((x, y) => x - y)
  return { lo: g[Math.floor(0.1 * g.length)], hi: g[Math.floor(0.9 * g.length)] }
})()

/** The step at which a run first comes into the close-up (so its drawing starts where the reader can see it). */
function firstInside(run: SgdRun): number {
  const k = run.points.findIndex((p) => {
    const [x, y] = proj(MAP_ZOOM, p.w, p.b)
    return x > ZOOM_BOX.left + 2 && x < ZOOM_BOX.right - 2 && y > ZOOM_BOX.top + 2 && y < ZOOM_BOX.bottom - 2
  })
  return Math.max(0, k - 1)
}
const JITTER_IN = firstInside(JITTER)
const DECAYED_IN = firstInside(DECAYED)

function ChapterFour({ t, b, still }: StageProps) {
  if (t < handOver(b)) return null
  const zoom = move(t, b.near - 0.4, 2, still)
  const toCard = move(t, b.lab1 - 0.3, 1.6, still)
  const v = lerpView(lerpView(MAP_FULL, MAP_ZOOM, zoom), MAP_CARD, toCard)
  const full = boxOf(MAP_FULL)
  const box: Rect = {
    left: lerp(lerp(full.left, ZOOM_BOX.left, zoom), CARD_BOX.left, toCard),
    right: lerp(lerp(full.right, ZOOM_BOX.right, zoom), CARD_BOX.right, toCard),
    top: lerp(lerp(full.top, ZOOM_BOX.top, zoom), CARD_BOX.top, toCard),
    bottom: lerp(lerp(full.bottom, ZOOM_BOX.bottom, zoom), CARD_BOX.bottom, toCard),
  }
  const [cx, cy] = proj(v, BEST.w, BEST.b)
  // full-batch steps near the bottom: each one shorter
  const gdFrom = GD_LONG.findIndex((p) => p.loss < 0.3)
  const gdShown = GD_LONG.slice(gdFrom)
  const gdT = move(t, b.smaller - 0.4, 2.6, still) * 40
  const gdO = during(t, b.smaller - 0.4, b.notZero - 0.3)
  const recallO = during(t, b.near + 0.4, b.notZero - 0.3)
  // the fan at the bottom
  const fanO = during(t, b.notZero - 0.2, b.fixed + 0.6, 0.4, 0.6)
  const ff = fanAt(FAN_BOTTOM[1], cx, cy, 17, 17)
  // the runs: fixed 0.1 scribbling; decaying, settling
  const scribble = lerp(JITTER_IN, JITTER.points.length - 1, move(t, b.fixed, 6.5, still))
  const jitterO = enter(t, b.fixed, 0.4) * (1 - enter(t, b.decayWord, 1.6))
  const decayT = lerp(DECAYED_IN, DECAYED.points.length - 1, move(t, b.decayWord + 0.2, 5, still))
  const decayO = enter(t, b.decayWord, 0.4)
  const recent = DECAYED.stepsPerEpoch * 2
  // the right panel: the curves, then the two fans of 批越小
  const smallO = during(t, b.scatter + 0.3, b.lab1 - 0.4)
  const curveO = enter(t, b.around - 0.6, 0.5) * (1 - enter(t, b.scatter - 0.3, 0.5))
  const curveJ = move(t, b.around - 0.6, 3.2, still) * (JITTER.points.length - 1)
  const curveS = move(t, b.narrow - 0.3, 2.2, still) * (SLOWER.points.length - 1)
  const curveD = move(t, b.decayWord + 0.2, 5, still) * (DECAYED.points.length - 1)
  const slowO = enter(t, b.narrow - 0.3, 0.4) * (1 - enter(t, b.decayWord, 0.5))
  const bandO = during(t, b.band, b.decayWord, 0.4, 0.5) * curveO
  const [, bandTop] = curveXY(20, BAND.hi)
  const [, bandBot] = curveXY(20, BAND.lo)
  const fanB1: Box = { x0: 55, x1: 76, y0: 13, y1: 40 }
  const fanB6: Box = { x0: 77, x1: 97, y0: 13, y1: 40 }
  const f1 = fanView(FAN_BOTTOM[1], fanB1)
  // one scale for both: the same fan, moved across (so 「同一个比例」 is true)
  const f6: Fan = { ...f1, ox: f1.ox + (fanB6.x0 + fanB6.x1 - fanB1.x0 - fanB1.x1) / 2 }
  const row = (o: number, y: number, color: string, text: React.ReactNode) => (
    <T x={CURVE.x0} y={y} size={2.6} anchor="start" weight={600} color={color} o={o} className="tabular">
      {text}
    </T>
  )
  return (
    <>
      <Svg>
        <MapLayer v={v} o={1} box={box} bar={enter(t, b.lab1, 0.6)} />
        {/* full batch near the bottom */}
        <path d={pathOn(v, gdShown, box, gdT)} stroke={FULL} strokeWidth={0.4} fill="none" opacity={gdO} />
        {gdShown.slice(0, Math.floor(gdT) + 1).map((p, k) => {
          const [x, y] = proj(v, p.w, p.b)
          return <Dot key={k} x={x} y={y} r={0.5} color={FULL} o={gdO} />
        })}
        {/* the fan at the bottom: twelve one-point arrows, the full gradient zero */}
        <g opacity={fanO}>
          {FAN_BOTTOM[1].batches.map((g, i) => {
            const [x, y] = tipOf(ff, g)
            return <Arrow key={i} x1={ff.ox} y1={ff.oy} x2={x} y2={y} color={DATA} width={0.35 + 0.2 * pulse(t, b.pull, 1)} h={1.2} o={0.9} />
          })}
          <circle cx={ff.ox} cy={ff.oy} r={1.4} fill="none" stroke={FULL} strokeWidth={0.5} />
        </g>
        {/* fixed 0.1: the scribble */}
        <path d={pathOn(v, JITTER.points, box, scribble)} stroke={PARAM} strokeWidth={0.22} fill="none" opacity={jitterO * 0.85} />
        {/* decaying: earlier part faint, the last epochs bold */}
        <path d={pathOn(v, DECAYED.points.slice(0, Math.max(1, Math.floor(decayT) - recent + 1)), box)} stroke={GOOD} strokeWidth={0.2} fill="none" opacity={decayO * 0.45} />
        <path d={pathOn(v, DECAYED.points.slice(Math.max(0, Math.floor(decayT) - recent)), box, Math.min(recent, decayT))} stroke={GOOD} strokeWidth={0.45} fill="none" opacity={decayO} />
        {(() => {
          const p = at(DECAYED.points, decayT)
          const [x, y] = proj(v, p.w, p.b)
          return <Dot x={x} y={y} r={0.8} color={GOOD} o={decayO} />
        })()}
        {(() => {
          const p = at(JITTER.points, scribble)
          const [x, y] = proj(v, p.w, p.b)
          return <Dot x={x} y={y} r={0.8} color={PARAM} o={jitterO} />
        })()}
        {/* the curves, and the band the fixed rate keeps to */}
        <g opacity={curveO}>
          <path d={curvePath(JITTER, curveJ)} stroke={PARAM} strokeWidth={0.22} fill="none" opacity={1 - 0.65 * enter(t, b.decayWord, 0.5)} />
          <path d={curvePath(SLOWER, curveS)} stroke={SLOW_C} strokeWidth={0.25} fill="none" opacity={slowO} />
          <path d={curvePath(DECAYED, curveD)} stroke={GOOD} strokeWidth={0.32} fill="none" opacity={decayO} />
        </g>
        <path d={`M${CURVE.x1 + 0.8} ${fx(bandTop)}h0.8V${fx(bandBot)}h-0.8`} stroke={PARAM} strokeWidth={0.35} fill="none" opacity={bandO} />
        {/* 批越小: two fans at the bottom, at one scale */}
        <g opacity={smallO}>
          <Cloud f={f1} s={FAN_BOTTOM[1]} o={1} />
          <Cloud f={f6} s={FAN_BOTTOM[6]} o={1} />
          <Ring x={f1.ox} y={f1.oy} r={FAN_BOTTOM[1].rms * f1.scale} o={1} />
          <Ring x={f6.ox} y={f6.oy} r={FAN_BOTTOM[6].rms * f6.scale} o={1} />
          <circle cx={f1.ox} cy={f1.oy} r={0.9} fill="none" stroke={FULL} strokeWidth={0.4} />
          <circle cx={f6.ox} cy={f6.oy} r={0.9} fill="none" stroke={FULL} strokeWidth={0.4} />
        </g>
      </Svg>
      <CurveAxes o={curveO} />
      <T x={cx + 1.8} y={cy + 3.2} size={2.8} anchor="start" weight={600} o={during(t, b.near + 1.2, b.smaller, 0.4, 0.4)}>
        谷底
      </T>
      {/* the right panel while the map pushes in: what the last lesson said */}
      <T x={75} y={18} size={2.8} color={MUTED} o={recallO}>
        上一节：全批量
      </T>
      <T x={75} y={24} size={3.2} weight={600} color={FULL} o={recallO * enter(t, b.smaller - 0.2, 0.4)}>
        快到谷底，梯度变得很小
      </T>
      <T x={75} y={30} size={3.2} weight={600} color={FULL} o={recallO * enter(t, b.shrink - 0.2, 0.4)}>
        步子自己就变小
      </T>
      {/* the fan at the bottom */}
      <T x={75} y={11} size={2.6} color={MUTED} o={fanO * (1 - enter(t, b.around - 0.8, 0.4))}>
        这 12 个点的谷底
      </T>
      <T x={75} y={17} size={3.2} weight={600} color={FULL} o={fanO * (1 - enter(t, b.around - 0.8, 0.4))}>
        整批的梯度 = 0
      </T>
      <T x={75} y={23} size={3.2} weight={600} color={DATA} o={fanO * enter(t, b.notZero, 0.4) * (1 - enter(t, b.around - 0.8, 0.4))}>
        一小批的：不是 0
      </T>
      <T x={75} y={29} size={2.6} color={MUTED} o={fanO * enter(t, b.noLine, 0.4) * (1 - enter(t, b.around - 0.8, 0.4))}>
        直线穿不过每一个点
      </T>
      <T x={75} y={33.5} size={2.6} color={MUTED} o={fanO * enter(t, b.pull, 0.4) * (1 - enter(t, b.around - 0.8, 0.4))}>
        每一批都往自己那几个点拉
      </T>
      {/* under the curve: which run is which, then what the decay does */}
      {row(Math.max(curveO, during(t, b.fixed, b.around - 0.6, 0.4, 0.3)), ROW[0], PARAM, <>紫：学习率 {fLr(LR)}，不变</>)}
      {row(slowO * curveO, ROW[1], SLOW_C, <>青：学习率 {fLr(SLOWER_LR)}，不变</>)}
      {row(enter(t, b.narrow + 0.4, 0.4) * slowO * curveO, ROW[2], SLOW_C, "带子窄，可前面走得慢")}
      {row(decayO * curveO, ROW[1], GOOD, <>绿：{fLr(DECAY_LR)} 逐步减到 {fLr(DECAY_LR * DECAY_END)}</>)}
      {row(during(t, b.fast - 0.2, b.steady - 0.2, 0.3, 0.3) * curveO, ROW[2], GOOD, "前面步子大，走得快")}
      {row(during(t, b.steady - 0.2, b.scatter - 0.3, 0.3, 0.4) * curveO, ROW[2], GOOD, "后面步子小，更容易停稳")}
      <T x={CURVE.x1 - 0.5} y={CURVE.y0 - 7.8} size={2.6} anchor="end" weight={600} color={PARAM} o={bandO}>
        上下跳的带子
      </T>
      <T x={CURVE.x1 - 0.5} y={CURVE.y0 - 4.8} size={2.4} anchor="end" color={MUTED} o={bandO}>
        括号：最后 5 轮的大部分
      </T>
      <T x={ZOOM_BOX.left + 1.5} y={ZOOM_BOX.bottom - 2.5} size={2.4} anchor="start" color={GOOD} o={enter(t, b.lab1, 0.6) * (1 - enter(t, b.watchCurve - 0.4, 0.4))}>
        绿圈：目标线（损失 {fLoss(BAR)}）
      </T>
      <Term x={(CURVE.x0 + CURVE.x1) / 2} y={4} word="学习率衰减" gloss="随着训练让学习率逐步变小" size={3.4} color={GOOD} o={during(t, b.decayWord, b.scatter - 0.3, 0.4, 0.4)} scale={lerp(1.15, 1, spring(t, b.decayWord))} />
      {/* 批越小 */}
      <T x={76} y={9} size={2.6} color={MUTED} o={smallO}>
        在谷底，小批的梯度（同一个比例）
      </T>
      <T x={(fanB1.x0 + fanB1.x1) / 2} y={fanB1.y1 + 3} size={2.8} weight={600} o={smallO} className="tabular">
        批大小 1
      </T>
      <T x={(fanB6.x0 + fanB6.x1) / 2} y={fanB6.y1 + 3} size={2.8} weight={600} o={smallO} className="tabular">
        批大小 6
      </T>
      <T x={76} y={49} size={3} weight={600} color={trace.fourth} o={smallO * enter(t, b.smallLr - 0.2, 0.4)}>
        批越小，可能要用更小的学习率
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterFive({ t, b }: StageProps) {
  if (t < b.lab1 - 0.5) return null
  const card = enter(t, b.lab1, 0.6)
  return (
    <>
      <T x={5} y={11} size={3.2} anchor="start" weight={600} o={card * enter(t, b.lab1Name - 0.2, 0.4)}>
        1　一小批算出来的梯度
      </T>
      <T x={8.6} y={16} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.spread - 0.4, 0.4)}>
        换批大小、换位置，看箭头散得多开
      </T>
      <T x={5} y={23.5} size={3.2} anchor="start" weight={600} o={card * enter(t, b.lab2Name - 0.2, 0.4)}>
        2　救回一次训练
      </T>
      <T x={8.6} y={28.5} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.jumping - 0.6, 0.4)}>
        那次训练：损失降得很快，后面一直在跳
      </T>
      <T x={8.6} y={33.3} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.knobs, 0.4)}>
        你来改：<span style={{ color: FG }}>批大小</span>、<span style={{ color: trace.fourth }}>学习率</span>、<span style={{ color: GOOD }}>学习率逐步减小</span>
      </T>
      <T x={5} y={38.5} size={2.8} anchor="start" weight={600} o={card * enter(t, b.saveIt - 0.3, 0.4)}>
        救回来以后：存为我的模型
      </T>
      <T x={5} y={43} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.first - 0.3, 0.4)}>
        路线预告：
        {MY_MODEL_STAGES.map((st, i) => (
          <span key={st.id} style={{ color: i === 0 ? GOOD : undefined, fontWeight: i === 0 ? 600 : undefined }}>
            {i ? " → " : ""}
            {st.title}
          </span>
        ))}
      </T>
      <T x={5} y={48.5} size={2.8} anchor="start" weight={600} o={card * enter(t, b.watchCurve - 0.3, 0.4)}>
        盯住最后一轮：<span style={{ color: LOSS }}>损失在不在绿线下</span>
        <span style={{ opacity: enter(t, b.watchPath - 0.2, 0.4) }}>
          ；<span style={{ color: GOOD }}>路径末端在不在绿圈里</span>
        </span>
      </T>
      <T x={5} y={53} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.watchPath + 0.8, 0.4)}>
        过关后，换一组随机顺序再试一次
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "小批量与随机性",
  audio,
  timing,
  // the fan at A: twelve one-point arrows, four of them red, round the amber one
  poster: timing.beats.up + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function SgdFilm() {
  return <LessonFilm film={film} />
}

