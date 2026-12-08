import * as React from "react"
import { LAB_TITLE as LAB1 } from "@/widgets/neurons/GateLab"
import { LAB_TITLE as LAB2 } from "@/widgets/neurons/NeuronLab"
import { AND_B, AND_W, CORNERS, EXAMPLE_X, ONE, OR_B, TARGETS, gate, says, score, threshold, weightedSum, type Gate, type Vec } from "@/widgets/neurons/neuron"
import { B_C, IN_C, OUT_C, RIGHT_C, W_C, WRONG_C, Z_C, f2, num, short, term } from "@/widgets/neurons/neuron-format"
import { oneInput } from "@/widgets/neurons/neuron-plots"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, World, camera, chaptersOf, clamp01, easeInOut, enter, lerp, lerpView, project, pulse, spring, type LessonFilmDef, type StageProps, type Vec3, type View3 } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 一个神经元在算什么, about 3 min 39 s (draft timing), five chapters. Two pictures carry the film: a neuron drawn as a
 * diagram (two inputs, two weights, a bias, a sum, a gate) for the first two chapters, and the plane of its two
 * inputs for the last three, flat and then tilted so the gate's output stands up as height. The neuron is the
 * lesson's own 「与」: both weights 1, bias −1.5; the input the arithmetic follows is (1, 0).
 *
 * 1 神经元：加权求和
 *   a small network draws itself (神经网络, 许多神经元) → one neuron in it lights, the rest dim (一个神经元) → it grows
 *   into a nerve cell, drawn as a sketch (示意: a body, branching dendrites, an axon) → 一个算式: the two thickest
 *   dendrites straighten into the two input edges, the body into the sum's circle, the axon into the output arrow
 *   (carry: the cell becomes the diagram) → 输入, 权重 (Term) → each input's product runs down its edge into the sum,
 *   the bias drops in from above (Term 偏置), the sum lights (Term 加权求和) → on the right, the inputs and weights as
 *   two rows of boxes: 点积 (Term), then + 偏置 → the numbers fill the boxes and the edges: 1 × 1 + 0 × 1 + (−1.5)
 *   = −0.5 lands → the second input goes and the card turns into a plot of one input's weighted sum, a straight
 *   line, its weight turned to and fro (拧权重).
 * 2 激活函数：过一道门          carried by the diagram: the second input comes back, a gate box slides in on the output
 *   −0.5 runs into the gate (门的输出才是输出) → 激活函数 (Term) → the gate box grows into a large plot of output
 *   against weighted sum (carry: the box becomes the plot's frame), the diagram goes → 阶跃 draws (Term), its two
 *   halves light → it bends into sigmoid (Term), 0.5 at the middle → into ReLU (Term) → all three at once, a line at
 *   −0.5 and the three outputs, 0, 0.38, 0, land one by one → two input pairs, (1, 0) and (0, 1), both point at
 *   −0.5 on the axis: same output → the plot goes; three neurons in a chain lose their gates and slide into one sum.
 * 3 分界线：一条直线            the chain's last sum becomes the formula on the right (carry); the plane fades in (a
 *   chapter change) → the four corners and their weighted sums → the line where it is 0 draws, the two sides tint
 *   → two points that really are 0 (the four corners are only the scoring points), the line through them → a dot walks
 *   along the line, one step along it (往左 1、往上 1) and the weights' arrow from the same point: (−1) × 1 + 1 × 1 = 0, a
 *   right angle → the weights turn (the line turns), then, weights back and held, the bias moves (the line slides) →
 *   the step gate's two sides (the line itself is 0).
 * 4 换门，线不弯                carried by the plane, which tilts into 3D (the camera): the output rises as height, a
 *   cliff → it bends into a slope → it folds into a ramp → the three gates again, quickly, their turn always over
 *   the same line; one line along the surface lights: its height does not change → the plane tilts back flat, the
 *   line unbent → 与: the corners get their targets, the line cuts the top-right one off, and that corner is read
 *   through a sigmoid (0.5 → 0.62 → 判成 1) → 或: the bias slides, the line moves down-left → 接起来: the line, the
 *   targets and the marks fade off the plane (what is solved is put away), a small network again (callback to the
 *   first shot).
 * 5 接下来动手做什么            carried by the plane, which shrinks to the right half (camera)
 *   the closing card: the two experiments by their titles on the page; the first one's gate curve, the second one's
 *   plane with its corners, the three targets and their rules (no target drawn on the corners, no line: the guess
 *   before that experiment asks how many of 异或's corners one neuron gets).
 *
 * Every number comes from @/widgets/neurons/neuron, the experiments' own functions; film.test.ts checks the ones the
 * narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
type Beats = StageProps["b"]

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const BG = "var(--background)"

// ── the numbers: all computed ────────────────────────────────────────────────
const EX_Z = weightedSum(AND_W, EXAMPLE_X, AND_B)
const CORNER_Z = CORNERS.map((x) => weightedSum(AND_W, x, AND_B))

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  w: AND_W,
  b: AND_B,
  orB: OR_B,
  x: EXAMPLE_X,
  z: EX_Z,
  /** The three gates at the example's weighted sum, as the screen writes them. */
  at: { step: short(gate("step", EX_Z)), sigmoid: f2(gate("sigmoid", EX_Z)), relu: short(gate("relu", EX_Z)) },
  /** (1, 0) and (0, 1): the same weighted sum. */
  pairs: [weightedSum(AND_W, [1, 0], AND_B), weightedSum(AND_W, [0, 1], AND_B)],
  corners: CORNER_Z,
  and: score(AND_W, AND_B, "and"),
  or: score(AND_W, OR_B, "or"),
}

// ── helpers ─────────────────────────────────────────────────────────────────
const fx = (v: number) => v.toFixed(2)
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
/** A value moved by keys: each one takes it to `to` over `dur` from `at`. */
function track(t: number, from: number, keys: { at: number; dur: number; to: number }[], still: boolean) {
  let v = from
  for (const k of keys) {
    const p = move(t, k.at, k.dur, still)
    if (p > 0) v = lerp(v, k.to, p)
  }
  return v
}
type P2 = readonly [number, number]
const mixP = (a: P2, c: P2, k: number): P2 => [lerp(a[0], c[0], k), lerp(a[1], c[1], k)]
const poly = (pts: readonly P2[]) => pts.map((p, i) => `${i ? "L" : "M"}${fx(p[0])} ${fx(p[1])}`).join("")

