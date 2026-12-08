import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source } from "@/lab"
import { KNOB_RANGE, KNOB_STEP, START, directional, gradient, measuredSlope, num, deg as degText, partials, sliceAt, snapKnob, unit, valueAt, fixedN } from "./chain"
import { Arrow, Contours, DIR_C, F_C, GRAD_C, JIA_C, YI_C, clipSegment, curvePath, frameBox, graphScales, tangentPath } from "./chain-draw"
import { Grid, planeOf, type PlaneFrame } from "./plane"

/*
 * 「往哪个方向最陡」: the bowl f(甲, 乙) = √(1 + 甲² + 2乙²) as a contour map. The reader stands at a point (the two
 * sliders, or drag it) and turns a direction (the third slider, or drag anywhere else on the map). The right-hand
 * graph is the cut through the bowl along that direction, with its tangent at the point. Two readouts that never
 * use each other: the slope along the direction measured by stepping a hair either way (`measuredSlope`), and the
 * gradient's dot product with the direction (`directional`). They agree everywhere; the slope is largest along the
 * gradient (its length), zero along the contour, and 甲's and 乙's partials are the slopes at 0° and 90°.
 */

export const LAB_TITLE = "往哪个方向最陡"
export const START_DEG = 0

const FRAME: PlaneFrame = { x: [-3.5, 3.5], y: [-3.5, 3.5], unit: 38, pad: 6 }
/** The gradient is drawn at its true size: one unit of slope is one unit of 甲 or 乙 on the map. */
const GRAD_SCALE = 1

/** The angle between the direction and the gradient, 0…180; null at the bottom (no gradient). */
export function offGradient(甲: number, 乙: number, d: number): number | null {
  const g = gradient(甲, 乙)
  if (g.deg === null || g.len < 1e-9) return null
  let a = Math.abs(d - g.deg) % 360
  if (a > 180) a = 360 - a
  return a
}

/** The plain-words state. Exported for the tests. */
export function note(甲: number, 乙: number, d: number): { tone: "neutral" | "good"; text: string } {
  const g = gradient(甲, 乙)
  const slope = directional(甲, 乙, d)
  const off = offGradient(甲, 乙, d)
  if (off === null) return { tone: "good", text: "站在谷底：两个偏导都是 0，梯度是零向量（长度 0）。往哪个方向走，斜率都是 0。" }
  const p = partials(甲, 乙)
  // the direction slider moves in whole degrees: the gradient's own angle usually falls between two of them
  if (off < 1e-6) return { tone: "good", text: `方向和梯度对齐：这是上坡斜率最陡的方向，斜率 ${num(slope)}，等于梯度的长度。` }
  if (off < 0.5) return { tone: "good", text: `最接近梯度的整度（差 ${off.toFixed(1)}°）：上坡斜率最陡，斜率约 ${num(slope)}，约等于梯度的长度。` }
  if (off > 180 - 1e-6) return { tone: "good", text: `方向和梯度正好相反：下坡斜率最陡，斜率 ${num(slope)}，是梯度长度的相反数。` }
  if (off > 179.5) return { tone: "good", text: `最接近梯度反方向的整度（差 ${(180 - off).toFixed(1)}°）：下坡斜率最陡，斜率约 ${num(slope)}。` }
  if (Math.abs(off - 90) < 1e-6) return { tone: "good", text: "方向和梯度垂直：这是脚下等高线的切线方向，斜率是 0。" }
  if (Math.abs(off - 90) < 0.5) return { tone: "good", text: `最接近垂直的整度（差 ${Math.abs(off - 90).toFixed(1)}°）：近似等高线的切线方向，斜率约 ${fixedN(slope)}，接近 0。` }
  if (d === 0) return { tone: "neutral", text: `方向 0°：乙不动，只把甲拧大。这个方向的斜率就是甲的偏导 ${num(p.d甲)}。` }
  if (d === 90) return { tone: "neutral", text: `方向 90°：甲不动，只把乙拧大。这个方向的斜率就是乙的偏导 ${num(p.d乙)}。` }
  return {
    tone: "neutral",
    text: `方向和梯度差约 ${off.toFixed(1)}°：斜率 = 梯度的长度 × cos(这个夹角) ≈ ${num(g.len)} × ${num(Math.cos((off * Math.PI) / 180))} ≈ ${num(slope)}。`,
  }
}

