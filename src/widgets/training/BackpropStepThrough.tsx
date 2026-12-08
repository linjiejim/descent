import * as React from "react"
import { CodeExcerpt, Lab, MarkedTex, Q, Source, StepThrough, type CodeMark, type Quantities, type Step } from "@/lab"
import tensorSource from "@/engine/tensor.ts?raw"
import opsSource from "@/engine/ops.ts?raw"
import optimSource from "@/engine/optim.ts?raw"
import backpropSource from "./backprop.ts?raw"
import { EXAMPLE, LR, PARAMS, PARAM_COUNT, SEED, f2, f3, runBackprop, tex, zeroParams, type Grads, type Run } from "./backprop"
import { BackpropNet, PARTS_AFTER, paramName, paramRole, plain, type Part } from "./BackpropNet"

/*
 * Experiment 1 of training/backprop: one backward pass through the lesson's network, one op at a time, shown four
 * ways. Step 0 is the forward pass; steps 1–6 are the six ops in the order Tensor.backward reaches them (each one
 * a single turn of the loop in region `backward`, src/engine/tensor.ts); step 7 is one gradient-descent step on
 * the partials. Every number in every view comes from one runBackprop call (backprop.ts).
 */

const QUANTITIES: Quantities = {
  data: { label: "输入 x、答案 y", color: "blue" },
  value: { label: "前向算出的数", color: "teal" },
  loss: { label: "损失 L", color: "orange" },
  grad: { label: "传到这个数的偏导", color: "amber" },
  slope: { label: "ReLU 的斜率" },
  params: { label: "参数", color: "purple" },
  pgrad: { label: "参数的偏导", color: "pink" },
  next: { label: "走一步后", color: "green" },
}

const run = (): Run => runBackprop(EXAMPLE)

/** The step-through's own words: built from the run, so every number in a note is the one the views show. */
function steps(r: Run): Step[] {
  const f = r.forward
  const g = r.grads
  const zeros = zeroParams(r)
  return [
    {
      title: "前向：从输入算到损失",
      note: `x = ${plain(f.x)} 往上算：两层隐藏神经元先加权求和，再过 ReLU，输出层只做加权求和。h₂ 的加权和是 ${f3(f.z.h2)}，ReLU 把它变成 0。预测 ${f3(f.yhat)}，答案 ${plain(f.y)}，损失 ${f3(f.loss)}。`,
      focus: ["value", "loss"],
    },
    {
      title: "出口：损失对预测的偏导",
      note: `平方误差对预测的偏导是 2 × (ŷ − y) ≈ ${f3(g.yhat)}。负的，预测再大一点，损失会变小。`,
      focus: ["grad"],
    },
    {
      title: "输出层的加权求和：偏导的三种用法",
      note: `w₁、w₂ 分到 ${f3(g.yhat)} 乘以各自那条线进来的数；偏置 e 分到 ${f3(g.yhat)} 本身；传给下面 g₁、g₂ 的，是 ${f3(g.yhat)} 乘以 w₁、w₂。`,
      focus: ["pgrad", "grad"],
    },
    {
      title: "过第二层的 ReLU",
      note: "g₁、g₂ 的加权和都是正的，ReLU 在这里斜率是 1，偏导原样通过。",
      focus: ["grad", "slope"],
    },
    {
      title: "第二层的加权求和：分叉相加",
      note: `每条 v 分到上面的偏导乘以下面进来的数。h₁ 连着 g₁、g₂，两条路各传回一份，相加得 ${f3(g.out.h1)}；h₂ 也收到了 ${f3(g.out.h2)}。`,
      focus: ["pgrad", "grad"],
    },
    {
      title: "过第一层的 ReLU",
      note: `h₁ 开着，原样通过。h₂ 关着：ReLU 在负数那边斜率是 0，传到它输出上的 ${f3(g.out.h2)} 一点也传不进去。`,
      focus: ["grad", "slope"],
    },
    {
      title: "第一层的加权求和",
      note: `a₁ 分到 ${f3(g.z.h1)} × x，c₁ 分到 ${f3(g.z.h1)}。h₂ 这一路是 0。${PARAM_COUNT} 个偏导都有了，其中 ${zeros.length} 个是 0：${zeros.map(paramName).join("、")}。`,
      focus: ["pgrad"],
    },
    {
      title: "按偏导走一步",
      note: `梯度下降：每个参数减去 ${LR} × 它的偏导。再前向一遍，预测 ${f3(r.after.yhat)}，损失从 ${f3(f.loss)} 降到 ${f3(r.after.loss)}。偏导是 0 的 ${zeros.length} 个参数没动。`,
      focus: ["next", "loss"],
    },
  ]
}

