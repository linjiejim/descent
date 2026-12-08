import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { Axes, Dot, curvePath, frameScales, linePath, type CurveFrame } from "./curvePlot"
import { f3, fSlope, fZoom, fx } from "./derivFormat"
import { CURVES, FLAT, FULL_VIEW, H_STEPS, SLOPE_START, X_RANGE, curveOf, leftSlope, rightSlope, snapX, type Curve, type CurveId } from "./derivatives"

/*
 * 「挪一点点，看斜率」: pick a curve, stand at x, move h to the right and h to the left. The two secants' slopes are
 * computed from the curve (rise ÷ run); the derivative from its formula. On the left, the whole curve with a box round
 * where you stand; on the right, that box blown up, at the same proportions, so a slope looks as steep in both. As h
 * shrinks the box shrinks, the piece of curve in it straightens and both secants close in on the tangent, except on
 * the corner of y = |x|, which stays a corner at any magnification.
 */

export const LAB_TITLE = "挪一点点，看斜率"

/** Colours: where you stand is a parameter's colour; the tangent and the derivative the gradient's (as in fit). */
export const CURVE_C = trace.data
export const POINT_C = trace.weights
export const SLOPE_C = trace.fourth
export const RIGHT_C = trace.second
export const LEFT_C = trace.third

const W = 320
const H = 220
const M: [number, number, number, number] = [34, 10, 10, 22]

/** The zoomed box: half as wide as `w` around (x, f(x)), as tall as the whole picture's proportions make it. */
export function zoomBox(c: Curve, x: number, h: number) {
  const view = FULL_VIEW[c.id]
  const xSpan = view.x[1] - view.x[0]
  const k = (view.y[1] - view.y[0]) / xSpan
  const sR = rightSlope(c.f, x, h)
  const sL = leftSlope(c.f, x, h)
  const steep = Math.max(Math.abs(sR), Math.abs(sL), Math.abs(c.d(x) ?? 0))
  // wide enough that both ends of the secants are in the box (with a margin), at least ±1.5h
  const w = Math.min(xSpan / 2, h * Math.max(1.5, (1.25 * steep) / k))
  const y0 = c.f(x)
  // the box is as tall as its proportions make it; slide it up or down (keeping your point inside) so that both
  // secants' far ends are in it when they fit
  const half = w * k
  const ends = [y0, c.f(x + h), c.f(x - h)]
  const pad = 0.12 * half
  const lo = Math.min(...ends) - pad
  const hi = Math.max(...ends) + pad
  let cy = y0
  if (hi - lo <= 2 * half) cy = Math.min(Math.max(y0, hi - half), lo + half)
  return { x: [x - w, x + w] as [number, number], y: [cy - half, cy + half] as [number, number], w, zoom: xSpan / (2 * w) }
}

/** Is one of the two secants' far ends outside the zoomed box (so it is not drawn)? */
export function endsOutside(c: Curve, x: number, h: number): boolean {
  const b = zoomBox(c, x, h)
  return [x + h, x - h].some((u) => u < b.x[0] || u > b.x[1] || c.f(u) < b.y[0] || c.f(u) > b.y[1])
}

/**
 * How far the curve strays from its tangent inside the zoomed box, as a share of the box's half-height: under 0.15 the
 * piece in the box reads as straight. null where there is no tangent (the corner).
 */
export function bendInBox(c: Curve, x: number, h: number): number | null {
  const d = c.d(x)
  if (d === null) return null
  const b = zoomBox(c, x, h)
  const y0 = c.f(x)
  let worst = 0
  for (let i = 0; i <= 40; i++) {
    const u = b.x[0] + ((b.x[1] - b.x[0]) * i) / 40
    worst = Math.max(worst, Math.abs(c.f(u) - (y0 + d * (u - x))))
  }
  return worst / ((b.y[1] - b.y[0]) / 2)
}

/** Below this share of the box, the piece of curve in it reads as straight. */
export const STRAIGHT = 0.15

export interface SlopeState {
  sR: number
  sL: number
  d: number | null
  zoom: number
}

export function slopeState(c: Curve, x: number, h: number): SlopeState {
  return { sR: rightSlope(c.f, x, h), sL: leftSlope(c.f, x, h), d: c.d(x), zoom: zoomBox(c, x, h).zoom }
}

