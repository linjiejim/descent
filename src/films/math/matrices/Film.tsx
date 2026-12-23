import * as React from "react"
import { trace } from "@/lab/colors"
import { num } from "@/widgets/math/format"
import { E1, E2, F_POINTS, F_STROKES, ROTATE, STRETCH, TRANSFORMS, W2, W3, X0, byColumns, byRows, column, compose, moveAll, type Mat, type Vec } from "@/widgets/math/matrices"
import { LAB_TITLE as LAB1 } from "@/widgets/math/MatrixLab"
import { LAB_TITLE as LAB2 } from "@/widgets/math/OrderLab"
import { JIA, YI_START, dot } from "@/widgets/math/vectors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 矩阵, about 3 min 38 s (draft timing), six chapters. Two actors carry the film: a table of numbers (the lesson's
 * 3 × 2 matrix W3, then its top two rows W2) and a plane whose whole-number grid and a letter F (five points) are moved
 * by whatever matrix is on at that moment. Every number on screen is computed from @/widgets/math/matrices, the
 * experiments' own functions; film.test.ts holds the ones the narration says to the moment it says them.
 *
 * 1 矩阵：一张数字表
 *   the last lesson's dot product, (3, 1) · (1, 2) = 5: two vectors in, one number out → it lifts away; a vector (2, 1)
 *   on the left, an empty box, an arrow out to 「另一个向量」 → three more vectors queue behind it (一整批), all through
 *   the same box (it pulses) → the box fills with W3's numbers: 矩阵 (Term); 三行 / 两列 light up in turn.
 * 2 每一行做一次点积        carried by the table, which stays; the vector slides from the left of it to its right
 *   (the way it is written, W x) and an empty output column opens after 「=」 → row 1 and the vector light up, the
 *   two products and their sum are written out on the right, 1 lands in the first slot → rows 2 and 3, 4 and 1 →
 *   「2 个数进去，3 个数出来」 under the two columns → each row's two numbers pair off with the vector's two.
 * 3 两列落在哪              carried by the table: its third row slides away and the 2 × 2 that is left glides to the
 *   right as the reference; the plane comes up on the left (fade) with (1, 0) and (0, 1) → each arrow swings to its
 *   column, which lights up in the table → (2, 1): two steps along the first column, one along the second, lands on
 *   (1, 4); the row-by-row answer beside it → the grid follows (air: it bends into W2), lines straight, the origin
 *   pulses: 线性变换 (Term) → the matrix changes: stretch, a quarter turn, then both columns onto one line.
 * 4 一整批：矩阵乘法        carried by the plane, which straightens back; the F comes up on it
 *   its five points fly right into a 2 × 5 table (each point a column) → W2 slides in left of it, the result table
 *   fills column by column while the F on the plane moves with the grid → one cell: row 2 with column 5 → 矩阵乘法
 *   (Term) → each column ticks once: five points, each on its own.
 * 5 两步合成一个矩阵        carried by the plane and the F; the camera pulls out to fit the wider F
 *   the F turns a quarter, then stretches across → the two tables, 拉长 × 转 = one product, later on the left → its
 *   first column, (0, 1), while (1, 0) walks the two steps → the other order, dashed, upright, another product → the
 *   plane goes; two cards: a network's linear layer (a trained matrix times a batch, plus a row of numbers) and attention's query written standing
 *   up (a 3 × 6 table, the shape the attention lesson's film draws, times a 6-number vector, = q) → the card turns the
 *   picture on its side: x lies down, the table turns over (rows ⇄ columns), q = x W^Q, the way that lesson's text
 *   writes it.
 * 6 接下来动手做什么        the plane comes back (fade, a chapter change) and its two columns are dragged about
 *   the closing card: the two experiments by their titles on the page, and what to watch in each.
 *
 * The prediction before the first experiment asks what the shear (second column (1, 1)) does to the grid: the film
 * never shows that matrix (film.test.ts samples every frame). Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const C1 = trace.data // the first column, (1, 0)
const C2 = trace.second // the second column, (0, 1)
const F_C = trace.weights // the F
const HOT = trace.third // the row and the number being worked on
const OTHER_C = trace.fourth // the other order

// ── the numbers: all computed ────────────────────────────────────────────────
const I2: Mat = TRANSFORMS.identity.W
const SQUASH = TRANSFORMS.squash.W
const SR = compose(STRETCH, ROTATE)
const RS = compose(ROTATE, STRETCH)
const OUT3 = byRows(W3, X0)
/** The cell chapter 4 works out: row 2 of W2 with the F's fifth point. */
const CELL = { row: 1, col: 4 }
const F_MOVED = moveAll(W2, F_POINTS)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  recap: { a: JIA, b: YI_START, dot: dot(JIA, YI_START) },
  w3: W3,
  x0: X0,
  out3: OUT3,
  w2: W2,
  cols: [column(W2, 0), column(W2, 1)],
  any: { byCols: byColumns(W2, X0), byRows: byRows(W2, X0) },
  stretch: STRETCH,
  rotate: ROTATE,
  squash: SQUASH,
  f: F_POINTS,
  fMoved: F_MOVED,
  cell: { row: W2[CELL.row], col: F_POINTS[CELL.col], value: F_MOVED[CELL.col][CELL.row] },
  sr: SR,
  rs: RS,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const lerpMat = (A: Mat, B: Mat, p: number): Mat => A.map((row, i) => row.map((v, j) => lerp(v, B[i][j], p)))
const lerpVec = (a: Vec, c: Vec, p: number): Vec => a.map((v, i) => lerp(v, c[i], p))

/** A turn of a quarter circle done by angle (p = 0…1), so the F keeps its size on the way: lerpMat(I, R) shrinks it to 0.7. */
const quarterTurn = (p: number): Mat => [
  [Math.cos((Math.PI / 2) * p), -Math.sin((Math.PI / 2) * p)],
  [Math.sin((Math.PI / 2) * p), Math.cos((Math.PI / 2) * p)],
]

/** A matrix driven through keyed moves, in time order: each eases from where the last one left it. `turn` moves are I → R by angle. */
function trackMat(t: number, start: Mat, moves: { at: number; dur: number; to: Mat; turn?: boolean }[], still: boolean): Mat {
  let m = start
  for (const k of moves) {
    const p = move(t, k.at, k.dur, still)
    m = k.turn ? (p <= 0 ? m : quarterTurn(p)) : lerpMat(m, k.to, p)
  }
  return m
}

/** The matrix moving the plane's grid and the F, as the narration changes it. Exported for the tests. */
export function planeMat(t: number, b: Beats, still = false): Mat {
  return trackMat(
    t,
    I2,
    [
      // 3: the grid follows the two columns, then other matrices
      { at: b.gridMoves - 0.2, dur: 1.6, to: W2 },
      { at: b.stretchCol - 0.2, dur: 1.2, to: STRETCH },
      { at: b.rotCols - 0.2, dur: 1.4, to: ROTATE },
      { at: b.oneLine - 0.2, dur: 1.6, to: SQUASH },
      // 4: back to the plain plane, then W2 moves the whole F
      { at: b.batch - 0.4, dur: 1.2, to: I2 },
      { at: b.eachCol, dur: 1.2, to: W2 },
      // 5: plain again; a quarter turn, then stretched across
      { at: b.steps - 0.3, dur: 1.0, to: I2 },
      { at: b.turnFirst - 0.2, dur: 1.2, to: ROTATE, turn: true },
      { at: b.thenStretch, dur: 1.2, to: SR },
      // 6: as if the two columns were dragged about
      { at: b.rowwise, dur: 0.6, to: I2 },
      { at: b.lab1, dur: 1.4, to: [[1.5, -0.5], [0.5, 1.5]] },
      { at: b.watch1 + 0.2, dur: 1.4, to: [[1, -1], [0.5, 1.5]] },
      { at: b.pickOne, dur: 1.2, to: [[1.5, -1], [1, 1]] },
      // the second experiment: the same two steps, F turned then stretched (the other order dashed beside it)
      { at: b.todo3, dur: 1.2, to: SR },
    ],
    still,
  )
}

/** The two arrows of chapter 3 before the grid follows them: (1, 0) and (0, 1) swinging to W2's columns. */
export function axesAt(t: number, b: Beats, still = false): [Vec, Vec] {
  if (t >= b.another - 0.5) {
    const m = planeMat(t, b, still)
    return [column(m, 0), column(m, 1)]
  }
  return [lerpVec(E1, column(W2, 0), move(t, b.e1to - 0.1, 0.9, still)), lerpVec(E2, column(W2, 1), move(t, b.e2to - 0.1, 0.9, still))]
}

// ── the plane on the stage ───────────────────────────────────────────────────
interface Win {
  /** The part of the plane shown. */
  x0: number
  x1: number
  y0: number
  y1: number
  /** Where on the stage it goes (left and right edges; the height is the stage's, less the margins). */
  l: number
  r: number
}
const TOP = 7
const BOTTOM = 53
// chapter 3: the two columns, (2, 1) → (1, 4), and the matrices after it; the right third for the table
const WIN3: Win = { x0: -2.6, x1: 2.9, y0: -1.4, y1: 4.6, l: 3, r: 60 }
// chapter 4: the F, before (x 0…1, y 0…2) and after W2 (x −2…0, y 0…5); the batch tables on the right
const WIN4: Win = { x0: -2.7, x1: 1.9, y0: -0.6, y1: 5.6, l: 3, r: 50 }
// chapter 5: the F turned and stretched (x −4…0, y 0…1), and the other order (x −2…0, y 0…2)
const WIN5: Win = { x0: -4.6, x1: 1.5, y0: -0.6, y1: 2.6, l: 2, r: 52 }
// chapter 6: like the first experiment
const WIN6: Win = { x0: -2.6, x1: 2.6, y0: -1, y1: 4.2, l: 3, r: 52 }

function mapper(w: Win) {
  const unit = Math.min((w.r - w.l) / (w.x1 - w.x0), (BOTTOM - TOP) / (w.y1 - w.y0))
  const cx = (w.l + w.r) / 2
  const cy = (TOP + BOTTOM) / 2
  const wx = (w.x0 + w.x1) / 2
  const wy = (w.y0 + w.y1) / 2
  const sx = (x: number) => cx + (x - wx) * unit
  const sy = (y: number) => cy - (y - wy) * unit
  return { unit, sx, sy, box: { x: sx(w.x0), y: sy(w.y1), w: (w.x1 - w.x0) * unit, h: (w.y1 - w.y0) * unit } }
}
type Map2 = ReturnType<typeof mapper>

/** The window the plane is seen through: chapter 3's, eased over to chapter 4's and 5's, cut to chapter 6's. */
export function winAt(t: number, b: Beats, still: boolean): Win {
  const lw = (a: Win, c: Win, p: number): Win => ({ x0: lerp(a.x0, c.x0, p), x1: lerp(a.x1, c.x1, p), y0: lerp(a.y0, c.y0, p), y1: lerp(a.y1, c.y1, p), l: lerp(a.l, c.l, p), r: lerp(a.r, c.r, p) })
  const to4 = move(t, b.batch - 0.4, 1.2, still)
  const to5 = move(t, b.steps - 0.3, 1.2, still)
  const to6 = t >= b.todo1 - 0.6 ? 1 : 0
  // the second experiment shows the same two steps as chapter 5, so the plane goes back to that window
  const to7 = move(t, b.todo3 - 0.2, 1.0, still)
  return lw(lw(lw(lw(WIN3, WIN4, to4), WIN5, to5), WIN6, to6), WIN5, to7)
}

const fx = (v: number) => v.toFixed(2)

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** An arrow from (x1, y1) to (x2, y2) in stage units. */
function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.5, h = 1.5 }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number }) {
  if (o <= 0.002) return null
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 0.2) return <circle cx={x1} cy={y1} r={width * 1.2} fill={color} opacity={o} />
  const hh = Math.min(h, len * 0.6)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (x2 - x1) * k)} ${fx(y1 + (y2 - y1) * k)}`} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={head(x1, y1, x2, y2, hh)} fill={color} />
    </g>
  )
}

/** The whole-number grid lines moved by M, as one path. */
function gridPath(m: Map2, M: Mat, reach = 9) {
  const d: string[] = []
  const seg = (a: Vec, c: Vec) => {
    const A = byRows(M, a)
    const C = byRows(M, c)
    d.push(`M${fx(m.sx(A[0]))} ${fx(m.sy(A[1]))}L${fx(m.sx(C[0]))} ${fx(m.sy(C[1]))}`)
  }
  for (let k = -reach; k <= reach; k++) {
    seg([k, -reach - 4], [k, reach + 4])
    seg([-reach - 4, k], [reach + 4, k])
  }
  return d.join("")
}

const fPath = (m: Map2, pts: Vec[]) => F_STROKES.map((s) => s.map((i, k) => `${k ? "L" : "M"}${fx(m.sx(pts[i][0]))} ${fx(m.sy(pts[i][1]))}`).join("")).join("")

// ── a table of numbers ───────────────────────────────────────────────────────
/**
 * A matrix (or a column vector) drawn as a table in brackets: (x, y) is its centre, `cw` × `ch` each cell. Cells can
 * be coloured by column, lit one by one, or hidden; `fill` gives each cell its text (default: the number).
 */
function Table({
  M,
  x,
  y,
  cw = 7,
  ch = 6.4,
  o,
  size = 3,
  colColor,
  cellO,
  lit,
  text,
  scale,
  bracket = MUTED,
}: {
  M: (number | string)[][]
  x: number
  y: number
  cw?: number
  ch?: number
  o: number
  size?: number
  colColor?: (j: number) => string | undefined
  cellO?: (i: number, j: number) => number
  lit?: (i: number, j: number) => number
  text?: (v: number | string, i: number, j: number) => React.ReactNode
  scale?: (i: number, j: number) => number
  bracket?: string
}) {
  if (o <= 0.002) return null
  const rows = M.length
  const cols = M[0].length
  const w = cols * cw
  const h = rows * ch
  const left = x - w / 2
  const top = y - h / 2
  const cx = (j: number) => left + cw * (j + 0.5)
  const cy = (i: number) => top + ch * (i + 0.5)
  const b = 0.9
  return (
    <>
      <Svg>
        <g opacity={o}>
          {M.map((row, i) =>
            row.map((_, j) => {
              const l = lit ? lit(i, j) : 0
              return l > 0.002 ? <rect key={`${i}${j}`} x={cx(j) - cw / 2 + 0.3} y={cy(i) - ch / 2 + 0.3} width={cw - 0.6} height={ch - 0.6} rx={0.6} fill={HOT} opacity={0.22 * l} /> : null
            }),
          )}
          <path d={`M${fx(left + b)} ${fx(top)}H${fx(left)}V${fx(top + h)}H${fx(left + b)}M${fx(left + w - b)} ${fx(top)}H${fx(left + w)}V${fx(top + h)}H${fx(left + w - b)}`} stroke={bracket} strokeWidth={0.25} fill="none" />
        </g>
      </Svg>
      {M.map((row, i) =>
        row.map((v, j) => (
          <T key={`${i}${j}`} x={cx(j)} y={cy(i)} size={size} weight={600} color={colColor?.(j) ?? FG} o={o * (cellO ? cellO(i, j) : 1)} scale={scale ? scale(i, j) : 1} className="tabular">
            {text ? text(v, i, j) : typeof v === "number" ? num(v) : v}
          </T>
        )),
      )}
    </>
  )
}

const asCol = (v: Vec) => v.map((x) => [x])

// ── the stage ────────────────────────────────────────────────────────────────
interface Scene extends StageProps {
  M: Mat
  map: Map2
}

function Stage({ t, b, still }: StageProps) {
  const M = planeMat(t, b, still)
  const map = mapper(winAt(t, b, still))
  const s: Scene = { t, b, still, M, map }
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

/** The plane: from 「同一个平面」 to the two cards of chapter 5, and again in chapter 6. */
function Plane({ t, b, still, M, map }: Scene) {
  const clip = React.useId()
  const o = enter(t, b.square + 0.6, 0.8) * (1 - enter(t, b.uses - 0.3, 0.6)) + enter(t, b.todo1, 0.7)
  if (o <= 0.002) return null
  const moved = Math.abs(M[0][0] - 1) + Math.abs(M[0][1]) + Math.abs(M[1][0]) + Math.abs(M[1][1] - 1) > 1e-6
  const O = [map.sx(0), map.sy(0)] as const
  // chapter 3's arrows: (1, 0) and (0, 1), swinging to the columns; hidden for the F's chapters, back in chapter 6
  const [a1, a2] = axesAt(t, b, still)
  const axesO = (enter(t, b.simple, 0.5) * (1 - enter(t, b.batch - 0.4, 0.5)) + enter(t, b.todo1 + 0.3, 0.5) * (1 - enter(t, b.todo3 - 0.2, 0.4))) * o
  // (2, 1): two steps along the first column, one along the second
  const anyO = during(t, b.pt - 0.2, b.gridMoves + 1.4, 0.4, 0.5)
  const step1 = move(t, b.twoC1 - 0.1, 1.0, still)
  const step2 = move(t, b.oneC2 - 0.1, 0.9, still)
  const c1 = column(W2, 0)
  const c2 = column(W2, 1)
  const mid = lerpVec([0, 0], [2 * c1[0], 2 * c1[1]], step1)
  const end = lerpVec(mid, [2 * c1[0] + c2[0], 2 * c1[1] + c2[1]], step2)
  const ptLand = pulse(t, b.got14, 1.1)
  // where (2, 1) sits on the plane as the grid moves: with the grid from 「方格网跟着变」
  const ptOnGrid = byRows(M, X0)
  // the F: chapter 4 on, and the other order dashed in chapter 5
  const fO = enter(t, b.letterF - 0.8, 0.6) * (1 - enter(t, b.uses - 0.3, 0.6)) + enter(t, b.todo1, 0.7)
  const fPts = moveAll(M, F_POINTS)
  const otherO = Math.max(during(t, b.swapIt, b.uses - 0.3, 0.6, 0.5), enter(t, b.swap2 - 0.2, 0.6))
  const walkO = during(t, b.product, b.swapIt - 0.2, 0.4, 0.4)
  // chapter 5: (1, 0) walks the two steps: turned, then stretched (which leaves it where it is)
  const w1 = move(t, b.product + 0.4, 1.0, still)
  const w2 = move(t, b.pcol1, 0.8, still)
  const walkM = lerpMat(w1 >= 1 ? ROTATE : quarterTurn(w1), SR, w2)
  const walk = byRows(walkM, E1)
  const originPulse = pulse(t, b.origin, 1.0)
  const lit = (i: number) => (i === CELL.col ? during(t, b.colOf + 0.3, b.same, 0.3, 0.4) : 0)
  return (
    <>
      <Svg>
        <defs>
          <clipPath id={clip}>
            <rect x={map.box.x} y={map.box.y} width={map.box.w} height={map.box.h} />
          </clipPath>
        </defs>
        <g opacity={o} clipPath={`url(#${clip})`}>
          <path d={gridPath(map, I2)} stroke="var(--border)" strokeWidth={moved ? 0.16 : 0.22} fill="none" />
          <path d={`M${fx(map.box.x)} ${fx(O[1])}H${fx(map.box.x + map.box.w)}M${fx(O[0])} ${fx(map.box.y)}V${fx(map.box.y + map.box.h)}`} stroke={MUTED} strokeWidth={0.18} />
          {moved && <path d={gridPath(map, M)} stroke={F_C} strokeWidth={0.2} opacity={0.6} fill="none" />}
          {/* the F: the original dashed while it is moved, the moved one solid */}
          <g opacity={fO}>
            {moved && t < b.todo1 && <path d={fPath(map, F_POINTS)} stroke={FAINT} strokeWidth={0.35} strokeDasharray="0.8 0.6" fill="none" strokeLinecap="round" />}
            <path d={fPath(map, moveAll(RS, F_POINTS))} stroke={OTHER_C} strokeWidth={0.8} strokeDasharray="1.4 0.8" fill="none" opacity={otherO} strokeLinecap="round" strokeLinejoin="round" />
            <path d={fPath(map, fPts)} stroke={F_C} strokeWidth={0.9} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={1 - 0.55 * otherO} />
            {fPts.map((v, i) => (
              <circle key={i} cx={map.sx(v[0])} cy={map.sy(v[1])} r={0.75 + 0.6 * lit(i) + 0.7 * pulse(t, b.sideBySide + 0.3 * i, 0.7)} fill={lit(i) > 0.05 ? HOT : F_C} />
            ))}
          </g>
          {/* (2, 1) in chapter 3 */}
          <g opacity={anyO}>
            <Arrow x1={O[0]} y1={O[1]} x2={map.sx(mid[0])} y2={map.sy(mid[1])} color={C1} width={0.45} o={step1 > 0.02 ? 1 : 0} />
            <Arrow x1={map.sx(mid[0])} y1={map.sy(mid[1])} x2={map.sx(end[0])} y2={map.sy(end[1])} color={C2} width={0.45} o={step2 > 0.02 ? 1 : 0} />
            <circle cx={map.sx(t < b.gridMoves ? X0[0] : ptOnGrid[0])} cy={map.sy(t < b.gridMoves ? X0[1] : ptOnGrid[1])} r={0.9} fill={HOT} opacity={1 - step1 * (t < b.gridMoves ? 0.6 : 0)} />
            <circle cx={map.sx(end[0])} cy={map.sy(end[1])} r={0.9 + 0.8 * ptLand} fill={HOT} opacity={step2} />
          </g>
          {/* chapter 5: (1, 0) walking the two steps */}
          <Arrow x1={O[0]} y1={O[1]} x2={map.sx(walk[0])} y2={map.sy(walk[1])} color={C1} width={0.55} o={walkO} />
          <Arrow x1={O[0]} y1={O[1]} x2={map.sx(a1[0])} y2={map.sy(a1[1])} color={C1} width={0.6} o={axesO} />
          <Arrow x1={O[0]} y1={O[1]} x2={map.sx(a2[0])} y2={map.sy(a2[1])} color={C2} width={0.6} o={axesO} />
          <circle cx={O[0]} cy={O[1]} r={0.6 + 0.9 * originPulse} fill={FG} />
        </g>
      </Svg>
      {/* the arrows' names, at their tips */}
      <AxisLabels t={t} b={b} map={map} a1={a1} a2={a2} o={axesO} />
      {/* which number runs which way: 横 at the end of the first axis, 竖 at the top of the second */}
      <T x={map.box.x + map.box.w - 2} y={O[1] + 2.4} size={2.4} color={MUTED} o={o * during(t, b.hnum - 0.1, b.another - 0.4, 0.3, 0.4)}>
        横
      </T>
      <T x={O[0] - 2.2} y={map.box.y + 2.4} size={2.4} color={MUTED} o={o * during(t, b.vnum - 0.1, b.another - 0.4, 0.3, 0.4)}>
        竖
      </T>
      <T x={map.sx(X0[0]) + 1.4} y={map.sy(X0[1]) + 2.4} size={2.6} weight={600} color={HOT} anchor="start" o={o * during(t, b.pt - 0.2, b.twoC1, 0.4, 0.4)} className="tabular">
        (2, 1)
      </T>
      <T x={map.sx(end[0]) + 2.2} y={map.sy(end[1])} size={2.8} weight={600} color={HOT} anchor="start" o={o * during(t, b.got14 - 0.1, b.gridMoves, 0.3, 0.4)} className="tabular">
        ({OUT3.slice(0, 2).map(num).join(", ")})
      </T>
    </>
  )
}

