import { trace } from "@/lab/colors"
import { STACK_TITLE } from "@/widgets/neurons/LinearStackLab"
import { RING_TITLE } from "@/widgets/neurons/RingGateLab"
import { INNER_C, OUTER_C, RING_BOX, boundaryPath, regionPaths } from "@/widgets/neurons/RingPicture"
import { FILM_PAIR, FILM_PAIR_MERGED, RING, RING_TRAIN, STACK, TOY, TOY_FLAT, TOY_KINK, TOY_MERGED, ringData, ringSnapshots, scoreDiffFn, stackView, toyLinear, toyRelu, trainedRing, type Affine, type Mat } from "@/widgets/neurons/nonlinearity"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 为什么要非线性, about 3 min 30 s (draft timing), six chapters. Two pictures carry the film: a pipeline of layers
 * with the function it computes drawn big underneath (chapters 2 and 4), and the ring of points from the second
 * experiment (chapters 3 and 5). Every number comes from @/widgets/neurons/nonlinearity, the experiments' own file.
 *
 * 1 拿掉那道门会怎样
 *   one neuron, big: two inputs and their weights into Σ (加权求和), + 偏置, a gate box (一道门) and 输出 →
 *   激活函数 (Term) → the neuron shrinks into the middle of a column of three (并排: 一层), a second column and an
 *   output join (一层接一层: 网络) → 可有可无 → every gate is crossed out and fades (拿掉, knock); the Σ stays.
 * 2 两层线性合成一层          a chapter change: the network fades, the pipeline comes in across the top
 *   x → [乘 2 加 1] → [乘 3 减 4] → y, each box with a small picture of its own straight line; a big chart under it →
 *   两步连起来: x = 1 gives 3 after the first box, 5 after the second, and (1, 5) lands on the chart; a box under
 *   both, 乘 6 减 1 (合成了一层) → the two small lines glow (每一层是一条直线), a dot sweeps x across and draws 6x − 1
 *   (还是一条直线) → the chart goes; the boxes become two 2×2 matrices with their lists of numbers (FILM_PAIR) →
 *   线性层 (Term) → the lists fade, the two matrices swap sides on arcs (the later layer on the left) and multiply:
 *   W₂ × W₁ = W (FILM_PAIR_MERGED), then the list: 第二层 × b₁ + b₂ → 两层线性层 = 一层 → ten boxes, a hundred
 *   slivers, folding into one (最后还是一层) → a layer a hundred wide: 2×100 · 100×2 = 2×2, still one matrix.
 * 3 一层只画得出直线          a chapter change: the ring's square comes in on the left, the questions on the right
 *   一层能画出什么样的边界？ → a straight line with its two sides tinted (分数是加权和 → 一条直线) → the ring's 200
 *   points (圆环), the disc, the ring pulse → the line sweeps round and across with a counter of points on the wrong
 *   side that never reaches 0 (没法完全分开, knock). No trained network is drawn on the ring here: the guess before
 *   the second experiment asks what one trained with no gate looks like → three 线性层 boxes collapse into one
 *   (只是一层) → a circle drawn round the disc (围起来) → 门.
 * 4 非线性的门：ReLU          a chapter change: the ReLU chart, big
 *   ReLU (Term): flat at 0 on the left, rising on the right → both straight, the bend at 0, a dashed straight line
 *   that would carry on → 非线性 (Term) → the ReLU curve itself shrinks into a box between the pipeline's two boxes
 *   (carry), the chart comes back with 6x − 1 → its left part folds down flat at −4, the bend at −0.5 marked (压平,
 *   knock) → 写不成乘几加几 → the pipeline goes, a turned grid comes in; ReLU is applied to it and the view closes in on
 *   the one corner it folds into, two highlighted lines bending at the axis (air) → the plane slides left; tanh and
 *   sigmoid come in on the right, each with its range.
 * 5 加了门，圆环分开了        a chapter change (air): the ring again, with the network as a column of boxes
 *   线性层 · ReLU · 线性层 · ReLU · 线性层 → the real run of the second experiment trains: its boundary at each step,
 *   the step counter and the points right are the run's (snapshots 0…40 and 600), 200 / 200 at step 35 → the ring
 *   gives way to a chart: a polyline of 3, then 6, 12, 24 pieces (what one hidden layer of ReLUs draws exactly) and,
 *   from 连续函数, the smooth curve it closes in on; the card: what is proven, then the three caveats.
 * 6 接下来动手做什么          the closing card (a fade): the two experiments by their titles, what to change, what
 *   to watch, each beside a small picture: the first one's lines with no gate and with ReLU; the ring with points
 *   only, then the ReLU run's boundary (never the no-gate one, for the same reason as in chapter 3).
 *
 * film.test.ts checks the numbers the narration says against these functions. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const BG = "var(--background)"
const DATA_C = trace.data
const L1_C = trace.second
const L2_C = trace.third
const MERGED_C = trace.weights
const GATE_C = trace.fourth
const NET_C = trace.data
const BAD_C = trace.error
const GOOD_C = trace.good

// ── the numbers: all computed ────────────────────────────────────────────────
const RELU_STEPS = Array.from({ length: 41 }, (_, i) => i)
let snapCache: { step: number; layers: Affine[] }[] | null = null
/** The second experiment's ReLU run (three layers), at every step from 0 to 40 and at the end. */
function snaps() {
  return (snapCache ??= ringSnapshots("relu", 3, [...RELU_STEPS, RING_TRAIN.steps]))
}
const reluRun = () => trainedRing("relu", 3)
/** Points right after k steps of the ReLU run, by the engine's own forward pass. */
const rightAt = (k: number) => (k >= RING_TRAIN.steps ? reluRun().evaluate().right : reluRun().rights[k])
/** The first step with all 200 right. */
const firstAll = () => reluRun().rights.findIndex((r) => r === RING.n)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  toy: { w1: TOY[0].W[0][0], b1: TOY[0].b[0], w2: TOY[1].W[0][0], b2: TOY[1].b[0], w: TOY_MERGED.W[0][0], b: TOY_MERGED.b[0] },
  kink: TOY_KINK,
  flat: TOY_FLAT,
  pair: FILM_PAIR,
  pairMerged: FILM_PAIR_MERGED,
  /** the one dot the pipeline runs through: x = 1 → 3 → 5 */
  runThrough: { x: 1, mid: TOY[0].W[0][0] * 1 + TOY[0].b[0], out: toyLinear(1) },
  wide: { width: 100, shapes: "2×100 · 100×2 = 2×2" },
  rightAt,
  firstAll,
}

// ── geometry helpers ─────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const fx = (v: number) => v.toFixed(2)
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const mn = (v: number) => String(v).replace("-", "−")

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

function Arrow({ x1, y1, x2, y2, color = MUTED, o = 1, width = 0.4, h = 1.4 }: { x1: number; y1: number; x2: number; y2: number; color?: string; o?: number; width?: number; h?: number }) {
  if (o <= 0.002) return null
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 0.3) return null
  const k = Math.max(0, (len - h * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (x2 - x1) * k)} ${fx(y1 + (y2 - y1) * k)}`} stroke={color} strokeWidth={width} />
      <path d={head(x1, y1, x2, y2, h)} fill={color} stroke="none" />
    </g>
  )
}

/** A rounded box on the stage. */
function Rect({ x, y, w, h, o, color = FG, fill = BG, dashed, width = 0.25 }: { x: number; y: number; w: number; h: number; o: number; color?: string; fill?: string; dashed?: boolean; width?: number }) {
  if (o <= 0.002) return null
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1} fill={fill} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "1 0.8" : undefined} opacity={o} />
}

/** A chart frame: data ranges onto a stage rectangle. */
interface Chart {
  x0: number
  x1: number
  y0: number
  y1: number
  dx: [number, number]
  dy: [number, number]
}
const cx = (c: Chart, v: number) => c.x0 + ((v - c.dx[0]) / (c.dx[1] - c.dx[0])) * (c.x1 - c.x0)
const cy = (c: Chart, v: number) => c.y1 - ((v - c.dy[0]) / (c.dy[1] - c.dy[0])) * (c.y1 - c.y0)
function curve(c: Chart, f: (x: number) => number, a = c.dx[0], z = c.dx[1], n = 160): string {
  let d = ""
  for (let i = 0; i <= n; i++) {
    const x = a + ((z - a) * i) / n
    const y = Math.min(c.dy[1] + 5, Math.max(c.dy[0] - 5, f(x)))
    d += `${i ? "L" : "M"}${fx(cx(c, x))} ${fx(cy(c, y))}`
  }
  return d
}
/** Axes through the data's zero, with a few ticks. */
function Axes({ c, o, xTicks = [], yTicks = [], xLabel, yLabel }: { c: Chart; o: number; xTicks?: number[]; yTicks?: number[]; xLabel?: string; yLabel?: string }) {
  if (o <= 0.002) return null
  const ax = cy(c, Math.min(c.dy[1], Math.max(c.dy[0], 0)))
  const ay = cx(c, Math.min(c.dx[1], Math.max(c.dx[0], 0)))
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${fx(c.x0)} ${fx(ax)}H${fx(c.x1)}M${fx(ay)} ${fx(c.y0)}V${fx(c.y1)}`} stroke={MUTED} strokeWidth={0.18} />
          {xTicks.map((v) => (
            <path key={`x${v}`} d={`M${fx(cx(c, v))} ${fx(ax - 0.5)}V${fx(ax + 0.5)}`} stroke={MUTED} strokeWidth={0.18} />
          ))}
          {yTicks.map((v) => (
            <path key={`y${v}`} d={`M${fx(ay - 0.5)} ${fx(cy(c, v))}H${fx(ay + 0.5)}`} stroke={MUTED} strokeWidth={0.18} />
          ))}
        </g>
      </Svg>
      {xTicks.map((v) => (
        <T key={`xt${v}`} x={cx(c, v)} y={ax + 2.1} size={2.4} color={FAINT} o={o} className="tabular">
          {mn(v)}
        </T>
      ))}
      {yTicks.map((v) => (
        <T key={`yt${v}`} x={ay - 1.2} y={cy(c, v)} size={2.4} anchor="end" color={FAINT} o={o} className="tabular">
          {mn(v)}
        </T>
      ))}
      {xLabel && (
        <T x={c.x1 + 0.6} y={ax - 1.8} size={2.6} anchor="end" color={MUTED} o={o}>
          {xLabel}
        </T>
      )}
      {yLabel && (
        <T x={ay + 1.2} y={c.y0 + 0.6} size={2.6} anchor="start" color={MUTED} o={o}>
          {yLabel}
        </T>
      )}
    </>
  )
}

