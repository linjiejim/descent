import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { CodeExcerpt, Lab, LabControls, MarkedTex, Q, Source, StepThrough, trace, type Quantities, type Step } from "@/lab"
import headSource from "@/engine/attention-head.ts?raw"
import taskSource from "./qkv-task.ts?raw"
import { NAMES, answerOf, runModel, tokensOf, type Example, type Run } from "./qkv-task"
import { STATS, THREE, TRAINING } from "./qkv-weights"
import { ExamplePicker, FIRST, fmt, tex, useExample, vecHtml, vecTex } from "./qkv-shared"

/*
 * Experiment 1 of attention/qkv: one attention step of the trained model, five steps, four views. Every number in
 * every view comes from one runModel call (the engine's attentionHead plus the readout); the code view shows those
 * very lines. The learner can change the question, the digits and the order at any step; numbers that changed with
 * the last edit are set in bold.
 */

const QUANTITIES: Quantities = {
  q: { label: "查询 q", color: "blue" },
  k: { label: "键 k", color: "purple" },
  v: { label: "值 v", color: "green" },
  score: { label: "打分 q·k", color: "orange" },
  weight: { label: "权重 w", color: "amber" },
  out: { label: "输出 o", color: "teal" },
  pred: { label: "预测", color: "pink" },
}

const STEPS: Step[] = [
  { title: "每个位置算出 q、k、v", note: "五个位置的向量各乘三个学出来的矩阵。最后一个位置是提问，接下来只用它的查询。", focus: ["q", "k", "v"] },
  { title: "提问的 q 和每个 k 做点积", note: "点积大，说明这个位置的键和提问的查询对得上。", focus: ["score"] },
  { title: "除以 √dₖ，过 softmax", note: `打分除以 √${TRAINING.dk}（这个模型的 dₖ = ${TRAINING.dk}），再过 softmax，变成一组加起来等于 1 的权重。`, focus: ["weight"] },
  { title: "按权重把 v 加起来", note: "输出是各位置的值的加权平均。权重几乎都在一个位置上，输出就几乎等于它的值。", focus: ["out"] },
  { title: "从输出得出预测", note: "读出层（一层线性层）把输出变成十个数字各自的分数，过 softmax，取最大的那个。", focus: ["pred"] },
]

/** Lines of the attention-head region each step is about (1-based within the excerpt). */
// 1–3 q k v, 4 d_k, 5 the dot products, 6 ÷ √d_k, 7 softmax, 8–9 the weighted sum
const HEAD_LINES = [[1, 2, 3], [5], [6, 7], [8, 9]]
const HEAD_MARKS = [
  { q: "q", line: 1 },
  { q: "k", line: 2 },
  { q: "v", line: 3 },
  { q: "score", line: 5 },
  { q: "weight", line: 7 },
  { q: "out", line: 9 },
]
const READOUT_MARKS = [{ q: "out", text: "out" }, { q: "pred", line: 3 }]

interface Shown {
  run: Run
  dots: number[]
  tokens: string[]
  target: number
  answer: number
}

function compute(ex: Example): Shown {
  const run = runModel(THREE, ex)
  return {
    run,
    dots: run.head.dots,
    tokens: tokensOf(ex),
    target: ex.entries.findIndex((e) => e.name === ex.ask),
    answer: answerOf(ex),
  }
}

/** A number (or vector) that is bold when it differs from what the last edit showed. */
function N({ q, text, was, className }: { q?: string; text: string; was?: string; className?: string }) {
  const changed = was !== undefined && was !== text
  const body = <span className={cn("tabular", changed && "font-semibold text-foreground", className)}>{text}</span>
  return q ? <Q q={q}>{body}</Q> : body
}

// ---------- the picture ----------

// narrow enough that the picture is drawn at full size (12 px text stays 12 px) in a half-width pane
const PW = 300
const ROW = 34
const TOP = 30
const X = { token: 4, q: 54, k: 126, v: 206, out: 244 }