function AxisLabels({ t, b, map, a1, a2, o }: { t: number; b: Beats; map: Map2; a1: Vec; a2: Vec; o: number }) {
  if (o <= 0.002) return null
  // just past the tip and off to the side away from the other column, so the name sits outside the wedge between them
  const lab = (v: Vec, side: number) => {
    const n = Math.hypot(v[0], v[1]) || 1
    const ux = v[0] / n
    const uy = v[1] / n
    const dx = -uy * side
    // the text runs away from the arrow: rightwards when the name sits to the right of the tip, leftwards when left
    const anchor: "start" | "middle" | "end" = dx > 0.3 ? "start" : dx < -0.3 ? "end" : "middle"
    return [map.sx(v[0]) + ux * 1.2 + dx * 1.6, map.sy(v[1]) - uy * 1.2 - ux * side * 2.4, anchor] as const
  }
  const [x1, y1, k1] = lab(a1, -1)
  const [x2, y2, k2] = lab(a2, 1)
  // before they swing, their names are (1, 0) and (0, 1); once there, 第一列 and 第二列
  const swung1 = enter(t, b.col1 - 0.3, 0.4)
  const swung2 = enter(t, b.col2 - 0.3, 0.4)
  const lateNames = t > b.batch ? 1 : 0
  return (
    <>
      <T x={x1} y={y1} size={2.4} weight={600} color={C1} anchor={k1} o={o * (1 - swung1) * (1 - lateNames)} className="tabular">
        (1, 0)
      </T>
      <T x={x2} y={y2} size={2.4} weight={600} color={C2} anchor={k2} o={o * (1 - swung2) * (1 - lateNames)} className="tabular">
        (0, 1)
      </T>
      <T x={x1} y={y1} size={2.4} weight={600} color={C1} anchor={k1} o={o * Math.max(swung1, lateNames) * (1 - during(t, b.pt - 0.2, b.gridMoves + 0.2, 0.3, 0.3))} className="film-halo">
        第一列
      </T>
      <T x={x2} y={y2} size={2.4} weight={600} color={C2} anchor={k2} o={o * Math.max(swung2, lateNames)} className="film-halo">
        第二列
      </T>
    </>
  )
}