/** The partials known after step `s` (step 0 is the forward pass), and the ones that step adds. */
function partsAt(s: number): { shown: Part[]; current: Part[] } {
  const ops = ["loss", "out", "relu2", "layer2", "relu1", "layer1"]
  const done = ops.slice(0, Math.min(s, 6))
  return { shown: done.flatMap((o) => PARTS_AFTER[o]), current: s >= 1 && s <= 6 ? PARTS_AFTER[ops[s - 1]] : [] }
}

/** The grads as they stood after step `s`. */
const gradsAt = (r: Run, s: number): Grads | undefined => (s === 0 ? undefined : r.steps[Math.min(s, 6) - 1].grads)

function Picture({ r, s, title }: { r: Run; s: number; title: string }) {
  const { shown, current } = partsAt(s)
  if (s === 7)
    return (
      <div className="flex flex-col gap-2">
        <BackpropNet fwd={r.after} label={`走一步之后的网络：预测 ${f3(r.after.yhat)}，损失 ${f3(r.after.loss)}`} />
        <p className="text-caption text-muted-foreground text-center">
          走一步之后：按各自的偏导更新，{PARAM_COUNT - zeroParams(r).length} 个参数变了，{zeroParams(r).length} 个保持原值，损失 <Q q="next">{f3(r.after.loss)}</Q>
        </p>
      </div>
    )
  return (
    <BackpropNet
      fwd={r.forward}
      grads={gradsAt(r, s)}
      shown={shown}
      current={current}
      label={s === 0 ? `前向算完的网络：预测 ${f3(r.forward.yhat)}，损失 ${f3(r.forward.loss)}` : `「${title}」：已经算出的偏导写在旁边`}
    />
  )
}

const dash = <span className="text-faint-foreground">—</span>

