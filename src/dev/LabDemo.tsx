import * as React from "react"
import { Page } from "jim-learn/kit/ui"
import {
  Challenge,
  CodeExcerpt,
  Dated,
  DatedFactsContext,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  MarkedTex,
  Q,
  Readout,
  Recall,
  Replay,
  Source,
  SliderField,
  StepThrough,
  trace,
  type Quantities,
  type Step,
} from "@/lab"
import { FIXTURE_RECORDINGS } from "@/tests/fixtures/replay.fixture"
import { descend, gradientStep, type Point } from "./demo-step"
import stepSource from "./demo-step.ts?raw"

/*
 * /dev/lab, mounted only in development: every frame this course teaches with, each in a small real example.
 * For the course lead to review, and for lesson authors to copy from. Not built into the site.
 */

const POINTS: Point[] = [
  { x: 1, y: 2.2 },
  { x: 2, y: 3.8 },
  { x: 3, y: 6.3 },
]
const W0 = 0.5
const LR = 0.05

/** One formatter for every pane, so the numbers read the same everywhere. */
const f = (v: number) => (Math.abs(v) < 5e-4 ? "0.000" : v.toFixed(3))
const fh = (v: number) => f(v).replace("-", "−") // HTML text gets a real minus

// ---------- 1. step-through ----------

const QUANTITIES: Quantities = {
  data: { label: "数据 x, y", color: "blue" },
  w: { label: "参数 w", color: "purple" },
  yhat: { label: "预测 ŷ", color: "teal" },
  err: { label: "误差 ŷ − y", color: "red" },
  loss: { label: "损失 L", color: "orange" },
  grad: { label: "梯度 g", color: "amber" },
  lr: { label: "学习率 η", color: "pink" },
  next: { label: "新的 w", color: "green" },
}

const STEPS: Step[] = [
  { title: "用当前的 w 做预测", note: "每个点的预测是 w 乘以 x。w 现在是 0.5，预测都偏低。", focus: ["w", "yhat"] },
  { title: "算误差和损失", note: "误差是预测减真值；损失是误差平方的平均。", focus: ["err", "loss"] },
  { title: "算梯度", note: "梯度说的是 w 增大一点，损失怎么变。这里是负的：w 该变大。", focus: ["grad"] },
  { title: "沿梯度的反方向走一步", note: "新的 w 等于旧的 w 减去学习率乘梯度。损失随之下降。", focus: ["next", "lr"] },
]

/** The code pane's lines for each step (within the excerpt). */
const STEP_LINES = [[3], [4, 5], [6], [7]]

const CODE_MARKS = [
  { q: "w", text: "w" },
  { q: "yhat", text: "yhat" },
  { q: "err", text: "err" },
  { q: "loss", text: "loss" },
  { q: "grad", text: "grad" },
  { q: "lr", text: "lr" },
  { q: "next", text: "next" },
  { q: "data", text: "points" },
]

function Picture({ step, r, after }: { step: number; r: ReturnType<typeof gradientStep>; after: ReturnType<typeof gradientStep> }) {
  // x 0…3.5, y 0…7 → a 320 × 200 box with room for labels
  const W = 320
  const H = 200
  const L = 32
  const B = 24
  const sx = (x: number) => L + (x / 3.5) * (W - L - 8)
  const sy = (y: number) => H - B - (y / 7) * (H - B - 8)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full max-w-md" role="img" aria-label={`散点和直线 ŷ = ${f(W0)}·x${step >= 3 ? `，以及更新后的 ŷ = ${f(r.next)}·x` : ""}`}>
      <line x1={L} y1={sy(0)} x2={W - 8} y2={sy(0)} stroke="var(--border)" />
      <line x1={L} y1={sy(0)} x2={L} y2={8} stroke="var(--border)" />
      {[0, 1, 2, 3].map((x) => (
        <text key={x} x={sx(x)} y={H - 6} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {x}
        </text>
      ))}
      {[0, 2, 4, 6].map((y) => (
        <text key={y} x={L - 6} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {y}
        </text>
      ))}
      {/* the line the model is now */}
      <line data-q="w" x1={sx(0)} y1={sy(0)} x2={sx(3.5)} y2={sy(W0 * 3.5)} stroke={trace.weights} strokeWidth={1.5} />
      {step >= 3 && <line data-q="next" x1={sx(0)} y1={sy(0)} x2={sx(3.4)} y2={sy(r.next * 3.4)} stroke={trace.good} strokeWidth={1.5} strokeDasharray="5 4" />}
      {step >= 1 &&
        POINTS.map((p, i) => <line key={`e${i}`} data-q="err" x1={sx(p.x)} y1={sy(p.y)} x2={sx(p.x)} y2={sy(r.yhat[i])} stroke={trace.error} strokeWidth={1.5} />)}
      {POINTS.map((p, i) => (
        <circle key={`y${i}`} data-q="yhat" cx={sx(p.x)} cy={sy(r.yhat[i])} r={4} fill="var(--background)" stroke={trace.second} strokeWidth={1.5} />
      ))}
      {POINTS.map((p, i) => (
        <circle key={`p${i}`} data-q="data" cx={sx(p.x)} cy={sy(p.y)} r={4.5} fill={trace.data} stroke={trace.data} />
      ))}
      <text data-q="w" x={sx(1.5)} y={sy(W0 * 1.5) + 18} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
        w = {fh(W0)}
      </text>
      {step >= 3 && (
        <text data-q="next" x={sx(2.15)} y={sy(r.next * 2.15) - 10} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
          新 w = {fh(r.next)}，L = {fh(after.loss)}
        </text>
      )}
    </svg>
  )
}

