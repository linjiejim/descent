import * as React from "react"
import { fixed } from "@/lab"
import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1, SQUARE_LABEL } from "@/widgets/training/GraphStepLab"
import { H_LABEL, LAB_TITLE as LAB2 } from "@/widgets/training/AutogradNudgeLab"
import { NEURON, edgesInto, fork, runAutograd, type AutogradRun, type NeuronPoint, type NodeKey } from "@/widgets/training/autograd"
import { ft, fv } from "@/widgets/training/format"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 计算图, six chapters. One picture carries chapters 2–5: the lesson's neuron and its
 * loss drawn as the engine records them, left to right, big across the stage: four leaves above (w, x, b, −y), five
 * steps along the middle (×, +, tanh, +, 平方). Values fill the boxes going right, local derivatives sit on the arrows,
 * gradients come back underneath going left. Every number is the engine's (runAutograd, the step-through's own run).
 *
 * 1 为什么要自动求导
 *   the gradient-descent step on top, 梯度 lit; under it the gradient as a row of partials → the line's two hand-made
 *   partials (the formulas of fit/gradient-descent) → a network sketch (示意) whose every line is a parameter, then a
 *   denser one behind it: 成千上万 → 手推又慢又容易出错 → one line wiggles (挪一点点), a sweep runs through the whole
 *   network to the loss (重算一遍) → the lines light one after another with a counter: 多算 n 遍 → ≈ 只是近似 →
 *   (carry) the network fades into a short chain of boxes; an amber dot runs back along it → 自动求导 (Term).
 * 2 计算图：拆成小步           a chapter change: the chain gives way to the neuron, built piece by piece as named
 *   x, w and ×, b and +, tanh, the target and +, 平方; role names under them → nodes and arrows pulse: 计算图 (Term)
 *   → a teal pulse runs along the arrows and each box fills with its value: 前向 (Term) → the record, one line per
 *   step, appears along the bottom as the engine would log it: 这一次实际算过的.
 * 3 局部导数：只管自己         carried by the graph, which stays; the record goes
 *   局部导数 (Term) with a tanh curve and its tangent at z = 0.5 (slope 0.786) → the rule cards, one per line: the
 *   two adds put 1 on their arrows; × gets the other input's value, flying from the other box (2 and 0.5); tanh gets
 *   1 − 0.214 = 0.786; 平方 gets 2 × (−0.538) = −1.076 → all labels pulse → a spotlight on tanh alone.
 * 4 反向：从损失往回乘         carried by the graph; the labels stay
 *   1 under L → amber packets run back edge by edge, each landing number under its box, the product written out at the
 *   bottom as it goes → the path L…w lights, the whole product, −1.692 lands at w → what it means → 链式法则 (Term),
 *   反向 (Term) → every gradient pulses → the cost card: 挪一点点 n 遍 against 反向 几倍.
 * 5 用了两次：加起来           carried by the + box z: the rest fades, z slides over and becomes the + of s = a + a
 *   a = 3, two arcs into +, 1 on each → two packets back, 1 + 1 = 2 → 只留一份 → z slides home and
 *   the graph comes back: w's −1.692, no finite-difference step error → the data point changes (x = −1, y = −0.5):
 *   the forward values and gradients refill → the engine stores the local derivatives for backward.
 * 6 接下来动手做什么           a chapter change: the closing card names the two experiments by their titles, the
 *   control 平方的写法, ten steps (five teal, five amber) filling as they are named.
 *
 * Times come only from beats (b.*). film.test.ts checks the numbers the narration says against the engine run.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ───────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const PARAM_C = trace.weights
const DATA_C = trace.data
const VALUE_C = trace.second
const LOCAL_C = trace.third
const GRAD_C = trace.fourth
const LOSS_C = trace.loss
const BAD_C = trace.error

// ── the model: everything is the engine's ──────────────────────────────────
const RUN = runAutograd("pow")
/** The other data point chapter 5 switches to: same w and b. */
export const OTHER: NeuronPoint = { x: -1, w: NEURON.w, b: NEURON.b, y: -0.5 }
const RUN2 = runAutograd("pow", OTHER)
const FORK = fork()

const local = (run: AutogradRun, to: NodeKey, i = 0) => edgesInto(run, to)[i].localGrad

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  point: NEURON,
  values: { wx: RUN.node.wx.data, z: RUN.node.z.data, yhat: fv(RUN.node.yhat.data), e: fv(RUN.node.e.data), L: fv(RUN.node.L.data) },
  locals: { wxW: fv(local(RUN, "wx", 0)), wxX: fv(local(RUN, "wx", 1)), z: [local(RUN, "z", 0), local(RUN, "z", 1)], tanh: fv(local(RUN, "yhat")), e: [local(RUN, "e", 0), local(RUN, "e", 1)], L: fv(local(RUN, "L")) },
  yhatSq: fv(RUN.node.yhat.data ** 2),
  grads: { L: RUN.node.L.grad, e: fv(RUN.node.e.grad), yhat: fv(RUN.node.yhat.grad), z: fv(RUN.node.z.grad), b: fv(RUN.node.b.grad), wx: fv(RUN.node.wx.grad), w: fv(RUN.node.w.grad), x: fv(RUN.node.x.grad), negY: fv(RUN.node.negY.grad) },
  fork: FORK,
  other: { point: OTHER, values: Object.fromEntries(RUN2.forward.map((k) => [k, fv(RUN2.node[k].data)])), w: fv(RUN2.node.w.grad) },
  square: RUN.square,
}

// ── layout (stage units) ─────────────────────────────────────────────────────
const LEAF_Y = 13.5
const CH_Y = 30
const BOX_W = 11
const BOX_H = 7.4
const LEAF_W = 9.5
const POS: Record<NodeKey, { x: number; y: number }> = {
  w: { x: 12, y: LEAF_Y },
  x: { x: 28, y: LEAF_Y },
  b: { x: 45, y: LEAF_Y },
  negY: { x: 79, y: LEAF_Y },
  wx: { x: 20, y: CH_Y },
  z: { x: 38, y: CH_Y },
  yhat: { x: 56, y: CH_Y },
  e: { x: 74, y: CH_Y },
  L: { x: 91, y: CH_Y },
}
const LEAVES: NodeKey[] = ["w", "x", "b", "negY"]
const OPS: NodeKey[] = ["wx", "z", "yhat", "e", "L"]
const LEAF_NAME: Partial<Record<NodeKey, string>> = { w: "w", x: "x", b: "b", negY: "−y" }
const ROLE: Partial<Record<NodeKey, string>> = { w: "权重", x: "输入", b: "偏置", negY: "目标取负", yhat: "预测", e: "误差", L: "损失" }
const OP_TEXT: Record<string, string> = { wx: "×", z: "+", yhat: "tanh", e: "+", L: "平方" }
const isParam = (k: NodeKey) => k === "w" || k === "b"

