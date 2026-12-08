import * as React from "react"
import { trace } from "@/lab/colors"
import { BAD_START, GOOD_START } from "@/widgets/classic/UnsupNumbers"
import { GROUP_C, LAB_TITLE as LAB1 } from "@/widgets/classic/KMeansLab"
import { LAB_TITLE as LAB2 } from "@/widgets/classic/DigitsLab"
import { COMPONENTS, DIGITS, DIMS, FIT_IMAGES, MAP_BOX, SHOWN, SIZE, kept, reconstruct } from "@/widgets/classic/digits"
import { fLoss, pct0, pct1 } from "@/widgets/classic/format"
import { DATA, bestOfStarts, boundaries, dist2, run, type KRun, type Pt } from "@/widgets/classic/kmeans"
import { CLOUD, CLOUD_PCA, CLOUD_SIDE, TWO_CLASSES, dir, lostAcross, meanOf, pca2, shadow, spreadAlong, stretched } from "@/widgets/classic/pca2"
import { LEVELS, inkPaths } from "@/widgets/classic/pixels"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 没有标签也能学, about 3 min 51 s (draft timing), six chapters. Two actors carry it: the lesson's three blobs of
 * points on a square on the left (chapters 1–3, the first experiment's data and its real k-means runs), and the
 * handwritten digits (chapters 4–5, the second experiment's images and PCA directions), with a small cloud on the same
 * square for the idea of PCA in two dimensions. The right half says what is happening, in words and the numbers the
 * narration reads out.
 *
 * 1 没有标签，学什么
 *   the three blobs, each point in the colour of the blob it was drawn from, a legend of labels (标签) → the colours
 *   drain (没有标签): grey points → 结构: a ring round each lump (挤成一团), a long arrow along the whole cloud's widest
 *   direction (铺得最开; computed by the same PCA as chapter 4) → 无监督学习 (Term); 聚类 lights the rings, 降维 the arrow.
 * 2 聚类：k-means              carried by the grey points, which stay; the rings and arrow go
 *   聚类 and k-means (Terms) → k = 3 → three points light up (start 1 of the experiment) and become the centres
 *   (聚类中心, Term) → ① 分组: every point takes its nearest centre's colour, a thin line to it; the straight
 *   boundaries between the regions → 分界: two centres joined, the perpendicular bisector through the midpoint, a right
 *   angle → ② 挪中心: each centre glides to its group's average, a dotted trail → 再分 再挪 in a burst (the real run's
 *   states 3–7), the round counter → 没有点换组: 停下.
 * 3 它在降什么，停在哪          carried by the finished groups
 *   the lines to the centres brighten (距离平方) → 损失 = Σ 距离² → the run replays fast while its losses draw as bars,
 *   677.5 → 54.9 → the bars are read: 分组 steps, 挪中心 steps, 只降不升 → 改不动 ≠ 最低 → start 3 replays on the
 *   square: a lump cut in two, two lumps under one centre, 320.6 beside 54.9 → the ten starts' finishing losses, the
 *   lowest picked → k = 1…6, the lowest loss each, falling; every point its own centre: 0.
 * 4 降维：方差最大的方向        a chapter change: the square fades, a digit (a 7 from the test set) takes its place
 *   28 × 28 cells → one row read out as numbers → 784 个数 → the digit slides away; the cloud on the square, a line
 *   through its middle, every point dropped onto it → the line turns, the shadows' spread (方差, Term) on a bar beside →
 *   it settles where the spread is largest: 第一主成分 (Term); the points slide onto their shadows (只记一个数), 94% →
 *   they come back, the bits from point to line (丢掉的) as the other part of the same bar → the digit returns, shrinks
 *   to one point among many (784 维里的一个点) → the first three directions drawn as images → 主成分分析 (Term).
 * 5 留几个方向，丢了什么        carried by the points, which become the 200 digits on their first two numbers
 *   the map, the 15.7% bar → 0 and 1 coloured, at the two ends; the rest in the middle; 后加的 → a 7 rebuilt from 2, 5,
 *   20, 50 numbers beside the original → the cloud again, two made-up classes split across its narrow direction;
 *   dropped onto the first component they mix → one coordinate stretched ten times (the camera pulls back to keep the
 *   square square): the first component swings onto that axis → 缩放到差不多大.
 * 6 接下来动手做什么            the closing card (fade): the two experiments by their titles on the page, a small
 *   picture of each (start 1's groups; the digits and their 2-number rebuilds), what to change and what to watch.
 *
 * Every point, run, loss, image and share comes from @/widgets/classic (kmeans.ts, digits.ts, pca2.ts), the
 * experiments' own functions and data; film.test.ts checks the numbers the narration says against them. Times come
 * only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const LABEL_C = [trace.fourth, trace.third, trace.weights]
const LOSS_C = trace.loss
const KEEP_C = trace.good
const LOST_C = trace.error
const LINE_C = trace.data
const ZERO_C = trace.data
const ONE_C = trace.loss
/** The two made-up classes of chapter 5's warning. */
const CLASS_C = [trace.second, trace.third]
const POS_C = trace.data
const NEG_C = trace.loss

// ── the data and the runs: everything computed ───────────────────────────────
const BLOBS = DATA.blobs.points
const TRUTH = DATA.blobs.truth
const GOOD = run("blobs", 3, GOOD_START)
const BAD = run("blobs", 3, BAD_START)
const K3 = bestOfStarts("blobs", 3)
const BEST_K = [1, 2, 3, 4, 5, 6].map((k) => bestOfStarts("blobs", k).best)
/** Seconds between the k = 1…6 bars rising (and the square changing k with them). */
const K_STEP = 0.25
/** The whole cloud of blobs: its widest direction, for chapter 1's arrow. */
const WHOLE = pca2(BLOBS)
const WHOLE_MEAN = meanOf(BLOBS)
/** The digit chapter 4 opens on, and rebuilds in chapter 5: the first 7 of the test set. */
const SEVEN = SHOWN.find((d) => d.label === 7)!
const REBUILD_KS = [2, 5, 20, 50]
/** The row of the 7 read out as numbers. */
const ROW = 9
/** Five of its numbers, from just before the first inked one. */
const ROW_SHOWN = (() => {
  const row = Array.from(SEVEN.pixels.slice(ROW * SIZE, ROW * SIZE + SIZE))
  const first = row.findIndex((v) => v > 0)
  return row.slice(Math.max(0, first - 1), Math.max(0, first - 1) + 5)
})()
const STRETCH = 10
const STRETCHED_PCA = pca2(stretched(CLOUD, STRETCH))

/** The two centres whose boundary chapter 2 shows is a perpendicular bisector: one whose boundary holds the midpoint. */
const BISECT = (() => {
  const c = GOOD.states[1].centres
  const edges = boundaries(c)
  const holds = edges.filter((e) => {
    const m: Pt = [(c[e.a][0] + c[e.b][0]) / 2, (c[e.a][1] + c[e.b][1]) / 2]
    const [p, q] = e.seg
    const len = Math.sqrt(dist2(p, q))
    return Math.abs(Math.sqrt(dist2(p, m)) + Math.sqrt(dist2(m, q)) - len) < 1e-6
  })
  const far = (e: (typeof edges)[number]) => dist2(c[e.a], c[e.b])
  return (holds.length ? holds : edges).reduce((x, y) => (far(y) > far(x) ? y : x))
})()

/** The states of the good run (start 1) the narration names. */
const FINAL = GOOD.states[GOOD.states.length - 1]

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  goodStart: GOOD_START,
  badStart: BAD_START,
  from: fLoss(GOOD.states[1].loss!),
  to: fLoss(GOOD.final),
  bad: fLoss(BAD.final),
  losses: GOOD.states.slice(1).map((s) => s.loss!),
  rounds: GOOD.rounds,
  bestK: BEST_K.map((r) => r.final),
  starts: K3.runs.map((r) => r.final),
  cloudShare: pct0(CLOUD_PCA.share),
  cloudDeg: CLOUD_PCA.deg,
  kept2: pct1(kept(2)),
  stretchedDeg: STRETCHED_PCA.deg,
  stretchedShare: STRETCHED_PCA.share,
  digits: DIGITS.length,
  dims: DIMS,
  rebuildKs: REBUILD_KS,
}

// ── the square: world −4…4 on both axes ─────────────────────────────────────
const SQ = { cx: 30, cy: 29.4, s: 5.9 }
const px = (x: number) => SQ.cx + x * SQ.s
const py = (y: number) => SQ.cy - y * SQ.s
const fx = (v: number) => v.toFixed(2)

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

// ── k-means on the square, as the narration walks it ────────────────────────
interface KKey {
  at: number
  r: KRun
  i: number
  /** seconds the change takes */
  dur: number
}

function kKeys(b: Beats): KKey[] {
  const g = (at: number, i: number, dur = 0.5): KKey => ({ at, r: GOOD, i, dur })
  const keys: KKey[] = [g(b.centres, 0), g(b.nearest, 1), g(b.mean, 2, 0.9), g(b.switch - 0.3, 3, 0.35), g(b.switch + 0.45, 4, 0.35), g(b.again1, 5, 0.3), g(b.again2, 6, 0.35), g(b.noSwitch, 7, 0.3)]
  // chapter 3: the run again, fast, while its losses draw
  const replay = b.from - 0.5
  for (let i = 1; i < GOOD.states.length; i++) keys.push(g(replay + (i - 1) * 0.38, i, 0.3))
  // start 3
  keys.push({ at: b.restart + 0.2, r: BAD, i: 0, dur: 0.6 })
  for (let i = 1; i < BAD.states.length; i++) keys.push({ at: b.runAgain + 0.3 + (i - 1) * 0.3, r: BAD, i, dur: 0.28 })
  // back to start 1's groups, then show the best run for each k
  keys.push({ at: b.several, r: GOOD, i: GOOD.states.length - 1, dur: 0.6 })
  // k = 1…6 in step with the bars: the square shows the same k as the bar that has just risen
  BEST_K.forEach((r, j) => keys.push({ at: b.moreCentres + j * K_STEP, r, i: r.states.length - 1, dur: 0.2 }))
  return keys
}

interface KShow {
  centres: Pt[] | null
  groups: number[] | null
  /** where each centre was at the last key, for trails */
  from: Pt[] | null
  /** 0…1 into the current change */
  p: number
  /** the points that changed group at this key */
  changed: Set<number>
  r: KRun
  i: number
}

export function kAt(t: number, b: Beats, still = false): KShow | null {
  const keys = kKeys(b)
  let n = -1
  for (let j = 0; j < keys.length; j++) if (keys[j].at <= t) n = j
  if (n < 0) return null
  const cur = keys[n]
  const prev = n > 0 ? keys[n - 1] : null
  const s = cur.r.states[cur.i]
  const p = move(t, cur.at, cur.dur, still)
  const sameRun = prev && prev.r === cur.r
  const ps = sameRun ? prev!.r.states[prev!.i] : null
  const centres = ps && ps.centres.length === s.centres.length ? s.centres.map((c, j) => [lerp(ps.centres[j][0], c[0], p), lerp(ps.centres[j][1], c[1], p)] as Pt) : s.centres
  const changed = new Set<number>()
  if (ps?.groups && s.groups) s.groups.forEach((g, i) => g !== ps.groups![i] && changed.add(i))
  // groups switch half-way through the change
  const groups = p < 0.5 && ps ? ps.groups : s.groups
  return { centres, groups, from: ps ? ps.centres : null, p, changed, r: cur.r, i: cur.i }
}

// ── small drawing parts ──────────────────────────────────────────────────────
function Cross({ x, y, color, r = 1.2, o = 1, w = 0.42 }: { x: number; y: number; color: string; r?: number; o?: number; w?: number }) {
  if (o <= 0.002) return null
  const a = r * 0.62
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r + 0.45} fill="var(--background)" stroke={color} strokeWidth={w * 0.8} />
      <path d={`M${fx(x - a)} ${fx(y - a)}L${fx(x + a)} ${fx(y + a)}M${fx(x - a)} ${fx(y + a)}L${fx(x + a)} ${fx(y - a)}`} stroke={color} strokeWidth={w} strokeLinecap="round" />
    </g>
  )
}

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** A double-headed arrow, drawn out from its middle as `p` goes 0 → 1. */
function Span2({ x1, y1, x2, y2, color, p = 1, o = 1, w = 0.5 }: { x1: number; y1: number; x2: number; y2: number; color: string; p?: number; o?: number; w?: number }) {
  if (o <= 0.002 || p <= 0.01) return null
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const ax = lerp(mx, x1, p)
  const ay = lerp(my, y1, p)
  const bx = lerp(mx, x2, p)
  const by = lerp(my, y2, p)
  return (
    <g opacity={o}>
      <path d={`M${fx(ax)} ${fx(ay)}L${fx(bx)} ${fx(by)}`} stroke={color} strokeWidth={w} />
      <path d={head(bx - (bx - ax) * 0.01, by - (by - ay) * 0.01, bx, by, 1.6)} fill={color} />
      <path d={head(ax + (bx - ax) * 0.01, ay + (by - ay) * 0.01, ax, ay, 1.6)} fill={color} />
    </g>
  )
}

