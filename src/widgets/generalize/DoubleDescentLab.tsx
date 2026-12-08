import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Source } from "@/lab"
import { LAMBDAS, NOISE, NOISE_VAR, P_STOPS, SIZES, YOUR_DATA_SEED, curveOf, errorCurve, fitAt, getDesign, weightsOf, yourData, type Fit, type Size } from "./regularization"
import { COLOR, DataPlot, ERR_AXIS, P_TICKS, Points, curvePath, fErr, fLambda, fNorm, fTrain, onAxis } from "./regularizationPlots"

/*
 * 「把模型一直加大」: your one batch of training points, the model from 1 feature to 400, with or without
 * regularisation, on 20 or 40 points. Left the points, the hidden curve and the fit; right the training and test
 * error over every feature count at the current λ and n, the current count marked. Every number is a fit of
 * regularization.ts on noise draw YOUR_DATA_SEED.
 */

export const DEFAULT = { p: 8, lambda: 0, n: 20 as Size }

/** The plain-words state. Exported for the tests. */
export function doubleDescentNote(n: Size, p: number, lambda: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const d = getDesign(n)
  const y = yourData(n)
  const f = fitAt(d, p, y, lambda)
  const reg = lambda > 0 ? `正则化 ${fLambda(lambda)}：` : ""
  const errs = `训练误差 ${fTrain(f.train)}，测试误差 ${fErr(f.test)}`
  if (lambda >= 1) return { tone: "warn", text: `${reg}系数太大，曲线被压得太平，连训练点都贴不上：${errs}。` }
  if (lambda > 0) {
    const off = fitAt(d, p, y, 0)
    if (p >= n)
      return {
        tone: f.test < off.test ? "good" : "neutral",
        text: `${reg}曲线不再严格穿过每一个点（训练误差 ${fTrain(f.train)}，不是 0），测试误差 ${fErr(f.test)}；关掉正则化是 ${fErr(off.test)}。权重平方和 ${fNorm(f.norm2)}。`,
      }
    return { tone: "neutral", text: `${reg}${errs}；关掉正则化是 ${fErr(off.test)}。` }
  }
  if (p < n && n - p <= 3) return { tone: "warn", text: `${p} 个特征、${n} 个点，快到一样多了：曲线开始在点和点之间大起大落。${errs}。` }
  if (p < n) return { tone: "neutral", text: `${p} 个特征比 ${n} 个点少：曲线穿不过所有点。${errs}。` }
  if (p === n) return { tone: "bad", text: `${p} 个特征、${n} 个点：恰好只有一组权重能穿过每一个点，权重平方和 ${fNorm(f.norm2)}，测试误差冲到 ${fErr(f.test)}。` }
  return { tone: "neutral", text: `${p} 个特征比 ${n} 个点多：能穿过每个点的权重有无数组，这里取平方和最小的那组（${fNorm(f.norm2)}）。训练误差 0，测试误差 ${fErr(f.test)}。` }
}

function FitPlot({ n, p, lambda, fit }: { n: Size; p: number; lambda: number; fit: Fit }) {
  const d = getDesign(n)
  const y = React.useMemo(() => yourData(n), [n])
  const curve = React.useMemo(() => curveOf(weightsOf(d, fit)), [d, fit])
  return (
    <DataPlot label={`${n} 个训练点和 ${p} 个特征${lambda > 0 ? `、正则化 ${fLambda(lambda)}` : ""} 拟合出的曲线`}>
      <path d={curvePath(curve)} fill="none" stroke={COLOR.fit} strokeWidth={2} />
      <Points x={d.x} y={y} />
    </DataPlot>
  )
}