interface Edge {
  from: NodeKey
  to: NodeKey
  i: number
  /** start and end on the boxes' rims */
  a: [number, number]
  c: [number, number]
  /** where the local derivative sits */
  label: [number, number]
  anchor: "start" | "middle" | "end"
}
const EDGES: Edge[] = (() => {
  const out: Edge[] = []
  for (const to of OPS) {
    edgesInto(RUN, to).forEach((e, i) => {
      const from = e.fromKey
      const p = POS[from]
      const q = POS[to]
      if (LEAVES.includes(from)) {
        const a: [number, number] = [p.x + (from === "w" ? 1.5 : from === "x" ? -1.5 : from === "b" ? -1.2 : -1), p.y + BOX_H / 2]
        const c: [number, number] = [q.x + (from === "w" ? -1.8 : from === "x" ? 1.8 : from === "b" ? 1.6 : 1.2), q.y - BOX_H / 2]
        // the label sits 40% of the way down from the leaf, clear of the labels over the step boxes
        const mx = a[0] + (c[0] - a[0]) * 0.4
        const my = a[1] + (c[1] - a[1]) * 0.4
        const left = from !== "x"
        out.push({ from, to, i, a, c, label: [mx + (left ? -1.5 : 1.5), my + 0.6], anchor: left ? "end" : "start" })
      } else {
        const a: [number, number] = [p.x + BOX_W / 2, p.y]
        const c: [number, number] = [q.x - BOX_W / 2, q.y]
        out.push({ from, to, i, a, c, label: [(a[0] + c[0]) / 2, p.y - BOX_H / 2 - 1.7], anchor: "middle" })
      }
    })
  }
  return out
})()
const edgeOf = (from: NodeKey, to: NodeKey) => EDGES.find((e) => e.from === from && e.to === to)!

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