/** A matrix (rows of numbers) in brackets, centred on (x, y). Numbers in stage units of `size`. */
function MatrixGlyph({ x, y, m, o, size = 3.2, color = FG, col = 4.6 }: { x: number; y: number; m: Mat; o: number; size?: number; color?: string; col?: number }) {
  if (o <= 0.002) return null
  const rows = m.length
  const cols = m[0].length
  const rh = size * 1.35
  const w = cols * col
  const h = rows * rh
  const bx = x - w / 2 - 0.6
  const ex = x + w / 2 + 0.6
  const ty = y - h / 2
  const by = y + h / 2
  return (
    <>
      <Svg>
        <path d={`M${fx(bx + 0.9)} ${fx(ty)}H${fx(bx)}V${fx(by)}H${fx(bx + 0.9)}M${fx(ex - 0.9)} ${fx(ty)}H${fx(ex)}V${fx(by)}H${fx(ex - 0.9)}`} stroke={color} strokeWidth={0.22} fill="none" opacity={o} />
      </Svg>
      {m.map((row, i) =>
        row.map((v, j) => (
          <T key={`${i}-${j}`} x={x - w / 2 + col * (j + 0.5)} y={ty + rh * (i + 0.5)} size={size} color={color} o={o} className="tabular">
            {mn(v)}
          </T>
        )),
      )}
    </>
  )
}

// ── the ring on the stage ────────────────────────────────────────────────────
interface RingFrame {
  x: number
  y: number
  side: number
}
const RING_LEFT: RingFrame = { x: 10, y: 8.5, side: 43 }
const rx = (f: RingFrame, v: number) => f.x + ((v - RING_BOX.lo) / (RING_BOX.hi - RING_BOX.lo)) * f.side
const ry = (f: RingFrame, v: number) => f.y + ((RING_BOX.hi - v) / (RING_BOX.hi - RING_BOX.lo)) * f.side

/** The 200 points; `wrong` marks some in red; `pick` lifts one class (pulse). */
function RingPoints({ f, o, wrong, lift = [0, 0] }: { f: RingFrame; o: number; wrong?: Set<number>; lift?: [number, number] }) {
  if (o <= 0.002) return null
  const d = ringData()
  const r = 0.52 * (f.side / 43)
  return (
    <g opacity={o}>
      {d.points.map(([x, y], i) => {
        const cls = d.labels[i]
        const bad = wrong?.has(i)
        return <circle key={i} cx={fx(rx(f, x))} cy={fx(ry(f, y))} r={fx(r * (1 + 0.45 * lift[cls]))} fill={cls ? INNER_C : OUTER_C} stroke={bad ? BAD_C : BG} strokeWidth={bad ? 0.28 : 0.1} />
      })}
    </g>
  )
}

/** A network's two regions and its boundary over the ring's square (the experiment's own paths, scaled). */
const regionCache = new Map<string, { outer: string; inner: string; edge: string }>()
function regionsOf(key: string, f: (x: number, y: number) => number) {
  let r = regionCache.get(key)
  if (!r) {
    const [outer, inner] = regionPaths(f)
    r = { outer, inner, edge: boundaryPath(f) }
    regionCache.set(key, r)
  }
  return r
}
function Regions({ f, o, paths, edgeO = 1 }: { f: RingFrame; o: number; paths: { outer: string; inner: string; edge: string }; edgeO?: number }) {
  if (o <= 0.002) return null
  const k = f.side / RING_BOX.px
  return (
    <g transform={`translate(${fx(f.x)} ${fx(f.y)}) scale(${k.toFixed(5)})`} opacity={o}>
      <path d={paths.outer} fill={OUTER_C} fillOpacity={0.1} stroke="none" />
      <path d={paths.inner} fill={INNER_C} fillOpacity={0.16} stroke="none" />
      <path d={paths.edge} fill="none" stroke={FG} strokeWidth={2.2} strokeLinejoin="round" opacity={edgeO} />
    </g>
  )
}

function RingFrameBox({ f, o }: { f: RingFrame; o: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <rect x={f.x} y={f.y} width={f.side} height={f.side} fill="none" stroke="var(--border)" strokeWidth={0.2} />
      <path d={`M${fx(rx(f, 0))} ${fx(f.y)}V${fx(f.y + f.side)}M${fx(f.x)} ${fx(ry(f, 0))}H${fx(f.x + f.side)}`} stroke="var(--border)" strokeWidth={0.15} />
    </g>
  )
}

