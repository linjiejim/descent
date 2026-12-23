import * as React from "react"
import { rng } from "@/engine"
import { trace } from "@/lab/colors"
import { BOOST, FOREST, MAX_DEPTH, cuts, forestShare, leaves, ruleLabel, trainSet, type Cut, type Leaf, type Tree } from "@/widgets/classic/trees"
import {
  BOOST_DEPTH,
  BOOST_FEW,
  BOOT_TRIES,
  DEEP,
  GRID,
  accuracyOf,
  boostAt,
  bootTestAccuracies,
  bootTree,
  forestAt,
  giniAfterCut,
  pureDepth,
  rootCut,
  shading,
  treeAt,
  treeCurve,
} from "@/widgets/classic/trees-lab"
import { CLASS_C, TEST_C, TRAIN_C, fAccWhole } from "@/widgets/classic/trees-format"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 决策树与集成, about 4 min (draft timing, no voice yet), six chapters. The lesson's own 240 training points carry the
 * film: they start as rows of a table, fly into a disc (the plane of the two features), and every tree, forest and
 * boosting on screen is the one the experiments train, read off @/widgets/classic.
 *
 * 1 一棵树：一串是非题
 *   a table of real rows (x₁, x₂, 类别; 表格数据 named; 类别 0 a circle, 1 a triangle), a row, a column, the label column lit in turn → carried by the
 *   rows: six fly out of the table into the disc as points, the other 234 fade in → 决策树 (Term) → the root's question x₁ ≤ t (t ≈ −0.05) with 是 / 否; on the disc its cut draws itself, the left half
 *   tints, then the right → the depth-2 diagram grows under the box, one point's path from the 树根 to its 叶子 (Term) lit, the leaves coloured by
 *   majority, the disc tints leaf by leaf → depth 3: 横着或竖着, 矩形.
 * 2 挑最纯的一刀            carried by the disc, which stays; the tints fade back to bare points
 *   a vertical line sweeps x₁ while the chart on the right draws the weighted Gini of each cut, then a horizontal line
 *   sweeps x₂ → the lowest point is marked (最纯) → 基尼不纯度 (Term) with its two ends, 0 and 0.5 → the line lands
 *   on the root cut, 0.49 → 0.40 → the two sides cut again (depth 2, then 3): 贪心 (Term), 不保证 → the diagram
 *   with its levels numbered: 深度 (Term).
 * 3 太深就背下来            carried by the disc, which keeps cutting; the chart becomes accuracy against depth
 *   the disc cuts finer to depth 10 while train and test accuracy draw → back to depth 4: 85% → depth 10: 100% / 82%
 *   (knock) → rings round the 21 flipped points; the camera pushes in on one sitting in its own sliver → carried by
 *   the camera, which pulls back as the disc splits: four redrawn trees side by side, their test accuracy under each,
 *   8 次 78%–86% (knock).
 * 4 集成：森林和提升        carried by the four small discs, which become eight forest trees
 *   集成 (Term) → 随机森林 (Term): eight trees of the forest, each with the points its draw left out faded, one
 *   feature per cut → the eight fly into the big disc, which shows the 200-tree vote (投票, 抵掉) → 87% against 82%
 *   (glass) → 梯度提升 (Term): the disc shows the boosting after 1, 2, … 20 trees while twelve bars of 还差多少 shrink
 *   → the update rule → 均方误差下降最快的方向, 梯度下降.
 * 5 表格上为什么常常是树赢    carried by a hard cut to a card (a new subject: someone else's study)
 *   2022, 45 份, the order 树的集成 / 神经网络, 很多组设置 → the card goes up; a slice of the plane at x₂ = 0.3: the smooth
 *   curve (示意), the rule's steps, the forest's staircase → the table again with two columns of random numbers, the
 *   tree's question lands on x₁, the basic network's line → x₁ … x₄ into one weighted sum, against a cut along x₁ →
 *   the conditions, line by line, 还在争论 (knock).
 * 6 接下来动手做什么        the closing card (fade): the two experiments by their titles on the page, what to pick,
 *   drag and watch, beside the forest's disc.
 *
 * Every number on screen comes from the lesson's models (trees-lab.ts); film.test.ts checks the ones the narration
 * says. Times come only from beats (b.*). The second prediction (turning the data) stays unanswered: the film never
 * turns the data.
 */

const CHAPTERS = chaptersOf(script, timing)
type Beats = StageProps["b"]

// ── colours ──────────────────────────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const C0 = CLASS_C[0]
const C1 = CLASS_C[1]
const GINI_C = trace.loss
const GINI2_C = trace.weights
const FLIP_C = trace.error
const GOOD_C = trace.good

// ── the model: everything below is computed, nothing typed in ────────────────
const PTS = trainSet()
const TREE = treeAt()
const ROOT = rootCut()
const TRAIN_CURVE = treeCurve("train")
const TEST_CURVE = treeCurve("test")
const PURE = pureDepth()
const D4 = 4
const BOOT_SHOWN = [0, 1, 3, 7]
const BOOT_ACC = bootTestAccuracies()
const FOREST_TREES = forestAt()
const FOREST_SHOWN = [0, 1, 2, 3, 4, 5, 6, 7]
const acc = (model: "tree" | "forest" | "boost", depth: number, count: number) => accuracyOf({ model, depth, count }, "test")

/** The rows the table shows: the first six training points. */
const ROWS = PTS.slice(0, 6)
/** Two columns of noise for chapter 5's table: random numbers with nothing to do with the class. */
const NOISE_COLS = (() => {
  const r = rng(5)
  return ROWS.map(() => [r.uniform(-1, 1), r.uniform(-1, 1)])
})()

/** The flipped training points: their label is not the rule's. */
const FLIPPED = PTS.map((p, i) => (p.y !== p.clean ? i : -1)).filter((i) => i >= 0)
/** The flipped point the camera pushes in on: the one whose depth-10 leaf is smallest. */
const FOCUS = (() => {
  const ls = leaves(TREE, PURE)
  let best = FLIPPED[0]
  let area = Infinity
  for (const i of FLIPPED) {
    const p = PTS[i]
    const l = ls.find((q) => p.x1 > q.box.x1[0] && p.x1 <= q.box.x1[1] && p.x2 > q.box.x2[0] && p.x2 <= q.box.x2[1])
    if (!l) continue
    const a = (l.box.x1[1] - l.box.x1[0]) * (l.box.x2[1] - l.box.x2[0])
    if (a < area && Math.hypot(p.x1, p.x2) < 0.8) {
      area = a
      best = i
    }
  }
  return best
})()

/** The depth-10 leaf the focus point sits in. */
const FOCUS_LEAF = leaves(TREE, PURE).find((q) => {
  const p = PTS[FOCUS]
  return p.x1 > q.box.x1[0] && p.x1 <= q.box.x1[1] && p.x2 > q.box.x2[0] && p.x2 <= q.box.x2[1]
})!.box

/** The boosting chapter 4 grows: depth 3, its first BOOST_FEW trees; twelve training points for the bars. */
const BOOSTED = boostAt(BOOST_DEPTH)
/** Twelve training points spread through the set, skipping the flipped ones (the bars show the pattern being filled in). */
const BAR_PTS = (() => {
  const clean = PTS.map((p, i) => (p.y === p.clean ? i : -1)).filter((i) => i >= 0)
  return Array.from({ length: 12 }, (_, k) => clean[Math.floor((k * clean.length) / 12) + 2])
})()
function boostedAt(i: number, k: number) {
  const p = PTS[i]
  let F = BOOSTED.base
  for (let m = 0; m < k; m++) F += BOOST.learningRate * leafValue(BOOSTED.trees[m], p.x1, p.x2, MAX_DEPTH)
  return F
}
function leafValue(t: Tree, x1: number, x2: number, depth: number) {
  let id = 0
  while (t.feature[id] >= 0 && t.depth[id] < depth) id = (t.feature[id] === 0 ? x1 : x2) <= t.threshold[id] ? t.left[id] : t.right[id]
  return t.value[id]
}

/** The slice of chapter 5: along x₂ = SLICE_Y across the disc. */
const SLICE_Y = 0.3
const SLICE_X = Math.sqrt(1 - SLICE_Y * SLICE_Y)
const SLICE_N = 160
const sliceX = (i: number) => -SLICE_X + (2 * SLICE_X * i) / SLICE_N
const SLICE_RULE = Array.from({ length: SLICE_N + 1 }, (_, i) => ruleLabel(sliceX(i), SLICE_Y))
const SLICE_FOREST = Array.from({ length: SLICE_N + 1 }, (_, i) => forestShare(FOREST_TREES, FOREST.maxTrees, DEEP, sliceX(i), SLICE_Y))
/** 示意: the rule smoothed by a Gaussian of width 0.12 along the slice, to show what "smooth" looks like. */
const SLICE_SMOOTH = Array.from({ length: SLICE_N + 1 }, (_, i) => {
  let s = 0
  let w = 0
  for (let j = 0; j <= SLICE_N; j++) {
    const k = Math.exp(-((sliceX(i) - sliceX(j)) ** 2) / (2 * 0.12 ** 2))
    s += k * SLICE_RULE[j]
    w += k
  }
  return s / w
})

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  rootX: ROOT.threshold,
  rootFeature: ROOT.feature,
  rootBefore: ROOT.before,
  rootAfter: ROOT.after,
  d4Test: TEST_CURVE[D4 - 1],
  pure: PURE,
  pureTest: TEST_CURVE[PURE - 1],
  pureTrain: TRAIN_CURVE[PURE - 1],
  flipped: FLIPPED.length,
  bootTries: BOOT_TRIES,
  bootLow: Math.min(...BOOT_ACC),
  bootHigh: Math.max(...BOOT_ACC),
  bootShown: BOOT_SHOWN.map((k) => BOOT_ACC[k]),
  forestMany: FOREST.maxTrees,
  forestTest: acc("forest", DEEP, FOREST.maxTrees),
  deepTreeTest: acc("tree", DEEP, 1),
  boostFew: BOOST_FEW,
  learningRate: BOOST.learningRate,
  focusFlipped: PTS[FOCUS].y !== PTS[FOCUS].clean,
}