function Arrow({ a, c, color, o = 1, width = 0.3, h = 1.3, p = 1 }: { a: readonly [number, number]; c: readonly [number, number]; color: string; o?: number; width?: number; h?: number; p?: number }) {
  if (o <= 0.002 || p <= 0.001) return null
  const ex = a[0] + (c[0] - a[0]) * clamp01(p)
  const ey = a[1] + (c[1] - a[1]) * clamp01(p)
  const len = Math.hypot(ex - a[0], ey - a[1])
  if (len < 0.2) return null
  const hh = Math.min(h, len * 0.6)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(a[0] + (ex - a[0]) * k)} ${fx(a[1] + (ey - a[1]) * k)}`} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path d={head(a[0], a[1], ex, ey, hh)} fill={color} />
    </g>
  )
}

/**
 * A rounded box: a small line on top and a main line under it. `split` 0 keeps the small line alone in the middle
 * (a step not computed yet); 1 is both lines (the value has landed). `k` scales the whole box (the fork's are bigger).
 */
function Box({ x, y, w, o, stroke, top, main, split = 1, mainColor = FG, glow = 0, k = 1 }: { x: number; y: number; w: number; o: number; stroke: string; top?: React.ReactNode; main?: React.ReactNode; split?: number; mainColor?: string; glow?: number; k?: number }) {
  if (o <= 0.002) return null
  const h = BOX_H * k
  const sp = top === undefined || main === undefined ? 0 : clamp01(split)
  return (
    <>
      <Svg>
        {glow > 0.01 && <rect x={x - w / 2 - 0.8} y={y - h / 2 - 0.8} width={w + 1.6} height={h + 1.6} rx={1.5} fill="none" stroke={stroke} strokeWidth={0.5} opacity={o * glow} />}
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1} fill="var(--background)" stroke={stroke} strokeWidth={0.3} opacity={o} />
      </Svg>
      {top !== undefined && (
        <T x={x} y={y - 1.6 * k * sp} size={2.4 * k} color={MUTED} o={o}>
          {top}
        </T>
      )}
      {main !== undefined && sp > 0.01 && (
        <T x={x} y={y + 1.6 * k} size={2.8 * k} weight={600} color={mainColor} o={o * sp} className="tabular">
          {main}
        </T>
      )}
      {main !== undefined && top === undefined && (
        <T x={x} y={y} size={2.8 * k} weight={600} color={mainColor} o={o} className="tabular">
          {main}
        </T>
      )}
    </>
  )
}

/** A dot that runs from a to c over [at, at + dur], with a label beside it. */
function Packet({ t, at, dur, a, c, label, still, color = GRAD_C }: { t: number; at: number; dur: number; a: readonly [number, number]; c: readonly [number, number]; label?: string; still: boolean; color?: string }) {
  if (t < at || t > at + dur + 0.25) return null
  const p = move(t, at, dur, still)
  const x = lerp(a[0], c[0], p)
  const y = lerp(a[1], c[1], p)
  const o = 1 - enter(t, at + dur, 0.25)
  return (
    <>
      <Svg>
        <circle cx={x} cy={y} r={0.9} fill={color} opacity={o} />
      </Svg>
      {label && (
        <T x={x} y={y - 2.4} size={2.4} weight={600} color={color} o={o} className="tabular">
          {label}
        </T>
      )}
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <ChapterOne t={t} b={b} still={still} />
      <NeuronGraph t={t} b={b} still={still} />
      <ChapterTwoText t={t} b={b} still={still} />
      <ChapterThreeText t={t} b={b} still={still} />
      <ChapterFourText t={t} b={b} still={still} />
      <Fork t={t} b={b} still={still} />
      <ChapterFiveText t={t} b={b} still={still} />
      <ChapterSix t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 为什么要自动求导 ────────────────────────────────────────────────────────
/** The network sketch: four layers, every line a parameter. 示意. */
const NET_X = [13, 31, 49, 67]
const NET_N = [3, 5, 5, 2]
const netY = (l: number, i: number) => 25 + (i - (NET_N[l] - 1) / 2) * 6.8
const NET_LINES: { a: [number, number]; c: [number, number]; k: number }[] = (() => {
  const out: { a: [number, number]; c: [number, number]; k: number }[] = []
  for (let l = 0; l < 3; l++) for (let i = 0; i < NET_N[l]; i++) for (let j = 0; j < NET_N[l + 1]; j++) out.push({ a: [NET_X[l], netY(l, i)], c: [NET_X[l + 1], netY(l + 1, j)], k: out.length })
  return out
})()
/** The lines in the order the counter lights them: a fixed shuffle so it reads as "one after another, all of them". */
const NET_ORDER = NET_LINES.map((_, i) => i).sort((p, q) => ((p * 37) % 50) - ((q * 37) % 50))
const NUDGED = 17
/** The denser network behind (成千上万): more layers, more nodes, faint. */
const DENSE: string = (() => {
  const xs = [8, 18, 28, 38, 48, 58, 68]
  const n = 9
  let d = ""
  for (let l = 0; l < xs.length - 1; l++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d += `M${xs[l]} ${fx(10 + i * 3.8)}L${xs[l + 1]} ${fx(10 + j * 3.8)}`
  return d
})()

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.neuron + 0.5) return null
  const out = 1 - enter(t, b.neuron - 0.4, 0.5)
  // the rule and the gradient row (hook, byhand)
  const top = during(t, 0.4, b.layers) * out
  const gradRow = during(t, b.eachP - 0.2, b.twoP)
  const lineRow = during(t, b.twoP - 0.1, b.layers)
  const formulas = during(t, b.twoF - 0.1, b.layers)
  // the network
  const net = during(t, b.layers, b.graph1 - 0.3) * out
  const dense = during(t, b.millions, b.moveP) * net
  const wiggle = t > b.moveP && t < b.count ? Math.sin((t - b.moveP) * 9) * 0.5 * (1 - enter(t, b.recompute + 1, 0.3)) : 0
  const sweep = move(t, b.recompute, 1.3, still)
  const sweepO = t > b.recompute && t < b.recompute + 1.6 ? 1 - enter(t, b.recompute + 1.3, 0.3) : 0
  const lit = Math.floor(clamp01((t - b.times) / 2.6) * NET_LINES.length) + (t > b.recompute + 1.2 ? 1 : 0)
  const counter = t < b.times ? (t > b.recompute + 1.2 ? 1 : 0) : Math.min(NET_LINES.length, lit)
  // the chain that the network gives way to (name)
  const chain = during(t, b.graph1 - 0.2, b.neuron - 0.4) * out
  const runBack = move(t, b.back1, 1.4, still)
  const CHAIN_X = [22, 38, 54, 70, 86]
  const backX = lerp(CHAIN_X[4], CHAIN_X[0], runBack)
  return (
    <>
      {/* hook: the rule, then the gradient as a row of partials */}
      <T x={50} y={14} size={3.8} weight={600} o={top}>
        <span style={{ color: trace.good }}>新参数</span> = <span style={{ color: PARAM_C }}>旧参数</span> − 学习率 × <span style={{ color: GRAD_C, opacity: 0.55 + 0.45 * enter(t, b.gradW, 0.3) }}>梯度</span>
      </T>
      <T x={50} y={26} size={3} color={MUTED} o={gradRow * out}>
        梯度：只动一个参数，看损失的变化率；每个参数的偏导排成一排
      </T>
      <T x={50} y={33} size={3.4} o={gradRow * out} font="math">
        <span style={{ color: GRAD_C }}>(∂L/∂参数₁, ∂L/∂参数₂, ∂L/∂参数₃, …)</span>
      </T>
      {/* byhand: the line's two partials */}
      <T x={50} y={24} size={3} color={MUTED} o={lineRow * out}>
        均方误差拟合直线 ŷ = wx + b：两个参数
      </T>
      <T x={50} y={31.5} size={3.4} o={formulas * out} font="math">
        ∂L/∂w = (2/n) Σ (ŷᵢ − yᵢ) xᵢ
      </T>
      <T x={50} y={38} size={3.4} o={formulas * out} font="math">
        ∂L/∂b = (2/n) Σ (ŷᵢ − yᵢ)
      </T>
      <T x={50} y={42.2} size={2.6} color={MUTED} o={formulas * out}>
        n：数据点个数
      </T>
      <T x={50} y={47} size={3} weight={600} color={PARAM_C} o={during(t, b.hand - 0.1, b.layers) * out}>
        手推出来的
      </T>
      {/* the network: every line a parameter (示意) */}
      <Svg>
        <path d={DENSE} stroke={MUTED} strokeWidth={0.08} opacity={0.5 * dense} />
        <g opacity={net}>
          {NET_LINES.map((l) => {
            const order = NET_ORDER.indexOf(l.k)
            const on = t > b.times ? order < lit : l.k === NUDGED && t > b.moveP
            const dy = l.k === NUDGED ? wiggle : 0
            return <path key={l.k} d={`M${l.a[0]} ${fx(l.a[1] + dy)}L${l.c[0]} ${fx(l.c[1] + dy)}`} stroke={on ? PARAM_C : MUTED} strokeWidth={on ? 0.32 : 0.16} opacity={on ? 0.95 : 0.6} />
          })}
          {NET_X.flatMap((x, l) => Array.from({ length: NET_N[l] }, (_, i) => <circle key={`${l}-${i}`} cx={x} cy={netY(l, i)} r={1.1} fill="var(--background)" stroke={MUTED} strokeWidth={0.25} />))}
          {/* the sweep of 重算一遍 */}
          <rect x={lerp(9, 76, sweep) - 2} y={8} width={4} height={34} fill={VALUE_C} opacity={0.22 * sweepO} />
          <Arrow a={[70, 25]} c={[79, 25]} color={MUTED} o={1} />
        </g>
      </Svg>
      <Box x={86} y={25} w={11} o={net} stroke={LOSS_C} top="损失" main={t > b.recompute + 1.2 && t < b.graph1 ? "重算" : "L"} mainColor={LOSS_C} glow={pulse(t, b.recompute + 1.2, 0.8) + pulse(t, b.diff, 0.8)} />
      <T x={86} y={33} size={2.4} color={FAINT} o={net}>
        示意
      </T>
      <T x={40} y={45.5} size={3} weight={600} o={during(t, b.millions, b.moveP) * net}>
        参数可以成千上万，甚至上亿个
      </T>
      <T x={40} y={50.5} size={2.8} weight={600} color={BAD_C} o={during(t, b.slow, b.moveP) * net}>
        手推：又慢又容易出错
      </T>
      <T x={40} y={47.5} size={3} o={during(t, b.moveP + 0.2, b.diff) * net}>
        把<span style={{ color: PARAM_C }}>一个参数</span>挪一点点，重算一遍损失
      </T>
      <T x={40} y={47.5} size={3} o={during(t, b.diff, b.times) * net}>
        损失变了多少 ÷ 挪了多少 ≈ 这个参数的偏导
      </T>
      <T x={40} y={47.5} size={3} o={during(t, b.times, b.graph1 - 0.3) * net} className="tabular">
        一个参数多算一遍：已经多算 <span style={{ color: PARAM_C, fontWeight: 600 }}>{counter}</span> 遍
      </T>
      <T x={86} y={40} size={3.2} weight={600} color={BAD_C} o={during(t, b.approx, b.graph1 - 0.3) * net}>
        ≈ 近似
      </T>
      {/* name: a chain of steps, and a dot that runs back along it */}
      <Svg>
        <g opacity={chain}>
          {CHAIN_X.slice(0, 4).map((x, i) => (
            <Arrow key={i} a={[x + 5, 27]} c={[CHAIN_X[i + 1] - 5, 27]} color={MUTED} p={move(t, b.graph1 + i * 0.25, 0.4, still)} />
          ))}
          {t > b.back1 && <circle cx={backX} cy={33.5} r={1} fill={GRAD_C} opacity={1 - enter(t, b.auto + 0.6, 0.4)} />}
        </g>
      </Svg>
      {CHAIN_X.map((x, i) => (
        <Box key={i} x={x} y={27} w={10} k={1.3} o={chain * enter(t, b.graph1 - 0.2 + i * 0.25, 0.3)} stroke={i === 4 ? LOSS_C : MUTED} main={i === 4 ? "损失" : ""} mainColor={LOSS_C} glow={pulse(t, b.allG, 1) * (i === 4 ? 0 : 1)} />
      ))}
      {CHAIN_X.slice(0, 4).map((x, i) => (
        <T key={i} x={x} y={37} size={2.8} weight={600} color={GRAD_C} o={chain * enter(t, b.back1 + 1.4 * (1 - (x - CHAIN_X[0]) / (CHAIN_X[4] - CHAIN_X[0])), 0.3)}>
          梯度
        </T>
      ))}
      <T x={54} y={17} size={3} o={during(t, b.graph1, b.neuron - 0.4) * out}>
        把计算记成一张图，再从损失往回走一遍
      </T>
      <Term x={54} y={46} word="自动求导" gloss="反向模式：从一个损失往回走一遍，算出图中参与求导的参数的梯度" o={during(t, b.auto, b.neuron - 0.4)} />
    </>
  )
}

// ── 2–5 the neuron's graph ──────────────────────────────────────────────────
/** When each piece of the graph appears (chapter 2 builds it as the narration names it). */
function builtAt(b: Beats): Record<NodeKey, number> {
  return { x: b.input - 0.2, w: b.weight + 0.2, wx: b.weight + 0.5, b: b.bias, z: b.bias + 0.3, yhat: b.tanh, negY: b.target, e: b.target + 0.3, L: b.square }
}
/** When each step's value lands in its box (前向). */
function filledAt(b: Beats): Record<NodeKey, number> {
  const s = b.along + 0.4
  return { w: b.weight + 0.2, x: b.input, b: b.bias, negY: b.target, wx: s, z: s + 0.6, yhat: s + 1.2, e: s + 1.8, L: s + 2.4 }
}
/** When each arrow's local derivative appears (chapter 3, one rule a line). */
function localAt(b: Beats, e: Edge): number {
  if (e.to === "z" || e.to === "e") return b.addOne + (e.to === "e" ? 0.25 : 0)
  if (e.to === "wx") return b.otherVal + 0.9 // after the value has flown over
  if (e.to === "yhat") return b.oneMinus + 1
  return b.twice2 + 0.6
}
/** When each node's gradient lands (chapter 4), and when the packet into it leaves. */
function gradAt(b: Beats): { land: Record<NodeKey, number>; leave: Partial<Record<NodeKey, number>> } {
  const p1 = b.backward + 0.3 // L → e
  const p2 = b.sendPrev // e → ŷ, −y
  const p3 = b.sendPrev + 1.3 // ŷ → z
  const p4 = b.toW // z → wx, b
  const p5 = b.toW + 1.1 // wx → w, x
  return {
    leave: { e: p1, yhat: p2, negY: p2, z: p3, wx: p4, b: p4, w: p5, x: p5 },
    land: { L: b.oneL, e: p1 + 1.1, yhat: p2 + 0.9, negY: p2 + 0.9, z: p3 + 0.9, wx: p4 + 0.9, b: p4 + 0.9, x: p5 + 0.9, w: b.wValue - 0.1 },
  }
}

/** How the graph as a whole is shown: on through chapters 2–5, away while the fork has the stage. */
function graphShown(t: number, b: Beats) {
  const on = enter(t, b.input - 0.3, 0.4)
  const forkAway = 1 - (enter(t, b.usedTwice - 0.2, 0.5) - enter(t, b.thisSet - 0.6, 0.6))
  const off = 1 - enter(t, b.todo1 - 0.5, 0.5)
  return on * forkAway * off
}

/** The second data point takes over from 换一组数 on. */
const switched = (t: number, b: Beats) => t >= b.newSet + 0.4

/** Where z is: home, or over on the right as the + of y = a + a (the carry into the fork and back). */
export function zAt(t: number, b: Beats, still = false): { x: number; y: number; k: number } {
  const go = move(t, b.usedTwice, 0.9, still)
  const back = move(t, b.thisSet - 0.6, 0.9, still)
  const p = go * (1 - back)
  return { x: lerp(POS.z.x, FORK_POS.plus.x, p), y: lerp(POS.z.y, FORK_POS.plus.y, p), k: lerp(1, FORK_K, p) }
}

function NeuronGraph({ t, b, still }: StageProps) {
  if (t < b.input - 0.4 || t > b.todo1 + 0.2) return null
  const shown = graphShown(t, b)
  const built = builtAt(b)
  const filled = filledAt(b)
  const g = gradAt(b)
  const other = switched(t, b)
  const run = other ? RUN2 : RUN
  // after 换一组数, the values refill going right and the gradients come back going left
  const refill = (k: NodeKey) => (other ? enter(t, b.redo + 0.1 + OPS.indexOf(k) * 0.25, 0.3) : 1)
  const regrad = (k: NodeKey) => (other ? enter(t, b.redo + 1.6 + (4 - Math.max(0, OPS.indexOf(k))) * 0.2, 0.3) : 1)
  const spot = during(t, b.selfOnly, b.alone + 3.6) // 只管自己: everything but tanh dims
  const dimOf = (k: NodeKey) => 1 - 0.75 * spot * (k === "yhat" || k === "z" ? 0 : 1)
  const path = during(t, b.allTimes, b.mean + 1) // the path L … w lights
  const onPath = (k: NodeKey) => ["L", "e", "yhat", "z", "wx", "w"].includes(k)
  const graphPulse = pulse(t, b.nodeW, 1)
  const arrowPulse = pulse(t, b.arrowW, 1)
  const everyPulse = pulse(t, b.everyNode, 1.2)
  const store = during(t, b.store, b.todo1 - 0.5)
  const zPos = zAt(t, b, still)
  const pos = (k: NodeKey) => (k === "z" ? zPos : POS[k])
  const zOnly = 1 - shown // z stays while the rest goes (the carry into the fork)
  const forkOn = t > b.usedTwice - 0.2 && t < b.thisSet + 0.4
  return (
    <>
      {/* arrows, and the local derivatives on them */}
      <Svg>
        {EDGES.map((e) => {
          const o = enter(t, built[e.to], 0.4) * shown * Math.min(dimOf(e.from), dimOf(e.to))
          const hot = path * (onPath(e.from) && onPath(e.to) ? 1 : 0)
          const width = 0.28 + 0.25 * arrowPulse + 0.3 * hot
          return <Arrow key={`${e.from}-${e.to}`} a={e.a} c={e.c} color={hot > 0.5 ? GRAD_C : MUTED} o={o} width={width} p={move(t, built[e.to] - 0.1, 0.5, still)} />
        })}
      </Svg>
      {EDGES.map((e) => {
        const at = localAt(b, e)
        // after 换一组数 an arrow's local derivative returns only once the step it feeds has its new value
        const o = enter(t, at, 0.35) * shown * Math.min(dimOf(e.from), dimOf(e.to)) * refill(e.to)
        const v = local(run, e.to, e.i)
        return (
          <T key={`l-${e.from}-${e.to}`} x={e.label[0]} y={e.label[1]} size={2.4} weight={600} color={LOCAL_C} anchor={e.anchor} o={o} scale={1 + 0.25 * pulse(t, b.onArrow, 1) + 0.2 * pulse(t, at, 0.6)} className="tabular">
            {fv(v)}
          </T>
        )
      })}
      {/* the leaves */}
      {LEAVES.map((k) => {
        const p = POS[k]
        const o = enter(t, built[k], 0.35) * shown * dimOf(k)
        const s = spring(t, built[k])
        const value = k === "x" || k === "negY" ? fv(run.node[k].data) : fv(RUN.node[k].data)
        return (
          <React.Fragment key={k}>
            <Box x={p.x} y={p.y - 2 * (1 - s)} w={LEAF_W} o={o} stroke={isParam(k) ? PARAM_C : DATA_C} top={LEAF_NAME[k]} main={value} split={1} glow={graphPulse + (k === "x" || k === "negY" ? pulse(t, b.newSet + 0.4, 0.8) : 0)} />
            <T x={p.x} y={p.y - BOX_H / 2 - 2.4} size={2.4} color={MUTED} o={o * during(t, built[k], b.local)}>
              {ROLE[k]}
            </T>
          </React.Fragment>
        )
      })}
      {/* the steps */}
      {OPS.map((k) => {
        const p = pos(k)
        const o = enter(t, built[k], 0.35) * (k === "z" && forkOn ? Math.max(shown, zOnly) : shown) * dimOf(k)
        const s = spring(t, built[k])
        // the fork borrows z (as the + of y = a + a) until it is on its way home
        const asFork = k === "z" && t > b.usedTwice - 0.2 && t < b.thisSet - 0.3
        const split = asFork ? enter(t, b.aPlusA, 0.3) : Math.min(enter(t, filled[k], 0.3), refill(k))
        const glow = graphPulse + pulse(t, filled[k], 0.7) + 0.6 * store + (k === "L" ? pulse(t, b.fromL, 1) : 0) + path * (onPath(k) ? 0.6 : 0) + (k === "yhat" ? 0.7 * during(t, b.simple, b.addW) : 0)
        return (
          <Box
            key={k}
            x={p.x}
            y={p.y - 2 * (1 - s)}
            w={BOX_W * (k === "z" ? zPos.k : 1)}
            k={k === "z" ? zPos.k : 1}
            o={o}
            stroke={k === "L" ? LOSS_C : store > 0.05 ? VALUE_C : MUTED}
            top={asFork ? "+" : OP_TEXT[k]}
            main={asFork ? fv(FORK.y) : fv(run.node[k].data)}
            split={split}
            mainColor={k === "L" ? LOSS_C : FG}
            glow={Math.min(1, glow)}
          />
        )
      })}
      {/* role names under the steps (chapter 2) */}
      {(["yhat", "e", "L"] as NodeKey[]).map((k) => (
        <T key={`r-${k}`} x={POS[k].x} y={CH_Y + BOX_H / 2 + 2.4} size={2.4} color={MUTED} o={enter(t, k === "yhat" ? b.pred : k === "e" ? b.err : b.lossW, 0.35) * (1 - enter(t, b.local, 0.4)) * shown}>
          {ROLE[k]}
        </T>
      ))}
      {/* the gradients, as they come back (chapter 4 on) */}
      {[...LEAVES, ...OPS].map((k) => {
        const land = g.land[k]
        const o = enter(t, land, 0.3) * shown * regrad(k)
        const p = POS[k]
        const leaf = LEAVES.includes(k)
        const v = k === "L" ? 1 : run.node[k].grad
        return (
          <T key={`g-${k}`} x={p.x} y={leaf ? p.y - BOX_H / 2 - 2.4 : p.y + BOX_H / 2 + 2.4} size={2.6} weight={600} color={GRAD_C} o={o} scale={spring(t, land) * (1 + 0.25 * everyPulse + (k === "w" ? 0.3 * pulse(t, b.wValue, 1) : 0))} className="tabular">
            {fv(v)}
          </T>
        )
      })}
      {/* the packets going back */}
      {EDGES.map((e) => {
        const leave = g.leave[e.from]
        if (leave === undefined || other) return null
        return <Packet key={`p-${e.from}`} t={t} at={leave} dur={0.9} a={e.c} c={e.a} still={still} />
      })}
      {/* the refill after 换一组数: a teal sweep right, an amber one back */}
      <Svg>
        {other && t < b.redo + 3.2 && (
          <>
            <rect x={lerp(8, 96, move(t, b.redo + 0.1, 1.3, still)) - 1.5} y={CH_Y - 5} width={3} height={10} fill={VALUE_C} opacity={0.25 * during(t, b.redo, b.redo + 1.4, 0.2, 0.2)} />
            <rect x={lerp(96, 8, move(t, b.redo + 1.6, 1.3, still)) - 1.5} y={CH_Y - 5} width={3} height={10} fill={GRAD_C} opacity={0.25 * during(t, b.redo + 1.5, b.redo + 2.9, 0.2, 0.2)} />
          </>
        )}
      </Svg>
    </>
  )
}

// ── text that rides on the graph ─────────────────────────────────────────────
function ChapterTwoText({ t, b }: StageProps) {
  if (t < b.neuron || t > b.local + 0.5) return null
  const RECORD = [
    { k: "wx", text: "wx = w × x" },
    { k: "z", text: "z = wx + b" },
    { k: "yhat", text: "ŷ = tanh z" },
    { k: "e", text: "e = ŷ + (−y)" },
    { k: "L", text: "L = e²" },
  ] as const
  const recO = during(t, b.logW, b.local)
  return (
    <>
      <T x={50} y={48} size={3} weight={600} o={seq(t, b.neuron, b.range)}>
        一个神经元，和它在一个数据点上的损失
      </T>
      <T x={50} y={48} size={2.8} color={MUTED} o={seq(t, b.range, b.target)}>
        tanh 把输入压到 −1 和 1 之间
      </T>
      <T x={50} y={48} size={2.8} color={MUTED} o={during(t, b.target + 0.3, b.cg - 0.2)}>
        误差 = 预测 − 目标：引擎算的是加上 −y
      </T>
      <Term x={50} y={47} word="计算图" gloss="节点是一小步，箭头说明谁的结果送给谁" o={during(t, b.cg, b.along)} />
      <Term x={50} y={47} word="前向" gloss="顺着箭头，一步一步把数算出来" o={during(t, b.fwdWord, b.logW)} color={VALUE_C} />
      {RECORD.map((r, i) => (
        <T key={r.k} x={6 + i * 18.6} y={47} size={2.6} anchor="start" o={recO * enter(t, b.logW + i * 0.35, 0.3)} className="tabular" color={FG}>
          <span style={{ color: MUTED, marginRight: "0.4em" }}>{i + 1}</span>
          {r.text}
        </T>
      ))}
      <T x={50} y={52} size={2.6} weight={600} color={VALUE_C} o={during(t, b.actual, b.local)}>
        记下的：这一次实际算过的五步
      </T>
    </>
  )
}

/** The tanh curve and its tangent at z = 0.5: what 「这一步的结果变多快」 means for one step. */
function TanhInset({ o, t, b, still }: { o: number; t: number; b: Beats; still: boolean }) {
  if (o <= 0.002) return null
  const X0 = 68
  const Y0 = 46.5
  const SX = 6.5
  const SY = 5
  const z = RUN.node.z.data
  const yh = RUN.node.yhat.data
  const slope = local(RUN, "yhat")
  let d = ""
  for (let i = 0; i <= 60; i++) {
    const u = -2 + (4 * i) / 60
    d += `${i ? "L" : "M"}${fx(X0 + u * SX)} ${fx(Y0 - Math.tanh(u) * SY)}`
  }
  const dz = 0.9
  // the input moved a little and back: the dot slides along the curve
  const nudge = 0.3 * Math.sin(Math.PI * clamp01((t - b.nudgeIn) / 1.6)) * (still ? 0 : 1)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${X0 - 2.2 * SX} ${Y0}H${X0 + 2.2 * SX}`} stroke={FAINT} strokeWidth={0.15} />
          <path d={d} stroke={MUTED} strokeWidth={0.35} fill="none" />
          <path d={`M${fx(X0 + (z - dz) * SX)} ${fx(Y0 - (yh - slope * dz) * SY)}L${fx(X0 + (z + dz) * SX)} ${fx(Y0 - (yh + slope * dz) * SY)}`} stroke={LOCAL_C} strokeWidth={0.45} opacity={enter(t, b.howFast, 0.4)} />
          <circle cx={X0 + (z + nudge) * SX} cy={Y0 - Math.tanh(z + nudge) * SY} r={0.8} fill={VALUE_C} />
        </g>
      </Svg>
      <T x={X0 - 2.3 * SX} y={Y0 - 3.6} size={2.4} anchor="start" color={MUTED} o={o}>
        tanh 这一步
      </T>
      <T x={X0 + 2.4 * SX} y={Y0 - 1.2} size={2.4} anchor="start" color={VALUE_C} o={o} className="tabular">
        z = {fv(z)}
      </T>
      <T x={X0 + 2.4 * SX} y={Y0 + 2.4} size={2.4} anchor="start" weight={600} color={LOCAL_C} o={o * enter(t, b.howFast, 0.4)} className="tabular">
        斜率 {fv(slope)}
      </T>
    </>
  )
}

