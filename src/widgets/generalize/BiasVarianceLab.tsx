import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source } from "@/lab"
import { DATA_SEEDS, NOISE, NOISE_VAR, P_STOPS, TARGET_FEATURES, curveOf, expectedAt, expectedCurve, fitAt, getDesign, meanFit, twentyDraws, weightsOf, type Expected } from "./regularization"
import { COLOR, DataPlot, ERR_AXIS, P_TICKS, XTicks, curvePath, fErr, onAxis } from "./regularizationPlots"

/*
 * 「同一个模型，换二十批数据」: one model size on twenty noise draws of the same 20 training x. The faint curves are
 * the twenty fits, the bold one their average over infinitely many draws (the fit to the noiseless points, exact
 * because the fit is linear in y), the dashed one the hidden curve. Bias² is how far the bold curve is from the
 * dashed one, variance how far the faint ones spread round the bold one; with the noise they add up to the test
 * error averaged over draws. All of it is regularization.ts, λ = 0 (no regularisation) throughout.
 */

export const LAB_ID = "generalize/regularization:bias-variance"
export const DEFAULT_P = 3
const N = 20

/** The expected curves over every feature count, once. */
let curves: Expected[] | null = null
export function biasVarianceCurves(): Expected[] {
  if (!curves) curves = expectedCurve(getDesign(N), 0)
  return curves
}

/** The bottom of the U: the feature count below the threshold with the lowest averaged test error. */
export function bottomOfU(): Expected {
  return biasVarianceCurves()
    .filter((e) => e.p < N)
    .reduce((a, b) => (b.test < a.test ? b : a))
}

/** The plain-words state at p features. Exported for the tests. */
export function biasVarianceNote(p: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const e = expectedAt(getDesign(N), p, 0)
  const b = fErr(e.bias2)
  const v = fErr(e.variance)
  const best = bottomOfU()
  if (p === N) return { tone: "bad", text: `${N} 个特征、${N} 个点：每一批数据都恰好只有一组权重能穿过所有点，二十条曲线在点和点之间各甩各的。方差 ${v}，是整条曲线上最大的。` }
  if (p > N) return { tone: "neutral", text: `特征比点多：每条曲线仍然穿过自己那批点，但取的是权重平方和最小的那一组，曲线平缓下来，方差回落到 ${v}。偏差² ${b}。` }
  if (e.bias2 > 1.5 * e.variance) return { tone: "warn", text: `特征太少：二十条曲线挤在一起，却错在同样的地方。偏差² ${b}，方差只有 ${v}。` }
  if (p === best.p) return { tone: "good", text: `${p} 个特征：特征数在 ${N} 以内，平均测试误差这里最低（${fErr(best.test)}）。偏差² ${b}，方差 ${v}。` }
  if (N - p <= 4) return { tone: "warn", text: `快到 ${N} 个特征了：每条曲线都更贴自己那批点，彼此却越分越开。方差 ${v}，偏差² ${b}：误差几乎都来自方差。` }
  if (e.bias2 < 1e-9) return { tone: "neutral", text: `偏差² 0：${TARGET_FEATURES} 到 ${N - 1} 个特征，无穷多批平均起来的拟合和藏起来的曲线一模一样。方差 ${v}，再加特征还会变大。` }
  return { tone: "neutral", text: `偏差² ${b}，方差 ${v}。再加特征，方差会继续变大。` }
}

function FitsPlot({ p }: { p: number }) {
  const d = getDesign(N)
  const ys = React.useMemo(() => twentyDraws(), [])
  const fits = React.useMemo(() => ys.map((y) => curveOf(weightsOf(d, fitAt(d, p, y, 0)))), [d, ys, p])
  const mean = React.useMemo(() => curveOf(weightsOf(d, meanFit(d, p, 0))), [d, p])
  return (
    <DataPlot label={`${p} 个特征，二十批数据各拟合一次的曲线、无穷多批的平均（粗线）和真实曲线`}>
      <XTicks x={d.x} />
      {fits.map((f, i) => (
        <path key={i} d={curvePath(f)} fill="none" stroke={COLOR.fit} strokeWidth={1} strokeOpacity={0.35} />
      ))}
      <path d={curvePath(mean)} fill="none" stroke={COLOR.fit} strokeWidth={2.5} />
    </DataPlot>
  )
}