// ── 1 矩阵：一张数字表 ────────────────────────────────────────────────────────
/** Where the table sits in chapters 1 and 2: three rows at y 19, 28, 37. */
const TAB = { x: 26, y: 28, cw: 10, ch: 9 }
const VCW = 7
const VEC_IN = { x: 7, y: 28 }
const VEC_RIGHT = { x: 42, y: 28 }
const EQ_X = 49.5
const OUT = { x: 56, y: 28 }
const WORK_X = 63

function ChapterOne({ t, b }: Scene) {
  if (t > b.rule + 1) return null
  const recap = during(t, b.hook - 0.2, b.into - 0.7, 0.45, 0.4)
  const flow = enter(t, b.into - 0.4, 0.5)
  const queue = enter(t, b.wholeBatch - 0.1, 0.5)
  const box = enter(t, b.into - 0.3, 0.5) * (1 - enter(t, b.matrix - 0.2, 0.4))
  const table = enter(t, b.matrix - 0.1, 0.5)
  const samePulse = pulse(t, b.sameWay, 1.2)
  const rowsLit = during(t, b.threeRows - 0.1, b.twoCols, 0.25, 0.25)
  const colsLit = during(t, b.twoCols + 0.2, b.rule - 0.9, 0.25, 0.3)
  const vecOut = 1 - enter(t, b.rule - 0.5, 0.5)
  const outLabel = flow * (1 - enter(t, b.matrix - 0.4, 0.4))
  const left = TAB.x - TAB.cw
  const right = TAB.x + TAB.cw
  return (
    <>
      {/* the last lesson: two vectors in, one number out */}
      <T x={50} y={22} size={4} weight={600} o={recap} className="tabular">
        ({JIA.map(num).join(", ")}) · ({YI_START.map(num).join(", ")}) = <span style={{ color: HOT }}>{num(FILM_NUMBERS.recap.dot)}</span>
      </T>
      <T x={50} y={29.5} size={2.8} color={MUTED} o={recap * enter(t, b.dot, 0.4)}>
        点积：两个向量进去
      </T>
      <T x={50} y={34.5} size={3} weight={600} color={HOT} o={recap * enter(t, b.oneNum, 0.4)}>
        一个数出来
      </T>
      {/* 一整批: more vectors queue behind the first, all through the same box */}
      <Svg>
        {[2, 1, 0].map((k) => (
          <rect
            key={k}
            x={VEC_IN.x - VCW / 2 + (k + 1) * 1.3}
            y={TAB.y - TAB.ch - (k + 1) * 1.5}
            width={VCW}
            height={2 * TAB.ch}
            rx={0.8}
            fill="var(--background)"
            stroke={FAINT}
            strokeWidth={0.22}
            opacity={queue * enter(t, b.wholeBatch + 0.2 * k, 0.4) * (1 - enter(t, b.matrix - 0.4, 0.5))}
          />
        ))}
      </Svg>
      <Table M={asCol(X0)} x={VEC_IN.x} y={TAB.y} cw={VCW} ch={TAB.ch} o={flow * vecOut} size={3.4} />
      <Svg>
        <g opacity={flow * vecOut}>
          <path d={`M${VEC_IN.x + VCW / 2 + 1} 28H${left - 1.6}`} stroke={MUTED} strokeWidth={0.25} />
          <path d={head(VEC_IN.x + VCW / 2 + 1, 28, left - 0.8, 28, 1.3)} fill={MUTED} />
        </g>
        <g opacity={outLabel}>
          <path d={`M${right + 1.2} 28H${44.4}`} stroke={MUTED} strokeWidth={0.25} />
          <path d={head(right + 1.2, 28, 45.2, 28, 1.3)} fill={MUTED} />
        </g>
        <rect x={left} y={TAB.y - 1.5 * TAB.ch} width={2 * TAB.cw} height={3 * TAB.ch} rx={1.2} fill="none" stroke={samePulse > 0.05 ? HOT : MUTED} strokeWidth={0.25 + 0.2 * samePulse} opacity={box} />
      </Svg>
      <T x={TAB.x} y={TAB.y} size={5} weight={600} color={MUTED} o={box}>
        ？
      </T>
      <T x={46.5} y={28} size={3} weight={600} o={outLabel} anchor="start">
        另一个向量
      </T>
      <T x={VEC_IN.x + 2.6} y={47} size={2.8} weight={600} color={MUTED} o={during(t, b.wholeBatch, b.matrix - 0.4)}>
        一整批
      </T>
      <T x={TAB.x} y={47} size={2.8} color={HOT} o={during(t, b.sameWay - 0.1, b.matrix - 0.4)}>
        同一种方式
      </T>
      {/* the box becomes the matrix */}
      <Table
        M={W3}
        x={TAB.x}
        y={TAB.y}
        cw={TAB.cw}
        ch={TAB.ch}
        o={table * (t < b.rule - 0.6 ? 1 : 0)}
        size={4}
        lit={(i, j) => (rowsLit > 0 ? (pulse(t, b.threeRows + 0.25 * i, 0.9) > 0 ? rowsLit : 0) : colsLit * (pulse(t, b.twoCols + 0.4 + 0.5 * j, 1.0) > 0 ? 1 : 0))}
        scale={() => lerp(1.15, 1, spring(t, b.matrix))}
      />
      <Term x={78} y={21} word="矩阵" gloss="排成行和列的一张数字表" color={FG} o={during(t, b.matrix, b.rule - 0.3)} scale={lerp(1.15, 1, spring(t, b.matrix))} />
      <T x={78} y={34} size={3.4} weight={600} o={during(t, b.threeRows, b.rule - 0.3)} className="tabular">
        3 行 <span style={{ opacity: enter(t, b.twoCols, 0.3) }}>× 2 列</span>
      </T>
    </>
  )
}