/** The plain-words state. Exported for the tests. */
export function note(c: Curve, x: number, h: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const { sR, sL, d, zoom } = slopeState(c, x, h)
  if (c.id === "corner") {
    if (x === 0)
      return {
        tone: "warn",
        text: `站在尖角上：往右挪，斜率一直是 ${f3(sR)}；从左边来，一直是 ${f3(sL)}。挪得再近也挤不到一起，这一点没有导数。放大多少倍，它都是尖的。`,
      }
    if (Math.abs(x) < h)
      return { tone: "neutral", text: `挪 ${fx(h)}，有一条割线跨过了 0 处的尖角，斜率是 ${f3(Math.abs(x) < h && x > 0 ? sL : sR)}。把挪的距离缩到不超过 ${fx(Math.abs(x))}，两条割线的斜率都是 ${f3(d!)}，就是这里的导数。` }
    return { tone: "neutral", text: `现在两条割线都留在同一段直线上，斜率都是 ${f3(d!)}，就是这里的导数；只要没跨过尖角，读数就是它。站到 0 看看尖角。` }
  }
  const gap = Math.abs(sR - sL)
  if (gap >= 0.05)
    return { tone: "neutral", text: `挪 ${fx(h)}：往右的割线斜率 ${f3(sR)}，从左边来的 ${f3(sL)}，还差 ${f3(gap)}。把挪的距离缩小，看它们往哪个数靠。${endsOutside(c, x, h) ? "有割点在放大框外。继续缩小挪的距离，直到两点都进框。" : ""}` }
  const flat = d !== null && Math.abs(d) <= FLAT
  const straight = (bendInBox(c, x, h) ?? 1) < STRAIGHT
  return {
    tone: "good",
    text: `挪 ${fx(h)}：两条割线的斜率 ${f3(sR)} 和 ${f3(sL)}，都挨着导数 ${f3(d!)}。${
      straight ? `放大 ${fZoom(zoom)} 倍，这一小段曲线看起来几乎是直的。${flat ? "导数是 0：这一点的切线是水平的。" : ""}` : `放大 ${fZoom(zoom)} 倍，曲线还看得出弯，再把挪的距离缩小。`
    }`,
  }
}

/** Grid values for a range: whole numbers inside it. */
const wholes = (a: number, b: number) => {
  const out: number[] = []
  for (let v = Math.ceil(a); v <= b + 1e-9; v++) out.push(v)
  return out
}

