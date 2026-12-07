import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot as LinePlot, Readout, SliderField, Source, trace } from "@/lab"
import { XS, YS } from "./descent"
import { f3 } from "./format"
import { ABS_SETTLES, DROPS, OUTLIER, droppedYs, outlierFits, type Line } from "./loss"
import { DATA_FRAME, clampPx, clippedPath, scales } from "./plots"

/*
 * 「一个离得很远的点」: drag the rightmost point down and refit. Two best lines on the same points: the one with the
 * smallest mean squared error (closed form) and the one with the smallest mean absolute error (through the best pair
 * of points). The first follows the point all the way; the second, passing through the point, turns faster at
 * first, then stops once the point is below it.
 */

export const LINE_COLOR = { square: trace.loss, abs: trace.second } as const
const fDrop = (d: number) => d.toFixed(1)

function Plot({ drop, square, abs, before }: { drop: number; square: Line; abs: Line; before: Line }) {
  const f = DATA_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  const box = { left, right, top, bottom }
  const k = OUTLIER.index
  const ys = droppedYs(drop)
  const line = (l: Line, color: string, dashed?: boolean, opacity = 1) => (
    <path d={clippedPath([[sx(f.x[0]), sy(l.w * f.x[0] + l.b)], [sx(f.x[1]), sy(l.w * f.x[1] + l.b)]], box)} fill="none" stroke={color} strokeWidth={dashed ? 1.25 : 2} strokeDasharray={dashed ? "5 4" : undefined} strokeOpacity={opacity} />
  )
  const px = sx(XS[k])
  const from = sy(YS[k])
  const to = clampPx(sy(ys[k]))
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={`最右边的点往下挪了 ${fDrop(drop)}；均方误差最小的直线斜率 ${f3(square.w)}，平均绝对误差最小的直线斜率 ${f3(abs.w)}`}>
      <line x1={left} y1={sy(0)} x2={right} y2={sy(0)} stroke="var(--border)" />
      <line x1={left} y1={top} x2={left} y2={bottom} stroke="var(--border)" />
      {[0, 1, 2, 3].map((x) => (
        <text key={x} x={sx(x)} y={f.H - 10} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {x}
        </text>
      ))}
      {[0, 2, 4, 6].map((y) => (
        <text key={y} x={left - 6} y={sy(y) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {y}
        </text>
      ))}
      <text x={right} y={f.H - 10} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        x
      </text>
      <text x={left + 6} y={top + 10} fontSize={12} fill="var(--muted-foreground)">
        y
      </text>
      {drop > 0 && line(before, "var(--muted-foreground)", true, 0.7)}
      {line(abs, LINE_COLOR.abs)}
      {line(square, LINE_COLOR.square)}
      {drop > 0 && <path d={`M${px} ${from}L${px} ${to}`} stroke={trace.error} strokeWidth={1.25} strokeDasharray="3 3" />}
      {drop > 0 && <circle cx={px} cy={from} r={3.5} fill="var(--background)" stroke={trace.data} strokeWidth={1.25} />}
      {XS.map((x, i) => (i === k ? null : <circle key={i} cx={sx(x)} cy={sy(YS[i])} r={3.5} fill={trace.data} stroke={trace.data} />))}
      <circle cx={px} cy={to} r={4.5} fill={trace.error} stroke="var(--background)" strokeWidth={1} />
    </svg>
  )
}

/** Each line's slope over the whole slider, computed once. */
const SLOPES = DROPS.map((d) => {
  const f = outlierFits(d)
  return { d, square: f.square.w, abs: f.abs.w }
})

function Slopes({ drop }: { drop: number }) {
  const { square, abs } = outlierFits(drop)
  return (
    <LinePlot
      height={200}
      ariaLabel={`斜率随挪动的距离：现在挪了 ${fDrop(drop)}，均方误差的线 ${f3(square.w)}，平均绝对误差的线 ${f3(abs.w)}`}
      x={{ min: 0, max: OUTLIER.max, label: "往下挪的距离", ticks: [0, 1, 2, 3, 4, 5], format: (v) => String(v) }}
      y={{ min: 0.5, max: 1.6, label: "斜率 w", ticks: [0.6, 0.8, 1, 1.2, 1.4], format: (v) => v.toFixed(1) }}
      series={[
        { points: SLOPES.map((p) => [p.d, p.square] as const), color: LINE_COLOR.square, label: "均方误差的线" },
        { points: SLOPES.map((p) => [p.d, p.abs] as const), color: LINE_COLOR.abs, label: "平均绝对误差的线" },
      ]}
      markers={[
        { x: drop, y: square.w, color: LINE_COLOR.square },
        { x: drop, y: abs.w, color: LINE_COLOR.abs },
      ]}
    />
  )
}

/** The plain-words state. Exported for the tests. */
export function outlierNote(drop: number): string {
  const now = outlierFits(drop)
  const start = outlierFits(0)
  if (drop === 0) return `两条线差不多重合：这组数据没有离得远的点，两种损失挑出来的直线很接近（斜率 ${f3(start.square.w)} 和 ${f3(start.abs.w)}）。把点往下挪。`
  const sq = `均方误差的线斜率从 ${f3(start.square.w)} 变成 ${f3(now.square.w)}`
  if (drop < ABS_SETTLES) return `挪了 ${fDrop(drop)}。${sq}；平均绝对误差的线还穿过这个点，转得比均方误差的线还快，从 ${f3(start.abs.w)} 变成 ${f3(now.abs.w)}。再往下挪。`
  return `挪了 ${fDrop(drop)}。${sq}，还在跟着点走；平均绝对误差的线停在斜率 ${f3(now.abs.w)}，这个点再往下挪，它也不动了。`
}

export function OutlierLab() {
  const [drop, setDrop] = React.useState(0)
  const { square, abs } = outlierFits(drop)
  const start = React.useMemo(() => outlierFits(0), [])
  return (
    <Lab
      title="一个离得很远的点"
      hint="把最右边的点往下挪，看两种损失下最好的直线各怎么动。"
      onReset={() => setDrop(0)}
      actions={<Source kind="live" detail="两条线都由你的浏览器当场算：均方误差最小的直线用公式直接解出；平均绝对误差最小的直线，在穿过某两个点的 66 条直线里挑（最好的一条一定在其中）。其余 11 个点和上一个实验的数据相同。" />}
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <Plot drop={drop} square={square} abs={abs} before={start.square} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                <span style={{ color: LINE_COLOR.square }}>橙线</span>：均方误差最小的直线；<span style={{ color: LINE_COLOR.abs }}>青线</span>：平均绝对误差最小的直线；虚线：挪之前的橙线
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Slopes drop={drop} />
              <figcaption className="mt-1 text-caption text-muted-foreground">两条线的斜率，随这个点往下挪的距离变化；圆点是现在</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="最右边的点往下挪" value={drop} onChange={setDrop} min={0} max={OUTLIER.max} step={OUTLIER.step} format={fDrop} color={trace.error} />
      </LabControls>
      <LabReadouts>
        <Readout label="均方误差的线：斜率" value={f3(square.w)} color={LINE_COLOR.square} sub={`挪之前 ${f3(start.square.w)}`} />
        <Readout label="平均绝对误差的线：斜率" value={f3(abs.w)} color={LINE_COLOR.abs} sub={`挪之前 ${f3(start.abs.w)}`} />
      </LabReadouts>
      <LabNote tone={drop >= ABS_SETTLES ? "warn" : "neutral"}>{outlierNote(drop)}</LabNote>
    </Lab>
  )
}