/** The straight line w·x + c = 0 across a ring frame, and which side holds which class: points on the wrong side. */
function lineThrough(angle: number, offset: number) {
  const w: [number, number] = [Math.cos(angle), Math.sin(angle)]
  const d = ringData()
  // put the disc on whichever side gets more points right
  let a = 0
  d.points.forEach(([x, y], i) => {
    const side = w[0] * x + w[1] * y - offset > 0 ? 1 : 0
    if (side === d.labels[i]) a++
  })
  const flip = a < d.points.length - a
  const wrong = new Set<number>()
  d.points.forEach(([x, y], i) => {
    const side = w[0] * x + w[1] * y - offset > 0 ? 1 : 0
    if ((flip ? 1 - side : side) !== d.labels[i]) wrong.add(i)
  })
  return { w, offset, wrong, flip }
}
function LineInRing({ f, angle, offset, o, tint = 0, flip = false }: { f: RingFrame; angle: number; offset: number; o: number; tint?: number; flip?: boolean }) {
  if (o <= 0.002) return null
  const { lo, hi } = RING_BOX
  const w = [Math.cos(angle), Math.sin(angle)]
  const t = [-w[1], w[0]]
  const p0 = [w[0] * offset, w[1] * offset]
  const L = 3
  const a = [p0[0] - t[0] * L, p0[1] - t[1] * L]
  const z = [p0[0] + t[0] * L, p0[1] + t[1] * L]
  // the half-plane on the + side, as a polygon clipped by the clip path
  const far = [p0[0] + w[0] * L, p0[1] + w[1] * L]
  const pos = [a, z, [z[0] + far[0] - p0[0], z[1] + far[1] - p0[1]], [a[0] + far[0] - p0[0], a[1] + far[1] - p0[1]]]
  const neg = [a, z, [z[0] - far[0] + p0[0], z[1] - far[1] + p0[1]], [a[0] - far[0] + p0[0], a[1] - far[1] + p0[1]]]
  const poly = (pts: number[][]) => `M${pts.map(([x, y]) => `${fx(rx(f, x))} ${fx(ry(f, y))}`).join("L")}Z`
  const id = "ring-clip"
  return (
    <g opacity={o}>
      <clipPath id={id}>
        <rect x={rx(f, lo)} y={ry(f, hi)} width={f.side} height={f.side} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <path d={poly(pos)} fill={flip ? OUTER_C : INNER_C} fillOpacity={0.12 * tint} stroke="none" />
        <path d={poly(neg)} fill={flip ? INNER_C : OUTER_C} fillOpacity={0.1 * tint} stroke="none" />
        <path d={`M${fx(rx(f, a[0]))} ${fx(ry(f, a[1]))}L${fx(rx(f, z[0]))} ${fx(ry(f, z[1]))}`} stroke={FG} strokeWidth={0.4} />
      </g>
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

// ── 1 拿掉那道门会怎样 ──────────────────────────────────────────────────────────
/** One neuron drawn small: a Σ circle and its gate, the gate fading with `gate`. */
function Neuron({ x, y, r, o, gate, cross = 0 }: { x: number; y: number; r: number; o: number; gate: number; cross?: number }) {
  if (o <= 0.002) return null
  const gx = x + r * 1.55
  const gs = r * 0.95
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill={BG} stroke={FG} strokeWidth={0.25} />
      {gate > 0.002 && (
        <g opacity={gate}>
          <path d={`M${fx(x + r)} ${fx(y)}H${fx(gx - gs / 2)}`} stroke={MUTED} strokeWidth={0.22} />
          <rect x={gx - gs / 2} y={y - gs / 2} width={gs} height={gs} rx={0.4} fill={BG} stroke={GATE_C} strokeWidth={0.28} />
          <path d={`M${fx(gx - gs * 0.32)} ${fx(y + gs * 0.18)}H${fx(gx)}L${fx(gx + gs * 0.32)} ${fx(y - gs * 0.26)}`} stroke={GATE_C} strokeWidth={0.22} fill="none" />
        </g>
      )}
      {cross > 0.002 && <path d={`M${fx(gx - gs * 0.7)} ${fx(y - gs * 0.7)}L${fx(gx + gs * 0.7)} ${fx(y + gs * 0.7)}M${fx(gx - gs * 0.7)} ${fx(y + gs * 0.7)}L${fx(gx + gs * 0.7)} ${fx(y - gs * 0.7)}`} stroke={BAD_C} strokeWidth={0.35} opacity={cross} />}
    </g>
  )
}

/** Where the network's neurons sit: input column, a column of three, a column of two, output. */
const NET = {
  inputs: [
    [16, 21],
    [16, 35],
  ],
  first: [
    [36, 15],
    [36, 28],
    [36, 41],
  ],
  second: [
    [58, 21.5],
    [58, 34.5],
  ],
  out: [80, 28],
} as const

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.one + 1.6) return null
  const fadeOut = 1 - enter(t, b.one - 0.2, 0.9)
  // the big neuron; at 并排 it shrinks into the middle of the first column
  const shrink = move(t, b.row - 0.3, 1.1, still)
  const big = { x: lerp(46, NET.first[1][0], shrink), y: lerp(28, NET.first[1][1], shrink), r: lerp(6, 2.6, shrink) }
  const partsO = (1 - shrink) * fadeOut
  const inX = [lerp(19, NET.inputs[0][0], shrink), lerp(19, NET.inputs[1][0], shrink)]
  const inY = [lerp(18, NET.inputs[0][1], shrink), lerp(38, NET.inputs[1][1], shrink)]
  const bodyO = enter(t, -0.5, 0.5)
  const sumO = enter(t, b.sum - 0.2, 0.4)
  const biasO = enter(t, b.bias - 0.2, 0.4)
  const gateO = enter(t, b.gate - 0.2, 0.4)
  const gx = big.x + big.r * 1.55
  const gone = enter(t, b.remove + 0.3, 0.6)
  const cross = during(t, b.remove - 0.1, b.remove + 0.5, 0.2, 0.3)
  const gateOn = gateO * (1 - gone)
  const colO = enter(t, b.row + 0.4, 0.5)
  const secondO = enter(t, b.chain - 0.1, 0.6)
  const outO = enter(t, b.chain + 0.5, 0.5)
  const edges = (from: readonly (readonly number[])[], to: readonly (readonly number[])[], o: number, r1: number, r2: number) =>
    from.flatMap(([x1, y1], i) =>
      to.map(([x2, y2], j) => <path key={`${i}-${j}-${x1}-${x2}`} d={`M${fx(x1 + r1)} ${fx(y1)}L${fx(x2 - r2)} ${fx(y2)}`} stroke="var(--border)" strokeWidth={0.18} opacity={o} />),
    )
  return (
    <>
      <Svg>
        <g opacity={fadeOut}>
          {inX.map((x, i) => (
            <g key={i} opacity={bodyO}>
              <circle cx={x} cy={inY[i]} r={lerp(2.4, 1.6, shrink)} fill={BG} stroke={DATA_C} strokeWidth={0.25} />
              <Arrow x1={x + lerp(2.6, 1.8, shrink)} y1={inY[i]} x2={big.x - big.r - 0.4} y2={big.y + (i ? 1.4 : -1.4) * (1 - shrink)} color={MUTED} o={0.4 + 0.6 * sumO} />
            </g>
          ))}
          <Neuron x={big.x} y={big.y} r={big.r} o={bodyO} gate={gateOn} cross={cross} />
          {[0, 2].map((k) => (
            <Neuron key={k} x={NET.first[k][0]} y={lerp(NET.first[1][1], NET.first[k][1], colO)} r={2.6} o={colO} gate={gateOn} cross={cross} />
          ))}
          {edges(NET.inputs, NET.first, colO * 0.9, 1.7, 2.7)}
          {edges(NET.first, NET.second, secondO * 0.9, 2.6 * 2.1, 2.7)}
          {NET.second.map(([x, y], k) => (
            <Neuron key={`s${k}`} x={x} y={y} r={2.6} o={secondO} gate={gateOn} cross={cross} />
          ))}
          {edges(NET.second, [NET.out], outO * 0.9, 2.6 * 2.1, 2.2)}
          <circle cx={NET.out[0]} cy={NET.out[1]} r={2.2} fill={BG} stroke={FG} strokeWidth={0.25} opacity={outO} />
          <Arrow x1={gx + big.r * 0.6} y1={big.y} x2={gx + big.r * 0.6 + 9} y2={big.y} color={MUTED} o={gateO * (1 - shrink)} />
        </g>
      </Svg>
      <T x={big.x} y={big.y} size={lerp(4.6, 2.6, shrink)} weight={600} o={bodyO * fadeOut}>
        Σ
      </T>
      <T x={inX[0] - 4.2} y={inY[0]} size={3.2} color={DATA_C} o={partsO * bodyO}>
        x₁
      </T>
      <T x={inX[1] - 4.2} y={inY[1]} size={3.2} color={DATA_C} o={partsO * bodyO}>
        x₂
      </T>
      <T x={30} y={19.6} size={2.8} color={MUTED} o={partsO * sumO}>
        w₁
      </T>
      <T x={30} y={36.6} size={2.8} color={MUTED} o={partsO * sumO}>
        w₂
      </T>
      <T x={big.x} y={big.y - 9.2} size={3} weight={600} o={partsO * sumO}>
        加权求和
      </T>
      <T x={big.x} y={big.y + 9.2} size={3} color={MUTED} o={partsO * biasO}>
        + 偏置
      </T>
      <Term x={gx + 9} y={big.y + 10.4} word="激活函数" gloss="那一道门" color={GATE_C} size={3.8} o={enter(t, b.act - 0.1, 0.4) * partsO} />
      <T x={gx + big.r * 0.6 + 12} y={big.y} size={3} color={MUTED} o={gateO * partsO}>
        输出
      </T>
      <T x={NET.first[0][0] + 2.6} y={7.6} size={2.8} color={MUTED} o={colO * fadeOut}>
        一层
      </T>
      <T x={NET.second[0][0] + 2.6} y={7.6} size={2.8} color={MUTED} o={secondO * fadeOut}>
        下一层
      </T>
      <T x={48} y={50} size={3.4} weight={600} o={enter(t, b.net - 0.1, 0.4) * fadeOut * (1 - enter(t, b.optional, 0.4))}>
        一层接一层：网络
      </T>
      <T x={48} y={50} size={3.4} weight={600} color={BAD_C} o={enter(t, b.remove + 0.2, 0.4) * fadeOut}>
        拿掉门，只留加权求和、加偏置？
      </T>
    </>
  )
}

// ── 2 两层线性合成一层 ─────────────────────────────────────────────────────────
/** The function chart under the pipeline (chapters 2 and 4): x from −2 to 1.5. */
const TOY_CHART: Chart = { x0: 24, x1: 80, y0: 25, y1: 52.5, dx: [-2, 1.5], dy: [-14, 9] }
const PIPE_Y = 10
const BOX1 = 36
const BOX2 = 62
const BOX_W = 18
const toyText = (w: number, c: number) => `乘 ${mn(w)} ${c < 0 ? "减" : "加"} ${Math.abs(c)}`

/** A box of the pipeline with its rule and, optionally, a small picture of its own straight line. */
function LayerBox({ x, y, text, color, o, glow = 0, w = BOX_W, h = 7, icon = true }: { x: number; y: number; text: string; color: string; o: number; glow?: number; w?: number; h?: number; icon?: boolean }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <Rect x={x} y={y} w={w} h={h} o={o} color={color} width={0.3 + 0.25 * glow} />
        {icon && <path d={`M${fx(x + w / 2 - 4.4)} ${fx(y + 2)}L${fx(x + w / 2 - 1.2)} ${fx(y - 2)}`} stroke={color} strokeWidth={0.3 + 0.4 * glow} opacity={o} />}
      </Svg>
      <T x={x - (icon ? 1.8 : 0)} y={y} size={2.9} weight={600} color={color} o={o}>
        {text}
      </T>
    </>
  )
}