/** Shown from `a` until the next thing takes its place at `z`, with no overlap between the two. */
const seq = (t: number, a: number, z: number) => Math.min(enter(t, a, 0.25), 1 - enter(t, z - 0.25, 0.22))

function ChapterThreeText({ t, b, still }: StageProps) {
  if (t < b.local - 0.2 || t > b.start + 0.5) return null
  const cardsO = 1 - enter(t, b.start - 0.4, 0.4)
  const dim = 1 - 0.6 * during(t, b.selfOnly, b.start - 0.4)
  const CARDS = [
    { at: b.addW, text: "加法：1" },
    { at: b.mulW, text: "乘法：另一个输入" },
    { at: b.tanhW, text: "tanh：1 − 输出²" },
    { at: b.powW, text: "平方：2 × 输入" },
  ]
  const x = RUN.node.x.data
  const w = RUN.node.w.data
  // 另一个输入的值: x's value flies from under its box to w's arrow, w's to x's
  const fly = move(t, b.otherVal, 0.9, still)
  const flyO = t > b.otherVal - 0.1 && t < b.otherVal + 1.0 ? 1 - enter(t, b.otherVal + 0.8, 0.2) : 0
  const ew = edgeOf("w", "wx")
  const ex = edgeOf("x", "wx")
  const under = LEAF_Y + BOX_H / 2 + 1.6
  return (
    <>
      <Term x={28} y={45.5} word="局部导数" gloss="某个输入挪一点点，这一步的结果变多快" o={during(t, b.localWord, b.addW) * cardsO} color={LOCAL_C} />
      <TanhInset o={during(t, b.simple, b.addW)} t={t} b={b} still={still} />
      {CARDS.map((c, i) => (
        <T key={c.text} x={13 + i * 24.5} y={46} size={2.8} weight={600} color={LOCAL_C} o={enter(t, c.at, 0.35) * cardsO * dim}>
          {c.text}
        </T>
      ))}
      {/* 另一个输入的值 */}
      <T x={lerp(POS.x.x, ew.label[0] - 0.8, fly)} y={lerp(under, ew.label[1], fly)} size={2.6} weight={600} color={LOCAL_C} o={flyO} className="tabular">
        {fv(x)}
      </T>
      <T x={lerp(POS.w.x, ex.label[0] + 1.2, fly)} y={lerp(under, ex.label[1], fly)} size={2.6} weight={600} color={LOCAL_C} o={flyO} className="tabular">
        {fv(w)}
      </T>
      {/* the two that take a sum: tanh and the square */}
      <T x={50} y={51} size={2.8} color={LOCAL_C} o={seq(t, b.oneMinus, b.powW) * cardsO} className="tabular">
        tanh 的局部导数：1 − ŷ² ≈ 1 − {fv(RUN.node.yhat.data ** 2)} = {fv(local(RUN, "yhat"))}
      </T>
      <T x={50} y={51} size={2.8} color={LOCAL_C} o={seq(t, b.twice2, b.onArrow - 0.2) * cardsO} className="tabular">
        平方的局部导数：2e ≈ 2 × {ft(RUN.node.e.data)} = {fv(local(RUN, "L"))}
      </T>
      <T x={50} y={51} size={2.8} weight={600} o={seq(t, b.onArrow - 0.2, b.selfOnly) * cardsO}>
        算到哪一步，就把局部导数写在箭头上
      </T>
      <T x={50} y={51} size={2.8} weight={600} o={during(t, b.selfOnly, b.start - 0.4, 0.3, 0.4)}>
        tanh 只看自己的输入 z 和输出 ŷ
      </T>
    </>
  )
}