// ── time helpers ─────────────────────────────────────────────────────────────
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)
const pop = (t: number, at: number) => lerp(1.18, 1, clamp01(spring(t, at)))

// ── the disc ─────────────────────────────────────────────────────────────────
interface Disc {
  cx: number
  cy: number
  r: number
}
const LEFT: Disc = { cx: 26, cy: 31, r: 19.5 }
const RIGHT: Disc = { cx: 75, cy: 31, r: 18.5 }
const lerpDisc = (a: Disc, c: Disc, p: number): Disc => ({ cx: lerp(a.cx, c.cx, p), cy: lerp(a.cy, c.cy, p), r: lerp(a.r, c.r, p) })
const X = (d: Disc, x1: number) => d.cx + x1 * d.r
const Y = (d: Disc, x2: number) => d.cy - x2 * d.r

/** The tint of a spot: the class colour mixed into the background, stronger the more one-sided. */
const tint = (share: number) => `color-mix(in oklab, ${share >= 0.5 ? C1 : C0} ${Math.round((0.08 + 0.4 * Math.abs(2 * share - 1)) * 100)}%, var(--background))`

function Mark({ x, y, k, r = 0.55, o = 1 }: { x: number; y: number; k: number; r?: number; o?: number }) {
  if (o <= 0.002) return null
  if (k === 0) return <circle cx={fx(x)} cy={fx(y)} r={r} fill={C0} stroke="var(--background)" strokeWidth={0.12} opacity={o} />
  const h = r * 1.3
  return <path d={`M${fx(x)} ${fx(y - h)}L${fx(x + h * 0.95)} ${fx(y + h * 0.65)}L${fx(x - h * 0.95)} ${fx(y + h * 0.65)}Z`} fill={C1} stroke="var(--background)" strokeWidth={0.12} opacity={o} />
}

/** A tree's leaves read to `depth`, tinted; `upto` shows only the first leaves (in depth-first order). */
function LeafTints({ d, tree, depth, o, upto = Infinity }: { d: Disc; tree: Tree; depth: number; o: number; upto?: number }) {
  const ls = leavesOf(tree, depth)
  if (o <= 0.002) return null
  return (
    <g opacity={o} stroke="none">
      {ls.map((l, i) =>
        i < upto ? (
          <rect
            key={l.id}
            x={fx(X(d, l.box.x1[0]))}
            y={fx(Y(d, l.box.x2[1]))}
            width={fx((l.box.x1[1] - l.box.x1[0]) * d.r)}
            height={fx((l.box.x2[1] - l.box.x2[0]) * d.r)}
            style={{ fill: tint(l.value) }}
          />
        ) : null,
      )}
    </g>
  )
}
const leafCache = new Map<Tree, Map<number, Leaf[]>>()
function leavesOf(tree: Tree, depth: number): Leaf[] {
  let m = leafCache.get(tree)
  if (!m) leafCache.set(tree, (m = new Map()))
  let ls = m.get(depth)
  if (!ls) m.set(depth, (ls = leaves(tree, depth)))
  return ls
}
const cutCache = new Map<Tree, Map<number, Cut[]>>()
function cutsOf(tree: Tree, depth: number): Cut[] {
  let m = cutCache.get(tree)
  if (!m) cutCache.set(tree, (m = new Map()))
  let cs = m.get(depth)
  if (!cs) m.set(depth, (cs = cuts(tree, depth)))
  return cs
}

/** A tree's cuts read to `depth`; cuts at depth `fresh` and below draw themselves in with `p`. */
function CutLines({ d, tree, depth, o, width = 0.22, fresh = -1, p = 1 }: { d: Disc; tree: Tree; depth: number; o: number; width?: number; fresh?: number; p?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {cutsOf(tree, depth).map((c, i) => {
        const k = c.depth >= fresh && fresh >= 0 ? p : 1
        if (k <= 0.001) return null
        const x0 = X(d, c.from[0])
        const y0 = Y(d, c.from[1])
        const x1 = lerp(x0, X(d, c.to[0]), k)
        const y1 = lerp(y0, Y(d, c.to[1]), k)
        return <path key={i} d={`M${fx(x0)} ${fx(y0)}L${fx(x1)} ${fx(y1)}`} stroke={FG} strokeOpacity={c.depth === 0 ? 0.85 : 0.5} strokeWidth={c.depth === 0 ? width * 1.6 : width} />
      })}
    </g>
  )
}

/** A grid of vote shares (row 0 at the top), as runs of equal tint. */
function GridTints({ d, grid, o }: { d: Disc; grid: Float64Array; o: number }) {
  if (o <= 0.002) return null
  const runs = runsOf(grid)
  const cell = (2 * d.r) / GRID
  return (
    <g opacity={o} stroke="none">
      {runs.map((r, i) => (
        <rect key={i} x={fx(d.cx - d.r + r.c0 * cell)} y={fx(d.cy - d.r + r.row * cell)} width={fx((r.c1 - r.c0) * cell + 0.05)} height={fx(cell + 0.05)} style={{ fill: tint(r.q) }} />
      ))}
    </g>
  )
}
/** The share rounded to steps of 0.05 (in 40ths), never across one half: the colour's class is the real share's class. */
const tintStep = (v: number) => {
  const q = Math.round(v * 20) * 2
  return v < 0.5 ? Math.min(q, 19) : Math.max(q, 20)
}
const runCache = new Map<Float64Array, { row: number; c0: number; c1: number; q: number }[]>()
function runsOf(g: Float64Array) {
  let out = runCache.get(g)
  if (out) return out
  out = []
  for (let row = 0; row < GRID; row++) {
    let c0 = 0
    for (let c = 1; c <= GRID; c++) {
      if (c === GRID || tintStep(g[row * GRID + c]) !== tintStep(g[row * GRID + c0])) {
        out.push({ row, c0, c1: c, q: tintStep(g[row * GRID + c0]) / 40 })
        c0 = c
      }
    }
  }
  runCache.set(g, out)
  return out
}
const FOREST_GRID = shading({ model: "forest", depth: DEEP, count: FOREST.maxTrees })
const boostGrids = new Map<number, Float64Array>()
function boostGrid(k: number) {
  let g = boostGrids.get(k)
  if (!g) boostGrids.set(k, (g = shading({ model: "boost", depth: BOOST_DEPTH, count: k })))
  return g
}

/** The disc: its edge, an optional clip for what is drawn inside, the points. */
function DiscFrame({ d, o, id, children, points = 1, faded, pointR }: { d: Disc; o: number; id: string; children?: React.ReactNode; points?: number; faded?: (i: number) => number; pointR?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <defs>
        <clipPath id={id}>
          <circle cx={fx(d.cx)} cy={fx(d.cy)} r={fx(d.r)} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>{children}</g>
      <circle cx={fx(d.cx)} cy={fx(d.cy)} r={fx(d.r)} stroke="var(--border)" strokeWidth={0.2} />
      {points > 0.002 && PTS.map((p, i) => <Mark key={i} x={X(d, p.x1)} y={Y(d, p.x2)} k={p.y} r={pointR ?? Math.max(0.3, d.r * 0.028)} o={points * (faded ? faded(i) : 1)} />)}
    </g>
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
      <ChapterSix t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 一棵树：一串是非题 ──────────────────────────────────────────────────────
const TABLE = { x: 29, y: 16, colW: 16, rowH: 5 }
const tableColX = (j: number, x0: number) => x0 + j * TABLE.colW
const fv = (v: number) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2)

/** The table of chapter 1, its left edge at x0: x₁, x₂, 类别 and six real rows. */
function Table({ t, b, x0, o, lit }: { t: number; b: Beats; x0: number; o: number; lit: { row: number; col: number; label: number } }) {
  if (o <= 0.002) return null
  const rows = ROWS.length
  const top = TABLE.y
  const w = 3 * TABLE.colW
  const rowY = (i: number) => top + (i + 1) * TABLE.rowH
  // each of the six rows leaves the table as its point flies off
  const gone = (i: number) => enter(t, b.dot - 1.1 + i * 0.12, 0.3)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={fx(x0 - 2)} y={fx(top - 2.3)} width={fx(w)} height={fx(TABLE.rowH)} fill="var(--muted)" stroke="none" />
          {lit.row > 0.002 && <rect x={fx(x0 - 2)} y={fx(rowY(0) - 2.3)} width={fx(w)} height={fx(TABLE.rowH)} fill={FG} fillOpacity={0.08 * lit.row} stroke="none" />}
          {lit.col > 0.002 && <rect x={fx(x0 - 2)} y={fx(top - 2.3)} width={fx(TABLE.colW)} height={fx((rows + 2) * TABLE.rowH)} fill={FG} fillOpacity={0.08 * lit.col} stroke="none" />}
          {lit.label > 0.002 && (
            <rect x={fx(x0 - 2 + 2 * TABLE.colW)} y={fx(top - 2.3)} width={fx(TABLE.colW)} height={fx((rows + 2) * TABLE.rowH)} fill={C1} fillOpacity={0.12 * lit.label} stroke="none" />
          )}
          <path d={`M${fx(x0 - 2)} ${fx(top + 2.3)}H${fx(x0 - 2 + w)}`} stroke="var(--border)" strokeWidth={0.2} />
        </g>
      </Svg>
      {["x₁", "x₂", "类别"].map((h, j) => (
        <T key={h} x={tableColX(j, x0) + TABLE.colW / 2 - 2} y={top} size={3} weight={600} o={o} font={j < 2 ? "var" : "text"}>
          {h}
        </T>
      ))}
      {ROWS.map((p, i) => (
        <React.Fragment key={i}>
          <T x={tableColX(0, x0) + TABLE.colW / 2 - 2} y={rowY(i)} size={3} o={o * (1 - gone(i))} className="tabular">
            {fv(p.x1)}
          </T>
          <T x={tableColX(1, x0) + TABLE.colW / 2 - 2} y={rowY(i)} size={3} o={o * (1 - gone(i))} className="tabular">
            {fv(p.x2)}
          </T>
          <T x={tableColX(2, x0) + TABLE.colW / 2 - 2} y={rowY(i)} size={3} weight={600} color={CLASS_C[p.y]} o={o * (1 - gone(i))} className="tabular">
            {p.y}
          </T>
        </React.Fragment>
      ))}
      <T x={x0 - 2 + w / 2} y={rowY(rows)} size={2.6} color={MUTED} o={o} className="tabular">
        … 共 {PTS.length} 排
      </T>
    </>
  )
}