/** The matrices' places: each layer as [W] + [b], then W₂ × W₁ = W. */
const MAT = { y: 23, size: 4.2, col: 6, l1: 27, l2: 73, w2: 33, w1: 52, times: 42.6, eq: 61.8, w: 72 }
const vecText = (v: number[]) => `(${v.map(mn).join(", ")})`

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.one - 1 || t > b.why + 1.5) return null
  const inO = enter(t, b.one - 0.2, 0.7)
  const pipeOut = 1 - enter(t, b.many, 0.6)
  const l1 = enter(t, b.l1 - 0.2, 0.4)
  const l2 = enter(t, b.l2 - 0.2, 0.4)
  const chartO = enter(t, b.oneIn, 0.6) * (1 - enter(t, b.many, 0.6))
  // x = 1 goes through: 1, then 3 after the first box, then 5 after the second
  const { x: x1v, mid, out } = FILM_NUMBERS.runThrough
  const runEnd = b.eachLine
  const n1 = during(t, b.then - 0.1, runEnd, 0.25, 0.4)
  const n2 = during(t, b.then + 0.5, runEnd, 0.25, 0.4)
  const n3 = during(t, b.then + 1.1, runEnd, 0.25, 0.4)
  const mergedO = enter(t, b.six - 0.2, 0.5) * pipeOut
  const pointO = enter(t, b.then + 1.3, 0.3) * chartO
  const glow = pulse(t, b.eachLine, 1.2)
  const sweep = move(t, b.stillLine - 0.3, 1.6, still)
  const sx = lerp(TOY_CHART.dx[0], TOY_CHART.dx[1], sweep)
  // matrices
  const matO = enter(t, b.many + 0.3, 0.6) * (1 - enter(t, b.ten - 0.4, 0.5))
  const slide = move(t, b.mul - 0.1, 1.0, still)
  const partsO = matO * (1 - enter(t, b.mul - 0.3, 0.4))
  // out of the row, across, back into the row: they pass each other only while they are apart vertically
  const across = easeInOut(clamp01((slide - 0.2) / 0.6))
  const apart = 10 * (easeInOut(clamp01(slide / 0.25)) - easeInOut(clamp01((slide - 0.8) / 0.2)))
  const W2X = lerp(MAT.l2 - 5.1, MAT.w2, across)
  const W1X = lerp(MAT.l1 - 5.1, MAT.w1, across)
  const prodO = enter(t, b.oneMat - 0.1, 0.4) * matO
  const biasO = enter(t, b.plus - 0.2, 0.4)
  const seriesO = enter(t, b.series - 0.2, 0.4) * matO
  const w2b1 = FILM_PAIR[1].W.map((row) => row[0] * FILM_PAIR[0].b[0] + row[1] * FILM_PAIR[0].b[1])
  // ten layers, then a hundred, folding into one; then one a hundred wide
  const stackO = enter(t, b.ten - 0.3, 0.4) * (1 - enter(t, b.wider - 0.2, 0.4))
  const hundred = move(t, b.hundred - 0.1, 0.8, still)
  const foldP = move(t, b.fold - 0.2, 1.0, still)
  const lastO = enter(t, b.last - 0.3, 0.4)
  const wideO = enter(t, b.wider - 0.2, 0.5) * (1 - enter(t, b.why - 0.3, 0.6))
  const wideCollapse = move(t, b.stillOne - 0.3, 0.9, still)
  return (
    <>
      {/* the pipeline: x → [乘 2 加 1] → [乘 3 减 4] → y */}
      <T x={14} y={PIPE_Y} size={3.4} color={DATA_C} o={enter(t, b.oneIn - 0.2, 0.4) * pipeOut}>
        x
      </T>
      <T x={85} y={PIPE_Y} size={3.4} color={NET_C} o={enter(t, b.oneOut - 0.2, 0.4) * pipeOut}>
        y
      </T>
      <Svg>
        <Arrow x1={16} y1={PIPE_Y} x2={BOX1 - BOX_W / 2 - 0.4} y2={PIPE_Y} o={inO * pipeOut} />
        <Arrow x1={BOX1 + BOX_W / 2 + 0.4} y1={PIPE_Y} x2={BOX2 - BOX_W / 2 - 0.4} y2={PIPE_Y} o={l2 * pipeOut} />
        <Arrow x1={BOX2 + BOX_W / 2 + 0.4} y1={PIPE_Y} x2={83} y2={PIPE_Y} o={l2 * pipeOut} />
        <path d={`M${BOX1 - BOX_W / 2} ${PIPE_Y + 4.2}V${PIPE_Y + 5.2}H${BOX2 + BOX_W / 2}V${PIPE_Y + 4.2}`} stroke={MERGED_C} strokeWidth={0.25} fill="none" opacity={mergedO * chartO} />
      </Svg>
      <LayerBox x={BOX1} y={PIPE_Y} text={toyText(TOY[0].W[0][0], TOY[0].b[0])} color={L1_C} o={l1 * pipeOut} glow={glow} />
      <LayerBox x={BOX2} y={PIPE_Y} text={toyText(TOY[1].W[0][0], TOY[1].b[0])} color={L2_C} o={l2 * pipeOut} glow={glow} />
      <T x={20.5} y={PIPE_Y - 3.6} size={2.8} weight={600} color={DATA_C} o={n1 * pipeOut} className="tabular">
        {mn(x1v)}
      </T>
      <T x={(BOX1 + BOX2) / 2} y={PIPE_Y - 3.6} size={2.8} weight={600} color={L1_C} o={n2 * pipeOut} className="tabular">
        {mn(mid)}
      </T>
      <T x={78} y={PIPE_Y - 3.6} size={2.8} weight={600} color={L2_C} o={n3 * pipeOut} className="tabular">
        {mn(out)}
      </T>
      <LayerBox x={(BOX1 + BOX2) / 2} y={PIPE_Y + 9} w={24} text={toyText(TOY_MERGED.W[0][0], TOY_MERGED.b[0])} color={MERGED_C} o={mergedO * chartO} icon={false} />
      <T x={(BOX1 + BOX2) / 2 + 14} y={PIPE_Y + 9} size={2.8} anchor="start" color={MERGED_C} o={enter(t, b.merged - 0.2, 0.4) * chartO}>
        两层 → 一层
      </T>
      {/* the chart */}
      <Axes c={TOY_CHART} o={chartO} xTicks={[-2, -1, 1]} yTicks={[-10, 5]} xLabel="x" yLabel="y" />
      <Svg>
        <path d={curve(TOY_CHART, toyLinear, TOY_CHART.dx[0], sx)} stroke={MERGED_C} strokeWidth={0.6} fill="none" opacity={chartO * (sweep > 0.001 ? 1 : 0)} />
        <circle cx={cx(TOY_CHART, x1v)} cy={cy(TOY_CHART, out)} r={0.95} fill={MERGED_C} stroke="none" opacity={pointO} />
        <circle cx={cx(TOY_CHART, sx)} cy={cy(TOY_CHART, toyLinear(sx))} r={0.95} fill={MERGED_C} stroke="none" opacity={chartO * during(t, b.stillLine - 0.3, b.stillLine + 1.6, 0.2, 0.3)} />
      </Svg>
      <T x={cx(TOY_CHART, x1v) - 1.4} y={cy(TOY_CHART, out) - 1.8} size={2.6} anchor="end" color={MERGED_C} o={pointO * (1 - enter(t, b.stillLine - 0.3, 0.3))} className="tabular">
        (1, {mn(out)})
      </T>
      <T x={cx(TOY_CHART, -1.9)} y={cy(TOY_CHART, 7)} size={3.2} weight={600} anchor="start" color={MERGED_C} o={chartO * enter(t, b.stillLine + 1, 0.4)}>
        还是一条直线
      </T>

      {/* the two layers as matrices, then W₂ × W₁ = W */}
      <T x={MAT.l1} y={MAT.y - 10} size={2.6} color={L1_C} o={partsO}>
        第一层：矩阵 × 输入 + 偏置
      </T>
      <T x={MAT.l2} y={MAT.y - 10} size={2.6} color={L2_C} o={partsO}>
        第二层：矩阵 × 输入 + 偏置
      </T>
      {/* they swap sides on arcs, one over and one under, so they never cross each other */}
      <MatrixGlyph x={W1X} y={MAT.y + apart} m={FILM_PAIR[0].W} o={matO} color={L1_C} size={MAT.size} col={MAT.col} />
      <MatrixGlyph x={W2X} y={MAT.y - apart} m={FILM_PAIR[1].W} o={matO} color={L2_C} size={MAT.size} col={MAT.col} />
      <T x={MAT.l1 + 3} y={MAT.y} size={3.4} color={MUTED} o={partsO * biasO}>
        +
      </T>
      <T x={MAT.l2 + 3} y={MAT.y} size={3.4} color={MUTED} o={partsO * biasO}>
        +
      </T>
      <MatrixGlyph x={MAT.l1 + 8.1} y={MAT.y} m={FILM_PAIR[0].b.map((v) => [v])} o={partsO * biasO} color={L1_C} size={MAT.size} col={MAT.col} />
      <MatrixGlyph x={MAT.l2 + 8.1} y={MAT.y} m={FILM_PAIR[1].b.map((v) => [v])} o={partsO * biasO} color={L2_C} size={MAT.size} col={MAT.col} />
      <Svg>
        <Rect x={MAT.l1 - 5.1} y={MAT.y} w={15.4} h={13.6} o={partsO * pulse(t, b.mat, 1.3)} color={L1_C} fill="none" width={0.35} />
        <Rect x={MAT.l2 - 5.1} y={MAT.y} w={15.4} h={13.6} o={partsO * pulse(t, b.mat, 1.3)} color={L2_C} fill="none" width={0.35} />
      </Svg>
      <T x={MAT.times} y={MAT.y} size={3.6} color={MUTED} o={matO * clamp01((slide - 0.92) / 0.08)}>
        ×
      </T>
      <T x={MAT.eq} y={MAT.y} size={3.6} color={MUTED} o={prodO}>
        =
      </T>
      <MatrixGlyph x={MAT.w} y={MAT.y} m={FILM_PAIR_MERGED.W} o={prodO} color={MERGED_C} size={MAT.size} col={MAT.col} />
      <T x={MAT.w2} y={MAT.y + 9.6} size={2.6} color={L2_C} o={matO * clamp01((slide - 0.92) / 0.08)}>
        第二层的矩阵
      </T>
      <T x={MAT.w1} y={MAT.y + 9.6} size={2.6} color={L1_C} o={matO * clamp01((slide - 0.92) / 0.08)}>
        第一层的矩阵
      </T>
      <T x={MAT.w} y={MAT.y + 9.6} size={2.6} color={MERGED_C} o={prodO}>
        一个矩阵
      </T>
      <T x={52} y={39} size={2.8} o={seriesO} className="tabular">
        合起来的偏置：第二层的矩阵 × {vecText(FILM_PAIR[0].b)} + {vecText(FILM_PAIR[1].b)} = {vecText(w2b1)} + {vecText(FILM_PAIR[1].b)} ={" "}
        <span style={{ color: MERGED_C, fontWeight: 600 }}>{vecText(FILM_PAIR_MERGED.b)}</span>
      </T>
      <Term x={50} y={46} word="线性层" gloss="乘一个矩阵，再加一串数" size={4.4} o={enter(t, b.linear - 0.1, 0.4) * matO * (1 - enter(t, b.equal - 0.3, 0.3))} />
      <T x={50} y={47} size={3.8} weight={600} color={MERGED_C} o={enter(t, b.equal - 0.1, 0.4) * matO}>
        两层线性层 = 一层
      </T>

      {/* 10 layers, then 100, folding into one */}
      <Svg>
        <g opacity={stackO}>
          {Array.from({ length: 100 }, (_, i) => {
            const shown = i < 10 ? 1 : hundred
            if (shown <= 0.01) return null
            const n = lerp(10, 100, hundred)
            const span = 64
            const x = 50 - span / 2 + ((i + 0.5) / Math.max(10, n)) * span
            const at = lerp(x, 50, foldP)
            const w = lerp(i < 10 ? 4.6 : 0.4, 0.4, hundred)
            return <rect key={i} x={at - w / 2} y={18} width={w} height={16} rx={0.3} fill={BG} stroke={i % 2 ? L2_C : L1_C} strokeWidth={0.2} opacity={shown * (1 - foldP * 0.9)} />
          })}
          <Rect x={50} y={26} w={13} h={16} o={foldP} color={MERGED_C} width={0.4} />
        </g>
      </Svg>
      <T x={50} y={13} size={3.2} color={MUTED} o={stackO * enter(t, b.ten - 0.2, 0.3) * (1 - enter(t, b.hundred - 0.2, 0.3))} className="tabular">
        10 层
      </T>
      <T x={50} y={13} size={3.2} color={MUTED} o={stackO * enter(t, b.hundred - 0.1, 0.3) * (1 - foldP)} className="tabular">
        100 层，中间不加门
      </T>
      <T x={50} y={26} size={3.2} weight={600} color={MERGED_C} o={stackO * foldP}>
        一层
      </T>
      <T x={50} y={42} size={3.6} weight={600} color={MERGED_C} o={stackO * lastO}>
        最后还是一层
      </T>

      {/* one layer a hundred wide */}
      <Svg>
        <g opacity={wideO * (1 - wideCollapse)}>
          {[0, 1].map((k) => (
            <circle key={`i${k}`} cx={28} cy={24 + k * 8} r={1.5} fill={BG} stroke={DATA_C} strokeWidth={0.25} />
          ))}
          {Array.from({ length: 100 }, (_, k) => (
            <circle key={`h${k}`} cx={50} cy={9 + k * 0.37} r={0.2} fill={L1_C} stroke="none" />
          ))}
          {[0, 1].map((k) => (
            <circle key={`o${k}`} cx={72} cy={24 + k * 8} r={1.5} fill={BG} stroke={NET_C} strokeWidth={0.25} />
          ))}
          <path d="M29.5 24L49.6 9M29.5 24L49.6 45.6M29.5 32L49.6 9M29.5 32L49.6 45.6M50.4 9L70.5 24M50.4 45.6L70.5 24M50.4 9L70.5 32M50.4 45.6L70.5 32" stroke="var(--border)" strokeWidth={0.18} />
        </g>
      </Svg>
      <T x={50} y={50} size={3.2} color={MUTED} o={wideO * (1 - wideCollapse)} className="tabular">
        中间加宽到 100 个数
      </T>
      <T x={50} y={26} size={4.2} weight={600} o={wideO * wideCollapse} className="tabular">
        形状：{FILM_NUMBERS.wide.shapes}
      </T>
      <T x={50} y={34} size={3.4} color={MERGED_C} o={wideO * enter(t, b.stillOne + 0.3, 0.4)}>
        还是一个矩阵
      </T>
    </>
  )
}

