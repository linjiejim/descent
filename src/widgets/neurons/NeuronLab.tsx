import * as React from "react"
import { Check, X } from "lucide-react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source } from "@/lab"
import { CORNERS, GATES, START2, TARGETS, W_RANGE, W_STEP, boundary, fire, footOfOrigin, gate, score, snap, weightedSum, zRange, type Box, type Gate, type Target, type Vec } from "./neuron"
import { B_C, IN_C, OUT_C, RIGHT_C, W_C, WRONG_C, Z_C, num, pair, short, term } from "./neuron-format"
import { frameOf, gateOptions, type Frame } from "./neuron-plots"

/*
 * 「一个神经元能分开什么」: a neuron with two inputs, each 0 or 1, so four corners. The reader sets the two weights and
 * the bias, picks a gate and a target (与 / 或 / 异或). The plane is shaded by the gate's output (the shading only ever
 * changes along the weights' direction: the output depends on a point only through its weighted sum), the line where
 * the weighted sum is 0 is drawn with the weights' arrow on it, pointing to the side judged 1, and each corner shows
 * its target (filled 1, hollow 0) and whether the neuron gets it. The table beside it is the same four corners in
 * numbers. What to see: changing the gate changes the shading and the 输出 column, never the line or the 判成 column;
 * 与 and 或 can be got all right, 异或 no better than three.
 */

export const LAB_TITLE = "一个神经元能分开什么"

const BOX: Box = { x: [-0.6, 1.6], y: [-0.6, 1.6] }
const FRAME: Frame = { x: BOX.x, y: BOX.y, ux: 100, uy: 100, pad: { l: 26, r: 10, t: 10, b: 26 } }

/** The plain-words state. Exported for the tests. */
export function note(w: Vec, b: number, target: Target): { tone: "neutral" | "good" | "warn"; text: string } {
  const want = TARGETS[target].want
  if (w[0] === 0 && w[1] === 0)
    return { tone: "warn", text: `两个权重都是 0：加权求和处处等于偏置 ${num(b)}，和输入无关。四个角判成一样，没有分界线。` }
  const n = score(w, b, target)
  const off = boundary(w, b, BOX) ? "" : "分界线在图外，四个角都在它的同一边。"
  if (n === 4) return { tone: "good", text: "四个角全判对。目标是 1 的角都在判 1 的一侧，目标是 0 的角在另一侧或线上。换一种门试试，分界线不动。" }
  if (target === "xor" && n === 3) return { tone: "neutral", text: `${off}判对 3 个。换门、再拧，也多不过 3 个：为什么，见下面的细究。` }
  const wrongAs1: string[] = []
  const wrongAs0: string[] = []
  const onLine: string[] = []
  CORNERS.forEach((x, i) => {
    const sy = fire(w, b, "step", x).says
    if (sy === want[i]) return
    if (sy === 1) wrongAs1.push(pair(x))
    else (weightedSum(w, x, b) === 0 ? onLine : wrongAs0).push(pair(x))
  })
  const parts = [
    wrongAs1.length ? `${wrongAs1.join("、")} 在判 1 的一边，目标是 0` : "",
    wrongAs0.length ? `${wrongAs0.join("、")} 在判 0 的一边，目标是 1` : "",
    onLine.length ? `${onLine.join("、")} 正压在线上（线上判 0），目标是 1` : "",
  ].filter(Boolean)
  return { tone: "neutral", text: `${off}判对 ${n} 个：${parts.join("；")}。` }
}

/** The output column as the table writes it: a sigmoid is never exactly 0 or 1, so the ends read as "<0.01" and ">0.99". Exported for the tests. */
export function outText(g: Gate, v: number): string {
  if (g === "sigmoid") {
    if (v < 0.005) return "<0.01"
    if (v > 0.995) return ">0.99"
  }
  return short(v)
}

