import * as React from "react"
import { Button, Challenge, formatCount, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Source, trace, type Goal } from "@/lab"
import {
  DEFAULT_LR,
  DIVERGED_LOSS,
  GOALS,
  LANDSCAPE,
  LR_RANGE,
  N,
  STARTS,
  advance,
  risingSteps,
  rose,
  startRun,
  stepsOf,
  zigzagging,
  type Run,
  type StartId,
} from "./descent"
import { f3, fLoss, fLr } from "./format"
import { Arrow, DataPlot, LossMap, MAP_FRAME, clampPx, clippedPath, mapBox, scales } from "./plots"

/*
 * 「自己把损失降下来」: gradient descent on (w, b) by hand, one step or ten at a time. Left the data and the current
 * line, right the loss contours and the path walked. Every step is the engine's (descent.ts advance → engineStep).
 * The goals are judged here, in one place, from the run's real numbers.
 */

export const CHALLENGE_ID = "fit/gradient-descent:descend"

const START_OPTIONS = (Object.keys(STARTS) as StartId[]).map((id) => ({ value: id, label: `${STARTS[id].label}：${STARTS[id].what}` }))

/** First step index at which the loss is below `target` (0 = the start), or null. */
function reachedAt(run: Run, target: number): number | null {
  const i = run.points.findIndex((p) => p.loss < target)
  return i < 0 ? null : i
}

/** Whether the last `n` steps all used the current learning rate and each made the loss go up. */
function risingAtLr(run: Run, lr: number, n: number): boolean {
  const p = run.points
  if (risingSteps(run) < n) return false
  return p.slice(-n).every((pt) => pt.lr === lr)
}

/** How far the last step moved (w, b): learning rate × the size of the gradient where it started. */
function stepLength(run: Run): number {
  const [a, b] = run.points.slice(-2)
  return Math.hypot(b.w - a.w, b.b - a.b)
}

/** Each goal from the run, one place. Exported for the tests. */
export function judge(run: Run, start: StartId, lr: number) {
  const steps = stepsOf(run)
  const quickAt = reachedAt(run, GOALS.quick.loss)
  const fastAt = reachedAt(run, GOALS.fast.loss)
  const fromA = start === "A"
  return {
    quick: fromA && quickAt !== null && quickAt <= GOALS.quick.steps,
    diverge: risingAtLr(run, lr, GOALS.diverge.rising),
    fast: fromA && run.sameLr && fastAt !== null && fastAt <= GOALS.fast.steps,
    steps,
    quickAt,
    fastAt,
  }
}

/** The plain-words state of the run under the experiment. Exported for the tests. */
export function note(run: Run, lr: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const p = run.points
  const last = p[p.length - 1]
  const T = LANDSCAPE.threshold
  if (run.diverged)
    return { tone: "bad", text: `发散了：在弯得最急的方向上每一步都越过谷底，而且越跳越远，损失超过 ${formatCount(DIVERGED_LOSS)}后不再往下算。点「回到起点」，把学习率调小。` }
  if (p.length === 1) return { tone: "neutral", text: `学习率 ${fLr(lr)}。点「走一步」看它往哪走，「走 10 步」快进。` }
  const prev = p[p.length - 2]
  const stepLr = last.lr ?? lr
  // what the slider says now, when it is not the rate the last step used
  const now = stepLr === lr ? "" : `现在滑条上是 ${fLr(lr)}，${lr > T ? `也超过了 ${fLr(T)}，照它走下去同样会发散。` : `低于 ${fLr(T)}，照它走下去损失会重新下降。`}`
  if (rose(prev.loss, last.loss))
    return {
      tone: "bad",
      text: `损失在变大（${fLoss(prev.loss)} → ${fLoss(last.loss)}）：上一步的学习率 ${fLr(stepLr)} 超过了这组数据的发散阈值 ${fLr(T)}，在弯得最急的方向上越过谷底，落点比出发点还高。${now || "照这个学习率走下去会发散。"}`,
    }
  if (stepLr > T)
    return {
      tone: "bad",
      text: `损失暂时还在降（${fLoss(prev.loss)} → ${fLoss(last.loss)}），但学习率 ${fLr(stepLr)} 超过了发散阈值 ${fLr(T)}：弯得最急的方向上，偏差每步都在变大，迟早发散。${now}`,
    }
  const gap = last.loss - LANDSCAPE.minLoss
  if (gap < 1e-4) return { tone: "good", text: `到谷底了：损失 ${fLoss(last.loss)}，这组数据上直线能做到的最低就是 ${fLoss(LANDSCAPE.minLoss)}。` }
  const shrink = gap / (prev.loss - LANDSCAPE.minLoss)
  if (zigzagging(run)) return { tone: "warn", text: `在来回跳：在弯得最急的方向上每一步都越过谷底，落到对面，但幅度在缩小，损失还在降（这一步 ${fLoss(prev.loss)} → ${fLoss(last.loss)}）。` }
  if (shrink > 0.97) return { tone: "warn", text: `走得太慢：这一步离最低点的差距只缩小了 ${((1 - shrink) * 100).toFixed(1)}%。学习率 ${fLr(stepLr)} 太小。` }
  return { tone: "neutral", text: `在下降：这一步损失 ${fLoss(prev.loss)} → ${fLoss(last.loss)}，离最低点的差距缩小了 ${Math.round((1 - shrink) * 100)}%。` }
}