// ── 3 一层只画得出直线 ─────────────────────────────────────────────────────────
/** The sweep of chapter 3: angle and offset of the line, through a few places. */
function sweepAt(t: number, b: Beats, still: boolean) {
  const keys: [number, number, number][] = [
    [b.two - 0.4, 0.15, 0.1],
    [b.anyLine, 0.15, 0.1],
    [b.anyLine + 1.1, 0.9, 0.55],
    [b.anyLine + 2.2, 1.9, -0.2],
    [b.cannot + 0.8, 2.7, 0.7],
    [b.cannot + 2, 3.6, 0.05],
    [b.more + 1, 4.4, -0.6],
  ]
  let a = keys[0][1]
  let c = keys[0][2]
  for (let i = 1; i < keys.length; i++) {
    const p = move(t, keys[i - 1][0], keys[i][0] - keys[i - 1][0], still)
    if (p <= 0) break
    a = lerp(keys[i - 1][1], keys[i][1], p)
    c = lerp(keys[i - 1][2], keys[i][2], p)
  }
  return { angle: a, offset: c }
}

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.why - 1 || t > b.relu + 1.5) return null
  const out = 1 - enter(t, b.relu - 0.4, 0.6)
  const frameO = enter(t, b.why - 0.2, 0.6) * out
  const f = RING_LEFT
  const lineO = enter(t, b.two - 0.4, 0.5) * out * (1 - enter(t, b.around - 0.3, 0.5))
  const { angle, offset } = sweepAt(t, b, still)
  const L = lineThrough(angle, offset)
  const pointsO = enter(t, b.ringW - 0.2, 0.5) * out
  const lift: [number, number] = [pulse(t, b.outer, 1.1), pulse(t, b.center, 1.1)]
  const counterO = enter(t, b.anyLine, 0.4) * out * (1 - enter(t, b.around - 0.3, 0.5))
  const circleP = clamp01((t - b.around + 0.2) / 1.2)
  const circleO = enter(t, b.around - 0.2, 0.3) * out
  const phaseA = out * (1 - enter(t, b.ringW - 0.3, 0.3))
  const RX = 59
  const collapse = move(t, b.justOne - 0.4, 0.8, still)
  const gone = 1 - enter(t, b.around - 0.3, 0.5)
  const boxesO = enter(t, b.more - 0.2, 0.4) * out * gone
  return (
    <>
      <Svg>
        <RingFrameBox f={f} o={frameO} />
        <LineInRing f={f} angle={angle} offset={offset} o={lineO} tint={enter(t, b.scoreSum, 0.5)} flip={L.flip} />
        <RingPoints f={f} o={pointsO} wrong={counterO > 0.05 ? L.wrong : undefined} lift={lift} />
        <circle cx={rx(f, 0)} cy={ry(f, 0)} r={(0.66 * f.side) / (RING_BOX.hi - RING_BOX.lo)} fill="none" stroke={GATE_C} strokeWidth={0.45 + 0.3 * pulse(t, b.turn, 1)} pathLength={100} opacity={circleO} style={{ strokeDasharray: `${fx(circleP * 100)} 100` }} />
      </Svg>
      {/* what one layer can draw */}
      <T x={RX} y={13} size={3.2} weight={600} anchor="start" o={enter(t, b.matter - 0.2, 0.4) * phaseA}>
        一层能画出什么样的边界？
      </T>
      <T x={RX} y={20} size={2.8} anchor="start" o={enter(t, b.two - 0.2, 0.4) * phaseA}>
        二维：每类一个分数，高者胜
      </T>
      <T x={RX} y={25} size={2.8} anchor="start" o={enter(t, b.scoreSum - 0.2, 0.4) * phaseA}>
        分数 = 两坐标加权和 + 偏置
      </T>
      <T x={RX} y={32} size={3.4} weight={600} anchor="start" o={enter(t, b.lineB - 0.1, 0.4) * phaseA}>
        分数一样处：一条直线
      </T>
      {/* the ring */}
      <T x={RX} y={13} size={3.2} anchor="start" o={enter(t, b.ringW - 0.1, 0.4) * out}>
        圆环：<span style={{ color: INNER_C, fontWeight: 600 }}>中间一团</span>、<span style={{ color: OUTER_C, fontWeight: 600 }}>外面一圈</span>
      </T>
      <T x={RX} y={20} size={3} anchor="start" color={MUTED} o={counterO}>
        这条示意线分错的点：
        <span className="tabular" style={{ color: BAD_C, fontWeight: 600, marginLeft: "0.2em" }}>
          {L.wrong.size}
        </span>
      </T>
      <T x={RX} y={26.5} size={3.2} weight={600} anchor="start" o={enter(t, b.cannot - 0.1, 0.4) * out * (1 - enter(t, b.around - 0.3, 0.5))}>
        没有一条直线能完全分开
      </T>
      {/* 叠得再多 → 只是一层 */}
      <Svg>
        {[0, 1, 2].map((k) => (
          <Rect key={k} x={lerp(RX + 5 + k * 10, RX + 15, collapse)} y={36} w={9} h={5.6} o={boxesO * (k === 1 ? 1 : 1 - clamp01(collapse * 2.5))} color={k === 1 ? lerpColor(collapse) : k ? L2_C : L1_C} />
        ))}
      </Svg>
      {[0, 1, 2].map((k) => (
        <T key={k} x={lerp(RX + 5 + k * 10, RX + 15, collapse)} y={36} size={2.4} color={k === 1 && collapse > 0.5 ? MERGED_C : k ? L2_C : L1_C} o={boxesO * (k === 1 ? 1 : 1 - clamp01(collapse * 2.5))}>
          线性层
        </T>
      ))}
      <T x={RX + 21} y={36} size={3} weight={600} anchor="start" color={MERGED_C} o={enter(t, b.justOne, 0.4) * out * gone}>
        只是一层
      </T>
      <T x={RX} y={45} size={3.4} weight={600} anchor="start" o={enter(t, b.onlyLine - 0.1, 0.4) * out * gone}>
        边界还是一条直线
      </T>
      <T x={RX} y={36} size={3} anchor="start" color={GATE_C} o={enter(t, b.around, 0.4) * out}>
        想要的边界（示意）
      </T>
      <T x={RX} y={51.5} size={3} anchor="start" color={GATE_C} o={enter(t, b.around, 0.4) * out}>
        要围起来，边界要会拐弯：<span style={{ fontWeight: 600, opacity: enter(t, b.thatGate - 0.1, 0.4) }}>门</span>
      </T>
    </>
  )
}
const lerpColor = (p: number) => (p > 0.5 ? MERGED_C : L2_C)