/** The weighted sum as the page writes it: 1 × x₁ + 1 × x₂ + (−0.5). Exported for the tests. */
export const sumText = (w: Vec, b: number) => `${term(w[0])} × x₁ + ${term(w[1])} × x₂ + ${term(b)}`

function Plane({ w, b, g, target }: { w: Vec; b: number; g: Gate; target: Target }) {
  const m = frameOf(FRAME)
  const id = React.useId().replace(/:/g, "")
  const line = boundary(w, b, BOX)
  const want = TARGETS[target].want
  const [z0, z1] = zRange(w, b, BOX)
  // step and sigmoid shade on their own 0…1 scale; ReLU has no top, so its largest value in the box is the darkest
  const top = g === "relu" ? Math.max(gate(g, z0), gate(g, z1)) : 1
  const shade = (z: number) => (top <= 1e-9 ? 0 : (0.55 * Math.min(1, gate(g, z) / top)))
  const foot = footOfOrigin(w, b)
  const n2 = w[0] * w[0] + w[1] * w[1]

  // the shading: a gradient along the weights, from the box's lowest weighted sum to its highest
  let fill = "none"
  let gradient: React.ReactNode = null
  if (foot && z1 > z0) {
    const at = (z: number): Vec => [foot[0] + (z * w[0]) / n2, foot[1] + (z * w[1]) / n2]
    const [a, c] = [at(z0), at(z1)]
    const zs: number[] = []
    const N = 32
    for (let i = 0; i <= N; i++) zs.push(z0 + ((z1 - z0) * i) / N)
    if (g === "step" && z0 < 0 && z1 > 0) zs.push(-1e-9, 1e-9)
    zs.sort((p, q) => p - q)
    gradient = (
      <linearGradient id={`shade-${id}`} gradientUnits="userSpaceOnUse" x1={m.sx(a[0])} y1={m.sy(a[1])} x2={m.sx(c[0])} y2={m.sy(c[1])}>
        {zs.map((z, i) => (
          <stop key={i} offset={(z - z0) / (z1 - z0)} style={{ stopColor: OUT_C, stopOpacity: shade(z) }} />
        ))}
      </linearGradient>
    )
    fill = `url(#shade-${id})`
  }
  const uniform = !foot ? shade(b) : 0

  // the weights' arrow: from the point of the line nearest the box's middle, a fixed length, towards weighted sum > 0
  let arrow: React.ReactNode = null
  if (line && foot) {
    const mid: Vec = [0.5, 0.5]
    const len = Math.sqrt(n2)
    const u: Vec = [w[0] / len, w[1] / len]
    const s = (mid[0] - foot[0]) * -u[1] + (mid[1] - foot[1]) * u[0]
    const base: Vec = [foot[0] - u[1] * s, foot[1] + u[0] * s]
    const tip: Vec = [base[0] + u[0] * 0.38, base[1] + u[1] * 0.38]
    const [bx, by, tx, ty] = [m.sx(base[0]), m.sy(base[1]), m.sx(tip[0]), m.sy(tip[1])]
    const h = 9
    const ux = (tx - bx) / Math.hypot(tx - bx, ty - by)
    const uy = (ty - by) / Math.hypot(tx - bx, ty - by)
    const head = `M${tx} ${ty}L${tx - ux * h - uy * h * 0.45} ${ty - uy * h + ux * h * 0.45}L${tx - ux * h + uy * h * 0.45} ${ty - uy * h - ux * h * 0.45}Z`
    arrow = (
      <g>
        <line x1={bx} y1={by} x2={tx - ux * h * 0.8} y2={ty - uy * h * 0.8} stroke={W_C} strokeWidth={2.5} strokeLinecap="round" />
        <path d={head} fill={W_C} />
        <text x={tx + ux * 10} y={ty + uy * 10 + 4} textAnchor="middle" fontSize={12} fill={W_C} fontWeight={500}>
          权重
        </text>
      </g>
    )
  }

  return (
    <svg viewBox={`0 0 ${m.W} ${m.H}`} className="block h-auto w-full" role="img" aria-label={`加权求和 ${sumText(w, b)}，${GATES[g].label}，目标${TARGETS[target].label}：判对 ${score(w, b, target)} 个`}>
      <defs>{gradient}</defs>
      <rect x={m.sx(BOX.x[0])} y={m.sy(BOX.y[1])} width={(BOX.x[1] - BOX.x[0]) * FRAME.ux} height={(BOX.y[1] - BOX.y[0]) * FRAME.uy} fill={fill} />
      {uniform > 0 && <rect x={m.sx(BOX.x[0])} y={m.sy(BOX.y[1])} width={(BOX.x[1] - BOX.x[0]) * FRAME.ux} height={(BOX.y[1] - BOX.y[0]) * FRAME.uy} fill={OUT_C} opacity={uniform} />}
      <rect x={m.sx(BOX.x[0])} y={m.sy(BOX.y[1])} width={(BOX.x[1] - BOX.x[0]) * FRAME.ux} height={(BOX.y[1] - BOX.y[0]) * FRAME.uy} fill="none" stroke="var(--border)" />
      {[0, 1].map((v) => (
        <React.Fragment key={v}>
          <line x1={m.sx(v)} x2={m.sx(v)} y1={m.sy(BOX.y[0])} y2={m.sy(BOX.y[1])} stroke="var(--border)" strokeWidth={0.75} />
          <line x1={m.sx(BOX.x[0])} x2={m.sx(BOX.x[1])} y1={m.sy(v)} y2={m.sy(v)} stroke="var(--border)" strokeWidth={0.75} />
          <text x={m.sx(v)} y={m.H - 9} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
            {v}
          </text>
          <text x={FRAME.pad.l - 8} y={m.sy(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
            {v}
          </text>
        </React.Fragment>
      ))}
      <text x={m.sx(BOX.x[1]) - 4} y={m.sy(0) + 16} textAnchor="end" fontSize={12} fill={IN_C}>
        x₁
      </text>
      <text x={m.sx(0) + 6} y={m.sy(BOX.y[1]) + 14} textAnchor="start" fontSize={12} fill={IN_C}>
        x₂
      </text>
      {line && <line x1={m.sx(line[0][0])} y1={m.sy(line[0][1])} x2={m.sx(line[1][0])} y2={m.sy(line[1][1])} stroke="var(--foreground)" strokeWidth={2} />}
      {arrow}
      {CORNERS.map((x, i) => {
        const ok = fire(w, b, g, x).says === want[i]
        return (
          <g key={i}>
            <circle cx={m.sx(x[0])} cy={m.sy(x[1])} r={12} fill="none" stroke={ok ? RIGHT_C : WRONG_C} strokeWidth={2} strokeDasharray={ok ? undefined : "3 2"} />
            <circle cx={m.sx(x[0])} cy={m.sy(x[1])} r={6.5} fill={want[i] ? "var(--foreground)" : "var(--background)"} stroke="var(--foreground)" strokeWidth={1.5} />
          </g>
        )
      })}
    </svg>
  )
}

function Corners({ w, b, g, target }: { w: Vec; b: number; g: Gate; target: Target }) {
  const want = TARGETS[target].want
  return (
    <div className="min-w-0">
      <table className="w-full text-small tabular">
        <thead>
          <tr className="text-caption text-muted-foreground">
            <th className="py-1 text-left font-normal" style={{ color: IN_C }}>
              输入
            </th>
            <th className="py-1 text-right font-normal" style={{ color: Z_C }}>
              加权求和
            </th>
            <th className="py-1 text-right font-normal" style={{ color: OUT_C }}>
              输出
            </th>
            <th className="py-1 text-right font-normal">判成</th>
            <th className="py-1 text-right font-normal">目标</th>
          </tr>
        </thead>
        <tbody>
          {CORNERS.map((x, i) => {
            const f = fire(w, b, g, x)
            const ok = f.says === want[i]
            return (
              <tr key={i} className="border-t">
                <td className="py-1">{pair(x)}</td>
                <td className="py-1 text-right">{short(f.z)}</td>
                <td className="py-1 text-right">{outText(g, f.out)}</td>
                <td className="py-1 text-right">{f.says}</td>
                <td className="py-1 text-right">
                  <span className="inline-flex items-center justify-end gap-1">
                    {want[i]}
                    {ok ? <Check aria-label="对" size={14} style={{ color: RIGHT_C }} /> : <X aria-label="错" size={14} style={{ color: WRONG_C }} />}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="m-0 mt-2 text-caption text-muted-foreground">加权求和大于 0 判成 1，不然（含等于 0）判成 0。三种门都一样：阶跃输出 1、sigmoid 过半、ReLU 大于 0，都正好是加权求和大于 0 的时候。sigmoid 的输出永远在 0 和 1 之间，「&lt;0.01」「&gt;0.99」是读数舍入。</p>
    </div>
  )
}

export function NeuronLab() {
  const [w, setW] = React.useState<Vec>(START2.w)
  const [b, setB] = React.useState(START2.b)
  const [g, setG] = React.useState<Gate>(START2.gate)
  const [target, setTarget] = React.useState<Target>(START2.target)
  const n = score(w, b, target)
  const nt = note(w, b, target)
  const reset = () => {
    setW(START2.w)
    setB(START2.b)
    setG(START2.gate)
    setTarget(START2.target)
  }
  const setWi = (i: 0 | 1) => (v: number) => setW((cur) => (i === 0 ? [snap(v), cur[1]] : [cur[0], snap(v)]))
  return (
    <Lab
      title={LAB_TITLE}
      hint="选一个目标，拖两个权重和偏置，尽量多判对。再换换门，看分界线动不动。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail="四个角是两个输入各取 0 或 1。加权求和、门的输出和判对几个，都在你的浏览器里当场算；底色是门的输出（越深越大），沿着权重的方向变。加权求和用的是课程引擎里的点积函数 dot。"
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <figure className="m-0 min-w-0">
              <Plane w={w} b={b} g={g} target={target} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                实心点目标是 1，空心点是 0。粗线是分界线，加权求和 = 0 的地方（线在图外时看不到），<span style={{ color: W_C }}>权重</span>的箭头指向判 1 的一边
              </figcaption>
            </figure>
            <Corners w={w} b={b} g={g} target={target} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="权重 1" value={w[0]} onChange={setWi(0)} min={-W_RANGE} max={W_RANGE} step={W_STEP} format={num} color={W_C} />
        <SliderField label="权重 2" value={w[1]} onChange={setWi(1)} min={-W_RANGE} max={W_RANGE} step={W_STEP} format={num} color={W_C} />
        <SliderField label="偏置" value={b} onChange={(v) => setB(snap(v))} min={-W_RANGE} max={W_RANGE} step={W_STEP} format={num} color={B_C} />
        <ControlField label={`目标：${TARGETS[target].rule}`} className="col-span-full">
          <Segmented aria-label="目标" value={target} onValueChange={(v) => setTarget(v as Target)} options={(Object.keys(TARGETS) as Target[]).map((k) => ({ value: k, label: TARGETS[k].label }))} />
        </ControlField>
        <ControlField label="门（激活函数）" className="col-span-full">
          <Segmented aria-label="门" value={g} onValueChange={(v) => setG(v as Gate)} options={gateOptions(false).map((k) => ({ value: k, label: GATES[k].label }))} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="判对" value={`${n} / 4`} color={n === 4 ? RIGHT_C : undefined} />
        <Readout label="加权求和" value={sumText(w, b)} color={Z_C} />
      </LabReadouts>
      <LabNote tone={nt.tone}>{nt.text}</LabNote>
    </Lab>
  )
}