/** The tree drawn as a diagram, read to `depth`, inside the box (x, y, w, h). Root labelled with its question. */
function TreeDiagram({
  x,
  y,
  w,
  h,
  depth,
  o,
  labels = 1,
  levelNames = 0,
  grow = 1,
  path,
  pathO = 0,
  rootName = 0,
}: {
  x: number
  y: number
  w: number
  h: number
  depth: number
  o: number
  labels?: number
  levelNames?: number
  grow?: number
  /** a training point whose way from the root down to its leaf is drawn heavier */
  path?: { x1: number; x2: number }
  pathO?: number
  /** how strongly the root is named 树根 */
  rootName?: number
}) {
  if (o <= 0.002) return null
  // in-order positions of the nodes down to `depth`
  const nodes: { id: number; d: number; x: number; leaf: boolean; parent: number }[] = []
  let order = 0
  const walk = (id: number, d: number, parent: number): number => {
    const leaf = TREE.feature[id] < 0 || TREE.depth[id] >= depth
    if (leaf) {
      const nx = order++
      nodes.push({ id, d, x: nx, leaf, parent })
      return nx
    }
    const i = nodes.length
    nodes.push({ id, d, x: 0, leaf, parent })
    const a = walk(TREE.left[id], d + 1, id)
    const c = walk(TREE.right[id], d + 1, id)
    nodes[i].x = (a + c) / 2
    return nodes[i].x
  }
  walk(0, 0, -1)
  const leavesN = order
  const px = (v: number) => x + (leavesN > 1 ? (v / (leavesN - 1)) * w : w / 2)
  const py = (d: number) => y + (depth > 0 ? (d / depth) * h : 0)
  const at = new Map(nodes.map((n) => [n.id, n]))
  const onPath = new Set<number>()
  if (path) {
    let id = 0
    for (;;) {
      onPath.add(id)
      const nd = at.get(id)!
      if (nd.leaf) break
      id = (TREE.feature[id] === 0 ? path.x1 : path.x2) <= TREE.threshold[id] ? TREE.left[id] : TREE.right[id]
    }
  }
  return (
    <>
      <Svg>
        <g opacity={o}>
          {nodes.map((n) => {
            if (n.parent < 0) return null
            const p = at.get(n.parent)!
            const k = clamp01(grow * depth - (n.d - 1))
            if (k <= 0) return null
            return <path key={`e${n.id}`} d={`M${fx(px(p.x))} ${fx(py(p.d))}L${fx(lerp(px(p.x), px(n.x), k))} ${fx(lerp(py(p.d), py(n.d), k))}`} stroke={MUTED} strokeWidth={0.22} />
          })}
          {pathO > 0.002 &&
            nodes.map((n) => {
              if (n.parent < 0 || !onPath.has(n.id)) return null
              const p = at.get(n.parent)!
              return <path key={`p${n.id}`} d={`M${fx(px(p.x))} ${fx(py(p.d))}L${fx(px(n.x))} ${fx(py(n.d))}`} stroke={GINI_C} strokeWidth={0.7} opacity={pathO} />
            })}
          {nodes.map((n) => {
            const k = clamp01(grow * depth - (n.d - 1))
            if (k < 1 && n.d > 0) return null
            if (n.leaf)
              return (
                <rect
                  key={n.id}
                  x={fx(px(n.x) - 1.3)}
                  y={fx(py(n.d) - 1.3)}
                  width={2.6}
                  height={2.6}
                  rx={0.4}
                  style={{ fill: tint(TREE.value[n.id]) }}
                  stroke={TREE.value[n.id] >= 0.5 ? C1 : C0}
                  strokeWidth={0.25}
                />
              )
            return <circle key={n.id} cx={fx(px(n.x))} cy={fx(py(n.d))} r={0.9} fill="var(--background)" stroke={FG} strokeWidth={0.25} />
          })}
        </g>
      </Svg>
      {labels > 0.002 && (
        <T x={px(nodes[0].x)} y={py(0) - 3} size={2.6} font="var" o={o * labels} className="tabular">
          x₁ ≤ t ?
        </T>
      )}
      {rootName > 0.002 && (
        <T x={px(nodes[0].x) - 5.5} y={py(0)} size={2.4} color={GINI_C} weight={600} o={o * rootName}>
          树根
        </T>
      )}
      {levelNames > 0.002 &&
        Array.from({ length: depth + 1 }, (_, i) => (
          <T key={i} x={x + w + 4} y={py(i)} size={2.4} color={MUTED} o={o * levelNames} anchor="start" className="tabular">
            {i < depth ? `第 ${i + 1} 问` : "叶子"}
          </T>
        ))}
    </>
  )
}

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.grow + 0.6) return null
  // the table: centred, then moved right while its rows fly out, then gone
  const slide = move(t, b.two, 1.2, still)
  const x0 = lerp(TABLE.x, 52, slide)
  const tableO = during(t, 0.3, b.dot + 0.4, 0.6, 0.5)
  const lit = { row: during(t, b.row, b.col), col: during(t, b.col, b.plane), label: during(t, b.label, b.two) }
  const discO = enter(t, b.two, 0.6) * (1 - enter(t, b.grow + 0.2, 0.3))
  // six rows fly into the disc; the other points fade in after them
  const fly = (i: number) => move(t, b.dot - 1.1 + i * 0.12, 0.9, still)
  const restO = enter(t, b.dot - 0.1, 0.6)
  // the root cut, the halves, the leaves
  const cutP = move(t, b.one + 0.4, 1.0, still)
  const halfL = during(t, b.left, b.leaf)
  const halfR = during(t, b.right, b.leaf)
  const d2 = during(t, b.leaf, b.boxes)
  const d3 = enter(t, b.boxes + 0.2, 0.5)
  const leafUpto = Math.floor(clamp01((t - b.leafWord + 0.4) / 1.6) * 4.999)
  return (
    <>
      <Svg>
        <DiscFrame d={LEFT} o={discO} id="c1" points={restO} faded={(i) => (i < ROWS.length ? 0 : 1)}>
          {/* the root's two halves, then the depth-2 leaves, then depth 3 */}
          <LeafTints d={LEFT} tree={TREE} depth={1} o={Math.max(halfL, 0) * 0.9} upto={1} />
          <LeafTints d={LEFT} tree={TREE} depth={1} o={halfR * 0.9} upto={2} />
          <LeafTints d={LEFT} tree={TREE} depth={2} o={d2} upto={leafUpto} />
          <LeafTints d={LEFT} tree={TREE} depth={3} o={d3} />
          <CutLines d={LEFT} tree={TREE} depth={1} o={t < b.boxes + 0.2 ? enter(t, b.one + 0.4, 0.1) : 0} p={cutP} fresh={0} />
          <CutLines d={LEFT} tree={TREE} depth={2} o={t < b.boxes + 0.2 ? enter(t, b.leaf, 0.4) : 0} fresh={1} p={move(t, b.leaf, 0.9, still)} />
          <CutLines d={LEFT} tree={TREE} depth={3} o={enter(t, b.boxes + 0.2, 0.1)} fresh={2} p={move(t, b.cutLine, 1.0, still)} />
        </DiscFrame>
        {/* the six rows in flight */}
        {t > b.dot - 1.2 &&
          ROWS.map((p, i) => {
            const k = fly(i)
            const sx0 = tableColX(1, x0) - 2
            const sy0 = TABLE.y + (i + 1) * TABLE.rowH
            return <Mark key={i} x={lerp(sx0, X(LEFT, p.x1), k)} y={lerp(sy0, Y(LEFT, p.x2), k)} k={p.y} r={lerp(1, 0.55, k)} o={enter(t, b.dot - 1.1 + i * 0.12, 0.2) * discO} />
          })}
      </Svg>
      <Table t={t} b={b} x0={x0} o={tableO} lit={lit} />
      <Term x={50} y={8} word="表格数据" gloss="一排一条记录，一列一种信息" o={during(t, b.tableWord, b.plane + 0.4)} scale={pop(t, b.tableWord)} size={3.6} />
      <T x={50} y={11.5} size={2.6} color={MUTED} o={during(t, b.label, b.two)}>
        类别 0 画成圆点，类别 1 画成三角
      </T>
      <T x={LEFT.cx + LEFT.r - 1} y={LEFT.cy + LEFT.r + 2.6} size={2.4} font="var" color={MUTED} o={discO}>
        x₁ →
      </T>
      <T x={LEFT.cx - LEFT.r - 1} y={LEFT.cy - LEFT.r - 1} size={2.4} font="var" color={MUTED} o={discO}>
        ↑ x₂
      </T>
      {/* 决策树: a string of yes/no questions */}
      <Term x={76} y={22} word="决策树" gloss="一串是非题" o={during(t, b.treeWord, b.ask + 0.3)} scale={pop(t, b.treeWord)} />
      {/* the root question */}
      <T x={76} y={11} size={2.6} color={MUTED} o={during(t, b.one, b.leaf - 0.3, 0.45, 0.3)}>
        每问拿一个特征和一个数比
      </T>
      <T x={76} y={18} size={3.4} weight={600} font="var" o={during(t, b.lt, b.leaf - 0.3, 0.45, 0.3)} className="tabular" scale={pop(t, b.lt)}>
        x₁ ≤ t ?
      </T>
      <T x={76} y={22} size={2.4} color={MUTED} o={during(t, b.lt + 0.3, b.leaf - 0.3, 0.45, 0.3)} className="tabular">
        （t 是个数，这份数据里约 {fv(ROOT.threshold)}）
      </T>
      <T x={68} y={27.5} size={2.8} color={C1} weight={600} o={during(t, b.left, b.leaf - 0.3, 0.45, 0.3)}>
        是 → 左边
      </T>
      <T x={84} y={27.5} size={2.8} color={C0} weight={600} o={during(t, b.right, b.leaf - 0.3, 0.45, 0.3)}>
        否 → 右边
      </T>
      {/* the depth-2 diagram, its leaves */}
      <TreeDiagram x={62} y={16} w={28} h={14} depth={2} o={during(t, b.leaf + 0.1, b.boxes)} grow={move(t, b.leaf + 0.1, 0.9, still)} path={ROWS[0]} pathO={enter(t, b.rootWord - 0.2, 0.5)} rootName={enter(t, b.rootWord, 0.4)} />
      <Term x={76} y={38} word="叶子" gloss="多数训练点是哪类，就判哪类" o={during(t, b.leafWord, b.boxes)} size={3.6} scale={pop(t, b.leafWord)} />
      {/* depth 3: rectangles */}
      <T x={76} y={22} size={3.2} weight={600} o={during(t, b.cutLine, b.grow)}>
        每一刀：横着或竖着
      </T>
      <T x={76} y={30} size={3.2} weight={600} o={during(t, b.rects, b.grow)} scale={pop(t, b.rects)}>
        切出一块块矩形
      </T>
    </>
  )
}