// ── 4 非线性的门：ReLU ─────────────────────────────────────────────────────────
const RELU_CHART: Chart = { x0: 14, x1: 62, y0: 9, y1: 48, dx: [-3, 3], dy: [-1.6, 3.4] }
const relu = (x: number) => Math.max(0, x)
const ROT = (25 * Math.PI) / 180
/** The pipeline of chapter 4: [乘 2 加 1] → [ReLU] → [乘 3 减 4]. */
const P4 = { b1: 29, relu: 50, b2: 71, w: 15, rw: 8 }

/** The turned grid of chapter 4: lines of the plane turned 25°, as point lists in (u, v). */
const GRID_LINES: [number, number][][] = (() => {
  const out: [number, number][][] = []
  const c = Math.cos(ROT)
  const s = Math.sin(ROT)
  for (let k = -4; k <= 4; k++) {
    for (const dir of [0, 1]) {
      const pts: [number, number][] = []
      for (let i = 0; i <= 80; i++) {
        const q = -2.2 + (4.4 * i) / 80
        const p = k * 0.55
        const [a, bb] = dir ? [p, q] : [q, p]
        pts.push([a * c - bb * s, a * s + bb * c])
      }
      out.push(pts)
    }
  }
  return out
})()
/** Two grid lines that cross an axis, to watch bend. */
const BENT = [7, 10]

function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.relu - 1.5 || t > b.again + 1.5) return null
  const out = 1 - enter(t, b.back2 - 0.3, 0.6)
  // the big ReLU chart; its curve then shrinks into the pipeline's middle box
  const reluO = enter(t, b.relu - 0.6, 0.6)
  const intoBox = move(t, b.insert - 0.1, 1.0, still)
  const chartO = reluO * (1 - enter(t, b.insert - 0.3, 0.4))
  const leftP = clamp01((t - b.neg + 0.3) / 0.8)
  const rightP = clamp01((t - b.pos + 0.2) / 0.8)
  const kinkGlow = pulse(t, b.kink, 1.4)
  const straightGlow = pulse(t, b.straight, 1.2)
  const dashedO = enter(t, b.notLine - 0.2, 0.4) * chartO
  const ICON: Chart = { x0: P4.relu - 2.8, x1: P4.relu + 2.8, y0: PIPE_Y - 2.6, y1: PIPE_Y + 1.8, dx: RELU_CHART.dx, dy: RELU_CHART.dy }
  const RC: Chart = { ...RELU_CHART, x0: lerp(RELU_CHART.x0, ICON.x0, intoBox), x1: lerp(RELU_CHART.x1, ICON.x1, intoBox), y0: lerp(RELU_CHART.y0, ICON.y0, intoBox), y1: lerp(RELU_CHART.y1, ICON.y1, intoBox) }
  // the pipeline with ReLU between, and the toy chart under it
  const pipeEnd = 1 - enter(t, b.plane, 0.5)
  const pipeO = enter(t, b.insert, 0.6) * pipeEnd
  const curveO = reluO * pipeEnd
  const toyO = enter(t, b.insert + 0.3, 0.6) * pipeEnd
  const flatP = move(t, b.left - 0.6, 0.9, still)
  const solidO = enter(t, b.through - 0.3, 0.5) * toyO
  const atO = enter(t, b.at - 0.2, 0.4) * toyO
  const noO = enter(t, b.noMerge - 0.2, 0.4) * toyO
  // the plane: a turned grid; ReLU folds it into one corner while the view closes in on that corner
  const planeO = enter(t, b.plane + 0.4, 0.6) * out
  const foldP = move(t, b.folded - 0.6, 1.6, still)
  const slideP = move(t, b.other - 0.3, 1.0, still)
  const G0 = { x: 50, y: 30, s: 7.4 }
  const G1 = { x: 30, y: 47, s: 12.4 }
  const G2 = { x: 10, y: 47, s: 9.6 }
  const G = { x: lerp(lerp(G0.x, G1.x, foldP), G2.x, slideP), y: lerp(lerp(G0.y, G1.y, foldP), G2.y, slideP), s: lerp(lerp(G0.s, G1.s, foldP), G2.s, slideP) }
  const bentGlow = pulse(t, b.bent, 1.3)
  const fold = (u: number, v: number): [number, number] => [lerp(u, relu(u), foldP), lerp(v, relu(v), foldP)]
  const gx = (u: number) => G.x + u * G.s
  const gy = (v: number) => G.y - v * G.s
  // tanh and sigmoid
  const sideO = enter(t, b.tanhW - 0.3, 0.5) * out
  const TANH: Chart = { x0: 56, x1: 92, y0: 9, y1: 25, dx: [-3, 3], dy: [-1.3, 1.3] }
  const SIG: Chart = { x0: 56, x1: 92, y0: 34, y1: 50, dx: [-6, 6], dy: [-0.3, 1.3] }
  const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
  const rangeTO = enter(t, b.rangeT - 0.2, 0.4) * sideO
  const rangeSO = enter(t, b.rangeS - 0.2, 0.4) * out
  const curvedGlow = pulse(t, b.curved, 1.2)
  return (
    <>
      <Axes c={RELU_CHART} o={chartO} xTicks={[-2, -1, 1, 2]} yTicks={[1, 2, 3]} />
      <Svg>
        <g opacity={curveO}>
          <path d={curve(RC, relu, -3, lerp(-3, 0, leftP), 40)} stroke={GATE_C} strokeWidth={lerp(0.7 + 0.35 * straightGlow, 0.35, intoBox)} fill="none" opacity={leftP > 0.001 ? 1 : 0} />
          <path d={curve(RC, relu, 0, lerp(0, 3, rightP), 40)} stroke={GATE_C} strokeWidth={lerp(0.7 + 0.35 * straightGlow, 0.35, intoBox)} fill="none" opacity={rightP > 0.001 ? 1 : 0} />
        </g>
        <g opacity={chartO}>
          <path d={curve(RELU_CHART, (x) => x, -1.6, 0, 10)} stroke={MUTED} strokeWidth={0.35} strokeDasharray="1 0.8" fill="none" opacity={dashedO} />
          <circle cx={cx(RELU_CHART, 0)} cy={cy(RELU_CHART, 0)} r={1.2 + 1.2 * kinkGlow} fill="none" stroke={GATE_C} strokeWidth={0.32} opacity={enter(t, b.kink - 0.2, 0.3)} />
        </g>
      </Svg>
      <T x={cx(RELU_CHART, -1.6)} y={cy(RELU_CHART, 0) - 2.6} size={2.8} color={GATE_C} o={chartO * enter(t, b.neg, 0.3)}>
        ≤ 0 → 0
      </T>
      <T x={cx(RELU_CHART, 2) - 1.4} y={cy(RELU_CHART, 2.6)} size={2.8} anchor="end" color={GATE_C} o={chartO * enter(t, b.pos, 0.3)}>
        正数不变
      </T>
      <T x={cx(RELU_CHART, -1.7)} y={cy(RELU_CHART, -1.6) - 1} size={2.6} anchor="end" color={MUTED} o={dashedO}>
        直线会接着往下
      </T>
      <Term x={80} y={17} word="ReLU" gloss="≤ 0 变成 0，正数原样放过" size={5} color={GATE_C} o={enter(t, b.reluW - 0.1, 0.4) * chartO} />
      <Term x={80} y={36} word="非线性" gloss="写不成「乘几加几」的函数" size={4.6} o={enter(t, b.nonlinW - 0.1, 0.4) * chartO} />

      {/* the pipeline again, ReLU in the middle */}
      <Svg>
        <Arrow x1={15.5} y1={PIPE_Y} x2={P4.b1 - P4.w / 2 - 0.4} y2={PIPE_Y} o={pipeO} />
        <Arrow x1={P4.b1 + P4.w / 2 + 0.4} y1={PIPE_Y} x2={P4.relu - P4.rw / 2 - 0.4} y2={PIPE_Y} o={pipeO} />
        <Arrow x1={P4.relu + P4.rw / 2 + 0.4} y1={PIPE_Y} x2={P4.b2 - P4.w / 2 - 0.4} y2={PIPE_Y} o={pipeO} />
        <Arrow x1={P4.b2 + P4.w / 2 + 0.4} y1={PIPE_Y} x2={83} y2={PIPE_Y} o={pipeO} />
        <Rect x={P4.relu} y={PIPE_Y} w={P4.rw} h={7} o={pipeO} color={GATE_C} fill="none" width={0.3 + 0.35 * pulse(t, b.through, 1)} />
      </Svg>
      <T x={13} y={PIPE_Y} size={3.4} color={DATA_C} o={pipeO}>
        x
      </T>
      <T x={85} y={PIPE_Y} size={3.4} color={NET_C} o={pipeO}>
        y
      </T>
      <LayerBox x={P4.b1} y={PIPE_Y} w={P4.w} text={toyText(TOY[0].W[0][0], TOY[0].b[0])} color={L1_C} o={pipeO} glow={pulse(t, b.first, 1)} icon={false} />
      <LayerBox x={P4.b2} y={PIPE_Y} w={P4.w} text={toyText(TOY[1].W[0][0], TOY[1].b[0])} color={L2_C} o={pipeO} glow={pulse(t, b.second, 1)} icon={false} />
      <T x={P4.relu} y={PIPE_Y + 5.6} size={2.4} color={GATE_C} o={pipeO}>
        ReLU
      </T>
      {/* the toy chart: 6x − 1 dashed for reference, the ReLU version folding down on the left */}
      <Axes c={TOY_CHART} o={toyO} xTicks={[1]} yTicks={[-10, 5]} xLabel="x" yLabel="y" />
      <Svg>
        <path d={curve(TOY_CHART, toyLinear)} stroke={MERGED_C} strokeWidth={0.4} strokeDasharray="1.2 0.9" fill="none" opacity={toyO * lerp(1, 0.7, flatP)} />
        <path d={curve(TOY_CHART, (x) => lerp(toyLinear(x), toyRelu(x), flatP), TOY_CHART.dx[0], TOY_CHART.dx[1], 200)} stroke={NET_C} strokeWidth={0.65} fill="none" opacity={solidO} />
        <circle cx={cx(TOY_CHART, TOY_KINK)} cy={cy(TOY_CHART, TOY_FLAT)} r={1 + 0.8 * pulse(t, b.at, 1)} fill="none" stroke={GATE_C} strokeWidth={0.35} opacity={atO} />
      </Svg>
      <T x={cx(TOY_CHART, TOY_KINK) - 1.6} y={cy(TOY_CHART, TOY_FLAT) + 3} size={2.8} anchor="end" color={GATE_C} o={atO} className="tabular">
        x = {mn(TOY_KINK)}
      </T>
      <T x={cx(TOY_CHART, -1.5)} y={cy(TOY_CHART, TOY_FLAT) - 2.4} size={2.8} color={NET_C} o={enter(t, b.flatW, 0.4) * toyO} className="tabular">
        压平在 {mn(TOY_FLAT)}
      </T>
      <T x={cx(TOY_CHART, -1.95)} y={cy(TOY_CHART, 7.2)} size={2.8} anchor="start" color={MERGED_C} o={toyO * enter(t, b.insert + 0.5, 0.4)}>
        虚线：没有 ReLU 时
      </T>
      <T x={cx(TOY_CHART, 0.2)} y={cy(TOY_CHART, -9.5)} size={3.4} weight={600} anchor="start" color={BAD_C} o={noO}>
        写不成「乘几加几」
      </T>

      {/* the plane, turned grid, folded by ReLU */}
      <Svg>
        <clipPath id="fold-clip">
          <rect x={0} y={5.5} width={slideP > 0.5 ? 50 : 100} height={47.5} />
        </clipPath>
        <g opacity={planeO} clipPath="url(#fold-clip)">
          <path d={`M${fx(gx(-4))} ${fx(gy(0))}H${fx(gx(4))}M${fx(gx(0))} ${fx(gy(-4))}V${fx(gy(4))}`} stroke={MUTED} strokeWidth={0.22} />
          {GRID_LINES.map((pts, i) => {
            const d = pts
              .map(([u, v], j) => {
                const [p, q] = fold(u, v)
                return `${j ? "L" : "M"}${fx(gx(p))} ${fx(gy(q))}`
              })
              .join("")
            const hl = BENT.includes(i)
            return <path key={i} d={d} stroke={hl ? L1_C : DATA_C} strokeWidth={hl ? 0.5 + 0.35 * bentGlow : 0.22} fill="none" opacity={hl ? 1 : 0.5} strokeLinejoin="round" />
          })}
        </g>
      </Svg>
      <T x={80} y={14} size={3.2} weight={600} color={GATE_C} o={planeO * enter(t, b.each - 0.2, 0.4) * (1 - slideP)}>
        两个坐标各过一道 ReLU
      </T>
      <T x={80} y={19} size={2.6} color={MUTED} o={planeO * enter(t, b.each - 0.2, 0.4) * (1 - slideP)}>
        ≤ 0 的压到 0
      </T>
      <T x={80} y={30} size={3.4} weight={600} color={L1_C} o={enter(t, b.bent - 0.2, 0.4) * planeO * (1 - slideP)}>
        不少直线被折弯了
      </T>

      {/* tanh and sigmoid */}
      <Axes c={TANH} o={sideO} />
      <Axes c={SIG} o={enter(t, b.sigW - 0.3, 0.5) * out} />
      <Svg>
        <path d={curve(TANH, Math.tanh)} stroke={GATE_C} strokeWidth={0.55 + 0.35 * curvedGlow} fill="none" opacity={sideO} />
        <path d={curve(SIG, sigmoid)} stroke={GATE_C} strokeWidth={0.55 + 0.35 * curvedGlow} fill="none" opacity={enter(t, b.sigW - 0.3, 0.5) * out} />
        <path d={`M${TANH.x0} ${fx(cy(TANH, 1))}H${TANH.x1}M${TANH.x0} ${fx(cy(TANH, -1))}H${TANH.x1}`} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.8 0.6" opacity={rangeTO} />
        <path d={`M${SIG.x0} ${fx(cy(SIG, 1))}H${SIG.x1}`} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.8 0.6" opacity={rangeSO} />
      </Svg>
      <T x={TANH.x0} y={TANH.y0 - 1.2} size={3.2} weight={600} anchor="start" color={GATE_C} o={sideO}>
        tanh
      </T>
      <T x={cx(TANH, 0) - 1.5} y={cy(TANH, 1) + 2.8} size={2.6} anchor="end" color={MUTED} o={rangeTO}>
        夹在 −1 与 1 之间
      </T>
      <T x={SIG.x0} y={SIG.y0 - 1.2} size={3.2} weight={600} anchor="start" color={GATE_C} o={enter(t, b.sigW - 0.3, 0.5) * out}>
        sigmoid
      </T>
      <T x={cx(SIG, 0) - 1.5} y={cy(SIG, 1) + 2.8} size={2.6} anchor="end" color={MUTED} o={rangeSO}>
        夹在 0 与 1 之间
      </T>
      <T x={26} y={51} size={2.8} color={MUTED} o={sideO}>
        过了 ReLU 的平面
      </T>
    </>
  )
}

