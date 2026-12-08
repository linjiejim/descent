import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, useWidth } from "@/lab"
import { Axes, Dot, curvePath, frameScales, segPath, type CurveFrame } from "./curvePlot"
import { f3, fChange, fx } from "./derivFormat"
import { DIST_RANGE, DOWNHILL_START, FLATS, HILLS, HILLS_VIEW, X_RANGE, downhillMove, snapX, type FlatPoint } from "./derivatives"
import { CURVE_C, POINT_C, SLOPE_C } from "./SlopeLab"

/*
 * 「哪边是下坡」: the hills curve on top, its derivative drawn underneath on the same x. The reader stands somewhere
 * (x) and moves some distance (0 … 0.75) the way the derivative's sign says is down. The tangent's estimate of the
 * change (derivative × the signed distance) is set against what the curve does. Near, they agree; far, the curve
 * bends away, and a step across a valley can end higher than it started. Where the derivative is 0 there is no
 * downhill to read off it: two valleys (the right one only a local minimum) and a hilltop.
 */

export const LAB_TITLE = "哪边是下坡"
export const DIST_LABEL = "往下坡挪多远"

const DOWN_C = trace.good
const UP_C = trace.error

/** The two pictures, `w` user units (= CSS px) wide, so their text stays 12 px on a phone and on a wide screen. */
const topFrame = (w: number): CurveFrame => ({ W: w, H: 210, m: [30, 12, 10, 22], x: HILLS_VIEW.x, y: HILLS_VIEW.y })
const bottomFrame = (w: number): CurveFrame => ({ W: w, H: 150, m: [30, 12, 8, 22], x: HILLS_VIEW.x, y: HILLS_VIEW.dy })

const side = (dir: number) => (dir > 0 ? "右" : "左")

export function flatAt(x: number): FlatPoint | undefined {
  return FLATS.find((p) => p.x === x)
}

/** The plain-words state. Exported for the tests. */
export function note(x: number, dist: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const m = downhillMove(HILLS, x, dist)
  const flat = flatAt(x)
  if (m.dir === 0) {
    if (flat?.kind === "hill") return { tone: "warn", text: `导数是 0，切线是平的，从导数看不出哪边是下坡，「${DIST_LABEL}」也就用不上。可这里是山顶：往左右各挪一点点，都变低。导数为 0，不一定是谷底。` }
    if (flat?.lowest) return { tone: "good", text: `导数是 0，切线是平的，从导数看不出哪边是下坡，「${DIST_LABEL}」也就用不上。往左右各挪一点点，都变高：这里是谷底，也是整条曲线最低的地方。` }
    return { tone: "warn", text: `导数是 0，切线是平的，从导数看不出哪边是下坡，「${DIST_LABEL}」也就用不上。往左右各挪一点点，都变高：这里是谷底，可左边的谷底更低。它是一个局部最低点。` }
  }
  const head = `导数 ${f3(m.slope)}，下坡在${side(m.dir)}边。`
  if (dist === 0) return { tone: "neutral", text: `${head}现在挪的距离是 0，拖一下「${DIST_LABEL}」。` }
  const move = `往${side(m.dir)}挪 ${fx(dist)}：按导数估，${fChange(m.estimate)}；`
  if (m.actual > 0) return { tone: "bad", text: `${head}${move}实际反而${fChange(m.actual)}。这一步越过了谷底，落到了对面的坡上。` }
  const gap = Math.abs(m.actual - m.estimate)
  if (gap <= 0.1 * Math.abs(m.estimate) + 0.002) return { tone: "good", text: `${head}${move}实际${fChange(m.actual)}，差得不多：挪得近，切线和曲线贴得紧。` }
  if (Math.abs(m.actual) < Math.abs(m.estimate)) return { tone: "neutral", text: `${head}${move}${m.actual === 0 ? "实际不变" : `实际只${fChange(m.actual)}`}：落点在切线估算的上方，估算降多了。` }
  return { tone: "neutral", text: `${head}${move}实际${fChange(m.actual)}，比估算还多：落点在切线估算的下方。` }
}