function head(x1: number, y1: number, x2: number, y2: number, h = 1.4) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** A line from a to b drawn up to `p`, with an arrowhead once it is drawn. */
function Arrow({ a, b, p = 1, o = 1, color, width = 0.35, h = 1.4, noHead }: { a: P2; b: P2; p?: number; o?: number; color: string; width?: number; h?: number; noHead?: boolean }) {
  if (o <= 0.002 || p <= 0.002) return null
  const q = clamp01(p)
  const e: P2 = [lerp(a[0], b[0], q), lerp(a[1], b[1], q)]
  const len = Math.hypot(e[0] - a[0], e[1] - a[1])
  const k = noHead || len < 0.01 ? 1 : Math.max(0, (len - h * 0.7) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(a[0] + (e[0] - a[0]) * k)} ${fx(a[1] + (e[1] - a[1]) * k)}`} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" />
      {!noHead && len > 0.01 && <path d={head(a[0], a[1], e[0], e[1], h)} fill={color} />}
    </g>
  )
}

/** A number or a word in a box (the rows of chapter 1). */
function Box({ x, y, w = 6, h = 4.4, o, color, children, scale = 1, size = 2.8 }: { x: number; y: number; w?: number; h?: number; o: number; color: string; children: React.ReactNode; scale?: number; size?: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={0.8} fill={BG} stroke={color} strokeWidth={0.22} opacity={o} />
      </Svg>
      <T x={x} y={y} size={size} weight={600} color={color} o={o} scale={scale} className="tabular">
        {children}
      </T>
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <Network t={t} b={b} still={still} />
      <Diagram t={t} b={b} still={still} />
      <GatePlot t={t} b={b} still={still} />
      <Chain t={t} b={b} still={still} />
      <PlaneScene t={t} b={b} still={still} />
      <Closing t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 神经元：加权求和 ────────────────────────────────────────────────────────
/** A small network (示意): two inputs, three neurons, two outputs. The middle neuron is the one the film opens up. */
const NET = {
  inp: [
    [24, 19],
    [24, 37],
  ] as P2[],
  hid: [
    [50, 12],
    [50, 28],
    [50, 44],
  ] as P2[],
  out: [
    [76, 20],
    [76, 36],
  ] as P2[],
}
const NET_EDGES: { a: P2; b: P2; mine: boolean; d: number }[] = [
  ...NET.inp.flatMap((a) => NET.hid.map((h, j) => ({ a, b: h, mine: j === 1, d: 0 }))),
  ...NET.hid.flatMap((h) => NET.out.map((o) => ({ a: h, b: o, mine: false, d: 0.35 }))),
]

/** The network sketch, in whatever place and size (`at` its centre, `k` its scale): the hook, and again at 接起来. */
function NetSketch({ cx, cy, k, o, lit = 0, draw = 1, t, at }: { cx: number; cy: number; k: number; o: number; lit?: number; draw?: number; t: number; at: number }) {
  if (o <= 0.002) return null
  const P = (p: P2): P2 => [cx + (p[0] - 50) * k, cy + (p[1] - 28) * k]
  return (
    <Svg>
      <g opacity={o}>
        {NET_EDGES.map((e, i) => {
          const a = P(e.a)
          const c = P(e.b)
          const p = clamp01((draw - e.d) / 0.65)
          return <path key={i} d={`M${fx(a[0])} ${fx(a[1])}L${fx(lerp(a[0], c[0], p))} ${fx(lerp(a[1], c[1], p))}`} stroke={e.mine && lit > 0 ? Z_C : MUTED} strokeWidth={0.28 * k + (e.mine ? 0.15 * lit : 0)} opacity={e.mine ? 1 : 1 - 0.75 * lit} />
        })}
        {[...NET.inp, ...NET.hid, ...NET.out].map((n, i) => {
          const mine = n === NET.hid[1]
          const s = spring(t, at + 0.15 * (n[0] - 24) / 26)
          const [x, y] = P(n)
          return <circle key={i} cx={x} cy={y} r={2.6 * k * s * (mine ? 1 + 0.5 * lit : 1)} fill={BG} stroke={mine && lit > 0 ? Z_C : FG} strokeWidth={0.3 * k} opacity={mine ? 1 : 1 - 0.75 * lit} />
        })}
      </g>
    </Svg>
  )
}

function Network({ t, b, still }: StageProps) {
  if (t > b.formula + 0.5) return null
  const o = enter(t, b.net - 0.2, 0.5) * (1 - enter(t, b.cell - 0.4, 0.6))
  const draw = 1.3 * clamp01((t - b.net) / 1.4)
  const lit = move(t, b.one - 0.1, 0.8, still)
  return (
    <>
      <NetSketch cx={50} cy={28} k={1} o={o} lit={lit} draw={draw} t={t} at={b.net} />
      <T x={50} y={51.5} size={2.6} color={MUTED} o={during(t, b.many, b.one - 0.1)}>
        神经网络：许多神经元连在一起
      </T>
      <Term x={50} y={51} word="神经元" size={3.6} color={Z_C} o={during(t, b.one, b.cell - 0.3)} />
    </>
  )
}

// the diagram, in stage units: the neuron opened up
const IN: P2[] = [
  [15, 17],
  [15, 39],
]
const R_IN = 3.6
const SUM: P2 = [46, 28]
const R_SUM = 6
const BIAS: P2 = [46, 10.5]
const GATE: P2 = [65, 28]
const GATE_H = 4.6
const OUT_END: P2 = [80, 28]
/** Where an edge from input i leaves its node and meets the sum's circle. */
const edgeOf = (i: number): [P2, P2] => {
  const [ax, ay] = IN[i]
  const [cx, cy] = SUM
  const d = Math.hypot(cx - ax, cy - ay)
  const ux = (cx - ax) / d
  const uy = (cy - ay) / d
  return [
    [ax + ux * R_IN, ay + uy * R_IN],
    [cx - ux * R_SUM, cy - uy * R_SUM],
  ]
}
const EDGES = [edgeOf(0), edgeOf(1)]
/** A label beside the middle of edge i (above the top edge, below the bottom one). */
const edgeLabel = (i: number, off = 3): P2 => {
  const [a, c] = EDGES[i]
  return [(a[0] + c[0]) / 2 - 1, (a[1] + c[1]) / 2 + (i === 0 ? -off : off)]
}

// the nerve cell (示意): a body round the sum, dendrites to the left, an axon to the right
const DEND_MAIN: P2[][] = [
  [
    [42.2, 24.6],
    [36, 20.5],
    [28, 18.6],
    [19.6, 17.4],
  ],
  [
    [42.2, 31.4],
    [36, 35.5],
    [28, 37.4],
    [19.6, 38.6],
  ],
]
const DEND_EXTRA: P2[][] = [
  [
    [44.4, 23.4],
    [43, 15.5],
    [39.5, 10],
  ],
  [
    [44.4, 32.6],
    [43.5, 40.5],
    [40, 46],
  ],
  [
    [36, 20.5],
    [33, 13],
  ],
  [
    [36, 35.5],
    [32.5, 43],
  ],
  [
    [28, 18.6],
    [24, 12.2],
  ],
  [
    [28, 37.4],
    [24, 43.6],
  ],
  [
    [43, 15.5],
    [47.5, 11],
  ],
]
const AXON: P2[] = [
  [50.6, 28],
  [55, 29],
  [60, 27.2],
  [66, 28.4],
  [71, 28],
]
const AXON_ENDS: P2[][] = [
  [
    [71, 28],
    [74, 25],
  ],
  [
    [71, 28],
    [74.5, 30.5],
  ],
]
/** A dendrite's points, straightened onto input edge i (input end last). */
const onEdge = (i: number, n: number): P2[] => {
  const [a, c] = EDGES[i]
  return Array.from({ length: n }, (_, k) => mixP(c, a, k / (n - 1)))
}
const SUM_OUT: P2 = [SUM[0] + R_SUM, SUM[1]]
const OUT_LINE: P2[] = Array.from({ length: AXON.length }, (_, k) => mixP(SUM_OUT, [56, 28], k / (AXON.length - 1)))

/** The second input and its edge: there in chapter 1, gone while 「只有一个输入」, back for the gate. */
const secondInput = (t: number, b: Beats) => 1 - enter(t, b.oneIn, 0.5) * (1 - enter(t, b.gate + 0.2, 0.5))

function Diagram({ t, b, still }: StageProps) {
  if (t < b.cell - 0.6 || t > b.kinds + 1.2) return null
  // the cell, then the straightening (一个算式)
  const cellO = enter(t, b.cell - 0.4, 0.6)
  const morph = move(t, b.formula, 1.3, still)
  // the whole diagram goes as the gate box grows into the plot
  const out = enter(t, b.act + 1.4, 0.8)
  const o = cellO * (1 - out)
  const two = secondInput(t, b)
  const bodyR = lerp(4.4, R_SUM, morph)
  // the numbers fill in during 「比如」
  const exW = enter(t, b.exW, 0.4)
  const exB = enter(t, b.exB, 0.4)
  const exX = enter(t, b.exX, 0.4)
  // 「拧旋钮」: the first weight turned to and fro
  const knob = track(
    t,
    AND_W[0],
    [
      { at: b.knobs - 0.2, dur: 0.8, to: 1.7 },
      { at: b.knobs + 0.7, dur: 0.9, to: 0.5 },
      { at: b.knobs + 1.8, dur: 0.8, to: AND_W[0] },
    ],
    still,
  )
  const knobOn = during(t, b.knobs - 0.2, b.gate + 0.2)
  // the products running down the edges into the sum (乘上自己的权重 … 加起来)
  const run = move(t, b.addUp - 0.4, 0.9, still)
  const prodO = during(t, b.times, b.addUp + 0.6, 0.35, 0.3)
  // chapter 2: the gate slides in, −0.5 runs into it
  const gateIn = spring(t, b.door - 0.2)
  const gateO = enter(t, b.door - 0.3, 0.4)
  const chipRun = move(t, b.door, 1.0, still)
  // the camera leans in on the diagram while it is built, and back out when the card on the right comes in
  const cam = camera(
    t,
    [
      { t: 0, x: 50, y: 28.125, zoom: 1 },
      { t: b.inputs - 0.3, x: 35, y: 28.5, zoom: 1.25, dur: 1.2 },
      { t: b.rows - 0.6, x: 50, y: 28.125, zoom: 1, dur: 1.0 },
    ],
    still,
  )
  return (
    <>
      <World cam={cam}>
      <Svg>
        <g opacity={o}>
          {/* dendrites → the input edges */}
          {DEND_MAIN.map((d, i) => {
            const pts = d.map((p, k) => mixP(p, onEdge(i, d.length)[k], morph))
            return <path key={i} d={poly(pts)} stroke={morph > 0.5 ? IN_C : MUTED} strokeWidth={lerp(0.55, 0.35, morph)} fill="none" strokeLinecap="round" opacity={i === 1 ? two : 1} />
          })}
          {DEND_EXTRA.map((d, i) => (
            <path key={`x${i}`} d={poly(d)} stroke={MUTED} strokeWidth={0.4} fill="none" strokeLinecap="round" opacity={1 - morph} />
          ))}
          {/* axon → the output arrow */}
          <path d={poly(AXON.map((p, k) => mixP(p, OUT_LINE[k], morph)))} stroke={morph > 0.5 ? Z_C : MUTED} strokeWidth={lerp(0.55, 0.35, morph)} fill="none" strokeLinecap="round" opacity={1 - enter(t, b.door - 0.3, 0.3)} />
          {AXON_ENDS.map((d, i) => (
            <path key={`a${i}`} d={poly(d)} stroke={MUTED} strokeWidth={0.4} fill="none" strokeLinecap="round" opacity={1 - morph} />
          ))}
          {/* the body → the sum */}
          <circle cx={SUM[0]} cy={SUM[1]} r={bodyR} fill={BG} stroke={morph > 0.5 ? Z_C : FG} strokeWidth={0.35 + 0.3 * pulse(t, b.sumWord, 0.9) + 0.3 * pulse(t, b.addUp + 0.4, 0.8)} />
          {/* inputs */}
          {IN.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={R_IN * spring(t, b.inWord - 0.2 + 0.15 * i)} fill={BG} stroke={IN_C} strokeWidth={0.35} opacity={enter(t, b.inWord - 0.3, 0.3) * (i === 1 ? two : 1)} />
          ))}
          {/* the bias: drops in from above */}
          <g opacity={enter(t, b.bWord - 0.2, 0.3)} transform={`translate(0 ${fx(-6 * (1 - spring(t, b.bWord - 0.2)))})`}>
            <rect x={BIAS[0] - 5} y={BIAS[1] - 2.3} width={10} height={4.6} rx={0.9} fill={BG} stroke={B_C} strokeWidth={0.3} />
            <Arrow a={[BIAS[0], BIAS[1] + 2.3]} b={[SUM[0], SUM[1] - R_SUM - 0.2]} color={B_C} width={0.3} h={1.2} />
          </g>
          {/* the sum's output: an arrow (in chapter 2 it stops at the gate) */}
          <Arrow a={SUM_OUT} b={[lerp(56, GATE[0] - GATE_H - 0.3, gateO), 28]} color={Z_C} o={morph >= 1 ? 1 : 0} width={0.35} h={1.3} />
          {/* chapter 2: the gate, then the output */}
          <g opacity={gateO} transform={`translate(${fx(GATE[0])} ${fx(GATE[1])}) scale(${fx(Math.max(0.01, gateIn))}) translate(${fx(-GATE[0])} ${fx(-GATE[1])})`}>
            <rect x={GATE[0] - GATE_H} y={GATE[1] - GATE_H} width={2 * GATE_H} height={2 * GATE_H} rx={1} fill={BG} stroke={OUT_C} strokeWidth={0.4} />
            <path d={`M${GATE[0] - 3} ${GATE[1] + 2.2}C${GATE[0] - 0.6} ${GATE[1] + 2.2} ${GATE[0] + 0.6} ${GATE[1] - 2.2} ${GATE[0] + 3} ${GATE[1] - 2.2}`} stroke={OUT_C} strokeWidth={0.35} fill="none" />
          </g>
          <Arrow a={[GATE[0] + GATE_H + 0.3, 28]} b={OUT_END} p={move(t, b.door + 0.6, 0.6, still)} color={OUT_C} o={gateO} width={0.35} h={1.3} />
        </g>
      </Svg>
      {/* the cell's labels */}
      <T x={46} y={51} size={2.6} color={MUTED} o={o * during(t, b.cell, b.formula - 0.1)}>
        神经细胞（示意）
      </T>
      <T x={46} y={51} size={2.8} weight={600} o={o * during(t, b.formula, b.inputs - 0.2)}>
        一个算式，比真的神经细胞简单得多
      </T>
      {/* inputs and weights */}
      <T x={IN[0][0]} y={28} size={2.8} weight={600} color={IN_C} o={o * enter(t, b.inWord, 0.4) * (1 - enter(t, b.exX - 0.2, 0.3)) * two}>
        输入
      </T>
      {IN.map(([x, y], i) => (
        <T key={i} x={x} y={y} size={3} weight={600} color={IN_C} o={o * exX * (i === 1 ? two : 1)} className="tabular">
          {num(EXAMPLE_X[i])}
        </T>
      ))}
      <Term x={29} y={28} word="权重" size={3.4} color={W_C} o={o * enter(t, b.wWord, 0.4) * (1 - enter(t, b.times + 1.2, 0.4))} />
      {EDGES.map((_, i) => {
        const [x, y] = edgeLabel(i)
        const w = i === 0 ? knob : AND_W[i]
        const live = i === 0 && knobOn > 0
        return (
          <T key={i} x={x} y={y} size={2.8} weight={600} color={W_C} o={o * Math.max(during(t, b.times + 1.2, b.exW, 0.4, 0.3), exW) * (i === 1 ? two : 1)} className="tabular">
            {exW > 0 ? `× ${live ? num(Math.round(w * 10) / 10) : num(w)}` : "× 权重"}
          </T>
        )
      })}
      {/* the two products, running down the edges into the sum */}
      {EDGES.map(([a, c], i) => {
        const p = mixP(a, c, 0.42 + 0.58 * run)
        return (
          <T key={`p${i}`} x={p[0] + 3} y={p[1] + (i === 0 ? -6.2 : 6.2)} size={2.4} color={IN_C} o={o * prodO * (1 - run * 0.9)}>
            输入 × 权重
          </T>
        )
      })}
      <T x={SUM[0]} y={SUM[1]} size={4} weight={600} color={Z_C} o={o * enter(t, b.addUp, 0.4)}>
        +
      </T>
      <T x={BIAS[0]} y={BIAS[1]} size={2.6} weight={600} color={B_C} o={o * exB} dy={-6 * (1 - spring(t, b.bWord - 0.2))} className="tabular">
        {num(AND_B)}
      </T>
      <Term x={31} y={9.6} word="偏置" size={3.2} color={B_C} o={o * enter(t, b.bWord, 0.4) * (1 - enter(t, b.oneIn, 0.4))} gloss="和输入无关的数" />
      <Term x={SUM[0]} y={44} word="加权求和" size={3.6} color={Z_C} o={o * during(t, b.sumWord, b.exW, 0.4, 0.4)} gloss="输入乘权重，加起来，再加偏置" />
      {/* chapter 2: −0.5 runs into the gate; 激活函数 */}
      {(() => {
        const p = mixP([56, 23.6], [GATE[0], 18], chipRun)
        return (
          <T x={p[0]} y={p[1]} size={3} weight={600} color={Z_C} o={o * during(t, b.aNum, b.act + 1.2) * (1 - 0.6 * chipRun)} className="tabular">
            {num(EX_Z)}
          </T>
        )
      })()}
      <T x={OUT_END[0] + 2} y={28} size={2.8} weight={600} color={OUT_C} anchor="start" o={o * enter(t, b.outIs - 0.2, 0.4)}>
        输出
      </T>
      <T x={GATE[0]} y={GATE[1] + GATE_H + 3} size={2.6} color={OUT_C} o={o * during(t, b.door, b.act + 1.2)}>
        一道门
      </T>
      </World>
      <Card t={t} b={b} still={still} o={1 - enter(t, b.oneIn, 0.5)} />
      <OneInputLine t={t} b={b} knob={knob} o={during(t, b.oneIn + 0.3, b.gate + 0.2, 0.6, 0.5)} />
    </>
  )
}

/** The card on the right: the inputs and weights as two rows, 点积, + 偏置, then the numbers. */
function Card({ t, b, o }: StageProps & { o: number }) {
  const on = enter(t, b.rows - 0.2, 0.5) * o
  if (on <= 0.002) return null
  const exX = enter(t, b.exX, 0.4)
  const exW = enter(t, b.exW, 0.4)
  const cols = [79, 87]
  const lab = 73
  return (
    <>
      <T x={lab} y={13} size={2.6} anchor="end" color={IN_C} o={on}>
        输入
      </T>
      <T x={lab} y={19} size={2.6} anchor="end" color={W_C} o={on}>
        权重
      </T>
      {cols.map((x, i) => (
        <React.Fragment key={i}>
          <Box x={x} y={13} o={on} color={IN_C}>
            {exX > 0.5 ? num(EXAMPLE_X[i]) : <i>x{i ? "₂" : "₁"}</i>}
          </Box>
          <Box x={x} y={19} o={on} color={W_C}>
            {exW > 0.5 ? num(AND_W[i]) : <i>w{i ? "₂" : "₁"}</i>}
          </Box>
        </React.Fragment>
      ))}
      {/* 对应相乘再相加 = 点积, then the products in numbers */}
      <Term x={83} y={27} word="点积" size={3.2} gloss="对应相乘再相加" o={on * during(t, b.dotWord - 0.1, b.p1 - 0.2)} />
      <T x={83} y={27} size={2.8} weight={600} o={on * enter(t, b.p1 - 0.1, 0.4)} className="tabular">
        <span style={{ color: IN_C }}>1</span> × <span style={{ color: W_C }}>1</span>
        <span style={{ opacity: enter(t, b.p2 - 0.1, 0.4) }}>
          {" "}
          + <span style={{ color: IN_C }}>0</span> × <span style={{ color: W_C }}>1</span>
        </span>
      </T>
      <T x={83} y={34} size={2.8} weight={600} color={B_C} o={on * enter(t, b.plusB - 0.2, 0.4)} className="tabular">
        + {enter(t, b.pb - 0.1, 0.3) > 0.5 ? term(AND_B) : "偏置"}
      </T>
      <T x={83} y={41.5} size={enter(t, b.exZ, 0.3) > 0.5 ? 4 : 2.8} weight={600} color={Z_C} o={on * enter(t, b.plusB + 0.5, 0.4)} scale={lerp(1.25, 1, spring(t, b.exZ))} className="tabular">
        = {enter(t, b.exZ - 0.1, 0.3) > 0.5 ? num(EX_Z) : "加权求和"}
      </T>
    </>
  )
}

/** 「只有一个输入」: the card becomes the plot of weight × input + bias, fit/model's straight line. */
function OneInputLine({ t, b, knob, o }: { t: number; b: Beats; knob: number; o: number }) {
  if (o <= 0.002) return null
  const X0 = 64
  const X1 = 96
  const Y0 = 44
  const Y1 = 10
  const xr: [number, number] = [-1, 3]
  const yr: [number, number] = [-2, 2]
  const sx = (v: number) => X0 + ((v - xr[0]) / (xr[1] - xr[0])) * (X1 - X0)
  const sy = (v: number) => Y0 - ((v - yr[0]) / (yr[1] - yr[0])) * (Y0 - Y1)
  // the line, clipped to the box
  const pts: P2[] = []
  for (let i = 0; i <= 80; i++) {
    const x = xr[0] + ((xr[1] - xr[0]) * i) / 80
    const y = knob * x + AND_B
    if (y >= yr[0] && y <= yr[1]) pts.push([sx(x), sy(y)])
  }
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${X0} ${fx(sy(0))}H${X1}M${fx(sx(0))} ${Y0}V${Y1}`} stroke="var(--border)" strokeWidth={0.25} />
          <path d={poly(pts)} stroke={Z_C} strokeWidth={0.55} fill="none" strokeLinecap="round" />
        </g>
      </Svg>
      <T x={X0 + 1} y={Y1 + 1.5} size={2.6} anchor="start" color={MUTED} o={o}>
        权重 × 输入 + 偏置
      </T>
      <T x={X0 + 1} y={Y1 + 6} size={2.8} anchor="start" weight={600} color={Z_C} o={o * enter(t, b.straight - 0.2, 0.4)}>
        一条直线：<i>ŷ</i> = <i>wx</i> + <i>b</i>
      </T>
      <T x={X1} y={Y0 + 3} size={2.4} anchor="end" color={IN_C} o={o}>
        输入
      </T>
    </>
  )
}