// ── 5 加了门，圆环分开了 ───────────────────────────────────────────────────────
const R5 = { x: 58, icon: 92 }
/** The theorem's chart: a smooth curve on −2…2, and polylines through it. */
const UAT: Chart = { x0: 9, x1: 55, y0: 11, y1: 47, dx: [-2, 2], dy: [-1.6, 1.8] }
export const uatTarget = (x: number) => Math.sin(1.7 * x) * 0.9 + 0.25 * x + 0.2 * Math.cos(4 * x)
/** A polyline of n pieces through the curve: what one hidden layer of n ReLUs can draw exactly. */
function polyline(n: number): string {
  const pts = Array.from({ length: n + 1 }, (_, i) => -2 + (4 * i) / n)
  return pts.map((x, i) => `${i ? "L" : "M"}${fx(cx(UAT, x))} ${fx(cy(UAT, uatTarget(x)))}`).join("")
}
export const UAT_PIECES = [3, 6, 12, 24]

/** Steps of the run as a function of time: 0 at 再训练, the first all-right step at 全分对了, then the end. */
function stepAt(t: number, b: Beats): number {
  const first = firstAll()
  const keys: [number, number][] = [
    [b.train, 0],
    [b.curve, 8],
    [b.enclosed, 30],
    [b.all - 0.2, first],
    [b.all + 1.8, RING_TRAIN.steps],
  ]
  if (t <= keys[0][0]) return 0
  for (let i = 1; i < keys.length; i++) {
    const [t1, s1] = keys[i]
    const [t0, s0] = keys[i - 1]
    if (t <= t1) {
      const p = easeInOut((t - t0) / (t1 - t0))
      // the jump to the end is a cut, not a count
      if (s1 === RING_TRAIN.steps) return p > 0.5 ? s1 : s0
      return Math.round(s0 + (s1 - s0) * p)
    }
  }
  return RING_TRAIN.steps
}
/** Exported for the tests: the step the picture shows at time t. */
export const filmStepAt = stepAt

