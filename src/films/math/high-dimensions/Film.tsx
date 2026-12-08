import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1 } from "@/widgets/math/AngleLab"
import { LAB_TITLE as LAB2, LAYOUT_LABEL, jitter } from "@/widgets/math/DistanceLab"
import { PACK } from "@/widgets/math/HighDimNumbers"
import {
  ANGLE_SEED,
  BINS,
  BIN_DEG,
  CLUSTERS,
  DIRECTIONS,
  PAIRS,
  POINTS,
  WALK_DIM,
  almostSquareCount,
  angleOf,
  angleSample,
  distanceSample,
  dotOf,
  f1,
  lengthOf,
  pct,
  planeCloud,
  randomVectors,
  walkTypical,
  walks,
  type Walk,
} from "@/widgets/math/highdim"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 高维空间的直觉, about 3 min 29 s (draft timing), five chapters. Two pictures carry it, both the experiments' own: the
 * histogram of angles between random directions (实验一, same seed, same 5° bars), and the strip of distances from a
 * query point (实验二, same seed, same 400 points). Between them, chapter 2 adds a pair of 300-number vectors up
 * number by number, so the reason (cancelling) is seen before the result (bars piling up at 90°).
 *
 * 1 纸上的直觉
 *   a circle (the plane) on the left, two arrows: same direction (1), square (0), as 余弦相似度 is recalled → random pairs
 *   of directions from 实验一's 2-D set, one after another, each angle arced and dropped as a tick on the histogram's
 *   axis on the right → 取很多对: the bars grow to the 3160 pairs, flat; the formula's dashed line, 机会都一样 → the
 *   circle and the histogram shrink into a small card top left (纸上的直觉) while one 300-number vector unrolls across
 *   the stage (carry: the plane's arrow becomes a row of cells) → 高维空间 (Term) → 画不出图, the card is struck out.
 * 2 随机的数会抵消             carried by the row of cells, which rises to the top; a second row comes in under it
 *   正 / 负 colours → a chart takes the lower half: the first vector's squares (a third row) added one by one, the line
 *   climbs to 313, the other 121 vectors' lines join round 300; 长度 ≈ 17 → the third row turns into the products
 *   (正负), the running dot product wanders round 0 → 60 more pairs fan out → the chart zooms in on ±50: the fan's
 *   typical size 17.1 as a band, √300 ≈ 17.3 → zooms back out: 300 against 17 → the chart moves left, the right
 *   half works the cosine: 17 ÷ (17 × 17) ≈ 0.06 → 1/√维度 → 乘积的平均, 抽样, 按平方根缩小.
 * 3 随机方向几乎正交         the chart gives way (fade, a chapter change) to the histogram, now large
 *   余弦 → 0 ⇔ 夹角 → 90° → the 2-D bars; they grow into 10, 100, 1000 dimensions as named (the experiment's samples):
 *   80°–100° shaded with its share, then all of them in it at 1000 → 正交 and 几乎正交 (Terms) → 读余弦拿随机方向当参照 → the
 *   histogram slides left; the right half compares, for 1000 dimensions, the most exactly-square directions (1000)
 *   with the guaranteed almost-square ones (22026), as bars → 有一种假说 (叠加), with its hedge on screen.
 * 4 远近分不开               a fade to 实验二's two-dimensional scatter: 400 points and the query
 *   each point slides to its distance on a strip (carry: the scatter unrolls into the strip), nearest and farthest
 *   ringed, 26.2 倍 → the dots slide to their 1000-dimensional distances, bunched at the right: 1.1 倍 → 距离² =
 *   1000 个正数 → 维度灾难 (Term) → the dots slide to the clumps' distances: the query's clump (coloured) apart on the left.
 * 5 接下来动手做什么         carried by the strip, which shrinks into the closing card's second row
 *   the two experiments by their titles on the page, a small histogram beside the first, what to drag and watch.
 *
 * Every vector and number comes from @/widgets/math/highdim, the experiments' own functions and seeds; film.test.ts
 * checks the ones the narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const BAR_C = trace.data
const BAND_C = trace.fourth
const POS_C = trace.data
const NEG_C = trace.loss
const SQ_C = trace.weights
const DOT_C = trace.third
const SAME_C = trace.second
const NEAR_C = trace.fourth

// ── the numbers: all computed ────────────────────────────────────────────────
/** 实验一's 2-D directions (the same seed as angleSample(2)), and the pairs the film draws one by one. */
const DIRS2 = randomVectors(2, DIRECTIONS, ANGLE_SEED)
const SHOWN_PAIRS = 6
const pairAngle = (k: number) => angleOf(dotOf(DIRS2[2 * k], DIRS2[2 * k + 1]) / (lengthOf(DIRS2[2 * k]) * lengthOf(DIRS2[2 * k + 1])))
const dirDeg = (v: ArrayLike<number>) => (Math.atan2(v[1], v[0]) * 180) / Math.PI

/** The dimensions chapter 3 grows the histogram through, and each one's bars (shares of the 3160 pairs). */
export const HIST_DIMS = [2, 10, 100, 1000] as const
const shares = (d: number) => angleSample(d).bins.map((n) => n / PAIRS)
const HISTS = HIST_DIMS.map(shares)
const bandShare = (d: number, lo: number, hi: number) => Array.from(angleSample(d).cos).filter((c) => angleOf(c) >= lo && angleOf(c) <= hi).length / PAIRS

const WALKS: Walk[] = walks()
const W0 = WALKS[0]
const SQ_END = W0.squares[WALK_DIM - 1]
const TYPICAL = walkTypical(WALKS)

const D2 = distanceSample(2, "random")
const D1000 = distanceSample(1000, "random")
const DCLU = distanceSample(1000, "clusters")
const PLANE = planeCloud()
const PACK_N = almostSquareCount(PACK.d, PACK.eps)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  histDims: HIST_DIMS,
  hists: HISTS,
  band100: pct(bandShare(100, 80, 100)),
  /** How many of the 3160 pairs at 1000 dimensions lie between 80° and 100° (all of them). */
  band1000: Array.from(angleSample(1000).cos).filter((c) => angleOf(c) >= 80 && angleOf(c) <= 100).length,
  sqEnd: SQ_END,
  lenEnd: Math.sqrt(SQ_END),
  dotEnd: W0.dot[WALK_DIM - 1],
  typical: TYPICAL,
  root300: Math.sqrt(WALK_DIM),
  /** 17 ÷ (17 × 17), to two decimals. */
  cosWorked: (Math.round(TYPICAL) / Math.round(Math.sqrt(WALK_DIM)) ** 2).toFixed(2),
  ratio2: f1(D2.ratio),
  ratio1000: f1(D1000.ratio),
  pack: PACK_N,
  pairAngles: Array.from({ length: SHOWN_PAIRS }, (_, k) => pairAngle(k)),
  plane: PLANE,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)
/** True when a 0…1 transition is at rest at either end. */
const settled = (x: number) => x < 0.001 || x > 0.999

// ── small drawing parts ──────────────────────────────────────────────────────
function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.5, h = 1.6 }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number }) {
  if (o <= 0.002) return null
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 0.3) return null
  const hh = Math.min(h, len * 0.6)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (x2 - x1) * k)} ${fx(y1 + (y2 - y1) * k)}`} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={head(x1, y1, x2, y2, hh)} fill={color} />
    </g>
  )
}

/** An arc round (cx, cy) from angle a0 to a1 (degrees, counter-clockwise on screen). */
function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  let d = a1 - a0
  while (d > 180) d -= 360
  while (d < -180) d += 360
  const n = 24
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + (d * i) / n) * Math.PI) / 180
    return `${i ? "L" : "M"}${fx(cx + r * Math.cos(a))} ${fx(cy - r * Math.sin(a))}`
  }).join("")
}

interface HistBox {
  x0: number
  x1: number
  /** Baseline y. */
  base: number
  /** Height of the plot, stage units. */
  h: number
  /** The share at the top of the plot. */
  top: number
}
const hx = (box: HistBox, deg: number) => box.x0 + ((box.x1 - box.x0) * deg) / 180
const hy = (box: HistBox, share: number) => box.base - (box.h * share) / box.top

/** Bars for shares per 5°, grown to `grow` of their height. */
function Bars({ box, values, grow = 1, o = 1, color = BAR_C }: { box: HistBox; values: number[]; grow?: number; o?: number; color?: string }) {
  if (o <= 0.002) return null
  const w = hx(box, BIN_DEG) - hx(box, 0)
  return (
    <g opacity={o}>
      {values.map((v, i) => {
        const hh = (box.h * v * grow) / box.top
        return hh > 0.01 ? <rect key={i} x={hx(box, i * BIN_DEG) + w * 0.08} y={box.base - hh} width={w * 0.84} height={hh} fill={color} stroke="none" opacity={0.85} /> : null
      })}
    </g>
  )
}

/** The histogram's axis: the baseline and 0°, 90°, 180° (and 45°, 135° when wide). */
function HistAxis({ box, o, wide = false, caption }: { box: HistBox; o: number; wide?: boolean; caption?: string }) {
  if (o <= 0.002) return null
  const marks = wide ? [0, 45, 90, 135, 180] : [0, 90, 180]
  return (
    <>
      <Svg>
        <path d={`M${fx(box.x0)} ${fx(box.base)}H${fx(box.x1)}`} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        {marks.map((m) => (
          <path key={m} d={`M${fx(hx(box, m))} ${fx(box.base)}v0.8`} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        ))}
      </Svg>
      {marks.map((m) => (
        <T key={m} x={hx(box, m)} y={box.base + 2.4} size={2.4} color={MUTED} o={o} className="tabular">
          {m}°
        </T>
      ))}
      {caption && (
        <T x={(box.x0 + box.x1) / 2} y={box.base + 5.6} size={2.4} color={FAINT} o={o}>
          {caption}
        </T>
      )}
    </>
  )
}

const lerpBox = (a: HistBox, c: HistBox, k: number): HistBox => ({ x0: lerp(a.x0, c.x0, k), x1: lerp(a.x1, c.x1, k), base: lerp(a.base, c.base, k), h: lerp(a.h, c.h, k), top: lerp(a.top, c.top, k) })

/** A row of numbers as cells: colour by sign, strength by size. */
function Cells({ v, x0, x1, y, h, o = 1, upto = 1, mono }: { v: ArrayLike<number>; x0: number; x1: number; y: number; h: number; o?: number; upto?: number; mono?: string }) {
  if (o <= 0.002 || upto <= 0) return null
  const n = v.length
  const w = (x1 - x0) / n
  const shown = Math.round(n * clamp01(upto))
  // one path per colour and strength step, so 300 cells cost a handful of elements
  const groups = new Map<string, string>()
  for (let i = 0; i < shown; i++) {
    const c = mono ?? (v[i] >= 0 ? POS_C : NEG_C)
    const s = Math.min(4, Math.floor(Math.abs(v[i]) / 0.6))
    const key = `${c}|${s}`
    groups.set(key, (groups.get(key) ?? "") + `M${fx(x0 + i * w)} ${fx(y - h / 2)}h${fx(w * 0.9)}v${fx(h)}h${fx(-w * 0.9)}Z`)
  }
  return (
    <g opacity={o}>
      {[...groups].map(([key, d]) => {
        const [c, s] = key.split("|")
        return <path key={key} d={d} fill={c} stroke="none" opacity={0.3 + 0.175 * Number(s)} />
      })}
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
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 纸上的直觉 ──────────────────────────────────────────────────────────────
const CIRCLE = { cx: 26, cy: 31, r: 15 }
const HIST1: HistBox = { x0: 54, x1: 94, base: 45, h: 22, top: 0.06 }
/** The paper card top left the circle and histogram shrink into. */
const CARD = { x: 14, y: 17, k: 0.3 }
/** The strip the vector unrolls into (chapter 1), and where it rises to (chapter 2). */
const STRIP = { x0: 12, x1: 92, y: 32, h: 6.5 }
const STRIP_UP = { y: 10, h: 2.6 }

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.one + 2) return null
  // hook: one arrow fixed, the other from the same direction round to square
  const A_DEG = 20
  const turn = move(t, b.one1 + 0.4, b.zero0 - b.one1 - 0.2, still)
  const hookO = enter(t, 0.3, 0.5) * (1 - enter(t, b.paper - 0.2, 0.4))
  // paper: pairs one after another, then the bars grow
  const span = (b.range - b.draw2) / SHOWN_PAIRS
  const pairAt = (k: number) => b.draw2 + k * span
  const grow = move(t, b.range, Math.max(0.8, b.even - b.range - 0.2), still)
  const histO = enter(t, b.paper, 0.5)
  // high: the circle and the histogram shrink into the card; the vector unrolls
  const shrink = move(t, b.hundreds - 0.3, 1.2, still)
  const unroll = move(t, b.hundreds, 1.4, false)
  const struck = move(t, b.replace, 0.5, false)
  const leave1 = 1 - enter(t, b.one + 0.2, 0.6)
  const scaleK = lerp(1, CARD.k, shrink)
  // the plane + histogram group, scaled about the stage's left part into the card
  const gx = (x: number) => lerp(x, CARD.x + (x - 26) * CARD.k, shrink)
  const gy = (y: number) => lerp(y, CARD.y + (y - 31) * CARD.k, shrink)
  const c = { cx: gx(CIRCLE.cx), cy: gy(CIRCLE.cy), r: CIRCLE.r * scaleK }
  const box: HistBox = { x0: gx(HIST1.x0), x1: gx(HIST1.x1), base: gy(HIST1.base), h: HIST1.h * scaleK, top: HIST1.top }
  const groupO = leave1
  const tip = (deg: number, r = c.r) => [c.cx + r * Math.cos((deg * Math.PI) / 180), c.cy - r * Math.sin((deg * Math.PI) / 180)] as const
  const turn2 = move(t, b.zero0 + 0.5, Math.max(0.8, b.minus1 - b.zero0 - 0.3), still)
  const hookB = A_DEG + 90 * turn + 90 * turn2
  // the current random pair
  let k = -1
  for (let i = 0; i < SHOWN_PAIRS; i++) if (t >= pairAt(i)) k = i
  const pairO = k >= 0 ? during(t, pairAt(k), pairAt(k) + span - 0.05, 0.15, 0.15) * (1 - enter(t, b.range, 0.4)) : 0
  const p1 = k >= 0 ? dirDeg(DIRS2[2 * k]) : 0
  const p2 = k >= 0 ? dirDeg(DIRS2[2 * k + 1]) : 0
  const dropped = Array.from({ length: SHOWN_PAIRS }, (_, i) => enter(t, pairAt(i) + span * 0.45, 0.2))
  const big = shrink < 0.5
  return (
    <>
      <Svg>
        <g opacity={groupO}>
          <circle cx={c.cx} cy={c.cy} r={c.r} fill="none" stroke="var(--border)" strokeWidth={0.25} />
          <circle cx={c.cx} cy={c.cy} r={0.5 * scaleK + 0.2} fill={FG} />
          {/* hook: 1 and 0 */}
          <Arrow x1={c.cx} y1={c.cy} {...xy2(tip(A_DEG))} color={POS_C} o={hookO} width={0.6} />
          <Arrow x1={c.cx} y1={c.cy} {...xy2(tip(hookB, c.r * 0.92))} color={DOT_C} o={hookO * enter(t, b.one1 - 0.2, 0.4)} width={0.6} />
          <path d={arcPath(c.cx, c.cy, 4, A_DEG, hookB)} fill="none" stroke={MUTED} strokeWidth={0.25} opacity={hookO * enter(t, b.zero0 - 0.3, 0.3)} />
          {/* paper: the random pair now on, and its angle */}
          <Arrow x1={c.cx} y1={c.cy} {...xy2(tip(p1))} color={POS_C} o={pairO * groupO} width={0.55} />
          <Arrow x1={c.cx} y1={c.cy} {...xy2(tip(p2))} color={DOT_C} o={pairO * groupO} width={0.55} />
          <path d={arcPath(c.cx, c.cy, 5, p1, p2)} fill="none" stroke={MUTED} strokeWidth={0.3} opacity={pairO} />
        </g>
        {/* the dropped angles as ticks on the histogram's axis */}
        <g opacity={groupO * (1 - grow * 0.7)}>
          {dropped.map((o, i) =>
            o > 0 ? <path key={i} d={`M${fx(hx(box, FILM_NUMBERS.pairAngles[i]))} ${fx(box.base - 2.2 * scaleK)}V${fx(box.base)}`} stroke={DOT_C} strokeWidth={0.45} opacity={o} /> : null,
          )}
        </g>
        <Bars box={box} values={HISTS[0]} grow={grow} o={histO * groupO} />
        {/* the formula: flat, 1/36 a bar */}
        <path d={`M${fx(box.x0)} ${fx(hy(box, 1 / BINS))}H${fx(box.x1)}`} stroke={FG} strokeWidth={0.22} strokeDasharray="0.8 0.6" opacity={groupO * enter(t, b.even, 0.5) * 0.8} />
        {/* swap: the card struck out */}
        <path d={`M${fx(CARD.x - 9)} ${fx(CARD.y + 4)}L${fx(lerp(CARD.x - 9, CARD.x + 13, struck))} ${fx(lerp(CARD.y + 4, CARD.y - 4, struck))}`} stroke={NEG_C} strokeWidth={0.5} opacity={leave1 * enter(t, b.replace, 0.2)} />
      </Svg>
      <HistAxis box={box} o={histO * groupO * (big ? 1 : 0)} caption="两个方向的夹角" />
      {/* hook text, right */}
      <Term x={74} y={19} word="余弦相似度" o={hookO * enter(t, b.cosWord - 0.1, 0.4)} />
      <T x={74} y={28} size={3} weight={600} color={POS_C} o={hookO * enter(t, b.one1, 0.4)} className="tabular">
        1：方向相同
      </T>
      <T x={74} y={33.5} size={3} weight={600} color={DOT_C} o={hookO * enter(t, b.zero0, 0.4)} className="tabular">
        0：互相垂直
      </T>
      <T x={74} y={39} size={3} weight={600} color={NEG_C} o={hookO * enter(t, b.minus1, 0.4)} className="tabular">
        −1：方向相反
      </T>
      {/* the pair's angle */}
      {k >= 0 && (
        <T x={c.cx} y={c.cy + c.r + 3.4} size={3} weight={600} o={pairO} className="tabular">
          {Math.round(FILM_NUMBERS.pairAngles[k])}°
        </T>
      )}
      <T x={(HIST1.x0 + HIST1.x1) / 2} y={13.5} size={2.8} weight={600} o={big ? enter(t, b.even, 0.5) * groupO : 0}>
        一样宽的每一段，机会都一样
      </T>
      <T x={(HIST1.x0 + HIST1.x1) / 2} y={17.2} size={2.4} color={MUTED} o={big ? enter(t, b.even + 0.3, 0.5) * groupO : 0} className="tabular">
        {`一根柱子 ${BIN_DEG}°，越高越常见；虚线：公式`}
      </T>
      <T x={CARD.x} y={CARD.y + 6.2} size={2.4} color={MUTED} o={enter(t, b.intuition - 0.2, 0.4) * leave1}>
        纸上的直觉
      </T>
      <Unroll t={t} b={b} still={still} unroll={unroll} />
    </>
  )
}
const xy2 = ([x, y]: readonly [number, number]) => ({ x2: x, y2: y })

/** Chapter 1's 300-number vector, unrolling across the stage, and its labels. Chapter 2 takes the row over at b.one. */
function Unroll({ t, b, unroll }: StageProps & { unroll: number }) {
  if (t >= b.one) return null
  const gone = 1 - enter(t, b.one - 0.5, 0.4)
  return (
    <>
      <Svg>
        <Cells v={W0.a} x0={STRIP.x0} x1={STRIP.x1} y={STRIP.y} h={STRIP.h} upto={unroll} />
      </Svg>
      <T x={50} y={STRIP.y + 5.6} size={2.6} color={MUTED} o={enter(t, b.hundreds + 0.4, 0.4) * gone} className="tabular">
        {`一个向量：${WALK_DIM} 个数，也就是 ${WALK_DIM} 维`}
      </T>
      <Term x={60} y={21} word="高维空间" gloss="向量里的数很多：几十、几百、几千维" o={enter(t, b.hiTerm - 0.1, 0.4) * gone} />
      <T x={50} y={STRIP.y + 11} size={3} weight={600} o={enter(t, b.noPic, 0.4) * gone}>
        两根轴画不全
      </T>
    </>
  )
}

// ── 2 随机的数会抵消 ──────────────────────────────────────────────────────────
interface ChartBox {
  x0: number
  x1: number
  top: number
  bottom: number
  lo: number
  hi: number
}
/** The chart: the lower part of the stage, its right end leaving a column for the labels at the lines' ends. */
const CHART: ChartBox = { x0: 14, x1: 72, top: 21.5, bottom: 48.5, lo: -40, hi: 420 }
const ZOOM = { lo: -50, hi: 50 }
const LABEL_X = 74.5
const cx = (c: ChartBox, n: number) => c.x0 + ((c.x1 - c.x0) * n) / WALK_DIM
const cy = (c: ChartBox, v: number) => c.bottom - ((c.bottom - c.top) * (v - c.lo)) / (c.hi - c.lo)

/** A running sum as a line, from 0 to `upto` of the way, every `step` numbers, held just outside the chart's band. */
function runLine(c: ChartBox, run: Float64Array, upto: number, step = 3) {
  const n = Math.round(WALK_DIM * clamp01(upto))
  if (n < 1) return ""
  let d = `M${fx(cx(c, 0))} ${fx(cy(c, 0))}`
  for (let i = step; i <= n; i += step) {
    const v = Math.max(c.lo - 5, Math.min(c.hi + 5, run[i - 1]))
    d += `L${fx(cx(c, i))} ${fx(cy(c, v))}`
  }
  return d
}

/** The typical size of the running dot product after k numbers, ±TYPICAL·√(k/300): a wedge that widens as numbers are added. */
function bandPath(c: ChartBox) {
  const pts = Array.from({ length: 31 }, (_, i) => (i * WALK_DIM) / 30)
  const up = pts.map((k) => `${fx(cx(c, k))} ${fx(cy(c, TYPICAL * Math.sqrt(k / WALK_DIM)))}`)
  const down = pts.map((k) => `${fx(cx(c, k))} ${fx(cy(c, -TYPICAL * Math.sqrt(k / WALK_DIM)))}`).reverse()
  return `M${up.join("L")}L${down.join("L")}Z`
}

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.one || t > b.perp + 1.5) return null
  const out = 1 - enter(t, b.perp - 0.2, 0.6)
  // the first row rises; the second comes in under it
  // the two rows sit large in the middle while they are introduced, then rise to the top for the sums
  const rise = move(t, b.lenQ - 0.4, 1.0, still)
  const rowY = lerp(STRIP.y, STRIP_UP.y, rise)
  const rowH = lerp(STRIP.h, STRIP_UP.h, rise)
  const row2Y = lerp(STRIP.y + STRIP.h + 2.4, STRIP_UP.y + 3.4, rise)
  const second = move(t, b.two + 0.2, 1.0, false)
  // the rows step back while the right half works the cosine
  const rowsO = 1 - 0.7 * move(t, b.cos, 1.0, still)
  // the third row: squares from 平方, products from 对应相乘
  const sqRow = during(t, b.square - 0.2, b.mult, 0.4, 0.3)
  const prodRow = enter(t, b.mult, 0.4)
  // the chart: zoom in at 典型大小, back out at 远小于三百; then it moves left for the cosine
  const zin = move(t, b.typical - 0.2, 1.2, still)
  const zout = move(t, b.farLess - 0.3, 1.2, still)
  const zk = zin * (1 - zout)
  const side = move(t, b.cos + 0.3, 1.2, still)
  const c: ChartBox = { x0: CHART.x0, x1: lerp(CHART.x1, 46, side), top: CHART.top, bottom: CHART.bottom, lo: lerp(CHART.lo, ZOOM.lo, zk), hi: lerp(CHART.hi, ZOOM.hi, zk) }
  const chartO = enter(t, b.lenQ, 0.5) * out
  const colO = chartO * (1 - enter(t, b.cos + 0.2, 0.5))
  const sqDraw = move(t, b.climb - 0.4, b.sq300 - b.climb + 0.2, false)
  const fanSq = enter(t, b.sq300 + 0.2, 0.6)
  const dotDraw = move(t, b.addUp - 0.2, b.cancel - b.addUp + 0.6, false)
  const fanDot = enter(t, b.morePairs, 0.8)
  const band = enter(t, b.dot17 - 0.2, 0.5)
  // the cursor on the rows while a line is drawing
  const cursorAt = t < b.mult ? sqDraw : dotDraw
  const cursorO = Math.max(during(t, b.climb - 0.4, b.sq300 + 0.1, 0.2, 0.3), during(t, b.addUp - 0.2, b.cancel + 0.5, 0.2, 0.3))
  const ticks = (zk > 0.5 ? [-40, -20, 0, 20, 40] : [0, 100, 200, 300, 400]).filter((v) => v >= c.lo && v <= c.hi)
  const tickO = zk > 0.5 ? clamp01((zk - 0.5) * 4) : clamp01((0.5 - zk) * 4)
  const y300 = cy(c, 300)
  const show300 = clamp01((y300 - c.top + 1) / 2)
  const prods = Float64Array.from(W0.a, (x, i) => x * W0.b[i])
  const sqs = Float64Array.from(W0.a, (x) => x * x)
  const cardO = enter(t, b.cos, 0.6) * out
  // the label column, top to bottom: the squares (at their line's end while it is on the chart), then the dot product
  const sqY = Math.max(c.top + 1.2, Math.min(cy(c, SQ_END), c.bottom))
  const dotY = Math.max(c.top + 8, Math.min(cy(c, 0), c.bottom - 4.5))
  return (
    <>
      <Svg>
        <g opacity={out}>
          <Cells v={W0.a} x0={STRIP.x0} x1={STRIP.x1} y={rowY} h={rowH} o={rowsO} />
          <Cells v={W0.b} x0={STRIP.x0} x1={STRIP.x1} y={row2Y} h={rowH} upto={second} o={rowsO} />
          <Cells v={sqs} x0={STRIP.x0} x1={STRIP.x1} y={STRIP_UP.y + 6.8} h={STRIP_UP.h} o={sqRow} mono={SQ_C} />
          <Cells v={prods} x0={STRIP.x0} x1={STRIP.x1} y={STRIP_UP.y + 6.8} h={STRIP_UP.h} o={prodRow * rowsO} />
          {/* the cursor: how far along the rows the sum has got */}
          <path d={`M${fx(lerp(STRIP.x0, STRIP.x1, cursorAt))} ${fx(STRIP_UP.y - 2)}V${fx(STRIP_UP.y + 8.6)}`} stroke={FG} strokeWidth={0.25} opacity={cursorO} />
        </g>
        <g opacity={chartO}>
          <path d={`M${fx(c.x0)} ${fx(c.top)}V${fx(c.bottom)}`} stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${fx(c.x0)} ${fx(cy(c, 0))}H${fx(c.x1)}`} stroke={MUTED} strokeWidth={0.2} />
          {/* the ±typical band of the dot products */}
          <path d={bandPath(c)} fill={DOT_C} stroke="none" opacity={0.16 * band} />
          {/* the 300 line, while it is on the chart */}
          <path d={`M${fx(c.x0)} ${fx(y300)}H${fx(c.x1)}`} stroke={SQ_C} strokeWidth={0.2} strokeDasharray="0.8 0.6" opacity={enter(t, b.sq300, 0.4) * show300} />
          <clipPath id="hd-chart">
            <rect x={c.x0} y={c.top - 0.5} width={c.x1 - c.x0 + 0.5} height={c.bottom - c.top + 1} />
          </clipPath>
          <g clipPath="url(#hd-chart)">
            {fanSq > 0.002 && (
              <g opacity={0.35 * fanSq * (1 - zk)}>
                {WALKS.map((w, i) => (i === 0 ? null : <path key={`s${i}`} d={runLine(c, w.squares, 1, 10)} stroke={SQ_C} strokeWidth={0.12} fill="none" />))}
              </g>
            )}
            <path d={runLine(c, W0.squares, sqDraw)} stroke={SQ_C} strokeWidth={0.45} fill="none" opacity={1 - zk} />
            {fanDot > 0.002 && (
              <g opacity={0.45 * fanDot}>
                {WALKS.map((w, i) => (i === 0 ? null : <path key={`d${i}`} d={runLine(c, w.dot, 1, 5)} stroke={DOT_C} strokeWidth={0.12} fill="none" />))}
              </g>
            )}
            <path d={runLine(c, W0.dot, dotDraw)} stroke={DOT_C} strokeWidth={0.45} fill="none" />
          </g>
        </g>
      </Svg>
      {/* row labels and the legend */}
      <T x={STRIP.x0 - 1.2} y={rowY} size={2.4} anchor="end" color={MUTED} o={out * rowsO * enter(t, b.two, 0.4)}>
        向量一
      </T>
      <T x={STRIP.x0 - 1.2} y={row2Y} size={2.4} anchor="end" color={MUTED} o={out * rowsO * enter(t, b.two + 0.3, 0.4)}>
        向量二
      </T>
      <T x={50} y={STRIP.y + 2 * STRIP.h + 6} size={2.8} weight={600} o={out * during(t, b.mean0 - 0.2, b.lenQ - 0.4)}>
        每个数各自随机抽，同一个钟形分布：有正有负，长期平均 0
      </T>
      <T x={STRIP.x0 - 1.2} y={STRIP_UP.y + 6.8} size={2.4} anchor="end" color={SQ_C} o={out * sqRow}>
        平方
      </T>
      <T x={STRIP.x0 - 1.2} y={STRIP_UP.y + 6.8} size={2.4} anchor="end" color={MUTED} o={out * prodRow * rowsO}>
        乘积
      </T>
      <T x={78} y={4.2} size={2.4} anchor="start" color={POS_C} weight={600} o={out * enter(t, b.posneg, 0.4)}>
        ■ 正
      </T>
      <T x={85} y={4.2} size={2.4} anchor="start" color={NEG_C} weight={600} o={out * enter(t, b.posneg + 0.2, 0.4)}>
        ■ 负
      </T>
      {/* chart ticks */}
      {ticks.map((v) => (
        <T key={`${zk > 0.5}${v}`} x={c.x0 - 1} y={cy(c, v)} size={2.4} anchor="end" color={FAINT} o={chartO * tickO} className="tabular">
          {String(v).replace("-", "−")}
        </T>
      ))}
      <T x={(c.x0 + c.x1) / 2} y={c.bottom + 2.6} size={2.4} color={FAINT} o={chartO}>
        {`加到第几个数（共 ${WALK_DIM} 个）`}
      </T>
      {/* the label column: the squares */}
      <T x={LABEL_X} y={sqY} size={2.6} anchor="start" weight={600} color={SQ_C} o={colO * enter(t, b.sq300 - 0.3, 0.4) * show300} className="tabular">
        {`平方和 ${Math.round(SQ_END)}`}
      </T>
      <T x={LABEL_X} y={sqY + 3.4} size={2.4} anchor="start" color={SQ_C} o={colO * enter(t, b.sq300, 0.4) * show300}>
        大多在 300 上下
      </T>
      <T x={LABEL_X} y={sqY + 7.2} size={2.6} anchor="start" weight={600} color={SQ_C} o={colO * enter(t, b.len17, 0.4) * show300}>
        开根号：长度约 17
      </T>
      {/* the label column: the dot product */}
      <T x={LABEL_X} y={dotY - 3.4} size={2.6} anchor="start" weight={600} color={DOT_C} o={colO * enter(t, b.cancel, 0.4)}>
        点积：正负抵消
      </T>
      <T x={LABEL_X} y={dotY} size={2.4} anchor="start" color={DOT_C} o={colO * enter(t, b.cancel + 0.3, 0.4) * (1 - band)} className="tabular">
        {`这一对加完是 ${FILM_NUMBERS.dotEnd.toFixed(1).replace("-", "−")}`}
      </T>
      <T x={LABEL_X} y={dotY} size={2.6} anchor="start" weight={600} color={DOT_C} o={colO * band} className="tabular">
        {`典型大小 ≈ ${Math.round(TYPICAL)}`}
      </T>
      <T x={LABEL_X} y={dotY + 3.6} size={2.4} anchor="start" color={DOT_C} o={colO * enter(t, b.root300 - 0.1, 0.4)} className="tabular">
        {`√${WALK_DIM} ≈ ${FILM_NUMBERS.root300.toFixed(1)}`}
      </T>
      <T x={LABEL_X} y={dotY + 7.4} size={2.6} anchor="start" weight={600} o={colO * enter(t, b.farLess, 0.4)} className="tabular">
        远小于 300
      </T>
      {/* the cosine, right half */}
      <T x={73} y={23} size={3} color={MUTED} o={cardO * enter(t, b.cosIs - 0.2, 0.4)}>
        余弦 = 点积 ÷ (长度 × 长度)
      </T>
      <T x={73} y={29} size={4.2} weight={600} o={cardO * enter(t, b.cos006 - 0.4, 0.3)} scale={0.9 + 0.1 * spring(t, b.cos006 - 0.4)} className="tabular">
        {`${Math.round(TYPICAL)} ÷ (${Math.round(FILM_NUMBERS.root300)} × ${Math.round(FILM_NUMBERS.root300)}) ≈ ${FILM_NUMBERS.cosWorked}`}
      </T>
      <T x={73} y={33.9} size={2.4} color={MUTED} o={cardO * enter(t, b.cos006 - 0.4, 0.3)}>
        换很多对，典型的余弦大小
      </T>
      <T x={73} y={38} size={3} color={MUTED} o={cardO * enter(t, b.anyDim, 0.4)}>
        均匀随机方向的余弦，典型大小
      </T>
      <T x={73} y={42.5} size={5} weight={600} color={BAR_C} o={cardO * enter(t, b.ruleIs - 0.2, 0.4)} scale={0.9 + 0.1 * spring(t, b.ruleIs - 0.2)}>
        ≈ 1/√维度
      </T>
      <T x={73} y={48.5} size={2.6} color={MUTED} o={cardO * enter(t, b.average - 0.2, 0.4)}>
        {`余弦 ≈ ${WALK_DIM} 个乘积的平均`}
      </T>
      <T x={73} y={51.6} size={2.6} color={MUTED} o={cardO * enter(t, b.sampling, 0.4)}>
        独立重复抽样：波动按平方根缩小
      </T>
    </>
  )
}