function Path({ run }: { run: Run }) {
  const { sx, sy } = scales(MAP_FRAME)
  const box = mapBox()
  const pts = run.points.map((p) => [clampPx(sx(p.w)), clampPx(sy(p.b))] as const)
  const inside = ([x, y]: readonly [number, number]) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
  const last = pts[pts.length - 1]
  return (
    <>
      {pts.length > 1 && <path d={clippedPath(pts, box)} fill="none" stroke={trace.weights} strokeWidth={1.5} strokeLinejoin="round" />}
      {pts.length <= 60 && pts.slice(1, -1).filter(inside).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2} fill={trace.weights} />)}
      {inside(pts[0]) && <circle cx={pts[0][0]} cy={pts[0][1]} r={4} fill="var(--background)" stroke={trace.weights} strokeWidth={1.5} />}
      {inside(last) && <circle cx={last[0]} cy={last[1]} r={4.5} fill={trace.weights} stroke="var(--background)" strokeWidth={1} />}
    </>
  )
}

/** The loss at every step of the run so far, on a log scale: the same picture as chapter 4 of the film. */
const CURVE_Y = { min: 0.05, max: 20 }
function LossCurve({ run }: { run: Run }) {
  const steps = stepsOf(run)
  const xMax = Math.max(GOALS.quick.steps, Math.ceil(steps / 50) * 50)
  const points = run.points.map((p, i) => [i, p.loss] as const)
  const last = run.points[run.points.length - 1]
  return (
    <Plot
      height={112}
      hover={false}
      ariaLabel={`损失曲线：${steps} 步，现在 ${run.diverged ? "发散" : fLoss(last.loss)}`}
      x={{ min: 0, max: xMax }}
      y={{ min: CURVE_Y.min, max: CURVE_Y.max, log: true, ticks: [0.1, 1, 10], format: (v) => fLoss(v) }}
      series={[{ points, color: trace.loss }]}
      markers={!run.diverged && last.loss <= CURVE_Y.max ? [{ x: steps, y: last.loss, color: trace.loss }] : []}
      lines={[{ y: GOALS.quick.loss, label: fLoss(GOALS.quick.loss) }]}
    />
  )
}

/** Where the next step would go: a short arrow against the gradient, drawn to scale. */
function NextStep({ run, lr }: { run: Run; lr: number }) {
  if (run.diverged) return null
  const { sx, sy } = scales(MAP_FRAME)
  const p = run.points[run.points.length - 1]
  return <Arrow x1={sx(p.w)} y1={sy(p.b)} x2={clampPx(sx(p.w - lr * p.gw))} y2={clampPx(sy(p.b - lr * p.gb))} color={trace.fourth} dashed width={1.25} box={mapBox()} />
}