function ErrorChart({ n, p, lambda }: { n: Size; p: number; lambda: number }) {
  const d = getDesign(n)
  const y = React.useMemo(() => yourData(n), [n])
  const curve = React.useMemo(() => errorCurve(d, y, lambda), [d, y, lambda])
  const now = curve.find((c) => c.p === p)!
  return (
    <Plot
      height={240}
      hover={false}
      ariaLabel={`训练误差和测试误差随特征数的变化，${n} 个点${lambda > 0 ? `，正则化 ${fLambda(lambda)}` : ""}；现在 ${p} 个特征：训练误差 ${fErr(now.train)}，测试误差 ${fErr(now.test)}`}
      x={{ min: 1, max: 400, log: true, label: "特征数", ticks: P_TICKS, format: (v) => String(v) }}
      y={{ ...ERR_AXIS, label: "误差（对数刻度）", format: (v) => String(v) }}
      series={[
        { points: curve.map((c) => [c.p, onAxis(c.test)] as const), color: COLOR.test, label: "测试误差", width: 2 },
        { points: curve.map((c) => [c.p, onAxis(c.train)] as const), color: COLOR.train, label: "训练误差" },
      ]}
      lines={[
        { y: NOISE_VAR, label: `噪声 ${fErr(NOISE_VAR)}` },
        { x: n, label: `${n} 个点` },
      ]}
      markers={[
        { x: p, y: onAxis(now.test), color: COLOR.test },
        { x: p, y: onAxis(now.train), color: COLOR.train },
      ]}
    />
  )
}

export function DoubleDescentLab() {
  const [pi, setPi] = React.useState(P_STOPS.indexOf(DEFAULT.p))
  const [li, setLi] = React.useState(LAMBDAS.indexOf(DEFAULT.lambda))
  const [n, setN] = React.useState<Size>(DEFAULT.n)
  const p = P_STOPS[pi]
  const lambda = LAMBDAS[li]
  const fit = React.useMemo(() => fitAt(getDesign(n), p, yourData(n), lambda), [n, p, lambda])
  const note = doubleDescentNote(n, p, lambda)
  // build the 40-point design while the reader is still on 20, so switching doesn't stall
  React.useEffect(() => {
    const id = window.setTimeout(() => getDesign(40), 600)
    return () => window.clearTimeout(id)
  }, [])
  const reset = () => {
    setPi(P_STOPS.indexOf(DEFAULT.p))
    setLi(0)
    setN(DEFAULT.n)
  }
  return (
    <Lab
      title="把模型一直加大"
      hint="把特征数一路拖到 400，盯住测试误差的峰；再调正则化、换训练点数。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`你的浏览器当场算：每次拖动都重新拟合（最小化均方误差 + 正则化系数 × 权重平方和；不加正则化、特征又比点多时，取权重平方和最小的解）。训练点是固定种子生成的一批（噪声标准差 ${NOISE}，种子 ${YOUR_DATA_SEED}），20 个点的那批就是上一个实验二十批里的第一批。测试误差不抽测试点，直接算新数据上均方误差的期望。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <FitPlot n={n} p={p} lambda={lambda} fit={fit} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                <span style={{ color: COLOR.points }}>圆点</span>：你的训练点；<span style={{ color: COLOR.fit }}>实线</span>：拟合出的曲线；虚线：藏起来的真实曲线
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <ErrorChart n={n} p={p} lambda={lambda} />
              <figcaption className="mt-1 text-caption text-muted-foreground">训练误差为 0 或小于 0.001 时，都贴在底边；竖虚线是训练点数</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="特征数" value={pi} onChange={(v) => setPi(Math.round(v))} min={0} max={P_STOPS.length - 1} step={1} format={(v) => `${P_STOPS[Math.round(v)]} 个`} color={COLOR.fit} />
        <SliderField label="正则化系数" value={li} onChange={(v) => setLi(Math.round(v))} min={0} max={LAMBDAS.length - 1} step={1} format={(v) => fLambda(LAMBDAS[Math.round(v)])} />
        <ControlField label="训练点数" className="col-span-full">
          <Segmented aria-label="训练点数" size="sm" value={String(n)} onValueChange={(v) => setN(Number(v) as Size)} options={SIZES.map((s) => ({ value: String(s), label: `${s} 个` }))} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="训练误差" value={<span className="tabular">{fTrain(fit.train)}</span>} color={COLOR.train} />
        <Readout label="测试误差" value={<span className="tabular">{fErr(fit.test)}</span>} color={COLOR.test} />
        <Readout label="权重平方和" value={<span className="tabular">{fNorm(fit.norm2)}</span>} color={COLOR.fit} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