// ── 3 随机方向几乎正交 ────────────────────────────────────────────────────────
const HIST3: HistBox = { x0: 12, x1: 88, base: 45, h: 30, top: 0.55 }
const HIST3_LEFT: HistBox = { x0: 6, x1: 46, base: 45, h: 26, top: 0.55 }

/** Which of HIST_DIMS the bars show at t, as a blend: index and fraction to the next. */
function histStage(t: number, b: Beats, still: boolean) {
  const steps = [b.d10, b.d100, b.d1000]
  let i = 0
  let f = 0
  steps.forEach((s, k) => {
    const m = move(t, s - 0.2, 1.0, still)
    if (m > 0) {
      i = k
      f = m
    }
  })
  if (f >= 1) return { i: i + 1, f: 0 }
  return { i, f }
}
const blend = (i: number, f: number) => HISTS[i].map((v, k) => lerp(v, HISTS[Math.min(HISTS.length - 1, i + 1)][k], f))

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.perp - 0.5 || t > b.dist + 1.4) return null
  const out = 1 - enter(t, b.dist + 0.1, 0.6)
  const histO = enter(t, b.plot - 0.3, 0.6) * out
  const left = move(t, b.room - 0.2, 1.2, still)
  const box = lerpBox(HIST3, HIST3_LEFT, left)
  const { i, f } = histStage(t, b, still)
  const values = blend(i, f)
  const d = HIST_DIMS[f > 0.5 ? Math.min(HIST_DIMS.length - 1, i + 1) : i]
  const band = [80, 100]
  const bandO = enter(t, b.band100 - 0.2, 0.4) * (1 - 0.6 * left)
  const bandLabel = t < b.band1000 - 0.2 ? `${band[0]}°–${band[1]}°：${FILM_NUMBERS.band100}` : `${band[0]}°–${band[1]}°：${PAIRS} 对全在`
  // a band's share is a number for one dimension: off as the bars leave 100, back with the 1000-dimension band
  const labelSwap = Math.min(enter(t, b.band100, 0.4) * (1 - enter(t, b.d1000 - 0.3, 0.2)) + enter(t, b.band1000, 0.4), 1)
  // before the bars: the axis, read both ways (angle below, cosine above)
  const axisO = Math.max(enter(t, b.perp, 0.6) * out, histO)
  const cosO = during(t, b.toZero - 0.2, b.plot - 0.5) * out
  // the room comparison, right half
  const roomO = enter(t, b.exact - 0.2, 0.5) * out
  const R = { x0: 54, w: 38 }
  const barExact = (R.w * PACK.d) / PACK_N
  const growNear = move(t, b.farMore - 0.6, 1.4, false)
  return (
    <>
      <Svg>
        <g opacity={histO}>
          <rect x={hx(box, band[0])} y={box.base - box.h} width={hx(box, band[1]) - hx(box, band[0])} height={box.h} fill={BAND_C} stroke="none" opacity={0.16 * bandO} />
          <Bars box={box} values={values} />
          {/* 90°: where the cosine is 0 */}
          <path d={`M${fx(hx(box, 90))} ${fx(box.base - box.h - 1)}V${fx(box.base)}`} stroke={FG} strokeWidth={0.2} strokeDasharray="0.6 0.5" opacity={enter(t, b.to90 - 0.2, 0.4) * (1 - left)} />
        </g>
        {/* room: two bars */}
        <g opacity={roomO}>
          <rect x={R.x0} y={19.6} width={Math.max(0.4, barExact * enter(t, b.atMost - 0.2, 0.5))} height={2.6} fill={MUTED} stroke="none" />
          <rect x={R.x0} y={29.2} width={R.w * growNear} height={2.6} fill={BAR_C} stroke="none" />
        </g>
      </Svg>
      <HistAxis box={box} o={axisO} wide={left < 0.5} caption="两个随机方向的夹角" />
      {[
        [0, "余弦 1"],
        [90, "余弦 0"],
        [180, "余弦 −1"],
      ].map(([deg, label]) => (
        <T key={deg} x={hx(box, deg as number)} y={box.base - 2.6} size={2.6} weight={600} color={deg === 90 ? BAND_C : MUTED} o={cosO * (deg === 90 ? 1 : 0.8)} className="tabular">
          {label}
        </T>
      ))}
      <Svg>
        <path d={`M${fx(hx(box, 30))} ${fx(box.base - 6.5)}H${fx(hx(box, 80))}M${fx(hx(box, 150))} ${fx(box.base - 6.5)}H${fx(hx(box, 100))}`} stroke={BAND_C} strokeWidth={0.4} opacity={cosO * enter(t, b.to90 - 0.2, 0.4)} />
        <path d={head(hx(box, 30), box.base - 6.5, hx(box, 82), box.base - 6.5, 1.4)} fill={BAND_C} stroke="none" opacity={cosO * enter(t, b.to90 - 0.2, 0.4)} />
        <path d={head(hx(box, 150), box.base - 6.5, hx(box, 98), box.base - 6.5, 1.4)} fill={BAND_C} stroke="none" opacity={cosO * enter(t, b.to90 - 0.2, 0.4)} />
      </Svg>
      <T x={66} y={9.5} size={2.8} weight={600} o={out * enter(t, b.toZero, 0.4) * (1 - left) * (1 - enter(t, b.orthoTerm - 0.3, 0.4))}>
        余弦 → 0，就是夹角 → 90°
      </T>
      <T x={84} y={15} size={4.2} weight={600} color={BAR_C} o={histO * (1 - left) * (f < 0.001 ? 1 : 0)} className="tabular">
        {`${d} 维`}
      </T>
      <T x={hx(box, 112)} y={27} size={2.8} weight={600} anchor="start" color={BAND_C} o={histO * labelSwap * (1 - left) * (f < 0.001 ? 1 : 0)} className="tabular">
        {bandLabel}
      </T>
      {/* 正交, 几乎正交 */}
      <Term x={22} y={15} word="正交" gloss="非零向量点积为 0，互相垂直" size={4} o={out * enter(t, b.orthoTerm - 0.1, 0.4) * (1 - left)} />
      <Term x={22} y={25} word="几乎正交" gloss="余弦很接近 0" size={4} color={BAR_C} o={out * enter(t, b.nearTerm - 0.1, 0.4) * (1 - left)} />
      <T x={22} y={34.5} size={2.6} color={MUTED} o={out * enter(t, b.baseline - 0.2, 0.4) * (1 - left)}>
        读高维的余弦：均匀随机的方向
      </T>
      <T x={22} y={38} size={2.6} weight={600} o={out * enter(t, b.baseline, 0.4) * (1 - left)}>
        是一个理想的参照
      </T>
      {/* room */}
      <T x={R.x0} y={11.5} size={3} weight={600} anchor="start" o={roomO} className="tabular">
        {`例：${PACK.d} 维`}
      </T>
      <T x={R.x0} y={16.8} size={2.6} anchor="start" color={MUTED} o={roomO * enter(t, b.exact - 0.1, 0.4)}>
        完全正交：最多
      </T>
      <T x={R.x0 + barExact + 1.5} y={21} size={3} weight={600} anchor="start" o={roomO * enter(t, b.atMost, 0.4)} className="tabular">
        {`${PACK.d} 个`}
      </T>
      <T x={R.x0} y={26.4} size={2.6} anchor="start" color={MUTED} o={roomO * enter(t, b.loose - 0.1, 0.4)}>
        几乎正交：至少
      </T>
      <T x={R.x0} y={34.6} size={2.4} anchor="start" color={MUTED} o={roomO * enter(t, b.loose + 0.3, 0.4)} className="tabular">
        {`（每对余弦的绝对值都小于 ${PACK.eps}）`}
      </T>
      <T x={R.x0 + R.w} y={26.4} size={3} weight={600} anchor="end" color={BAR_C} o={roomO * enter(t, b.farMore + 0.6, 0.4)} className="tabular">
        {`${PACK_N} 个`}
      </T>
      <T x={R.x0} y={38.6} size={2.4} anchor="start" color={FAINT} o={roomO * enter(t, b.farMore + 1, 0.4)}>
        能证明的下界，算法见课文的细究
      </T>
      <T x={R.x0} y={42.6} size={2.6} anchor="start" color={MUTED} o={out * during(t, b.interp, b.hyp - 0.3, 0.4, 0.3)}>
        特征变强：一层的输出沿某个方向变
      </T>
      <T x={R.x0} y={42.6} size={2.6} anchor="start" weight={600} o={out * enter(t, b.hyp - 0.2, 0.4)}>
        有一种假说认为：神经网络靠
      </T>
      <T x={R.x0} y={45.9} size={2.6} anchor="start" weight={600} o={out * enter(t, b.hyp + 0.4, 0.4)}>
        几乎正交的方向，表示比维度
      </T>
      <T x={R.x0} y={49.2} size={2.6} anchor="start" weight={600} o={out * enter(t, b.moreFeat - 0.2, 0.4)}>
        更多的特征
      </T>
    </>
  )
}

