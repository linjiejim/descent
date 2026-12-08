import { Plot, trace, type Series } from "@/lab"
import type { Checkup } from "./deep-nets"
import { CHANCE_LOSS, GOAL_LOSS, STEPS } from "./deep-nets"
import { RATIO_AXIS, fRatio, fTick, onAxis } from "./deep-view"

/** One chart of per-layer sizes on a log axis: the shared look of the checkup's two pictures. */
function LayerPlot({ values, color, label, ariaLabel }: { values: number[]; color: string; label: string; ariaLabel: string }) {
  const n = values.length
  const points = values.map((v, i) => [i + 1, onAxis(v)] as const)
  return (
    <Plot
      height={132}
      hover={false}
      ariaLabel={ariaLabel}
      x={{ min: 1, max: Math.max(2, n), label: "第几个隐藏层", ticks: n >= 40 ? [1, 10, 20, 30, 40, n] : n >= 20 ? [1, 5, 10, 15, n] : [1, 5, n] }}
      y={{ ...RATIO_AXIS, log: true, ticks: [...RATIO_AXIS.ticks], format: fTick }}
      series={[{ points, color, label }]}
      lines={[{ y: 1 }]}
    />
  )
}

/**
 * The checkup's two pictures: how big each layer's output is (layer 1 = 1) and how big the gradient reaching each
 * layer's output is (the last layer = 1), both on a log axis. Beyond the axis a line runs along its edge.
 */
export function CheckupPlots({ c }: { c: Checkup }) {
  const n = c.out.length
  const last = c.outRel[n - 1]
  const first = c.gradRel[0]
  return (
    <div className="@container">
      <p className="mb-1 text-caption text-muted-foreground">纵轴只画到 1e-6 到 1e6，超出的点画在上下边线上，图下的数字是真值。</p>
      <div className="grid gap-4 @[34rem]:grid-cols-2">
        <figure className="m-0 min-w-0">
          <LayerPlot
            values={c.outRel}
            color={trace.data}
            label="每层输出的大小"
            ariaLabel={`每层输出的大小，第 1 层是 1：第 ${n} 层是 ${fRatio(last)}`}
          />
          <figcaption className="mt-1 text-caption text-muted-foreground">每层输出的大小（第 1 层 = 1）：第 {n} 层是 <span className="tabular">{fRatio(last)}</span></figcaption>
        </figure>
        <figure className="m-0 min-w-0">
          <LayerPlot
            values={c.gradRel}
            color={trace.fourth}
            label="每层梯度的大小"
            ariaLabel={`每层梯度的大小，最后一层是 1：第 1 层是 ${fRatio(first)}`}
          />
          <figcaption className="mt-1 text-caption text-muted-foreground">每层梯度的大小（最后一层 = 1）：第 1 层是 <span className="tabular">{fRatio(first)}</span></figcaption>
        </figure>
      </div>
    </div>
  )
}

export const LOSS_AXIS = { min: 1e-6, max: 1e3, ticks: [1e-6, 1e-4, 1e-2, 1, 1e2] } as const

const onLoss = (v: number | null) => (v !== null && Number.isFinite(v) ? Math.min(LOSS_AXIS.max, Math.max(LOSS_AXIS.min, v)) : null)

/** Loss at every step on a log axis: the record's curve (grey, dashed) and the run the reader started (solid). */
export function LossPlot({ record, mine, recordLabel }: { record: readonly (number | null)[]; mine: readonly number[]; recordLabel: string }) {
  const toPoints = (ls: readonly (number | null)[]) => {
    const pts: (readonly [number, number])[] = []
    ls.forEach((v, i) => {
      const y = onLoss(v)
      if (y !== null) pts.push([i + 1, y])
    })
    return pts
  }
  const mineLast = mine.length ? mine[mine.length - 1] : null
  const series: Series[] = [{ points: toPoints(record), color: trace.theory, dashed: true, label: recordLabel }]
  const markers = []
  if (mine.length) {
    series.push({ points: toPoints(mine), color: trace.loss, dashed: false, label: "你的这一次" })
    const y = onLoss(mineLast)
    if (y !== null) markers.push({ x: mine.length, y, color: trace.loss })
  }
  return (
    <Plot
      height={150}
      hover={false}
      ariaLabel="损失曲线，纵轴是对数刻度"
      x={{ min: 1, max: STEPS, label: "训练的步数", ticks: [1, 100, 200, 300, STEPS] }}
      y={{ ...LOSS_AXIS, log: true, ticks: [...LOSS_AXIS.ticks], format: fTick }}
      series={series}
      markers={markers}
      lines={[{ y: GOAL_LOSS, label: String(GOAL_LOSS) }, { y: CHANCE_LOSS, label: "0.693" }]}
    />
  )
}