function Picture({ step, s }: { step: number; s: Shown }) {
  const { head, pred } = s.run
  const n = s.tokens.length
  const H = TOP + n * ROW + 4
  const y = (j: number) => TOP + j * ROW + ROW / 2
  const t = n - 1
  const outY = y(Math.floor(n / 2) - 0.5)
  const right = pred === s.answer
  return (
    <svg viewBox={`0 0 ${PW} ${H}`} className="block h-auto w-full max-w-md" role="img" aria-label={pictureLabel(step, s)}>
      {[
        ["键 k", X.k],
        ["值 v", X.v],
      ].map(([label, x]) => (
        <text key={label} x={x} y={16} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {label}
        </text>
      ))}
      {step >= 3 && (
        <text x={X.out + 25} y={16} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          输出
        </text>
      )}
      {/* the query's lines to every key: scores, then (thickness) weights */}
      {step >= 1 && (
        <g data-q={step === 1 ? "score" : "weight"}>
          {head.k.map((_, j) => (
            <line
              key={j}
              x1={X.q + 6}
              y1={y(t)}
              x2={X.k - 6}
              y2={y(j)}
              stroke="var(--muted-foreground)"
              strokeWidth={step === 1 ? 1 : 0.75 + 6 * head.weights[j]}
              strokeOpacity={step === 1 ? 0.6 : 0.25 + 0.75 * head.weights[j]}
            />
          ))}
        </g>
      )}
      {/* the values flowing into the output, thick where the weight is */}
      {step >= 3 && (
        <g data-q="weight">
          {head.v.map((_, j) => (
            <line key={j} x1={X.v + 6} y1={y(j)} x2={X.out} y2={outY} stroke="var(--muted-foreground)" strokeWidth={0.75 + 6 * head.weights[j]} strokeOpacity={0.25 + 0.75 * head.weights[j]} />
          ))}
        </g>
      )}
      {s.tokens.map((tok, j) => (
        <g key={j}>
          <text x={X.token} y={y(j) + 4} fontSize={13} fill={j === s.target ? "var(--foreground)" : "var(--muted-foreground)"} fontWeight={j === s.target || j === t ? 600 : 400}>
            {tok}
          </text>
          <circle data-q="k" cx={X.k} cy={y(j)} r={5} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <circle data-q="v" cx={X.v} cy={y(j)} r={5} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          {step === 1 && (
            <text data-q="score" x={X.k + 12} y={y(j) + 4} fontSize={12} fill="var(--muted-foreground)" className="tabular">
              {fmt(s.dots[j])}
            </text>
          )}
          {step >= 2 && (
            <text data-q="weight" x={X.k + 12} y={y(j) + 4} fontSize={12} fill={head.weights[j] > 0.5 ? "var(--foreground)" : "var(--faint-foreground)"} className="tabular">
              {fmt(head.weights[j])}
            </text>
          )}
        </g>
      ))}
      {/* the query: the question's own position */}
      <circle data-q="q" cx={X.q} cy={y(t)} r={5} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.25} />
      <text data-q="q" x={X.q} y={y(t) - 10} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
        q
      </text>
      {step >= 3 && (
        <g data-q="out">
          <rect x={X.out} y={outY - 13} width={50} height={26} rx={4} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <text x={X.out + 25} y={outY + 4} textAnchor="middle" fontSize={13} fill="var(--foreground)">
            o
          </text>
        </g>
      )}
      {step >= 4 && (
        <text data-q="pred" x={X.out + 25} y={outY + 34} textAnchor="middle" fontSize={13} fontWeight={600} fill={right ? "var(--foreground)" : trace.error}>
          预测 {pred}
        </text>
      )}
    </svg>
  )
}

function pictureLabel(step: number, s: Shown): string {
  const w = s.run.head.weights
  const base = `五个位置 ${s.tokens.join("、")}，提问位置的查询连向每个位置的键`
  if (step < 2) return base
  return `${base}；权重 ${s.tokens.map((t, j) => `${t} ${fmt(w[j])}`).join("，")}${step >= 4 ? `；预测 ${s.run.pred}` : ""}`
}

// ---------- the numbers ----------