function Curve({ x, dist, w }: { x: number; dist: number; w: number }) {
  const TOP = topFrame(w)
  const s = frameScales(TOP)
  const m = downhillMove(HILLS, x, dist)
  const y0 = m.y0
  const moved = m.dir !== 0 && dist > 0
  const x1 = m.to
  const yEst = y0 + m.estimate
  const yAct = HILLS.f(x1)
  // the tangent, only across the step (and a little beyond either side): it is the estimate
  const reach = Math.max(0.35, dist + 0.15)
  return (
    <svg viewBox={`0 0 ${TOP.W} ${TOP.H}`} className="block h-auto w-full" role="img" aria-label={`起伏的曲线，站在 x = ${fx(x)}，导数 ${f3(m.slope)}`}>
      <Axes s={s} xs={[-2, -1, 0, 1, 2]} ys={[1, 2]} />
      {/* the height you started at */}
      {moved && <path d={segPath(Math.min(x, x1) - 0.1, y0, Math.max(x, x1) + 0.1, y0, s)} stroke="var(--muted-foreground)" strokeWidth={1} strokeDasharray="3 3" />}
      <path d={curvePath(HILLS.f, TOP.x[0], TOP.x[1], s, 400)} stroke={CURVE_C} strokeWidth={2.25} fill="none" />
      <path d={segPath(x - reach, y0 - m.slope * reach, x + reach, y0 + m.slope * reach, s)} stroke={SLOPE_C} strokeWidth={1.75} strokeDasharray="6 4" />
      {FLATS.map((p) => (
        <Dot key={p.x} s={s} x={p.x} y={p.y} r={3} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.25} />
      ))}
      {moved && (
        <>
          {/* estimate (on the tangent) and the curve, side by side above the landing point */}
          <path d={segPath(x1, y0, x1, yEst, s)} stroke={SLOPE_C} strokeWidth={3} opacity={0.55} />
          <path d={segPath(x1, y0, x1, yAct, s)} stroke={m.actual > 0 ? UP_C : CURVE_C} strokeWidth={1.5} />
          <Dot s={s} x={x1} y={yEst} r={4.5} fill="var(--background)" stroke={SLOPE_C} strokeWidth={2} />
          {/* an estimate below the picture: a mark on its bottom edge */}
          {yEst < TOP.y[0] && <path d={`M${s.sx(x1) - 5} ${s.bottom - 7}l5 7l5 -7z`} fill={SLOPE_C} />}
          <Dot s={s} x={x1} y={yAct} r={4.5} fill={m.actual > 0 ? UP_C : CURVE_C} />
        </>
      )}
      {m.dir !== 0 && (
        <path
          d={`M${s.sx(x)} ${s.sy(y0) - 16}l${m.dir * 22} 0m${-m.dir * 6} -4l${m.dir * 6} 4l${-m.dir * 6} 4`}
          stroke={DOWN_C}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <Dot s={s} x={x} y={y0} r={5} fill={POINT_C} />
    </svg>
  )
}

function Slope({ x, w }: { x: number; w: number }) {
  const BOTTOM = bottomFrame(w)
  const s = frameScales(BOTTOM)
  const d = HILLS.d(x)!
  return (
    <svg viewBox={`0 0 ${BOTTOM.W} ${BOTTOM.H}`} className="block h-auto w-full" role="img" aria-label={`导数的曲线；站在 x = ${fx(x)}，导数 ${f3(d)}`}>
      <Axes s={s} xs={[-2, -1, 0, 1, 2]} ys={[-4, 0, 4]} />
      <text x={s.left + 6} y={s.top + 14} textAnchor="start" fontSize={12} fill="var(--muted-foreground)">
        导数为正：往左挪一小步会变低
      </text>
      <text x={s.right - 6} y={s.bottom - 7} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        导数为负：往右挪一小步会变低
      </text>
      <path d={segPath(x, BOTTOM.y[0], x, BOTTOM.y[1], s)} stroke={POINT_C} strokeWidth={1} opacity={0.5} />
      <path d={curvePath((v) => HILLS.d(v)!, BOTTOM.x[0], BOTTOM.x[1], s, 400)} stroke={SLOPE_C} strokeWidth={2.25} fill="none" />
      {FLATS.map((p) => (
        <Dot key={p.x} s={s} x={p.x} y={0} r={3} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={1.25} />
      ))}
      <Dot s={s} x={x} y={d} r={5} fill={POINT_C} />
    </svg>
  )
}

export function DownhillLab() {
  const [x, setX] = React.useState(DOWNHILL_START.x)
  const [dist, setDist] = React.useState(DOWNHILL_START.dist)
  const m = downhillMove(HILLS, x, dist)
  const n = note(x, dist)
  const [box, width] = useWidth<HTMLDivElement>(560)
  const w = Math.max(280, Math.round(width))
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖「站在哪」，盯住下面导数的正负和它为 0 的三个地方；再拖「往下坡挪多远」，比一比估算变化和实际变化。"
      onReset={() => {
        setX(DOWNHILL_START.x)
        setDist(DOWNHILL_START.dist)
      }}
      actions={
        <Source
          kind="live"
          detail="起伏的曲线写在组件里，它的导数是 (x + 1.25)(x − 0.25)(x − 1.25)，导数为 0 的三处都在滑条的格子上。导数、估算变化（导数 × 横坐标的变化）和实际变化，都在你的浏览器里当场算。"
        />
      }
    >
      <LabStage>
        <div ref={box} className="min-w-0">
        <figure className="m-0 min-w-0">
          <Curve x={x} dist={dist} w={w} />
          <figcaption className="mt-1 text-caption text-muted-foreground">
            起伏的曲线：<span style={{ color: SLOPE_C }}>虚线是切线</span>，挪到的地方，<span style={{ color: SLOPE_C }}>空心圈是按导数估的高度</span>（估算变化 = 导数 × 横坐标的变化，往右为正、往左为负；估的高度低于图框时，在底边用小三角标出），<span style={{ color: CURVE_C }}>实心点是曲线真正的高度</span>；小圆圈是导数为 0 的三处
          </figcaption>
        </figure>
        <figure className="m-0 mt-3 min-w-0">
          <Slope x={x} w={w} />
          <figcaption className="mt-1 text-caption text-muted-foreground">它的导数，画成另一条曲线：横坐标和上图对齐</figcaption>
        </figure>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="站在哪：x" value={x} onChange={(v) => setX(snapX(v))} min={X_RANGE.min} max={X_RANGE.max} step={X_RANGE.step} format={fx} color={POINT_C} />
        <SliderField label={DIST_LABEL} value={dist} onChange={(v) => setDist(Math.round(v * 20) / 20)} min={DIST_RANGE.min} max={DIST_RANGE.max} step={DIST_RANGE.step} format={fx} color={DOWN_C} disabled={m.dir === 0} />
      </LabControls>
      <LabReadouts>
        <Readout label="导数" value={f3(m.slope)} color={SLOPE_C} />
        <Readout label="起步方向" value={m.dir === 0 ? "看不出" : `往${side(m.dir)}`} color={DOWN_C} sub={m.dir === 0 ? undefined : "挪一小步会变低的一边"} />
        <Readout label="估算变化" value={m.dir === 0 || dist === 0 ? "—" : fChange(m.estimate)} color={SLOPE_C} />
        <Readout label="实际变化" value={m.dir === 0 || dist === 0 ? "—" : fChange(m.actual)} color={m.actual > 0 ? UP_C : CURVE_C} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