// ── 2 挑最纯的一刀 ────────────────────────────────────────────────────────────
const GC = { x0: 58, x1: 94, y0: 41, y1: 18, lo: 0.38, hi: 0.52 }
const gcx = (v: number) => GC.x0 + ((v + 1) / 2) * (GC.x1 - GC.x0)
const gcy = (g: number) => GC.y0 - ((g - GC.lo) / (GC.hi - GC.lo)) * (GC.y0 - GC.y1)
const SWEEP_N = 150
const sweepT = (i: number) => -0.98 + (1.96 * i) / SWEEP_N
const GINI_X1 = Array.from({ length: SWEEP_N + 1 }, (_, i) => giniAfterCut(0, sweepT(i)))
const GINI_X2 = Array.from({ length: SWEEP_N + 1 }, (_, i) => giniAfterCut(1, sweepT(i)))
/** Where the x₁ curve is lowest: the sweep's sample nearest the root cut. */
const minI = GINI_X1.reduce((m, g, i) => (Number.isFinite(g) && (!Number.isFinite(GINI_X1[m]) || g < GINI_X1[m]) ? i : m), 0)
function sweepPath(vals: number[], p: number) {
  const n = Math.floor(p * SWEEP_N)
  let d = ""
  for (let i = 0; i <= n; i++) {
    const g = vals[i]
    if (!Number.isFinite(g)) continue
    d += `${d ? "L" : "M"}${fx(gcx(sweepT(i)))} ${fx(gcy(Math.min(GC.hi, g)))}`
  }
  return d
}

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.grow - 0.6 || t > b.deeper + 0.6) return null
  const discO = enter(t, b.grow - 0.2, 0.4) * (1 - enter(t, b.deeper + 0.2, 0.3))
  const s1 = move(t, b.tryAll, 2.0, still)
  const s2 = move(t, b.tryAll + 2.1, 1.6, still)
  const chartO = during(t, b.tryAll - 0.2, b.greedy)
  // the sweeping lines, then the line lands on the root cut
  const land = move(t, b.purest, 0.8, still)
  const v1 = lerp(lerp(-0.98, 0.98, s1), ROOT.threshold, land)
  const vO = during(t, b.tryAll, b.purest + 0.9)
  const hO = during(t, b.tryAll + 2.1, b.purest)
  const h2 = lerp(-0.98, 0.98, s2)
  const rootO = enter(t, b.purest + 0.6, 0.3)
  // after the root: depth 2, then depth 3
  const p2 = move(t, b.each, 1.0, still)
  const p3 = move(t, b.each + 1.6, 1.2, still)
  const depthShown = t < b.each ? 1 : t < b.each + 1.6 ? 2 : 3
  return (
    <>
      <Svg>
        <DiscFrame d={LEFT} o={discO} id="c2">
          <LeafTints d={LEFT} tree={TREE} depth={depthShown} o={enter(t, b.rootCut, 0.5) * 0.9} />
          <CutLines d={LEFT} tree={TREE} depth={1} o={rootO} />
          <CutLines d={LEFT} tree={TREE} depth={2} o={depthShown >= 2 ? 1 : 0} fresh={1} p={p2} />
          <CutLines d={LEFT} tree={TREE} depth={3} o={depthShown >= 3 ? 1 : 0} fresh={2} p={p3} />
          {/* the sweeping cut along x₁, and along x₂ */}
          <path d={`M${fx(X(LEFT, v1))} ${fx(LEFT.cy - LEFT.r)}V${fx(LEFT.cy + LEFT.r)}`} stroke={GINI_C} strokeWidth={0.4} opacity={vO} />
          <path d={`M${fx(LEFT.cx - LEFT.r)} ${fx(Y(LEFT, h2))}H${fx(LEFT.cx + LEFT.r)}`} stroke={GINI2_C} strokeWidth={0.4} opacity={hO} />
        </DiscFrame>
        {/* the chart: weighted Gini after each cut */}
        <g opacity={chartO}>
          <path d={`M${GC.x0} ${GC.y1 - 1}V${GC.y0}H${GC.x1}`} stroke="var(--border)" strokeWidth={0.2} />
          {[0.4, 0.5].map((v) => (
            <path key={v} d={`M${GC.x0 - 0.8} ${fx(gcy(v))}H${GC.x0}`} stroke="var(--border)" strokeWidth={0.2} />
          ))}
          <path d={sweepPath(GINI_X1, s1)} stroke={GINI_C} strokeWidth={0.4} />
          <path d={sweepPath(GINI_X2, s2)} stroke={GINI2_C} strokeWidth={0.4} />
          <circle
            cx={fx(gcx(sweepT(minI)))}
            cy={fx(gcy(GINI_X1[minI]))}
            r={0.9 + 0.5 * pulse(t, b.purest, 1.2)}
            fill={GINI_C}
            stroke="var(--background)"
            strokeWidth={0.2}
            opacity={enter(t, b.purest, 0.3)}
          />
        </g>
      </Svg>
      <T x={GC.x0} y={GC.y1 - 3.4} size={2.4} anchor="start" color={MUTED} o={chartO * (1 - enter(t, b.giniWord, 0.3))}>
        切完两边还有多杂
      </T>
      <T x={GC.x0} y={GC.y1 - 3.4} size={2.4} anchor="start" color={MUTED} o={chartO * enter(t, b.giniWord, 0.3)}>
        切完两边的加权基尼不纯度
      </T>
      {[0.4, 0.5].map((v) => (
        <T key={v} x={GC.x0 - 1.4} y={gcy(v)} size={2.4} anchor="end" color={MUTED} o={chartO} className="tabular">
          {v.toFixed(2)}
        </T>
      ))}
      <T x={GC.x1} y={GC.y0 + 2.6} size={2.4} anchor="end" color={MUTED} o={chartO}>
        切点 →
      </T>
      <T x={GC.x0} y={GC.y0 + 2.6} size={2.4} anchor="start" color={GINI_C} weight={600} o={chartO * during(t, b.tryAll + 0.3, b.zero - 0.3)}>
        — 竖着切（看 x₁）
      </T>
      <T x={GC.x0} y={GC.y0 + 6} size={2.4} anchor="start" color={GINI2_C} weight={600} o={chartO * during(t, b.tryAll + 2.2, b.zero - 0.3)}>
        — 横着切（看 x₂）
      </T>
      <T x={gcx(sweepT(minI)) + 2} y={gcy(GINI_X1[minI]) + 3} size={2.8} weight={600} color={GINI_C} anchor="start" o={chartO * enter(t, b.purest, 0.3)}>
        最不杂
      </T>
      <Term x={75} y={8.5} word="基尼不纯度" o={during(t, b.giniWord, b.greedy)} scale={pop(t, b.giniWord)} size={3.4} />
      {/* the two ends of the Gini scale */}
      <T x={66} y={49} size={2.8} o={during(t, b.zero, b.root)}>
        全是一类：<span className="tabular">0</span>
      </T>
      <T x={86} y={49} size={2.8} o={during(t, b.half, b.root)}>
        各占一半：<span className="tabular">0.5</span>
      </T>
      <T x={75} y={53.5} size={2.6} color={MUTED} o={during(t, b.weighted, b.root)}>
        两边合算：点多的一边更重
      </T>
      {/* the root cut's numbers */}
      <T x={75} y={47.5} size={3.6} weight={600} o={during(t, b.from, b.greedy)} className="tabular">
        <span style={{ color: MUTED }}>{ROOT.before.toFixed(2)}</span>
        <span style={{ opacity: enter(t, b.to, 0.3) }}>
          <span style={{ margin: "0 0.5em" }}>→</span>
          <span style={{ color: GINI_C }}>{ROOT.after.toFixed(2)}</span>
        </span>
      </T>
      <T x={75} y={52.5} size={2.4} color={MUTED} o={during(t, b.rootCut, b.greedy)} className="tabular">
        第一刀：x₁ ≤ t，t ≈ {fv(ROOT.threshold)}
      </T>
      <T x={76} y={16} size={3} weight={600} o={during(t, b.each, b.greedyWord - 0.2)}>
        两边各自再挑一刀
      </T>
      <T x={76} y={23} size={2.6} color={MUTED} o={during(t, b.each + 0.8, b.greedyWord - 0.2)}>
        第 2 层，再第 3 层……
      </T>
      {/* greedy, depth */}
      <Term x={76} y={16} word="贪心" gloss="每步只挑眼前最好的一刀" o={during(t, b.greedyWord, b.depth)} scale={pop(t, b.greedyWord)} size={3.6} />
      <T x={76} y={30} size={2.8} weight={600} color={MUTED} o={during(t, b.noGuarantee, b.depth)}>
        不保证整棵树最好
      </T>
      <TreeDiagram x={60} y={20} w={26} h={22} depth={3} o={during(t, b.depth, b.deeper + 0.2)} labels={0} levelNames={enter(t, b.depthWord - 0.3, 0.5)} />
      <Term x={74} y={10} word="深度" gloss="从树根往下最多问几次" o={during(t, b.depthWord, b.deeper + 0.2)} scale={pop(t, b.depthWord)} size={3.6} />
    </>
  )
}