function ChapterFourText({ t, b }: StageProps) {
  if (t < b.start - 0.2 || t > b.twice + 0.5) return null
  const out = 1 - enter(t, b.usedTwice - 0.3, 0.4)
  const n = RUN.node
  const tanhL = local(RUN, "yhat")
  const g = gradAt(b)
  const SENDS = [
    { at: b.timesLocal - 0.2, z: g.leave.yhat!, text: <>L → e：<G>1</G> × <Lc>{ft(local(RUN, "L"))}</Lc> = <G>{fv(n.e.grad)}</G></> },
    { at: g.leave.yhat!, z: g.leave.z!, text: <>e → ŷ：<G>{fv(n.e.grad)}</G> × <Lc>1</Lc> = <G>{fv(n.yhat.grad)}</G></> },
    { at: g.leave.z!, z: g.leave.wx!, text: <>ŷ → z：<G>{fv(n.yhat.grad)}</G> × <Lc>{fv(tanhL)}</Lc> ≈ <G>{fv(n.z.grad)}</G></> },
    { at: g.leave.wx!, z: g.leave.w!, text: <>z → wx、b：<G>{fv(n.z.grad)}</G> × <Lc>1</Lc> = <G>{fv(n.wx.grad)}</G></> },
    { at: g.leave.w!, z: b.allTimes, text: <>wx → w：<G>{fv(n.wx.grad)}</G> × <Lc>{fv(n.x.data)}</Lc> = …</> },
  ]
  return (
    <>
      <T x={91} y={42} size={2.6} weight={600} color={GRAD_C} o={during(t, b.oneL, b.backward)}>
        对自己：1
      </T>
      <T x={50} y={53} size={2.4} color={MUTED} o={during(t, b.backward, b.meanW)}>
        <span style={{ color: LOCAL_C }}>粉色：这一步自己的局部导数</span>　<span style={{ color: GRAD_C }}>金色：损失对这个节点的偏导，也就是梯度</span>
      </T>
      {/* each send written out at the bottom while it happens */}
      {SENDS.map((s, i) => (
        <T key={i} x={50} y={47} size={3} color={FG} o={seq(t, s.at, s.z)} className="tabular">
          {s.text}
        </T>
      ))}
      {/* the whole product along the path */}
      <T x={50} y={47} size={3} color={FG} o={seq(t, b.allTimes, b.chainW)} className="tabular">
        <G>1</G> × <Lc>({fixed(local(RUN, "L"), 5)})</Lc> × <Lc>1</Lc> × <Lc>{fixed(tanhL, 5)}</Lc> × <Lc>1</Lc> × <Lc>{fv(n.x.data)}</Lc>
        <span style={{ opacity: enter(t, b.wValue, 0.3) }}>
          {" "}
          ≈ <G>{fv(n.w.grad)}</G>
        </span>
      </T>
      <T x={50} y={52} size={2.6} o={seq(t, b.meanW, b.chainW)}>
        w 挪一点点，损失变多快
        <span style={{ opacity: enter(t, b.minus, 0.3) }}>；负号：w 往大挪一点，损失会变小</span>
      </T>
      <Term x={25} y={46} word="链式法则" gloss="一条路上的局部导数连乘" o={seq(t, b.chainW, b.costW) * out} />
      <Term x={73} y={46} word="反向" gloss="从损失往回，乘上局部导数往前送" o={seq(t, b.bwdWord, b.costW) * out} color={GRAD_C} />
      {/* the cost */}
      <T x={27} y={44.5} size={2.8} weight={600} color={PARAM_C} o={during(t, b.costW, b.twice) * out}>
        挪一点点
      </T>
      <T x={27} y={48.6} size={2.6} color={MUTED} o={during(t, b.costW, b.twice) * out}>
        每个参数多算一遍
      </T>
      <T x={73} y={44.5} size={2.8} weight={600} color={GRAD_C} o={during(t, b.costW, b.twice) * out}>
        反向一遍，图里全部梯度
      </T>
      <T x={73} y={48.6} size={2.6} color={MUTED} o={during(t, b.fewTimes, b.twice) * out}>
        运算次数：至多是前向的几倍
      </T>
      <T x={73} y={52} size={2.6} color={MUTED} o={during(t, b.moreP, b.twice) * out}>
        不用每个参数各算一遍
      </T>
    </>
  )
}

