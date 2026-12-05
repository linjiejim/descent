import * as React from "react"
import { CodeExcerpt, Lab, MarkedTex, Q, Source, StepThrough, trace, type CodeMark, type Quantities, type Step } from "@/lab"
import descentSource from "./descent.ts?raw"
import opsSource from "@/engine/ops.ts?raw"
import optimSource from "@/engine/optim.ts?raw"
import { DEMO_LR, LANDSCAPE, N, STARTS, XS, YS, engineStep, lossAt } from "./descent"
import { f3, fLoss, fLr, tex } from "./format"
import { Arrow, DATA_FRAME, DataPlot, LossMap, MAP_FRAME, contourPath, scales } from "./plots"

/*
 * 「一步是怎么走的」: one step of gradient descent on (w, b), from start A at the demo learning rate, taken apart into
 * five steps and shown four ways. All four panes read the numbers of one engineStep call (and one more at the new
 * point for the new loss); the code pane is the code that ran: the region in descent.ts plus the engine lines it
 * calls into.
 */

const QUANTITIES: Quantities = {
  data: { label: "数据 x, y", color: "blue" },
  params: { label: "参数 w, b", color: "purple" },
  yhat: { label: "预测 ŷ", color: "teal" },
  err: { label: "误差 ŷ − y", color: "red" },
  loss: { label: "损失 L", color: "orange" },
  grad: { label: "梯度", color: "amber" },
  lr: { label: "学习率 η", color: "pink" },
  next: { label: "新的 w, b", color: "green" },
}

const STEPS: Step[] = [
  { title: "用现在的 w、b 做预测", note: "每个点的预测是 w × x + b。起点 A 的直线往下斜，和数据的走向正好相反。", focus: ["params", "yhat"] },
  { title: "算误差和损失", note: `误差是预测减真值；损失是 ${N} 个误差平方的平均。`, focus: ["err", "loss"] },
  { title: "算梯度", note: "两个偏导：w 或 b 增大一点点，损失变多快。两个都是负的，所以这一步 w 和 b 都往大挪。", focus: ["grad"] },
  { title: "沿梯度的反方向走一步", note: "新参数 = 旧参数 − 学习率 × 梯度。注意箭头没有指向谷底，它和等高线垂直。", focus: ["next", "lr"] },
  { title: "在新的位置算损失", note: "同样的两行代码在新的 w、b 上再跑一遍：损失变小了。", focus: ["next", "loss"] },
]

/** Lines of the fit-step region each step is about (1-based within the excerpt). */
const DRIVER_LINES = [[3], [4], [1, 2, 5, 6, 7], [8], [3, 4]]

const DRIVER_MARKS: CodeMark[] = [
  { q: "yhat", text: "pred" },
  { q: "loss", text: "loss" },
  { q: "grad", text: "gw" },
  { q: "grad", text: "gb" },
  { q: "lr", text: "lr" },
  { q: "data", text: "X" },
  { q: "data", text: "YS" },
  { q: "params", text: "W" },
]

/** The engine lines each step calls into. */
const ENGINE: { source: string; region: string; file: string; marks: CodeMark[] }[][] = [
  [{ source: opsSource, region: "linear-forward", file: "src/engine/ops.ts", marks: [{ q: "yhat", text: "y" }, { q: "params", text: "W" }, { q: "params", text: "b" }, { q: "data", text: "x" }] }],
  [{ source: opsSource, region: "mse", file: "src/engine/ops.ts", marks: [{ q: "yhat", text: "pred" }, { q: "data", text: "target" }, { q: "loss", text: "loss" }] }],
  [
    { source: opsSource, region: "mse-backward", file: "src/engine/ops.ts", marks: [{ q: "yhat", text: "pred" }, { q: "data", text: "target" }] },
    { source: opsSource, region: "linear-backward", file: "src/engine/ops.ts", marks: [{ q: "grad", text: "db" }, { q: "params", text: "W" }] },
  ],
  [{ source: optimSource, region: "sgd-step", file: "src/engine/optim.ts", marks: [{ q: "params", text: "params" }, { q: "grad", text: "grads" }, { q: "lr", text: "lr" }] }],
  [],
]

type Trace = ReturnType<typeof engineStep>

