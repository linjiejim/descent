import * as React from "react"
import { fixed } from "@/lab"
import { COUNTS, PIXELS, POOLED, SIZE, applyAt, convolve, maxAbs, shift, strongest } from "@/widgets/representations/cnn"
import { LEARNED, NET, digitOf } from "@/widgets/representations/data"
import { choice, DEFAULT_DIGIT, DEFAULT_KERNEL, HAND_CHOICES } from "@/widgets/representations/kernels"
import { ImageCells, MapCells, KERNEL_C, MARK_C, NEG_C, POS_C } from "@/widgets/representations/pics"
import { shiftReport } from "@/widgets/representations/shifting"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 卷积, 3 min 30 s (draft timing), six chapters. One picture carries the whole film: the lesson's own digit 7 on the
 * left, and on the right what the 「竖的边」 kernel makes of it (the lesson's first experiment, same data, same
 * functions). Every number on screen is computed from them.
 *
 * 1 图为什么不直接连
 *   the 7 comes in on a 28 × 28 grid (784 cells) → an empty 28 × 28 output opens on the right and one cell of it fans
 *   out to every pixel (784 thin lines, one weight each) → 614,656 lands on a card (the other 783 cells would each
 *   have their own fan) → the 7 slides three cells right while the fan fades: the weights tied to it are another
 *   batch → the fan and the output give way to two 3 × 3 windows on the 7, on two places with the same kind of
 *   stroke (一小块, 哪儿都可能出现).
 * 2 核、窗口和特征图           carried by the 7 and its windows, which stay
 *   a 3 × 3 kernel card comes in (卷积核) → one window on the 7 and its nine values, the products, the sum (点积 is the
 *   previous lesson's) → the window steps one cell, then sweeps the whole picture while the map on the right fills in
 *   behind it (特征图, 卷积 as Terms) → the window goes to the corner, the 7 gets a ring of zeros (补一圈零).
 * 3 权重共享                  carried by the kernel card, which stays in the middle
 *   four windows on the 7, one kernel card feeding all of them (同一个核, 权重共享) → two bars: 9 against 614,656
 *   (the 9 is a sliver) → the same patch on the 7 and on a copy moved three cells: the same nine numbers, the same sum
 *   → the kernel card's numbers turn into a learned kernel's → the four hand-written kernels line up.
 * 4 图挪了，结果跟着挪         carried by the 7 and its map, which both slide
 *   the 7 slides three cells right, the map follows a beat later (the cause comes first) → the map slides back and
 *   the gap against the original, 0.000, lands → the biggest cell and its number, before and after → one fixed cell
 *   and its two values: following is not staying the same.
 * 5 池化                      carried by the map, which glides left and gives the picture to the pooled one
 *   2 × 2 blocks drawn over the map, one block's four numbers and the biggest of them → the 14 × 14 pooled map grows
 *   on the right → the paper's line about resolution and sensitivity (attributed) → the question for the experiment.
 * 6 接下来动手做什么           the picture fades; the two experiments by their titles on the page, and what to watch
 *
 * Times come only from beats (b.*), so the picture follows the voice if lines move. film.test.ts checks the numbers the
 * narration says against the lesson's functions.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const BORDER = "var(--border)"
const BG = "var(--background)"

// ── the data: everything below is computed, nothing typed in ─────────────────
const DIGIT = digitOf(DEFAULT_DIGIT).img
const VK = choice(DEFAULT_KERNEL)!.weights
const BASE = convolve(DIGIT, VK)
const NORM = maxAbs(BASE)
const BEST = strongest(BASE)
const SHIFT = 3
/** Chapter 1's slide of the 7, big enough to read as 「换了位置」. */
const SLIDE1 = 6
const REP = shiftReport(DIGIT, VK, SHIFT, 0)
const POOLED_BASE = REP.base.pooled
const POOL_NORM = maxAbs(POOLED_BASE)
/** The window of chapters 2 and 3: on the strongest cell of the map. */
const P0: [number, number] = [BEST.r, BEST.c]
const HERE = applyAt(DIGIT, VK, P0[0], P0[1])
/** The same patch on the 7 moved three cells right: the second window of 「同样的图案」. */
const MOVED = shift(DIGIT, SHIFT, 0)
const THERE = applyAt(MOVED, VK, P0[0], P0[1] + SHIFT)
const LEARNED_1 = LEARNED[0].weights

/** The two cells where the map is strongest and at least 8 cells apart: the two windows of chapter 1. */
const TWO_SPOTS: [number, number][] = (() => {
  const cells = BASE.map((v, i) => ({ v, r: Math.floor(i / SIZE), c: i % SIZE })).sort((a, b) => b.v - a.v)
  const first = cells[0]
  const second = cells.find((x) => Math.hypot(x.r - first.r, x.c - first.c) >= 8)!
  return [
    [first.r, first.c],
    [second.r, second.c],
  ]
})()
/** The block of the pooled map that holds the strongest cell: chapter 5's four numbers. */
const BLOCK: [number, number] = [Math.floor(BEST.r / 2), Math.floor(BEST.c / 2)]
const BLOCK_VALUES = [0, 1, 2, 3].map((k) => BASE[(BLOCK[0] * 2 + Math.floor(k / 2)) * SIZE + BLOCK[1] * 2 + (k % 2)])
/** Four windows for 「同一个核」. */
const STAMPS: [number, number][] = [P0, [P0[0] + 6, P0[1] - 9], [P0[0] - 5, P0[1] - 8], [P0[0] + 8, P0[1] + 2]].map(([r, c]) => [Math.min(SIZE - 2, Math.max(1, r)), Math.min(SIZE - 2, Math.max(1, c))] as [number, number])

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  dense: COUNTS.dense,
  shared: COUNTS.shared,
  pixels: PIXELS,
  side: SIZE,
  pooledSide: POOLED,
  shift: SHIFT,
  mapGap: REP.mapGap,
  best: { value: BEST.value, r: BEST.r, c: BEST.c },
  bestAfter: { value: REP.best.value, r: REP.best.r, c: REP.best.c },
  patchSame: HERE.patch.every((p, i) => p === THERE.patch[i]),
  sumHere: HERE.sum,
  sumThere: THERE.sum,
  blockMax: Math.max(...BLOCK_VALUES),
  pooledAt: POOLED_BASE[BLOCK[0] * POOLED + BLOCK[1]],
  twoSpots: TWO_SPOTS,
  learnedNet: { params: NET.params, convParams: NET.convParams },
}