/** The square's frame. */
function Frame({ o }: { o: number }) {
  if (o <= 0.002) return null
  return <rect x={px(-4)} y={py(4)} width={8 * SQ.s} height={8 * SQ.s} fill="none" stroke="var(--border)" strokeWidth={0.18} opacity={o} />
}

/** A 28 × 28 image at (x, y), `cell` units a pixel, in ink; `signed` draws a direction (positive and negative). */
function Img({ pixels, x, y, cell, o = 1, color = FG, frame = true }: { pixels: ArrayLike<number>; x: number; y: number; cell: number; o?: number; color?: string; frame?: boolean }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {frame && <rect x={x} y={y} width={cell * SIZE} height={cell * SIZE} fill="none" stroke="var(--border)" strokeWidth={0.15} />}
      {inkPaths(pixels, x, y, cell, SIZE).map((p) => (
        <path key={p.level} d={p.d} fill={color} opacity={p.level / LEVELS} />
      ))}
    </g>
  )
}

function SignedImg({ v, x, y, cell, o = 1 }: { v: ArrayLike<number>; x: number; y: number; cell: number; o?: number }) {
  if (o <= 0.002) return null
  let m = 0
  for (let i = 0; i < v.length; i++) m = Math.max(m, Math.abs(v[i]))
  const pos = Array.from({ length: v.length }, (_, i) => Math.max(0, v[i] / m))
  const neg = Array.from({ length: v.length }, (_, i) => Math.max(0, -v[i] / m))
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={cell * SIZE} height={cell * SIZE} fill="none" stroke="var(--border)" strokeWidth={0.15} />
      <Img pixels={pos} x={x} y={y} cell={cell} color={POS_C} frame={false} />
      <Img pixels={neg} x={x} y={y} cell={cell} color={NEG_C} frame={false} />
    </g>
  )
}