function Picture({ step, r, after }: { step: number; r: Trace; after: Trace }) {
  const { sx, sy } = scales(MAP_FRAME)
  const x0 = sx(r.w)
  const y0 = sy(r.b)
  // the gradient's direction, drawn 0.8 units long (its true length, about 6 units, would leave the map)
  const gl = Math.hypot(r.gw, r.gb)
  const gx = sx(r.w + (0.8 * r.gw) / gl)
  const gy = sy(r.b + (0.8 * r.gb) / gl)
  const x1 = sx(r.nextW)
  const y1 = sy(r.nextB)
  const levelAt = (w: number, b: number) => lossAt(w, b) - LANDSCAPE.minLoss
  const data = scales(DATA_FRAME)
  const contour = (e: number, q: string) => <path data-q={q} d={contourPath(e)} fill="none" stroke={trace.loss} strokeWidth={1.25} strokeDasharray="4 3" />
  const lines = [{ w: r.w, b: r.b, color: trace.weights, q: "params" }]
  if (step >= 3) lines.push({ w: r.nextW, b: r.nextB, color: trace.good, q: "next" })
  return (
    <div className="flex flex-col gap-3">
      <DataPlot
        label={`数据点和直线 ŷ = ${f3(r.w)}x + ${f3(r.b)}${step >= 3 ? `，以及走一步之后的 ŷ = ${f3(r.nextW)}x + ${f3(r.nextB)}` : ""}`}
        lines={lines.map((l, i) => ({ ...l, dashed: i > 0 }))}
        residuals={step >= 1 && step < 4 ? { color: trace.error, q: "err" } : undefined}
      >
        {step < 3 &&
          XS.map((x, i) => <circle key={i} data-q="yhat" cx={data.sx(x)} cy={data.sy(r.pred[i])} r={3} fill="var(--background)" stroke={trace.second} strokeWidth={1.25} />)}
      </DataPlot>
      <LossMap label={`损失等高线上的起点 A (${f3(r.w)}, ${f3(r.b)})${step >= 3 ? `，走一步到 (${f3(r.nextW)}, ${f3(r.nextB)})` : ""}`}>
        {step >= 1 && contour(levelAt(r.w, r.b), "loss")}
        {step >= 4 && contour(levelAt(r.nextW, r.nextB), "loss")}
        {step === 2 && <Arrow x1={x0} y1={y0} x2={gx} y2={gy} color={trace.fourth} q="grad" />}
        {step === 2 && (
          <text data-q="grad" x={x0 - 10} y={y0 + 40} fontSize={12} fill="var(--muted-foreground)">
            梯度方向：上坡最陡
          </text>
        )}
        {step >= 3 && <Arrow x1={x0} y1={y0} x2={x1} y2={y1} color={trace.good} q="next" />}
        <circle data-q="params" cx={x0} cy={y0} r={4.5} fill={trace.weights} stroke={trace.weights} />
        <text data-q="params" x={x0 - 8} y={y0 - 8} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
          A
        </text>
        {step >= 3 && <circle data-q="next" cx={x1} cy={y1} r={4} fill={trace.good} stroke={trace.good} />}
        {step >= 1 && (
          <text data-q="loss" x={x0 + 8} y={y0 + 18} fontSize={12} fill="var(--muted-foreground)">
            L = {fLoss(r.loss)}
          </text>
        )}
        {step >= 4 && (
          <text data-q="loss" x={x1 + 8} y={y1 - 8} fontSize={12} fill="var(--muted-foreground)">
            L = {fLoss(after.loss)}
          </text>
        )}
      </LossMap>
    </div>
  )
}

