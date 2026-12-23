import * as React from "react"
import { rng } from "@/engine"
import { COVER_C, LAB_TITLE as LAB2, MISS_C, SAMPLING_LABEL } from "@/widgets/math/IntervalsLab"
import { EST_C, LAB_TITLE as LAB1, N_LABEL, P_LABEL, SE_C, THIS_C } from "@/widgets/math/SpreadLab"
import { pct, pct1, pts } from "@/widgets/math/stat-format"
import { DEFAULT_N, EXAMS, LEAN_EASY_SHARE, POOL, TRUE_P, Z95, batch, coverage, examCount, examMarks, intervalOf, rightChance, standardError, type Interval, type Sampling } from "@/widgets/math/statistics"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 抽样与估计, six chapters. The lesson's own simulation carries the film: one model
 * whose true accuracy on a pool of questions is 70%, exams drawn from that pool, and the same exams the two
 * experiments show (exam 0 answers 74 of 100; the first hundred exams are the second experiment's first batch).
 *
 * 1 总体、样本、估计
 *   an exam: a 10 × 10 grid of questions, 74 of them light up (答对), 74 / 100 = 74% → 真实水平 = 74%？ → the grid
 *   slides right and the pool comes in on the left, a field of questions running off the stage (考不完): 总体 (Term)
 *   → the grid empties; a hundred scattered questions in the pool flash and fly into it (随机抽出来的): 样本 (Term) →
 *   the 74% under it is the 估计 (Term) → 能信几分？
 * 2 标准误：估计散开多少      carried by the grid, which stays
 *   the grid redraws for exams 1 and 2 (68, 73) → the pool lights up 70% (真实正确率 70%) → the grid and the pool
 *   go, the axis 50%…90% comes in with the true accuracy dashed on it, and a thousand exams pile up into a hill
 *   (大多数 / 少数 flash) → the ±1 standard error band: 标准误 (Term) → on the right the formula assembles piece by
 *   piece, then 0.7 × 0.3 ÷ 100 → 4.6 points → the hill dims to exam 0 alone, 74% put in instead: 4.4.
 * 3 四倍的题，一半的标准误    carried by the hill, which stays
 *   a small table on the left fills as the hill narrows: every exam slides from its 100-question estimate to its
 *   400-question one (题数 under the root flashes) → 2.3 → on to 1600, 1.1 → the formula: 题数 flashes, a chip
 *   「题库有多大」 comes up against it and is struck out.
 * 4 置信区间                  carried by exam 0: the hill folds back to 100 questions, its band widens to ±1.96 standard
 *   errors (中间约 95%, 钟形) → the hill fades round exam 0's dot while the axis narrows to the left; the dot rises and
 *   grows its interval, ±1 standard error, then ±1.96 →
 *   95% 置信区间 (Term), 74% ± 8.6, 65.4% to 82.6% → the interval drops into the top row of a stack of the hundred
 *   exams' intervals; they colour by whether they cover 70% → 95 / 5 on the right → all but exam 0 fade and the
 *   true accuracy turns into a question mark.
 * 5 抽样偏差                  carried by the stack, which comes back
 *   标准误只算一种误差 → 抽样偏差 (Term) → the stack gives way to the pool, whose questions sort themselves into the
 *   easy half and the hard half (90% and 50% right); a bar shows the draw leaning 65 / 35 → 76% → the pool gives way
 *   to the stack again, every exam sliding to its leaning-easy estimate (73 cover), then narrowing at 400 and 1600
 *   questions until none covers 70%.
 * 6 接下来动手做什么          fade (a chapter change): the closing card, the two experiments by their titles on the
 *   page, each with its own small picture moving the way the narration says to move it, and what to watch.
 *
 * Every number comes from @/widgets/math/statistics, the experiments' own simulation; film.test.ts checks the ones the
 * narration says against what is on screen at that beat. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const TRUTH_C = FG

// ── the numbers: all computed ────────────────────────────────────────────────
const N0 = DEFAULT_N
const se = (n: number) => standardError(TRUE_P, n)
/** The exams the grid shows in chapters 1 and 2. */
const GRID_EXAMS = [0, 1, 2].map((i) => ({ i, marks: examMarks(i, N0), right: examCount(i, N0, TRUE_P) }))
const EXAM0 = intervalOf(0, GRID_EXAMS[0].right, N0)
/** Every exam's estimate at the question counts the hill shows. */
const HILL_NS = [100, 400, 1600] as const
const EST: Record<number, Float64Array> = Object.fromEntries(HILL_NS.map((n) => [n, Float64Array.from({ length: EXAMS }, (_, i) => examCount(i, n, TRUE_P) / n)]))
/** The closing card's last move: the same 400-question exams once the true accuracy is dragged to 50%. It sits in `EST` under this key. */
export const HALF_KEY = -400
export const HALF_P = 0.5
EST[HALF_KEY] = Float64Array.from({ length: EXAMS }, (_, i) => examCount(i, 400, HALF_P) / 400)
/** The stack of chapters 4 and 5: the first hundred exams, at random and leaning easy. */
const STACKS = {
  random: batch(0, N0, "random"),
  easy100: batch(0, N0, "easy"),
  easy400: batch(0, 400, "easy"),
  easy1600: batch(0, 1600, "easy"),
}

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  exam0: { right: EXAM0.right, n: N0, est: pct(EXAM0.est), seOwn: pts(EXAM0.se), seRaw: EXAM0.se.toFixed(3), half: pts(Z95 * EXAM0.se), lo: pct1(EXAM0.lo), hi: pct1(EXAM0.hi) },
  otherExams: GRID_EXAMS.slice(1).map((e) => e.right),
  truth: pct(TRUE_P),
  se: { 100: pts(se(100)), 400: pts(se(400)), 1600: pts(se(1600)) },
  formula: { p: TRUE_P, q: Math.round((1 - TRUE_P) * 10) / 10, n: N0, value: Math.sqrt((TRUE_P * (1 - TRUE_P)) / N0).toFixed(3) },
  covered: coverage(STACKS.random),
  missed: STACKS.random.length - coverage(STACKS.random),
  easy: { share: pct(LEAN_EASY_SHARE), p: pct(rightChance("easy")), covered100: coverage(STACKS.easy100), covered400: coverage(STACKS.easy400), covered1600: coverage(STACKS.easy1600) },
  pool: { easyP: pct(POOL.easyP), hardP: pct(POOL.hardP), easyShare: pct(POOL.easyShare) },
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

// ── the axis: 50%…90%, wide in chapters 2–3, narrowed to the left in 4–5 to leave a column for the counts ────────
const LO = 0.5
const HI = 0.9
const AXIS_Y = 46
interface Axis {
  x0: number
  x1: number
}
const AX_WIDE: Axis = { x0: 10, x1: 90 }
const AX_LEFT: Axis = { x0: 8, x1: 72 }
const X = (ax: Axis, v: number) => ax.x0 + ((Math.min(HI, Math.max(LO, v)) - LO) / (HI - LO)) * (ax.x1 - ax.x0)

/** Questions per exam on the hill: which two counts it is between and how far (chapter 3 narrows it, chapter 4 folds it back). Exported for the tests. */
export function hillAt(t: number, b: Beats, still = false): { from: number; to: number; k: number } {
  const steps: { at: number; dur: number; to: number }[] = [
    { at: b.q400 - 0.2, dur: 1.4, to: 400 },
    { at: b.halfAgain - 0.2, dur: 1.2, to: 1600 },
    { at: b.bell - 0.2, dur: 1.2, to: 100 },
  ]
  let from: number = HILL_NS[0]
  for (const s of steps) {
    const k = move(t, s.at, s.dur, still)
    if (k <= 0) return { from, to: from, k: 0 }
    if (k < 1) return { from, to: s.to, k }
    from = s.to
  }
  return { from, to: from, k: 0 }
}

/** The standard error the band shows at that moment (between the two counts, in the same proportion). */
const bandSe = (h: ReturnType<typeof hillAt>) => lerp(se(h.from), se(h.to), h.k)

const BINS = Math.round((HI - LO) * 100)
function binsOf(est: (i: number) => number, m: number, lo0 = LO, nb = BINS): number[] {
  const out = new Array<number>(nb).fill(0)
  for (let i = 0; i < m; i++) {
    const k = Math.floor((est(i) - lo0) * 100 + 1e-9)
    if (k >= 0 && k < nb) out[k]++
  }
  return out
}
const PEAK: Record<number, number> = Object.fromEntries([...HILL_NS, HALF_KEY].map((n) => [n, Math.max(...binsOf((i) => EST[n][i], EXAMS))]))

/** The hill: a thousand exams (the first `m`), one bar per percentage point, scaled so its peak is `h` tall. */
function Hill({ ax, hill, m, base, h, o, lit, lo0 = LO, nb = BINS }: { ax: Axis; hill: ReturnType<typeof hillAt>; m: number; base: number; h: number; o: number; lit?: (lo: number) => number; lo0?: number; nb?: number }) {
  if (o <= 0.002) return null
  const a = EST[hill.from]
  const c = EST[hill.to]
  // the exam the grid last showed (exam 2) comes first, so the hill starts where the grid folded into the axis
  const at = (i: number) => (i === 0 ? 2 : i === 2 ? 0 : i)
  const bins = binsOf((i) => lerp(a[at(i)], c[at(i)], hill.k), Math.round(m), lo0, nb)
  // while the exams pile in, the first ones show as bars you can see; once all are in, the peak is the full hill's
  const peak = Math.max(lerp(12, lerp(PEAK[hill.from], PEAK[hill.to], hill.k), Math.round(m) / EXAMS), ...bins)
  const w = (ax.x1 - ax.x0) / nb
  return (
    <g opacity={o}>
      {bins.map((n, k) => {
        if (!n) return null
        const y = (n / peak) * h
        const lo = lo0 + k / 100
        return <rect key={k} x={fx(ax.x0 + k * w + 0.08)} y={fx(base - y)} width={fx(w - 0.16)} height={fx(y)} stroke="none" fill={EST_C} opacity={0.55 + 0.45 * (lit ? lit(lo) : 0)} />
      })}
    </g>
  )
}

function AxisLine({ ax, o }: { ax: Axis; o: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <path d={`M${fx(ax.x0)} ${AXIS_Y}H${fx(ax.x1)}`} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        {[0.5, 0.6, 0.7, 0.8, 0.9].map((v) => (
          <path key={v} d={`M${fx(X(ax, v))} ${AXIS_Y}v0.9`} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        ))}
      </Svg>
      {[0.5, 0.6, 0.7, 0.8, 0.9].map((v) => (
        <T key={v} x={X(ax, v)} y={AXIS_Y + 3} size={2.4} color={MUTED} o={o} className="tabular">
          {pct(v)}
        </T>
      ))}
    </>
  )
}

// ── the pool: 400 questions, 200 easy (180 right), 200 hard (100 right): 70% right, as the simulation's pool ──────
const P_COLS = 25
const P_ROWS = 16
const P_GAP = 1.7
const P_CELL = 1.15
const P_X0 = 3
const P_Y0 = 17.5
interface Cell {
  easy: boolean
  right: boolean
  x: number
  y: number
  /** where it goes when the pool sorts itself into its easy and hard halves (chapter 5) */
  sx: number
  sy: number
  /** fainter towards the edges the pool runs off */
  edge: number
}
const CELLS: Cell[] = (() => {
  const r = rng(20261208)
  const kinds = [
    ...Array.from({ length: 200 }, (_, i) => ({ easy: true, right: i < 200 * POOL.easyP })),
    ...Array.from({ length: 200 }, (_, i) => ({ easy: false, right: i < 200 * POOL.hardP })),
  ]
  const slots = r.shuffle(Array.from({ length: 400 }, (_, i) => i))
  const within = { easy: r.shuffle(Array.from({ length: 200 }, (_, i) => i)), hard: r.shuffle(Array.from({ length: 200 }, (_, i) => i)) }
  return kinds.map((k, j) => {
    const s = slots[j]
    const col = s % P_COLS
    const row = Math.floor(s / P_COLS)
    const w = k.easy ? within.easy[j] : within.hard[j - 200]
    const scol = Math.floor(w / P_ROWS) + (k.easy ? 0 : 13)
    const srow = w % P_ROWS
    return {
      ...k,
      x: P_X0 + col * P_GAP,
      y: P_Y0 + row * P_GAP,
      sx: P_X0 + scol * P_GAP + (k.easy ? 0 : 1.4),
      sy: P_Y0 + srow * P_GAP,
      edge: Math.min(1, 0.35 + col * 0.16) * Math.min(1, 0.55 + Math.min(row, P_ROWS - 1 - row) * 0.25),
    }
  })
})()
/** The hundred pool cells that flash and fly into the grid (any hundred: the pool is endless, nothing is used up). */
const PICKED = rng(7).sample(400, 100)

/** The pool: neutral in chapter 1, coloured from 「真实正确率」, sorted into halves in chapter 5. */
function Pool({ o, colour, sort, flash }: { o: number; colour: number; sort: number; flash: number }) {
  if (o <= 0.002) return null
  const s = easeInOut(sort)
  return (
    <g opacity={o}>
      {CELLS.map((c, j) => {
        const x = lerp(c.x, c.sx, s)
        const y = lerp(c.y, c.sy, s)
        const on = c.right ? colour : 0
        const edge = lerp(c.edge, 1, s)
        return (
          <rect
            key={j}
            x={fx(x - P_CELL / 2)}
            y={fx(y - P_CELL / 2)}
            width={P_CELL}
            height={P_CELL}
            rx={0.2}
            fill={on > 0 ? EST_C : "none"}
            fillOpacity={on}
            stroke={on > 0.5 ? "none" : MUTED}
            strokeWidth={0.17}
            opacity={edge}
          />
        )
      })}
      {flash > 0.002 &&
        PICKED.map((j) => {
          const c = CELLS[j]
          return <rect key={`f${j}`} x={fx(c.x - P_CELL / 2 - 0.35)} y={fx(c.y - P_CELL / 2 - 0.35)} width={P_CELL + 0.7} height={P_CELL + 0.7} rx={0.4} fill="none" stroke={THIS_C} strokeWidth={0.22} opacity={flash} />
        })}
    </g>
  )
}

// ── the exam grid: 10 × 10 questions ─────────────────────────────────────────
const G_STEP = 2.6
const G_CELL = 2.2
/** A grid at (cx, cy): cell k's top-left. */
const gridCell = (cx: number, cy: number, k: number, step = G_STEP) => {
  const pad = (step - (G_CELL * step) / G_STEP) / 2
  return [cx - 5 * step + (k % 10) * step + pad, cy - 5 * step + Math.floor(k / 10) * step + pad] as const
}

// ── the stack of intervals ───────────────────────────────────────────────────
const STACK_TOP = 9
const STACK_BOTTOM = 44
const rowY = (k: number) => STACK_TOP + ((k + 0.5) * (STACK_BOTTOM - STACK_TOP)) / 100

/** The hundred intervals at a moment: random, then leaning easy at 100, 400 and 1600 questions (chapter 5). Exported for the tests. */
export function stackAt(t: number, b: Beats, still = false): { rows: Interval[]; n: number; sampling: Sampling; settled: { rows: Interval[]; n: number; sampling: Sampling } } {
  const keys: { at: number; dur: number; rows: Interval[]; n: number; sampling: Sampling }[] = [
    { at: b.noUse - 0.3, dur: 1.2, rows: STACKS.easy100, n: 100, sampling: "easy" },
    { at: b.narrower - 0.3, dur: 1.2, rows: STACKS.easy400, n: 400, sampling: "easy" },
    { at: b.inSim, dur: 1.2, rows: STACKS.easy1600, n: 1600, sampling: "easy" },
  ]
  let rows = STACKS.random
  let n = 100
  let sampling: Sampling = "random"
  // The counter only appears when the rows match a settled picture.
  let settled: { rows: Interval[]; n: number; sampling: Sampling } = { rows, n, sampling }
  for (const key of keys) {
    const k = move(t, key.at, key.dur, still)
    if (k <= 0) break
    if (k >= 1) {
      rows = key.rows
      n = key.n
      sampling = key.sampling
      settled = { rows, n, sampling }
      continue
    }
    rows = rows.map((r, i) => {
      const c = key.rows[i]
      const lo = lerp(r.lo, c.lo, k)
      const hi = lerp(r.hi, c.hi, k)
      return { ...r, est: lerp(r.est, c.est, k), lo, hi, covers: lo <= TRUE_P && TRUE_P <= hi }
    })
    n = key.n
    sampling = key.sampling
    break
  }
  return { rows, n, sampling, settled }
}

function Stack({ ax, rows, o, grow, colour, dim, top = STACK_TOP, bottom = STACK_BOTTOM, width = 0.24 }: { ax: Axis; rows: Interval[]; o: number; grow: (k: number) => number; colour: number; dim?: (k: number) => number; top?: number; bottom?: number; width?: number }) {
  if (o <= 0.002) return null
  const y = (k: number) => top + ((k + 0.5) * (bottom - top)) / rows.length
  return (
    <g opacity={o}>
      {rows.map((r, k) => {
        const g = grow(k)
        if (g <= 0.002) return null
        const c = colour > 0.5 ? (r.covers ? COVER_C : MISS_C) : EST_C
        const cx = X(ax, r.est)
        const x1 = lerp(cx, X(ax, r.lo), g)
        const x2 = lerp(cx, X(ax, r.hi), g)
        return (
          <g key={r.i} opacity={(dim ? dim(k) : 1) * Math.min(1, g * 2)}>
            <path d={`M${fx(x1)} ${fx(y(k))}H${fx(Math.max(x2, x1 + 0.2))}`} stroke={c} strokeWidth={width} strokeLinecap="round" opacity={r.covers ? 0.75 : 1} />
            <circle cx={fx(cx)} cy={fx(y(k))} r={width * 1.3} stroke="none" fill={c} />
            {g === 1 && r.lo < LO - 1e-9 && <path d={`M${fx(X(ax, LO) + 0.45)} ${fx(y(k) - 0.4)}l-0.45 0.4l0.45 0.4`} stroke={c} strokeWidth={width * 0.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
            {g === 1 && r.hi > HI + 1e-9 && <path d={`M${fx(X(ax, HI) - 0.45)} ${fx(y(k) - 0.4)}l0.45 0.4l-0.45 0.4`} stroke={c} strokeWidth={width * 0.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
          </g>
        )
      })}
    </g>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
/** Chapter 5's pool takes the stack's place (and the axis's) while it sorts itself and the draw leans. */
const poolPhase = (t: number, b: Beats) => during(t, b.tilt - 0.4, b.noUse - 0.9, 0.6, 0.5)
/** The stack and the axis wait until the pool has gone (one picture at a time, no cross-fade over the same ground). */
const poolHold = (t: number, b: Beats) => Math.max(during(t, b.tilt - 1.2, b.noUse - 0.3, 0.5, 0.4), poolPhase(t, b))

interface Scene extends StageProps {
  ax: Axis
}

function axisAt(t: number, b: Beats, still: boolean): Axis {
  const k = move(t, b.method - 0.1, 1.1, still) * (1 - move(t, b.todo1 - 0.6, 0.5, true))
  return { x0: lerp(AX_WIDE.x0, AX_LEFT.x0, k), x1: lerp(AX_WIDE.x1, AX_LEFT.x1, k) }
}

function Stage({ t, b, still }: StageProps) {
  const s: Scene = { t, b, still, ax: axisAt(t, b, still) }
  return (
    <>
      <ChapterOne {...s} />
      <AxisLine ax={s.ax} o={enter(t, b.thousand - 0.2, 0.5) * (1 - enter(t, b.todo1 - 0.8, 0.5)) * (1 - poolHold(t, b))} />
      <HillScene {...s} />
      <StackScene {...s} />
      <ChapterFive {...s} />
      <ChapterSix {...s} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 总体、样本、估计 (and the grid and pool into chapter 2) ───────────────────
function ChapterOne({ t, b, still }: Scene) {
  if (t > b.many + 2) return null
  // the grid: centre stage, then right of the pool; it folds away when the hill starts
  const slide = move(t, b.pool - 0.1, 1.2, still)
  // 「考一千次」: the grid folds down into its own estimate on the axis, where the hill starts
  const fold = move(t, b.thousand - 0.4, 0.9, still)
  const which0 = t >= b.newBatch && t < b.changes ? 1 : t >= b.changes ? 2 : 0
  const gx = lerp(lerp(40, 63, slide), X(AX_WIDE, GRID_EXAMS[which0].right / N0), fold)
  const gy = lerp(29, AXIS_Y - 0.6, fold)
  const step = lerp(G_STEP, 0.12, fold)
  const shown = move(t, b.exam - 0.4, 0.9, still)
  const leave = 1 - enter(t, b.thousand + 0.3, 0.3)
  const textLeave = 1 - enter(t, b.thousand - 0.4, 0.4)
  // which exam the grid shows: 0, then 1 and 2 for 「换一批题」, then 0 again
  const which = which0
  const ex = GRID_EXAMS[which]
  // the marks light up in order for 「答对七十四道」; for 「真正考了的」 the grid empties, the picked questions fly back in
  const lightAt = (k: number) => b.right74 - 0.6 + (k / 100) * 1.0
  // 「真正考了的」: the grid empties (the marks fade), then each question flies in from the pool in its turn
  const emptied = enter(t, b.taken, 0.3)
  const flyAt = (k: number) => b.taken + 1.0 + (k / 100) * 1.1
  // the hundred scattered questions flash as they leave the pool, and again for 「这里是随机抽的」
  const flash = Math.max(during(t, b.taken + 0.5, b.taken + 3.0, 0.3, 0.4), during(t, b.drawn - 0.2, b.drawn + 1.8, 0.3, 0.5))
  const pool = during(t, b.pool + 0.2, b.thousand - 0.2, 0.8, 0.6)
  const colour = move(t, b.truth, 1.0, still)
  // the count and the percent, right of the grid
  const cx = lerp(68, 89, slide)
  const count = ex.right
  const countO = enter(t, b.right74 + 0.2, 0.4) * textLeave * (1 - 0.65 * during(t, b.taken, b.taken + 2.6, 0.3, 0.4))
  return (
    <>
      <Svg>
        <Pool o={pool} colour={colour} sort={0} flash={flash} />
        <g opacity={leave}>
          {ex.marks.map((right, k) => {
            const [x, y] = gridCell(gx, gy, k, step)
            const appear = clamp01(shown * 1.6 - (k / 100) * 0.6)
            // a picked pool cell flying in
            const fly = t < b.taken + 0.3 ? 1 : move(t, flyAt(k), 0.55, still)
            const src = CELLS[PICKED[k]]
            const px = lerp(src.x - P_CELL / 2, x, fly)
            const py = lerp(src.y - P_CELL / 2, y, fly)
            const size = lerp(P_CELL, G_CELL, fly) * (step / G_STEP)
            const lit = right ? (which === 0 ? enter(t, lightAt(k), 0.25) : 1) : 0
            const before = t < b.taken + 0.3
            return (
              <g key={k} opacity={appear}>
                <rect x={fx(x)} y={fx(y)} width={fx(G_CELL * (step / G_STEP))} height={fx(G_CELL * (step / G_STEP))} rx={0.3} fill="none" stroke={MUTED} strokeWidth={0.14} opacity={1 - fold} />
                {(before || fly >= 1) && <rect x={fx(px)} y={fx(py)} width={fx(size)} height={fx(size)} rx={0.3} stroke="none" fill={EST_C} opacity={lit * (before ? 1 - emptied : 1)} />}
                {!before && fly < 1 && <rect x={fx(px)} y={fx(py)} width={fx(size)} height={fx(size)} rx={0.3} fill="none" stroke={MUTED} strokeWidth={0.14} opacity={Math.min(1, fly * 4) * (fly > 0 ? 1 : 0)} />}
              </g>
            )
          })}
        </g>
      </Svg>
      {/* the count */}
      <T x={cx} y={20} size={2.6} color={MUTED} o={countO}>
        答对
      </T>
      <T x={cx} y={25.5} size={4} weight={600} color={EST_C} o={countO} className="tabular" scale={lerp(1.2, 1, spring(t, which === 1 ? b.newBatch : which === 2 ? b.changes : b.right74 + 0.2))}>
        {count} / {N0}
      </T>
      <T x={cx} y={32} size={4.4} weight={600} o={enter(t, b.right74 + 0.8, 0.4) * textLeave} className="tabular">
        {pct(count / N0)}
      </T>
      <T x={cx} y={38.5} size={2.8} color={MUTED} o={during(t, b.real, b.pool + 0.2)}>
        真实水平 = {pct(EXAM0.est)}？
      </T>
      {/* 总体 */}
      <T x={25} y={13.5} size={2.6} color={MUTED} o={during(t, b.kind, b.popWord - 0.1, 0.4, 0.3)}>
        这一类题
      </T>
      <T x={25} y={48.5} size={2.6} color={MUTED} o={during(t, b.endless, b.sample, 0.4, 0.4)}>
        多到考不完
      </T>
      <T x={25} y={48.5} size={2.4} color={MUTED} o={during(t, b.sample, b.newBatch - 0.3, 0.4, 0.4)}>
        题库的一角 · 抽样示意
      </T>
      <Term x={25} y={10} word="总体" gloss="想知道的那一整类" size={4} o={during(t, b.popWord, b.newBatch - 0.3)} scale={lerp(1.15, 1, spring(t, b.popWord))} />
      {/* 样本 */}
      <Term x={63} y={10} word="样本" gloss="抽出来、真正考了的" size={4} o={during(t, b.sampleWord, b.newBatch - 0.3)} scale={lerp(1.15, 1, spring(t, b.sampleWord))} />
      {/* 估计 */}
      <Term x={89} y={41} word="估计" gloss="在样本上算出" size={3.6} o={during(t, b.estWord, b.newBatch - 0.3)} scale={lerp(1.15, 1, spring(t, b.estWord))} />
      <T x={63} y={48.5} size={3} weight={600} o={during(t, b.trust - 0.1, b.again - 0.2)}>
        能信几分？
      </T>
      {/* 2: 换一批题 → the true accuracy */}
      <T x={89} y={41} size={2.6} color={MUTED} o={during(t, b.newBatch + 0.2, b.thousand - 0.3)}>
        换一批题再考
      </T>
      <T x={25} y={10.5} size={3} weight={600} o={during(t, b.truth - 0.1, b.thousand - 0.3)}>
        真实正确率 <span style={{ color: EST_C }}>{pct(TRUE_P)}</span>
      </T>
      <T x={25} y={48.5} size={2.6} color={MUTED} o={during(t, b.sim, b.thousand - 0.3)}>
        模拟里设定的
      </T>
    </>
  )
}

// ── 2 and 3: the hill ────────────────────────────────────────────────────────
function HillScene({ t, b, still, ax }: Scene) {
  if (t < b.thousand - 1 || t > b.both + 1.5) return null
  const hill = hillAt(t, b, still)
  const m = 1 + (EXAMS - 1) * move(t, b.thousand + 0.5, Math.max(1, b.pile - b.thousand), still) ** 1.6
  // the hill fades round exam 0 for 「这一次」 and as chapter 4 takes exam 0 out of it
  const dimOnce = during(t, b.onlyOnce, b.more - 0.2, 0.5, 0.5)
  const o = enter(t, b.thousand, 0.5) * (1 - enter(t, b.range - 0.3, 0.8))
  // the band is ±1 standard error; for 「中间约 95%」 it widens to ±1.96
  const wide = move(t, b.mid95 - 0.3, 0.8, still)
  const band = bandSe(hill) * (1 + (Z95 - 1) * wide)
  const bandO = enter(t, b.howFar, 0.5) * (1 - enter(t, b.range - 0.5, 0.6))
  const bandPulse = pulse(t, b.seWord, 1.0)
  const lit = (lo: number) => {
    const mid = lo + 0.005
    const near = Math.abs(mid - TRUE_P) <= se(100) ? pulse(t, b.most, 1.3) : 0
    const far = Math.abs(mid - TRUE_P) > 2 * se(100) ? pulse(t, b.few, 1.3) : 0
    return Math.max(near, far)
  }
  const truthO = enter(t, b.thousand, 0.5) * (1 - enter(t, b.todo1 - 0.8, 0.5)) * (1 - during(t, b.notKnown - 0.3, b.luck, 0.5, 0.5))
  const n = hill.k > 0.5 ? hill.to : hill.from
  // exam 0's own mark under the axis
  const thisO = during(t, b.onlyOnce, b.more - 0.2) + enter(t, b.bell + 0.4, 0.4)
  const HILL_H = 27
  return (
    <>
      <Svg>
        <rect x={fx(X(ax, TRUE_P - band))} y={AXIS_Y - HILL_H - 2} width={fx(X(ax, TRUE_P + band) - X(ax, TRUE_P - band))} height={HILL_H + 2} stroke="none" fill={SE_C} opacity={bandO * (0.18 + 0.2 * bandPulse)} />
        <Hill ax={ax} hill={hill} m={m} base={AXIS_Y} h={HILL_H} o={o * (1 - 0.75 * dimOnce)} lit={lit} />
        <path d={`M${fx(X(ax, TRUE_P))} ${AXIS_Y}V${t < b.range ? 11.5 : 7.5}`} stroke={TRUTH_C} strokeWidth={0.2} strokeDasharray="0.7 0.5" opacity={truthO} />
        <path d={`M${fx(X(ax, EXAM0.est))} ${AXIS_Y + 0.4}l-0.9 1.6h1.8z`} stroke="none" fill={THIS_C} opacity={Math.min(1, thisO) * (1 - enter(t, b.range + 0.1, 0.4))} />
      </Svg>
      <T x={X(ax, TRUE_P)} y={9.6} size={2.6} o={truthO * (1 - enter(t, b.range - 0.3, 0.3))} className="tabular film-halo">
        真实正确率 {pct(TRUE_P)}
      </T>
      <T x={76} y={14} size={2.8} color={MUTED} o={during(t, b.thousand + 0.2, b.howFar - 0.2)} className="tabular">
        考 1000 次 · 每次 {N0} 道
      </T>
      <T x={24} y={22} size={3} weight={600} o={during(t, b.hill, b.howFar - 0.2)}>
        一座山
      </T>
      <Term x={20} y={18} word="标准误" gloss="估计一般散开多少" color={SE_C} size={4} o={during(t, b.seWord, b.more - 0.4)} scale={lerp(1.15, 1, spring(t, b.seWord))} />
      <T x={X(ax, TRUE_P)} y={14.5} size={2.4} color={SE_C} o={during(t, b.howFar, b.formula) * (1 - wide)} className="tabular film-halo">
        {pct(TRUE_P)}两边各 1 个标准误
      </T>
      <T x={X(ax, TRUE_P)} y={14.5} size={2.6} weight={600} o={during(t, b.mid95 - 0.1, b.range - 0.4)} className="tabular film-halo">
        中间约 95%
      </T>
      <Formula t={t} b={b} />
      <SeTable t={t} b={b} n={n} />
      <T x={X(ax, EXAM0.est)} y={AXIS_Y + 6.2} size={2.6} weight={600} color={THIS_C} o={during(t, b.onlyOnce + 0.3, b.more - 0.2)} className="tabular">
        这一次 {pct(EXAM0.est)}
      </T>
    </>
  )
}

/** The formula on the right, chapters 2 and 3. */
function Formula({ t, b }: Pick<Scene, "t" | "b">) {
  const o = during(t, b.formula - 0.2, b.bell - 0.3)
  if (o <= 0.002) return null
  const piece = (at: number) => ({ opacity: enter(t, at - 0.15, 0.3) })
  const nFlash = Math.max(pulse(t, b.under, 1.2), pulse(t, b.noPool, 1.2))
  const X0 = 78
  return (
    <>
      <T x={X0} y={9.5} size={2.4} color={MUTED} o={o * enter(t, b.indep - 0.1, 0.4)}>
        每道题随机、独立地抽
      </T>
      <T x={X0} y={13} size={2.8} weight={600} o={o} className="tabular">
        <span style={piece(b.root)}>√(</span>
        <span style={piece(b.rate)}>正确率</span>
        <span style={piece(b.wrong)}> × 错误率</span>
        <span style={piece(b.byN)}>
          {" "}
          ÷ <span style={{ color: nFlash > 0.05 ? SE_C : undefined, fontWeight: 600, display: "inline-block", transform: `scale(${1 + 0.25 * nFlash})` }}>题数</span>
        </span>
        <span style={piece(b.root)}>)</span>
      </T>
      <T x={X0} y={18.5} size={2.6} o={o * enter(t, b.plug - 0.1, 0.4) * (1 - enter(t, b.more - 0.2, 0.4))} className="tabular">
        √({FILM_NUMBERS.formula.p} × {FILM_NUMBERS.formula.q} ÷ {FILM_NUMBERS.formula.n}) ≈ {FILM_NUMBERS.formula.value}
      </T>
      <T x={X0} y={24} size={3.4} weight={600} color={SE_C} o={o * enter(t, b.se46 - 0.1, 0.4) * (1 - enter(t, b.more - 0.2, 0.4))} className="tabular" scale={lerp(1.25, 1, spring(t, b.se46))}>
        即约 {FILM_NUMBERS.se[100]} 个百分点
      </T>
      <T x={19} y={36} size={2.4} color={MUTED} o={o * during(t, b.ppWord, b.more - 0.2)} className="tabular">
        70% 到 74%，差 4 个百分点
      </T>
      <T x={X0} y={30} size={2.6} color={THIS_C} o={o * during(t, b.plug74 - 0.2, b.more - 0.2)} className="tabular">
        √({EXAM0.est} × {Math.round((1 - EXAM0.est) * 100) / 100} ÷ {N0}) ≈ {FILM_NUMBERS.exam0.seRaw}
      </T>
      <T x={X0} y={34.5} size={2.6} color={THIS_C} o={o * during(t, b.plug74 - 0.2, b.more - 0.2)} className="tabular">
        即 <span style={{ fontWeight: 600 }}>{FILM_NUMBERS.exam0.seOwn} 个百分点</span>
      </T>
      <T x={X0} y={39} size={2.6} color={MUTED} o={o * during(t, b.close, b.more - 0.2)}>
        和 {FILM_NUMBERS.se[100]} 个百分点相去不远
      </T>
      {/* 3: what the formula leaves out */}
      <T x={X0} y={21} size={2.8} weight={600} o={o * during(t, b.noPool, b.bell - 0.3)}>
        <span style={{ textDecoration: "line-through", textDecorationThickness: "0.12em" }}>题库有多大</span>
      </T>
      <T x={X0} y={26.5} size={2.6} color={MUTED} o={o * during(t, b.noPool + 0.3, b.bell - 0.3)}>
        算式里只有正确率和题数
      </T>
      <T x={X0} y={31.5} size={2.6} color={MUTED} o={o * during(t, b.bigger, b.bell - 0.3)}>
        题库比样本大得多时
      </T>
      <T x={X0} y={35.5} size={2.6} color={MUTED} o={o * during(t, b.same, b.bell - 0.3)}>
        几乎不起作用
      </T>
    </>
  )
}

/** Chapter 3's table on the left: questions per exam and the standard error, a row each time the hill narrows. */
function SeTable({ t, b, n }: Pick<Scene, "t" | "b"> & { n: number }) {
  const o = during(t, b.moreQ, b.bell - 0.2)
  if (o <= 0.002) return null
  const rows = [
    { n: 100, at: b.moreQ + 0.2 },
    { n: 400, at: b.q400 },
    { n: 1600, at: b.q1600 },
  ]
  return (
    <>
      <T x={6} y={13} size={2.4} color={MUTED} o={o} anchor="start">
        每次考
      </T>
      <T x={30} y={11.5} size={2.4} color={MUTED} o={o} anchor="end">
        标准误
      </T>
      <T x={30} y={14.5} size={2.2} color={MUTED} o={o} anchor="end">
        （百分点）
      </T>
      {rows.map((r, i) => {
        const on = n === r.n ? 1 : 0.55
        return (
          <React.Fragment key={r.n}>
            <T x={6} y={18.5 + i * 5.5} size={3} weight={600} color={EST_C} o={o * enter(t, r.at, 0.4) * on} anchor="start" className="tabular">
              {r.n} 道
            </T>
            <T x={30} y={18.5 + i * 5.5} size={3.2} weight={600} color={SE_C} o={o * enter(t, r.at + 0.9, 0.4) * on} anchor="end" className="tabular" scale={lerp(1.25, 1, spring(t, r.at + 0.9))}>
              {FILM_NUMBERS.se[r.n as 100 | 400 | 1600]}
            </T>
          </React.Fragment>
        )
      })}
      <T x={18} y={37} size={2.6} color={MUTED} o={o * during(t, b.times4, b.bell - 0.2)}>
        题数 ×4，标准误 ÷2
      </T>
    </>
  )
}

// ── 4 置信区间 (and the stack into chapter 5) ──────────────────────────────────
function StackScene({ t, b, still, ax }: Scene) {
  if (t < b.bell - 0.5 || t > b.todo1 + 0.5) return null
  const out = 1 - enter(t, b.todo1 - 0.6, 0.5)
  // the single interval: exam 0's dot rises out of the hill, grows ±1 standard error, then ±1.96
  const rise = move(t, b.range - 0.2, 0.9, still)
  const one = move(t, b.both, 0.8, still)
  const full = move(t, b.z196 - 0.1, 0.8, still)
  const halfNow = lerp(0, EXAM0.se, one) + (Z95 - 1) * EXAM0.se * full
  // into the top row of the stack
  const toRow = move(t, b.method, 1.0, still)
  const y0 = lerp(lerp(AXIS_Y, 28, rise), rowY(0), toRow)
  const singleO = enter(t, b.range - 0.2, 0.3) * (1 - enter(t, b.method + 0.9, 0.2))
  const x = X(ax, EXAM0.est)
  const xl = X(ax, EXAM0.est - halfNow)
  const xr = X(ax, EXAM0.est + halfNow)
  // the stack: rows come in for 「反复随机抽样」, colour at 「盖住真实正确率」
  const st = stackAt(t, b, still)
  const growAt = (k: number) => (k === 0 ? b.method + 0.9 : b.repeat + (k / 100) * 1.6)
  // green and red from 「盖住真实正确率」 until it is one interval in your hand (no colour then: you can't tell); back with the pool's departure
  const unknown = during(t, b.single - 0.3, b.luck, 0.3, 0.5)
  const colour = Math.max(move(t, b.cover - 0.2, 0.6, still) * (1 - unknown), move(t, b.noUse - 0.4, 0.3, still))
  const stackO = enter(t, b.method + 0.9, 0.2) * (1 - poolHold(t, b)) * out
  const dimOthers = during(t, b.single - 0.4, b.luck, 0.5, 0.5)
  const missFlash = pulse(t, b.miss5, 1.2)
  const covered = coverage(st.settled.rows)
  const clamped = st.rows.some((r) => r.lo < LO - 1e-9 || r.hi > HI + 1e-9)
  const settledCounter = st.rows === st.settled.rows ? during(t, b.noUse - 0.2, b.todo1 - 0.6) : 0
  const counterO = (during(t, b.hit95 + 0.1, b.single - 0.4) + settledCounter) * out
  const truthO = enter(t, b.range + 0.2, 0.5) * (1 - unknown) * (1 - poolHold(t, b)) * out
  return (
    <>
      <Svg>
        <path d={`M${fx(X(ax, TRUE_P))} ${AXIS_Y}V${STACK_TOP - 1.5}`} stroke={TRUTH_C} strokeWidth={0.2} strokeDasharray="0.7 0.5" opacity={t > b.range + 0.4 ? truthO : 0} />
        {/* the single interval */}
        <g opacity={singleO}>
          <path d={`M${fx(xl)} ${fx(y0)}H${fx(xr)}`} stroke={THIS_C} strokeWidth={lerp(1.2, 0.24, toRow)} strokeLinecap="round" />
          <circle cx={fx(x)} cy={fx(y0)} r={lerp(1.4, 0.22, toRow)} stroke="none" fill={THIS_C} />
          {[xl, xr].map((e, i) => (
            <path key={i} d={`M${fx(e)} ${fx(y0 - 1.4 * (1 - toRow))}v${fx(2.8 * (1 - toRow))}`} stroke={THIS_C} strokeWidth={0.25} opacity={one} />
          ))}
        </g>
        <Stack
          ax={ax}
          rows={st.rows}
          o={stackO}
          grow={(k) => move(t, growAt(k), 0.5, still)}
          colour={colour}
          dim={(k) => (k === 0 ? 1 : 1 - 0.85 * dimOthers) * (!st.rows[k].covers && colour > 0.5 ? 1 + 0.6 * missFlash : 1)}
        />
        {/* exam 0's row ringed while the others are dimmed */}
        <circle cx={fx(X(ax, EXAM0.est))} cy={fx(rowY(0))} r={1.1} fill="none" stroke={THIS_C} strokeWidth={0.2} opacity={dimOthers} />
      </Svg>
      {/* the single interval's labels */}
      <T x={x} y={y0 - 3.4} size={3} weight={600} color={THIS_C} o={singleO * during(t, b.this74 - 0.1, b.method)} className="tabular bg-sunken">
        {FILM_NUMBERS.exam0.est} ± {FILM_NUMBERS.exam0.half} 个百分点
      </T>
      <T x={(x + xr) / 2} y={y0 + 3.2} size={2.4} color={MUTED} o={singleO * during(t, b.both + 0.4, b.ciWord - 0.2)} className="tabular">
        {full > 0.5 ? "1.96 个标准误" : "1 个标准误"}
      </T>
      <T x={xl} y={y0 + 3.4} size={2.8} weight={600} o={singleO * during(t, b.lo - 0.1, b.method)} className="tabular">
        {FILM_NUMBERS.exam0.lo}
      </T>
      <T x={xr} y={y0 + 3.4} size={2.8} weight={600} o={singleO * during(t, b.hi - 0.1, b.method)} className="tabular">
        {FILM_NUMBERS.exam0.hi}
      </T>
      <Term x={73} y={15} word="95% 置信区间" gloss="近似画法：估计 ± 1.96 个估算的标准误" color={THIS_C} size={4} o={during(t, b.ciWord, b.method)} scale={lerp(1.15, 1, spring(t, b.ciWord))} />
      <T x={X(ax, TRUE_P)} y={STACK_TOP - 3.2} size={2.6} o={t > b.range + 0.4 ? truthO : 0} className="tabular film-halo">
        真实正确率 {pct(TRUE_P)}
      </T>
      <T x={X(ax, TRUE_P)} y={5.8} size={3} weight={600} o={unknown}>
        真实正确率：？
      </T>
      {/* the right column */}
      <T x={86} y={12} size={2.6} color={MUTED} o={during(t, b.repeat, b.hit95 - 0.3)}>
        反复随机抽样
      </T>
      <T x={86} y={16.5} size={2.6} color={MUTED} o={during(t, b.each2, b.hit95 - 0.3)}>
        每次都这样画
      </T>
      <T x={86} y={23} size={2.6} color={MUTED} o={during(t, b.longRun, b.hit95 - 0.3)}>
        长远看约 95% 盖住
      </T>
      <T x={86} y={19.5} size={2.6} color={MUTED} o={counterO}>
        {SAMPLING_LABEL[st.settled.sampling]} · {st.settled.n} 道
      </T>
      <T x={86} y={54} size={2.2} color={MUTED} o={counterO}>
        本批模拟
      </T>
      <T x={86} y={47.5} size={2.2} color={MUTED} o={during(t, b.demo, b.single - 0.4) * out}>
        挑来演示的一批
      </T>
      <T x={86} y={50.5} size={2.2} color={MUTED} o={during(t, b.demo, b.single - 0.4) * out}>
        换一批，个数可能会变
      </T>
      <T x={40} y={53.5} size={2.2} color={MUTED} o={enter(t, b.repeat, 0.4) * (clamped ? 1 : 0) * (1 - poolHold(t, b)) * out}>
        小箭头：线伸出了轴，只画到轴边
      </T>
      <T x={86} y={26.5} size={6} weight={600} color={COVER_C} o={counterO} className="tabular" scale={lerp(1.2, 1, spring(t, b.hit95))}>
        {covered}
      </T>
      <T x={86} y={32} size={2.6} o={counterO}>
        个盖住了
      </T>
      <T x={86} y={38.5} size={4.4} weight={600} color={MISS_C} o={counterO} className="tabular" scale={1 + 0.2 * missFlash}>
        {100 - covered}
      </T>
      <T x={86} y={43.5} size={2.6} o={counterO}>
        个没盖住
      </T>
      <T x={86} y={20} size={2.8} weight={600} o={during(t, b.notKnown - 0.2, b.luck - 0.2)}>
        手上这一个
      </T>
      <T x={86} y={25} size={2.8} color={MUTED} o={during(t, b.notKnown - 0.2, b.luck - 0.2)}>
        盖没盖住：不知道
      </T>
    </>
  )
}

// ── 5 抽样偏差 ──────────────────────────────────────────────────────────────────
function ChapterFive({ t, b, still }: Scene) {
  if (t < b.luck - 0.5 || t > b.todo1 + 0.5) return null
  const pool = poolPhase(t, b)
  const sort = move(t, b.easyHard, 1.4, still)
  const bar = during(t, b.lean - 0.3, b.noUse - 1.0)
  const leanK = move(t, b.lean, 0.8, still)
  const share = lerp(POOL.easyShare, LEAN_EASY_SHARE, leanK)
  // The label gives the exact probability only while the bar is at rest.
  const shareO = leanK === 0 || leanK === 1 ? bar : 0
  const out = 1 - enter(t, b.todo1 - 0.6, 0.5)
  const easyX = P_X0 + 6 * P_GAP
  const hardX = P_X0 + 19 * P_GAP + 1.4
  return (
    <>
      <Svg>
        <Pool o={pool} colour={1} sort={sort} flash={0} />
        {/* the draw: a bar split easy | hard */}
        <g opacity={bar}>
          <rect x={77} y={31} width={fx(20 * share)} height={3} stroke="none" fill={EST_C} opacity={0.85} />
          <rect x={fx(77 + 20 * share)} y={31} width={fx(20 * (1 - share))} height={3} stroke="none" fill={MUTED} opacity={0.5} />
        </g>
      </Svg>
      <T x={86} y={10.5} size={2.6} color={MUTED} o={during(t, b.oneKind, b.biasWord - 0.2) * out}>
        本例的抽样波动
      </T>
      <T x={86} y={15} size={2.8} weight={600} o={during(t, b.chance, b.biasWord - 0.2) * out}>
        碰巧抽到哪些题
      </T>
      <Term x={86} y={11} word="抽样偏差" gloss="抽到的机会和答对有关" color={MISS_C} size={3.8} o={during(t, b.biasWord, b.todo1 - 0.6)} scale={lerp(1.15, 1, spring(t, b.biasWord))} />
      <T x={86} y={21} size={2.6} color={MUTED} o={during(t, b.shift, b.tilt - 0.3)}>
        估计平均偏向一边
      </T>
      {/* the pool's halves */}
      <T x={easyX} y={13.5} size={2.8} weight={600} o={pool * enter(t, b.easyHard + 0.4, 0.4)}>
        简单题
      </T>
      <T x={hardX} y={13.5} size={2.8} weight={600} o={pool * enter(t, b.easyHard + 0.4, 0.4)}>
        难题
      </T>
      <T x={easyX} y={47.5} size={2.6} color={EST_C} o={pool * enter(t, b.hr, 0.4)} className="tabular">
        答对 {FILM_NUMBERS.pool.easyP}
      </T>
      <T x={hardX} y={47.5} size={2.6} color={EST_C} o={pool * enter(t, b.hr, 0.4)} className="tabular">
        答对 {FILM_NUMBERS.pool.hardP}
      </T>
      <T x={(easyX + hardX) / 2} y={51.5} size={2.6} color={MUTED} o={pool * enter(t, b.halfHalf, 0.4)}>
        各占一半
      </T>
      <T x={87} y={27.5} size={2.6} color={MUTED} o={bar}>
        抽中简单题的机会
      </T>
      <T x={77 + 10 * share} y={37.5} size={2.6} weight={600} color={EST_C} o={shareO} className="tabular">
        {pct(share)}
      </T>
      <T x={86} y={41.5} size={2.4} color={MUTED} o={bar * enter(t, b.to76 - 0.6, 0.4)}>
        每道题答对的机会
      </T>
      <T x={86} y={45.5} size={2.1} color={MUTED} o={bar * enter(t, b.to76 - 0.4, 0.4)} className="tabular">
        {LEAN_EASY_SHARE} × {POOL.easyP} + {Math.round((1 - LEAN_EASY_SHARE) * 100) / 100} × {POOL.hardP}
      </T>
      <T x={86} y={51} size={4.4} weight={600} color={MISS_C} o={bar * enter(t, b.to76 - 0.1, 0.4)} className="tabular" scale={lerp(1.25, 1, spring(t, b.to76))}>
        {FILM_NUMBERS.easy.p}
      </T>
      <T x={86} y={51} size={2.8} weight={600} color={MISS_C} o={during(t, b.none, b.todo1 - 0.6)}>
        一个都没盖住
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ──────────────────────────────────────────────────────────
const MINI_HILL: Axis = { x0: 8, x1: 44 }
/** The small hill's axis runs 40%…90%, so it still fits when the true accuracy goes to 50%. */
const MINI_LO = 0.4
const MINI_BINS = 50
const miniX = (v: number) => MINI_HILL.x0 + ((v - MINI_LO) / (HI - MINI_LO)) * (MINI_HILL.x1 - MINI_HILL.x0)
const MINI_STACK: Axis = { x0: 56, x1: 92 }

/** The closing card's two pictures: the hill narrows at 「怎么变窄」; the stack goes leaning easy, then 1600 questions. Exported for the tests. */
export function closingAt(t: number, b: Beats, still = false) {
  const narrow = move(t, b.narrow - 0.2, 1.4, still) * (1 - move(t, b.watchSe + 0.6, 1.2, still)) + move(t, b.x4, 1.2, still)
  const k = clamp01(narrow)
  const toEasy = move(t, b.toEasy - 0.2, 1.0, still)
  const pull = move(t, b.pull - 0.1, 1.2, still)
  const rows = STACKS.random.map((r, i) => {
    const e = STACKS.easy100[i]
    const f = STACKS.easy1600[i]
    const a = { est: lerp(r.est, e.est, toEasy), lo: lerp(r.lo, e.lo, toEasy), hi: lerp(r.hi, e.hi, toEasy) }
    const lo = lerp(a.lo, f.lo, pull)
    const hi = lerp(a.hi, f.hi, pull)
    return { ...r, est: lerp(a.est, f.est, pull), lo, hi, covers: lo <= TRUE_P && TRUE_P <= hi }
  })
  // 「把真实正确率拖向 50%」: the same 400-question exams slide to their 50% estimates, the dashed line with them
  const half = move(t, b.toHalf - 0.2, 1.4, still)
  const hill = half > 0 ? { from: 400, to: HALF_KEY, k: half } : { from: 100, to: 400, k }
  return { hill, p: lerp(TRUE_P, HALF_P, half), rows }
}

function ChapterSix({ t, b, still }: Scene) {
  if (t < b.todo1 - 1) return null
  const card = enter(t, b.todo1, 0.6)
  const c = closingAt(t, b, still)
  const left = card * lerp(0.35, 1, enter(t, b.lab1 - 0.4, 0.5))
  const right = card * lerp(0.35, 1, enter(t, b.lab2 - 0.4, 0.5))
  const base = 36
  return (
    <>
      <Svg>
        <Hill ax={MINI_HILL} hill={c.hill} m={EXAMS} base={base} h={17} o={left} lo0={MINI_LO} nb={MINI_BINS} />
        <path d={`M${MINI_HILL.x0} ${base}H${MINI_HILL.x1}`} stroke={MUTED} strokeWidth={0.18} opacity={left} />
        <path d={`M${fx(miniX(c.p))} ${base}V${base - 19}`} stroke={TRUTH_C} strokeWidth={0.18} strokeDasharray="0.6 0.45" opacity={left} />
        <Stack ax={MINI_STACK} rows={c.rows} o={right} grow={() => 1} colour={1} top={17} bottom={35} width={0.16} />
        <path d={`M${fx(X(MINI_STACK, TRUE_P))} 36V16`} stroke={TRUTH_C} strokeWidth={0.18} strokeDasharray="0.6 0.45" opacity={right} />
      </Svg>
      <T x={6} y={11} size={3} weight={600} o={left} anchor="start">
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={6} y={41} size={2.5} o={left * enter(t, b.dragN - 0.2, 0.4)} anchor="start">
        拖动「{N_LABEL}」，看山怎么变窄
      </T>
      <T x={6} y={45.5} size={2.5} color={SE_C} o={left * enter(t, b.watchSe - 0.2, 0.4)} anchor="start">
        盯住标准误：题数 ×4 时减到多少
      </T>
      <T x={6} y={50} size={2.4} o={left * enter(t, b.toHalf - 0.2, 0.4)} anchor="start">
        把「{P_LABEL}」拖向 50%
      </T>
      <T x={54} y={11} size={3} weight={600} o={right} anchor="start">
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={54} y={41} size={2.5} o={right * enter(t, b.count - 0.2, 0.4)} anchor="start">
        先看盖住真实正确率的有几个
      </T>
      <T x={54} y={45.5} size={2.5} color={MISS_C} o={right * enter(t, b.toEasy - 0.2, 0.4)} anchor="start">
        再换成「{SAMPLING_LABEL.easy}」，把题数拉大
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "抽样与估计",
  audio,
  timing,
  // the hundred intervals, coloured, with the count on the right
  poster: timing.beats.hit95 + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function StatisticsFilm() {
  return <LessonFilm film={film} />
}