function Numbers({ step, r, after }: { step: number; r: ReturnType<typeof gradientStep>; after: ReturnType<typeof gradientStep> }) {
  const dash = <span className="text-faint-foreground">—</span>
  return (
    <div className="flex flex-col gap-3 text-small">
      <table className="tabular w-full text-right">
        <thead className="text-caption text-faint-foreground">
          <tr>
            <th className="py-1 text-left font-normal">点</th>
            <th className="font-normal">x</th>
            <th className="font-normal">y</th>
            <th className="font-normal">ŷ</th>
            <th className="font-normal">ŷ − y</th>
          </tr>
        </thead>
        <tbody>
          {POINTS.map((p, i) => (
            <tr key={i} className="border-t">
              <td className="py-1 text-left text-muted-foreground">{i + 1}</td>
              <td>
                <Q q="data">{p.x}</Q>
              </td>
              <td>
                <Q q="data">{p.y}</Q>
              </td>
              <td>
                <Q q="yhat">{fh(r.yhat[i])}</Q>
              </td>
              <td>{step >= 1 ? <Q q="err">{fh(r.err[i])}</Q> : dash}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="tabular grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted-foreground">参数 w</dt>
        <dd>
          <Q q="w">{fh(W0)}</Q>
        </dd>
        <dt className="text-muted-foreground">损失 L</dt>
        <dd>{step >= 1 ? <Q q="loss">{fh(r.loss)}</Q> : dash}</dd>
        <dt className="text-muted-foreground">梯度 g</dt>
        <dd>{step >= 2 ? <Q q="grad">{fh(r.grad)}</Q> : dash}</dd>
        <dt className="text-muted-foreground">学习率 η</dt>
        <dd>
          <Q q="lr">{fh(LR)}</Q>
        </dd>
        <dt className="text-muted-foreground">新的 w</dt>
        <dd>
          {step >= 3 ? (
            <>
              <Q q="next">{fh(r.next)}</Q>
              <span className="ml-2 text-muted-foreground">（损失变成 {fh(after.loss)}）</span>
            </>
          ) : (
            dash
          )}
        </dd>
      </dl>
    </div>
  )
}

function formula(step: number, r: ReturnType<typeof gradientStep>): string {
  const sum = r.err.reduce((s, e, i) => s + e * POINTS[i].x, 0)
  switch (step) {
    case 0:
      return String.raw`\begin{aligned} \q{yhat}{\hat y_i} &= \q{w}{w}\,\q{data}{x_i} \\ &= ${f(W0)} \times (1, 2, 3) \\ &= (${r.yhat.map(f).join(",\\ ")}) \end{aligned}`
    case 1:
      return String.raw`\begin{aligned} \q{loss}{L} &= \frac{1}{n}\sum_i (\q{err}{\hat y_i - y_i})^2 \\ &= \tfrac{1}{3}\big(${r.err.map((e) => `(${f(e)})^2`).join(" + ")}\big) \\ &= ${f(r.loss)} \end{aligned}`
    case 2:
      return String.raw`\begin{aligned} \q{grad}{g} &= \frac{2}{n}\sum_i (\q{err}{\hat y_i - y_i})\,\q{data}{x_i} \\ &= \tfrac{2}{3} \times (${f(sum)}) \\ &= ${f(r.grad)} \end{aligned}`
    default:
      return String.raw`\begin{aligned} \q{next}{w'} &= \q{w}{w} - \q{lr}{\eta}\,\q{grad}{g} \\ &= ${f(W0)} - ${f(LR)} \times (${f(r.grad)}) \\ &= ${f(r.next)} \end{aligned}`
  }
}

function StepDemo() {
  const r = React.useMemo(() => gradientStep(POINTS, W0, LR), [])
  const after = React.useMemo(() => gradientStep(POINTS, r.next, LR), [r])
  return (
    <Lab title="一步梯度下降" actions={<Source kind="live" detail="四栏的数字都来自同一次 gradientStep 调用，代码栏就是这次运行的源码。" />}>
      <StepThrough
        steps={STEPS}
        quantities={QUANTITIES}
        views={{
          picture: (s) => <Picture step={s} r={r} after={after} />,
          numbers: (s) => <Numbers step={s} r={r} after={after} />,
          formula: (s) => <MarkedTex block>{formula(s, r)}</MarkedTex>,
          code: (s) => <CodeExcerpt source={stepSource} region="step" file="src/dev/demo-step.ts" highlight={STEP_LINES[s]} marks={CODE_MARKS} />,
        }}
      />
    </Lab>
  )
}

// ---------- 2. challenge ----------

const DIVERGE = 1e6

function ChallengeDemo() {
  const [lr, setLr] = React.useState(0.02)
  const [steps, setSteps] = React.useState(10)
  const run = React.useMemo(() => descend(POINTS, 0, lr, steps), [lr, steps])
  // diverging: each step lands higher than the one before; past DIVERGE the number stops meaning anything
  const growing = !(run.loss <= run.losses[0])
  const diverged = !Number.isFinite(run.loss) || run.loss > DIVERGE
  const loss = diverged ? "发散" : fh(run.loss)
  const reset = () => {
    setLr(0.02)
    setSteps(10)
  }
  return (
    <Lab title="把损失降下来" hint="从 w = 0 出发，调学习率和步数。" onReset={reset} actions={<Source kind="live" />}>
      <LabControls>
        <SliderField label="学习率 η" value={lr} onChange={setLr} min={0.01} max={0.3} step={0.01} format={(v) => v.toFixed(2)} color={trace.loss} />
        <SliderField label="步数" value={steps} onChange={setSteps} min={1} max={60} step={1} format={(v) => `${v} 步`} />
      </LabControls>
      <LabReadouts>
        <Readout label="最后的损失" value={loss} color={trace.loss} />
        <Readout label="最后的 w" value={diverged ? "发散" : fh(run.w)} color={trace.weights} />
      </LabReadouts>
      <LabNote tone={growing ? "bad" : run.loss < 0.1 ? "good" : "neutral"}>
        {growing ? `学习率 ${lr.toFixed(2)}：每一步都越过谷底，损失越来越大。` : `走了 ${steps} 步，损失 ${loss}。`}
      </LabNote>
      <Challenge
        id="dev/lab:descend"
        onRestart={reset}
        goals={[
          { id: "under-30", text: "30 步以内把损失降到 0.1 以下", met: steps <= 30 && run.loss < 0.1, status: `现在 ${loss}，${steps} 步`, hint: "学习率太小，30 步走不到谷底。试试 0.05 以上。" },
          { id: "in-3", text: "只用 3 步把损失降到 0.1 以下", met: steps <= 3 && run.loss < 0.1, status: `现在 ${loss}，${steps} 步`, hint: "这个损失是一个碗。学习率恰好合适时，一步就能落到碗底附近。" },
          { id: "diverge", text: "找一个让训练发散的学习率", met: growing, hint: "学习率超过某个值，每一步都会跳到谷底另一边更高的地方。" },
        ]}
      />
    </Lab>
  )
}

// ---------- 3. replay ----------

function ReplayDemo() {
  return (
    <Lab title="查天气的 Agent" actions={<Source kind="illustrative" detail="这是手写的测试夹具（src/tests/fixtures），文字和 token 数都是编的，只为演示回放框。" />}>
      <Replay recordings={FIXTURE_RECORDINGS} />
    </Lab>
  )
}

// ---------- 4. the small parts ----------

const DEMO_FACTS = {
  "demo-window": { value: "12.8 万 tokens", asOf: "2026-11", source: "https://example.com/model-card", note: "演示用的假条目，不在登记表里。" },
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="mb-3 text-heading font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export default function LabDemo() {
  return (
    <Page width="narrow">
      <h1 className="text-display font-semibold">课堂外框演示</h1>
      <p className="mt-2 mb-10 text-small text-muted-foreground">只在开发环境挂载。每个组件一个小而真实的例子，用法见 docs/AUTHORING.md 的「舞台组件」。</p>
      <div className="lesson">
        <Section title="单步推演 StepThrough">
          <p>按「下一步」或左右方向键。把鼠标放在任何一栏的数字、公式项、代码或图上，四栏里同一个量一起标出；点一下或点上面的量可以固定。</p>
          <StepDemo />
        </Section>
        <Section title="闯关 Challenge">
          <ChallengeDemo />
        </Section>
        <Section title="记录回放 Replay">
          <ReplayDemo />
        </Section>
        <Section title="数值来源 Source">
          <p className="not-prose flex flex-wrap gap-2">
            <Source kind="live" />
            <Source kind="precomputed" detail="示例：某模型，脚本 scripts/data/…，种子 42。" />
            <Source kind="recorded" detail="示例：模型名，录制于 2026-12-01。" />
            <Source kind="illustrative" detail="示例：三个点是手工挑的。" />
          </p>
        </Section>
        <Section title="回想 Recall">
          <Recall
            from="start/play"
            question="梯度下降每一步往哪个方向走？"
            options={["损失上升最快的方向", "损失下降最快的方向", "随机的方向"]}
            answer={1}
            explain="梯度指向上升最快的方向，反过来走，损失下降得最快。"
          />
        </Section>
        <Section title="会过期的数字 Dated">
          <DatedFactsContext.Provider value={DEMO_FACTS}>
            <p>
              某个模型的上下文窗口是 <Dated id="demo-window" />。没登记的 id 会这样显示：<Dated id="no-such-fact" />。
            </p>
          </DatedFactsContext.Provider>
        </Section>
      </div>
    </Page>
  )
}
