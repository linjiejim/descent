import * as React from "react"
import { CodeExcerpt, ControlField, Lab, LabControls, LabNote, MarkedTex, Q, Segmented, Source, StepThrough, extractRegion, trace, type CodeMark, type Quantities, type Step } from "@/lab"
import scalarSource from "@/engine/scalar.ts?raw"
import autogradSource from "./autograd.ts?raw"
import { edgesInto, runAutograd, type AutogradRun, type NodeKey, type SquareForm } from "./autograd"
import { ft, fv, tex } from "./format"

/*
 * 「一个神经元的计算图」: the neuron and its loss, five forward steps and five backward steps, shown four ways. All
 * four panes read one engine run (autograd.ts runAutograd): the graph traceGraph recorded, the local derivatives on
 * its edges, and the engine's backwardSteps, which does what Value.backward does and notes every send. The code pane
 * is the code that ran: the lesson's neuronLoss, the engine's value-ops (where each local derivative is set) and
 * value-backward (the one line every backward step runs).
 */

export const LAB_TITLE = "一个神经元的计算图"
export const SQUARE_LABEL = "平方的写法"
export const SQUARE_OPTIONS: { value: SquareForm; label: string }[] = [
  { value: "pow", label: "e²" },
  { value: "mul", label: "e × e" },
]

const QUANTITIES: Quantities = {
  params: { label: "参数 w, b", color: "purple" },
  data: { label: "输入 x 和目标", color: "blue" },
  value: { label: "前向算出的值", color: "teal" },
  loss: { label: "损失 L", color: "orange" },
  local: { label: "局部导数", color: "pink" },
  grad: { label: "梯度", color: "amber" },
}

/** What each node is, in words and as a sum. */
const NAME: Record<NodeKey, string> = { w: "w", x: "x", b: "b", negY: "−y", wx: "wx", z: "z", yhat: "ŷ", e: "e", L: "L" }
const TEX_NAME: Record<NodeKey, string> = { w: "w", x: "x", b: "b", negY: "(-y)", wx: "wx", z: "z", yhat: "\\hat y", e: "e", L: "L" }
const Q_OF: Record<NodeKey, string> = { w: "params", b: "params", x: "data", negY: "data", wx: "value", z: "value", yhat: "value", e: "value", L: "loss" }
const ROLE: Partial<Record<NodeKey, string>> = { w: "参数", b: "参数", x: "输入", negY: "目标取负" }
const SUM = (k: NodeKey, sq: SquareForm): string =>
  ({ wx: "w × x", z: "wx + b", yhat: "tanh z", e: "ŷ + (−y)", L: sq === "pow" ? "e²" : "e × e" })[k as "wx"] ?? ROLE[k] ?? ""
const OP_SYMBOL: Record<string, string> = { "+": "+", "*": "×", tanh: "tanh", pow: "平方" }

/** The words for an edge's local derivative: where it comes from. */
function localWhy(run: AutogradRun, to: NodeKey, from: NodeKey, i: number): string {
  if (to === "wx") return from === "w" ? "x 的值" : "w 的值"
  if (to === "z" || to === "e") return "加法"
  if (to === "yhat") return "1 − ŷ²"
  if (to === "L") return run.square === "pow" ? "2e" : i === 0 ? "另一个 e" : "另一个 e"
  return ""
}

// ---------- the steps ----------

export const FORWARD_STEPS = 5
export const BACKWARD_STEPS = 5
export const STEP_COUNT = FORWARD_STEPS + BACKWARD_STEPS

/** What a step shows: which nodes are computed, which have their gradient, what is moving. */
export interface Shown {
  computed: Set<NodeKey>
  /** nodes whose gradient is in, with its value */
  grads: Map<NodeKey, number>
  /** the node this step computes (forward) or sends from (backward) */
  current: NodeKey
  backward: boolean
  /** backward: what goes down each edge into `current`'s inputs */
  sends: { to: NodeKey; local: number; upstream: number; amount: number }[]
}