// ── 3 太深就背下来 ────────────────────────────────────────────────────────────
const AC = { x0: 57, x1: 94, y0: 42, y1: 12, lo: 0.6, hi: 1 }
const acx = (d: number) => AC.x0 + ((d - 1) / (MAX_DEPTH - 1)) * (AC.x1 - AC.x0)
const acy = (a: number) => AC.y0 - ((a - AC.lo) / (AC.hi - AC.lo)) * (AC.y0 - AC.y1)
function curvePath(c: number[], upto: number) {
  let d = ""
  for (let i = 0; i < c.length; i++) {
    const depth = i + 1
    if (depth > upto + 1e-9) {
      const prev = c[i - 1]
      const f = upto - (depth - 1)
      if (f > 0) d += `L${fx(acx(depth - 1 + f))} ${fx(acy(lerp(prev, c[i], f)))}`
      break
    }
    d += `${d ? "L" : "M"}${fx(acx(depth))} ${fx(acy(c[i]))}`
  }
  return d
}
const MINI = [14, 38, 62, 86]

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.deeper - 0.6 || t > b.forestWord + 0.6) return null
  // depth: 3 → 10 while 越碎; back to 4; then 10
  const grow = move(t, b.deeper + 0.2, Math.max(0.6, b.finer - b.deeper - 0.2), still)
  let depth = lerp(3, PURE, grow)
  if (t >= b.four - 0.9) depth = lerp(PURE, D4, move(t, b.four - 0.9, 0.6, still))
  if (t >= b.d10 - 0.9) depth = lerp(D4, PURE, move(t, b.d10 - 0.9, 0.6, still))
  const di = Math.max(1, Math.round(depth))
  const shown = Math.max(1, Math.min(MAX_DEPTH, depth))
  const split = move(t, b.unstable + 0.2, 1.0, still)
  const discO = enter(t, b.deeper - 0.3, 0.3) * (1 - split)
  // the camera pushes in on one flipped point in its own sliver (inside the left half only), the chart steps back
  const f = PTS[FOCUS]
  const push = move(t, b.stuck - 0.4, 1.0, still) - move(t, b.unstable - 0.2, 0.8, still)
  const zoom = still ? 1 : 1 + 2.2 * push
  const chartO = during(t, b.deeper, b.unstable + 0.3) * (1 - 0.8 * push)
  const zx = X(LEFT, f.x1)
  const zy = Y(LEFT, f.x2)
  // the point is brought to the middle of the left half as the camera pushes in
  const cx = lerp(zx, LEFT.cx, push)
  const cy = lerp(zy, LEFT.cy - 2, push)
  const ringsO = during(t, b.noise, b.unstable + 0.3)
  const curveUpto = t < b.four - 0.9 ? shown : MAX_DEPTH
  const tr = TRAIN_CURVE
  const te = TEST_CURVE
  return (
    <>
      <Svg>
        <defs>
          <clipPath id="c3zoom">
            <rect x={1} y={6} width={50} height={44} />
          </clipPath>
        </defs>
        <g clipPath={zoom > 1.0001 ? "url(#c3zoom)" : undefined}>
          <g transform={zoom > 1.0001 ? `translate(${fx(cx)} ${fx(cy)}) scale(${zoom.toFixed(3)}) translate(${fx(-zx)} ${fx(-zy)})` : undefined}>
            <DiscFrame d={LEFT} o={discO} id="c3" pointR={0.55 / Math.sqrt(zoom)}>
              <LeafTints d={LEFT} tree={TREE} depth={di} o={0.95} />
              <CutLines d={LEFT} tree={TREE} depth={di} o={1} width={0.16 / Math.sqrt(zoom)} />
            </DiscFrame>
            {FLIPPED.map((i) => (
              <circle key={i} cx={fx(X(LEFT, PTS[i].x1))} cy={fx(Y(LEFT, PTS[i].x2))} r={1.1 / Math.sqrt(zoom)} stroke={FLIP_C} strokeWidth={0.3 / Math.sqrt(zoom)} opacity={ringsO * discO} />
            ))}
            <circle cx={fx(zx)} cy={fx(zy)} r={(1.1 + 0.9 * pulse(t, b.stuck + 0.4, 1.4)) / Math.sqrt(zoom)} stroke={FLIP_C} strokeWidth={0.5 / Math.sqrt(zoom)} opacity={push * discO} />
          <rect
            x={fx(X(LEFT, FOCUS_LEAF.x1[0]))}
            y={fx(Y(LEFT, FOCUS_LEAF.x2[1]))}
            width={fx((FOCUS_LEAF.x1[1] - FOCUS_LEAF.x1[0]) * LEFT.r)}
            height={fx((FOCUS_LEAF.x2[1] - FOCUS_LEAF.x2[0]) * LEFT.r)}
            stroke={FLIP_C}
            strokeWidth={0.35 / zoom}
            strokeDasharray={`${(0.6 / zoom).toFixed(3)} ${(0.4 / zoom).toFixed(3)}`}
            opacity={push * discO}
          />
          </g>
        </g>
        {/* the accuracy chart */}
        <g opacity={chartO}>
          <path d={`M${AC.x0} ${AC.y1}V${AC.y0}H${AC.x1}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={curvePath(tr, curveUpto)} stroke={TRAIN_C} strokeWidth={0.45} />
          <path d={curvePath(te, curveUpto)} stroke={TEST_C} strokeWidth={0.45} />
          <path d={`M${fx(acx(shown))} ${AC.y1}V${AC.y0}`} stroke={MUTED} strokeWidth={0.15} strokeDasharray="0.6 0.6" opacity={t > b.d4 - 0.3 ? 1 : 0} />
          <circle cx={fx(acx(D4))} cy={fx(acy(te[D4 - 1]))} r={0.9 + 0.4 * pulse(t, b.p85, 1.2)} fill={TEST_C} stroke="var(--background)" strokeWidth={0.2} opacity={enter(t, b.d4, 0.3)} />
          <circle cx={fx(acx(PURE))} cy={fx(acy(tr[PURE - 1]))} r={0.9} fill={TRAIN_C} stroke="var(--background)" strokeWidth={0.2} opacity={enter(t, b.allRight, 0.3)} />
          <circle cx={fx(acx(PURE))} cy={fx(acy(te[PURE - 1]))} r={0.9 + 0.4 * pulse(t, b.p82, 1.2)} fill={TEST_C} stroke="var(--background)" strokeWidth={0.2} opacity={enter(t, b.p82, 0.3)} />
        </g>
        {/* four redrawn trees */}
        {MINI.map((cx, j) => {
          const d: Disc = lerpDisc(LEFT, { cx, cy: 27, r: 10 }, split)
          const o = enter(t, b.unstable + 0.2 + j * 0.15, 0.4) * (1 - enter(t, b.forestWord - 0.2, 0.4))
          const tree = bootTree(BOOT_SHOWN[j])
          const times = bootstrapTimesOf(BOOT_SHOWN[j])
          const fade = enter(t, b.redraw, 0.5)
          return (
            <DiscFrame key={j} d={d} o={o} id={`c3m${j}`} pointR={0.28} faded={(i) => (times[i] === 0 ? 1 - 0.85 * fade : 1)}>
              <LeafTints d={d} tree={tree} depth={MAX_DEPTH} o={enter(t, b.changed - 0.4 + j * 0.2, 0.5)} />
              <CutLines d={d} tree={tree} depth={MAX_DEPTH} o={enter(t, b.changed - 0.4 + j * 0.2, 0.5)} width={0.1} />
            </DiscFrame>
          )
        })}
      </Svg>
      <T x={AC.x0} y={AC.y1 - 2.6} size={2.4} anchor="start" color={MUTED} o={chartO}>
        准确率
      </T>
      <T x={AC.x1} y={AC.y0 + 2.6} size={2.4} anchor="end" color={MUTED} o={chartO}>
        深度 →
      </T>
      <T x={AC.x0 + 1} y={48} size={2.6} anchor="start" color={TRAIN_C} weight={600} o={chartO}>
        — 训练点
      </T>
      <T x={AC.x0 + 16} y={48} size={2.6} anchor="start" color={TEST_C} weight={600} o={chartO}>
        — 没见过的测试点
      </T>
      <T x={acx(D4)} y={acy(te[D4 - 1]) + 4} size={3.2} weight={600} color={TEST_C} o={chartO * enter(t, b.p85, 0.3)} className="tabular film-halo" scale={pop(t, b.p85)}>
        {fAccWhole(te[D4 - 1])}
      </T>
      <T x={acx(D4)} y={AC.y0 + 2.6} size={2.4} color={MUTED} o={chartO * enter(t, b.d4, 0.3)} className="tabular">
        {D4}
      </T>
      <T x={acx(PURE)} y={acy(tr[PURE - 1]) - 3} size={3} weight={600} color={TRAIN_C} o={chartO * enter(t, b.allRight, 0.3)} className="tabular">
        {fAccWhole(tr[PURE - 1])}
      </T>
      <T x={acx(PURE)} y={acy(te[PURE - 1]) + 4} size={3.2} weight={600} color={TEST_C} o={chartO * enter(t, b.p82, 0.3)} className="tabular film-halo" scale={pop(t, b.p82)}>
        {fAccWhole(te[PURE - 1])}
      </T>
      <T x={acx(PURE)} y={AC.y0 + 2.6} size={2.4} color={MUTED} o={chartO * enter(t, b.d10, 0.3)} className="tabular">
        {PURE}
      </T>
      <T x={LEFT.cx} y={53} size={2.6} color={MUTED} o={discO * enter(t, b.deeper, 0.4) * (1 - enter(t, b.noise - 0.3, 0.3))} className="tabular">
        深度 {di}
      </T>
      <T x={LEFT.cx} y={53} size={2.6} color={FLIP_C} weight={600} o={discO * during(t, b.noise, b.unstable)} className="tabular">
        圈出来的 {FLIPPED.length} 个点：类别是随机翻过的
      </T>
      <T x={76} y={52.5} size={2.8} weight={600} o={chartO * during(t, b.overfit, b.unstable - 0.3)} scale={pop(t, b.overfit)}>
        过拟合：更贴训练点，新点反而更差
      </T>
      {/* the redrawn trees' test accuracy */}
      <Term x={50} y={9} word="不稳" gloss="训练集重抽一份，切出的树就可能变" o={during(t, b.unstableWord, b.ensemble + 0.2)} size={3.4} />
      {MINI.map((cx, j) => (
        <T key={j} x={cx} y={41} size={3} weight={600} color={TEST_C} o={during(t, b.jump - 0.3 + j * 0.25, b.ensemble + 0.6)} className="tabular">
          {fAccWhole(BOOT_ACC[BOOT_SHOWN[j]])}
        </T>
      ))}
      <T x={50} y={48} size={2.8} o={during(t, b.jump + 0.8, b.ensemble + 0.6)} className="tabular">
        重抽 {BOOT_TRIES} 次，各切一棵到底的树，测试准确率：{fAccWhole(FILM_NUMBERS.bootLow)} 到 {fAccWhole(FILM_NUMBERS.bootHigh)}
      </T>
    </>
  )
}

// ── 4 集成：森林和提升 ────────────────────────────────────────────────────────
const FOREST_MINI = FOREST_SHOWN.map((_, j) => ({ cx: 13 + (j % 4) * 24.7, cy: j < 4 ? 21 : 39, r: 7.2 }))

function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.ensemble - 0.6 || t > b.study + 0.4) return null
  const miniIn = enter(t, b.forestWord, 0.5)
  const fly = move(t, b.voteWord - 0.3, 1.1, still)
  const miniO = miniIn * (1 - enter(t, b.voteWord + 0.5, 0.4))
  const bigO = enter(t, b.voteWord + 0.3, 0.5) * (1 - enter(t, b.study - 0.2, 0.3))
  const boostOn = enter(t, b.boostWord, 0.5)
  // the boosting: no tree yet (the mean) until 还差多少, then 1 … BOOST_FEW trees
  const kf = clamp01((t - b.oneByOne - 0.6) / (b.against - b.oneByOne - 0.6))
  const k = t < b.oneByOne + 0.6 ? 0 : Math.max(1, Math.min(BOOST_FEW, Math.round(kf * BOOST_FEW)))
  const barsO = during(t, b.oneByOne - 0.2, b.study - 0.3)
  return (
    <>
      <Svg>
        {/* eight trees of the forest, each with what its draw left out faded */}
        {FOREST_MINI.map((m, j) => {
          const d = lerpDisc(m, LEFT, fly)
          const tree = FOREST_TREES[FOREST_SHOWN[j]]
          const times = bootstrapTimesOf(FOREST_SHOWN[j])
          const fade = enter(t, b.ownData, 0.5)
          return (
            <DiscFrame key={j} d={d} o={miniO * enter(t, b.forestWord + j * 0.1, 0.4)} id={`c4m${j}`} pointR={0.22} faded={(i) => (times[i] === 0 ? 1 - 0.85 * fade : 1)}>
              <LeafTints d={d} tree={tree} depth={MAX_DEPTH} o={0.9} />
            </DiscFrame>
          )
        })}
        <DiscFrame d={LEFT} o={bigO} id="c4big">
          <GridTints d={LEFT} grid={FOREST_GRID} o={1 - boostOn} />
          <GridTints d={LEFT} grid={boostGrid(k)} o={boostOn} />
        </DiscFrame>
        {/* 还差多少: twelve training points, class minus the boosted sum so far */}
        <g opacity={barsO}>
          <path d="M59 30.5H93" stroke={MUTED} strokeWidth={0.2} />
          {BAR_PTS.map((i, j) => {
            const off = PTS[i].y - boostedAt(i, k)
            const x = 61 + j * 2.8
            return <path key={j} d={`M${fx(x)} 30.5V${fx(30.5 - off * 12)}`} stroke={off >= 0 ? C1 : C0} strokeWidth={1.5} strokeLinecap="butt" />
          })}
          {/* one bar tied to its point, so the reader can pair the other eleven by order */}
          <path d={`M${fx(61)} ${fx(31.4)}L${fx(X(LEFT, PTS[BAR_PTS[0]].x1) + 1.2)} ${fx(Y(LEFT, PTS[BAR_PTS[0]].x2))}`} stroke={FG} strokeWidth={0.2} strokeDasharray="0.8 0.6" opacity={bigO} />
        </g>
        {/* the twelve points the bars belong to: ringed on the disc */}
        <g opacity={barsO * bigO}>
          {BAR_PTS.map((i, j) => (
            <circle key={j} cx={fx(X(LEFT, PTS[i].x1))} cy={fx(Y(LEFT, PTS[i].x2))} r={1.2} stroke={FG} strokeWidth={0.25} />
          ))}
        </g>
      </Svg>
      <Term x={50} y={8.5} word="集成" gloss="把很多棵树合起来用" o={during(t, b.ensWord, b.forestWord - 0.2)} scale={pop(t, b.ensWord)} size={3.6} />
      <T x={50} y={52} size={2.8} color={MUTED} o={during(t, b.twoKinds, b.forestWord - 0.2)}>
        随机森林 · 梯度提升
      </T>
      <Term x={50} y={8.5} word="随机森林" gloss="很多棵树投票" o={during(t, b.forestWord, b.voteWord)} scale={pop(t, b.forestWord)} size={3.4} />
      <T x={50} y={50} size={2.6} o={during(t, b.ownData, b.voteWord)}>
        每棵：一份重抽的数据（淡掉的点这一份没抽到）
      </T>
      <T x={50} y={54} size={2.6} o={during(t, b.randomFeat, b.voteWord)}>
        本课每一刀：只从随机挑的 {FOREST.mtry} 个特征里选
      </T>
      {/* the vote */}
      <T x={75} y={13} size={3.4} weight={600} o={during(t, b.voteWord + 0.4, b.boost - 0.1, 0.45, 0.3)}>
        {FOREST.maxTrees} 棵树投票
      </T>
      <T x={75} y={19} size={2.6} color={MUTED} o={during(t, b.cancel, b.boost - 0.1, 0.45, 0.3)}>
        各棵错的地方不太一样，可能抵掉一部分
      </T>
      <T x={75} y={30} size={2.6} color={MUTED} o={during(t, b.n200, b.boost - 0.1, 0.45, 0.3)}>
        没见过的测试点上
      </T>
      <T x={75} y={36} size={3.6} weight={600} color={GOOD_C} o={during(t, b.p87, b.boost - 0.1, 0.45, 0.3)} className="tabular" scale={pop(t, b.p87)}>
        {FOREST.maxTrees} 棵投票：{fAccWhole(FILM_NUMBERS.forestTest)}
      </T>
      <T x={75} y={42.5} size={3} weight={600} color={MUTED} o={during(t, b.single, b.boost - 0.1, 0.45, 0.3)} className="tabular">
        单独一棵：{fAccWhole(FILM_NUMBERS.deepTreeTest)}
      </T>
      <T x={75} y={48} size={2.4} color={MUTED} o={during(t, b.n200, b.boost - 0.1, 0.45, 0.3)}>
        深度上限 {MAX_DEPTH}，单独一棵用「一棵树」模式
      </T>
      {/* boosting */}
      <Term x={76} y={8.5} word="梯度提升" gloss="本课一棵接一棵修正分数" o={during(t, b.boostWord, b.study - 0.2)} scale={pop(t, b.boostWord)} size={3.4} />
      <T x={LEFT.cx} y={53} size={2.6} color={MUTED} o={bigO * enter(t, b.boostWord, 0.3)} className="tabular">
        {k === 0 ? "还没有树：每处的分数先取类别的平均" : `深度 ${BOOST_DEPTH} 的树，加到第 ${k} 棵后的分数`}
      </T>
      <T x={76} y={17} size={2.8} weight={600} o={barsO * enter(t, b.stillOff - 0.2, 0.4)}>
        还差多少 = 类别 − 分数
      </T>
      <T x={76} y={21} size={2.4} color={MUTED} o={barsO * enter(t, b.stillOff + 0.3, 0.4)} className="tabular">
        例：类别 1，分数 0.8，还差 0.2
      </T>
      <T x={76} y={39.5} size={2.2} color={MUTED} o={barsO * enter(t, b.stillOff + 0.5, 0.4)}>
        柱向上：分数还偏低；向下：偏高
      </T>
      <T x={76} y={42.5} size={2.4} color={MUTED} o={barsO}>
        示例：12 个未翻标签的训练点
      </T>
      <T x={76} y={45.5} size={2.4} color={MUTED} o={barsO} className="tabular">
        （左图圈出），加了 {k} 棵树以后
      </T>
      <T x={76} y={52} size={2.4} color={MUTED} o={barsO * (1 - enter(t, Math.min(b.shrink, b.mse) - 0.2, 0.3))}>
        虚线：第一根柱对应的点
      </T>
      <T x={76} y={49} size={2.4} weight={600} o={during(t, b.shrink, b.study - 0.2)} className="tabular">
        新分数 = 旧分数 + {BOOST.learningRate} × 新树的修正值
      </T>
      <T x={76} y={52.5} size={2.4} color={MUTED} o={during(t, b.mse, b.against, 0.45, 0.3)}>
        均方误差：还差多少的平方，取平均
      </T>
      <T x={76} y={52.5} size={2.4} color={MUTED} o={during(t, b.against, b.gdStep - 0.1, 0.45, 0.3)}>
        还差多少：均方误差下降最快的方向
      </T>
      <T x={76} y={52.5} size={2.8} weight={600} color={GINI_C} o={during(t, b.gdStep, b.study - 0.2)} scale={pop(t, b.gdStep)}>
        每加一棵 ≈ 梯度下降走一小步
      </T>
    </>
  )
}
const bootCache = new Map<number, Int32Array>()
function bootstrapTimesOf(k: number) {
  let v = bootCache.get(k)
  if (!v) {
    const r = rng(FOREST.seed * 1000 + k)
    v = new Int32Array(PTS.length)
    for (let i = 0; i < PTS.length; i++) v[r.int(PTS.length)]++
    bootCache.set(k, v)
  }
  return v
}

// ── 5 表格上为什么常常是树赢 ──────────────────────────────────────────────────
const SL = { x0: 40, x1: 94, y0: 43, y1: 19 }
const slx = (x1: number) => SL.x0 + ((x1 + 1) / 2) * (SL.x1 - SL.x0)
const sly = (v: number) => SL.y0 - v * (SL.y0 - SL.y1)
/** The slice as a path; `steps` draws it as held values (a staircase) instead of joining the sampled points. */
function slicePath(vals: number[], p: number, steps = false) {
  const n = Math.floor(clamp01(p) * SLICE_N)
  let d = ""
  for (let i = 0; i <= n; i++) {
    if (steps && i > 0) d += `L${fx(slx(sliceX(i)))} ${fx(sly(vals[i - 1]))}`
    d += `${d ? "L" : "M"}${fx(slx(sliceX(i)))} ${fx(sly(vals[i]))}`
  }
  return d
}
const SMALL: Disc = { cx: 18, cy: 33, r: 13 }
const COLS5 = ["x₁", "x₂", "x₃", "x₄", "类别"]

function ChapterFive({ t, b, still }: StageProps) {
  if (t < b.study - 0.3 || t > b.todo1 + 0.4) return null
  const cardO = during(t, b.study, b.three - 0.3, 0.5, 0.4)
  const listO = during(t, b.three - 0.2, b.smoothWord - 0.4)
  const sliceO = during(t, b.smoothWord - 0.5, b.useless)
  const tableO = during(t, b.useless, b.caveat)
  const caveatO = during(t, b.caveat, b.todo1)
  const tw = 10
  const tx = (j: number) => 7 + j * tw
  const ty = (i: number) => 17 + i * 4.6
  const useO = tableO * (1 - enter(t, b.columns, 0.3))
  const colO = tableO * enter(t, b.columns, 0.4)
  return (
    <>
      {/* the study */}
      <T x={50} y={12} size={2.6} color={MUTED} o={cardO}>
        Grinsztajn 等 · NeurIPS 2022
      </T>
      <T x={50} y={19} size={3.6} weight={600} o={cardO * enter(t, b.year, 0.4)}>
        2022 年的一项研究
      </T>
      <T x={50} y={26} size={3} o={cardO * enter(t, b.datasets, 0.4)} className="tabular">
        45 份中等大小的表格数据（训练集最多 1 万条）
      </T>
      <T x={50} y={35} size={3.4} weight={600} color={GOOD_C} o={cardO * enter(t, b.ahead, 0.4)} scale={pop(t, b.ahead)}>
        树的集成
      </T>
      <T x={50} y={40} size={2.6} color={MUTED} o={cardO * enter(t, b.ahead + 0.3, 0.4)}>
        平均排在前面
      </T>
      <T x={50} y={45} size={3.4} weight={600} color={MUTED} o={cardO * enter(t, b.ahead + 0.5, 0.4)}>
        神经网络
      </T>
      <T x={50} y={52} size={2.6} o={cardO * enter(t, b.tuned, 0.4)}>
        各模型按验证集挑好设置，差距还在
      </T>
      {/* the three explanations, named once, then one by one */}
      <T x={50} y={13} size={3.2} weight={600} o={listO}>
        论文从实验给的三条解释
      </T>
      {["一　作者推测有些规律会突然跳变", "二　表格里常有没用的列", "三　各列各有含义"].map((line, i) => (
        <T key={i} x={34} y={24 + i * 7} size={3} anchor="start" o={listO * enter(t, b.three + 0.3 + i * 0.35, 0.4)}>
          {line}
        </T>
      ))}
      {/* 1: smooth vs not */}
      <T x={50} y={9} size={3} weight={600} o={sliceO}>
        一、作者推测有些规律会突然跳变
      </T>
      <Svg>
        <DiscFrame d={SMALL} o={sliceO} id="c5" pointR={0.3}>
          <GridTints d={SMALL} grid={FOREST_GRID} o={0.8} />
        </DiscFrame>
        <path d={`M${fx(SMALL.cx - SMALL.r * SLICE_X)} ${fx(Y(SMALL, SLICE_Y))}H${fx(SMALL.cx + SMALL.r * SLICE_X)}`} stroke={FG} strokeWidth={0.35} strokeDasharray="0.8 0.6" opacity={sliceO} />
        <g opacity={sliceO}>
          <path d={`M${SL.x0} ${SL.y1 - 1}V${SL.y0}H${SL.x1}`} stroke="var(--border)" strokeWidth={0.2} />
          <path d={slicePath(SLICE_SMOOTH, move(t, b.smoothWord - 0.3, 1.4, still))} stroke={MUTED} strokeWidth={0.4} strokeDasharray="1 0.7" />
          <path d={slicePath(SLICE_RULE, move(t, b.notSmooth - 0.2, 1.2, still), true)} stroke={FAINT} strokeWidth={0.9} />
          <path d={slicePath(SLICE_FOREST, move(t, b.stairs - 0.3, 1.2, still), true)} stroke={C1} strokeWidth={0.45} />
        </g>
      </Svg>
      <T x={SL.x0} y={SL.y1 - 4} size={2.4} anchor="start" color={MUTED} o={sliceO} className="tabular">
        沿 x₂ = {SLICE_Y} 的虚线取样（纵轴 0 到 1）
      </T>
      <T x={SL.x1} y={SL.y0 + 2.6} size={2.4} anchor="end" color={MUTED} font="var" o={sliceO}>
        x₁ →
      </T>
      <T x={SL.x0} y={49.5} size={2.3} anchor="start" color={MUTED} weight={600} o={sliceO * enter(t, b.smoothWord, 0.4)}>
        - - 平滑形状（示意）
      </T>
      <T x={SL.x0 + 27} y={49.5} size={2.3} anchor="start" color={FAINT} weight={600} o={sliceO * enter(t, b.notSmooth, 0.4)}>
        ━ 原规则的类别（0 或 1）
      </T>
      <T x={SL.x0} y={53.5} size={2.3} anchor="start" color={C1} weight={600} o={sliceO * enter(t, b.stairs, 0.4)}>
        ━ 森林投类别 1 的票份额
      </T>
      {/* 2: useless columns; 3: along the columns */}
      <T x={50} y={9} size={3} weight={600} o={useO}>
        二：表格里常有没用的列
      </T>
      <T x={50} y={9} size={3} weight={600} o={colO}>
        三：各列各有含义
      </T>
      <Svg>
        <g opacity={tableO}>
          <rect x={tx(0) - 2} y={ty(0) - 2.4} width={tw * 5} height={4.6} fill="var(--muted)" stroke="none" />
          <rect x={tx(2) - 2} y={ty(0) - 2.4} width={tw * 2} height={4.6 * 7} fill={FG} fillOpacity={0.05 * enter(t, b.uselessWord, 0.4)} stroke="none" />
          <rect
            x={tx(0) - 2}
            y={ty(0) - 2.4}
            width={tw}
            height={4.6 * 7}
            stroke={GINI_C}
            strokeWidth={0.35}
            opacity={enter(t, b.picks, 0.4) * (1 - enter(t, b.columns, 0.3)) + enter(t, b.along, 0.4)}
          />
        </g>
      </Svg>
      {COLS5.map((c, j) => (
        <T key={c} x={tx(j) + tw / 2 - 2} y={ty(0)} size={2.6} weight={600} font={j < 4 ? "var" : "text"} color={j === 2 || j === 3 ? MUTED : FG} o={tableO}>
          {c}
        </T>
      ))}
      {ROWS.map((p, i) => {
        const vals = [p.x1, p.x2, NOISE_COLS[i][0], NOISE_COLS[i][1]]
        return (
          <React.Fragment key={i}>
            {vals.map((v, j) => (
              <T key={j} x={tx(j) + tw / 2 - 2} y={ty(i + 1)} size={2.6} color={j >= 2 ? MUTED : FG} o={tableO * (j >= 2 ? enter(t, b.uselessWord - 0.3, 0.4) : 1)} className="tabular">
                {fv(v)}
              </T>
            ))}
            <T x={tx(4) + tw / 2 - 2} y={ty(i + 1)} size={2.6} weight={600} color={CLASS_C[p.y]} o={tableO} className="tabular">
              {p.y}
            </T>
          </React.Fragment>
        )
      })}
      <T x={tx(2) + tw - 2} y={ty(7) + 0.6} size={2.4} color={MUTED} o={useO * enter(t, b.uselessWord, 0.4)}>
        示意：x₃、x₄ 是随机数，和类别无关
      </T>
      {/* the right column: what the tree does, what the paper saw */}
      <T x={79} y={20} size={2.8} weight={600} color={GINI_C} o={useO * enter(t, b.picks, 0.4)}>
        树：这一刀只用 x₁
      </T>
      <T x={79} y={24.5} size={2.4} color={MUTED} o={useO * enter(t, b.picks + 0.4, 0.4)}>
        每刀只用一个特征，
      </T>
      <T x={79} y={28.5} size={2.4} color={MUTED} o={useO * enter(t, b.picks + 0.6, 0.4)}>
        挑训练点上得分好的
      </T>
      <T x={79} y={35} size={2.6} o={useO * enter(t, b.basic - 0.4, 0.4)}>
        论文的实验：加进没用的列，
      </T>
      <T x={79} y={40} size={2.8} weight={600} o={useO * enter(t, b.basic, 0.4)}>
        全连接网络
      </T>
      <T x={79} y={45} size={2.8} weight={600} o={useO * enter(t, b.hurts, 0.4)}>
        掉得更多
      </T>
      <T x={79} y={20} size={2.8} weight={600} color={GINI_C} o={colO * enter(t, b.along, 0.4)}>
        树：每问只看一列
      </T>
      <T x={78} y={33.5} size={2.6} o={colO * enter(t, b.mix - 0.4, 0.4)}>
        全连接网络的第一步：
      </T>
      <T x={78} y={39} size={2.8} weight={600} font="var" o={colO * enter(t, b.mix, 0.4)}>
        w₁x₁ + w₂x₂
      </T>
      <T x={78} y={43.5} size={2.8} weight={600} font="var" o={colO * enter(t, b.mix + 0.2, 0.4)}>
        + w₃x₃ + w₄x₄
      </T>
      <T x={78} y={49} size={2.4} color={MUTED} o={colO * enter(t, b.mix + 0.4, 0.4)}>
        各列各乘一个数，再相加
      </T>
      <T x={tx(2) + tw / 2} y={ty(7) + 0.6} size={2.4} color={MUTED} o={colO * enter(t, b.meaning, 0.4)}>
        示意：想成 x₁ 是年龄，x₂ 是收入，
      </T>
      <T x={tx(2) + tw / 2} y={ty(7) + 3.6} size={2.4} color={MUTED} o={colO * enter(t, b.meaning, 0.4)}>
        各是不同的量；x₃、x₄ 仍是随机数
      </T>
      {/* the conditions */}
      <T x={50} y={13} size={3.2} weight={600} o={caveatO * enter(t, b.medium, 0.4)}>
        结论的条件：中等大小的数据
      </T>
      <T x={50} y={22} size={2.8} o={caveatO * enter(t, b.shrinks, 0.4)}>
        论文的大数据子集：差距多半看起来在缩小
      </T>
      <T x={50} y={29.5} size={2.8} o={caveatO * enter(t, b.similar - 1.2, 0.4)}>
        另一项研究（梯度提升树对神经网络）：
      </T>
      <T x={50} y={33.5} size={2.8} o={caveatO * enter(t, b.similar, 0.4)}>
        很多数据上两边差不多
      </T>
      <T x={50} y={42} size={3.6} weight={600} color={FLIP_C} o={caveatO * enter(t, b.debate, 0.4)} scale={pop(t, b.debate)}>
        还在争论
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterSix({ t, b }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1, 0.6)
  return (
    <>
      <Svg>
        <DiscFrame d={RIGHT} o={card} id="c6">
          <GridTints d={RIGHT} grid={FOREST_GRID} o={0.95} />
        </DiscFrame>
      </Svg>
      <T x={5} y={10} size={2.8} anchor="start" weight={600} o={card * enter(t, b.exp1, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        一棵树，还是一片森林
      </T>
      <T x={8.6} y={15} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.pick - 0.3, 0.4)}>
        选：一棵树 / 随机森林 / 梯度提升
      </T>
      <T x={8.6} y={19} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.drag - 0.2, 0.4)}>
        先拖「深度」；
      </T>
      <T x={8.6} y={23} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.pick, 0.4)}>
        选了森林或提升，再拖「树的棵数」
      </T>
      <T x={8.6} y={28.5} size={2.6} anchor="start" weight={600} o={card * enter(t, b.watchTrain - 0.2, 0.4)}>
        盯住：<span style={{ color: TRAIN_C }}>训练准确率</span>
        <span style={{ opacity: enter(t, b.watchTest - 0.1, 0.4) }}>
          、<span style={{ color: TEST_C }}>测试准确率</span>
        </span>
      </T>
      <T x={8.6} y={32.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.apart, 0.4)}>
        看它们什么时候分开
      </T>
      <T x={5} y={39} size={2.8} anchor="start" weight={600} o={card * enter(t, b.exp2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        把数据转一个角度
      </T>
      <T x={8.6} y={44} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.turn - 0.2, 0.4)}>
        拖「转的角度」，
      </T>
      <T x={8.6} y={48} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.turn + 0.4, 0.4)}>
        比较「测试准确率」和「没转时」
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "决策树与集成",
  audio,
  timing,
  // the forest's vote on the disc, with its accuracy against one tree's
  poster: timing.beats.single + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function TreesFilm() {
  return <LessonFilm film={film} />
}