export function DescentLab() {
  const [lr, setLr] = React.useState(DEFAULT_LR)
  const [start, setStart] = React.useState<StartId>("A")
  const [run, setRun] = React.useState<Run>(() => startRun(STARTS.A.w, STARTS.A.b))

  const restart = (id: StartId = start) => setRun(startRun(STARTS[id].w, STARTS[id].b))
  const resetAll = () => {
    setLr(DEFAULT_LR)
    setStart("A")
    restart("A")
  }
  const go = (n: number) => setRun((r) => advance(r, lr, n))

  const j = judge(run, start, lr)
  const last = run.points[run.points.length - 1]
  const n = note(run, lr)
  const lossText = run.diverged ? "发散" : fLoss(last.loss)

  const goals: Goal[] = [
    {
      id: "quick",
      text: `从起点 A 出发，${GOALS.quick.steps} 步以内把损失降到 ${fLoss(GOALS.quick.loss)} 以下`,
      met: j.quick,
      status: start !== "A" ? "现在的起点不是 A" : j.quickAt !== null ? `第 ${j.quickAt} 步降到了 ${fLoss(GOALS.quick.loss)} 以下` : (run.diverged ? `已经发散，${j.steps} 步` : `现在 ${lossText}，${j.steps} 步`),
      hint: `默认的 ${fLr(DEFAULT_LR)} 太小了，${GOALS.quick.steps} 步走不到。把学习率往右拖，再走。`,
    },
    {
      id: "diverge",
      text: `找一个会发散的学习率：用它连走 ${GOALS.diverge.rising} 步，每一步损失都在变大`,
      met: j.diverge,
      status: risingSteps(run) ? `损失已经连续 ${risingSteps(run)} 步变大` : "最近一步损失没有变大",
      hint: "学习率超过某个值以后，在弯得最急的方向上每一步都越过谷底，而且越跳越远，损失迟早越来越大。看损失曲线：发散时它会往上冲出图去。往大处试，每试一个先点「回到起点」；刚过那个值时，前十几步损失可能还在降，多走几步。",
    },
    {
      id: "fast",
      text: `从起点 A 出发，全程用同一个学习率，${GOALS.fast.steps} 步以内把损失降到 ${fLoss(GOALS.fast.loss)} 以下（最低是 ${fLoss(LANDSCAPE.minLoss)}）`,
      met: j.fast,
      status:
        start !== "A"
          ? "现在的起点不是 A"
          : !run.sameLr
            ? "中途换过学习率：点「回到起点」，用一个学习率走到底"
            : j.fastAt !== null
              ? `第 ${j.fastAt} 步降到了 ${fLoss(GOALS.fast.loss)} 以下`
              : (run.diverged ? `已经发散，${j.steps} 步` : `现在 ${lossText}，${j.steps} 步`),
      hint: "学习率要接近发散的那条线，但别贴得太近：贴太近，弯得最急的方向来回跳得太久。每试一个都点「回到起点」从 A 重新走；差几步的时候，把滑条一格一格地挪（键盘方向键）。",
    },
  ]

  return (
    <Lab title="自己把损失降下来" hint="选一个学习率，一步一步走。盯住两样：损失曲线，和等高线上的路径有没有来回跳。" onReset={resetAll} actions={<Source kind="live" detail={`每一步都由课程引擎当场算：Linear 做预测，mse 算损失，backward 求梯度，sgdStep 更新 w 和 b。数据是 ${N} 个用固定随机种子生成的点；等高线和最低点由同一组数据的公式算出。`} />}>
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <DataPlot label={`数据点和当前直线 y = ${f3(last.w)}x + ${f3(last.b)}`} lines={[{ w: last.w, b: last.b, color: trace.weights }]} />
              <figcaption className="mt-1 text-caption text-muted-foreground">{run.diverged ? "数据和直线：发散后直线已经跑出画面" : "数据和现在这条直线"}</figcaption>
              <div className="mt-2">
                <LossCurve run={run} />
              </div>
              <p className="m-0 text-caption text-muted-foreground">损失曲线（纵轴是对数刻度），虚线是第一关的 {fLoss(GOALS.quick.loss)}</p>
            </figure>
            <figure className="m-0 min-w-0">
              <LossMap label={`损失等高线，走了 ${j.steps} 步`}>
                <Path run={run} />
                <NextStep run={run} lr={lr} />
              </LossMap>
              <figcaption className="mt-1 text-caption text-muted-foreground">损失等高线（叉是最低点）、走过的路、虚线箭头是下一步</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField
          label="学习率 η"
          value={lr}
          onChange={setLr}
          min={LR_RANGE.min}
          max={LR_RANGE.max}
          log
          format={fLr}
          color={trace.fourth}
        />
        <ControlField label="起点">
          <Segmented
            aria-label="起点"
            size="sm"
            value={start}
            onValueChange={(v) => {
              setStart(v)
              restart(v)
            }}
            options={START_OPTIONS}
          />
        </ControlField>
        <ControlField label="走" className="col-span-full">
          <Button size="sm" variant="secondary" onClick={() => go(1)} disabled={run.diverged}>
            走一步
          </Button>
          <Button size="sm" variant="secondary" onClick={() => go(10)} disabled={run.diverged}>
            走 10 步
          </Button>
          <Button size="sm" variant="ghost" onClick={() => restart()}>
            回到起点
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="步数" value={j.steps} />
        <Readout label="上一步走了" value={run.diverged || run.points.length < 2 ? "—" : f3(stepLength(run))} sub="(w, b) 平面上的距离" />
        <Readout label="损失" value={lossText} color={trace.loss} />
        <Readout label="∂L/∂w" value={run.diverged ? "—" : f3(last.gw)} />
        <Readout label="∂L/∂b" value={run.diverged ? "—" : f3(last.gb)} />
        <Readout label="w" value={run.diverged ? "发散" : f3(last.w)} color={trace.weights} />
        <Readout label="b" value={run.diverged ? "发散" : f3(last.b)} color={trace.weights} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={resetAll} goals={goals} />
    </Lab>
  )
}