function DecompositionChart({ p }: { p: number }) {
  const cs = biasVarianceCurves()
  const now = cs.find((e) => e.p === p)!
  const pts = (k: "bias2" | "variance" | "test") => cs.map((e) => [e.p, onAxis(e[k])] as const)
  return (
    <Plot
      height={240}
      hover={false}
      ariaLabel={`偏差²、方差和平均测试误差随特征数的变化；现在 ${p} 个特征：偏差² ${fErr(now.bias2)}，方差 ${fErr(now.variance)}，测试误差 ${fErr(now.test)}`}
      x={{ min: 1, max: 400, log: true, label: "特征数", ticks: P_TICKS, format: (v) => String(v) }}
      y={{ ...ERR_AXIS, label: "误差（对数刻度）", format: (v) => String(v) }}
      series={[
        { points: pts("test"), color: COLOR.test, label: "测试误差（平均）", width: 2 },
        { points: pts("bias2"), color: COLOR.bias, label: "偏差²" },
        { points: pts("variance"), color: COLOR.variance, label: "方差" },
      ]}
      lines={[
        { y: NOISE_VAR, label: `噪声 ${fErr(NOISE_VAR)}` },
        { x: N, label: `${N} 个点` },
      ]}
      markers={[
        { x: p, y: onAxis(now.test), color: COLOR.test },
        { x: p, y: onAxis(now.bias2), color: COLOR.bias },
        { x: p, y: onAxis(now.variance), color: COLOR.variance },
      ]}
    />
  )
}

export function BiasVarianceLab() {
  const [i, setI] = React.useState(P_STOPS.indexOf(DEFAULT_P))
  const p = P_STOPS[i]
  const e = expectedAt(getDesign(N), p, 0)
  const note = biasVarianceNote(p)
  return (
    <Lab
      title="同一个模型，换二十批数据"
      hint="拖动特征数，盯住二十条细线：是一起偏，还是各自乱晃。"
      onReset={() => setI(P_STOPS.indexOf(DEFAULT_P))}
      actions={
        <Source
          kind="live"
          detail={`你的浏览器当场算：${N} 个训练点的 x 固定不变，每一批数据只重新抽 y 上的噪声（标准差 ${NOISE}），种子 ${DATA_SEEDS[0]}–${DATA_SEEDS[DATA_SEEDS.length - 1]}。每一批都用最小二乘拟合（特征比点多时取权重平方和最小的解）。粗线、偏差²、方差和平均测试误差不是从这二十批估出来的，而是对无穷多批数据的平均，可以直接算：粗线就是拿没有噪声的点拟合出来的曲线。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <FitsPlot p={p} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                <span style={{ color: COLOR.fit }}>细线</span>：二十批数据各拟合一次；<span style={{ color: COLOR.fit }}>粗线</span>：无穷多批的平均；虚线：藏起来的真实曲线；底边的短线：训练点的 x
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <DecompositionChart p={p} />
              <figcaption className="mt-1 text-caption text-muted-foreground">平均测试误差 = 噪声 + 偏差² + 方差，横竖都是对数刻度；小于 0.001 的贴在底边</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="特征数" value={i} onChange={(v) => setI(Math.round(v))} min={0} max={P_STOPS.length - 1} step={1} format={(v) => `${P_STOPS[Math.round(v)]} 个`} color={COLOR.fit} />
      </LabControls>
      <LabReadouts>
        <Readout label="偏差²" value={<span className="tabular">{fErr(e.bias2)}</span>} color={COLOR.bias} />
        <Readout label="方差" value={<span className="tabular">{fErr(e.variance)}</span>} color={COLOR.variance} />
        <Readout label="测试误差（平均）" value={<span className="tabular">{fErr(e.test)}</span>} color={COLOR.test} sub={`噪声 ${fErr(NOISE_VAR)} + 偏差² + 方差`} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
