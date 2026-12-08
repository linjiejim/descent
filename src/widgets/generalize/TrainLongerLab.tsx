import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source } from "@/lab"
import { GD, GD_CURVE, GD_MARKS, GD_STEPS, NEW_X, gdAt, gdCoef } from "./overfit"
import { fExact, fLoss, fSteps, fTimes } from "./overfit-format"
import { CurveLegend, CurvePlot, OVERFIT_COLORS, curveExits } from "./overfit-plots"

/*
 * 「练得越久越好吗」: one 11th-degree polynomial on the twelve training points, trained by gradient descent from
 * all-zero coefficients. The slider moves along the run (log-spaced step counts); the chart shows both losses over
 * the whole run, the dot where the slider is. Any step count is computed in closed form (overfit.ts gdCoef).
 */

/** Slider positions are indices into GD_STEPS. Starts before the first step: every coefficient 0. */
export const DEFAULT_INDEX = GD_STEPS.indexOf(0)

/** The plain-words state at `steps`. Exported for the tests. */
export function trainNote(steps: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const p = gdAt(steps)
  const best = GD_MARKS.best
  if (steps === 0) return { tone: "neutral", text: `还没开始：${GD.degree + 1} 个系数都是 0，曲线是一条水平线。往右拖，看两个损失怎么走。` }
  if (steps < best.steps)
    return { tone: "neutral", text: `第 ${fExact(steps)} 步：训练损失 ${fLoss(p.train)}，新数据上 ${fLoss(p.test)}，两个都在降，曲线在慢慢长出那道弯。` }
  if (steps === best.steps)
    return { tone: "good", text: `第 ${fExact(steps)} 步：新数据上的损失 ${fLoss(p.test)}，整个训练过程里它最低的时候。训练损失 ${fLoss(p.train)}，还会一直降下去。` }
  if (p.test < 2 * best.test)
    return { tone: "warn", text: `第 ${fExact(steps)} 步：训练损失降到了 ${fLoss(p.train)}，新数据上的损失却从第 ${fExact(best.steps)} 步的 ${fLoss(best.test)} 回升到 ${fLoss(p.test)}。` }
  return {
    tone: "bad",
    text: `第 ${fExact(steps)} 步：训练损失 ${fLoss(p.train)}，新数据上的损失 ${fLoss(p.test)}，是第 ${fExact(best.steps)} 步时的 ${fTimes(p.test / best.test)} 倍。训练点上的均方误差继续降。练到后面，曲线在点和点之间拐出大弯。`,
  }
}

const CHART_FLOOR = 1e-4
const onChart = (v: number) => Math.min(20, Math.max(CHART_FLOOR, v))

export function TrainLongerLab() {
  const [i, setI] = React.useState(DEFAULT_INDEX)
  const steps = GD_STEPS[i]
  const p = gdAt(steps)
  const coef = React.useMemo(() => gdCoef(steps), [steps])
  const nt = trainNote(steps)
  const shown = GD_CURVE.filter((c) => c.steps >= 1)
  return (
    <Lab
      title="练得越久越好吗"
      hint="拖训练步数。盯住：拖到哪一步，一条还在降，另一条已经回升？"
      onReset={() => setI(DEFAULT_INDEX)}
      actions={
        <Source
          kind="live"
          detail={`${GD.degree} 阶多项式，${GD.n} 个训练点（和上一个实验的头 ${GD.n} 个一样），${GD.degree + 1} 个系数都从 0 开始，学习率 ${GD.lr}，每一步都是梯度下降：系数 ← 系数 − 学习率 × 梯度。任意步数的结果在你的浏览器里当场算出：在这种二次的损失上，梯度下降走 t 步的结果有现成的式子，数学上和一步一步走完等价；浮点结果在舍入误差范围内一致（测试逐步核对过）。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <CurvePlot coef={coef} n={GD.n} showTruth={false} label={`第 ${fExact(steps)} 步时 ${GD.degree} 阶多项式的曲线`} />
              <CurveLegend n={GD.n} showTruth={false} cut={curveExits(coef).length > 0} />
            </figure>
            <figure className="m-0 min-w-0">
              <Plot
                height={190}
                ariaLabel={`训练过程中两个损失随步数的变化，现在第 ${fExact(steps)} 步`}
                x={{ min: 1, max: 2 * GD.maxSteps, log: true, label: "训练步数", ticks: [1, 100, 10000, GD.maxSteps], format: (v) => fSteps(v) }}
                y={{ min: CHART_FLOOR, max: 20, log: true, ticks: [0.001, 0.01, 0.1, 1, 10], format: (v) => (v >= 1 ? String(v) : String(Number(v.toPrecision(1)))) }}
                series={[
                  { label: "训练损失", color: OVERFIT_COLORS.train, points: shown.map((c) => [c.steps, onChart(c.train)] as const) },
                  { label: "新数据上的损失", color: OVERFIT_COLORS.test, points: shown.map((c) => [c.steps, onChart(c.test)] as const) },
                ]}
                markers={
                  steps >= 1
                    ? [
                        { x: steps, y: onChart(p.train), color: OVERFIT_COLORS.train },
                        { x: steps, y: onChart(p.test), color: OVERFIT_COLORS.test },
                      ]
                    : []
                }
                lines={[{ x: GD_MARKS.best.steps, label: `第 ${fExact(GD_MARKS.best.steps)} 步` }]}
              />
              <figcaption className="mt-1 text-caption text-muted-foreground">整个训练过程的两个损失（两条轴都是对数刻度，低于 0.0001 的画在底边，右图从第 1 步画起），竖虚线是新数据上的损失最低的那一步</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="训练步数" value={i} onChange={(v) => setI(Math.max(0, Math.min(GD_STEPS.length - 1, Math.round(v))))} min={0} max={GD_STEPS.length - 1} step={1} format={(v) => `${fExact(GD_STEPS[Math.round(v)] ?? 0)} 步`} color={OVERFIT_COLORS.fit} />
      </LabControls>
      <LabReadouts>
        <Readout label="步数" value={fExact(steps)} />
        <Readout label="训练损失" value={fLoss(p.train)} color={OVERFIT_COLORS.train} sub={`${GD.n} 个训练点上`} />
        <Readout label="新数据上的损失" value={fLoss(p.test)} color={OVERFIT_COLORS.test} sub={`${NEW_X.length} 个新数据上`} />
      </LabReadouts>
      <LabNote tone={nt.tone}>{nt.text}</LabNote>
    </Lab>
  )
}