/** The closing card's small histogram; the strip of chapter 4 shrinks to the same width under it. */
const MINI: HistBox = { x0: 6, x1: 36, base: 24, h: 14, top: 0.55 }
const to1000Of = (t: number, b: Beats, still: boolean) => move(t, b.swapTo, 1.4, still)

// ── 4 远近分不开 ──────────────────────────────────────────────────────────────
/** The 2-D scatter, as large as fits: the farthest point from the query 18 units across, 18 up or down. */
const SCATTER = (() => {
  const q = PLANE.query
  const dx = Math.max(...PLANE.points.map((p) => Math.abs(p[0] - q[0])))
  const dy = Math.max(...PLANE.points.map((p) => Math.abs(p[1] - q[1])))
  return { cx: 26, cy: 31, s: Math.min(18 / dx, 18 / dy) }
})()
const STRIP4 = { x0: 12, x1: 90, top: 23, bottom: 43 }
/** Where point k sits on the strip for a sample: its distance ÷ the farthest, and its fixed height. */
const stripAt = (dist: Float64Array, far: number, k: number) => [lerp(STRIP4.x0, STRIP4.x1, dist[k] / far), STRIP4.top + 1 + jitter(k) * (STRIP4.bottom - STRIP4.top - 2)] as const

function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.dist - 0.5) return null
  const inO = enter(t, b.dist - 0.3, 0.6)
  // the scatter unrolls into the strip at 「到每个点的距离」
  const unroll = move(t, b.each - 0.2, 1.6, still)
  const to1000 = to1000Of(t, b, still)
  const toClu = move(t, b.clumpWord - 0.2, 1.4, still)
  // chapter 5: the strip shrinks into the closing card's second row
  const shrink = move(t, b.todo1 + 0.2, 1.2, still)
  const sx = (x: number) => lerp(x, MINI.x0 + (x - STRIP4.x0) * ((MINI.x1 - MINI.x0) / (STRIP4.x1 - STRIP4.x0)), shrink)
  const sy = (y: number) => lerp(y, 34 + (y - STRIP4.top) * 0.6, shrink)
  const q = PLANE.query
  const sc = (v: ArrayLike<number>) => [SCATTER.cx + (v[0] - q[0]) * SCATTER.s, SCATTER.cy - (v[1] - q[1]) * SCATTER.s] as const
  const near = D2.nearestAt
  const far2 = D2.dist.findIndex((v) => v === D2.farthest)
  // the rings follow the nearest and the farthest: the 2-D ones, then the 1000-D ones
  const nearK = to1000Of(t, b, still) > 0.5 ? D1000.nearestAt : near
  const farK = to1000Of(t, b, still) > 0.5 ? D1000.dist.findIndex((v) => v === D1000.farthest) : far2
  const ringsO = enter(t, b.nearFar - 0.2, 0.4) * (1 - during(t, b.swapTo - 0.2, b.swapTo + 1.4, 0.2, 0.3)) * (1 - enter(t, b.clumpWord - 0.4, 0.3))
  const dots = PLANE.points.map((p, k) => {
    const [ax, ay] = sc(p)
    const [bx, by] = stripAt(D2.dist, D2.farthest, k)
    const [cx1, cy1] = stripAt(D1000.dist, D1000.farthest, k)
    const [dx, dy] = stripAt(DCLU.dist, DCLU.farthest, k)
    let x = lerp(ax, bx, unroll)
    let y = lerp(ay, by, unroll)
    x = lerp(x, cx1, to1000)
    y = lerp(y, cy1, to1000)
    x = lerp(x, dx, toClu)
    y = lerp(y, dy, toClu)
    return [sx(x), sy(y)] as const
  })
  const qx = sx(lerp(SCATTER.cx, STRIP4.x0, unroll))
  const qy = sy(lerp(SCATTER.cy, (STRIP4.top + STRIP4.bottom) / 2, unroll))
  const axisO = unroll * inO * (1 - shrink)
  const ratioText = to1000 < 0.5 ? `这一把：最远 ÷ 最近 ≈ ${FILM_NUMBERS.ratio2} 倍` : `这一把：最远 ÷ 最近 ≈ ${FILM_NUMBERS.ratio1000} 倍`
  const ratioO = (enter(t, b.ratio2 - 0.3, 0.4) * (1 - enter(t, b.swapTo, 0.3)) + enter(t, b.ratio1000 - 0.3, 0.4)) * (1 - enter(t, b.clumpWord - 0.3, 0.4))
  const sameO = toClu
  const lines = during(t, b.each - 0.4, b.each + 0.6, 0.3, 0.4)
  return (
    <>
      <Svg>
        <g opacity={inO}>
          {/* a few distances drawn from the query, as 「到每个点的距离」 is said */}
          {[near, far2, 7, 33, 120].map((k) => {
            const [x, y] = sc(PLANE.points[k])
            return <path key={k} d={`M${fx(qx)} ${fx(qy)}L${fx(x)} ${fx(y)}`} stroke={MUTED} strokeWidth={0.15} opacity={lines} />
          })}
          {/* the strip's axis */}
          <path d={`M${fx(sx(STRIP4.x0))} ${fx(sy(STRIP4.bottom + 1))}H${fx(sx(STRIP4.x1))}`} stroke={MUTED} strokeWidth={0.2} opacity={unroll} />
          {dots.map(([x, y], k) => (
            <circle key={k} cx={x} cy={y} r={0.42 * (1 - shrink * 0.4)} fill={MUTED} stroke="none" opacity={0.6} />
          ))}
          {/* the query's clump, coloured as the dots slide into clumps */}
          <g opacity={sameO}>
            {dots.map(([x, y], k) => (DCLU.same[k] ? <circle key={k} cx={x} cy={y} r={0.5 * (1 - shrink * 0.4)} fill={SAME_C} stroke="none" /> : null))}
          </g>
          <path d={`M${fx(qx)} ${fx(qy - 1.1)}l1.1 1.1l-1.1 1.1l-1.1 -1.1Z`} fill={FG} />
          {/* nearest and farthest, 2-D */}
          <circle cx={dots[nearK][0]} cy={dots[nearK][1]} r={1.2} fill="none" stroke={NEAR_C} strokeWidth={0.3} opacity={ringsO} />
          <circle cx={dots[farK][0]} cy={dots[farK][1]} r={1.2} fill="none" stroke={FG} strokeWidth={0.3} opacity={ringsO} />
          {/* the query's label leader, while the scatter is on */}
          <path d={`M${fx(qx + 1.6)} ${fx(qy)}H${fx(SCATTER.cx + 19.5)}`} stroke={FG} strokeWidth={0.15} opacity={inO * enter(t, b.query - 0.2, 0.4) * (1 - enter(t, b.each + 0.3, 0.3))} />
        </g>
      </Svg>
      <T x={SCATTER.cx + 20} y={qy} size={2.6} weight={600} anchor="start" color={FG} o={inO * enter(t, b.query - 0.2, 0.4) * (1 - enter(t, b.each + 0.3, 0.3))}>
        查询点
      </T>
      <T x={qx - 1.8} y={qy} size={2.6} weight={600} anchor="end" color={FG} o={inO * enter(t, b.each + 1.2, 0.4) * (1 - shrink)}>
        查询点
      </T>
      <T x={STRIP4.x0} y={STRIP4.bottom + 3.6} size={2.4} color={MUTED} o={axisO} className="tabular">
        0
      </T>
      <T x={STRIP4.x1} y={STRIP4.bottom + 3.6} size={2.4} color={MUTED} o={axisO} className="tabular">
        1
      </T>
      <T x={(STRIP4.x0 + STRIP4.x1) / 2} y={STRIP4.bottom + 3.6} size={2.4} color={FAINT} o={axisO}>
        到查询点的距离（最远的记为 1）
      </T>
      {/* nearest and farthest named above the strip, a leader down to each ring */}
      <Svg>
        <path d={`M${fx(dots[nearK][0])} ${fx(STRIP4.top - 1)}V${fx(dots[nearK][1] - 1.2)}M${fx(dots[farK][0])} ${fx(STRIP4.top - 1)}V${fx(dots[farK][1] - 1.2)}`} stroke={MUTED} strokeWidth={0.15} opacity={ringsO} />
      </Svg>
      <T x={dots[nearK][0]} y={STRIP4.top - 2.6} size={2.4} color={NEAR_C} weight={600} o={ringsO}>
        最近
      </T>
      <T x={Math.min(dots[farK][0], 92)} y={STRIP4.top - 2.6} size={2.4} weight={600} o={ringsO}>
        最远
      </T>
      <T x={90} y={9} size={3.6} weight={600} anchor="end" color={BAR_C} o={inO * (1 - shrink) * (settled(to1000) && settled(toClu) ? 1 : 0)} className="tabular">
        {toClu > 0.5 ? `${1000} 维，成团` : to1000 > 0.5 ? "1000 维" : "2 维"}
      </T>
      <T x={56} y={14.5} size={3.4} weight={600} o={ratioO * (1 - shrink)} scale={0.9 + 0.1 * spring(t, to1000 < 0.5 ? b.ratio2 - 0.3 : b.ratio1000 - 0.3)} className="tabular">
        {ratioText}
      </T>
      <T x={46} y={31} size={3} weight={600} o={during(t, b.sqSum - 0.4, b.curse - 0.2)} className="tabular">
        距离² = 1000 个独立的非负数相加
      </T>
      <Term x={46} y={30} word="维度灾难" gloss="维度高了带来的这类麻烦的统称" size={4.4} o={enter(t, b.curseTerm - 0.1, 0.4) * (1 - enter(t, b.clumpWord - 0.3, 0.4))} />
      <T x={56} y={14.5} size={3} weight={600} o={enter(t, b.clumpWord, 0.4) * (1 - shrink)} className="tabular">
        {`${LAYOUT_LABEL.clusters}，查询点落在其中一团`}
      </T>
      <T x={stripAt(DCLU.dist, DCLU.farthest, 0)[0]} y={STRIP4.top - 2.4} size={2.6} weight={600} color={SAME_C} o={enter(t, b.stillNear - 0.2, 0.4) * (1 - shrink)}>
        这组点里，查询点那一团明显更近
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ────────────────────────────────────────────────────────

function ChapterFive({ t, b }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  return (
    <>
      <Svg>
        <Bars box={MINI} values={HISTS[HISTS.length - 1]} o={card * enter(t, b.lab1 - 0.2, 0.5)} />
        <path d={`M${fx(MINI.x0)} ${fx(MINI.base)}H${fx(MINI.x1)}`} stroke={MUTED} strokeWidth={0.2} opacity={card * enter(t, b.lab1 - 0.2, 0.5)} />
      </Svg>
      <T x={hx(MINI, 90)} y={MINI.base + 2.4} size={2.4} color={MUTED} o={card * enter(t, b.lab1 - 0.2, 0.5)} className="tabular">
        90°
      </T>
      <T x={41} y={11} size={3.4} weight={600} anchor="start" o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={44.5} y={16.5} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.drag1 - 0.1, 0.4)} className="tabular">
        把维度从 2 拖到 1000，看夹角挤向 90°
      </T>
      <T x={44.5} y={21} size={2.8} anchor="start" o={card * enter(t, b.readout - 0.1, 0.4)} className="tabular">
        盯住：余弦的典型大小 ↔ 1/√维度
      </T>
      <T x={41} y={33} size={3.4} weight={600} anchor="start" o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={44.5} y={38.5} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.ratioQ - 0.2, 0.4)}>
        拖维度，看最远是最近的几倍
      </T>
      <T x={44.5} y={43} size={2.8} anchor="start" o={card * enter(t, b.toClumps - 0.1, 0.4)} className="tabular">
        {`切到「${LAYOUT_LABEL.clusters}」，看这组点里远近又拉开`}
      </T>
      <T x={(MINI.x0 + MINI.x1) / 2} y={50.5} size={2.4} color={FAINT} o={card * enter(t, b.lab2, 0.4)} className="tabular">
        {`${POINTS} 个点，${CLUSTERS} 团`}
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "高维空间的直觉",
  audio,
  timing,
  // the bars piled up round 90° at 1000 dimensions, the band's share beside them
  poster: timing.beats.band1000 + 1.2,
  Stage,
  chapters: CHAPTERS,
}

export default function HighDimensionsFilm() {
  return <LessonFilm film={film} />
}