// ── 2 激活函数：过一道门 ─────────────────────────────────────────────────────
/** The gate plot: weighted sum across, output up. */
const GP = { x0: 9, x1: 91, z: [-3, 3] as [number, number], yZero: 44, perOne: 24, top: 9 }
const gx = (z: number) => GP.x0 + ((z - GP.z[0]) / (GP.z[1] - GP.z[0])) * (GP.x1 - GP.x0)
const gy = (o: number) => GP.yZero - o * GP.perOne
const GATE_BOX = { x: GATE[0] - GATE_H, y: GATE[1] - GATE_H, w: 2 * GATE_H, h: 2 * GATE_H }
const PLOT_BOX = { x: GP.x0, y: GP.top - 0.5, w: GP.x1 - GP.x0, h: GP.yZero + 2 - (GP.top - 0.5) }

/** A gate's curve as a path over the plot, cut at the plot's top; the step's jump is drawn as its own segment. */
function gatePath(y: (z: number) => number, n = 160): string {
  const pts: P2[] = []
  let d = ""
  const flush = () => {
    if (pts.length > 1) d += poly(pts)
    pts.length = 0
  }
  for (let i = 0; i <= n; i++) {
    const z = GP.z[0] + ((GP.z[1] - GP.z[0]) * i) / n
    const v = y(z)
    const Y = gy(v)
    if (Y < GP.top) {
      if (pts.length) {
        // run up to the top edge, then stop
        const [px, py] = pts[pts.length - 1]
        const X = gx(z)
        const k = (py - GP.top) / (py - Y)
        pts.push([lerp(px, X, k), GP.top])
      }
      flush()
      continue
    }
    pts.push([gx(z), Y])
  }
  flush()
  return d
}
/** The gate that morphs: step → sigmoid → relu, each blend a straight mix of the two outputs. */
function morphed(t: number, b: Beats, still: boolean) {
  const toSig = move(t, b.sigWord - 0.1, 1.0, still)
  const toRelu = move(t, b.reluWord - 0.1, 1.0, still)
  return (z: number) => {
    const s = lerp(gate("step", z), gate("sigmoid", z), toSig)
    return lerp(s, gate("relu", z), toRelu)
  }
}
/** The step's own path: two flat runs (the morph samples too coarsely for it). */
const STEP_PATH = `M${fx(gx(GP.z[0]))} ${fx(gy(0))}H${fx(gx(0))}M${fx(gx(0))} ${fx(gy(1))}H${fx(gx(GP.z[1]))}`
/** The step has no values between 0 and 1: the jump is only a faint dashed hint, and the ends are marked (filled: 0 at z = 0; hollow: 1 just after). */
const STEP_JUMP = `M${fx(gx(0))} ${fx(gy(0))}V${fx(gy(1))}`
const SIG_PATH = gatePath((z) => gate("sigmoid", z))