function ChapterFive({ t, b }: StageProps) {
  if (t < b.back2 - 1 || t > b.todo1 + 1.5) return null
  const out = 1 - enter(t, b.todo1 - 0.4, 0.6)
  const ringO = enter(t, b.back2, 0.7) * (1 - enter(t, b.math - 0.6, 0.4))
  const f = RING_LEFT
  const step = stepAt(t, b)
  const list = snaps()
  const snap = step >= RING_TRAIN.steps ? list[list.length - 1] : list[Math.min(step, RELU_STEPS.length - 1)]
  const regionsO = enter(t, b.train - 0.2, 0.5) * ringO
  const paths = regionsOf(`relu3-${snap.step}`, scoreDiffFn(snap.layers, "relu"))
  const right = rightAt(snap.step)
  const allO = enter(t, b.all - 0.2, 0.3)
  const netO = enter(t, b.three - 0.3, 0.5) * ringO
  const reluIn = enter(t, b.addRelu - 0.2, 0.4)
  const icons = [
    { label: "线性层", color: L1_C, o: 1 },
    { label: "ReLU", color: GATE_C, o: reluIn },
    { label: "线性层", color: L1_C, o: 1 },
    { label: "ReLU", color: GATE_C, o: reluIn },
    { label: "线性层", color: L1_C, o: 1 },
  ]
  const iconY = (i: number) => 10.5 + i * 5.6
  const counterO = enter(t, b.train - 0.2, 0.4) * ringO
  // the theorem
  const uatO = enter(t, b.math - 0.1, 0.6) * out
  const pieces = t < b.wideW ? UAT_PIECES[0] : t < b.more2 ? UAT_PIECES[1] : t < b.closer ? UAT_PIECES[2] : UAT_PIECES[3]
  const curveO = uatO
  const curveLabelO = enter(t, b.cont - 0.2, 0.4) * uatO
  const cardX = 61
  return (
    <>
      <Svg>
        <RingFrameBox f={f} o={ringO} />
        <Regions f={f} o={regionsO} paths={paths} />
        <RingPoints f={f} o={ringO} />
        {icons.map((ic, i) => (
          <g key={i}>
            <Rect x={R5.icon} y={iconY(i)} w={8.4} h={4.4} o={netO * ic.o} color={ic.color} />
            {i < icons.length - 1 && <path d={`M${R5.icon} ${fx(iconY(i) + 2.2)}V${fx(iconY(i + 1) - 2.2)}`} stroke={MUTED} strokeWidth={0.2} opacity={netO * Math.min(ic.o, icons[i + 1].o)} />}
          </g>
        ))}
      </Svg>
      {icons.map((ic, i) => (
        <T key={i} x={R5.icon} y={iconY(i)} size={2.4} color={ic.color} o={netO * ic.o}>
          {ic.label}
        </T>
      ))}
      <T x={R5.x} y={30} size={2.6} anchor="start" color={MUTED} o={netO}>
        3 层线性层
      </T>
      <T x={R5.x} y={34} size={2.6} anchor="start" color={MUTED} o={netO}>
        中间 2 道 ReLU
      </T>
      <T x={R5.x} y={14} size={3} anchor="start" color={MUTED} o={counterO}>
        第 <span className="tabular">{step}</span> 步 · 训练点
      </T>
      <T x={R5.x} y={21} size={3.6} weight={600} anchor="start" o={counterO}>
        分对{" "}
        <span className="tabular" style={{ color: right === RING.n ? GOOD_C : FG }}>
          {right}
        </span>{" "}
        / {RING.n}
      </T>
      <T x={R5.x} y={42} size={3} anchor="start" color={MUTED} o={enter(t, b.curve - 0.2, 0.4) * ringO * (1 - allO)}>
        训练中，边界在变
      </T>
      <T x={R5.x} y={42} size={3.6} weight={600} anchor="start" color={GOOD_C} o={allO * ringO}>
        {RING.n} 个训练点全分对
      </T>
      <T x={R5.x} y={47.5} size={2.6} anchor="start" color={MUTED} o={allO * ringO}>
        实验二的同一次训练：
      </T>
      <T x={R5.x} y={51.5} size={2.6} anchor="start" color={MUTED} o={allO * ringO}>
        第 {firstAll()} 步起，到第 {RING_TRAIN.steps} 步仍全对
      </T>

      {/* the theorem: polylines of one ReLU layer closing in on a curve; the card */}
      <Axes c={UAT} o={uatO} />
      <Svg>
        <path d={curve(UAT, uatTarget)} stroke={MUTED} strokeWidth={0.55} fill="none" opacity={curveO * 0.55} />
        <path d={polyline(pieces)} stroke={GATE_C} strokeWidth={0.6} fill="none" strokeLinejoin="round" opacity={uatO} />
      </Svg>
      <T x={UAT.x0} y={UAT.y1 + 3} size={2.8} anchor="start" color={GATE_C} o={uatO} className="tabular">
        一层 ReLU 拼出的折线：{pieces} 段
      </T>
      <T x={UAT.x0} y={UAT.y0 - 1.4} size={2.8} anchor="start" color={MUTED} o={curveLabelO}>
        淡色：要逼近的连续曲线
      </T>
      <T x={cardX} y={12} size={3.4} weight={600} anchor="start" o={enter(t, b.math - 0.1, 0.4) * out}>
        万能近似定理
      </T>
      <T x={cardX} y={18.5} size={3} anchor="start" o={enter(t, b.cont - 0.3, 0.4) * out}>
        区间上的连续曲线和精度
      </T>
      <T x={cardX} y={23.5} size={3} anchor="start" o={enter(t, b.wideW - 0.3, 0.4) * out}>
        中间放足够多的 ReLU
      </T>
      <T x={cardX} y={28.5} size={3} anchor="start" o={enter(t, b.gates - 0.3, 0.4) * out}>
        最后加权相加
      </T>
      <T x={cardX} y={33.5} size={3} anchor="start" o={enter(t, b.approx - 0.3, 0.4) * out}>
        每点误差都压进这个精度
      </T>
      <T x={cardX} y={41} size={3} anchor="start" color={GOOD_C} o={enter(t, b.exists - 0.2, 0.4) * out}>
        只说：这样的权重存在
      </T>
      <T x={cardX} y={46} size={3} anchor="start" color={BAD_C} o={enter(t, b.notFind - 0.2, 0.4) * out}>
        没说：训练一定找得到
      </T>
      <T x={cardX} y={51} size={3} anchor="start" color={BAD_C} o={enter(t, b.howWide - 0.2, 0.4) * out}>
        没说：要多少个 ReLU
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ─────────────────────────────────────────────────────────
const CARD_STACK = stackView(STACK.seeds[0], STACK.layers.start, "relu")
const CARD_STACK_LIN = stackView(STACK.seeds[0], STACK.layers.start, "none")
const MINI1: Chart = { x0: 8, x1: 44, y0: 28.5, y1: 48.5, dx: [-3, 3], dy: [-3.6, 4] }
const MINI2: RingFrame = { x: 57, y: 28, side: 21 }

function ChapterSix({ t, b, still }: StageProps) {
  if (t < b.todo1 - 1) return null
  const card = enter(t, b.todo1 - 0.3, 0.6)
  const g = move(t, b.gateQ, 1, still)
  const net = (x: number) => lerp(CARD_STACK_LIN.net(x), CARD_STACK.net(x), g)
  const relu3 = snaps()[snaps().length - 1]
  const edgeP = enter(t, b.edge - 0.2, 0.6)
  const pathsRelu = regionsOf(`relu3-${relu3.step}`, scoreDiffFn(relu3.layers, "relu"))
  const mini1O = card * enter(t, b.lab1, 0.5)
  const mini2O = card * enter(t, b.lab2, 0.5)
  return (
    <>
      <T x={6} y={11} size={3.4} weight={600} anchor="start" o={card * enter(t, b.todo1 - 0.1, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {STACK_TITLE}
      </T>
      <T x={9.6} y={16.5} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.pick - 0.2, 0.4)}>
        定：叠几层、加不加 ReLU
      </T>
      <T x={9.6} y={21} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.mergeQ - 0.2, 0.4)}>
        看：实线和虚线还重不重合
      </T>
      <Axes c={MINI1} o={mini1O} />
      <Svg>
        <path d={curve(MINI1, (x) => CARD_STACK_LIN.a * x + CARD_STACK_LIN.c)} stroke={MERGED_C} strokeWidth={0.45} strokeDasharray="1.2 0.9" fill="none" opacity={mini1O} />
        <path d={curve(MINI1, net)} stroke={NET_C} strokeWidth={0.6} fill="none" opacity={mini1O} />
      </Svg>
      <T x={9.6} y={25.5} size={2.6} anchor="start" color={MUTED} o={mini1O * (1 - enter(t, b.gateQ - 0.3, 0.3))}>
        不加门：实线和虚线重合
      </T>
      <T x={9.6} y={25.5} size={2.6} anchor="start" color={NET_C} o={mini1O * enter(t, b.gateQ + 0.1, 0.3)}>
        加 ReLU：实线拐了弯
      </T>
      <T x={52} y={11} size={3.4} weight={600} anchor="start" o={card * enter(t, b.todo1 + 0.1, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {RING_TITLE}
      </T>
      <T x={55.6} y={16.5} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.swap - 0.2, 0.4)}>
        你来换：门、层数
      </T>
      <T x={55.6} y={21} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.edge - 0.2, 0.4)}>
        看：训练出来的边界
      </T>
      <T x={58.6} y={25} size={2.8} anchor="start" color={MUTED} o={card * enter(t, b.count - 0.2, 0.4)} className="tabular">
        和 {RING.n} 个点里分对了几个
      </T>
      <Svg>
        <RingFrameBox f={MINI2} o={mini2O} />
        <Regions f={MINI2} o={card * edgeP} paths={pathsRelu} />
        <RingPoints f={MINI2} o={mini2O} />
      </Svg>
      <T x={MINI2.x + MINI2.side + 2} y={MINI2.y + 4} size={2.6} anchor="start" color={GATE_C} o={card * edgeP}>
        比如加 ReLU
      </T>
      <T x={50} y={52} size={2.8} o={card * enter(t, b.watchW - 0.2, 0.4)}>
        盯住：不加门时，边界是不是都是直线
        <span style={{ opacity: enter(t, b.w2 - 0.2, 0.4) }}>；加了门，训练中边界怎么变</span>
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "为什么要非线性",
  audio,
  timing,
  // the ring with the ReLU network's boundary closed round the disc, every point right
  poster: timing.beats.all + 0.4,
  Stage,
  chapters: CHAPTERS,
}

export default function NonlinearityFilm() {
  return <LessonFilm film={film} />
}
