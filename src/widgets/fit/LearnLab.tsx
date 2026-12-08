import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, Source, SwitchField, useFrame } from "@/lab"
import { N } from "./descent"
import { f3 } from "./format"
import { DATASETS, DATA_ORDER, LEARN, PROBE_X, RUNS, START, predict, type DataId, type Line } from "./model"
import { MODEL_COLOR, ModelPlot } from "./ModelPlot"

/*
 * 「让机器自己拧」: the same line, its knobs turned by the engine's gradient descent from start A, step by step, on
 * one of three sets of twelve points. Watch which numbers move: only w and b; the points stay, the formula stays.
 * 「拿走这些点」 is a simulation: the switch hides the points and stops learning (the data and the precomputed runs
 * are still there, and switching it off brings the same points back). The model still answers x = 2 with the same
 * number, because a prediction needs only x, the formula and the two numbers; 「回到起点」 puts the knobs back at A,
 * and the prediction goes with them. Points sloping down learn other numbers; curved points cannot be fitted by any
 * line. The steps are all worked out when the page loads (model.ts, RUNS) and replayed at 50 a second, so this shows
 * exactly what the film shows.
 */

/** Steps a second while learning: the 200 steps take four seconds. */
export const STEPS_PER_SECOND = 50

const DATA_OPTIONS = DATA_ORDER.map((id) => ({ value: id, label: DATASETS[id].label }))

export interface LearnState {
  data: DataId
  step: number
  deleted: boolean
}

/** The plain-words state. Exported for the tests. */
export function learnNote({ data, step, deleted }: LearnState): { tone: "neutral" | "good" | "warn"; text: string } {
  const run = RUNS[data]
  const now = run[step]
  const ask = `x = ${PROBE_X} 时的预测`
  if (deleted && step === 0) return { tone: "warn", text: `点拿走了（模拟），学不了：学习要靠这些点来拧旋钮。现在旋钮在起点 A，${ask}是 ${f3(predict(now, PROBE_X))}：算预测只用 x、式子和 w、b，w、b 回到了起点，预测跟着回到了起点。` }
  if (deleted) return { tone: "neutral", text: `点拿走了（模拟），模型照样给出预测：${ask}还是 ${f3(predict(now, PROBE_X))}。算预测只用 x、式子 ŷ = w·x + b 和 w、b 两个数；没有点，就没法再往下学。` }
  if (step === 0) return { tone: "neutral", text: `还没学：旋钮在起点 A，w = ${f3(START.w)}、b = ${f3(START.b)}。按「开始学习」，盯住哪些数在变、哪些不变。` }
  if (step < LEARN.steps) return { tone: "neutral", text: `学到第 ${step} 步：w 和 b 在一步步变；点一个没动，式子还是 ŷ = w·x + b。` }
  const end = `学完了，${LEARN.steps} 步。w 从 ${f3(START.w)} 变成 ${f3(now.w)}，b 从 ${f3(START.b)} 变成 ${f3(now.b)}；点没动，式子没变。`
  if (data === "curve") return { tone: "warn", text: `${end}可直线还是直的：这组点是弯的，ŷ = w·x + b 怎么拧都贴不上它们。` }
  if (data === "down") return { tone: "good", text: `${end}同一个式子，从往下斜的点学出来的是另外两个数，w 是负的。` }
  return { tone: "good", text: `${end}这个模型学到的全部，就是这两个数。` }
}

/** w and b over the steps: the knobs turning by themselves. */
function KnobTrace({ run, step }: { run: Line[]; step: number }) {
  const pts = run.slice(0, step + 1)
  const now = run[step]
  return (
    <Plot
      height={190}
      ariaLabel={`w 和 b 随学习的步数变化：第 ${step} 步，w ${f3(now.w)}，b ${f3(now.b)}`}
      x={{ min: 0, max: LEARN.steps, label: "学习的步数", ticks: [0, 50, 100, 150, 200], format: (v) => String(v) }}
      y={{ min: -2, max: 5, label: "旋钮的值", ticks: [-2, -1, 0, 1, 2, 3, 4, 5], format: (v) => String(v).replace("-", "−") }}
      series={[
        { points: pts.map((p, k) => [k, p.w] as const), color: MODEL_COLOR.line, label: "w" },
        { points: pts.map((p, k) => [k, p.b] as const), color: MODEL_COLOR.line, dashed: true, label: "b" },
      ]}
      markers={[
        { x: step, y: now.w, color: MODEL_COLOR.line },
        { x: step, y: now.b, color: MODEL_COLOR.line },
      ]}
    />
  )
}

