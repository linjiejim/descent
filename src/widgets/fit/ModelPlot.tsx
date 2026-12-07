import * as React from "react"
import { trace } from "@/lab"
import { XS } from "./descent"
import { f3 } from "./format"
import { predict, type Line } from "./model"
import { DATA_FRAME, clampPx, clippedPath, scales } from "./plots"

/*
 * The picture both of this lesson's experiments draw: the points (or none, once deleted), the line ŷ = w·x + b, and
 * one question put to the model: an input x on the axis, the prediction ŷ where it meets the line. A purple dot on
 * the left axis marks (0, b), where the line crosses x = 0. Same frame as 损失's data plot, so the points sit where
 * the reader will meet them again.
 */

/** Colours: the line and its knobs are parameters; the input is data; the prediction gets its own. */
export const MODEL_COLOR = { line: trace.weights, input: trace.data, pred: trace.second, data: trace.data } as const

export function ModelPlot({
  line,
  ys,
  probeX,
  from,
  showB = true,
  label,
}: {
  line: Line
  /** the points' y on XS; null when the data has been deleted */
  ys: readonly number[] | null
  probeX: number
  /** a line to keep faintly, dashed: where the knobs started */
  from?: Line
  showB?: boolean
  label: string
}) {
  const f = DATA_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  const clip = React.useId()
  const box = { left, right, top, bottom }
  const yhat = predict(line, probeX)
  const px = sx(probeX)
  const py = clampPx(sy(yhat))
  const inside = py >= top - 0.5 && py <= bottom + 0.5
  const by = sy(line.b)
  const bInside = by >= top && by <= bottom
  const linePath = (l: Line) => clippedPath([[sx(f.x[0]), sy(predict(l, f.x[0]))], [sx(f.x[1]), sy(predict(l, f.x[1]))]], box)
  // the prediction's label sits right of the dot, or left of it near the right edge, inside the frame
  const labelRight = px < right - 70
  const labelY = Math.min(bottom - 6, Math.max(top + 12, py - 8))
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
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
      <g clipPath={`url(#${clip})`}>
        {from && <path d={linePath(from)} fill="none" stroke={MODEL_COLOR.line} strokeOpacity={0.45} strokeWidth={1.25} strokeDasharray="5 4" />}
        {/* the question: x up to the line, across to the axis */}
        <path d={clippedPath([[px, sy(0)], [px, py]], box)} stroke={MODEL_COLOR.input} strokeWidth={1.25} strokeDasharray="3 3" />
        {inside && <path d={clippedPath([[px, py], [left, py]], box)} stroke={MODEL_COLOR.pred} strokeWidth={1.25} strokeDasharray="3 3" />}
        <path d={linePath(line)} fill="none" stroke={MODEL_COLOR.line} strokeWidth={2} />
        {ys && XS.map((x, i) => <circle key={i} cx={sx(x)} cy={sy(ys[i])} r={3.5} fill={MODEL_COLOR.data} stroke={MODEL_COLOR.data} />)}
      </g>
      {/* the input on the axis */}
      <circle cx={px} cy={sy(0)} r={3.5} fill="var(--background)" stroke={MODEL_COLOR.input} strokeWidth={1.5} />
      {/* (0, b): where the line crosses x = 0 */}
      {showB && bInside && (
        <>
          <circle cx={left} cy={by} r={4} fill={MODEL_COLOR.line} stroke="var(--background)" strokeWidth={1} />
          <text x={left + 7} y={by < top + 16 ? by + 14 : by - 7} fontSize={12} fill={MODEL_COLOR.line}>
            b
          </text>
        </>
      )}
      {inside && (
        <>
          <circle cx={px} cy={py} r={4.5} fill={MODEL_COLOR.pred} stroke="var(--background)" strokeWidth={1} />
          <text x={labelRight ? px + 8 : px - 8} y={labelY} textAnchor={labelRight ? "start" : "end"} fontSize={12} fill={MODEL_COLOR.pred} className="tabular">
            ŷ = {f3(yhat)}
          </text>
        </>
      )}
    </svg>
  )
}