// ── 2 每一行做一次点积 ─────────────────────────────────────────────────────────
function ChapterTwo({ t, b, still }: Scene) {
  if (t < b.rule - 0.6 || t > b.plane + 1) return null
  // the vector takes its written place, right of the table (W x); the output opens after 「=」
  const vecIn = enter(t, b.rule - 0.3, 0.6)
  const opened = enter(t, b.oneRule, 0.5)
  // rows 1, 2, 3 in turn
  const rowOn = (i: number) => {
    const starts = [b.row1 - 0.2, b.row2 - 0.2, b.row3 - 0.2]
    const ends = [b.r23 - 0.1, b.row3 - 0.2, b.out - 0.1]
    return during(t, starts[i], ends[i], 0.3, 0.3)
  }
  const gotAt = [b.got1, b.got4, b.got1b]
  // chapter 3 takes the top two rows: the third slides away, the rest glides to the top right
  const cut = move(t, b.cut, 0.8, still)
  const glide = move(t, b.square, 1.4, still)
  const tabX = lerp(TAB.x, REF.x, glide)
  // two rows centred where the top two of three were, gliding to chapter 3's place
  const tabY = lerp(TAB.y - TAB.ch / 2, REF.y, glide)
  const shrink = lerp(1, REF.cw / TAB.cw, glide)
  const keep = 1 - enter(t, b.plane + 0.4, 0.01) // hands over to chapter 3's table
  const sideO = 1 - enter(t, b.cut - 0.3, 0.5)
  const pairO = during(t, b.rowLen - 0.1, b.cut - 0.3)
  const pairPulse = pulse(t, b.pair, 1.2)
  const rowY = (i: number) => TAB.y + (i - 1) * TAB.ch
  return (
    <>
      <Table
        M={cut >= 1 ? W3.slice(0, 2) : W3}
        x={tabX}
        y={cut >= 1 ? tabY : TAB.y}
        cw={TAB.cw * shrink}
        ch={TAB.ch * shrink}
        o={keep}
        size={4 * lerp(1, REF.size / 4, glide)}
        colColor={(j) => (glide > 0.5 ? (j === 0 ? C1 : C2) : undefined)}
        cellO={(i) => (i === 2 && cut > 0 ? 0 : 1)}
        lit={(i, j) => rowOn(i) + (pairO > 0 ? pairO * (pulse(t, b.rowLen + 0.4 * j, 1.0) > 0 ? 0.8 : 0) : 0)}
      />
      {/* the third row, sliding away on its own once chapter 3 cuts it */}
      <Table M={[W3[2]]} x={TAB.x - 8 * cut} y={rowY(2) + 4 * cut} cw={TAB.cw} ch={TAB.ch} o={cut > 0 && cut < 1 ? 1 - cut : 0} size={4} bracket="transparent" />
      <Table
        M={asCol(X0)}
        x={VEC_RIGHT.x}
        y={TAB.y}
        cw={VCW}
        ch={TAB.ch}
        o={sideO * vecIn}
        size={3.6}
        lit={(i) => Math.max(rowOn(0), rowOn(1), rowOn(2)) + pairO * (pulse(t, b.vecLen + 0.4 * i, 1.0) > 0 ? 0.8 : 0)}
      />
      <T x={EQ_X} y={TAB.y} size={4} weight={600} o={opened * sideO}>
        =
      </T>
      <Table
        M={asCol(OUT3)}
        x={OUT.x}
        y={TAB.y}
        cw={VCW}
        ch={TAB.ch}
        o={opened * sideO}
        size={4}
        cellO={(i) => enter(t, gotAt[i] - 0.1, 0.3)}
        scale={(i) => lerp(1.3, 1, spring(t, gotAt[i] - 0.1))}
        lit={(i) => rowOn(i)}
      />
      {/* the rule */}
      <T x={50} y={8.5} size={3} weight={600} o={during(t, b.eachRow - 0.1, b.cut - 0.3)}>
        每一行 · 向量 → 一个数
      </T>
      {/* each row's working, beside its row */}
      {[0, 1, 2].map((i) => (
        <T key={i} x={WORK_X} y={rowY(i)} size={2.8} anchor="start" o={enter(t, [b.prod1, b.row2 + 0.3, b.row3 + 0.3][i] - 0.1, 0.4) * sideO} className="tabular">
          {W3[i].map((w, j) => `${w < 0 ? `(${num(w)})` : num(w)} × ${num(X0[j])}`).join(" + ")} ={" "}
          <span style={{ color: HOT, opacity: enter(t, gotAt[i] - 0.1, 0.3) }}>{num(OUT3[i])}</span>
        </T>
      ))}
      <T x={36} y={47.5} size={3} weight={600} o={during(t, b.inTwo - 0.1, b.cut - 0.3)} className="tabular">
        {X0.length} 个数进去 → <span style={{ color: HOT, opacity: enter(t, b.outThree - 0.1, 0.3) }}>{OUT3.length} 个数出来</span>
      </T>
      <T x={36} y={51.8} size={2.6} color={MUTED} o={pairO} scale={1 + 0.08 * pairPulse} className="tabular">
        每行 {W3[0].length} 个数，向量也是 {X0.length} 个数：一一配对
      </T>
    </>
  )
}