// ── layout: stage units (100 × 56.25) ────────────────────────────────────────
interface Grid {
  x: number
  y: number
  s: number
  n: number
}
const IMG: Grid = { x: 3.5, y: 12, s: 1.15, n: SIZE }
const MAP: Grid = { x: 64.3, y: 12, s: 1.15, n: SIZE }
const extent = (g: Grid) => g.n * g.s
/** Pooled map: cells twice the size, half as many. */
const POOL_G: Grid = { x: 62.5, y: 12, s: 2.3, n: POOLED }
const MAP_LEFT: Grid = { x: 5, y: 12, s: 1.15, n: SIZE }

const fx = (v: number) => v.toFixed(2)
const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))

// ── small drawing parts ──────────────────────────────────────────────────────
/** A group placed on grid `g`, moved by (dx, dy) cells. */
function On({ g, dx = 0, dy = 0, o = 1, children }: { g: Grid; dx?: number; dy?: number; o?: number; children: React.ReactNode }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o} transform={`translate(${fx(g.x + dx * g.s)} ${fx(g.y + dy * g.s)}) scale(${g.s})`}>
      {children}
    </g>
  )
}

/** The square a picture sits in. */
function Box({ g, o = 1, stroke = BORDER, dashed }: { g: Grid; o?: number; stroke?: string; dashed?: boolean }) {
  if (o <= 0.002) return null
  const e = extent(g)
  return <rect x={g.x} y={g.y} width={e} height={e} fill="none" stroke={stroke} strokeWidth={0.18} strokeDasharray={dashed ? "0.8 0.6" : undefined} opacity={o} />
}

/** A 3 × 3 window centred on cell (r, c) of grid `g`. */
function Win({ g, r, c, o = 1, color = KERNEL_C, width = 0.22, span = 3 }: { g: Grid; r: number; c: number; o?: number; color?: string; width?: number; span?: 1 | 3 }) {
  if (o <= 0.002) return null
  const h = (span - 1) / 2
  return <rect x={g.x + (c - h) * g.s} y={g.y + (r - h) * g.s} width={span * g.s} height={span * g.s} fill="none" stroke={color} strokeWidth={width} opacity={o} />
}

/** The centre of cell (r, c) of grid `g`. */
const mid = (g: Grid, r: number, c: number) => [g.x + (c + 0.5) * g.s, g.y + (r + 0.5) * g.s] as const

/** A 3 × 3 card of numbers, centred at (cx, cy). */
function Card({ cx, cy, values, o = 1, color = FG, fmt = f2, bold }: { cx: number; cy: number; values: readonly number[]; o?: number; color?: string; fmt?: (v: number) => string; bold?: boolean }) {
  if (o <= 0.002) return null
  const w = 7.4
  const h = 3
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={cx - 1.5 * w} y={cy - 1.5 * h} width={3 * w} height={3 * h} fill={BG} stroke={color === FG ? BORDER : color} strokeWidth={0.2} />
          {[1, 2].map((k) => (
            <React.Fragment key={k}>
              <path d={`M${fx(cx - 1.5 * w + k * w)} ${fx(cy - 1.5 * h)}V${fx(cy + 1.5 * h)}`} stroke={BORDER} strokeWidth={0.1} />
              <path d={`M${fx(cx - 1.5 * w)} ${fx(cy - 1.5 * h + k * h)}H${fx(cx + 1.5 * w)}`} stroke={BORDER} strokeWidth={0.1} />
            </React.Fragment>
          ))}
        </g>
      </Svg>
      {values.map((v, i) => (
        <T key={i} x={cx + (((i % 3) - 1) * w)} y={cy + (Math.floor(i / 3) - 1) * h} size={2.4} color={color} weight={bold ? 600 : 400} o={o} className="tabular">
          {fmt(v)}
        </T>
      ))}
    </>
  )
}

/** Kernel numbers on the card: whole numbers as they are, others to two decimals. */
const fk = (v: number) => (Number.isInteger(v) ? String(v).replace("-", "−") : f2(v))

