import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source } from "@/lab"
import { GATES, ONE, gate, sigmoidWidth, threshold, type Gate } from "./neuron"
import { B_C, OUT_C, W_C, Z_C, f2, num, short } from "./neuron-format"
import { curvePath, frameOf, gateOptions, oneInput, type Frame } from "./neuron-plots"

/*
 * 「一个输入，过一道门」: a neuron with one input x. The reader sets its weight and bias and picks the gate; the
 * picture draws, over x from −3 to 3, the weighted sum w·x + b (dashed: with no gate this is fit/model's line) and the
 * gate's output (solid), and marks where the weighted sum is 0 (the threshold). What to see: the gate only ever looks
 * at the weighted sum, so every gate changes at that same x = −b / w (the step jumps, the sigmoid passes one half, the
 * ReLU bends); the bias and the weight together move it, the weight's sign says which side is "on", and its size how
 * wide the sigmoid's passage is or how steep the ReLU's slope.
 */

export const LAB_TITLE = "一个输入，过一道门"

const FRAME: Frame = { x: [ONE.x[0], ONE.x[1]], y: [-1.5, 2.5], ux: 56, uy: 40, pad: { l: 26, r: 12, t: 14, b: 24 } }

/** What the second readout is called, gate by gate: a jump has no width, a sigmoid has a passage, a ReLU a slope. */
export const steepLabel = (g: Gate): string => ({ none: "直线的斜率", step: "跳变", sigmoid: "过渡有多宽", relu: "有输出的一侧" })[g]

/** How the output changes at the threshold, in words. Exported for the tests. */
export function steepness(g: Gate, w: number): string {
  if (w === 0) return "权重是 0：输出处处一样"
  switch (g) {
    case "none":
      return `x 每大 1，输出变 ${num(w)}`
    case "step":
      return "在门槛处一下子跳过去"
    case "sigmoid":
      return `从 0.1 到 0.9，x 要走 ${f2(sigmoidWidth(w)!)}`
    case "relu":
      return `x 每${w > 0 ? "大" : "小"} 1，输出大 ${num(Math.abs(w))}`
  }
}

/** A threshold as the page writes it: exact when it is on the slider grid, else "≈" and two decimals. */
const thr = (x0: number) => (short(x0) === num(x0) ? short(x0) : `≈ ${short(x0)}`)

/** The plain-words state. Exported for the tests. */
export function note(g: Gate, w: number, b: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const x0 = threshold(w, b)
  if (x0 === null) return { tone: "warn", text: `权重是 0：加权求和处处等于偏置 ${num(b)}，和输入无关，没有唯一的门槛，输出是一条平线。` }
  const where = `门槛在 x ${thr(x0).startsWith("≈") ? "" : "= "}${thr(x0)}`
  const pos = w > 0 ? "门槛右边" : "门槛左边"
  const out = Math.abs(x0) > ONE.x[1] ? `（门槛在画面${x0 > 0 ? "右" : "左"}边之外）` : ""
  switch (g) {
    case "none":
      return { tone: "neutral", text: `不过门：门是原样输出，输出就是加权求和本身，也就是 ŷ = wx + b 那条直线。${where}${out}。` }
    case "step":
      return { tone: "neutral", text: `${where}${out}。${pos}，加权求和为正，阶跃门输出 1；另一边（含门槛上）输出 0。` }
    case "sigmoid":
      return { tone: "neutral", text: `${where}${out}，sigmoid 在那里输出正好 0.5。${pos}，输出过半。权重离 0 越远，过渡越窄。` }
    case "relu":
      return { tone: "neutral", text: `${where}${out}。${pos}，加权求和原样通过；另一边被压成 0。` }
  }
}

/** The legend under the picture: only the lines that are in the frame are named (a line wholly above or below the picture is not drawn). */
export function legend(g: Gate, w: number, b: number): string {
  const x0 = threshold(w, b)
  const outIn = visible(g, w, b)
  const zIn = g !== "none" && visible("none", w, b)
  let lines: string
  if (g === "none") lines = outIn ? "实线是加权求和，也是输出（不过门）" : "加权求和就是输出（不过门），这时线在画面的上方或下方，超出了范围"
  else if (outIn && zIn) lines = "虚线是加权求和，实线是门的输出"
  else if (outIn) lines = "实线是门的输出；加权求和的虚线在画面的上方或下方，超出了范围"
  else if (zIn) lines = "虚线是加权求和；门的输出的实线在画面的上方或下方，超出了范围"
  else lines = "加权求和和门的输出都在画面的上方或下方，超出了范围"
  const inFrame = x0 !== null && x0 >= ONE.x[0] && x0 <= ONE.x[1]
  const mark = x0 === null ? "；权重是 0，没有唯一的门槛" : inFrame ? "；竖虚线是门槛，加权求和等于 0 的地方" : `；门槛在画面${x0 > 0 ? "右" : "左"}边之外`
  return lines + mark
}

/** Whether any of the gate's output curve falls inside the picture's vertical range. */
function visible(g: Gate, w: number, b: number): boolean {
  const [lo, hi] = FRAME.y
  for (let i = 0; i <= 24; i++) {
    const v = gate(g, w * (ONE.x[0] + ((ONE.x[1] - ONE.x[0]) * i) / 24) + b)
    if (v >= lo && v <= hi) return true
  }
  return false
}

/** The threshold's label goes left of the line when the weight is positive (the weighted sum climbs on the right), unless that runs off the frame. */
const labelLeft = (w: number, x0: number) => (w > 0 ? x0 > -1.6 : x0 > 1.6)

