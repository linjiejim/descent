import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, Plot, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { ERROR_FLOOR, H_DEFAULT, H_MAX, H_MIN, NEURON, errorCurve, machineGrad, nudged, relError } from "./autograd"
import { f10, pow10, sci } from "./format"

/*
 * 「挪一点点来核对」: the same neuron, one parameter moved by h, the loss computed again, the change divided by h. Next to
 * it the gradient the engine's backward gave. Both live; the plot is the relative gap across every h from 10⁻¹ to
 * 10⁻¹⁵, in quarter decades, and where the slider is.
 */

export const LAB_TITLE = "挪一点点来核对"
export const PARAM_LABEL = "挪哪个参数"
export const H_LABEL = "挪多少 h"
type Param = "w" | "b"

const K_MAX = Math.round(Math.log10(H_MAX))
const K_MIN = Math.round(Math.log10(H_MIN))
const K_DEFAULT = Math.round(Math.log10(H_DEFAULT))

/** How many leading digits the two readouts (ten significant figures each, as the lab prints them) have in common. */
export function sameDigits(a: number, b: number): number {
  const digits = (v: number) => f10(v).replace(/[^0-9]/g, "").replace(/^0+/, "")
  const x = digits(a)
  const y = digits(b)
  let i = 0
  while (i < x.length && x[i] === y[i]) i++
  return i
}

/** The sentence under the readouts: what this h is doing. */
export function note(param: Param, k: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const h = 10 ** k
  const est = nudged(param, h)
  const exact = machineGrad(param)
  const digits = sameDigits(est, exact)
  const err = relError(param, h)
  if (k >= -3) return { tone: "warn", text: `h = ${pow10(k)}：量到的是 ${param} 到 ${param} + h 这一段的平均变化率，和这一点的导数差了 ${sci(err)}（相对）。h 再小一些会更准。` }
  if (k <= -11) return { tone: "warn", text: `h = ${pow10(k)}：两次的损失只差在最后几位，计算机的舍入误差被除以 h 放大了，两个读数只有前 ${digits} 位一样。h 再小，误差总体回升，相邻两档也可能反过来，以上面两个数为准。` }
  return { tone: digits >= 6 ? "good" : "neutral", text: `h = ${pow10(k)}：两个读数前 ${digits} 位一样。两种算法量的是同一个东西：${param} 挪一点点，损失变多快。` }
}

export function AutogradNudgeLab() {
  const [param, setParam] = React.useState<Param>("w")
  const [k, setK] = React.useState(K_DEFAULT)
  const h = 10 ** k
  const exact = machineGrad(param)
  const est = nudged(param, h)
  const err = relError(param, h)
  const curve = React.useMemo(() => errorCurve(param), [param])
  const n = note(param, k)
  const reset = () => {
    setParam("w")
    setK(K_DEFAULT)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="选一个参数，拖动 h：把它挪 h，重算一遍损失，变化量除以 h，和反向给的梯度比。"
      onReset={reset}
      actions={<Source kind="live" detail={`同一个神经元（x = ${NEURON.x}，w = ${NEURON.w}，b = ${NEURON.b}，目标 y = ${NEURON.y}）。挪过的损失用课程引擎重算一遍前向；梯度是引擎反向给的。曲线把 h 从 10⁻¹ 到 10⁻¹⁵ 每四分之一个数量级算一次，全是浏览器里的双精度浮点数。`} />}
    >
      <LabControls>
        <ControlField label={PARAM_LABEL}>
          <Segmented
            value={param}
            onValueChange={setParam}
            options={[
              { value: "w", label: "w" },
              { value: "b", label: "b" },
            ]}
            aria-label={PARAM_LABEL}
          />
        </ControlField>
        <SliderField label={H_LABEL} value={k} onChange={setK} min={K_MIN} max={K_MAX} step={1} format={(v) => pow10(v)} color={trace.third} />
      </LabControls>
      <LabReadouts>
        <Readout label={`反向给的梯度`} value={<span className="tabular">{f10(exact)}</span>} color={trace.fourth} />
        <Readout label={`挪 h 估的`} value={<span className="tabular">{f10(est)}</span>} color={trace.third} />
        <Readout label="相对误差" value={<span className="tabular">{sci(err)}</span>} sub="差的大小 ÷ 梯度的大小" />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Plot
        x={{ min: H_MIN, max: H_MAX, log: true, label: "挪的量 h", ticks: [1e-15, 1e-12, 1e-9, 1e-6, 1e-3], format: (v) => pow10(Math.round(Math.log10(v))) }}
        y={{ min: 1e-10, max: 1, log: true, label: "相对误差", ticks: [1e-10, 1e-8, 1e-6, 1e-4, 1e-2, 1], format: (v) => (v >= 1 ? "1" : pow10(Math.round(Math.log10(v)))) }}
        series={[{ points: curve.map(([x, y]) => [x, Math.max(y, ERROR_FLOOR)] as const), label: "相对误差", color: trace.third }]}
        markers={[{ x: h, y: Math.min(1, Math.max(1e-10, err)), label: pow10(k), color: trace.third }]}
        height={200}
        ariaLabel={`挪的量 h 和相对误差：h 从 10⁻¹ 缩小，误差先变小，缩到很小以后又变大。现在 h = ${pow10(k)}，相对误差 ${sci(err)}。`}
      />
    </Lab>
  )
}