// ── 3 两列落在哪 ──────────────────────────────────────────────────────────────
/** The 2 × 2 table of chapter 3, top right: its centre, cell width and number size. */
const REF = { x: 81, y: 19, cw: 8, ch: 7.2, size: 3.4 }

function ChapterThree({ t, b }: Scene) {
  if (t < b.plane - 1.5 || t > b.batch + 1) return null
  const out = 1 - enter(t, b.batch - 0.4, 0.5)
  // the table names the matrix the grid has landed on: it switches when each move ends and is dimmed while the grid is moving
  const moves = [
    { at: b.stretchCol - 0.2, dur: 1.2, to: STRETCH },
    { at: b.rotCols - 0.2, dur: 1.4, to: ROTATE },
    { at: b.oneLine - 0.2, dur: 1.6, to: SQUASH },
  ]
  let tab = W2
  let moving = 0
  for (const k of moves) {
    if (t >= k.at + k.dur) tab = k.to
    else if (t >= k.at) moving = 1
  }
  // the squash takes 1.6 s from 0.2 s before the words: its name waits until the plane has landed
  const squashed = b.oneLine + 1.4
  const lit1 = during(t, b.col1 - 0.3, b.e2, 0.3, 0.3)
  const lit2 = during(t, b.col2 - 0.3, b.any, 0.3, 0.3)
  const anyO = during(t, b.twoC1 - 0.2, b.grid - 0.2, 0.4, 0.4)
  const sameO = during(t, b.sameAns - 0.2, b.grid - 0.2, 0.4, 0.4)
  const kindLabel = (at: number, z: number) => during(t, at, z, 0.3, 0.3) * out
  const L1 = 33
  const L2 = 38.5
  const L3 = 44
  return (
    <>
      <Table M={tab} x={REF.x} y={REF.y} cw={REF.cw} ch={REF.ch} o={enter(t, b.plane + 0.3, 0.01) * out * (1 - 0.7 * moving)} size={REF.size} colColor={(j) => (j === 0 ? C1 : C2)} lit={(_, j) => (j === 0 ? lit1 : lit2)} />
      <T x={REF.x} y={L1} size={2.8} o={during(t, b.e1to, b.any - 0.2)} className="tabular">
        <span style={{ color: C1 }}>(1, 0) → ({column(W2, 0).map(num).join(", ")})</span>
      </T>
      <T x={REF.x} y={L2} size={2.8} o={during(t, b.e2to, b.any - 0.2)} className="tabular">
        <span style={{ color: C2 }}>(0, 1) → ({column(W2, 1).map(num).join(", ")})</span>
      </T>
      {/* (2, 1) by columns, and the row-by-row answer */}
      <T x={REF.x} y={L1} size={2.7} o={anyO} className="tabular">
        <span style={{ color: HOT }}>2</span> × <span style={{ color: C1 }}>({column(W2, 0).map(num).join(", ")})</span> + <span style={{ color: HOT }}>1</span> × <span style={{ color: C2 }}>({column(W2, 1).map(num).join(", ")})</span>
      </T>
      <T x={REF.x} y={L2} size={3.2} weight={600} o={anyO * enter(t, b.got14 - 0.1, 0.3)} className="tabular">
        = <span style={{ color: HOT }}>({FILM_NUMBERS.any.byCols.map(num).join(", ")})</span>
      </T>
      <T x={REF.x} y={L3} size={2.7} color={MUTED} o={sameO} className="tabular">
        逐行点积也是 ({FILM_NUMBERS.any.byRows.map(num).join(", ")})
      </T>
      {/* the grid follows: straight lines, the origin stays */}
      <T x={REF.x} y={L1} size={2.8} o={during(t, b.noBend - 0.1, b.another - 0.4)}>
        网格线不会弯
      </T>
      <T x={REF.x} y={L2} size={2.8} o={during(t, b.origin - 0.1, b.another - 0.4)}>
        原点留在原点
      </T>
      <Term x={REF.x} y={L3 + 1} word="线性变换" gloss="矩阵乘向量给出的变换" size={3.8} o={during(t, b.linear, b.another - 0.4)} scale={lerp(1.15, 1, spring(t, b.linear))} />
      {/* other matrices */}
      <T x={REF.x} y={L1} size={2.8} color={MUTED} o={kindLabel(b.another, b.stretched - 0.2)}>
        换个矩阵……
      </T>
      <T x={REF.x} y={L1} size={3.2} weight={600} o={kindLabel(b.stretched - 0.1, b.rotCols - 0.2)}>
        横着拉长两倍
      </T>
      <T x={REF.x} y={L1} size={3.2} weight={600} o={kindLabel(b.rotated - 0.1, b.oneLine - 0.2)}>
        逆时针转 90°
      </T>
      <T x={REF.x} y={L1} size={3.2} weight={600} color={HOT} o={kindLabel(Math.max(b.flat - 0.3, squashed), b.batch - 0.4)}>
        压成一条线
      </T>
      <T x={REF.x} y={L2} size={2.6} color={MUTED} o={kindLabel(squashed, b.batch - 0.4)}>
        两列不全是零，在同一条直线上
      </T>
    </>
  )
}