/** A bar from x to x + w at height y, split into kept (green) and lost (red) at `share`. */
function ShareBar({ x, y, w, share, o, h = 2.2 }: { x: number; y: number; w: number; share: number; o: number; h?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <rect x={x} y={y - h / 2} width={w * share} height={h} fill={KEEP_C} opacity={0.85} />
      <rect x={x + w * share} y={y - h / 2} width={w * (1 - share)} height={h} fill={LOST_C} opacity={0.6} />
      <rect x={x} y={y - h / 2} width={w} height={h} fill="none" stroke={MUTED} strokeWidth={0.15} />
    </g>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene extends StageProps {
  k: KShow | null
}

function Stage({ t, b, still }: StageProps) {
  const s: Scene = { t, b, still, k: kAt(t, b, still) }
  return (
    <>
      <BlobsSquare {...s} />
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

// ── chapters 1–3: the blobs on the square ────────────────────────────────────
function BlobsSquare({ t, b, still, k }: Scene) {
  const on = enter(t, 0.3, 0.8) * (1 - enter(t, b.digit - 0.3, 0.6))
  if (on <= 0.002) return null
  // chapter 1: the colours of the labels drain at 「没有标签」
  const labelled = 1 - enter(t, b.noLabel, 0.9)
  const own = during(t, b.own, b.digit - 0.3, 0.5, 0.4)
  // the lines from points to centres: faint in chapter 2, bright at 「距离平方」, faint again
  const lines = k?.groups ? 0.28 + 0.5 * during(t, b.dist - 0.2, b.from - 0.6) : 0
  const edgesO = k?.groups && t < b.loss ? enter(t, b.border - 0.2, 0.5) : 0
  const edges = k?.centres && k.groups ? boundaries(k.centres) : []
  // 「挪中心」: the points still wear the last grouping, so the boundaries drawn from the new centres are faded
  const movingDim = k && k.r.states[k.i].phase === "move" ? 0.3 : 1
  // the three starting points light up at 「随手挑三个点」, before they are centres
  const pickO = during(t, b.pick3, b.centres + 0.3, 0.3, 0.3)
  const starts = GOOD.states[0].centres
  // 「挪中心」: where the centres came from
  const trails = k?.from && k.r.states[k.i].phase === "move" && t < b.loss ? 1 - enter(t, (kKeys(b).find((x) => x.r === k.r && x.i === k.i)?.at ?? 0) + 1.6, 0.4) : 0
  // the bisector of chapter 2
  const bis = during(t, b.joinLine - 0.1, b.second - 0.2)
  const c0 = k?.centres?.[BISECT.a]
  const c1 = k?.centres?.[BISECT.b]
  return (
    <Svg>
      <g opacity={on}>
        <Frame o={1} />
        {edges.map((e) => (
          <path key={`${e.a}-${e.b}`} d={`M${fx(px(e.seg[0][0]))} ${fx(py(e.seg[0][1]))}L${fx(px(e.seg[1][0]))} ${fx(py(e.seg[1][1]))}`} stroke={MUTED} strokeWidth={e.a === BISECT.a && e.b === BISECT.b ? 0.25 + 0.3 * bis : 0.25} strokeDasharray="1 0.8" opacity={edgesO * (1 - own) * movingDim} />
        ))}
        {k?.groups &&
          k.centres &&
          BLOBS.map((p, i) => {
            const c = k.centres![k.groups![i]]
            return <path key={`l${i}`} d={`M${fx(px(p[0]))} ${fx(py(p[1]))}L${fx(px(c[0]))} ${fx(py(c[1]))}`} stroke={GROUP_C[k.groups![i]]} strokeWidth={0.14} opacity={lines * (1 - own)} />
          })}
        {BLOBS.map((p, i) => {
          const grouped = k?.groups && t >= b.centres
          const col = grouped ? GROUP_C[k!.groups![i]] : labelled > 0.5 ? LABEL_C[TRUTH[i]] : MUTED
          const flash = k && k.changed.has(i) && t < b.loss ? pulse(t, kKeys(b).find((x) => x.r === k.r && x.i === k.i)!.at, 0.6) : 0
          return <circle key={i} cx={fx(px(p[0]))} cy={fx(py(p[1]))} r={0.62 + 0.5 * flash} fill={col} opacity={grouped ? 0.9 : lerp(0.6, 0.9, labelled)} />
        })}
        {starts.map((p, j) => (
          <circle key={`s${j}`} cx={px(p[0])} cy={py(p[1])} r={1.5} fill="none" stroke={FG} strokeWidth={0.3} opacity={pickO} />
        ))}
        {k?.from &&
          trails > 0 &&
          k.from.map((c, j) => {
            const n = k.r.states[k.i].centres[j]
            if (Math.hypot(n[0] - c[0], n[1] - c[1]) < 0.05) return null
            return <path key={`tr${j}`} d={`M${fx(px(c[0]))} ${fx(py(c[1]))}L${fx(px(n[0]))} ${fx(py(n[1]))}`} stroke={GROUP_C[j]} strokeWidth={0.3} strokeDasharray="0.6 0.5" opacity={trails} />
          })}
        {/* 「连线」 and 「垂直平分线」: the two centres joined, the midpoint, a right angle */}
        {c0 && c1 && bis > 0.002 && <Bisector a={c0} b={c1} o={bis} p={move(t, b.joinLine, 0.6, still)} mark={enter(t, b.bisector, 0.3)} />}
        {k?.centres && t >= b.centres && k.centres.map((c, j) => <Cross key={`c${j}`} x={px(c[0])} y={py(c[1])} color={GROUP_C[j]} o={(1 - own) * enter(t, b.centres, 0.3)} r={1.1 + 0.25 * pulse(t, b.centres, 0.7)} />)}
        {/* every point its own centre */}
        {own > 0.002 && BLOBS.map((p, i) => <Cross key={`o${i}`} x={px(p[0])} y={py(p[1])} color={MUTED} r={0.45} w={0.2} o={own} />)}
      </g>
    </Svg>
  )
}

function Bisector({ a, b, o, p, mark }: { a: Pt; b: Pt; o: number; p: number; mark: number }) {
  const A = [px(a[0]), py(a[1])]
  const B = [px(b[0]), py(b[1])]
  const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1
  const u = [(B[0] - A[0]) / len, (B[1] - A[1]) / len]
  const n = [-u[1], u[0]]
  const m = 1.1
  return (
    <g opacity={o}>
      <path d={`M${fx(A[0])} ${fx(A[1])}L${fx(lerp(A[0], B[0], p))} ${fx(lerp(A[1], B[1], p))}`} stroke={FG} strokeWidth={0.25} strokeDasharray="0.7 0.5" />
      <circle cx={M[0]} cy={M[1]} r={0.5} fill={FG} opacity={mark} />
      <path d={`M${fx(M[0] + u[0] * m)} ${fx(M[1] + u[1] * m)}L${fx(M[0] + u[0] * m + n[0] * m)} ${fx(M[1] + u[1] * m + n[1] * m)}L${fx(M[0] + n[0] * m)} ${fx(M[1] + n[1] * m)}`} fill="none" stroke={FG} strokeWidth={0.22} opacity={mark} />
    </g>
  )
}

// ── 1 没有标签，学什么 ────────────────────────────────────────────────────────
function ChapterOne({ t, b, still }: Scene) {
  if (t > b.cluster + 1) return null
  const out = 1 - enter(t, b.cluster - 0.2, 0.5)
  // the blob centres and spreads, from the points
  const lumps = [0, 1, 2].map((c) => {
    const pts = BLOBS.filter((_, i) => TRUTH[i] === c)
    const m = meanOf(pts)
    const r = Math.sqrt(pts.reduce((s, p) => s + dist2(p, m), 0) / pts.length)
    return { m, r: r * 1.6 }
  })
  const ringsO = during(t, b.lumps - 0.2, b.cluster - 0.2) * (1 + 0.6 * pulse(t, b.clusterWord, 1)) * 0.7
  const arrowO = during(t, b.spread - 0.2, b.cluster - 0.2)
  const [ux, uy] = dir(WHOLE.deg)
  const L = 2.9
  const legend = 1 - enter(t, b.noLabel, 0.9)
  return (
    <>
      <Svg>
        {lumps.map((l, i) => (
          <circle key={i} cx={px(l.m[0])} cy={py(l.m[1])} r={l.r * SQ.s} fill="none" stroke={FG} strokeWidth={0.25} strokeDasharray="1 0.7" opacity={Math.min(1, ringsO)} />
        ))}
        <Span2
          x1={px(WHOLE_MEAN[0] - ux * L)}
          y1={py(WHOLE_MEAN[1] - uy * L)}
          x2={px(WHOLE_MEAN[0] + ux * L)}
          y2={py(WHOLE_MEAN[1] + uy * L)}
          color={LINE_C}
          p={move(t, b.spread, 0.8, still)}
          o={arrowO * (1 + 0.5 * pulse(t, b.reduceWord, 1))}
          w={0.45 + 0.25 * pulse(t, b.reduceWord, 1)}
        />
        {/* the label legend */}
        {LABEL_C.map((c, i) => (
          <circle key={i} cx={60 + i * 9} cy={27} r={1.2} fill={c} opacity={enter(t, b.label - 0.2, 0.4) * legend * out} />
        ))}
      </Svg>
      <T x={58} y={14} size={3} weight={600} anchor="start" o={during(t, b.answer - 0.6, b.onlyData - 0.3)}>
        每个样本配着要预测的值
      </T>
      <Term x={58} y={20} word="标签" gloss="样本配着的、要预测的值" anchor="start" size={3.6} o={during(t, b.label - 0.2, b.noLabel - 0.2)} scale={lerp(1.12, 1, spring(t, b.label))} />
      {["甲", "乙", "丙"].map((n, i) => (
        <T key={n} x={62.4 + i * 9} y={27} size={2.6} anchor="start" color={LABEL_C[i]} weight={600} o={during(t, b.label, b.noLabel)}>
          {n}
        </T>
      ))}
      <T x={58} y={14} size={3} weight={600} anchor="start" o={during(t, b.onlyData + 0.2, b.unsup - 0.2)}>
        只有数据，没有标签
      </T>
      <T x={58} y={24} size={2.8} anchor="start" o={during(t, b.structure - 0.1, b.unsup - 0.2)}>
        能学的：数据的<span style={{ fontWeight: 600 }}>结构</span>
      </T>
      <T x={60} y={30} size={2.6} anchor="start" color={MUTED} o={during(t, b.lumps - 0.1, b.unsup - 0.2)}>
        哪些点挤成一团
      </T>
      <T x={60} y={35} size={2.6} anchor="start" color={LINE_C} o={during(t, b.spread - 0.1, b.unsup - 0.2)}>
        往哪个方向铺得最开
      </T>
      <Term x={76} y={18} word="无监督学习" gloss="没有标签，学数据的结构" size={4} o={during(t, b.unsup, b.cluster - 0.3)} scale={lerp(1.12, 1, spring(t, b.unsup))} />
      <T x={68} y={34} size={3.2} weight={600} o={during(t, b.clusterWord - 0.1, b.cluster - 0.3)} scale={1 + 0.15 * pulse(t, b.clusterWord, 0.8)}>
        聚类
      </T>
      <T x={68} y={39} size={2.4} color={MUTED} o={during(t, b.clusterWord + 0.2, b.cluster - 0.3)}>
        哪些点在一起
      </T>
      <T x={86} y={34} size={3.2} weight={600} color={LINE_C} o={during(t, b.reduceWord - 0.1, b.cluster - 0.3)} scale={1 + 0.15 * pulse(t, b.reduceWord, 0.8)}>
        降维
      </T>
      <T x={86} y={39} size={2.4} color={MUTED} o={during(t, b.reduceWord + 0.2, b.cluster - 0.3)}>
        用更少的数描述
      </T>
    </>
  )
}

// ── 2 聚类：k-means ───────────────────────────────────────────────────────────
function ChapterTwo({ t, b, k }: Scene) {
  if (t < b.cluster - 0.5 || t > b.loss + 1) return null
  const out = 1 - enter(t, b.loss - 0.3, 0.5)
  const steps = enter(t, b.twoSteps - 0.2, 0.4) * out
  const assignOn = k ? k.r.states[k.i].phase !== "move" : true
  const active = (which: "assign" | "move") => (t < b.first ? 0.5 : (which === "assign") === assignOn ? 1 : 0.45)
  const round = k && t >= b.nearest ? k.r.states[k.i].round : 0
  return (
    <>
      <Term x={76} y={14} word="聚类" gloss="把离得近的点分到一组" size={4} o={during(t, b.cluster, b.kmeans - 0.5)} scale={lerp(1.12, 1, spring(t, b.cluster))} />
      <Term x={76} y={14} word="k-means" gloss="一种常用的聚类办法" size={4} o={during(t, b.kmeans - 0.1, b.twoSteps - 0.3)} scale={lerp(1.12, 1, spring(t, b.kmeans))} />
      {/* k = 3 */}
      <T x={58} y={25} size={4} weight={600} anchor="start" o={during(t, b.kWord, b.twoSteps - 0.3)} className="tabular">
        k = <span style={{ opacity: enter(t, b.three, 0.3) }}>3</span>
      </T>
      <T x={58} y={30} size={2.6} anchor="start" color={MUTED} o={during(t, b.yours - 0.1, b.twoSteps - 0.3)}>
        分几组，由你来定
      </T>
      <T x={58} y={36} size={2.6} anchor="start" o={during(t, b.pick3 - 0.1, b.twoSteps - 0.3)}>
        随机挑 3 个点
      </T>
      <Term x={58} y={43} word="聚类中心" gloss="一组的代表点，画成叉" anchor="start" size={3.4} o={during(t, b.centres - 0.1, b.twoSteps - 0.3)} scale={lerp(1.12, 1, spring(t, b.centres))} />
      {/* the two steps */}
      <T x={58} y={13} size={3.2} weight={600} anchor="start" o={steps * active("assign")}>
        ① 分组
      </T>
      <T x={58} y={17.6} size={2.5} anchor="start" color={MUTED} o={steps * active("assign") * enter(t, b.first, 0.4)}>
        每个点跟离它最近的中心一组
      </T>
      <T x={58} y={22.4} size={2.5} anchor="start" o={steps * enter(t, b.straight - 0.2, 0.4)}>
        平面分界在垂直平分线上
      </T>
      <T x={58} y={29.5} size={3.2} weight={600} anchor="start" o={steps * enter(t, b.second - 0.2, 0.4) * active("move")}>
        ② 挪中心
      </T>
      <T x={58} y={34.1} size={2.5} anchor="start" color={MUTED} o={steps * enter(t, b.moveWord, 0.4) * active("move")}>
        挪到自己这一组的平均位置
      </T>
      <T x={58} y={42} size={3} weight={600} anchor="start" o={steps * enter(t, b.nearest, 0.3)} className="tabular">
        第 {round} 轮
      </T>
      <T x={58} y={47} size={2.8} weight={600} anchor="start" color={trace.good} o={steps * enter(t, b.noSwitch + 0.2, 0.4)}>
        没有点换组：停下
      </T>
    </>
  )
}

// ── 3 它在降什么，停在哪 ──────────────────────────────────────────────────────
/** A bar chart in the right half: values from the left, bottom at y0, `top` the value of the full height. */
function Bars({ t, x0, y0, h, w, gap, values, top, colors, show, labels, o }: { t: number; x0: number; y0: number; h: number; w: number; gap: number; values: number[]; top: number; colors: (i: number) => string; show: (i: number) => number; labels?: (i: number) => React.ReactNode; o: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${x0 - 0.8} ${y0}H${x0 + values.length * (w + gap)}`} stroke={MUTED} strokeWidth={0.15} />
          {values.map((v, i) => {
            const s = show(i)
            const bh = (v / top) * h * s
            return <rect key={i} x={x0 + i * (w + gap)} y={y0 - bh} width={w} height={bh} fill={colors(i)} opacity={0.85} />
          })}
        </g>
      </Svg>
      {labels &&
        values.map((_, i) => (
          <T key={i} x={x0 + i * (w + gap) + w / 2} y={y0 + 2.2} size={2.4} color={MUTED} o={o * show(i)} className="tabular">
            {labels(i)}
          </T>
        ))}
      {void t}
    </>
  )
}

function ChapterThree({ t, b, still, k }: Scene) {
  if (t < b.loss - 0.5 || t > b.digit + 0.5) return null
  const out = 1 - enter(t, b.digit - 0.4, 0.5)
  // the loss chart: the good run's states 1…7
  const L = FILM_NUMBERS.losses
  const chartO = during(t, b.from - 0.6, b.restart - 0.2) * out
  const replay = b.from - 0.5
  const shown = (i: number) => enter(t, replay + i * 0.38, 0.3)
  const barX = (i: number) => 60 + i * 4.6 + 1.6
  const top = 700
  const y0 = 44
  const H = 27
  const bad = during(t, b.restart, b.several - 0.2) * out
  const startsO = during(t, b.several + 0.3, b.notByLoss - 0.3) * out
  const kO = during(t, b.notByLoss + 0.1, b.digit - 0.4) * out
  const zeroO = enter(t, b.zero - 0.3, 0.4)
  const phaseC = (i: number) => {
    const ph = GOOD.states[i + 1].phase
    const lit = ph === "assign" ? during(t, b.whyAssign, b.whyMove - 0.1) : during(t, b.whyMove, b.neverUp - 0.1)
    return lit > 0.5 ? (ph === "assign" ? trace.data : trace.second) : LOSS_C
  }
  return (
    <>
      <T x={76} y={13} size={2.8} weight={600} o={during(t, b.same - 0.1, b.from - 0.6)}>
        两步都在降同一个数
      </T>
      <T x={76} y={21} size={3} o={during(t, b.dist - 0.2, b.from - 0.6)}>
        <span style={{ color: MUTED }}>（</span>点 → 自己中心的距离<span style={{ color: MUTED }}>）</span>²
      </T>
      <T x={76} y={27} size={3} weight={600} o={during(t, b.sum - 0.1, b.from - 0.6)}>
        所有点加起来
      </T>
      <Term x={76} y={37} word="损失" gloss="k-means 要降的那个数" size={4.2} color={LOSS_C} o={during(t, b.lossWord - 0.1, b.from - 0.6)} scale={lerp(1.12, 1, spring(t, b.lossWord))} />
      {/* the run's losses */}
      <Bars t={t} x0={60} y0={y0} h={H} w={3.2} gap={1.4} values={L} top={top} colors={phaseC} show={shown} labels={(i) => (GOOD.states[i + 1].phase === "assign" ? "分" : "挪")} o={chartO} />
      <T x={barX(0)} y={y0 - (L[0] / top) * H - 2.4} size={3} weight={600} color={LOSS_C} o={chartO * enter(t, b.from, 0.3)} className="tabular" scale={lerp(1.15, 1, spring(t, b.from))}>
        {FILM_NUMBERS.from}
      </T>
      <T x={barX(L.length - 1) + 1} y={y0 - (L[L.length - 1] / top) * H - 2.6} size={3} weight={600} color={LOSS_C} o={chartO * enter(t, b.to, 0.3)} className="tabular" scale={lerp(1.15, 1, spring(t, b.to))}>
        {FILM_NUMBERS.to}
      </T>
      <T x={60} y={10.5} size={2.6} anchor="start" color={MUTED} o={chartO * enter(t, b.from - 0.4, 0.4)}>
        这一次每一步之后的损失
      </T>
      <T x={67} y={16} size={2.5} anchor="start" color={trace.data} o={chartO * during(t, b.whyAssign, b.whyMove - 0.1)}>
        分组：等距时留在原组
      </T>
      <T x={67} y={16} size={2.5} anchor="start" color={trace.second} o={chartO * during(t, b.whyMove, b.neverUp - 0.1)}>
        挪：平均位置让它最小
      </T>
      <T x={67} y={16} size={2.8} anchor="start" weight={600} o={chartO * during(t, b.neverUp - 0.1, b.stuck - 0.2)}>
        有点换组，损失就严格降
      </T>
      <T x={67} y={20.5} size={2.5} anchor="start" color={MUTED} o={chartO * during(t, b.finite - 0.1, b.stuck - 0.2)}>
        分法有限
      </T>
      <T x={67} y={25} size={2.8} anchor="start" weight={600} color={trace.good} o={chartO * during(t, b.mustStop - 0.1, b.stuck - 0.2)} scale={lerp(1.12, 1, spring(t, b.mustStop))}>
        这一版一定会停
      </T>
      <T x={67} y={16} size={2.8} anchor="start" weight={600} o={chartO * enter(t, b.stuck + 0.1, 0.4)}>
        停下 = 两步都改不动
      </T>
      <T x={67} y={21} size={2.8} anchor="start" weight={600} color={LOST_C} o={chartO * enter(t, b.notLowest - 0.1, 0.4)}>
        损失不一定最低
      </T>
      {/* start 3 */}
      <T x={58} y={13} size={3} weight={600} anchor="start" o={bad}>
        换一套初始中心（第 {BAD_START} 个起点）
      </T>
      <T x={58} y={19} size={2.6} anchor="start" color={MUTED} o={bad * enter(t, b.split - 0.1, 0.4)}>
        下面那团被分成两组
      </T>
      <T x={58} y={24} size={2.6} anchor="start" color={MUTED} o={bad * enter(t, b.merge - 0.1, 0.4)}>
        上面两团并成一组
      </T>
      <T x={58} y={32} size={2.6} anchor="start" o={bad * enter(t, b.badLoss - 0.2, 0.4)}>
        停在
      </T>
      <T x={66} y={32} size={4.2} anchor="start" weight={600} color={LOST_C} o={bad * enter(t, b.badLoss, 0.3)} className="tabular" scale={lerp(1.2, 1, spring(t, b.badLoss))}>
        {FILM_NUMBERS.bad}
      </T>
      <T x={58} y={39} size={2.6} anchor="start" color={MUTED} o={bad * enter(t, b.badLoss + 0.6, 0.4)} className="tabular">
        起点 {GOOD_START}：{FILM_NUMBERS.to}
      </T>
      <BadMarks t={t} b={b} o={bad} />
      {/* the ten starts */}
      <T x={58} y={11} size={2.6} anchor="start" color={MUTED} o={startsO}>
        k = 3：十个起点，各停在哪
      </T>
      <Bars
        t={t}
        x0={60}
        y0={42}
        h={24}
        w={2.4}
        gap={1.0}
        values={FILM_NUMBERS.starts}
        top={340}
        colors={(i) => (K3.runs[i].final > K3.best.final + 1e-6 ? LOST_C : t >= b.keepBest && K3.runs[i] === K3.best ? trace.good : LOSS_C)}
        show={(i) => enter(t, b.several + 0.1 + i * 0.08, 0.25)}
        labels={(i) => K3.runs[i].start}
        o={startsO}
      />
      <T x={60 + (K3.runs.indexOf(K3.best) * 3.4) + 1.2} y={42 - (K3.best.final / 340) * 24 - 2.6} size={2.6} weight={600} color={trace.good} o={startsO * enter(t, b.keepBest, 0.3)} className="tabular">
        留 {fLoss(K3.best.final)}
      </T>
      {/* k = 1…6 */}
      <T x={58} y={11} size={2.8} weight={600} anchor="start" o={kO}>
        不能只挑损失最小的 k
      </T>
      <T x={58} y={15.5} size={2.5} anchor="start" color={MUTED} o={kO * enter(t, b.moreCentres - 0.3, 0.4)}>
        每个 k，十个起点里最低的损失
      </T>
      <Bars
        t={t}
        x0={60}
        y0={42}
        h={21}
        w={3.4}
        gap={1.6}
        values={FILM_NUMBERS.bestK}
        top={660}
        colors={() => LOSS_C}
        show={(i) => enter(t, b.moreCentres + i * K_STEP, 0.3)}
        labels={(i) => `k=${i + 1}`}
        o={kO}
      />
      {FILM_NUMBERS.bestK.map((v, i) => (
        <T key={i} x={60 + i * 5 + 1.7} y={42 - (v / 660) * 21 - 2.2} size={2.4} color={LOSS_C} o={kO * enter(t, b.lower + i * 0.15, 0.3)} className="tabular">
          {Math.round(v)}
        </T>
      ))}
      <T x={93.5} y={42 - 2.2} size={2.6} weight={600} color={trace.data} o={kO * zeroO} className="tabular" scale={lerp(1.2, 1, spring(t, b.zero))}>
        0
      </T>
      <T x={93.5} y={44.2} size={2.4} color={MUTED} o={kO * zeroO} className="tabular">
        k={BLOBS.length}
      </T>
      <T x={66} y={6.5} size={2.6} weight={600} color={MUTED} o={kO * (1 - during(t, b.own, b.digit - 0.3, 0.5, 0.4)) * enter(t, b.moreCentres, 0.2)} className="tabular">
        左图：k = {k?.r.k}
      </T>
      <T x={78} y={50} size={2.6} anchor="middle" color={MUTED} o={kO * enter(t, b.own - 0.1, 0.4)}>
        理论上：每个点自己当中心
      </T>
      <Svg>
        <circle cx={93.5} cy={42} r={0.6} fill={trace.data} opacity={kO * zeroO} />
      </Svg>
      {void still}
    </>
  )
}

/** Start 3's outcome on the square: a ring round the lump cut in two, one round the two lumps under one centre. */
function BadMarks({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const last = BAD.states[BAD.states.length - 1]
  // which truth lump is split, which two are merged
  const counts = [0, 1, 2].map((g) => [0, 1, 2].map((c) => BLOBS.filter((_, i) => last.groups![i] === g && TRUTH[i] === c).length))
  const merged = counts.findIndex((row) => row.filter((n) => n > 0).length >= 2)
  const splitLump = [0, 1, 2].find((c) => counts.filter((row) => row[c] > 0).length >= 2)!
  const lump = (c: number) => meanOf(BLOBS.filter((_, i) => TRUTH[i] === c))
  const sm = lump(splitLump)
  const pair = [0, 1, 2].filter((c) => counts[merged][c] > 0).map(lump)
  return (
    <Svg>
      <circle cx={px(sm[0])} cy={py(sm[1])} r={1.9 * SQ.s} fill={LOST_C} opacity={0.12 * o * enter(t, b.split, 0.4)} />
      <path d={`M${fx(px(pair[0][0]))} ${fx(py(pair[0][1]))}L${fx(px(pair[1][0]))} ${fx(py(pair[1][1]))}`} stroke={LOST_C} strokeWidth={3.6 * SQ.s} strokeLinecap="round" opacity={0.12 * o * enter(t, b.merge, 0.4)} />
    </Svg>
  )
}

// ── 4 降维：方差最大的方向 ─────────────────────────────────────────────────────
/** The angle of chapter 4's line through the cloud, degrees from the x axis. Exported for the tests. */
export function lineDeg(t: number, b: Beats, still = false): number {
  return track(
    t,
    -40,
    [
      { at: b.rotate, dur: 2.2, to: 85 },
      { at: b.changes + 0.4, dur: 2.0, to: -15 },
      { at: b.variance + 0.6, dur: 2.6, to: 60 },
      { at: b.maxDir - 0.6, dur: 1.2, to: CLOUD_PCA.deg },
      // 「那一小段」: turned off it, the bits grow; 「转到方差最大时」: back
      { at: b.lostBit + 0.2, dur: 0.8, to: CLOUD_PCA.deg + 35 },
      { at: b.atMax - 0.1, dur: 1.0, to: CLOUD_PCA.deg },
    ],
    still,
  )
}

/** The cloud's display scale: its farthest coordinate from its mean lands 3.5 world units out. */
const CLOUD_FIT = (() => {
  const m = meanOf(CLOUD)
  return 3.5 / Math.max(...CLOUD.map((p) => Math.max(Math.abs(p[0] - m[0]), Math.abs(p[1] - m[1]))))
})()

function CloudScene({ o, deg, collapse, colours, lines, residuals, stretch = 1, points }: { o: number; deg: number; collapse: number; colours?: number[]; lines: number; residuals: number; stretch?: number; points?: Pt[] }) {
  if (o <= 0.002) return null
  const pts = points ?? (stretch === 1 ? CLOUD : stretched(CLOUD, stretch))
  const m = meanOf(pts)
  const [ux, uy] = dir(deg)
  const s = SQ.s * (CLOUD_FIT / stretch)
  const X = (x: number) => SQ.cx + (x - m[0]) * s
  const Y = (y: number) => SQ.cy - (y - m[1]) * s
  // the line through the middle, cut where it leaves the square
  const reach = (4 * SQ.s) / Math.max(Math.abs(ux), Math.abs(uy))
  return (
    <Svg>
      <g opacity={o}>
        <Frame o={1} />
        <path d={`M${fx(SQ.cx - ux * reach)} ${fx(SQ.cy + uy * reach)}L${fx(SQ.cx + ux * reach)} ${fx(SQ.cy - uy * reach)}`} stroke={LINE_C} strokeWidth={0.4} opacity={lines} />
        <circle cx={SQ.cx} cy={SQ.cy} r={0.9} fill="none" stroke={FG} strokeWidth={0.25} opacity={lines} />
        {pts.map((p, i) => {
          const sh = shadow(p, m, deg)
          const fpx = m[0] + ux * sh
          const fpy = m[1] + uy * sh
          const x = lerp(p[0], fpx, collapse)
          const y = lerp(p[1], fpy, collapse)
          const c = colours ? colours[i] : null
          return (
            <g key={i}>
              <path d={`M${fx(X(p[0]))} ${fx(Y(p[1]))}L${fx(X(fpx))} ${fx(Y(fpy))}`} stroke={LOST_C} strokeWidth={0.18} opacity={residuals * (1 - collapse)} />
              <circle cx={fx(X(fpx))} cy={fx(Y(fpy))} r={0.42} fill={LINE_C} opacity={lines * 0.8 * (1 - collapse) * (c === null ? 1 : 0)} />
              <circle cx={fx(X(x))} cy={fx(Y(y))} r={0.65} fill={c === null ? FG : CLASS_C[c]} opacity={0.85} />
            </g>
          )
        })}
      </g>
    </Svg>
  )
}

function ChapterFour({ t, b, still }: Scene) {
  if (t < b.digit - 0.8 || t > b.two + 1) return null
  // the 7: big at first, slides away at 「平面上」, comes back for 「784 维里的一个点」
  const digitO = during(t, b.digit - 0.2, b.plane - 0.4, 0.6, 0.6)
  const cell = 1.55
  const dx = SQ.cx - (SIZE / 2) * cell
  const dy = SQ.cy - (SIZE / 2) * cell
  const gridO = during(t, b.grid, b.plane - 0.4, 0.4, 0.6) * 0.6
  const rowO = during(t, b.nums - 0.6, b.plane - 0.4, 0.4, 0.6)
  // the cloud
  const cloudO = during(t, b.plane - 0.1, b.pca - 0.5, 0.6, 0.5)
  const deg = lineDeg(t, b, still)
  const lineO = enter(t, b.lineThrough - 0.2, 0.5)
  const collapse = move(t, b.oneNum, 0.8, still) * (1 - move(t, b.lostBit - 0.6, 0.6, still))
  const shadowsO = enter(t, b.project, 0.5)
  const residO = enter(t, b.lostBit - 0.4, 0.5)
  const spread = spreadAlong(CLOUD, deg)
  const total = CLOUD_PCA.total
  const barO = during(t, b.variance - 0.3, b.pca - 0.5)
  // the 7 again, shrinking to a point
  const back = during(t, b.pca + 0.1, b.two - 0.3, 0.5, 0.5)
  const shrink = move(t, b.point784 - 0.3, 0.9, still)
  const compO = during(t, b.inTurn - 0.2, b.keep2 - 0.1, 0.45, 0.6)
  return (
    <>
      <Svg>
        <Img pixels={SEVEN.pixels} x={dx} y={dy} cell={cell} o={digitO} />
        <g opacity={gridO}>
          {Array.from({ length: SIZE + 1 }, (_, i) => (
            <React.Fragment key={i}>
              <path d={`M${fx(dx + i * cell)} ${dy}V${fx(dy + SIZE * cell)}`} stroke={MUTED} strokeWidth={0.06} />
              <path d={`M${dx} ${fx(dy + i * cell)}H${fx(dx + SIZE * cell)}`} stroke={MUTED} strokeWidth={0.06} />
            </React.Fragment>
          ))}
        </g>
        <rect x={dx - 0.3} y={dy + ROW * cell - 0.2} width={SIZE * cell + 0.6} height={cell + 0.4} fill="none" stroke={LINE_C} strokeWidth={0.3} opacity={rowO} />
      </Svg>
      <CloudScene o={cloudO} deg={deg} collapse={collapse} lines={lineO * shadowsO} residuals={Math.max(residO, 0.5 * shadowsO)} />
      {/* the 7 back, shrinking into one point */}
      <Svg>
        <g opacity={back}>
          <Img pixels={SEVEN.pixels} x={lerp(SQ.cx - 13.3, SQ.cx - 0.56, shrink)} y={lerp(SQ.cy - 13.3, SQ.cy - 0.56, shrink)} cell={lerp(0.95, 0.04, shrink)} o={1 - enter(t, b.point784 + 0.4, 0.4)} />
          <circle cx={SQ.cx} cy={SQ.cy} r={0.7 + 0.5 * pulse(t, b.point784 + 0.4, 0.8)} fill={FG} opacity={enter(t, b.point784 + 0.3, 0.3) * (1 - enter(t, b.inTurn - 0.3, 0.4))} />
        </g>
      </Svg>
      {/* the right half */}
      <T x={58} y={14} size={3} weight={600} anchor="start" o={during(t, b.grid - 0.2, b.fewerNums - 0.2)} className="tabular">
        {SIZE} × {SIZE} 个格子
      </T>
      <T x={58} y={19} size={2.5} anchor="start" color={MUTED} o={during(t, b.grid + 0.3, b.fewerNums - 0.2)}>
        每格一个数：0 背景，1 最浓
      </T>
      <T x={58} y={26} size={2.5} anchor="start" color={LINE_C} o={during(t, b.nums - 0.5, b.fewerNums - 0.2)}>
        第 {ROW + 1} 行：
      </T>
      <T x={58} y={30} size={2.4} anchor="start" o={during(t, b.nums - 0.3, b.fewerNums - 0.2)} className="tabular">
        … {ROW_SHOWN.map((v) => (v < 0.005 ? "0" : v.toFixed(2))).join("  ")} …
      </T>
      <T x={58} y={38} size={4} weight={600} anchor="start" o={during(t, b.nums, b.fewerNums - 0.2)} className="tabular" scale={lerp(1.15, 1, spring(t, b.nums))}>
        {DIMS} 个数
      </T>
      <T x={58} y={14} size={3} weight={600} anchor="start" o={during(t, b.fewerNums - 0.1, b.variance - 0.8)}>
        能少用几个数描述它吗？
      </T>
      <T x={58} y={20} size={2.6} anchor="start" color={MUTED} o={during(t, b.plane, b.variance - 0.8)}>
        先看平面上：每个点两个数
      </T>
      <T x={58} y={26} size={2.6} anchor="start" color={LINE_C} o={during(t, b.lineThrough, b.variance - 0.8)}>
        过平均位置画一条线
      </T>
      <T x={58} y={31} size={2.6} anchor="start" color={LINE_C} o={during(t, b.project, b.variance - 0.8)}>
        每个点沿垂线落到线上
      </T>
      {/* the variance bar: kept along the line, lost across it, always the same total */}
      <Term x={58} y={13} word="方差" gloss="离平均多远，平方，再平均" anchor="start" size={3.6} o={during(t, b.variance - 0.1, b.maxDir - 0.3)} scale={lerp(1.12, 1, spring(t, b.variance))} />
      <Svg>
        <ShareBar x={58} y={30} w={36} share={spread / total} o={barO} />
      </Svg>
      <T x={58} y={26} size={2.5} anchor="start" color={KEEP_C} o={barO} className="tabular">
        线上投影的方差 {spread.toFixed(2)}
      </T>
      <T x={94} y={34.2} size={2.5} anchor="end" color={LOST_C} o={barO * enter(t, b.lostBit - 0.3, 0.4)} className="tabular">
        丢掉的（平方再平均） {lostAcross(CLOUD, deg).toFixed(2)}
      </T>
      <T x={58} y={34.2} size={2.4} anchor="start" color={MUTED} o={barO * during(t, b.variance + 0.5, b.lostBit - 0.4)} className="tabular">
        整条：所有方差 {total.toFixed(2)}
      </T>
      <Term x={58} y={41.5} word="第一主成分" gloss="方差最大的方向" anchor="start" size={3.6} color={LINE_C} o={during(t, b.pc1Word - 0.1, b.lostBit - 0.4)} scale={lerp(1.12, 1, spring(t, b.pc1Word))} />
      <T x={58} y={13} size={2.8} weight={600} anchor="start" o={during(t, b.oneNum, b.lostBit - 0.4)}>
        每个点只记一个数
      </T>
      <T x={58} y={17.6} size={2.4} anchor="start" color={MUTED} o={during(t, b.position - 0.1, b.lostBit - 0.4)}>
        沿线坐标，平均位置是 0
      </T>
      <T x={94} y={41.5} size={4.2} weight={600} anchor="end" color={KEEP_C} o={during(t, b.share94 - 0.1, b.lostBit - 0.4)} className="tabular" scale={lerp(1.2, 1, spring(t, b.share94))}>
        约 {FILM_NUMBERS.cloudShare}
      </T>
      <T x={58} y={13} size={2.8} weight={600} anchor="start" color={LOST_C} o={during(t, b.lostBit - 0.2, b.pca - 0.4)}>
        丢掉的：点到线的那一小段
      </T>
      <T x={58} y={17.6} size={2.4} anchor="start" color={MUTED} o={during(t, b.atMax - 2.2, b.pca - 0.4)}>
        每段平方再平均
      </T>
      <T x={58} y={42} size={2.8} weight={600} anchor="start" o={during(t, b.least - 0.1, b.pca - 0.4)}>
        方差最大时，这个数最小
      </T>
      {/* 784 dimensions */}
      <T x={58} y={13} size={3} weight={600} anchor="start" o={during(t, b.point784 - 0.2, b.two - 0.3)} className="tabular">
        一张图 = {DIMS} 维里的一个点
      </T>
      <T x={58} y={19} size={2.4} anchor="start" color={MUTED} o={compO}>
        依次找：方差最大，又和前面都垂直
      </T>
      {/* the first three directions, each 784 numbers drawn as a 28 × 28 picture */}
      <Svg>
        {[0, 1, 2].map((j) => (
          <SignedImg key={j} v={COMPONENTS[j]} x={SQ.cx - 23.6 + j * 16} y={SQ.cy - 7.6} cell={0.54} o={compO * enter(t, b.inTurn + j * 0.6, 0.4)} />
        ))}
      </Svg>
      {[0, 1, 2].map((j) => (
        <T key={j} x={SQ.cx - 16.0 + j * 16} y={SQ.cy + 10.4} size={2.6} color={MUTED} o={compO * enter(t, b.inTurn + j * 0.6, 0.4)} className="tabular">
          方向 {j + 1}
        </T>
      ))}
      <T x={58} y={26} size={2.4} anchor="start" color={POS_C} o={compO * enter(t, b.inTurn + 1.2, 0.4)}>
        蓝：沿这个方向走，值变大
      </T>
      <T x={58} y={30} size={2.4} anchor="start" color={NEG_C} o={compO * enter(t, b.inTurn + 1.2, 0.4)}>
        橙：值变小
      </T>
      <Term x={76} y={43.5} word="主成分分析（PCA）" gloss="这些方向就叫主成分" size={3.6} o={during(t, b.pcaWord - 0.1, b.two - 0.3)} scale={lerp(1.12, 1, spring(t, b.pcaWord))} />
    </>
  )
}

// ── 5 留几个方向，丢了什么 ─────────────────────────────────────────────────────
const MAP = { mid: MAP_BOX.mid, k: (4 * SQ.s) / MAP_BOX.half }
const mx = (v: number) => SQ.cx + (v - MAP.mid[0]) * MAP.k
const my = (v: number) => SQ.cy - (v - MAP.mid[1]) * MAP.k

function ChapterFive({ t, b, still }: Scene) {
  if (t < b.two - 0.8 || t > b.todo1 + 0.5) return null
  const mapO = during(t, b.two - 0.3, b.care - 0.2, 0.4, 0.5)
  // the one point of 「784 维里的一个点」 opens into the 200 images, each on its first two numbers
  const fly = move(t, b.keep2 - 0.2, 1.3, still)
  const paint = enter(t, b.paint, 0.5)
  const middle = during(t, b.middle - 0.1, b.care - 0.2)
  const panel = (a: number, z = b.care - 0.2) => during(t, a, z)
  // the warning: the cloud again, two classes across its narrow direction, dropped onto the first component
  const warnO = during(t, b.care, b.todo1 - 0.6, 0.6, 0.5)
  const classes = enter(t, b.narrow - 0.2, 0.5)
  const collapse = move(t, b.onlyIt, 0.9, still) * (1 - move(t, b.unitWord - 0.2, 0.7, still))
  const f = 1 + (STRETCH - 1) * move(t, b.times10, 1.8, still)
  // the two made-up classes, which become the plain cloud again for 「单位」, then stretched
  const plain = move(t, b.unitWord - 0.2, 0.7, still)
  const pts = stretched(
    TWO_CLASSES.map((p, i) => [lerp(p[0], CLOUD[i][0], plain), lerp(p[1], CLOUD[i][1], plain)] as Pt),
    f,
  )
  const pcaNow = pca2(pts)
  const fNow = f === STRETCH ? String(STRETCH) : Math.min(f, STRETCH - 0.1).toFixed(1)
  const careEnd = b.unitWord - 0.6
  const unitsEnd = b.todo1 - 0.6
  return (
    <>
      <Svg>
        <g opacity={mapO}>
          <Frame o={1} />
          <path d={`M${fx(px(-4))} ${fx(my(0))}H${fx(px(4))}M${fx(mx(0))} ${fx(py(4))}V${fx(py(-4))}`} stroke="var(--border)" strokeWidth={0.15} opacity={fly} />
          {DIGITS.map((d, i) => {
            const lit = d.label === 0 ? ZERO_C : d.label === 1 ? ONE_C : null
            const col = lit && paint > 0.5 ? lit : MUTED
            const op = lit ? lerp(0.6, 0.95, paint) : lerp(0.6, 0.3 + 0.35 * middle, paint)
            return <circle key={i} cx={fx(lerp(SQ.cx, mx(d.coords[0]), fly))} cy={fx(lerp(SQ.cy, my(d.coords[1]), fly))} r={lit && paint > 0.5 ? 0.62 : 0.5} fill={col} opacity={op * Math.min(1, 0.3 + fly)} />
          })}
        </g>
      </Svg>
      {/* the colours' key sits in the right half, not on the points: a label on a pile of same-coloured dots is hard to read */}
      <T x={87.5} y={33.6} size={3} weight={600} color={ZERO_C} o={mapO * enter(t, b.zeroEnd - 0.1, 0.4)} scale={lerp(1.2, 1, spring(t, b.zeroEnd))}>
        ● 0
      </T>
      <T x={94} y={33.6} size={3} weight={600} color={ONE_C} o={mapO * enter(t, b.oneEnd - 0.1, 0.4)} scale={lerp(1.2, 1, spring(t, b.oneEnd))}>
        ● 1
      </T>
      {/* the right half: two numbers each, the share kept, the colours' note, then the 7 rebuilt */}
      <T x={58} y={12} size={2.6} weight={600} anchor="start" o={panel(b.keep2 - 0.1)}>
        只留两个方向：每张图剩 2 个数
      </T>
      <T x={58} y={16.4} size={2.4} anchor="start" color={MUTED} o={Math.max(panel(b.map - 0.1, b.trained - 0.4), panel(b.kept157))}>
        横：第一个数　竖：第二个数
      </T>
      <T x={58} y={16.4} size={2.4} anchor="start" color={MUTED} o={panel(b.trained, b.kept157 - 0.4)}>
        {FIT_IMAGES / 10000} 万张训练图算方向
      </T>
      <T x={58} y={22} size={2.5} anchor="start" o={panel(b.tested, b.kept157 - 0.7)}>
        图中是 {DIGITS.length} 张测试图
      </T>
      <T x={58} y={22} size={2.5} anchor="start" color={KEEP_C} o={panel(b.kept157 - 0.3)} className="tabular">
        这 {DIGITS.length} 张图的方差，留下 <span style={{ fontWeight: 600 }}>{FILM_NUMBERS.kept2}</span>
      </T>
      <Svg>
        <ShareBar x={58} y={25.6} w={36} share={kept(2)} o={panel(b.kept157 - 0.4)} />
      </Svg>
      <T x={58} y={28.6} size={2.1} anchor="start" color={MUTED} o={panel(b.kept157 - 0.2)}>
        测试图，按训练集的平均图算
      </T>
      <T x={58} y={33.6} size={2.5} anchor="start" color={MUTED} o={panel(b.middle)}>
        别的数字大多混在中间
      </T>
      <T x={58} y={38} size={2.5} anchor="start" o={during(t, b.after - 0.1, b.moreDirs - 0.4)}>
        颜色是后加的：算方向时没用标签
      </T>
      <Rebuilds t={t} b={b} o={during(t, b.moreDirs - 0.3, b.care - 0.2)} />
      {/* the warning */}
      <CloudScene o={warnO} points={pts} deg={pcaNow.deg} collapse={collapse} colours={classes > 0.5 && plain < 0.5 ? CLOUD_SIDE : undefined} lines={enter(t, b.care + 0.3, 0.5)} residuals={0} stretch={f} />
      <T x={58} y={13} size={2.8} weight={600} anchor="start" o={during(t, b.care + 0.1, careEnd)}>
        方差最大不一定是你关心的
      </T>
      <T x={58} y={19} size={2.5} anchor="start" color={MUTED} o={during(t, b.narrow - 0.2, careEnd)}>
        假如两类沿窄的方向分开（例子）
      </T>
      <T x={58} y={24} size={2.5} anchor="start" color={LINE_C} o={during(t, b.onlyIt - 0.1, careEnd)}>
        只留第一主成分：都投到线上
      </T>
      <T x={58} y={30} size={3} weight={600} anchor="start" color={LOST_C} o={during(t, b.mixed - 0.1, careEnd)} scale={lerp(1.15, 1, spring(t, b.mixed))}>
        这个例子里，两类混在一起
      </T>
      <T x={58} y={13} size={2.8} weight={600} anchor="start" o={during(t, b.unitWord - 0.1, unitsEnd)}>
        单位：把第一个坐标乘上 {STRETCH}
      </T>
      <T x={58} y={19} size={2.5} anchor="start" color={MUTED} o={during(t, b.times10, unitsEnd)} className="tabular">
        乘了 {fNow} 倍；与横轴夹角 {Math.abs(pcaNow.deg).toFixed(1)}°
      </T>
      <T x={58} y={23} size={2.4} anchor="start" color={MUTED} o={during(t, b.times10 + 0.6, unitsEnd)}>
        横竖等比例缩小 {fNow} 倍
      </T>
      <T x={58} y={28} size={2.5} anchor="start" color={LINE_C} o={during(t, b.hug - 0.1, unitsEnd)}>
        几乎贴着那个坐标轴
      </T>
      <T x={58} y={35} size={2.8} weight={600} anchor="start" o={during(t, b.scale - 0.1, unitsEnd)}>
        只是单位不同，可以先缩放
      </T>
    </>
  )
}

/** The 7 rebuilt from 2, 5, 20, 50 numbers, then the original. */
function Rebuilds({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const cell = 0.25
  const w = cell * SIZE
  const gap = 0.6
  const items = [...REBUILD_KS.map((k) => ({ name: String(k), px: reconstruct(SEVEN.coords, k) })), { name: "原图", px: SEVEN.pixels }]
  const at = (i: number) => b.moreDirs - 0.2 + i * ((b.likeOrig - b.moreDirs + 0.4) / (items.length - 1))
  return (
    <>
      <T x={58} y={37} size={2.5} anchor="start" o={o * enter(t, b.moreDirs, 0.3)}>
        用几个数还原：
      </T>
      <Svg>
        {items.map((it, i) => (
          <Img key={it.name} pixels={it.px} x={58 + i * (w + gap)} y={38.6} cell={cell} o={o * enter(t, at(i), 0.3)} />
        ))}
      </Svg>
      {items.map((it, i) => (
        <T key={it.name} x={58 + i * (w + gap) + w / 2} y={48.6} size={2.4} color={MUTED} o={o * enter(t, at(i), 0.3)} className="tabular">
          {it.name}
        </T>
      ))}
    </>
  )
}

// ── 6 接下来动手做什么 ─────────────────────────────────────────────────────────
function ChapterSix({ t, b }: Scene) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 - 0.1, 0.6)
  const last = FINAL
  const mini = { cx: 27, cy: 21.5, s: 3.1 }
  const X = (x: number) => mini.cx + x * mini.s
  const Y = (y: number) => mini.cy - y * mini.s
  const cell = 0.3
  const w = cell * SIZE
  const left = card * enter(t, b.labs, 0.5)
  const right = card * enter(t, b.labs + 0.5, 0.5)
  return (
    <>
      <Svg>
        <g opacity={left}>
          <rect x={X(-4)} y={Y(4)} width={8 * mini.s} height={8 * mini.s} fill="none" stroke="var(--border)" strokeWidth={0.15} />
          {boundaries(last.centres).map((e) => (
            <path key={`${e.a}-${e.b}`} d={`M${fx(X(e.seg[0][0]))} ${fx(Y(e.seg[0][1]))}L${fx(X(e.seg[1][0]))} ${fx(Y(e.seg[1][1]))}`} stroke={MUTED} strokeWidth={0.18} strokeDasharray="0.8 0.6" />
          ))}
          {BLOBS.map((p, i) => (
            <circle key={i} cx={fx(X(p[0]))} cy={fx(Y(p[1]))} r={0.45} fill={GROUP_C[last.groups![i]]} opacity={0.9} />
          ))}
          {last.centres.map((c, j) => (
            <Cross key={j} x={X(c[0])} y={Y(c[1])} color={GROUP_C[j]} r={0.75} w={0.3} />
          ))}
        </g>
        <g opacity={right}>
          {SHOWN.slice(0, 4).map((d, i) => (
            <React.Fragment key={d.index}>
              <Img pixels={d.pixels} x={58.6 + i * (w + 0.8)} y={11} cell={cell} />
              <Img pixels={reconstruct(d.coords, 2)} x={58.6 + i * (w + 0.8)} y={24.4} cell={cell} />
            </React.Fragment>
          ))}
        </g>
      </Svg>
      <T x={58.6} y={8.6} size={2.4} anchor="start" color={MUTED} o={right}>
        原图
      </T>
      <T x={58.6} y={22} size={2.4} anchor="start" color={MUTED} o={right} className="tabular">
        用 2 个数还原
      </T>
      <T x={6} y={41} size={2.8} weight={600} anchor="start" o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={9.6} y={45.4} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.data - 0.1, 0.4)}>
        换数据、换 k、换起点
      </T>
      <T x={9.6} y={49.6} size={2.4} anchor="start" o={card * enter(t, b.watchLoss - 0.1, 0.4)}>
        盯住：损失；分出的组像不像那几团
      </T>
      <T x={56} y={41} size={2.8} weight={600} anchor="start" o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={59.6} y={45.4} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.drag - 0.1, 0.4)}>
        拖动：保留几个方向
      </T>
      <T x={59.6} y={49.6} size={2.4} anchor="start" o={card * enter(t, b.watchVar - 0.1, 0.4)}>
        盯住：保留的方差；还原出来的图
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "没有标签也能学",
  audio,
  timing,
  // chapter 2: the groups, the straight boundaries, the bisector
  poster: timing.beats.straight + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function UnsupervisedFilm() {
  return <LessonFilm film={film} />
}