export function shownAt(run: AutogradRun, step: number): Shown {
  const leaves: NodeKey[] = ["w", "x", "b", "negY"]
  if (step < FORWARD_STEPS) {
    const done = run.forward.slice(0, step + 1)
    return { computed: new Set([...leaves, ...done]), grads: new Map(), current: done[done.length - 1], backward: false, sends: [] }
  }
  const j = step - FORWARD_STEPS
  const bs = run.backward[j]
  const grads = new Map<NodeKey, number>([["L", 1]])
  for (let i = 0; i <= j; i++) for (const s of run.backward[i].sends) grads.set(run.key[s.to], run.backward[j].grads[s.to])
  return {
    computed: new Set([...leaves, ...run.forward]),
    grads,
    current: run.key[bs.node],
    backward: true,
    sends: bs.sends.map((s) => ({ to: run.key[s.to], local: s.localGrad, upstream: s.upstream, amount: s.amount })),
  }
}

export function stepsFor(run: AutogradRun): Step[] {
  const n = run.node
  const mul = run.square === "mul"
  const fwd: Step[] = [
    { title: "前向 1：w × x", note: `乘法节点算出 wx = ${fv(n.w.data)} × ${fv(n.x.data)} = ${fv(n.wx.data)}，顺手记下两个局部导数：对 w 是 x 的值 ${fv(n.x.data)}，对 x 是 w 的值 ${fv(n.w.data)}。`, focus: ["value", "local"] },
    { title: "前向 2：加上 b", note: `z = ${fv(n.wx.data)} + ${ft(n.b.data)} = ${fv(n.z.data)}。加法对两个输入的局部导数都是 1。`, focus: ["value", "local"] },
    { title: "前向 3：过 tanh", note: `ŷ = tanh ${fv(n.z.data)} ≈ ${fv(n.yhat.data)}。tanh 的局部导数是 1 − ŷ² ≈ ${fv(1 - n.yhat.data ** 2)}，用的是刚算出的 ŷ。`, focus: ["value", "local"] },
    { title: "前向 4：减去目标", note: `加上 −y 就是减去目标：e ≈ ${fv(n.yhat.data)} + ${ft(n.negY.data)} = ${fv(n.e.data)}，预测比目标低。两个局部导数都是 1。`, focus: ["value", "local"] },
    mul
      ? { title: "前向 5：e × e", note: `L ≈ ${ft(n.e.data)} × ${ft(n.e.data)} ≈ ${fv(n.L.data)}。同一个 e 从两条箭头进来；乘法对每个输入的局部导数是另一个输入，两条箭头上都是 ${fv(n.e.data)}。`, focus: ["loss", "local"] }
      : { title: "前向 5：平方", note: `L = e² ≈ ${fv(n.L.data)}。平方的局部导数是 2e ≈ ${fv(2 * n.e.data)}。前向到这里结束，图记全了。`, focus: ["loss", "local"] },
  ]
  const bwd: Step[] = [
    mul
      ? { title: "反向 1：从损失出发", note: `L 对自己的梯度是 1。两条箭头各送一份给 e：1 × ${ft(n.e.data)}，两份加起来，e 的梯度是 ${fv(n.e.grad)}。`, focus: ["grad", "local"] }
      : { title: "反向 1：从损失出发", note: `L 对自己的梯度是 1。乘上箭头上的 ${fv(2 * n.e.data)}，送给 e：e 的梯度是 ${fv(n.e.grad)}。`, focus: ["grad", "local"] },
    { title: "反向 2：e 往回送", note: `e 的梯度 ${fv(n.e.grad)} 乘上 1，原样送给 ŷ 和 −y。−y 是目标取负，目标是固定的数据；训练要改的是 w 和 b。`, focus: ["grad", "local"] },
    { title: "反向 3：穿过 tanh", note: `ŷ 的梯度 ${fv(n.yhat.grad)} 乘上 ${fv(1 - n.yhat.data ** 2)}，送给 z：约 ${fv(n.z.grad)}。`, focus: ["grad", "local"] },
    { title: "反向 4：加法原样分给两边", note: `z 的梯度 ${fv(n.z.grad)} 乘上 1，wx 和 b 各收到 ${fv(n.b.grad)}，不按两边的大小分。`, focus: ["grad", "local"] },
    { title: "反向 5：送到 w 和 x", note: `wx 的梯度乘上 ${fv(n.x.data)} 送给 w：${fv(n.w.grad)}；乘上 ${fv(n.w.data)} 送给 x：${fv(n.x.grad)}。w 的梯度是负的：w 增大一点点，损失会变小。`, focus: ["grad", "params"] },
  ]
  return [...fwd, ...bwd]
}