// ── 4 一整批：矩阵乘法 ─────────────────────────────────────────────────────────
const XT = { x: 78, y: 20 } // the 2 × 5 batch
const YT = { x: 78, y: 38 } // the result
const BCW = 4.8
const BCH = 5.6
/** Left of the batch: 「×」 (and 「=」 under it), then W2. */
const TIMES_X = XT.x - 2.5 * BCW - 2.2
const W_X = XT.x - 2.5 * BCW - 4.4 - BCW

function ChapterFour({ t, b }: Scene) {
  if (t < b.batch - 0.5 || t > b.steps + 1) return null
  const out = 1 - enter(t, b.steps - 0.3, 0.5)
  const batchO = enter(t, b.sideBySide - 0.1, 0.5) * out
  const wO = enter(t, b.mul - 0.1, 0.5) * out
  // a result column is filled in once its point has landed (the F reaches W2 at eachCol + 1.2), one after another
  const colDone = (j: number) => enter(t, b.eachCol + 1.2 + 0.2 * j, 0.3)
  const cellLit = (i: number, j: number) => (i === CELL.row && j === CELL.col ? during(t, b.colOf + 0.3, b.same - 0.2, 0.3, 0.3) : 0)
  const rowLit = (i: number) => (i === CELL.row ? during(t, b.rowOf - 0.2, b.same - 0.2, 0.3, 0.3) : 0)
  const colLit = (j: number) => (j === CELL.col ? during(t, b.colOf - 0.2, b.same - 0.2, 0.3, 0.3) : 0)
  const tick = (j: number) => pulse(t, b.each - 0.6 + 0.25 * j, 0.7)
  const X = [0, 1].map((i) => F_POINTS.map((p) => p[i]))
  const Y = [0, 1].map((i) => F_MOVED.map((p) => p[i]))
  return (
    <>
      <T x={XT.x} y={9} size={3} weight={600} color={F_C} o={during(t, b.nowBatch, b.sideBySide)} className="tabular">
        字母 F<span style={{ opacity: enter(t, b.fivePts - 0.2, 0.3) }}>：{F_POINTS.length} 个点</span>
      </T>
      {/* the batch, each point a column; its points fly in from the plane */}
      <Table
        M={X}
        x={XT.x}
        y={XT.y}
        cw={BCW}
        ch={BCH}
        o={batchO}
        size={2.8}
        cellO={(_, j) => enter(t, b.sideBySide + 0.3 * j, 0.3)}
        lit={(_, j) => colLit(j) + 0.5 * enter(t, b.perCol, 0.3) * (1 - enter(t, b.twoByFive, 0.3)) * (pulse(t, b.perCol + 0.2 * j, 0.6) > 0 ? 1 : 0)}
        scale={(_, j) => 1 + 0.25 * tick(j)}
      />
      <T x={XT.x} y={XT.y - 8.4} size={2.4} color={MUTED} o={during(t, b.twoByFive - 0.1, b.mul + 0.4)} className="tabular">
        2 行 {F_POINTS.length} 列
      </T>
      {/* W2 × the batch = the result */}
      <Table M={W2} x={W_X} y={XT.y} cw={BCW} ch={BCH} o={wO} size={2.8} colColor={(j) => (j === 0 ? C1 : C2)} lit={(i) => rowLit(i)} />
      <T x={TIMES_X} y={XT.y} size={2.8} o={wO}>
        ×
      </T>
      <T x={TIMES_X} y={YT.y} size={3} weight={600} o={wO * enter(t, b.eachCol, 0.3)}>
        =
      </T>
      <Table M={Y} x={YT.x} y={YT.y} cw={BCW} ch={BCH} o={wO * enter(t, b.eachCol, 0.3)} size={2.8} text={(v) => num(v as number)} cellO={(_, j) => colDone(j)} lit={cellLit} scale={(_, j) => 1 + 0.25 * tick(j)} />
      <T x={YT.x} y={YT.y + 8.4} size={2.4} color={MUTED} o={during(t, b.result - 0.1, b.cell - 0.2)} className="tabular">
        结果也是 2 行 {F_POINTS.length} 列
      </T>
      {/* one cell: row 2 with column 5 */}
      <T x={YT.x} y={YT.y + 9} size={2.6} o={during(t, b.colOf, b.same - 0.2)} className="tabular">
        <span style={{ color: HOT }}>({FILM_NUMBERS.cell.row.map(num).join(", ")}) · ({FILM_NUMBERS.cell.col.map(num).join(", ")})</span> = {FILM_NUMBERS.cell.row.map((w, j) => `${num(w)} × ${num(FILM_NUMBERS.cell.col[j])}`).join(" + ")}
        <span style={{ opacity: enter(t, b.colOf + 0.3, 0.3) }}> = {num(FILM_NUMBERS.cell.value)}</span>
      </T>
      <Term x={XT.x} y={9} word="矩阵乘法" size={3.6} o={during(t, b.matmul, b.same - 0.2)} scale={lerp(1.15, 1, spring(t, b.matmul))} />
      <T x={YT.x} y={YT.y + 9} size={2.8} weight={600} o={during(t, b.notFewer - 0.1, b.steps - 0.3)}>
        按这种算法，乘法次数不变
      </T>
    </>
  )
}