/** Inline colour for a gradient and a local derivative, in the written-out sums. */
function G({ children }: { children: React.ReactNode }) {
  return <span style={{ color: GRAD_C, fontWeight: 600 }}>{children}</span>
}
function Lc({ children }: { children: React.ReactNode }) {
  return <span style={{ color: LOCAL_C }}>{children}</span>
}

// ── 5 the fork: y = a + a ────────────────────────────────────────────────────
const FORK_POS = { a: { x: 28, y: 27 }, plus: { x: 70, y: 27 } }
/** The fork's boxes are this much bigger than the graph's. */
const FORK_K = 1.35
const ARC = (side: -1 | 1) => {
  const a: [number, number] = [FORK_POS.a.x + (LEAF_W * FORK_K) / 2, FORK_POS.a.y + side * 2]
  const c: [number, number] = [FORK_POS.plus.x - (BOX_W * FORK_K) / 2, FORK_POS.plus.y + side * 2]
  const k: [number, number] = [(a[0] + c[0]) / 2, FORK_POS.a.y + side * 13]
  return { a, c, k, at: (s: number): [number, number] => [(1 - s) ** 2 * a[0] + 2 * (1 - s) * s * k[0] + s * s * c[0], (1 - s) ** 2 * a[1] + 2 * (1 - s) * s * k[1] + s * s * c[1]] }
}