function GatePlot({ t, b, still }: StageProps) {
  if (t < b.act + 1 || t > b.why + 1.5) return null
  const grow = move(t, b.act + 1.4, 1.2, still)
  const box = {
    x: lerp(GATE_BOX.x, PLOT_BOX.x, grow),
    y: lerp(GATE_BOX.y, PLOT_BOX.y, grow),
    w: lerp(GATE_BOX.w, PLOT_BOX.w, grow),
    h: lerp(GATE_BOX.h, PLOT_BOX.h, grow),
  }
  const o = 1 - enter(t, b.whyQ, 0.6)
  const boxO = enter(t, b.act + 1.2, 0.3) * (1 - enter(t, b.act + 2.4, 0.6)) * o
  const axes = enter(t, b.act + 2.2, 0.6) * o
  const drawStep = clamp01((t - b.stepWord) / 1.1)
  const onlyStep = 1 - enter(t, b.sigWord - 0.1, 0.2)
  const f = morphed(t, b, still)
  const morphD = gatePath(f)
  // 「刚才的负零点五」: all three at once, the line at −0.5 and its three outputs
  const all = enter(t, b.again - 0.3, 0.6) * o * (1 - 0.7 * enter(t, b.pairA - 0.4, 0.5))
  const legend = 1 - enter(t, b.only + 0.4, 0.5)
  const zLine = enter(t, b.again, 0.4) * o
  const outs = [
    { g: "step" as Gate, at: b.viaStep, name: "阶跃" },
    { g: "sigmoid" as Gate, at: b.viaSig, name: "sigmoid" },
    { g: "relu" as Gate, at: b.viaRelu, name: "ReLU" },
  ]
  // 「输入一和零、零和一」: two pairs, one weighted sum
  const pairsO = during(t, b.pairA - 0.2, b.whyQ) * o
  const zx = gx(EX_Z)
  return (
    <>
      <Svg>
        {/* the gate box growing into the plot */}
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={lerp(1, 0.6, grow)} fill="none" stroke={OUT_C} strokeWidth={0.4} opacity={boxO} />
        <g opacity={axes}>
          <path d={`M${GP.x0} ${GP.yZero}H${GP.x1}`} stroke={MUTED} strokeWidth={0.25} />
          <path d={`M${fx(gx(0))} ${GP.yZero + 1}V${GP.top}`} stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${GP.x0} ${fx(gy(1))}H${GP.x1}`} stroke={FAINT} strokeWidth={0.18} strokeDasharray="0.8 0.8" />
        </g>
        {/* the gate that changes shape */}
        {onlyStep > 0 ? (
          <>
            <path d={STEP_PATH} stroke={OUT_C} strokeWidth={0.6} fill="none" strokeDasharray={`${fx(drawStep * 200)} 400`} opacity={axes * onlyStep} strokeLinejoin="round" />
            <path d={STEP_JUMP} stroke={OUT_C} strokeWidth={0.2} strokeDasharray="0.5 0.5" fill="none" opacity={0.45 * axes * onlyStep * clamp01((drawStep - 0.5) * 2)} />
            <circle cx={gx(0)} cy={gy(0)} r={0.8} fill={OUT_C} opacity={axes * onlyStep * clamp01((drawStep - 0.5) * 2)} />
            <circle cx={gx(0)} cy={gy(1)} r={0.8} fill={BG} stroke={OUT_C} strokeWidth={0.3} opacity={axes * onlyStep * clamp01((drawStep - 0.5) * 2)} />
          </>
        ) : null}
        <path d={morphD} stroke={OUT_C} strokeWidth={0.6} fill="none" opacity={axes * (1 - onlyStep)} strokeLinejoin="round" />
        {/* the step's two halves light up: 大于零 → 1, 不然 → 0 */}
        <path d={`M${fx(gx(0))} ${fx(gy(1))}H${fx(gx(GP.z[1]))}`} stroke={OUT_C} strokeWidth={1.3} opacity={0.35 * pulse(t, b.above, 1.2) * axes} />
        <path d={`M${fx(gx(GP.z[0]))} ${fx(gy(0))}H${fx(gx(0))}`} stroke={OUT_C} strokeWidth={1.3} opacity={0.35 * pulse(t, b.else0, 1.2) * axes} />
        {/* sigmoid: 0.5 at 0 */}
        <circle cx={gx(0)} cy={gy(0.5)} r={0.9} fill={OUT_C} opacity={during(t, b.half - 0.3, b.reluWord) * axes} />
        {/* ReLU: the negative half pressed to 0, the positive half passing */}
        <path d={`M${fx(gx(GP.z[0]))} ${fx(gy(0))}H${fx(gx(0))}`} stroke={OUT_C} strokeWidth={1.3} opacity={0.35 * pulse(t, b.negZero, 1.2) * axes} />
        <path d={`M${fx(gx(0))} ${fx(gy(0))}L${fx(gx((GP.yZero - GP.top) / GP.perOne))} ${GP.top}`} stroke={OUT_C} strokeWidth={1.3} opacity={0.35 * pulse(t, b.pass, 1.2) * axes} />
        {/* all three, for −0.5 */}
        <path d={STEP_PATH} stroke={OUT_C} strokeWidth={0.4} strokeDasharray="1.2 0.9" fill="none" opacity={all * 0.8} />
        <path d={SIG_PATH} stroke={OUT_C} strokeWidth={0.4} strokeDasharray="0.3 0.7" strokeLinecap="round" fill="none" opacity={all * 0.9} />
        <path d={`M${fx(zx)} ${GP.yZero + 1.4}V${GP.top + 2}`} stroke={Z_C} strokeWidth={0.3} strokeDasharray="0.8 0.6" opacity={zLine} />
        {outs.map((q) => (
          <circle key={q.g} cx={zx} cy={gy(gate(q.g, EX_Z))} r={0.95 * spring(t, q.at)} fill={OUT_C} stroke={BG} strokeWidth={0.2} opacity={enter(t, q.at - 0.1, 0.2) * o} />
        ))}
        {/* two input pairs → one weighted sum */}
        <g opacity={pairsO}>
          <Arrow a={[21, 32.5]} b={[zx - 0.6, GP.yZero - 1]} color={Z_C} width={0.25} h={1.1} p={move(t, b.pairA, 0.6, still)} />
          <Arrow a={[33, 32.5]} b={[zx + 0.2, GP.yZero - 1]} color={Z_C} width={0.25} h={1.1} p={move(t, b.pairB, 0.6, still)} />
        </g>
      </Svg>
      <T x={GP.x0 + 1} y={GP.top + 1.6} size={2.6} anchor="start" color={OUT_C} o={axes}>
        输出
      </T>
      <T x={GP.x1} y={GP.yZero + 3.2} size={2.6} anchor="end" color={Z_C} o={axes} scale={1 + 0.15 * pulse(t, b.onlyZ, 1)}>
        加权求和
      </T>
      {[-2, -1, 0, 1, 2].map((v) => (
        <T key={v} x={gx(v)} y={GP.yZero + 3.2} size={2.4} color={MUTED} o={axes * (v === 2 ? 0 : 1)} className="tabular">
          {num(v)}
        </T>
      ))}
      <T x={GP.x0 - 1.2} y={gy(1)} size={2.4} anchor="end" color={MUTED} o={axes} className="tabular">
        1
      </T>
      <Term x={30} y={13} word="激活函数" size={4} color={OUT_C} gloss="这道门：一个函数" o={during(t, b.actWord, b.stepWord - 0.3)} />
      {/* each gate named as it is drawn */}
      <Term x={30} y={13} word="阶跃" size={4} color={OUT_C} gloss="大于 0 输出 1，不然输出 0" o={during(t, b.stepWord, b.sigWord - 0.2) * o} />
      <Term x={30} y={13} word="sigmoid" size={4} color={OUT_C} gloss="压到 0 和 1 之间" o={during(t, b.sigWord, b.reluWord - 0.2) * o} />
      <T x={gx(0) + 2} y={gy(0.5) + 0.2} size={3} weight={600} anchor="start" color={OUT_C} o={during(t, b.half - 0.3, b.reluWord) * axes} className="tabular">
        0.5
      </T>
      <Term x={30} y={13} word="ReLU" size={4} color={OUT_C} gloss="负数变成 0，正数原样通过" o={during(t, b.reluWord, b.again - 0.4) * o} />
      {/* the three outputs for −0.5, as a small table */}
      <T x={GP.x0 + 2} y={24} size={2.6} anchor="start" color={Z_C} o={zLine * legend} className="tabular">
        加权求和 {num(EX_Z)} 过门：
      </T>
      {outs.map((q, i) => (
        <T key={q.g} x={GP.x0 + 3} y={28 + i * 3.9} size={2.8} anchor="start" weight={600} color={OUT_C} o={enter(t, q.at - 0.1, 0.3) * o * legend} className="tabular">
          <span style={{ fontWeight: 400, color: MUTED }}>{q.name}</span>
          {"  "}
          {q.g === "sigmoid" ? `约 ${FILM_NUMBERS.at.sigmoid}` : FILM_NUMBERS.at[q.g as "step" | "relu"]}
        </T>
      ))}
      {/* two pairs, one weighted sum */}
      <Box x={21} y={30.5} w={8.4} o={enter(t, b.pairA - 0.2, 0.3) * pairsO} color={IN_C} size={2.6}>
        (1, 0)
      </Box>
      <Box x={33} y={30.5} w={8.4} o={enter(t, b.pairB - 0.2, 0.3) * pairsO} color={IN_C} size={2.6}>
        (0, 1)
      </Box>
      <T x={64} y={32} size={2.4} anchor="start" color={MUTED} o={enter(t, b.pairA - 0.2, 0.4) * pairsO}>
        同一组权重和偏置，同一道门
      </T>
      <T x={64} y={36} size={2.8} anchor="start" weight={600} color={OUT_C} o={enter(t, b.sameOut - 0.2, 0.4) * pairsO}>
        加权求和一样，输出就一样
      </T>
      <T x={62} y={6.2} size={2.8} weight={600} o={during(t, b.onlyZ - 0.2, b.whyQ)}>
        门只看加权求和这一个数
      </T>
    </>
  )
}

/** 「没有它，接得再多」: three sums in a chain, their gates taken out, sliding into one. */
function Chain({ t, b, still }: StageProps) {
  if (t < b.whyQ - 0.5 || t > b.coords + 1) return null
  const o = enter(t, b.whyQ, 0.6)
  const words = o * (1 - enter(t, b.plane - 0.4, 0.4))
  // the one sum left glides up to where the formula comes in, and goes
  const glide = move(t, b.plane - 0.3, 1.1, still)
  const gone = 1 - enter(t, b.plane + 0.5, 0.5)
  const noGate = enter(t, b.noGate, 0.5)
  const merge = move(t, b.stillSum - 0.5, 1.0, still)
  const xs = [22, 50, 78].map((x) => lerp(lerp(x, 50, merge), 77, glide))
  const cy = lerp(28, 17, glide)
  const cr = lerp(5, 2.5, glide)
  const gates = [36, 64]
  return (
    <>
      <Svg>
        <g opacity={o}>
          {xs.map((x, i) => (
            <circle key={i} cx={x} cy={cy} r={cr * spring(t, b.whyQ + 0.15 * i)} fill={BG} stroke={Z_C} strokeWidth={0.4 + 0.3 * pulse(t, b.stillSum, 1)} opacity={gone} />
          ))}
          {gates.map((x, i) => (
            <g key={i} opacity={(1 - merge) * enter(t, b.whyQ + 0.3, 0.4)}>
              <path d={`M${xs[i] + 5} 28H${xs[i + 1] - 5}`} stroke={Z_C} strokeWidth={0.35} />
              <rect x={x - 3.4} y={24.6} width={6.8} height={6.8} rx={0.8} fill={BG} stroke={OUT_C} strokeWidth={0.35} opacity={1 - noGate} />
              <path d={`M${x - 3.6} ${31.6}L${x + 3.6} ${24.4}`} stroke={OUT_C} strokeWidth={0.4} opacity={noGate * (1 - enter(t, b.chain, 0.4))} />
            </g>
          ))}
        </g>
      </Svg>
      {xs.map((x, i) => (
        <T key={i} x={x} y={cy} size={3.4} weight={600} color={Z_C} o={o * gone * (1 - glide) * (i === 1 ? 1 : 1 - enter(t, b.stillSum - 0.1, 0.3))}>
          +
        </T>
      ))}
      <T x={50} y={13} size={3} weight={600} o={words * enter(t, b.whyQ, 0.4)}>
        为什么要这道门？
      </T>
      <T x={50} y={39} size={2.6} color={MUTED} o={words * during(t, b.chain - 0.2, b.stillSum)}>
        去掉门，一个接一个
      </T>
      <T x={50} y={39.5} size={3.2} weight={600} color={Z_C} o={words * enter(t, b.stillSum, 0.4)}>
        算出来的还是一个加权求和
      </T>
      <T x={50} y={45} size={2.6} color={MUTED} o={words * enter(t, b.next - 0.1, 0.4)}>
        下一节：为什么要非线性
      </T>
    </>
  )
}

// ── 3 分界线 / 4 换门，线不弯 / 5 the closing plane ──────────────────────────
/** World: (x₁ − 0.5, x₂ − 0.5, height). The square [−0.5, 1.5]² is ±1. */
const BOX_LO = -0.5
const BOX_HI = 1.5
const HS = 0.75
const toW = (x1: number, x2: number, h = 0): Vec3 => [x1 - 0.5, x2 - 0.5, h * HS]
const TOP: View3 = { yaw: 0, pitch: Math.PI / 2, scale: 19, cx: 33, cy: 29 }
const TILT: View3 = { yaw: -0.62, pitch: 0.5, scale: 21, cx: 32, cy: 36.5 }
const END: View3 = { ...TOP, scale: 9, cx: 65, cy: 26.5 }
const P = (v: View3, x1: number, x2: number, h = 0): P2 => {
  const [x, y] = project(v, toW(x1, x2, h))
  return [x, y]
}

/** Two points of the plane on the line x₁ + x₂ = 1.5 (weights 1, 1, bias −1.5): the weighted sum is 0 at each, and neither is a corner. */
const ZERO_PTS: P2[] = [
  [0.5, 1],
  [1, 0.5],
]

/** Where on the line the weights' arrow stands: the line's point nearest this one. */
const ANCHOR: P2 = [0.3, 1.2]

/** The neuron in chapters 3–4: the weights and bias as the narration turns them. The weights turn, are put back and held, and only then does the bias move (一次只动一样). */
function neuronAt(t: number, b: Beats, still: boolean) {
  const w1 = track(
    t,
    AND_W[0],
    [
      { at: b.turnW - 0.1, dur: 0.8, to: 1.6 },
      { at: b.turnB - 1.2, dur: 0.7, to: AND_W[0] },
    ],
    still,
  )
  const w2 = track(
    t,
    AND_W[1],
    [
      { at: b.turnW - 0.1, dur: 0.8, to: 0.45 },
      { at: b.turnB - 1.2, dur: 0.7, to: AND_W[1] },
    ],
    still,
  )
  const bias = track(
    t,
    AND_B,
    [
      { at: b.turnB, dur: 0.8, to: -0.8 },
      { at: b.shifts + 0.5, dur: 0.8, to: AND_B },
      { at: b.slide - 0.3, dur: 1.2, to: OR_B },
    ],
    still,
  )
  return { w: [w1, w2] as Vec, b: bias }
}

/** The gate of chapter 4 as a blend: step first; slope → sigmoid; fold → relu; then once round again (同一条线上). */
function gateMixAt(t: number, b: Beats, still: boolean) {
  const keys: { at: number; to: Gate }[] = [
    { at: b.slope - 0.1, to: "sigmoid" },
    { at: b.fold - 0.1, to: "relu" },
    { at: b.sameLine - 0.2, to: "step" },
    { at: b.sameLine + 0.7, to: "sigmoid" },
    { at: b.alongLine - 0.2, to: "relu" },
  ]
  let from: Gate = "step"
  let to: Gate = "step"
  let p = 1
  for (const k of keys) {
    if (t < k.at) break
    from = to
    to = k.to
    p = move(t, k.at, 0.7, still)
  }
  return { from, to, p, name: p < 0.5 ? from : to }
}

/** The square's part on the side where the weighted sum is above 0, as a polygon (for the tint). */
function halfPlane(w: Vec, bias: number, sign: 1 | -1): P2[] {
  const sq: P2[] = [
    [BOX_LO, BOX_LO],
    [BOX_HI, BOX_LO],
    [BOX_HI, BOX_HI],
    [BOX_LO, BOX_HI],
  ]
  const f = (p: P2) => sign * (w[0] * p[0] + w[1] * p[1] + bias)
  const out: P2[] = []
  for (let i = 0; i < 4; i++) {
    const a = sq[i]
    const c = sq[(i + 1) % 4]
    const fa = f(a)
    const fc = f(c)
    if (fa >= 0) out.push(a)
    if ((fa >= 0) !== (fc >= 0)) {
      const k = fa / (fa - fc)
      out.push([lerp(a[0], c[0], k), lerp(a[1], c[1], k)])
    }
  }
  return out
}

/** Points along a direction through the square: where the line p + s·d is inside it (a slab test). */
function insideRange(p: P2, d: P2): [number, number] | null {
  let lo = -Infinity
  let hi = Infinity
  for (let i = 0; i < 2; i++) {
    if (Math.abs(d[i]) < 1e-12) {
      if (p[i] < BOX_LO || p[i] > BOX_HI) return null
      continue
    }
    const a = (BOX_LO - p[i]) / d[i]
    const c = (BOX_HI - p[i]) / d[i]
    lo = Math.max(lo, Math.min(a, c))
    hi = Math.min(hi, Math.max(a, c))
  }
  return hi > lo ? [lo, hi] : null
}

/**
 * The surface of a gate over the square, for the weights (1, 1) and bias −1.5 of chapter 4: lines along the boundary
 * (each at one weighted sum, so each at one height) and lines across it (each the gate's curve), in world points.
 */
function surface(h: (z: number) => number, jump: boolean) {
  const w = AND_W
  const n = Math.hypot(w[0], w[1])
  const u: P2 = [w[0] / n, w[1] / n]
  const v: P2 = [-u[1], u[0]]
  const c: P2 = [0.5, 0.5]
  const z = (p: P2) => weightedSum(w, [p[0], p[1]], AND_B)
  const along: Vec3[][] = []
  const across: Vec3[][] = []
  /** The step's jump: its two ends, joined by a faint dashed segment (there are no values in between). */
  const jumps: Vec3[][] = []
  for (let k = -6; k <= 6; k++) {
    const s = k * 0.23
    const base: P2 = [c[0] + u[0] * s, c[1] + u[1] * s]
    const r = insideRange(base, v)
    if (!r) continue
    const p0: P2 = [base[0] + v[0] * r[0], base[1] + v[1] * r[0]]
    const p1: P2 = [base[0] + v[0] * r[1], base[1] + v[1] * r[1]]
    const height = h(z(base))
    along.push([toW(p0[0], p0[1], height), toW(p1[0], p1[1], height)])
  }
  for (let k = -5; k <= 5; k++) {
    const s = k * 0.27
    const base: P2 = [c[0] + v[0] * s, c[1] + v[1] * s]
    const r = insideRange(base, u)
    if (!r) continue
    const N = 40
    const ss: number[] = []
    for (let i = 0; i <= N; i++) ss.push(r[0] + ((r[1] - r[0]) * i) / N)
    // the step jumps where the weighted sum crosses 0: put a point either side of it, and break the line there
    const s0 = -z(base) / n
    const cut = jump && s0 > r[0] && s0 < r[1]
    if (cut) {
      ss.push(s0 - 1e-6, s0 + 1e-6)
      ss.sort((a, q) => a - q)
    }
    const before: Vec3[] = []
    const after: Vec3[] = []
    for (const s2 of ss) {
      const p: P2 = [base[0] + u[0] * s2, base[1] + u[1] * s2]
      ;(cut && s2 > s0 ? after : before).push(toW(p[0], p[1], h(z(p))))
    }
    across.push(before)
    if (cut) {
      across.push(after)
      jumps.push([before[before.length - 1], after[0]])
    }
  }
  return { along, across, jumps }
}

const path3 = (view: View3, pts: Vec3[]) => poly(pts.map((p) => project(view, p).slice(0, 2) as unknown as P2))

function PlaneScene({ t, b, still }: StageProps) {
  if (t < b.plane - 0.5) return null
  // the view: flat, tilted for chapter 4, flat again, then small on the right for the closing card
  let view = TOP
  const up = move(t, b.height - 0.2, 1.8, still)
  if (up > 0) view = lerpView(TOP, TILT, up)
  const down = move(t, b.unbent + 0.1, 1.6, still)
  if (down > 0) view = lerpView(view, TOP, down)
  const toEnd = move(t, b.todo1, 1.4, still)
  if (toEnd > 0) view = lerpView(view, END, toEnd)

  const o = enter(t, b.plane + 0.2, 0.8)
  const nr = neuronAt(t, b, still)
  const line = (() => {
    const w = nr.w
    if (w[0] === 0 && w[1] === 0) return null
    // the boundary inside the square
    const pts: P2[] = []
    const add = (p: P2) => {
      if (p[0] < BOX_LO - 1e-9 || p[0] > BOX_HI + 1e-9 || p[1] < BOX_LO - 1e-9 || p[1] > BOX_HI + 1e-9) return
      if (pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)) return
      pts.push(p)
    }
    if (w[1] !== 0) for (const x of [BOX_LO, BOX_HI]) add([x, -(nr.b + w[0] * x) / w[1]])
    if (w[0] !== 0) for (const y of [BOX_LO, BOX_HI]) add([-(nr.b + w[1] * y) / w[0], y])
    return pts.length >= 2 ? ([pts[0], pts[1]] as [P2, P2]) : null
  })()

  // heights (chapter 4): the surface rises with the tilt and sinks with the return
  const rise = move(t, b.height + 0.3, 1.4, still) * (1 - move(t, b.unbent + 0.1, 1.4, still))
  const gm = gateMixAt(t, b, still)
  const hFrom = (z: number) => gate(gm.from, z)
  const hTo = (z: number) => gate(gm.to, z)
  const h = (z: number) => rise * lerp(hFrom(z), hTo(z), gm.p)
  const surf = rise > 0.002 ? surface(h, gm.from === "step" || gm.to === "step") : null

  // the line: drawn at 「一条直线」, on to the end
  const drawLine = clamp01((t - b.aLine + 0.3) / 1.0)
  const lineO = o * (1 - enter(t, b.more - 0.1, 0.6))
  // tints: 正 / 负 (chapter 3), then the step's output (split, and for 与 / 或)
  const signTint = during(t, b.pos - 0.2, b.split, 0.5, 0.5) * o
  const stepTint = (during(t, b.side1 - 0.2, b.height, 0.5, 0.5) + during(t, b.unbent + 1.4, b.more - 0.1, 0.5, 0.5)) * o
  const posPoly = halfPlane(nr.w, nr.b, 1)
  const negPoly = halfPlane(nr.w, nr.b, -1)
  const proj = (pts: P2[]) => poly(pts.map((p) => P(view, p[0], p[1])))

  // corners: weighted sums (chapter 3), then targets (与, 或); plain on the closing card
  const cornerO = enter(t, b.each - 0.2, 0.4) * o
  const zLabels = during(t, b.each, b.isZero - 0.2, 0.4, 0.3) * o
  // the two points that really are 0 (the four corners are only the scoring points)
  const zeroDots = during(t, b.isZero - 0.1, b.walk - 0.3, 0.4, 0.4) * o
  const andOn = during(t, b.andWord - 0.3, b.orWord - 0.1, 0.4, 0.3)
  const orOn = during(t, b.orWord - 0.1, b.more - 0.1, 0.3, 0.5)
  const targetOf = (i: number) => (orOn > 0.5 ? TARGETS.or.want[i] : TARGETS.and.want[i])
  const showTargets = Math.max(andOn, orOn)
  const right = (i: number) => says(weightedSum(nr.w, CORNERS[i], nr.b)) === targetOf(i)

  // 「沿着这条线走」: a dot along the line, a step along it, the weights' arrow, a right angle
  const walkP = move(t, b.walk, 2.2, still)
  const perpO = during(t, b.walk - 0.2, b.turnW - 0.2) * o
  // the weights' arrow (chapter 3 on): from the point of the line nearest ANCHOR (low right, clear of the corners)
  const wn = Math.hypot(nr.w[0], nr.w[1]) || 1
  const wu: P2 = [nr.w[0] / wn, nr.w[1] / wn]
  const sA = (ANCHOR[0] * nr.w[0] + ANCHOR[1] * nr.w[1] + nr.b) / wn
  const wBase: P2 = [ANCHOR[0] - wu[0] * sA, ANCHOR[1] - wu[1] * sA]
  const mid: P2 = line ? mixP(line[0], line[1], 0.5) : wBase
  const walker: P2 = line ? mixP(mixP(line[0], mid, 0.25), mixP(line[1], mid, 0.25), walkP) : wBase
  const wArrowO = during(t, b.stepDot - 0.2, b.height - 0.2) * o
  const W0 = P(view, wBase[0], wBase[1])
  const W1 = P(view, wBase[0] + wu[0] * 0.4, wBase[1] + wu[1] * 0.4)
  const sq = (() => {
    // the right-angle mark at the arrow's foot
    const m = 0.09
    const a = P(view, wBase[0] + wu[0] * m, wBase[1] + wu[1] * m)
    const c = P(view, wBase[0] + wu[0] * m - wu[1] * m, wBase[1] + wu[1] * m + wu[0] * m)
    const d = P(view, wBase[0] - wu[1] * m, wBase[1] + wu[0] * m)
    return poly([a, c, d])
  })()

  // chapter 4: one line along the surface lit, its height steady
  const alongO = during(t, b.alongLine - 0.1, b.unbent + 0.3) * rise
  const sameO = during(t, b.sameLine - 0.2, b.alongLine) * rise

  const corners = CORNERS.map((x) => P(view, x[0], x[1]))
  const sq0 = [P(view, BOX_LO, BOX_LO), P(view, BOX_HI, BOX_LO), P(view, BOX_HI, BOX_HI), P(view, BOX_LO, BOX_HI)]
  const top = toEnd > 0.5 ? 1 : clamp01((view.pitch - 1.2) / (Math.PI / 2 - 1.2))
  const k = view.scale / TOP.scale

  return (
    <>
      <Svg>
        <g opacity={o}>
          {/* the square and its grid */}
          <path d={`${poly(sq0)}Z`} fill="none" stroke="var(--border)" strokeWidth={0.3} />
          {[0, 1].map((v) => (
            <React.Fragment key={v}>
              <path d={poly([P(view, v, BOX_LO), P(view, v, BOX_HI)])} stroke="var(--border)" strokeWidth={0.2} />
              <path d={poly([P(view, BOX_LO, v), P(view, BOX_HI, v)])} stroke="var(--border)" strokeWidth={0.2} />
            </React.Fragment>
          ))}
          {/* tints */}
          <path d={`${proj(posPoly)}Z`} fill={Z_C} opacity={0.14 * signTint} />
          <path d={`${proj(negPoly)}Z`} fill={B_C} opacity={0.1 * signTint} />
          <path d={`${proj(posPoly)}Z`} fill={OUT_C} opacity={0.3 * Math.min(1, stepTint) * (1 - toEnd)} />
          {/* the surface (chapter 4) */}
          {surf && (
            <g opacity={rise}>
              {surf.across.map((l, i) => (
                <path key={`c${i}`} d={path3(view, l)} stroke={OUT_C} strokeWidth={0.28} fill="none" opacity={0.85} />
              ))}
              {surf.jumps.map((l, i) => (
                <path key={`j${i}`} d={path3(view, l)} stroke={OUT_C} strokeWidth={0.18} strokeDasharray="0.5 0.5" fill="none" opacity={0.35} />
              ))}
              {surf.along.map((l, i) => (
                <path key={`a${i}`} d={path3(view, l)} stroke={OUT_C} strokeWidth={0.2} fill="none" opacity={0.5} />
              ))}
              {/* the lit line along the surface: one weighted sum, one height */}
              {surf.along[8] && <path d={path3(view, surf.along[8])} stroke={Z_C} strokeWidth={0.9} fill="none" opacity={alongO} strokeLinecap="round" />}
            </g>
          )}
          {/* the boundary */}
          {line && drawLine > 0.01 && (
            <path
              d={poly([P(view, line[0][0], line[0][1]), mixP(P(view, line[0][0], line[0][1]), P(view, line[1][0], line[1][1]), drawLine)])}
              stroke={FG}
              strokeWidth={(0.55 + 0.5 * pulse(t, b.halves, 1) + 0.6 * sameO) * Math.max(0.55, k)}
              strokeLinecap="round"
              opacity={lineO}
            />
          )}
          {/* two points of the plane whose weighted sum is 0: not corners, both on the line */}
          <g opacity={zeroDots}>
            {ZERO_PTS.map((q, i) => {
              const [x, y] = P(view, q[0], q[1])
              return <circle key={i} cx={x} cy={y} r={1} fill={Z_C} stroke={BG} strokeWidth={0.25} />
            })}
          </g>
          {/* the walk along the line, its step and the weights' arrow */}
          {line && (
            <g opacity={perpO}>
              <circle cx={P(view, walker[0], walker[1])[0]} cy={P(view, walker[0], walker[1])[1]} r={0.9} fill={Z_C} />
            </g>
          )}
          <g opacity={during(t, b.stepDot - 0.2, b.turnW - 0.2) * o}>
            <Arrow a={W0} b={P(view, wBase[0] - wu[1] * 0.4, wBase[1] + wu[0] * 0.4)} color={FG} width={0.35} h={1.3} />
          </g>
          <Arrow a={W0} b={W1} color={W_C} width={0.5} h={1.6} o={wArrowO} />
          <path d={sq} stroke={FG} strokeWidth={0.22} fill="none" opacity={during(t, b.perpWord - 0.2, b.turnW - 0.2) * o} />
          {/* corners */}
          {corners.map(([x, y], i) => {
            const filled = showTargets > 0.5 && targetOf(i) === 1
            const r = 1.25 * Math.max(0.6, k)
            return (
              <g key={i} opacity={cornerO}>
                <circle cx={x} cy={y} r={r} fill={filled ? FG : BG} stroke={FG} strokeWidth={0.3} />
                <circle cx={x} cy={y} r={r + 1} fill="none" stroke={right(i) ? RIGHT_C : WRONG_C} strokeWidth={0.35} strokeDasharray={right(i) ? undefined : "0.6 0.4"} opacity={showTargets * (1 - toEnd)} />
              </g>
            )
          })}
        </g>
      </Svg>
      {/* axis labels and the corners' weighted sums */}
      <T x={P(view, 0, BOX_LO)[0]} y={P(view, 0, BOX_LO)[1] + 2.4} size={2.4} color={MUTED} o={o * top * (1 - toEnd)} className="tabular">
        0
      </T>
      <T x={P(view, 1, BOX_LO)[0]} y={P(view, 1, BOX_LO)[1] + 2.4} size={2.4} color={MUTED} o={o * top * (1 - toEnd)} className="tabular">
        1
      </T>
      <T x={P(view, BOX_LO, 0)[0] - 1.6} y={P(view, BOX_LO, 0)[1]} size={2.4} anchor="end" color={MUTED} o={o * top * (1 - toEnd)} className="tabular">
        0
      </T>
      <T x={P(view, BOX_LO, 1)[0] - 1.6} y={P(view, BOX_LO, 1)[1]} size={2.4} anchor="end" color={MUTED} o={o * top * (1 - toEnd)} className="tabular">
        1
      </T>
      <T x={P(view, BOX_HI, BOX_LO)[0] + 1.2} y={P(view, BOX_HI, BOX_LO)[1]} size={2.6} anchor="start" color={IN_C} o={o * enter(t, b.coords, 0.4) * (1 - toEnd) * top}>
        输入 1
      </T>
      <T x={P(view, BOX_LO, BOX_HI)[0]} y={P(view, BOX_LO, BOX_HI)[1] - 2.2} size={2.6} anchor="start" color={IN_C} o={o * enter(t, b.coords, 0.4) * (1 - toEnd) * top}>
        输入 2
      </T>
      {CORNERS.map((x, i) => {
        const [cx, cy] = corners[i]
        const dx = x[0] === 1 ? 1 : -1
        const dy = x[1] === 1 ? -1 : 1
        return (
          <T key={i} x={cx + dx * 2.6} y={cy + dy * 2.6} size={2.8} weight={600} anchor={dx > 0 ? "start" : "end"} color={Z_C} o={zLabels * enter(t, b.each + 0.25 * i, 0.3)} className="tabular">
            {num(CORNER_Z[i])}
          </T>
        )
      })}
      {ZERO_PTS.map((q, i) => (
        <T key={i} x={P(view, q[0], q[1])[0] + (i === 0 ? -3.4 : 3)} y={P(view, q[0], q[1])[1] + (i === 0 ? 1.4 : -1.2)} size={2.8} weight={600} anchor={i === 0 ? "end" : "start"} color={Z_C} o={zeroDots} className="tabular">
          0
        </T>
      ))}
      {/* 正 / 负 */}
      <T x={P(view, 1.32, 0.62)[0]} y={P(view, 1.32, 0.62)[1]} size={3} weight={600} color={Z_C} o={during(t, b.pos - 0.1, b.split) * o}>
        正
      </T>
      <T x={P(view, -0.15, 0.25)[0]} y={P(view, -0.15, 0.25)[1]} size={3} weight={600} color={B_C} o={during(t, b.neg - 0.1, b.split) * o}>
        负
      </T>
      {/* the walk: 加权求和 = 0 next to the dot */}
      {line && (
        <T x={P(view, walker[0], walker[1])[0] + 2} y={P(view, walker[0], walker[1])[1] - 2.2} size={2.6} anchor="start" weight={600} color={Z_C} o={during(t, b.walk, b.stepDot) * o}>
          加权求和 = 0
        </T>
      )}
      <T x={W1[0] + 1.2} y={W1[1] + 1.4} size={2.8} anchor="start" weight={600} color={W_C} o={wArrowO * (1 - enter(t, b.split - 0.2, 0.4))}>
        权重
      </T>
      {/* the step's two halves */}
      <T x={P(view, 1.28, 0.6)[0]} y={P(view, 1.28, 0.6)[1]} size={2.8} weight={600} color={OUT_C} o={during(t, b.side1 - 0.1, b.height - 0.3) * o}>
        输出 1
      </T>
      <T x={P(view, 0, 0.5)[0]} y={P(view, 0, 0.5)[1]} size={2.8} weight={600} color={MUTED} o={during(t, b.side0 - 0.1, b.height - 0.3) * o}>
        输出 0
      </T>
      <PlanePanel t={t} b={b} still={still} nr={nr} gm={gm} rise={rise} sameO={sameO} rightCount={[0, 1, 2, 3].filter(right).length} />
    </>
  )
}

/** The right half beside the plane: the formula (chapter 3), the gate's name (chapter 4), 与 / 或, 接起来. */
function PlanePanel({ t, b, nr, gm, rise, sameO, rightCount }: StageProps & { nr: { w: Vec; b: number }; gm: ReturnType<typeof gateMixAt>; rise: number; sameO: number; rightCount: number }) {
  const X = 77
  const formula = during(t, b.plane + 0.4, b.height - 0.2)
  const live = (v: number) => num(Math.round(v * 10) / 10)
  const turning = during(t, b.turnW - 0.2, b.split)
  const gates: Record<Exclude<Gate, "none">, { name: string; shape: string }> = {
    step: { name: "阶跃", shape: "一道陡直的台阶" },
    sigmoid: { name: "sigmoid", shape: "一道平滑的坡" },
    relu: { name: "ReLU", shape: "沿着线折起的斜面" },
  }
  const g = gates[gm.name as Exclude<Gate, "none">]
  // the name waits until the new surface has taken shape (no "sigmoid" over a half-step cliff)
  const settled = clamp01((Math.abs(gm.p - 0.5) - 0.15) / 0.2)
  const gateName = during(t, b.cliff - 0.3, b.unbent) * rise * settled
  return (
    <>
      <T x={X} y={10.5} size={2.8} weight={600} color={Z_C} o={formula}>
        加权求和 =
      </T>
      <T x={X} y={15} size={2.8} weight={600} o={formula} className="tabular">
        <span style={{ color: W_C }}>{live(nr.w[0])}</span> × <span style={{ color: IN_C }}>输入 1</span>
      </T>
      <T x={X} y={19.5} size={2.8} weight={600} o={formula} className="tabular">
        + <span style={{ color: W_C }}>{live(nr.w[1])}</span> × <span style={{ color: IN_C }}>输入 2</span>
      </T>
      <T x={X} y={24} size={2.8} weight={600} color={B_C} o={formula} className="tabular">
        + {term(Math.round(nr.b * 10) / 10)}
      </T>
      <T x={X} y={32} size={2.8} weight={600} o={during(t, b.isZero - 0.1, b.walk)} color={Z_C}>
        加权求和为 0 的点：一条直线
      </T>
      <T x={X} y={32} size={2.8} weight={600} o={during(t, b.stepDot - 0.1, b.dotZero - 0.1)}>
        沿线走一步：往左 1，往上 1
      </T>
      <T x={X} y={32} size={2.6} weight={600} o={during(t, b.dotZero - 0.1, b.turnW - 0.3)}>
        这一步和<span style={{ color: W_C }}>权重</span> (1, 1) 的点积：
      </T>
      <T x={X} y={36.5} size={2.8} weight={600} o={during(t, b.dotZero - 0.1, b.turnW - 0.3)} className="tabular">
        (−1) × 1 + 1 × 1 = 0
      </T>
      <T x={X} y={43} size={3.4} weight={600} o={during(t, b.perpWord - 0.1, b.turnW - 0.3)} scale={lerp(1.2, 1, spring(t, b.perpWord))}>
        线和权重垂直
      </T>
      <T x={X} y={32} size={3} weight={600} color={W_C} o={turning * during(t, b.turnW - 0.1, b.turnB - 0.1, 0.3, 0.3)}>
        这次拧权重，线转了
      </T>
      <T x={X} y={32} size={3} weight={600} color={B_C} o={turning * enter(t, b.turnB - 0.1, 0.3)}>
        拧偏置：线平移
      </T>
      <T x={X} y={32} size={3} weight={600} o={during(t, b.halves - 0.3, b.height - 0.2)}>
        一条线，分成两侧
      </T>
      {/* chapter 4 */}
      <T x={X} y={6.5} size={2.4} color={MUTED} o={during(t, b.height, b.unbent)}>
        地面：两个输入，线在地面上
      </T>
      <T x={X} y={10.5} size={2.6} color={MUTED} o={during(t, b.height, b.unbent)}>
        网格的高度：门的输出
      </T>
      <T x={X} y={16} size={4} weight={600} color={OUT_C} o={gateName}>
        {g.name}
      </T>
      <T x={X} y={21} size={2.8} color={OUT_C} o={gateName * (1 - sameO)}>
        {g.shape}
      </T>
      <T x={X} y={27} size={2.8} weight={600} o={during(t, b.sameLine - 0.1, b.alongLine - 0.1) * rise}>
        跳、过半、折，都在同一条线上
      </T>
      <T x={X} y={27} size={2.8} weight={600} o={during(t, b.alongLine - 0.1, b.unbent) * rise}>
        <span style={{ color: Z_C }}>顺着与线平行的方向</span>，高度不变
      </T>
      <T x={X} y={16} size={3} weight={600} o={during(t, b.notBent - 0.2, b.andWord - 0.3)} scale={lerp(1.2, 1, spring(t, b.notBent - 0.1))}>
        判法不变，线不弯
      </T>
      <T x={X} y={21} size={2.4} color={MUTED} o={during(t, b.notBent - 0.2, b.andWord - 0.3)}>
        加权求和大于 0 判 1
      </T>
      <T x={X} y={27} size={2.8} o={during(t, b.oneCut - 0.2, b.andWord - 0.3)}>
        等于 0 也判 0
      </T>
      <T x={X} y={31.5} size={2.8} o={during(t, b.oneCut - 0.2, b.andWord - 0.3)}>
        这里的分界仍是一条直线
      </T>
      {/* 与, 或 */}
      <T x={X} y={14} size={4} weight={600} o={during(t, b.andWord - 0.2, b.orWord - 0.2)}>
        与
      </T>
      <T x={X} y={19.5} size={2.6} color={MUTED} o={during(t, b.andWord - 0.2, b.orWord - 0.2)}>
        两个都是 1，才是 1
      </T>
      {/* the top-right corner read through a sigmoid: 0.5 → 0.62 → 判成 1, the target's 1 */}
      <T x={X} y={37} size={2.6} color={Z_C} o={during(t, b.j1 - 1.4, b.orWord - 0.2)} className="tabular">
        (1, 1)：加权求和 {num(weightedSum(AND_W, CORNERS[3], AND_B))}
      </T>
      <T x={X} y={41} size={2.6} color={OUT_C} o={during(t, b.j1 - 0.1, b.orWord - 0.2)} className="tabular">
        sigmoid 输出约 {f2(gate("sigmoid", weightedSum(AND_W, CORNERS[3], AND_B)))}，过半
      </T>
      <T x={X} y={45} size={2.6} weight={600} color={RIGHT_C} o={during(t, b.j2 - 0.1, b.orWord - 0.2)}>
        判成 1，目标是 1
      </T>
      <T x={X} y={14} size={4} weight={600} o={during(t, b.orWord - 0.2, b.more - 0.2)}>
        或
      </T>
      <T x={X} y={19.5} size={2.6} color={MUTED} o={during(t, b.orWord - 0.2, b.more - 0.2)}>
        至少一个是 1，就是 1
      </T>
      <T x={X} y={26} size={2.8} weight={600} color={B_C} o={during(t, b.slide - 0.4, b.more - 0.2)} className="tabular">
        偏置 {num(AND_B)} → {num(OR_B)}
      </T>
      <T x={X} y={31} size={2.8} weight={600} color={rightCount === 4 ? RIGHT_C : WRONG_C} o={during(t, b.corner, b.more - 0.2)}>
        {rightCount === 4 ? "四个角全对" : `判错 ${4 - rightCount} 个角`}
      </T>
      {/* 一条直线切不开的：接起来 */}
      <T x={X} y={12} size={2.8} weight={600} o={during(t, b.cannot - 0.2, b.todo1)}>
        一条直线切不开的：
      </T>
      <T x={X} y={17} size={2.8} weight={600} color={Z_C} o={during(t, b.connect - 0.2, b.todo1)}>
        一种办法是把神经元接起来
      </T>
      <NetSketch cx={X} cy={33} k={0.42} o={during(t, b.connect - 0.1, b.todo1)} t={t} at={b.connect - 0.1} />
      <T x={X} y={46} size={2.4} color={MUTED} o={during(t, b.connect, b.todo1)}>
        后面两节
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ───────────────────────────────────────────────────────
function Closing({ t, b }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  // the first experiment's picture: weighted sum (dashed) and a sigmoid, its turn marked
  const X0 = 7
  const X1 = 43
  const Y0 = 43
  const Y1 = 21
  const sx = (x: number) => X0 + ((x + 3) / 6) * (X1 - X0)
  const sy = (v: number) => Y0 - ((v + 1) / 3) * (Y0 - Y1)
  const pts = (f: (x: number) => number) => {
    const out: P2[] = []
    for (let i = 0; i <= 60; i++) {
      const x = -3 + (6 * i) / 60
      const v = f(x)
      if (v >= -1 && v <= 2) out.push([sx(x), sy(v)])
    }
    return poly(out)
  }
  const titles = enter(t, b.labs - 0.1, 0.5) * card
  const lab1 = enter(t, b.lab1 - 0.2, 0.5) * card
  const lab2 = enter(t, b.lab2 - 0.2, 0.5) * card
  const { w, b: bias, gate: mode } = ONE.start
  const rules: { label: string; rule: string }[] = (["and", "or", "xor"] as const).map((k) => TARGETS[k])
  return (
    <>
      <Svg>
        <g opacity={lab1}>
          <path d={`M${X0} ${fx(sy(0))}H${X1}M${fx(sx(0))} ${Y0}V${Y1}`} stroke="var(--border)" strokeWidth={0.25} />
          <path d={pts(oneInput("none", w, bias))} stroke={Z_C} strokeWidth={0.35} strokeDasharray="0.9 0.7" fill="none" />
          <path d={pts(oneInput(mode, w, bias))} stroke={OUT_C} strokeWidth={0.6} fill="none" />
          <path d={`M${fx(sx(threshold(w, bias)!))} ${Y0}V${Y1}`} stroke={FG} strokeWidth={0.22} strokeDasharray="0.8 0.6" opacity={0.6 + 0.4 * pulse(t, b.where, 1.2)} />
        </g>
      </Svg>
      <T x={4} y={10} size={2.8} anchor="start" weight={600} o={titles}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={7} y={15} size={2.4} anchor="start" color={MUTED} o={lab1}>
        拖权重和偏置，换门
      </T>
      <T x={4} y={50.5} size={2.6} anchor="start" weight={600} o={enter(t, b.where - 0.2, 0.4) * card}>
        盯住：门槛在哪
        <span style={{ opacity: enter(t, b.steep - 0.2, 0.4) }}>，输出怎么变</span>
      </T>
      <T x={50} y={10} size={2.8} anchor="start" weight={600} o={titles}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={53} y={15} size={2.4} anchor="start" color={MUTED} o={lab2}>
        两个输入，四个角
      </T>
      {rules.map((r, i) => (
        <T key={r.label} x={53} y={38.5 + i * 3.8} size={2.6} anchor="start" o={enter(t, b.goals + 0.5 * i, 0.4) * card}>
          <span style={{ fontWeight: 600 }}>{r.label}</span>
          <span style={{ color: MUTED }}>：{r.rule}</span>
        </T>
      ))}
      <T x={50} y={50.5} size={2.6} anchor="start" weight={600} o={enter(t, b.watchLine - 0.2, 0.4) * card}>
        盯住：那条线
        <span style={{ opacity: enter(t, b.count - 0.2, 0.4) }}>，判对了几个</span>
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "一个神经元在算什么",
  audio,
  timing,
  // the tilted plane, the sigmoid slope standing over the boundary
  poster: timing.beats.slope + 1.2,
  Stage,
  chapters: CHAPTERS,
}

export default function NeuronFilm() {
  return <LessonFilm film={film} />
}