// ── 5 两步合成一个矩阵 ─────────────────────────────────────────────────────────
const MX = [60, 74.5, 89] // three 2 × 2 tables: later × earlier = product
const MY = 19
const SCW = 4.6
const SCH = 5.4

function ChapterFive({ t, b }: Scene) {
  if (t < b.steps - 0.5 || t > b.todo1 + 1) return null
  const planePart = 1 - enter(t, b.uses - 0.3, 0.5)
  const tabsO = enter(t, b.oneStep - 0.2, 0.5) * planePart
  const stepNames = [
    { m: STRETCH, at: b.thenStretch, name: "拉长", sub: "后做的", sAt: b.left },
    { m: ROTATE, at: b.turnFirst, name: "转 90°", sub: "先做的", sAt: b.right },
  ]
  const prodO = enter(t, b.multiply, 0.4) * planePart
  const col1Lit = (_: number, j: number) => (j === 0 ? during(t, b.pcol1 - 0.2, b.swapIt, 0.3, 0.3) : 0)
  const swapO = during(t, b.swapIt, b.uses - 0.3, 0.4, 0.4)
  // the two cards
  const cardsO = during(t, b.uses, b.todo1 - 0.3)
  const flat = clamp01((t - b.flatWrite) / 1.4)
  return (
    <>
      <T x={75} y={26} size={2.8} weight={600} o={during(t, b.turnFirst - 0.2, b.oneStep - 0.3)}>
        先逆时针转 90°<span style={{ opacity: enter(t, b.thenStretch, 0.3) }}>，再横着拉长两倍</span>
      </T>
      {stepNames.map((s, k) => (
        <React.Fragment key={k}>
          <Table M={s.m} x={MX[k]} y={MY} cw={SCW} ch={SCH} o={tabsO} size={2.6} />
          <T x={MX[k]} y={MY - 8.4} size={2.4} weight={600} o={tabsO}>
            {s.name}
          </T>
          <T x={MX[k]} y={MY + 8.2} size={2.4} color={MUTED} o={tabsO * enter(t, s.sAt - 0.1, 0.4)}>
            {s.sub}
          </T>
        </React.Fragment>
      ))}
      <T x={74.5} y={5.2} size={2.4} color={MUTED} o={tabsO * enter(t, b.left - 0.3, 0.4) * planePart}>
        向量竖着写时：后做的在左边
      </T>
      <T x={(MX[0] + MX[1]) / 2} y={MY} size={2.6} o={tabsO}>
        ×
      </T>
      <T x={(MX[1] + MX[2]) / 2} y={MY} size={2.6} o={prodO}>
        =
      </T>
      <Table M={SR} x={MX[2]} y={MY} cw={SCW} ch={SCH} o={prodO} size={2.6} colColor={(j) => (j === 0 ? C1 : undefined)} lit={col1Lit} scale={() => lerp(1.2, 1, spring(t, b.multiply))} />
      <T x={MX[2]} y={MY - 8.4} size={2.4} weight={600} color={F_C} o={prodO}>
        合成一步
      </T>
      <T x={74.5} y={32} size={2.6} o={during(t, b.pcol1 - 0.1, b.swapIt - 0.2)} className="tabular">
        <span style={{ color: C1 }}>(1, 0)</span> 走完两步 → <span style={{ color: C1 }}>({column(SR, 0).map(num).join(", ")})</span>
      </T>
      {/* the other order */}
      <Table M={ROTATE} x={MX[0]} y={39} cw={SCW} ch={SCH} o={swapO * planePart} size={2.6} />
      <Table M={STRETCH} x={MX[1]} y={39} cw={SCW} ch={SCH} o={swapO * planePart} size={2.6} />
      <T x={(MX[0] + MX[1]) / 2} y={39} size={2.6} o={swapO * planePart}>
        ×
      </T>
      <T x={(MX[1] + MX[2]) / 2} y={39} size={2.6} o={swapO * planePart}>
        =
      </T>
      <Table M={RS} x={MX[2]} y={39} cw={SCW} ch={SCH} o={swapO * planePart * enter(t, b.other - 0.3, 0.4)} size={2.6} bracket={OTHER_C} />
      <T x={74.5} y={49.5} size={2.6} weight={600} color={OTHER_C} o={swapO * planePart}>
        先拉长再转：竖着被拉长<span style={{ opacity: enter(t, b.other - 0.2, 0.3) }}>，另一个矩阵</span>
      </T>
      <Cards t={t} b={b} o={cardsO} flat={flat} />
    </>
  )
}