export function LearnLab() {
  const [data, setData] = React.useState<DataId>("main")
  const [step, setStep] = React.useState(0)
  const [playing, setPlaying] = React.useState(false)
  const [deleted, setDeleted] = React.useState(false)
  const acc = React.useRef(0)
  const stepRef = React.useRef(0)
  stepRef.current = step

  useFrame((dt) => {
    acc.current += dt * STEPS_PER_SECOND
    const n = Math.floor(acc.current)
    if (n < 1) return
    acc.current -= n
    const next = Math.min(LEARN.steps, stepRef.current + n)
    stepRef.current = next
    setStep(next)
    if (next >= LEARN.steps) setPlaying(false)
  }, playing)

  const restart = (d: DataId = data) => {
    setPlaying(false)
    setStep(0)
    acc.current = 0
    setData(d)
  }
  const resetAll = () => {
    restart("main")
    setDeleted(false)
  }

  const run = RUNS[data]
  const now = run[step]
  const yhat = predict(now, PROBE_X)
  const n = learnNote({ data, step, deleted })
  const done = step >= LEARN.steps

  return (
    <Lab
      title="让机器自己拧"
      hint="按「开始学习」，看旋钮自己转；再换一批点，或者把点拿走。"
      onReset={resetAll}
      actions={
        <Source
          kind="live"
          detail={`页面载入时，你的浏览器先用课程引擎把三组点各 ${LEARN.steps} 步都算好，按键只是按每秒 ${STEPS_PER_SECOND} 步回放。每一步做四件事（后面两节讲）：按 ŷ = w·x + b 算预测，把预测和点差多少合成一个数，算出往哪边拧，把 w、b 各拧一下；引擎里依次叫 Linear、mse、backward、sgdStep。学习率是每一步拧多少的系数，这里取 ${LEARN.lr}，起点是 A。三组点的 x 相同，y 都是用固定随机种子生成的：这 ${N} 个点是直线 y = 1.5x + 0.5 加噪声，往下斜的点是 y = −1.2x + 4.4 加噪声，弯的点是一条抛物线加噪声。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <ModelPlot line={now} ys={deleted ? null : DATASETS[data].ys} probeX={PROBE_X} from={step > 0 ? START : undefined} label={`${deleted ? "点已拿走（模拟）" : DATASETS[data].name}；直线 ŷ = ${f3(now.w)}x + ${f3(now.b)}；x = ${PROBE_X} 时预测 ${f3(yhat)}`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {deleted ? "点拿走了（模拟）；" : "蓝点是数据，"}紫线是模型{step > 0 ? "，虚线是起点 A 那条" : "（现在就在起点 A）"}；青点是 x = 2 时的预测
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <KnobTrace run={run} step={step} />
              <figcaption className="mt-1 text-caption text-muted-foreground">两个旋钮的值随步数变化：实线 w，虚线 b</figcaption>
            </figure>
          </div>
          <div className="mt-3 grid gap-x-6 gap-y-1 text-small @[34rem]:grid-cols-3">
            <p className="m-0">
              <span className="text-muted-foreground">式子：</span>
              <span className="tabular">ŷ = w·x + b</span>
              <span className="text-muted-foreground">，一直没变</span>
            </p>
            <p className="m-0">
              <span className="text-muted-foreground">旋钮：</span>
              <span className="tabular" style={{ color: MODEL_COLOR.line }}>
                w = {f3(now.w)}，b = {f3(now.b)}
              </span>
            </p>
            <p className="m-0">
              <span className="text-muted-foreground">数据：</span>
              {deleted ? "拿走了（模拟）" : `${N} 个点，一直没动`}
            </p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="数据" className="col-span-full">
          <Segmented aria-label="数据" size="sm" value={data} onValueChange={(d) => { restart(d); setDeleted(false) }} options={DATA_OPTIONS} />
        </ControlField>
        <ControlField label="学习">
          <Button size="sm" variant="secondary" onClick={() => setPlaying((p) => !p)} disabled={done || deleted}>
            {playing ? "暂停" : step > 0 ? "接着学" : "开始学习"}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => restart()}>
            回到起点
          </Button>
        </ControlField>
        <SwitchField
          label="拿走这些点"
          checked={deleted}
          onChange={(v) => {
            setDeleted(v)
            if (v) setPlaying(false)
          }}
        />
      </LabControls>
      <LabReadouts>
        <Readout label="学习的步数" value={step} />
        <Readout label="w" value={f3(now.w)} color={MODEL_COLOR.line} sub={`起点 ${f3(START.w)}`} />
        <Readout label="b" value={f3(now.b)} color={MODEL_COLOR.line} sub={`起点 ${f3(START.b)}`} />
        <Readout label={`x = ${PROBE_X} 时的预测`} value={f3(yhat)} color={MODEL_COLOR.pred} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