function Numbers({ r, s }: { r: Run; s: number }) {
  const g = gradsAt(r, s)
  const { shown } = partsAt(s)
  const f = r.forward
  const has = (p: Part) => !!g && shown.includes(p)
  const a = r.after
  const rows: { name: string; z?: number; out: number; outAfter: number; gOut?: number; gZ?: number }[] = [
    { name: "ŷ", out: f.yhat, outAfter: a.yhat, gOut: has("yhat") ? g!.yhat : undefined },
    { name: "g₁", z: f.z.g1, out: f.out.g1, outAfter: a.out.g1, gOut: has("gOut") ? g!.out.g1 : undefined, gZ: has("gZ") ? g!.z.g1 : undefined },
    { name: "g₂", z: f.z.g2, out: f.out.g2, outAfter: a.out.g2, gOut: has("gOut") ? g!.out.g2 : undefined, gZ: has("gZ") ? g!.z.g2 : undefined },
    { name: "h₁", z: f.z.h1, out: f.out.h1, outAfter: a.out.h1, gOut: has("hOut") ? g!.out.h1 : undefined, gZ: has("hZ") ? g!.z.h1 : undefined },
    { name: "h₂", z: f.z.h2, out: f.out.h2, outAfter: a.out.h2, gOut: has("hOut") ? g!.out.h2 : undefined, gZ: has("hZ") ? g!.z.h2 : undefined },
  ]
  const pShown = (id: string) => (id.startsWith("a") || id.startsWith("c") ? has("layer1") : id.startsWith("v") || id.startsWith("d") ? has("layer2") : has("out"))
  return (
    <div className="flex flex-col gap-3 text-small">
      {s === 7 && <p className="text-caption text-muted-foreground">加权和、偏导和参数的「值」是走这一步之前的；「输出」一栏箭头后面，是走一步之后再前向一遍的结果。</p>}
      <table className="tabular w-full text-right">
        <thead className="text-caption text-faint-foreground">
          <tr>
            <th className="py-0.5 text-left font-normal">数</th>
            <th className="font-normal">加权和</th>
            <th className="font-normal">输出</th>
            <th className="font-normal">∂L/∂输出</th>
            <th className="font-normal">∂L/∂加权和</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t">
            <td className="py-0.5 text-left text-muted-foreground">L</td>
            <td />
            <td>
              <Q q="loss">{f3(f.loss)}</Q>
              {s === 7 && (
                <>
                  {" → "}
                  <Q q="next">{f3(r.after.loss)}</Q>
                </>
              )}
            </td>
            <td colSpan={2} className="text-caption text-faint-foreground">
              y = <Q q="data">{plain(f.y)}</Q>
            </td>
          </tr>
          {rows.map((row) => (
            <tr key={row.name} className="border-t">
              <td className="py-0.5 text-left text-muted-foreground">{row.name}</td>
              <td>{row.z === undefined ? "" : <Q q="value">{f3(row.z)}</Q>}</td>
              <td>
                <Q q="value">{f3(row.out)}</Q>
                {s === 7 && (
                  <>
                    {" → "}
                    <Q q="next">{f3(row.outAfter)}</Q>
                  </>
                )}
              </td>
              <td>{row.gOut === undefined ? dash : <Q q="grad">{f3(row.gOut)}</Q>}</td>
              <td>{row.name === "ŷ" ? "" : row.gZ === undefined ? dash : <Q q="grad">{f3(row.gZ)}</Q>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="tabular w-full text-right">
        <thead className="text-caption text-faint-foreground">
          <tr>
            <th className="py-0.5 text-left font-normal">参数</th>
            <th className="text-left font-normal">是什么</th>
            <th className="font-normal">值</th>
            <th className="font-normal">偏导</th>
            {s === 7 && <th className="font-normal">走一步后</th>}
          </tr>
        </thead>
        <tbody>
          {PARAMS.map((p) => (
            <tr key={p.id} className="border-t">
              <td className="py-0.5 text-left">
                <Q q="params">{paramName(p.id)}</Q>
              </td>
              <td className="text-left text-caption text-muted-foreground">{paramRole(p.id)}</td>
              <td>
                <Q q="params">{f2(r.params[p.id])}</Q>
              </td>
              <td>{pShown(p.id) && g ? <Q q="pgrad">{f3(g.params[p.id])}</Q> : dash}</td>
              {s === 7 && (
                <td>
                  <Q q="next">{f3(r.next[p.id])}</Q>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const T = (v: number) => tex(f3(v))
const T2 = (v: number) => tex(f2(v))
const P = (v: number) => (v < 0 ? `(${T(v)})` : T(v))
const P2 = (v: number) => (v < 0 ? `(${T2(v)})` : T2(v))
const dL = (x: string) => String.raw`\tfrac{\partial L}{\partial ${x}}`

function formula(r: Run, s: number): string {
  const f = r.forward
  const p = r.params
  const g = r.grads
  const q = (id: string, body: string) => String.raw`\q{${id}}{${body}}`
  switch (s) {
    case 0:
      return String.raw`\begin{aligned}
${q("value", "z_{h_1}")} &= ${q("params", "a_1")}\,${q("data", "x")} + ${q("params", "c_1")} = ${T2(p.a1)} \times ${tex(plain(f.x))} + ${T2(p.c1)} = ${T(f.z.h1)},\quad ${q("value", "h_1")} = \mathrm{ReLU}(${T(f.z.h1)}) = ${T(f.out.h1)} \\
${q("value", "z_{h_2}")} &= ${T2(p.a2)} \times ${tex(plain(f.x))} + ${P2(p.c2)} = ${T(f.z.h2)},\quad ${q("value", "h_2")} = \mathrm{ReLU}(${T(f.z.h2)}) = 0 \\
${q("value", "\\hat y")} &= ${q("params", "w_1")}\,g_1 + ${q("params", "w_2")}\,g_2 + ${q("params", "e")} \approx ${T(f.yhat)} \\
${q("loss", "L")} &= (\hat y - ${q("data", "y")})^2 \approx (${T(f.yhat)} - ${tex(plain(f.y))})^2 \approx ${T(f.loss)}
\end{aligned}`
    case 1:
      return String.raw`${q("grad", dL("\\hat y"))} = 2(\hat y - y) \approx 2 \times (${T(f.yhat)} - ${tex(plain(f.y))}) \approx ${T(g.yhat)}`
    case 2:
      return String.raw`\begin{aligned}
${q("pgrad", dL("w_1"))} &= ${q("grad", dL("\\hat y"))} \cdot ${q("value", "g_1")} \approx ${T(g.yhat)} \times ${T(f.out.g1)} \approx ${T(g.params.w1)} \\
${q("pgrad", dL("w_2"))} &\approx ${T(g.yhat)} \times ${T(f.out.g2)} \approx ${T(g.params.w2)},\qquad ${q("pgrad", dL("e"))} = ${dL("\\hat y")} \approx ${T(g.yhat)} \\
${q("grad", dL("g_1"))} &= ${dL("\\hat y")} \cdot ${q("params", "w_1")} \approx ${T(g.yhat)} \times ${P2(p.w1)} \approx ${T(g.out.g1)} \\
${q("grad", dL("g_2"))} &\approx ${T(g.yhat)} \times ${P2(p.w2)} \approx ${T(g.out.g2)}
\end{aligned}`
    case 3:
      return String.raw`\begin{aligned}
${q("grad", dL("z_{g_1}"))} &= ${dL("g_1")} \cdot ${q("slope", "\\mathrm{ReLU}'(z_{g_1})")} = ${T(g.out.g1)} \times 1 = ${T(g.z.g1)} \\
${q("grad", dL("z_{g_2}"))} &= ${T(g.out.g2)} \times 1 = ${T(g.z.g2)}
\end{aligned}`
    case 4:
      return String.raw`\begin{aligned}
${q("pgrad", dL("v_{11}"))} &= ${q("grad", dL("z_{g_1}"))} \cdot ${q("value", "h_1")} = ${T(g.z.g1)} \times ${T(f.out.h1)} \approx ${T(g.params.v11)},\quad ${q("pgrad", dL("v_{21}"))} = ${T(g.z.g2)} \times ${T(f.out.h1)} \approx ${T(g.params.v21)} \\
${q("pgrad", dL("v_{12}"))} &= ${T(g.z.g1)} \times ${q("value", "h_2")} = ${T(g.z.g1)} \times 0 = 0,\quad ${q("pgrad", dL("v_{22}"))} = ${T(g.z.g2)} \times 0 = 0 \\
${q("grad", dL("h_1"))} &= ${dL("z_{g_1}")} \, ${q("params", "v_{11}")} + ${dL("z_{g_2}")} \, ${q("params", "v_{21}")} = ${T(g.z.g1)} \times ${T2(p.v11)} + ${P(g.z.g2)} \times ${T2(p.v21)} \approx ${T(g.out.h1)} \\
${q("grad", dL("h_2"))} &= ${T(g.z.g1)} \times ${T2(p.v12)} + ${P(g.z.g2)} \times ${T2(p.v22)} \approx ${T(g.out.h2)}
\end{aligned}`
    case 5:
      return String.raw`\begin{aligned}
${q("grad", dL("z_{h_1}"))} &= ${dL("h_1")} \cdot ${q("slope", "\\mathrm{ReLU}'(" + T(f.z.h1) + ")")} = ${T(g.out.h1)} \times 1 = ${T(g.z.h1)} \\
${q("grad", dL("z_{h_2}"))} &= ${dL("h_2")} \cdot ${q("slope", "\\mathrm{ReLU}'(" + T(f.z.h2) + ")")} = ${T(g.out.h2)} \times 0 = 0
\end{aligned}`
    case 6:
      return String.raw`\begin{aligned}
${q("pgrad", dL("a_1"))} &= ${q("grad", dL("z_{h_1}"))} \cdot ${q("data", "x")} = ${T(g.z.h1)} \times ${tex(plain(f.x))} = ${T(g.params.a1)},\qquad ${q("pgrad", dL("c_1"))} = ${T(g.z.h1)} \\
${q("pgrad", dL("a_2"))} &= ${q("grad", dL("z_{h_2}"))} \cdot x = 0,\qquad ${q("pgrad", dL("c_2"))} = 0
\end{aligned}`
    default:
      return String.raw`\begin{aligned}
${q("next", "a_1'")} &= ${q("params", "a_1")} - ${LR} \times ${q("pgrad", dL("a_1"))} \approx ${T2(p.a1)} - ${LR} \times ${P(g.params.a1)} \approx ${T(r.next.a1)} \quad(\text{其余 12 个同样}) \\
${q("next", "L'")} &\approx ${T(r.after.loss)} \quad (\text{走之前 } ${T(f.loss)})
\end{aligned}`
  }
}

// ── the code view: the loop that ran, and the op it called this step ────────
const LOOP_MARKS: CodeMark[] = [{ q: "grad", line: 3 }]
const OP_REGION: (null | { source: string; region: string; file: string; marks: CodeMark[]; highlight?: number[] })[] = [
  { source: backpropSource, region: "backprop-forward", file: "src/widgets/training/backprop.ts", marks: [{ q: "value", text: "z1" }, { q: "value", text: "z2" }, { q: "value", text: "yhat" }, { q: "loss", text: "loss" }, { q: "data", text: "x" }] },
  { source: opsSource, region: "mse-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "dp" }, { q: "value", text: "pred" }, { q: "data", text: "target" }] },
  { source: opsSource, region: "linear-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "dy" }, { q: "params", text: "W" }, { q: "value", text: "x" }, { q: "pgrad", line: 2 }, { q: "pgrad", text: "db" }] },
  { source: opsSource, region: "relu-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "dy" }, { q: "grad", text: "dx" }, { q: "slope", text: "x.data[i] > 0" }] },
  { source: opsSource, region: "linear-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "dy" }, { q: "params", text: "W" }, { q: "value", text: "x" }, { q: "pgrad", line: 2 }, { q: "pgrad", text: "db" }] },
  { source: opsSource, region: "relu-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "dy" }, { q: "grad", text: "dx" }, { q: "slope", text: "x.data[i] > 0" }] },
  // layer 1: x is the input, it needs no partial, so the first line does nothing here
  { source: opsSource, region: "linear-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "dy" }, { q: "data", text: "x" }, { q: "pgrad", line: 2 }, { q: "pgrad", text: "db" }], highlight: [2, 3, 4, 5] },
  { source: backpropSource, region: "backprop-step", file: "src/widgets/training/backprop.ts", marks: [{ q: "next", text: "flat" }, { q: "pgrad", text: "grads" }] },
]

function Code({ s }: { s: number }) {
  const op = OP_REGION[s]
  return (
    <div className="flex flex-col gap-3">
      {s >= 1 && s <= 6 && <CodeExcerpt source={tensorSource} region="backward" file="src/engine/tensor.ts" highlight={[3]} marks={LOOP_MARKS} />}
      {op && <CodeExcerpt source={op.source} region={op.region} file={op.file} marks={op.marks} highlight={op.highlight} />}
      {s === 7 && <CodeExcerpt source={optimSource} region="sgd-step" file="src/engine/optim.ts" marks={[{ q: "params", text: "params" }, { q: "pgrad", text: "grads" }]} />}
    </div>
  )
}

export function BackpropStepThrough() {
  const r = React.useMemo(run, [])
  const st = React.useMemo(() => steps(r), [r])
  return (
    <Lab
      title="一层一层往回推"
      hint="按「下一步」或方向键。从第 2 步起，偏导一层一层往下出现；把鼠标放在任何一栏的数字、公式、代码或图上，四栏里同一个量一起亮。"
      actions={
        <Source
          kind="live"
          detail={`网络和数字都是浏览器里用本课程的引擎当场算的：13 个参数由种子 ${SEED} 的随机数生成（−1.5 到 1.5 之间，保留两位小数），没有训练过。反向就是引擎的 Tensor.backward：这里把它的循环一圈一圈拆开，每圈调用一个算子的反向，算完和一次调完的结果逐位相同。代码栏就是跑的那几行。参数起始值保留两位，其余数四舍五入到三位（零直接写 0）；乘积按没舍入的数算，所以代入显示的数后用约等号，末位可能差 1。`}
        />
      }
    >
      <StepThrough
        steps={st}
        quantities={QUANTITIES}
        views={{
          picture: (s) => <Picture r={r} s={s} title={st[s].title} />,
          numbers: (s) => <Numbers r={r} s={s} />,
          formula: (s) => <MarkedTex block>{formula(r, s)}</MarkedTex>,
          code: (s) => <Code s={s} />,
        }}
      />
    </Lab>
  )
}