function Picture({ g, w, b }: { g: Gate; w: number; b: number }) {
  const m = frameOf(FRAME)
  const x0 = threshold(w, b)
  const showX0 = x0 !== null && x0 >= FRAME.x[0] && x0 <= FRAME.x[1]
  const ticks = [-3, -2, -1, 0, 1, 2, 3]
  return (
    <svg viewBox={`0 0 ${m.W} ${m.H}`} className="block h-auto w-full" role="img" aria-label={`权重 ${num(w)}，偏置 ${num(b)}，${GATES[g].label}：${x0 === null ? "没有唯一的门槛" : `门槛在 x ${thr(x0)}`}`}>
      {/* axes and the two reference levels, 0 and 1 */}
      {[0, 1].map((v) => (
        <line key={v} x1={m.sx(FRAME.x[0])} x2={m.sx(FRAME.x[1])} y1={m.sy(v)} y2={m.sy(v)} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} strokeDasharray={v === 1 ? "3 3" : undefined} />
      ))}
      <line x1={m.sx(0)} x2={m.sx(0)} y1={m.sy(FRAME.y[0])} y2={m.sy(FRAME.y[1])} stroke="var(--border)" strokeWidth={0.75} />
      {ticks.map((t) => (
        <text key={t} x={m.sx(t)} y={m.H - 8} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
          {num(t)}
        </text>
      ))}
      {[0, 1].map((v) => (
        <text key={v} x={FRAME.pad.l - 6} y={m.sy(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)" className="tabular">
          {v}
        </text>
      ))}
      {/* where the weighted sum is 0 */}
      {showX0 && <line x1={m.sx(x0!)} x2={m.sx(x0!)} y1={m.sy(FRAME.y[0])} y2={m.sy(FRAME.y[1])} stroke="var(--foreground)" strokeWidth={1} strokeDasharray="4 3" opacity={0.6} />}
      {/* the weighted sum, then the gate's output on top */}
      {g !== "none" && <path d={curvePath(FRAME, m, oneInput("none", w, b))} stroke={Z_C} strokeWidth={1.5} strokeDasharray="5 4" fill="none" />}
      <path d={curvePath(FRAME, m, oneInput(g, w, b), g === "step" ? x0 : null)} stroke={g === "none" ? Z_C : OUT_C} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
      {g === "step" && showX0 && (
        // the step's jump has no values in between: the run on the 0 side ends on the threshold (filled: the output there is 0), the run on the 1 side starts just off it (hollow)
        <>
          <circle cx={m.sx(x0!)} cy={m.sy(0)} r={3.5} fill={OUT_C} />
          <circle cx={m.sx(x0!)} cy={m.sy(1)} r={3.5} fill="var(--background)" stroke={OUT_C} strokeWidth={1.5} />
        </>
      )}
      {showX0 && (
        // beside the vertical line, on the side the dashed weighted sum is not (it climbs on the side w points to)
        <text x={m.sx(x0!) + (labelLeft(w, x0!) ? -6 : 6)} y={FRAME.pad.t + 12} textAnchor={labelLeft(w, x0!) ? "end" : "start"} fontSize={12} fill="var(--muted-foreground)">
          加权求和 = 0
        </text>
      )}
    </svg>
  )
}

export function GateLab() {
  const [w, setW] = React.useState(ONE.start.w)
  const [b, setB] = React.useState(ONE.start.b)
  const [g, setG] = React.useState<Gate>(ONE.start.gate)
  const x0 = threshold(w, b)
  const n = note(g, w, b)
  const reset = () => {
    setW(ONE.start.w)
    setB(ONE.start.b)
    setG(ONE.start.gate)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖权重和偏置，换门。权重不是 0 时，看看加权求和在哪等于 0，输出在这个门槛附近怎么变。"
      onReset={reset}
      actions={<Source kind="live" detail={`一个输入 x，从 ${num(ONE.x[0])} 到 ${num(ONE.x[1])}。加权求和 = 权重 × x + 偏置，再过你选的门：阶跃（大于 0 输出 1，不然输出 0）、sigmoid（1 / (1 + e^−z)）、ReLU（max(0, z)），都在你的浏览器里当场算。`} />}
    >
      <LabStage>
        <figure className="m-0 mx-auto max-w-[30rem]">
          <Picture g={g} w={w} b={b} />
          <figcaption className="mt-1 text-caption text-muted-foreground">
            {legend(g, w, b)}
          </figcaption>
        </figure>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="权重" value={w} onChange={(v) => setW(Math.round(v * 10) / 10)} min={-ONE.range} max={ONE.range} step={ONE.step} format={num} color={W_C} />
        <SliderField label="偏置" value={b} onChange={(v) => setB(Math.round(v * 10) / 10)} min={-ONE.range} max={ONE.range} step={ONE.step} format={num} color={B_C} />
        <ControlField label="门（激活函数）" className="col-span-full">
          <Segmented aria-label="门" value={g} onValueChange={(v) => setG(v as Gate)} options={gateOptions(true).map((k) => ({ value: k, label: GATES[k].label }))} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="门槛：加权求和 = 0 的 x" value={x0 === null ? "没有唯一的门槛" : thr(x0)} sub={x0 === null ? undefined : "= −偏置 ÷ 权重"} />
        <Readout label={steepLabel(g)} value={steepness(g, w)} color={OUT_C} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