/** Chapter 5's two cards: a network's layer, and attention's query drawn standing up, then lying down. */
function Cards({ t, b, o, flat }: { t: number; b: Beats; o: number; flat: number }) {
  if (o <= 0.002) return null
  const p = easeInOut(flat)
  const layerO = enter(t, b.uses + 0.1, 0.5)
  const attnO = enter(t, b.attn - 0.2, 0.5)
  const cell = 2.6
  // the layer: a 4 × 3 matrix times a batch of five 3-number inputs, side by side as columns
  const layerM = Array.from({ length: 4 }, (_, r) => Array.from({ length: 3 }, (_, c) => ({ x: 12 + c * 3, y: 25.5 + r * 3 })))
  const layerX = Array.from({ length: 3 }, (_, r) => Array.from({ length: 5 }, (_, c) => ({ x: 25 + c * 3, y: 27 + r * 3 })))
  // attention's query, standing: W (3 × 6) · x (6) = q (3); lying down: x (1 × 6) · W (6 × 3) = q (1 × 3)
  const ay = 29.5
  // the vector steps out of the way while the table turns over (it hides at the halfway point, then reappears lying down)
  const xp = p < 0.5 ? 0 : 1
  const xHide = Math.abs(1 - 2 * p)
  // turning over is a cross-fade, not a slide: sliding makes every cell with the same row + column land on one spot halfway
  const stand = 1 - clamp01(2 * p)
  const lie = clamp01(2 * p - 1)
  const xCells = Array.from({ length: 6 }, (_, i) => ({ x: xp ? 52 + i * cell : 70, y: xp ? ay : ay + (i - 2.5) * cell }))
  const wStand: { x: number; y: number }[] = []
  const wLie: { x: number; y: number }[] = []
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 6; c++) {
      // standing: row r, column c; lying: the same number at row c, column r (rows and columns swapped)
      wStand.push({ x: 52 + c * cell, y: ay + (r - 1) * cell })
      wLie.push({ x: 70 + r * cell, y: ay + (c - 2.5) * cell })
    }
  const qStand = Array.from({ length: 3 }, (_, i) => ({ x: 79, y: ay + (i - 1) * cell }))
  const qLie = Array.from({ length: 3 }, (_, i) => ({ x: 84 + i * cell, y: ay }))
  const eqX = xp ? 79.8 : 74.5
  const box = (k: string, c: { x: number; y: number }, color: string, op: number, size = cell) => <rect key={k} x={c.x - size / 2 + 0.15} y={c.y - size / 2 + 0.15} width={size - 0.3} height={size - 0.3} rx={0.3} fill={color} opacity={op} />
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={5} y={13} width={38} height={33} rx={1.4} fill="none" stroke={MUTED} strokeWidth={0.22} opacity={layerO} />
          <rect x={47} y={13} width={48} height={33} rx={1.4} fill="none" stroke={MUTED} strokeWidth={0.22} opacity={attnO} />
          <g opacity={enter(t, b.layer, 0.5)}>{layerM.flatMap((row, r) => row.map((c, k) => box(`w${r}${k}`, c, trace.weights, 0.45, 3)))}</g>
          <g opacity={enter(t, b.trained + 0.6, 0.5)}>{layerX.flatMap((row, r) => row.map((c, k) => box(`x${r}${k}`, c, trace.data, 0.45, 3)))}</g>
          <g opacity={attnO}>
            {wStand.map((c, i) => box(`aw${i}`, c, trace.weights, 0.45 * stand))}
            {wLie.map((c, i) => box(`al${i}`, c, trace.weights, 0.45 * lie))}
            {xCells.map((c, i) => box(`ax${i}`, c, trace.data, 0.5 * xHide))}
            {qStand.map((c, i) => box(`aq${i}`, c, trace.third, 0.55 * stand * enter(t, b.qkv, 0.4)))}
            {qLie.map((c, i) => box(`ar${i}`, c, trace.third, 0.55 * lie * enter(t, b.qkv, 0.4)))}
          </g>
        </g>
      </Svg>
      <T x={24} y={17.5} size={2.8} weight={600} o={o * layerO}>
        神经网络里常见的一层
      </T>
      <T x={15} y={40.5} size={2.4} color={MUTED} o={o * enter(t, b.trained - 0.2, 0.4)}>
        训练出来的矩阵
      </T>
      <T x={21.2} y={30} size={2.6} o={o * enter(t, b.trained + 0.6, 0.4)}>
        ×
      </T>
      <T x={31} y={40.5} size={2.4} color={MUTED} o={o * enter(t, b.trained + 0.6, 0.4)}>
        一整批输入
      </T>
      <T x={24} y={44} size={2.4} color={MUTED} o={o * enter(t, b.plusB - 0.1, 0.4)}>
        一般还要再加一串数
      </T>
      <T x={71} y={17.5} size={2.8} weight={600} o={o * attnO}>
        注意力：查询
      </T>
      <T x={eqX} y={ay} size={2.6} o={o * attnO * enter(t, b.qkv, 0.4)}>
        =
      </T>
      <T x={58.5} y={35.5} size={2.4} color={trace.weights} o={o * attnO * stand} className="tabular">
        矩阵 3 × 6
      </T>
      <T x={69.5} y={39.2} size={2.4} color={trace.data} o={o * attnO * stand}>
        向量，6 个数
      </T>
      <T x={83} y={35.5} size={2.4} color={trace.third} o={o * attnO * stand * enter(t, b.qkv, 0.4)}>
        查询，3 个数
      </T>
      <T x={58.5} y={35.5} size={2.4} color={trace.data} o={o * attnO * lie} className="tabular">
        向量 1 × 6
      </T>
      <T x={73} y={39.5} size={2.4} color={trace.weights} o={o * attnO * lie} className="tabular">
        矩阵 6 × 3
      </T>
      <T x={86.6} y={33.4} size={2.4} color={trace.third} o={o * attnO * lie * enter(t, b.qkv, 0.4)} className="tabular">
        查询 1 × 3
      </T>
      <T x={86.6} y={24.5} size={2.6} weight={600} o={o * attnO * stand * enter(t, b.qkv, 0.4)} className="tabular">
        q = W<sup>Q</sup>x
      </T>
      <T x={86.6} y={24.5} size={2.6} weight={600} o={o * attnO * lie} className="tabular">
        q = xW<sup>Q</sup>
      </T>
      <T x={71} y={43.3} size={2.4} color={MUTED} o={o * attnO * stand}>
        竖着写：矩阵在左，每一行和向量点积
      </T>
      <T x={71} y={43.3} size={2.4} color={MUTED} o={o * attnO * lie}>
        横着写：矩阵在右，每一列和向量点积
      </T>
      <T x={71} y={50.5} size={2.8} weight={600} o={o * enter(t, b.flipTable, 0.4)}>
        行列对调（转置），算的还是同一件事
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ─────────────────────────────────────────────────────────
function ChapterSix({ t, b }: Scene) {
  if (t < b.todo1 - 0.3) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  return (
    <>
      <T x={55} y={12} size={2.8} anchor="start" weight={600} o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={58.6} y={17.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.watch1 - 0.2, 0.4)}>
        方格网和 F 怎么变
      </T>
      <T x={58.6} y={22.5} size={2.6} anchor="start" o={card * enter(t, b.watchAxes - 0.4, 0.4)} className="tabular">
        <span style={{ color: C1 }}>(1, 0)</span>、<span style={{ color: C2 }}>(0, 1)</span> 落在哪
      </T>
      <T x={58.6} y={27} size={2.6} anchor="start" o={card * enter(t, b.pickOne - 0.1, 0.4)}>
        挑一个点：逐行点积 <span style={{ opacity: enter(t, b.byCol - 0.1, 0.3) }}>= 按列相加？</span>
      </T>
      <T x={27} y={54} size={2.4} weight={600} o={card * enter(t, b.pickTwo - 0.1, 0.4)}>
        先逆时针转 90°，再横着拉长
        <span style={{ opacity: enter(t, b.swap2 - 0.1, 0.4), color: OTHER_C }}>；换个顺序：虚线</span>
      </T>
      <T x={55} y={36} size={2.8} anchor="start" weight={600} o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={58.6} y={41.5} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.pickTwo - 0.1, 0.4)}>
        选两步变换，再换个顺序
      </T>
      <T x={58.6} y={46.5} size={2.6} anchor="start" o={card * enter(t, b.sameMat - 0.6, 0.4)}>
        F 落在哪？
      </T>
      <T x={58.6} y={51} size={2.6} anchor="start" o={card * enter(t, b.sameMat - 0.4, 0.4)}>
        乘出来的矩阵是不是同一个？
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "矩阵",
  audio,
  timing,
  // (2, 1) taken by columns, landing on (1, 4), with the row-by-row answer beside it
  poster: timing.beats.sameAns + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function MatricesFilm() {
  return <LessonFilm film={film} />
}