function Fork({ t, b, still }: StageProps) {
  if (t < b.usedTwice - 0.3 || t > b.thisSet + 0.3) return null
  const o = during(t, b.aPlusA - 0.2, b.thisSet - 0.6)
  const arcs = [ARC(-1), ARC(1)]
  const back = (i: number) => move(t, b.eachBack + i * 0.15, 1.1, still)
  const backO = t > b.eachBack && t < b.addUp + 0.3 ? 1 - enter(t, b.addUp, 0.3) : 0
  const K = FORK_K
  return (
    <>
      <Svg>
        {arcs.map((g, i) => {
          const d = `M${fx(g.a[0])} ${fx(g.a[1])}Q${fx(g.k[0])} ${fx(g.k[1])} ${fx(g.c[0])} ${fx(g.c[1])}`
          const [hx, hy] = g.at(0.92)
          return (
            <g key={i} opacity={o * enter(t, b.aPlusA + i * 0.3, 0.4)}>
              <path d={d} fill="none" stroke={MUTED} strokeWidth={0.35 + 0.3 * pulse(t, b.twoArrows + i * 0.2, 1)} />
              <path d={head(hx, hy, g.c[0], g.c[1], 1.6)} fill={MUTED} />
            </g>
          )
        })}
        {arcs.map((g, i) => {
          const [px, py] = g.at(1 - back(i))
          return <circle key={`p${i}`} cx={px} cy={py} r={1} fill={GRAD_C} opacity={backO} />
        })}
      </Svg>
      <Box x={FORK_POS.a.x} y={FORK_POS.a.y} w={LEAF_W * K} k={K} o={o} stroke={DATA_C} top="a" main={fv(FORK.a)} glow={pulse(t, b.aIs3, 0.8) + pulse(t, b.gradTwo, 1)} />
      <T x={FORK_POS.plus.x + (BOX_W * K) / 2 + 1.5} y={FORK_POS.plus.y} size={3} anchor="start" color={MUTED} o={o * enter(t, b.aPlusA, 0.3)}>
        s
      </T>
      {arcs.map((g, i) => (
        <T key={`l${i}`} x={g.at(0.5)[0]} y={g.at(0.5)[1] + (i === 0 ? -2.4 : 2.8)} size={3} weight={600} color={LOCAL_C} o={o * enter(t, b.bothOne + i * 0.2, 0.3)}>
          {fv(FORK.localGrads[i])}
        </T>
      ))}
      {arcs.map((g, i) => {
        const [px, py] = g.at(1 - back(i))
        return (
          <T key={`s${i}`} x={px} y={py + (i === 0 ? -2.6 : 3)} size={2.8} weight={600} color={GRAD_C} o={backO * (1 - clamp01((back(i) - 0.75) / 0.2))} className="tabular">
            {fv(FORK.sends[i])}
          </T>
        )
      })}
      <T x={FORK_POS.a.x} y={FORK_POS.a.y + 9.6} size={3.4} weight={600} color={GRAD_C} o={o * enter(t, b.addUp, 0.3)} className="tabular">
        {fv(FORK.sends[0])} + {fv(FORK.sends[1])}
        <span style={{ opacity: enter(t, b.gradTwo, 0.3) }}> = {fv(FORK.grad)}</span>
      </T>
      <T x={FORK_POS.a.x} y={FORK_POS.a.y + 14} size={2.6} color={MUTED} o={o * enter(t, b.gradTwo, 0.3)}>
        a 的梯度
      </T>
      <T x={70} y={49.5} size={3} weight={600} color={BAD_C} o={o * enter(t, b.keepOne, 0.35)}>
        只留一份，得 {fv(FORK.sends[0])}：这里算错了
      </T>
    </>
  )
}