/** A straight line drawn up to `p`. */
function Seg({ a, b, p = 1, ...rest }: { a: readonly [number, number]; b: readonly [number, number]; p?: number } & React.SVGProps<SVGPathElement>) {
  if (p <= 0.001) return null
  const q = clamp01(p)
  return <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(a[0] + (b[0] - a[0]) * q)} ${fx(a[1] + (b[1] - a[1]) * q)}`} fill="none" {...rest} />
}

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene extends StageProps {
  /** How far the 7 has slid right in chapter 1's 「换了位置」, in cells. */
  slide1: number
}

function Stage({ t, b, still }: StageProps) {
  // chapter 1: the 7 slides three cells right and back
  const slide1 = SLIDE1 * (move(t, b.movedPlace - 0.3, 0.8, still) - move(t, b.local - 0.3, 0.7, still))
  const s: Scene = { t, b, still, slide1 }
  return (
    <>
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

// ── 1 图为什么不直接连 ─────────────────────────────────────────────────────────
/** One cell of the output fans out to all 784 pixels. */
const FAN_FROM = mid(MAP, 14, 14)
const FAN_PATH = (() => {
  let d = ""
  for (let i = 0; i < PIXELS; i++) {
    const [x, y] = mid(IMG, Math.floor(i / SIZE), i % SIZE)
    d += `M${fx(FAN_FROM[0])} ${fx(FAN_FROM[1])}L${fx(x)} ${fx(y)}`
  }
  return d
})()

function ChapterOne({ t, b, slide1 }: Scene) {
  if (t > b.kernel + 0.2) return null
  const img = enter(t, b.digit, 0.7)
  const gridLines = enter(t, b.grid - 0.2, 0.6) * (1 - enter(t, b.dense + 1, 0.5))
  const out = enter(t, b.dense + 0.3, 0.6) * (1 - enter(t, b.moved + 0.2, 0.5))
  const fan = enter(t, b.allIn - 0.2, 1.4) * (1 - 0.8 * enter(t, b.bigNum - 0.3, 0.5)) * (1 - enter(t, b.moved - 0.2, 0.5))
  const fade = 1 - enter(t, b.kernel - 0.4, 0.4)
  const card = spring(t, b.bigNum, { freq: 2.2, damp: 0.7 }) * (1 - enter(t, b.moved - 0.3, 0.4))
  const w1 = enter(t, b.smallBlock - 0.2, 0.5)
  const w2 = enter(t, b.anywhere - 0.2, 0.5)
  const ghost = enter(t, b.movedPlace - 0.3, 0.5) * (1 - enter(t, b.local - 0.3, 0.4))
  return (
    <>
      <Svg>
        <On g={IMG} o={img * fade * (slide1 > 0.001 ? 0 : 1)}>
          <ImageCells img={DIGIT} />
        </On>
        <Box g={IMG} o={img * fade} />
        {/* the 28 × 28 cell lines */}
        <g opacity={gridLines * 0.5 * fade} stroke={BORDER} strokeWidth={0.06}>
          <path
            d={Array.from({ length: SIZE + 1 }, (_, k) => `M${fx(IMG.x + k * IMG.s)} ${IMG.y}V${fx(IMG.y + extent(IMG))}M${IMG.x} ${fx(IMG.y + k * IMG.s)}H${fx(IMG.x + extent(IMG))}`).join("")}
          />
        </g>
        {/* the output */}
        <Box g={MAP} o={out} />
        <g opacity={out * fade}>
          <rect x={MAP.x + 14 * MAP.s} y={MAP.y + 14 * MAP.s} width={MAP.s} height={MAP.s} fill={KERNEL_C} />
        </g>
        <path d={FAN_PATH} stroke={MUTED} strokeWidth={0.05} opacity={fan * fade * 0.55} fill="none" />
        {/* two windows on the 7: the same kind of stroke in two places */}
        <Win g={IMG} r={TWO_SPOTS[0][0]} c={TWO_SPOTS[0][1]} o={w1 * fade} />
        <Win g={IMG} r={TWO_SPOTS[1][0]} c={TWO_SPOTS[1][1]} o={w2 * fade} />
      </Svg>
      <Svg>
        <On g={IMG} dx={slide1} o={slide1 > 0.001 ? fade : 0}>
          <ImageCells img={DIGIT} />
        </On>
      </Svg>
      <T x={IMG.x + extent(IMG) / 2} y={IMG.y + extent(IMG) + 3.6} size={2.8} color={MUTED} o={enter(t, b.grid, 0.5) * fade * (1 - enter(t, b.moved - 0.3, 0.4))} className="tabular">
        {SIZE} × {SIZE} = {PIXELS} 个格子
      </T>
      <T x={MAP.x + extent(MAP) / 2} y={MAP.y + extent(MAP) + 3.6} size={2.6} color={MUTED} o={out * fade * (1 - enter(t, b.bigNum - 0.3, 0.4))}>
        新图：同样 {SIZE} × {SIZE}
      </T>
      <T x={50} y={51.2} size={2.6} color={MUTED} o={enter(t, b.eachW - 0.2, 0.5) * fade * (1 - enter(t, b.bigNum - 0.3, 0.4)) * fan}>
        新图里每一格：784 条线，每条一个权重
      </T>
      {/* the count lands on a card over the fan */}
      <Svg>
        <rect x={34} y={20} width={32} height={15} rx={1} fill={BG} stroke={BORDER} strokeWidth={0.2} opacity={card * fade} />
      </Svg>
      <T x={50} y={26.2} size={5.2} weight={600} color={NEG_C} o={card * fade} scale={0.85 + 0.15 * card} className="tabular">
        {COUNTS.dense.toLocaleString("en-US")}
      </T>
      <T x={50} y={31.6} size={2.6} color={MUTED} o={card * fade}>
        这一层的权重个数（不算偏置）
      </T>
      <T x={50} y={51.2} size={2.8} color={MUTED} o={ghost * fade}>
        图案换了位置：用到的是另一批权重
      </T>
      <T x={50} y={51.2} size={2.6} color={MUTED} o={w1 * fade * (1 - enter(t, b.kernel - 0.6, 0.3))}>
        像边缘这样的线索，常看附近几个像素就够；同样的线条，图里哪儿都可能有
      </T>
    </>
  )
}

// ── 2 核、窗口和特征图 ─────────────────────────────────────────────────────────
/** Where the window is in chapter 2: on the strongest cell, one cell right, then sweeping the picture, then the corner. */
function windowAt(t: number, b: Beats, still: boolean): { r: number; c: number; sweeping: number; cells: number } {
  const stepOne = move(t, b.slideOne, 0.5, still)
  const sweep = move(t, b.whole, still ? 0.2 : Math.max(1.5, b.fmap + 0.8 - b.whole), still)
  const corner = move(t, b.padWord - 0.4, 0.8, still)
  let r = P0[0]
  let c = P0[1] + Math.round(stepOne)
  let cells = 0
  if (t >= b.whole - 0.01) {
    const k = Math.min(PIXELS - 1, Math.floor(sweep * (PIXELS - 1)))
    r = Math.floor(k / SIZE)
    c = k % SIZE
    cells = k + 1
  }
  if (corner > 0) {
    r = Math.round(lerp(r, 0, corner))
    c = Math.round(lerp(c, 0, corner))
  }
  return { r, c, sweeping: sweep > 0.001 && sweep < 0.999 ? 1 : 0, cells: t >= b.whole - 0.01 ? Math.max(cells, 0) : 0 }
}

/** Columns of the map filled in so far: the single cell under the window before the sweep. */
function ChapterTwo({ t, b, still }: Scene) {
  if (t < b.kernel - 0.5 || t > b.shift + 0.5) return null
  // the chapter lives from the kernel card to the end of chapter 3; chapter 3 reuses these parts
  const w = windowAt(t, b, still)
  const live = enter(t, b.kernel - 0.4, 0.5) * (1 - enter(t, b.share + 0.5, 0.5))
  const img = Math.max(enter(t, b.kernel - 0.4, 0.5), 0)
  const barsF = enter(t, b.nineWord - 0.3, 0.6) * (1 - enter(t, b.patt - 0.4, 0.4))
  const gone = enter(t, b.learned - 0.4, 0.4)
  const handF = enter(t, b.handmade - 0.4, 0.5) * (1 - enter(t, b.shift - 0.5, 0.4))
  const hide = enter(t, b.convWord - 0.8, 0.4) * (1 - enter(t, b.padWord - 0.5, 0.4))
  const cardO = enter(t, b.kernel + 0.6, 0.5) * (1 - hide) * (1 - enter(t, b.share - 0.3, 0.5))
  const patchO = enter(t, b.placeIt, 0.5) * (1 - 0.75 * w.sweeping) * (1 - hide) * (1 - enter(t, b.share - 0.3, 0.5))
  const prodO = enter(t, b.multWord, 0.5) * (1 - 0.75 * w.sweeping) * (1 - hide) * (1 - enter(t, b.share - 0.3, 0.5))
  const sumO = enter(t, b.addUp, 0.5) * (1 - 0.75 * w.sweeping) * (1 - hide) * (1 - enter(t, b.share - 0.3, 0.5))
  const here = applyAt(DIGIT, VK, w.r, w.c)
  const onePoint = t < b.whole - 0.01
  const mapO = enter(t, b.addUp - 0.2, 0.5)
  const ring = enter(t, b.padWord - 0.6, 0.6) * (1 - enter(t, b.share - 0.4, 0.4))
  // the map filled so far: one cell for each position the window has been on
  const shown = React.useMemo(() => BASE, [])
  const fill = t >= b.whole - 0.01 ? w.cells : 0
  const part = shown.map((v, i) => (i < fill || i === P0[0] * SIZE + P0[1] || i === P0[0] * SIZE + P0[1] + 1 ? v : 0))
  // before the sweep: the strongest cell and its neighbour only
  const lit1 = t >= b.addUp + 0.4
  const lit2 = t >= b.slideOne + 0.5
  const two = (i: number) => (lit1 && i === P0[0] * SIZE + P0[1]) || (lit2 && i === P0[0] * SIZE + P0[1] + 1)
  const first = shown.map((v, i) => (two(i) ? v : 0))
  const mapCells = t < b.whole - 0.01 ? first : part
  return (
    <>
      <Svg>
        {/* the 7 stays from chapter 1; the windows and the map come in */}
        <On g={IMG} o={img * (1 - enter(t, b.shift - 0.3, 0.3)) * (1 - 0.85 * handF) * (1 - 0.9 * barsF)}>
          <ImageCells img={DIGIT} />
        </On>
        <Box g={IMG} o={img * (1 - enter(t, b.shift - 0.3, 0.3)) * (1 - 0.85 * handF) * (1 - 0.9 * barsF)} />
        <g opacity={ring}>
          <rect x={IMG.x - IMG.s} y={IMG.y - IMG.s} width={extent(IMG) + 2 * IMG.s} height={extent(IMG) + 2 * IMG.s} fill="none" stroke={MARK_C} strokeWidth={0.2} strokeDasharray="0.9 0.6" />
        </g>
        <Win g={IMG} r={w.r} c={w.c} o={enter(t, b.placeIt - 0.1, 0.4) * live} />
        <Box g={MAP} o={mapO * (1 - enter(t, b.shift - 0.3, 0.3)) * (1 - 0.9 * barsF) * (1 - 0.9 * handF) * (1 - gone)} />
        <On g={MAP} o={mapO * (1 - enter(t, b.shift - 0.3, 0.3)) * (1 - 0.9 * barsF) * (1 - 0.9 * handF) * (1 - gone)}>
          <MapCells map={mapCells} norm={NORM} />
        </On>
        <Win g={MAP} r={w.r} c={w.c} span={1} o={mapO * live * (onePoint || w.sweeping ? 1 : 0)} width={0.3} />
      </Svg>
      {/* the numbers in the middle: window, kernel, products, sum */}
      <T x={39.5} y={10.6} size={2.4} anchor="start" color={MUTED} o={patchO}>
        窗口下的 9 个值
      </T>
      <Card cx={50} cy={16.5} values={here.patch} o={patchO} />
      <T x={39.5} y={23.2} size={2.4} anchor="start" color={MUTED} o={cardO}>
        核（9 个权重）
      </T>
      <T x={60} y={23.2} size={3} color={MUTED} o={patchO}>
        ×
      </T>
      <Card cx={50} cy={30} values={[...VK]} o={cardO} color={KERNEL_C} fmt={fk} bold />
      <T x={39.5} y={36.6} size={2.4} anchor="start" color={MUTED} o={prodO}>
        对应相乘
      </T>
      <T x={60} y={36.6} size={3} color={MUTED} o={prodO}>
        =
      </T>
      <Card cx={50} cy={43.5} values={here.products} o={prodO} />
      <T x={50} y={51.2} size={3.4} weight={600} color={KERNEL_C} o={sumO} className="tabular">
        加起来 = {f2(here.sum)}
      </T>
      <T x={50} y={54.4} size={2.2} color={MUTED} o={sumO * (onePoint ? 1 : 0)}>
        各项四舍五入，合计用原值
      </T>
      <Term x={50} y={6.8} word="卷积核" gloss="" o={enter(t, b.kernelWord - 0.1, 0.4) * (1 - enter(t, b.mult - 0.3, 0.4))} size={4.2} />
      <Term x={50} y={6.8} word="点积" gloss="" o={enter(t, b.dotWord - 0.1, 0.4) * (1 - enter(t, b.slide - 0.4, 0.4))} size={4.2} color={KERNEL_C} />
      <T x={IMG.x + extent(IMG) / 2} y={IMG.y + extent(IMG) + 3.4} size={2.6} color={MUTED} o={enter(t, b.placeIt, 0.5) * (1 - enter(t, b.share - 0.4, 0.4)) * (1 - enter(t, b.padWord - 0.8, 0.3))}>
        图：框是核贴着的窗口
      </T>
      <T x={MAP.x + extent(MAP) / 2} y={MAP.y + extent(MAP) + 3.4} size={2.6} color={MUTED} o={mapO * (1 - enter(t, b.share - 0.4, 0.4)) * (1 - enter(t, b.fmapWord - 0.5, 0.3))}>
        每个位置一个数
      </T>
      <Term x={MAP.x + extent(MAP) / 2} y={MAP.y + extent(MAP) + 4} word="特征图" gloss="" o={enter(t, b.fmapWord - 0.1, 0.4) * (1 - enter(t, b.pad - 0.4, 0.4))} size={3.8} color={POS_C} />
      <Term x={50} y={26} word="卷积" gloss="核贴在每个位置，各算一次点积" o={enter(t, b.convWord, 0.4) * (1 - enter(t, b.pad - 0.5, 0.3))} size={6} />
      <T x={IMG.x + extent(IMG) / 2} y={IMG.y + extent(IMG) + 3.4} size={2.6} color={MARK_C} o={ring} weight={600}>
        边上补一圈 0
      </T>
    </>
  )
}

// ── 3 权重共享 ────────────────────────────────────────────────────────────────
function ChapterThree({ t, b, still }: Scene) {
  if (t < b.share - 0.6 || t > b.shift + 0.5) return null
  const inn = enter(t, b.share - 0.4, 0.6)
  const out = enter(t, b.shift - 0.5, 0.4)
  const stamps = enter(t, b.sameKernel - 0.2, 0.5) * (1 - enter(t, b.nineWord - 0.4, 0.4))
  const hand = enter(t, b.handmade - 0.4, 0.5) * (1 - out)
  const kernelCard = inn * (1 - out) * (1 - hand)
  const bars = enter(t, b.nineWord - 0.45, 0.5) * (1 - enter(t, b.patt - 0.4, 0.4))
  // the kernel card is gone before the weight counts come in: never two lines of text at once
  const cardOut = enter(t, b.nineWord - 0.95, 0.4)
  const growBig = move(t, b.vsWord - 0.3, 0.9, still)
  const patt = enter(t, b.samePatt - 0.5, 0.5) * (1 - enter(t, b.learned - 0.4, 0.4))
  const toLearned = move(t, b.learnedWord - 0.2, 0.8, still)
  const kernelValues = VK.map((v, i) => lerp(v, LEARNED_1[i], toLearned))
  const learnedTag = enter(t, b.learned, 0.4) * (1 - out) * (1 - hand)
  const ghost = enter(t, b.samePatt - 0.5, 0.5) * (1 - enter(t, b.learned - 0.4, 0.4))
  return (
    <>
      <Svg>
        <Box g={IMG} o={0} />
        {/* the 7 moved three cells, faint: a second copy for 同样的图案 */}
        <On g={IMG} dx={SHIFT} o={ghost * 0.45}>
          <ImageCells img={DIGIT} color={MUTED} />
        </On>
        {STAMPS.map(([r, c], i) => (
          <React.Fragment key={i}>
            <Win g={IMG} r={r} c={c} o={stamps * enter(t, b.sameKernel + 0.15 * i, 0.4)} />
            <Seg a={[50 - 6.9, 30]} b={[IMG.x + (c + 0.5) * IMG.s, IMG.y + (r + 0.5) * IMG.s]} p={stamps * enter(t, b.sameKernel + 0.15 * i, 0.6)} stroke={KERNEL_C} strokeWidth={0.14} opacity={0.5} />
          </React.Fragment>
        ))}
        <Win g={IMG} r={P0[0]} c={P0[1]} o={patt} />
        <Win g={IMG} r={P0[0]} c={P0[1] + SHIFT} o={patt} color={MARK_C} />
      </Svg>
      <Card cx={50} cy={30} values={kernelValues} o={kernelCard * (1 - cardOut) * (1 - patt)} color={KERNEL_C} fmt={fk} bold />
      <T x={50} y={23.2} size={2.4} color={MUTED} o={kernelCard * (1 - cardOut) * (1 - patt) * enter(t, b.share + 0.5, 0.4)}>
        同一个核，9 个权重
      </T>
      <Term x={50} y={9} word="权重共享" gloss="" o={enter(t, b.shareWord - 0.1, 0.4) * (1 - enter(t, b.nine - 0.4, 0.4))} size={4.6} color={KERNEL_C} />
      <T x={50} y={15} size={2.6} color={MUTED} o={bars}>
        一张灰度图，一个 3 × 3 的核，所有位置共用
      </T>
      <T x={50} y={22.5} size={4.4} weight={600} color={KERNEL_C} o={bars} className="tabular">
        {COUNTS.shared} 个权重
      </T>
      <T x={50} y={31} size={2.6} color={MUTED} o={bars * growBig}>
        前面那种：每个新数都连全部 {PIXELS} 格
      </T>
      <T x={50} y={38.5} size={4.4} weight={600} color={NEG_C} o={bars * growBig} className="tabular">
        {COUNTS.dense.toLocaleString("en-US")} 个权重
      </T>
      <T x={50} y={45} size={3} weight={600} o={bars * growBig} className="tabular">
        约 {(COUNTS.dense / COUNTS.shared / 10000).toFixed(1)} 万倍
      </T>
      {/* 同样的图案: the same nine numbers in both places, the same sum */}
      <T x={39.5} y={10.6} size={2.4} anchor="start" color={MUTED} o={patt} className="tabular">
        图里这一处的 9 个值
      </T>
      <Card cx={50} cy={16.5} values={HERE.patch} o={patt} />
      <T x={39.5} y={23} size={2.4} anchor="start" color={MARK_C} o={patt}>
        挪了 {SHIFT} 格的图，同一处
      </T>
      <Card cx={50} cy={29.5} values={THERE.patch} o={patt} color={MARK_C} />
      <T x={50} y={37.6} size={2.6} color={MUTED} o={patt}>
        都乘同一个核，加起来
      </T>
      <T x={50} y={43} size={4.2} weight={600} color={KERNEL_C} o={patt} className="tabular">
        {f2(HERE.sum)} = {f2(THERE.sum)}
      </T>
      <T x={MAP.x + extent(MAP) / 2} y={MAP.y + extent(MAP) + 3.4} size={2.2} color={MUTED} o={patt * (1 - out)}>
        每格只显示两位小数，合计用精确值
      </T>
      <T x={50} y={50} size={2.6} color={MUTED} o={learnedTag}>
        {toLearned < 0.5 ? "手写的核：竖的边" : "训练学出来的核（8 个里的第 1 个）"}
      </T>
      <HandKernels t={t} o={hand} />
      <T x={IMG.x + extent(IMG) / 2} y={IMG.y + extent(IMG) + 3.4} size={2.6} color={MUTED} o={Math.max(stamps, patt) * (1 - out)}>
        {patt > 0.5 ? "浅色：同一张图挪了 3 格" : "同一个核，贴在四个位置"}
      </T>
    </>
  )
}

/** The lesson's four hand-written kernels in a row, under their names. */
function HandKernels({ t, o }: { t: number; o: number }) {
  void t
  if (o <= 0.002) return null
  return (
    <>
      {HAND_CHOICES.map((c, i) => {
        const cx = 14 + i * 24
        return (
          <React.Fragment key={c.id}>
            <Card cx={cx} cy={28} values={[...c.weights]} o={o} color={KERNEL_C} fmt={(v) => (Number.isInteger(v) ? String(v).replace("-", "−") : "⅑")} bold />
            <T x={cx} y={34.8} size={2.6} color={MUTED} o={o}>
              {c.label}
            </T>
          </React.Fragment>
        )
      })}
    </>
  )
}

// ── 4 图挪了，结果跟着挪 ───────────────────────────────────────────────────────
function ChapterFour({ t, b, still }: Scene) {
  if (t < b.shift - 0.6 || t > b.pool + 0.5) return null
  const inn = enter(t, b.shift - 0.5, 0.6)
  const out = enter(t, b.pool - 0.5, 0.5)
  const imgMove = move(t, b.moveRight, 1.0, still) - move(t, b.identical - 0.8, 0.9, still)
  const mapMove = move(t, b.followMap + 0.1, 1.0, still) - move(t, b.identical - 0.6, 0.9, still)
  const dx = SHIFT * imgMove
  const ringTo = move(t, b.strongest + 0.2, 0.8, still) * (1 - move(t, b.notinv - 0.3, 0.6, still))
  const again = move(t, b.notInv + 0.4, 0.9, still)
  const slid = mapMove + ringTo + again
  const dm = SHIFT * slid
  const frame = pulse(t, b.insideFrame, 1.2)
  const gap = spring(t, b.identical + 0.5, { freq: 2.2, damp: 0.7 })
  const cellO = enter(t, b.notinv + 0.1, 0.5) * (1 - out)
  // 图 / 往右挪了: the old label is gone before the new one comes in
  const imgOut = Math.min(1, imgMove * 4)
  const imgIn = Math.min(1, Math.max(0, (imgMove - 0.4) * 3))
  const mapOut = Math.min(1, mapMove * 4)
  const mapIn = Math.min(1, Math.max(0, (mapMove - 0.4) * 3))
  const mapRef = ringTo + again > 0.02
  const fixedCell = BEST
  const before = BASE[fixedCell.r * SIZE + fixedCell.c]
  const after = REP.map[fixedCell.r * SIZE + fixedCell.c]
  const [bx, by] = mid(MAP, BEST.r, BEST.c)
  const [ax, ay] = mid(MAP, REP.best.r, REP.best.c)
  const rings = enter(t, b.strongest - 0.1, 0.4) * (1 - enter(t, b.notinv - 0.3, 0.4))
  return (
    <>
      <Svg>
        <Box g={IMG} o={inn * (1 - out)} />
        <On g={IMG} dx={dx} o={inn * (1 - out)}>
          <ImageCells img={DIGIT} />
        </On>
        {/* the pale original where it was */}
        <On g={IMG} o={inn * (1 - out) * 0.3 * Math.min(1, imgMove * 3)}>
          <ImageCells img={DIGIT} color={MUTED} />
        </On>
        <Box g={MAP} o={inn * (1 - out)} />
        <On g={MAP} dx={dm} o={inn * (1 - out)}>
          <MapCells map={BASE} norm={NORM} />
        </On>
        <On g={MAP} o={inn * (1 - out) * 0.25 * Math.min(1, slid * 3)}>
          <MapCells map={BASE} norm={NORM} />
        </On>
        {/* the frame the strokes must stay inside */}
        <Box g={IMG} o={frame} stroke={MARK_C} />
        {/* the strongest cell before and after */}
        <circle cx={bx} cy={by} r={1.7} fill="none" stroke={MARK_C} strokeWidth={0.22} strokeDasharray="0.5 0.4" opacity={rings * Math.min(1, slid * 3 + 0.0001) * 0.7} />
        <circle cx={lerp(bx, ax, ringTo)} cy={lerp(by, ay, ringTo)} r={1.7} fill="none" stroke={MARK_C} strokeWidth={0.3} opacity={rings} />
        <Seg a={[bx + 1.7, by]} b={[ax - 1.7, ay]} p={ringTo} stroke={MARK_C} strokeWidth={0.2} />
        {/* one fixed cell of the map */}
        <circle cx={bx} cy={by} r={1.5} fill="none" stroke={KERNEL_C} strokeWidth={0.4} opacity={cellO} />
      </Svg>
      <T x={IMG.x + extent(IMG) / 2} y={IMG.y + extent(IMG) + 3.4} size={2.8} color={MUTED} o={inn * (1 - out) * (1 - imgOut) * enter(t, b.shift, 0.4)}>
        {mapRef ? "图（没动，作参考）" : "图"}
      </T>
      <T x={IMG.x + extent(IMG) / 2} y={IMG.y + extent(IMG) + 3.4} size={2.8} color={MUTED} o={inn * (1 - out) * imgIn * (1 - enter(t, b.identical - 0.6, 0.4))} className="tabular">
        往右挪了 {SHIFT} 格
      </T>
      <T x={MAP.x + extent(MAP) / 2} y={MAP.y + extent(MAP) + 3.4} size={2.8} color={POS_C} o={inn * (1 - out) * mapIn * (1 - enter(t, b.identical - 0.6, 0.4))} className="tabular">
        特征图也挪了 {SHIFT} 格
      </T>
      <T x={MAP.x + extent(MAP) / 2} y={MAP.y + extent(MAP) + 3.4} size={2.8} color={MUTED} o={inn * (1 - out) * (1 - mapOut) * enter(t, b.shift, 0.4)}>
        {mapRef ? `特征图往右挪了 ${SHIFT} 格` : "特征图"}
      </T>
      <T x={50} y={26} size={2.6} color={MARK_C} o={frame * 0.9}>
        笔画和响应还在画面里
      </T>
      <T x={50} y={24} size={2.6} color={MUTED} o={enter(t, b.identical, 0.4) * (1 - enter(t, b.strongest - 0.4, 0.4))}>
        挪回来，和原来的最大差
      </T>
      <T x={50} y={29.6} size={5} weight={600} color={KERNEL_C} o={gap * (1 - enter(t, b.strongest - 0.4, 0.4))} scale={0.85 + 0.15 * gap} className="tabular">
        {fixed(REP.mapGap, 3)}
      </T>
      <T x={50} y={24} size={2.6} color={MUTED} o={rings}>
        特征图里最大的数
      </T>
      <T x={50} y={29.6} size={3.8} weight={600} color={MARK_C} o={rings} className="tabular">
        {f2(BEST.value)}　→　{f2(REP.best.value)}
      </T>
      <T x={50} y={34.4} size={2.6} color={MUTED} o={rings * enter(t, b.onlyPos, 0.4)}>
        数值没变，位置挪了
      </T>
      <T x={50} y={24} size={2.6} color={MUTED} o={cellO}>
        同一个位置（紫圈）上的数
      </T>
      <T x={50} y={29.6} size={3.8} weight={600} color={KERNEL_C} o={cellO} className="tabular">
        {f2(before)}　→　{again > 0.97 ? f2(after) : "？"}
      </T>
      <Term x={50} y={36.6} word="跟着挪，不是不变" gloss="" o={enter(t, b.notInv - 0.1, 0.4) * (1 - out)} size={3.6} />
    </>
  )
}

// ── 5 池化 ────────────────────────────────────────────────────────────────────
function ChapterFive({ t, b, still }: Scene) {
  if (t < b.pool - 0.6 || t > b.todo1 + 0.5) return null
  const inn = enter(t, b.pool - 0.5, 0.6)
  const out = enter(t, b.todo1 - 0.4, 0.4)
  const toLeft = move(t, b.pool, 1.0, still)
  const gx = lerp(MAP.x, MAP_LEFT.x, toLeft)
  const g: Grid = { ...MAP, x: gx }
  const blocks = enter(t, b.pool + 0.8, 0.6)
  const callout = enter(t, b.twoByTwo - 0.1, 0.5) * (1 - enter(t, b.half - 0.3, 0.4))
  const pick = enter(t, b.keepMax - 0.1, 0.4)
  const pooledShown = enter(t, b.poolWord + 0.2, 0.5)
  const grow = move(t, b.poolWord + 0.2, 1.4, still)
  // pooled cells appear row by row
  const rowsShown = Math.ceil(grow * POOLED)
  const part = POOLED_BASE.map((v, i) => (Math.floor(i / POOLED) < rowsShown ? v : 0))
  const paper = enter(t, b.paper - 0.1, 0.5) * (1 - enter(t, b.see - 0.3, 0.4))
  const see = enter(t, b.see, 0.5) * (1 - out)
  const seeMove = move(t, b.see - 0.2, 0.9, still)
  const PG: Grid = { ...POOL_G, x: lerp(POOL_G.x, 14, seeMove) }
  const PR: Grid = { ...POOL_G, x: 54 }
  const keep = 1 - seeMove
  const [bx, by] = [g.x + BLOCK[1] * 2 * g.s, g.y + BLOCK[0] * 2 * g.s]
  const lines = Array.from({ length: POOLED + 1 }, (_, k) => `M${fx(g.x + k * 2 * g.s)} ${fx(g.y)}V${fx(g.y + extent(g))}M${fx(g.x)} ${fx(g.y + k * 2 * g.s)}H${fx(g.x + extent(g))}`).join("")
  return (
    <>
      <Svg>
        <Box g={g} o={inn * (1 - out) * (1 - 0.8 * paper) * keep} />
        <On g={g} o={inn * (1 - out) * (1 - 0.8 * paper) * keep}>
          <MapCells map={BASE} norm={NORM} />
        </On>
        <path d={lines} stroke={FAINT} strokeWidth={0.07} opacity={blocks * (1 - out) * (1 - 0.6 * pooledShown) * keep} fill="none" />
        <rect x={bx} y={by} width={2 * g.s} height={2 * g.s} fill="none" stroke={KERNEL_C} strokeWidth={0.28} opacity={callout * keep} />
        <Box g={PG} o={pooledShown * (1 - out) * (1 - 0.8 * paper)} />
        <Box g={PR} o={see} dashed stroke={MARK_C} />
        <On g={PG} o={pooledShown * (1 - out) * (1 - 0.8 * paper)}>
          <MapCells map={part} size={POOLED} norm={POOL_NORM} />
        </On>
      </Svg>
      {/* one block: its four numbers, and the biggest */}
      <Card2 values={BLOCK_VALUES} o={callout} pick={pick} />
      <Term x={50} y={6.8} word="最大池化" gloss="" o={enter(t, b.poolWord - 0.1, 0.4) * (1 - enter(t, b.noWeights - 0.3, 0.4))} size={4.4} />
      <T x={50} y={8} size={3} weight={600} color={MUTED} o={enter(t, b.noWeights - 0.1, 0.4) * (1 - enter(t, b.half - 0.3, 0.4))}>
        没有要学的权重
      </T>
      <T x={g.x + extent(g) / 2} y={g.y + extent(g) + 3.4} size={2.6} color={MUTED} o={inn * (1 - out) * keep} className="tabular">
        特征图 {SIZE} × {SIZE}
      </T>
      <T x={PG.x + extent(PG) / 2} y={PG.y + extent(PG) + 3.4} size={2.6} color={MUTED} o={pooledShown * (1 - out) * keep} className="tabular">
        最大池化后 {POOLED} × {POOLED}
      </T>
      <T x={PG.x + extent(PG) / 2} y={PG.y + extent(PG) + 3.4} size={2.6} color={MUTED} o={see}>
        没挪的图，池化后
      </T>
      <T x={PR.x + extent(PR) / 2} y={PR.y + extent(PR) + 3.4} size={2.6} color={MARK_C} o={see}>
        挪过的图，池化后
      </T>
      <T x={POOL_G.x + extent(POOL_G) / 2} y={POOL_G.y + extent(POOL_G) + 6.6} size={2.6} color={MUTED} o={enter(t, b.keepMax, 0.5) * (1 - out) * (1 - paper) * (1 - seeMove)}>
        不重叠的 2 × 2 块，每块取最大
      </T>
      {/* the paper's line, attributed */}
      <Svg>
        <rect x={24} y={13} width={52} height={22} rx={1} fill={BG} stroke={BORDER} strokeWidth={0.2} opacity={paper} />
      </Svg>
      <T x={50} y={17.6} size={2.6} weight={600} color={MUTED} o={paper}>
        讲 LeNet 的论文（LeCun 等，1998）
      </T>
      <T x={50} y={23} size={2.8} o={paper}>
        每块 4 个数求和，再乘一个系数，
      </T>
      <T x={50} y={27} size={2.8} o={paper}>
        说能降低输出对位置挪动的敏感程度
      </T>
      <T x={50} y={31.5} size={2.4} color={MUTED} o={paper * enter(t, b.sens, 0.4)}>
        （论文的说法；和求平均只差一个常数。这里取最大）
      </T>
      <T x={50} y={26} size={4.4} weight={600} o={see} color={MARK_C}>
        ？
      </T>
      <T x={50} y={8.5} size={3.4} weight={600} o={see} color={KERNEL_C}>
        两张池化图，位置对得上吗？
      </T>
      <T x={50} y={51} size={2.6} color={MUTED} o={see}>
        具体对不对得上，实验里看
      </T>
    </>
  )
}

/** The four numbers of one 2 × 2 block, the biggest ringed. */
function Card2({ values, o, pick }: { values: number[]; o: number; pick: number }) {
  if (o <= 0.002) return null
  const w = 7.4
  const h = 3.2
  const cx = 50
  const cy = 30
  const max = Math.max(...values)
  return (
    <>
      <Svg>
        <rect x={cx - w} y={cy - h} width={2 * w} height={2 * h} fill={BG} stroke={KERNEL_C} strokeWidth={0.22} opacity={o} />
        <path d={`M${cx} ${cy - h}V${cy + h}M${cx - w} ${cy}H${cx + w}`} stroke={BORDER} strokeWidth={0.1} opacity={o} />
      </Svg>
      {values.map((v, i) => {
        const win = v === max
        return (
          <T key={i} x={cx + ((i % 2) - 0.5) * w} y={cy + (Math.floor(i / 2) - 0.5) * h} size={2.8} weight={win && pick > 0.5 ? 600 : 400} color={win && pick > 0.5 ? MARK_C : FG} o={o} className="tabular">
            {f2(v)}
          </T>
        )
      })}
      <T x={50} y={cy - h - 2.4} size={2.4} color={MUTED} o={o}>
        相邻的 4 个数
      </T>
      <T x={50} y={cy + h + 3} size={3} weight={600} color={MARK_C} o={o * pick} className="tabular">
        留下 {f2(max)}
      </T>
      {values.filter((v) => v === max).length > 1 && (
        <T x={50} y={cy + h + 5.8} size={2.2} color={MUTED} o={o * pick}>
          两格并列，只写一次
        </T>
      )}
    </>
  )
}

// ── 6 接下来动手做什么 ─────────────────────────────────────────────────────────
function ChapterSix({ t, b, still }: Scene) {
  if (t < b.todo1 - 0.3) return null
  const card = enter(t, b.todo1 + 0.1, 0.6)
  // the 7 on the right: the window walks along its stroke in the first experiment, the picture slides in the second
  const G: Grid = { x: 64, y: 12, s: 1.15, n: SIZE }
  const walk = still ? 0.7 : Math.min(1, Math.max(0, (t - (b.blank - 0.5)) / 4.5))
  const slide = still ? 2 : Math.round(SHIFT * Math.sin(((t - b.lab2) / 1.6) * Math.PI))
  const second = enter(t, b.lab2 - 0.3, 0.5)
  const wr = Math.round(lerp(2, P0[0], walk))
  const wc = Math.round(lerp(3, P0[1], walk))
  return (
    <>
      <Svg>
        <Box g={G} o={card} />
        <On g={G} dx={second > 0.5 ? slide : 0} o={card}>
          <ImageCells img={DIGIT} />
        </On>
        <Win g={G} r={Math.min(26, Math.max(1, wr))} c={Math.min(26, Math.max(1, wc))} o={card * (1 - second)} />
      </Svg>
      <T x={6} y={14} size={3.2} anchor="start" weight={600} o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        核在图上滑一遍
      </T>
      <T x={10.4} y={17.4} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.drag - 0.1, 0.4)}>
        拖动窗口，看 9 个乘积加成一个数
      </T>
      <T x={10.4} y={22.2} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.drag + 0.9, 0.4)}>
        再换成学出来的核
      </T>
      <T x={10.4} y={29} size={2.6} anchor="start" color={KERNEL_C} weight={600} o={card * enter(t, b.blank - 0.1, 0.4)}>
        盯住：窗口从空白走到笔画上，哪个乘积先不是 0
      </T>
      <T x={6} y={38} size={3.2} anchor="start" weight={600} o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        把图挪一挪
      </T>
      <T x={10.4} y={43} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.lab2 + 0.6, 0.4)}>
        用两个滑条挪数字
      </T>
      <T x={10.4} y={47} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.threePics - 0.1, 0.4)}>
        看像素、特征图、池化图各自怎么变
      </T>
      <T x={10.4} y={51.5} size={2.6} anchor="start" color={KERNEL_C} weight={600} o={card * enter(t, b.lastWatch - 0.1, 0.4)}>
        盯住：池化图什么时候才对得上
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "卷积",
  audio,
  timing,
  // the window on the 7, its nine numbers and the sum
  poster: timing.beats.addUp + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function CnnFilm() {
  return <LessonFilm film={film} />
}