function Numbers({ step, s, was }: { step: number; s: Shown; was: Shown | null }) {
  const { head } = s.run
  const t = s.tokens.length - 1
  const w = was?.run.head
  const head2 = (cols: string[]) => (
    <thead className="text-caption text-faint-foreground">
      <tr>
        {cols.map((c, i) => (
          <th key={c} className={cn("py-1 font-normal", i === 0 ? "text-left" : "text-right")}>
            {c}
          </th>
        ))}
      </tr>
    </thead>
  )
  const tok = (j: number) => <td className={cn("py-1 pr-2 text-left whitespace-nowrap", j === s.target ? "font-medium text-foreground" : "text-muted-foreground")}>{s.tokens[j]}</td>
  const sq = Math.sqrt(head.q[t].length)
  return (
    <div className="flex flex-col gap-2 text-small">
      {step === 0 && (
        <>
          <p>
            提问位置的查询 q = <N q="q" text={vecHtml(head.q[t])} was={w && vecHtml(w.q[t])} />
          </p>
          <table className="tabular w-full text-right">
            {head2(["位置", "键 k 和值 v"])}
            <tbody>
              {s.tokens.map((_, j) => (
                <tr key={j} className="border-t">
                  {tok(j)}
                  <td className="py-1 pl-2">
                    <div>
                      <span className="mr-1.5 text-faint-foreground">k</span>
                      <N q="k" text={vecHtml(head.k[j])} was={w && vecHtml(w.k[j])} />
                    </div>
                    <div>
                      <span className="mr-1.5 text-faint-foreground">v</span>
                      <N q="v" text={vecHtml(head.v[j])} was={w && vecHtml(w.v[j])} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-caption text-muted-foreground">每个位置都算了 q，这一步只用得到提问位置的；条目的 q 也在，只是用不上。</p>
        </>
      )}
      {(step === 1 || step === 2) && (
        <table className="tabular w-full text-right">
          {head2(step === 1 ? ["位置", "键 k", "打分 q·k"] : ["位置", "q·k", `÷ √${TRAINING.dk}`, "权重 w"])}
          <tbody>
            {s.tokens.map((_, j) => (
              <tr key={j} className="border-t">
                {tok(j)}
                {step === 1 && (
                  <td className="pl-2">
                    <N q="k" text={vecHtml(head.k[j])} was={was ? vecHtml(was.run.head.k[j]) : undefined} />
                  </td>
                )}
                <td className="pl-2">
                  <N q="score" text={fmt(s.dots[j])} was={was ? fmt(was.dots[j]) : undefined} />
                </td>
                {step === 2 && (
                  <>
                    <td className="pl-2">
                      <N text={fmt(head.scores[j])} was={w && fmt(w.scores[j])} />
                    </td>
                    <td className="pl-2">
                      <N q="weight" text={fmt(head.weights[j])} was={w && fmt(w.weights[j])} />
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {step === 2 && (
        <p className="text-caption text-muted-foreground">
          √{TRAINING.dk} ≈ {fmt(sq)}。权重加起来等于 1。
        </p>
      )}
      {step === 3 && (
        <>
          <table className="tabular w-full text-right">
            {head2(["位置", "权重 w", "值 v"])}
            <tbody>
              {s.tokens.map((_, j) => (
                <tr key={j} className="border-t">
                  {tok(j)}
                  <td className="pl-2">
                    <N q="weight" text={fmt(head.weights[j])} was={w && fmt(w.weights[j])} />
                  </td>
                  <td className="pl-2">
                    <N q="v" text={vecHtml(head.v[j])} was={w && vecHtml(w.v[j])} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            输出 o = <N q="out" text={vecHtml(head.out)} was={w && vecHtml(w.out)} />
          </p>
        </>
      )}
      {step === 4 && <Prediction s={s} was={was} />}
    </div>
  )
}

function Prediction({ s, was }: { s: Shown; was: Shown | null }) {
  const { probs, pred, head } = s.run
  const top = probs
    .map((p, d) => ({ p, d }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 3)
  return (
    <>
      <p>
        输出 o = <N q="out" text={vecHtml(head.out)} was={was ? vecHtml(was.run.head.out) : undefined} />
      </p>
      <table className="tabular w-full text-right">
        <thead className="text-caption text-faint-foreground">
          <tr>
            <th className="py-1 text-left font-normal">数字</th>
            <th className="py-1 font-normal">概率（最高的三个）</th>
          </tr>
        </thead>
        <tbody>
          {top.map(({ p, d }) => (
            <tr key={d} className="border-t">
              <td className="py-1 text-left">{d}</td>
              <td>{d === pred ? <N q="pred" text={fmt(p)} /> : <N text={fmt(p)} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        预测 <N q="pred" text={String(pred)} was={was ? String(was.run.pred) : undefined} />，正确答案 {s.answer}
        {pred === s.answer ? "，对了。" : "，错了。"}
      </p>
    </>
  )
}

// ---------- the formula ----------

const GENERAL = String.raw`\mathrm{Attention}(Q,K,V) = \q{weight}{\mathrm{softmax}\Big(\frac{\q{score}{QK^{\top}}}{\sqrt{d_k}}\Big)}\,\q{v}{V}`

function formula(step: number, s: Shown, ask: string): string {
  const { head, probs, pred } = s.run
  const t = s.tokens.length - 1
  const j = s.target
  const name = `\\text{${s.tokens[j]}}`
  const q = head.q[t]
  const k = head.k[j]
  const lines = [GENERAL]
  switch (step) {
    case 0:
      lines.push(String.raw`\q{q}{q_i} = x_i W^Q,\quad \q{k}{k_i} = x_i W^K,\quad \q{v}{v_i} = x_i W^V`)
      lines.push(String.raw`\q{q}{q_{\text{问${ask}}}} = ${vecTex(q)}`)
      break
    case 1: {
      // two products per line, so the sum fits a phone
      const terms = q.map((qi, i) => `(${tex(qi)})(${tex(k[i])})`)
      const rows = Array.from({ length: Math.ceil(terms.length / 2) }, (_, r) => terms.slice(2 * r, 2 * r + 2).join(" + "))
      lines.push(
        String.raw`\begin{aligned} \q{score}{s_j} &= q \cdot k_j \\ \q{score}{s_{${name}}} &= ${rows.join(String.raw` \\ &\quad + `)} \\ &= ${tex(s.dots[j])} \end{aligned}`,
      )
      break
    }
    case 2:
      lines.push(
        String.raw`\begin{aligned} \q{weight}{w_j} &= \frac{e^{s_j/\sqrt{d_k}}}{\sum_m e^{s_m/\sqrt{d_k}}} \\ \q{score}{s_{${name}}}/\sqrt{${TRAINING.dk}} &= ${tex(s.dots[j])}/${tex(Math.sqrt(TRAINING.dk))} = ${tex(head.scores[j])} \\ \q{weight}{w_{${name}}} &= \frac{e^{${tex(head.scores[j])}}}{\sum_m e^{s_m/\sqrt{${TRAINING.dk}}}} = ${tex(head.weights[j])} \end{aligned}`,
      )
      break
    case 3: {
      const order = head.weights.map((w, i) => ({ w, i })).sort((a, b) => b.w - a.w)
      const [a, b] = order
      lines.push(
        String.raw`\begin{aligned} \q{out}{o} &= \sum_j \q{weight}{w_j}\,\q{v}{v_j} \\ &= ${tex(a.w)}\,${vecTex(head.v[a.i])} \\ &\quad + ${tex(b.w)}\,${vecTex(head.v[b.i])} + \cdots \\ &= ${vecTex(head.out)} \end{aligned}`,
      )
      break
    }
    default:
      lines.push(
        String.raw`\begin{aligned} p &= \mathrm{softmax}\big(\text{读出层}(\q{out}{o})\big) \\ \q{pred}{p_{${pred}}} &= ${tex(probs[pred])} \;\Rightarrow\; \text{预测 } ${pred} \end{aligned}`,
      )
  }
  return lines.join(String.raw` \\[6pt] `)
}

// ---------- the frame ----------

export function QkvStepThrough() {
  const state = useExample()
  const shown = React.useMemo(() => compute(state.ex), [state.ex])
  // what the last edit showed, to set the numbers that changed in bold
  const [hist, setHist] = React.useState<{ cur: Shown; prev: Shown | null }>({ cur: shown, prev: null })
  if (hist.cur !== shown) setHist({ cur: shown, prev: hist.cur })
  const was = hist.prev
  const ask = NAMES[state.ex.ask]
  const changedNote = was ? "加粗的数字是刚才那次改动后变了的。" : null

  return (
    <Lab
      title="一次注意力是怎么算的"
      hint="一步步按。任何一步都可以换提问、改条目的数字或顺序，看哪些数变了。"
      onReset={() => {
        state.reset()
        setHist({ cur: compute(FIRST), prev: null })
      }}
      actions={
        <Source
          kind="live"
          detail={
            <>
              模型是为这节课训练的单头注意力，{STATS.three.params} 个参数，用本课程的引擎离线训练（scripts/data/attention/train-qkv.ts，种子 {TRAINING.seed}，{TRAINING.steps} 步）。前向计算在你的浏览器里现场算：四栏的数字都出自同一次 runModel 调用，代码栏就是它跑的那几行。向量显示到两位小数，计算用的是完整精度，所以拿显示的数手算会差一点。
            </>
          }
        />
      }
    >
      <LabControls columns={2}>
        <ExamplePicker state={state} edit />
      </LabControls>
      <StepThrough
        steps={STEPS}
        quantities={QUANTITIES}
        label="一次注意力的单步推演"
        views={{
          picture: (step) => <Picture step={step} s={shown} />,
          numbers: (step) => (
            <>
              <Numbers step={step} s={shown} was={was} />
              {changedNote && <p className="mt-2 text-caption text-muted-foreground">{changedNote}</p>}
            </>
          ),
          formula: (step) => <MarkedTex block>{formula(step, shown, ask)}</MarkedTex>,
          code: (step) =>
            step < 4 ? (
              <CodeExcerpt source={headSource} region="attention-head" file="src/engine/attention-head.ts" highlight={HEAD_LINES[step]} marks={HEAD_MARKS} />
            ) : (
              <CodeExcerpt source={taskSource} region="qkv-readout" file="src/widgets/attention/qkv-task.ts" highlight={[1, 2, 3]} marks={READOUT_MARKS} />
            ),
        }}
      />
    </Lab>
  )
}