function MapPicture({ 甲, 乙, d, onPoint, onTurn }: { 甲: number; 乙: number; d: number; onPoint: (a: number, b: number) => void; onTurn: (d: number) => void }) {
  const p = planeOf(FRAME)
  const box = frameBox(FRAME, p)
  const svg = React.useRef<SVGSVGElement>(null)
  const mode = React.useRef<"point" | "turn" | null>(null)
  const g = gradient(甲, 乙)
  const [ux, uy] = unit(d)
  const slope = directional(甲, 乙, d)
  const X = p.sx(甲)
  const Y = p.sy(乙)
  // the gradient, the direction (length 1) and the gradient's projection on the direction (= the slope)
  const gx = p.sx(甲 + g.v[0] * GRAD_SCALE)
  const gy = p.sy(乙 + g.v[1] * GRAD_SCALE)
  const dx = p.sx(甲 + ux)
  const dy = p.sy(乙 + uy)
  const fx = p.sx(甲 + ux * slope * GRAD_SCALE)
  const fy = p.sy(乙 + uy * slope * GRAD_SCALE)
  const drop = clipSegment(gx, gy, fx, fy, box)
  const proj = clipSegment(X, Y, fx, fy, box)
  // the direction's whole line through the point, faint
  const line = clipSegment(p.sx(甲 - ux * 10), p.sy(乙 - uy * 10), p.sx(甲 + ux * 10), p.sy(乙 + uy * 10), box)

  const at = (e: React.PointerEvent) => {
    const el = svg.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * p.W, ((e.clientY - r.top) / r.height) * p.H] as const
  }
  const move = (e: React.PointerEvent) => {
    const pt = at(e)
    if (!pt || !mode.current) return
    if (mode.current === "point") onPoint(snapKnob(p.wx(pt[0])), snapKnob(p.wy(pt[1])))
    else {
      const ddx = pt[0] - X
      const ddy = -(pt[1] - Y)
      if (Math.hypot(ddx, ddy) > 8) onTurn(((Math.round((Math.atan2(ddy, ddx) * 180) / Math.PI) % 360) + 360) % 360)
    }
  }
  const stop = () => (mode.current = null)

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${p.W} ${p.H}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={`等高线图：站在 (${num(甲)}, ${num(乙)})，梯度 (${num(g.v[0])}, ${num(g.v[1])})，方向 ${degText(d)}，这个方向的斜率 ${num(slope)}`}
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        mode.current = "turn"
        ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <Grid f={FRAME} p={p} />
      <Contours f={FRAME} p={p} strong={valueAt(甲, 乙)} />
      {/* the bottom */}
      <path d={`M${p.sx(0) - 4} ${p.sy(0) - 4}L${p.sx(0) + 4} ${p.sy(0) + 4}M${p.sx(0) - 4} ${p.sy(0) + 4}L${p.sx(0) + 4} ${p.sy(0) - 4}`} stroke="var(--foreground)" strokeWidth={1.25} />
      <text x={p.sx(0) + 7} y={p.sy(0) + 16} fontSize={12} fill="var(--muted-foreground)">
        谷底
      </text>
      {line && <line x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} stroke={DIR_C} strokeWidth={1} strokeDasharray="3 4" opacity={0.6} />}
      {/* the gradient's projection on the direction: its signed length is the slope */}
      {g.len > 1e-9 && drop && <line x1={drop[0]} y1={drop[1]} x2={drop[2]} y2={drop[3]} stroke={GRAD_C} strokeWidth={1} strokeDasharray="2 3" />}
      {proj && Math.abs(slope) > 1e-6 && <line x1={proj[0]} y1={proj[1]} x2={proj[2]} y2={proj[3]} stroke={DIR_C} strokeWidth={6} strokeLinecap="round" opacity={0.45} />}
      <Arrow x1={X} y1={Y} x2={dx} y2={dy} color={DIR_C} width={2} head={9} />
      {g.len > 1e-9 && <Arrow x1={X} y1={Y} x2={gx} y2={gy} color={GRAD_C} width={2.75} head={11} />}
      <text x={gx + (gx - X) * 0.12 + 4} y={gy + (gy - Y) * 0.12 + 4} fontSize={12} fontWeight={600} fill={GRAD_C} opacity={g.len > 0.2 ? 1 : 0}>
        梯度
      </text>
      <circle
        cx={X}
        cy={Y}
        r={14}
        fill="var(--foreground)"
        fillOpacity={0.08}
        stroke="var(--foreground)"
        strokeOpacity={0.35}
        style={{ cursor: "grab" }}
        aria-hidden
        onPointerDown={(e) => {
          e.stopPropagation()
          mode.current = "point"
          ;(e.currentTarget.ownerSVGElement as Element | null)?.setPointerCapture?.(e.pointerId)
        }}
      />
      <circle cx={X} cy={Y} r={4} fill="var(--foreground)" />
      <text x={p.sx(FRAME.x[1]) - 4} y={p.sy(0) - 6} textAnchor="end" fontSize={12} fill={JIA_C} fontWeight={600}>
        甲
      </text>
      <text x={p.sx(0) + 6} y={p.sy(FRAME.y[1]) + 14} fontSize={12} fill={YI_C} fontWeight={600}>
        乙
      </text>
    </svg>
  )
}