// ---------- the picture ----------

const PW = 300
const PH = 408
const R = 17
/** Where each node sits: the forward pass runs down the page, the backward pass back up. */
const POS: Record<NodeKey, { x: number; y: number }> = {
  w: { x: 100, y: 46 },
  x: { x: 200, y: 46 },
  wx: { x: 150, y: 112 },
  b: { x: 56, y: 172 },
  z: { x: 150, y: 172 },
  yhat: { x: 150, y: 232 },
  negY: { x: 56, y: 292 },
  e: { x: 150, y: 292 },
  L: { x: 150, y: 376 },
}
const LEAF_W = 64
const LEAF_H = 26
const isLeaf = (k: NodeKey) => k === "w" || k === "x" || k === "b" || k === "negY"

/** Where an edge from `from` to `to` starts and ends (on the boxes' rims), and where its local derivative goes. */
interface EdgeGeom {
  d: string
  sx: number
  sy: number
  ex: number
  ey: number
  lx: number
  ly: number
  anchor: string
  /** the point a fraction t of the way from the input (0) to the consumer (1) */
  at?: (t: number) => [number, number]
}

function edgeGeom(from: NodeKey, to: NodeKey, i: number, double: boolean): EdgeGeom {
  const a = POS[from]
  const c = POS[to]
  if (from === "w" || from === "x") {
    const sx = a.x + (from === "w" ? 14 : -14)
    const sy = a.y + LEAF_H / 2
    const ang = Math.atan2(c.y - sy, c.x - sx)
    const ex = c.x - Math.cos(ang) * R
    const ey = c.y - Math.sin(ang) * R
    const mx = (sx + ex) / 2
    const my = (sy + ey) / 2
    return { d: `M${sx} ${sy}L${ex.toFixed(1)} ${ey.toFixed(1)}`, sx, sy, ex, ey, lx: mx + (from === "w" ? -8 : 8), ly: my + 2, anchor: from === "w" ? "end" : "start" }
  }
  if (from === "b" || from === "negY") {
    const sx = a.x + LEAF_W / 2
    const ex = c.x - R
    return { d: `M${sx} ${a.y}L${ex} ${c.y}`, sx, sy: a.y, ex, ey: c.y, lx: (sx + ex) / 2, ly: a.y - 7, anchor: "middle" }
  }
  // down the chain
  const sy = a.y + R
  const ey = c.y - R
  if (double) {
    const side = i === 0 ? -1 : 1
    const cx = a.x + side * 34
    const x0 = a.x + side * 6
    const y0 = sy - 1
    const x2 = c.x + side * 6
    const y2 = ey + 1
    const cy = (sy + ey) / 2
    const at = (t: number): [number, number] => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y2]
    return { d: `M${x0} ${y0}Q${cx} ${cy} ${x2} ${y2}`, sx: x0, sy: y0, ex: x2, ey: y2, lx: a.x + side * 27, ly: cy + 4, anchor: side < 0 ? "end" : "start", at }
  }
  return { d: `M${a.x} ${sy}L${c.x} ${ey}`, sx: a.x, sy, ex: c.x, ey, lx: a.x - 9, ly: (sy + ey) / 2 + 4, anchor: "end" }
}

function pointOn(g: EdgeGeom, t: number): [number, number] {
  return g.at ? g.at(t) : [g.sx + (g.ex - g.sx) * t, g.sy + (g.ey - g.sy) * t]
}