function ChapterFiveText({ t, b }: StageProps) {
  if (t < b.twice - 0.2 || t > b.todo1 + 0.2) return null
  const out = 1 - enter(t, b.todo1 - 0.5, 0.4)
  return (
    <>
      <T x={50} y={9} size={3} weight={600} o={during(t, b.usedTwice, b.thisSet - 0.6)}>
        同一个节点的结果，接到两个输入
      </T>
      <T x={50} y={47} size={2.8} o={during(t, b.thisSet, b.notF) * out}>
        这一组数上的导数：只有计算机的舍入误差，没有挪一点点那样的近似
      </T>
      <T x={50} y={47} size={2.8} o={during(t, b.notF, b.costMem) * out} className="tabular">
        不是公式：这里换一组数（x = {fv(OTHER.x)}，y = {fv(OTHER.y)}），重新前向、反向
      </T>
      <T x={50} y={47} size={2.8} weight={600} color={VALUE_C} o={during(t, b.store, b.todo1 - 0.5) * out}>
        前向存着每条箭头的局部导数，留给反向用（这个引擎的做法）
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterSix({ t, b }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 - 0.3, 0.5)
  const fwd = clamp01((t - b.f5) / 1.2)
  const bwd = clamp01((t - b.b5) / 1.2)
  const CELL = 6.6
  const GAP = 0.9
  const X0 = 12
  return (
    <>
      <T x={8} y={9} size={3.4} anchor="start" weight={600} o={card}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        「{LAB1}」：你来一步一步推
      </T>
      <Svg>
        {Array.from({ length: 10 }, (_, i) => {
          const on = i < 5 ? fwd * 5 > i : bwd * 5 > i - 5
          const color = i < 5 ? VALUE_C : GRAD_C
          return <rect key={i} x={X0 + i * (CELL + GAP)} y={14.2} width={CELL} height={3.4} rx={0.6} fill={on ? color : "none"} stroke={color} strokeWidth={0.25} opacity={card * enter(t, b.f5 - 0.4, 0.4)} />
        })}
      </Svg>
      <T x={X0} y={21} size={2.8} anchor="start" color={VALUE_C} o={card * enter(t, b.f5, 0.4)}>
        前向五步
      </T>
      <T x={X0 + 5 * (CELL + GAP)} y={21} size={2.8} anchor="start" color={GRAD_C} o={card * enter(t, b.b5, 0.4)}>
        反向五步
      </T>
      <T x={X0} y={27} size={3} anchor="start" o={card * enter(t, b.watchLocal - 0.2, 0.4)}>
        盯住：<span style={{ color: LOCAL_C }}>箭头上的局部导数</span>
        <span style={{ opacity: enter(t, b.watchGot - 0.1, 0.4) }}>
          ，<span style={{ color: GRAD_C }}>每个节点收到了什么</span>
        </span>
      </T>
      <T x={8} y={35.5} size={3.4} anchor="start" weight={600} o={card * enter(t, b.toggle - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        切换「{SQUARE_LABEL}」：e² 或 e × e
      </T>
      <T x={X0} y={40.5} size={3} anchor="start" color={MUTED} o={card * enter(t, b.errTwice - 0.2, 0.4)}>
        误差用了两次时，梯度怎么算
      </T>
      <T x={8} y={47} size={3.4} anchor="start" weight={600} o={card * enter(t, b.nudgeLab - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          3
        </span>
        「{LAB2}」
      </T>
      <T x={X0} y={51.8} size={3} anchor="start" color={MUTED} o={card * enter(t, b.checkG - 0.4, 0.4)}>
        选 w，拖「{H_LABEL}」，比「反向给的梯度」和「挪 h 估的」
      </T>
      <T x={65} y={47} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.stepSize, 0.4)}>
        h 太大太小都会差
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "计算图",
  audio,
  timing,
  // the graph with every gradient back and w's −1.692 just landed
  poster: timing.beats.wValue + 1.2,
  Stage,
  chapters: CHAPTERS,
}

export default function AutogradFilm() {
  return <LessonFilm film={film} />
}