/** The cut through the bowl along the direction: same scale on both axes, so the tangent's angle is the true slope. */
function SlicePicture({ 甲, 乙, d }: { 甲: number; 乙: number; d: number }) {
  const W = 220
  const H = 236
  const f0 = valueAt(甲, 乙)
  const half = 1.5
  const { sx, sy, box } = graphScales(W, H, [34, 10, 18, 40], [-half, half], [f0 - half, f0 + half])
  const slope = directional(甲, 乙, d)
  const yTicks: number[] = []
  for (let v = Math.ceil((f0 - half) * 2) / 2; v <= f0 + half + 1e-9; v += 0.5) yTicks.push(v)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full max-w-xs" role="img" aria-label={`沿方向 ${degText(d)} 切出来的曲线，在这一点的斜率 ${num(slope)}`}>
      <rect x={box.left} y={box.top} width={box.right - box.left} height={box.bottom - box.top} fill="none" stroke="var(--border)" />
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={box.left} x2={box.right} y1={sy(v)} y2={sy(v)} stroke="var(--border)" strokeWidth={0.75} opacity={0.6} />
          <text x={box.left - 4} y={sy(v) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)" className="tabular">
            {num(v, 1)}
          </text>
        </g>
      ))}
      {[-1, 0, 1].map((v) => (
        <text key={v} x={sx(v)} y={box.bottom + 15} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)" className="tabular">
          {num(v)}
        </text>
      ))}
      <line x1={sx(0)} x2={sx(0)} y1={box.top} y2={box.bottom} stroke="var(--border)" strokeWidth={1} />
      <path d={curvePath((s) => sliceAt(甲, 乙, d, s), -half, half, sx, sy, box)} fill="none" stroke={F_C} strokeWidth={2} />
      <path d={tangentPath(sx, sy, box, 0, f0, slope, 0.9)} stroke={DIR_C} strokeWidth={2} />
      <circle cx={sx(0)} cy={sy(f0)} r={4} fill="var(--foreground)" />
      <text x={box.left} y={11} fontSize={12} fill="var(--muted-foreground)">
        函数值
      </text>
      <text x={(box.left + box.right) / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
        沿这个方向走出去多远
      </text>
    </svg>
  )
}

export function DirectionLab() {
  const [pt, setPt] = React.useState<{ 甲: number; 乙: number }>({ ...START })
  const [d, setD] = React.useState(START_DEG)
  const { 甲, 乙 } = pt
  const g = gradient(甲, 乙)
  const p = partials(甲, 乙)
  const n = note(甲, 乙, d)
  return (
    <Lab
      title={LAB_TITLE}
      hint="用滑条或在图上拖：拖站位圆点换站的位置，在图上别处拖可以转方向（箭头长度固定为 1）。盯住下面「这个方向的斜率」和「梯度 · 方向」两个读数，显示出来是不是一直一样，转到哪个方向斜率最大。"
      onReset={() => {
        setPt({ ...START })
        setD(START_DEG)
      }}
      actions={
        <Source
          kind="live"
          detail="函数 f(甲, 乙) = √(1 + 甲² + 2乙²) 是为这节课选的。两个偏导按链式法则的式子算（chain.ts 的 partials，下一个实验一层层推它）；「测出来」的斜率不用偏导：沿这个方向往前、往后各走十万分之一，看函数值差了多少，再除以前后两点相距的十万分之二。它是近似值，和点积在显示的三位小数上一致。都在你的浏览器里当场算。"
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[34rem]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <MapPicture 甲={甲} 乙={乙} d={d} onPoint={(a, b) => setPt({ 甲: a, 乙: b })} onTurn={setD} />
              <figcaption className="mt-1 text-caption text-muted-foreground">等高线图：每条圈连起同样高的点，虚线圈是脚下这一点所在的那一圈（站在谷底时没有圈）。粗线段是梯度在这个方向上的投影；粉色线是这个方向的直线</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <SlicePicture 甲={甲} 乙={乙} d={d} />
              <figcaption className="mt-1 text-caption text-muted-foreground">沿这个方向切一刀：切出来的曲线，和它在这一点的切线</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="甲" value={甲} onChange={(v) => setPt((c) => ({ ...c, 甲: snapKnob(v) }))} min={-KNOB_RANGE} max={KNOB_RANGE} step={KNOB_STEP} format={(v) => num(v)} color={JIA_C} />
        <SliderField label="乙" value={乙} onChange={(v) => setPt((c) => ({ ...c, 乙: snapKnob(v) }))} min={-KNOB_RANGE} max={KNOB_RANGE} step={KNOB_STEP} format={(v) => num(v)} color={YI_C} />
        <SliderField label="方向" value={d} onChange={(v) => setD(Math.round(v))} min={0} max={359} step={1} format={degText} color={DIR_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="甲的偏导" value={num(p.d甲)} color={JIA_C} />
        <Readout label="乙的偏导" value={num(p.d乙)} color={YI_C} />
        <Readout label="梯度的长度" value={num(g.len)} color={GRAD_C} />
        <Readout label="这个方向的斜率（近似测得）" value={fixedN(measuredSlope(甲, 乙, d))} color={DIR_C} sub="往前往后各走一点点，差了多少再除" />
        <Readout label="梯度 · 方向" value={fixedN(directional(甲, 乙, d))} color={DIR_C} sub="点积：偏导乘方向（长 1）的两个数再相加" />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}