function head(x1: number, y1: number, x2: number, y2: number, h = 6) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${x2.toFixed(1)} ${y2.toFixed(1)}L${(bx - uy * h * 0.5).toFixed(1)} ${(by + ux * h * 0.5).toFixed(1)}L${(bx + uy * h * 0.5).toFixed(1)} ${(by - ux * h * 0.5).toFixed(1)}Z`
}

function pictureLabel(run: AutogradRun, s: Shown): string {
  const done = [...s.computed].filter((k) => !isLeaf(k)).map((k) => `${NAME[k]} = ${fv(run.node[k].data)}`)
  const g = [...s.grads].map(([k, v]) => `${NAME[k]} 的梯度 ${fv(v)}`)
  return `计算图：${done.join("，")}${g.length ? `；反向已经送到：${g.join("，")}` : ""}`
}

function Picture({ run, step }: { run: AutogradRun; step: number }) {
  const s = shownAt(run, step)
  const double = run.square === "mul"
  const muted = "var(--muted-foreground)"
  const faint = "var(--faint-foreground)"
  const ops = run.forward.filter((k) => s.computed.has(k))
  const edges = ops.flatMap((to) => edgesInto(run, to).map((e, i) => ({ ...e, to, i, g: edgeGeom(e.fromKey, to, i, double && to === "L") })))
  return (
    <svg viewBox={`0 0 ${PW} ${PH}`} className="mx-auto block h-auto w-full max-w-xs" role="img" aria-label={pictureLabel(run, s)}>
      {/* edges: grey once recorded; the step's own edges drawn heavier; backward sends in the gradient's colour */}
      {edges.map((e) => {
        const now = !s.backward && e.to === s.current
        const sending = s.backward && e.to === s.current
        const color = sending ? trace.fourth : now ? "var(--foreground)" : muted
        return (
          <g key={`${e.from}-${e.to}-${e.i}`}>
            <path d={e.g.d} fill="none" stroke={color} strokeWidth={sending || now ? 2 : 1.25} />
            {sending ? (
              <path d={head(...pointOn(e.g, 0.45), ...pointOn(e.g, 0.3), 7)} fill={trace.fourth} />
            ) : (
              <path d={head(e.g.sx, e.g.sy, e.g.ex, e.g.ey, 6)} fill={color} />
            )}
            <text data-q="local" x={e.g.lx} y={e.g.ly} textAnchor={e.g.anchor as "start"} fontSize={12} fill={muted} className="tabular">
              {fv(e.localGrad)}
            </text>
          </g>
        )
      })}
      {/* the leaves: two parameters, the input, the target (negated) */}
      {(["w", "x", "b", "negY"] as NodeKey[]).map((k) => {
        const p = POS[k]
        const g = s.grads.get(k)
        const color = Q_OF[k] === "params" ? trace.weights : trace.data
        return (
          <g key={k}>
            <rect data-q={Q_OF[k]} x={p.x - LEAF_W / 2} y={p.y - LEAF_H / 2} width={LEAF_W} height={LEAF_H} rx={6} fill="var(--background)" stroke={color} strokeWidth={1.5} />
            <text data-q={Q_OF[k]} x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize={13} fill="var(--foreground)" className="tabular">
              {NAME[k]} = {fv(run.node[k].data)}
            </text>
            {g !== undefined && (
              <text data-q="grad" x={p.x} y={k === "w" || k === "x" ? p.y - LEAF_H / 2 - 8 : p.y + LEAF_H / 2 + 16} textAnchor="middle" fontSize={12} fill={trace.fourth} className="tabular">
                梯度 {fv(g)}
              </text>
            )}
          </g>
        )
      })}
      {/* the steps: drawn once the forward pass has recorded them */}
      {ops.map((k) => {
        const p = POS[k]
        const g = s.grads.get(k)
        const here = s.current === k
        const op = OP_SYMBOL[run.node[k].op] ?? ""
        return (
          <g key={k}>
            <circle cx={p.x} cy={p.y} r={R} fill="var(--background)" stroke={here ? (s.backward ? trace.fourth : "var(--foreground)") : muted} strokeWidth={here ? 2.25 : 1.25} />
            <text x={p.x} y={p.y + (op.length > 1 ? 4 : 5)} textAnchor="middle" fontSize={op.length > 1 ? 12 : 15} fill="var(--foreground)">
              {op}
            </text>
            <text data-q={Q_OF[k]} x={p.x + R + 8} y={p.y - 1} fontSize={13} fill="var(--foreground)" className="tabular">
              {NAME[k]} = {fv(run.node[k].data)}
            </text>
            {g !== undefined ? (
              <text data-q="grad" x={p.x + R + 8} y={p.y + 15} fontSize={12} fill={trace.fourth} className="tabular">
                梯度 {fv(g)}
              </text>
            ) : (
              k === "L" &&
              s.backward === false && (
                <text x={p.x + R + 8} y={p.y + 15} fontSize={12} fill={faint}>
                  损失
                </text>
              )
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ---------- the numbers ----------

function Numbers({ run, step }: { run: AutogradRun; step: number }) {
  const s = shownAt(run, step)
  const dash = <span className="text-faint-foreground">—</span>
  const rows = run.graph.order.map((id) => run.key[id]).filter((k) => s.computed.has(k))
  const locals = run.forward.filter((k) => s.computed.has(k)).flatMap((to) => edgesInto(run, to).map((e, i) => ({ to, from: e.fromKey, i, v: e.localGrad })))
  return (
    <div className="flex flex-col gap-3 text-small">
      <table className="tabular w-full text-right">
        <thead className="text-caption text-faint-foreground">
          <tr>
            <th className="py-0.5 text-left font-normal">节点</th>
            <th className="text-left font-normal">怎么来的</th>
            <th className="font-normal">值</th>
            <th className="font-normal">梯度</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((k) => {
            const g = s.grads.get(k)
            return (
              <tr key={k} className={s.current === k ? "border-t font-medium" : "border-t"}>
                <td className="py-0.5 text-left">{NAME[k]}</td>
                <td className="text-left text-muted-foreground">{SUM(k, run.square)}</td>
                <td>
                  <Q q={Q_OF[k]}>{fv(run.node[k].data)}</Q>
                </td>
                <td>{g !== undefined ? <Q q="grad">{fv(g)}</Q> : dash}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div>
        <p className="mb-1 text-caption text-faint-foreground">箭头上的局部导数</p>
        <dl className="tabular grid grid-cols-[auto_auto_1fr] gap-x-3 gap-y-0.5">
          {locals.map((l) => (
            <React.Fragment key={`${l.from}-${l.to}-${l.i}`}>
              <dt className="text-muted-foreground">
                {NAME[l.from]} → {NAME[l.to]}
              </dt>
              <dd className="text-muted-foreground">{localWhy(run, l.to, l.from, l.i)}</dd>
              <dd className="text-right">
                <Q q="local">{fv(l.v)}</Q>
              </dd>
            </React.Fragment>
          ))}
        </dl>
      </div>
    </div>
  )
}

// ---------- the formula ----------

const T = (v: number) => tex(fv(v))
const TP = (v: number) => tex(ft(v))
const d = (a: NodeKey, b: NodeKey) => String.raw`\frac{\partial ${TEX_NAME[a]}}{\partial ${TEX_NAME[b]}}`

export function formulaAt(run: AutogradRun, step: number): string {
  const n = run.node
  const mul = run.square === "mul"
  const local = (to: NodeKey, i = 0) => edgesInto(run, to)[i].localGrad
  switch (step) {
    case 0:
      return String.raw`\begin{aligned} \q{value}{wx} &= \q{params}{w}\cdot\q{data}{x} = ${T(n.w.data)}\times${T(n.x.data)} = \q{value}{${T(n.wx.data)}} \\ \q{local}{${d("wx", "w")}} &= x = \q{local}{${T(local("wx", 0))}},\quad \q{local}{${d("wx", "x")}} = w = \q{local}{${T(local("wx", 1))}} \end{aligned}`
    case 1:
      return String.raw`\begin{aligned} \q{value}{z} &= wx + \q{params}{b} = ${T(n.wx.data)} + ${TP(n.b.data)} = \q{value}{${T(n.z.data)}} \\ \q{local}{${d("z", "wx")}} &= \q{local}{1},\quad \q{local}{${d("z", "b")}} = \q{local}{1} \end{aligned}`
    case 2:
      return String.raw`\begin{aligned} \q{value}{\hat y} &= \tanh z = \tanh ${T(n.z.data)} \approx \q{value}{${T(n.yhat.data)}} \\ \q{local}{${d("yhat", "z")}} &= 1 - \hat y^2 \approx 1 - ${T(n.yhat.data ** 2)} = \q{local}{${T(local("yhat"))}} \end{aligned}`
    case 3:
      return String.raw`\begin{aligned} \q{value}{e} &= \hat y + \q{data}{(-y)} \approx ${T(n.yhat.data)} + ${TP(n.negY.data)} = \q{value}{${T(n.e.data)}} \\ \q{local}{${d("e", "yhat")}} &= \q{local}{1},\quad \q{local}{${d("e", "negY")}} = \q{local}{1} \end{aligned}`
    case 4:
      return mul
        ? String.raw`\begin{aligned} \q{loss}{L} &= e\times e \approx ${TP(n.e.data)}\times${TP(n.e.data)} \approx \q{loss}{${T(n.L.data)}} \\ \text{两条箭头}&\text{各是另一个输入：}\ \q{local}{${T(local("L", 0))}},\ \q{local}{${T(local("L", 1))}} \end{aligned}`
        : String.raw`\begin{aligned} \q{loss}{L} &= e^2 \approx (${T(n.e.data)})^2 \approx \q{loss}{${T(n.L.data)}} \\ \q{local}{${d("L", "e")}} &= 2e \approx 2\times${TP(n.e.data)} = \q{local}{${T(local("L"))}} \end{aligned}`
    case 5:
      return mul
        ? String.raw`\begin{aligned} \q{grad}{${d("L", "L")}} &= \q{grad}{1} \\ \q{grad}{${d("L", "e")}} &= 1\times\q{local}{${TP(local("L", 0))}} + 1\times\q{local}{${TP(local("L", 1))}} = \q{grad}{${T(n.e.grad)}} \end{aligned}`
        : String.raw`\begin{aligned} \q{grad}{${d("L", "L")}} &= \q{grad}{1} \\ \q{grad}{${d("L", "e")}} &= 1\times\q{local}{${TP(local("L"))}} = \q{grad}{${T(n.e.grad)}} \end{aligned}`
    case 6:
      return String.raw`\begin{aligned} \q{grad}{${d("L", "yhat")}} &= \q{grad}{${d("L", "e")}}\cdot\q{local}{${d("e", "yhat")}} = ${TP(n.e.grad)}\times\q{local}{1} = \q{grad}{${T(n.yhat.grad)}} \\ \q{grad}{${d("L", "negY")}} &= ${TP(n.e.grad)}\times\q{local}{1} = \q{grad}{${T(n.negY.grad)}} \end{aligned}`
    case 7:
      return String.raw`\begin{aligned} \q{grad}{${d("L", "z")}} &= \q{grad}{${d("L", "yhat")}}\cdot\q{local}{${d("yhat", "z")}} \approx ${TP(n.yhat.grad)}\times\q{local}{${T(local("yhat"))}} \approx \q{grad}{${T(n.z.grad)}} \end{aligned}`
    case 8:
      return String.raw`\begin{aligned} \q{grad}{${d("L", "wx")}} &= ${TP(n.z.grad)}\times\q{local}{1} = \q{grad}{${T(n.wx.grad)}} \\ \q{grad}{${d("L", "b")}} &= ${TP(n.z.grad)}\times\q{local}{1} = \q{grad}{${T(n.b.grad)}} \end{aligned}`
    default:
      return String.raw`\begin{aligned} \q{grad}{${d("L", "w")}} &= \q{grad}{${d("L", "wx")}}\cdot\q{local}{${d("wx", "w")}} \approx ${TP(n.wx.grad)}\times\q{local}{${T(local("wx", 0))}} = \q{grad}{${T(n.w.grad)}} \\ \q{grad}{${d("L", "x")}} &\approx ${TP(n.wx.grad)}\times\q{local}{${T(local("wx", 1))}} = \q{grad}{${T(n.x.grad)}} \end{aligned}`
  }
}

// ---------- the code ----------

/** The line (1-based within a region) that contains `text`. */
function lineOf(source: string, region: string, text: string): number {
  const i = extractRegion(source, region).lines.findIndex((l) => l.includes(text))
  if (i < 0) throw new Error(`region ${region} has no line with ${text}`)
  return i + 1
}

/** In the lesson's neuronLoss: the line each forward step runs. */
const FORWARD_LINE: Record<NodeKey, string> = { wx: "const wx", z: "const z", yhat: "const yhat", e: "const e", L: "const L", w: "", x: "", b: "", negY: "" }
/** In the engine's value-ops: the line that sets each op's local derivatives. */
const OP_LINE: Record<string, string> = { "+": `"+"`, "*": `"*"`, tanh: `"tanh"`, pow: `"pow"` }

const NEURON_MARKS: CodeMark[] = [
  { q: "params", text: "w" },
  { q: "params", text: "b" },
  { q: "data", text: "x" },
  { q: "data", text: "negY" },
  { q: "value", text: "wx" },
  { q: "value", text: "z" },
  { q: "value", text: "yhat" },
  { q: "value", text: "e" },
  { q: "loss", text: "L" },
]
const OPS_MARKS: CodeMark[] = [{ q: "local", text: "localGrads" }]
const BACKWARD_MARKS: CodeMark[] = [
  { q: "local", text: "localGrads" },
  { q: "grad", text: "grad" },
]

/** Which lines each step highlights, for the tests and the code pane. */
export function codeLinesAt(run: AutogradRun, step: number) {
  const s = shownAt(run, step)
  const op = run.node[s.current].op
  const opsLine = lineOf(scalarSource, "value-ops", OP_LINE[op])
  if (!s.backward) return { neuron: [lineOf(autogradSource, "neuron-graph", FORWARD_LINE[s.current])], ops: [opsLine], backward: [] as number[] }
  const send = lineOf(scalarSource, "value-backward", "+=")
  const first = step === FORWARD_STEPS
  return { neuron: [] as number[], ops: [opsLine], backward: first ? [lineOf(scalarSource, "value-backward", "this.grad = 1"), send] : [lineOf(scalarSource, "value-backward", "const node"), send] }
}

function Code({ run, step }: { run: AutogradRun; step: number }) {
  const lines = codeLinesAt(run, step)
  const backward = step >= FORWARD_STEPS
  return (
    <div className="flex flex-col gap-3">
      {backward ? (
        <CodeExcerpt source={scalarSource} region="value-backward" file="src/engine/scalar.ts" highlight={lines.backward} marks={BACKWARD_MARKS} />
      ) : (
        <CodeExcerpt source={autogradSource} region="neuron-graph" file="src/widgets/training/autograd.ts" highlight={lines.neuron} marks={NEURON_MARKS} />
      )}
      <CodeExcerpt source={scalarSource} region="value-ops" file="src/engine/scalar.ts" highlight={lines.ops} marks={OPS_MARKS} />
      {backward && <p className="text-caption text-faint-foreground">上面是 Value.backward。这里一步一步演示用的 backwardSteps 的求导规则和它相同（先乘局部导数，再用 += 累加），只是每送一次多记一笔。</p>}
    </div>
  )
}

// ---------- the lab ----------

export function note(square: SquareForm): string {
  return square === "pow" ? "平方写成 e²：e 只有一条箭头通向 L。" : "写成 e × e：同一个 e 有两条箭头通向 L，反向时两份加在一起。"
}

export function GraphStepLab() {
  const [square, setSquare] = React.useState<SquareForm>("pow")
  const run = React.useMemo(() => runAutograd(square), [square])
  const steps = React.useMemo(() => stepsFor(run), [run])
  return (
    <Lab
      title={LAB_TITLE}
      hint="按「下一步」或方向键：先前向五步，再反向五步。把鼠标放在任何一栏的数、公式、代码或图上，四栏里同一个量一起亮。"
      onReset={() => setSquare("pow")}
      actions={
        <Source
          kind="live"
          detail="四栏的数字来自同一次引擎运行：用课程引擎的标量 Value 搭出这个神经元和损失（autograd.ts 的 neuronLoss），计算图由 traceGraph 取出，反向的每一步来自 backwardSteps。backwardSteps 和代码栏里的 backward 做同一件事，只是每送一次记下一次。x、w、b、y 是为了演示挑的数。屏幕上的数只显示三位小数，计算用的是没取整的值，照着屏幕上的数重乘，末位可能差 1。"
        />
      }
    >
      <LabControls>
        <ControlField label={SQUARE_LABEL}>
          <Segmented value={square} onValueChange={setSquare} options={SQUARE_OPTIONS} aria-label={SQUARE_LABEL} />
        </ControlField>
      </LabControls>
      <LabNote>{note(square)}</LabNote>
      <StepThrough
        steps={steps}
        quantities={QUANTITIES}
        label="一个神经元的前向和反向"
        views={{
          picture: (s) => <Picture run={run} step={s} />,
          numbers: (s) => <Numbers run={run} step={s} />,
          formula: (s) => <MarkedTex block>{formulaAt(run, s)}</MarkedTex>,
          code: (s) => <Code run={run} step={s} />,
        }}
      />
    </Lab>
  )
}