function Numbers({ step, r, after }: { step: number; r: Trace; after: Trace }) {
  const dash = <span className="text-faint-foreground">—</span>
  return (
    <div className="flex flex-col gap-3 text-small">
      <table className="tabular w-full text-right">
        <thead className="text-caption text-faint-foreground">
          <tr>
            <th className="py-0.5 text-left font-normal">点</th>
            <th className="font-normal">x</th>
            <th className="font-normal">y</th>
            <th className="font-normal">ŷ</th>
            <th className="font-normal">ŷ − y</th>
          </tr>
        </thead>
        <tbody>
          {XS.map((x, i) => (
            <tr key={i} className="border-t">
              <td className="py-0.5 text-left text-muted-foreground">{i + 1}</td>
              <td>
                <Q q="data">{x.toFixed(2)}</Q>
              </td>
              <td>
                <Q q="data">{YS[i].toFixed(2)}</Q>
              </td>
              <td>
                <Q q="yhat">{f3(r.pred[i])}</Q>
              </td>
              <td>{step >= 1 ? <Q q="err">{f3(r.err[i])}</Q> : dash}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="tabular grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted-foreground">参数 w, b</dt>
        <dd>
          <Q q="params">
            {f3(r.w)}, {f3(r.b)}
          </Q>
        </dd>
        <dt className="text-muted-foreground">损失 L</dt>
        <dd>{step >= 1 ? <Q q="loss">{fLoss(r.loss)}</Q> : dash}</dd>
        <dt className="text-muted-foreground">∂L/∂w, ∂L/∂b</dt>
        <dd>
          {step >= 2 ? (
            <Q q="grad">
              {f3(r.gw)}, {f3(r.gb)}
            </Q>
          ) : (
            dash
          )}
        </dd>
        <dt className="text-muted-foreground">学习率 η</dt>
        <dd>
          <Q q="lr">{fLr(r.lr)}</Q>
        </dd>
        <dt className="text-muted-foreground">新的 w, b</dt>
        <dd>
          {step >= 3 ? (
            <Q q="next">
              {f3(r.nextW)}, {f3(r.nextB)}
            </Q>
          ) : (
            dash
          )}
        </dd>
        <dt className="text-muted-foreground">新的损失</dt>
        <dd>{step >= 4 ? <Q q="loss">{fLoss(after.loss)}</Q> : dash}</dd>
      </dl>
    </div>
  )
}

function formula(step: number, r: Trace, after: Trace): string {
  const n = N
  const T = (v: number) => tex(f3(v))
  const sumErrX = r.err.reduce((s, e, i) => s + e * XS[i], 0)
  const sumErr = r.err.reduce((s, e) => s + e, 0)
  const sumSq = r.err.reduce((s, e) => s + e * e, 0)
  switch (step) {
    case 0:
      return String.raw`\begin{aligned} \q{yhat}{\hat y_i} &= \q{params}{w}\,\q{data}{x_i} + \q{params}{b} \\ \q{yhat}{\hat y_1} &= (${T(r.w)}) \times ${XS[0].toFixed(2)} + ${T(r.b)} = ${T(r.pred[0])} \end{aligned}`
    case 1:
      return String.raw`\begin{aligned} \q{loss}{L} &= \frac{1}{n}\sum_{i=1}^{n} (\q{err}{\hat y_i - y_i})^2 \\ &= \tfrac{1}{${n}}\big((${T(r.err[0])})^2 + (${T(r.err[1])})^2 + \cdots\big) \\ &= \tfrac{1}{${n}} \times ${tex(f3(sumSq))} = ${tex(fLoss(r.loss))} \end{aligned}`
    case 2:
      return String.raw`\begin{aligned} \q{grad}{\frac{\partial L}{\partial w}} &= \frac{2}{n}\sum_i (\q{err}{\hat y_i - y_i})\,\q{data}{x_i} = \tfrac{2}{${n}} \times (${T(sumErrX)}) = ${T(r.gw)} \\ \q{grad}{\frac{\partial L}{\partial b}} &= \frac{2}{n}\sum_i (\q{err}{\hat y_i - y_i}) = \tfrac{2}{${n}} \times (${T(sumErr)}) = ${T(r.gb)} \end{aligned}`
    case 3:
      return String.raw`\begin{aligned} \q{next}{w'} &= \q{params}{w} - \q{lr}{\eta}\,\q{grad}{\tfrac{\partial L}{\partial w}} = ${T(r.w)} - ${fLr(r.lr)} \times (${T(r.gw)}) = ${T(r.nextW)} \\ \q{next}{b'} &= \q{params}{b} - \q{lr}{\eta}\,\q{grad}{\tfrac{\partial L}{\partial b}} = ${T(r.b)} - ${fLr(r.lr)} \times (${T(r.gb)}) = ${T(r.nextB)} \end{aligned}`
    default:
      return String.raw`\begin{aligned} \q{loss}{L'} &= \frac{1}{n}\sum_i (\q{next}{w'}\,\q{data}{x_i} + \q{next}{b'} - \q{data}{y_i})^2 \\ &= ${tex(fLoss(after.loss))} \quad (\text{走之前 } ${tex(fLoss(r.loss))}) \end{aligned}`
  }
}

function Code({ step }: { step: number }) {
  return (
    <div className="flex flex-col gap-3">
      <CodeExcerpt source={descentSource} region="fit-step" file="src/widgets/fit/descent.ts" highlight={DRIVER_LINES[step]} marks={DRIVER_MARKS} />
      {ENGINE[step].map((e) => (
        <CodeExcerpt key={e.region} source={e.source} region={e.region} file={e.file} marks={e.marks} />
      ))}
    </div>
  )
}

/** The numbers the lesson text quotes from this step-through. */
export function oneStep() {
  const r = engineStep(STARTS.A.w, STARTS.A.b, DEMO_LR)
  const after = engineStep(r.nextW, r.nextB, 0)
  return { r, after }
}

export function OneStepLab() {
  const { r, after } = React.useMemo(oneStep, [])
  return (
    <Lab
      title="一步是怎么走的"
      hint={`从起点 A 出发，学习率 ${fLr(DEMO_LR)}，走一步。按「下一步」或方向键；把鼠标放在任何一栏的数字、公式、代码或图上，四栏里同一个量一起亮。`}
      actions={<Source kind="live" detail="四栏的数字来自同一次引擎调用（descent.ts 的 engineStep：Linear、mse、backward、sgdStep），新的损失是在新的 w、b 上再调一次。代码栏就是这次运行的源码。" />}
    >
      <StepThrough
        steps={STEPS}
        quantities={QUANTITIES}
        views={{
          picture: (s) => <Picture step={s} r={r} after={after} />,
          numbers: (s) => <Numbers step={s} r={r} after={after} />,
          formula: (s) => <MarkedTex block>{formula(s, r, after)}</MarkedTex>,
          code: (s) => <Code step={s} />,
        }}
      />
    </Lab>
  )
}