function Full({ c, x, h }: { c: Curve; x: number; h: number }) {
  const view = FULL_VIEW[c.id]
  const f: CurveFrame = { W, H, m: M, x: view.x, y: view.y }
  const s = frameScales(f)
  const box = zoomBox(c, x, h)
  const d = c.d(x)
  const bx0 = Math.max(s.left, s.sx(box.x[0]))
  const bx1 = Math.min(s.right, s.sx(box.x[1]))
  const by0 = Math.max(s.top, s.sy(box.y[1]))
  const by1 = Math.min(s.bottom, s.sy(box.y[0]))
  const tiny = bx1 - bx0 < 8
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${c.name}，站在 x = ${fx(x)}；方框里的这一块，在「放大看」里放大`}>
      <Axes s={s} xs={wholes(view.x[0], view.x[1])} ys={wholes(view.y[0], view.y[1])} />
      {d !== null && <path d={linePath(x, c.f(x), d, f, s)} stroke={SLOPE_C} strokeWidth={1.25} strokeDasharray="5 4" opacity={0.7} fill="none" />}
      <path d={curvePath(c.f, view.x[0], view.x[1], s, 360)} stroke={CURVE_C} strokeWidth={2.25} fill="none" />
      {tiny ? (
        <circle cx={s.sx(x)} cy={s.sy(c.f(x))} r={9} fill="none" stroke="var(--muted-foreground)" strokeWidth={1} strokeDasharray="3 2" />
      ) : (
        <rect x={bx0} y={by0} width={Math.max(0, bx1 - bx0)} height={Math.max(0, by1 - by0)} fill="none" stroke="var(--muted-foreground)" strokeWidth={1} strokeDasharray="3 2" />
      )}
      <Dot s={s} x={x} y={c.f(x)} r={4.5} fill={POINT_C} />
    </svg>
  )
}

function Zoom({ c, x, h }: { c: Curve; x: number; h: number }) {
  const box = zoomBox(c, x, h)
  const f: CurveFrame = { W, H, m: [10, 10, 10, 22], x: box.x, y: box.y }
  const s = frameScales(f)
  const y0 = c.f(x)
  const d = c.d(x)
  const sR = rightSlope(c.f, x, h)
  const sL = leftSlope(c.f, x, h)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`放大 ${fZoom(box.zoom)} 倍：往右的割线斜率 ${f3(sR)}，从左边来的 ${f3(sL)}，导数 ${fSlope(d)}`}>
      <rect x={s.left} y={s.top} width={s.right - s.left} height={s.bottom - s.top} fill="none" stroke="var(--muted-foreground)" strokeWidth={1} strokeDasharray="3 2" />
      {d !== null && <path d={linePath(x, y0, d, f, s)} stroke={SLOPE_C} strokeWidth={1.5} strokeDasharray="5 4" fill="none" />}
      <path d={linePath(x, y0, sR, f, s)} stroke={RIGHT_C} strokeWidth={1.5} fill="none" />
      <path d={linePath(x, y0, sL, f, s)} stroke={LEFT_C} strokeWidth={1.5} fill="none" />
      <path d={curvePath(c.f, box.x[0], box.x[1], s, 240)} stroke={CURVE_C} strokeWidth={2.5} fill="none" />
      <Dot s={s} x={x + h} y={c.f(x + h)} r={4} fill={RIGHT_C} />
      <Dot s={s} x={x - h} y={c.f(x - h)} r={4} fill={LEFT_C} />
      <Dot s={s} x={x} y={y0} r={4.5} fill={POINT_C} />
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
        放大 {fZoom(box.zoom)} 倍 · 框宽 {fx(Number((2 * box.w).toPrecision(3)))}
      </text>
    </svg>
  )
}

export function SlopeLab() {
  const [id, setId] = React.useState<CurveId>(SLOPE_START.curve)
  const [x, setX] = React.useState(SLOPE_START.x)
  const [k, setK] = React.useState<number>(H_STEPS.indexOf(SLOPE_START.h as (typeof H_STEPS)[number]))
  const c = curveOf(id)
  const h = H_STEPS[k]
  const st = slopeState(c, x, h)
  const n = note(c, x, h)
  const zb = zoomBox(c, x, h)
  const fv = FULL_VIEW[c.id]
  const boxClipped = zb.x[0] < fv.x[0] || zb.x[1] > fv.x[1] || zb.y[0] < fv.y[0] || zb.y[1] > fv.y[1]
  return (
    <Lab
      title={LAB_TITLE}
      hint="先把「挪多远」一格一格往左拖，盯住两条割线的斜率往哪个数靠；再换个位置、换条曲线。"
      onReset={() => {
        setId(SLOPE_START.curve)
        setX(SLOPE_START.x)
        setK(H_STEPS.indexOf(SLOPE_START.h as (typeof H_STEPS)[number]))
      }}
      actions={
        <Source
          kind="live"
          detail="三条曲线写在组件里：平方曲线 y = x²、起伏的曲线（导数是 (x + 1.25)(x − 0.25)(x − 1.25)）、折线 y = |x|。两条割线的斜率在你的浏览器里当场算：函数值的变化 ÷ 横坐标的变化，只用曲线本身；导数按公式算（平方曲线是 2x）。"
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-3 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <Full c={c} x={x} h={h} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {c.name}（{c.formula}）；方框里的这一块，在「放大看」里放大{boxClipped ? "（方框超出这张图，只画到图的边）" : ""}
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Zoom c={c} x={x} h={h} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                放大看：<span style={{ color: RIGHT_C }}>站点到右点的割线</span>、<span style={{ color: LEFT_C }}>左点到站点的割线</span>{st.d !== null && <>、<span style={{ color: SLOPE_C }}>切线（虚线）</span></>}
              </figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="曲线" className="col-span-full">
          <Segmented aria-label="曲线" value={id} onValueChange={(v) => setId(v as CurveId)} options={CURVES.map((cv) => ({ value: cv.id, label: cv.name }))} />
        </ControlField>
        <SliderField label="站在哪：x" value={x} onChange={(v) => setX(snapX(v))} min={X_RANGE.min} max={X_RANGE.max} step={X_RANGE.step} format={fx} color={POINT_C} />
        <SliderField label="挪多远：h" value={k} onChange={(v) => setK(Math.max(0, Math.min(H_STEPS.length - 1, Math.round(v))))} min={0} max={H_STEPS.length - 1} step={1} format={(v) => fx(H_STEPS[Math.max(0, Math.min(H_STEPS.length - 1, Math.round(v)))])} />
      </LabControls>
      <LabReadouts>
        <Readout label="往右挪的割线斜率" value={f3(st.sR)} color={RIGHT_C} />
        <Readout label="从左边来的割线斜率" value={f3(st.sL)} color={LEFT_C} />
        <Readout label="导数：切线的斜率" value={fSlope(st.d)} color={SLOPE_C} sub={c.id === "square" ? "平方曲线上是 2x" : undefined} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
