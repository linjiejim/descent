import { catVar } from "jim-learn/kit/lib"

export const cellColor = (v: number) => `color-mix(in oklab, ${catVar(v >= 0 ? "blue" : "orange")} ${Math.round(Math.min(1, Math.abs(v) / CLIP) * 100)}%, var(--muted))`

/** A row of the token table as coloured cells: blue above zero, orange below, deeper the further from zero. */
export function Row({ values, label }: { values: ArrayLike<number>; label: string }) {
  return (
    <div className="flex min-w-0 gap-px" role="img" aria-label={`${label}：${values.length} 个数`}>
      {Array.from(values, (v, i) => (
        <span
          key={i}
          className="h-4 min-w-0 flex-1"
          title={v.toFixed(3)}
          style={{ background: cellColor(v) }}
        />
      ))}
    </div>
  )
}

/** Numbers this far from zero get the full colour (the table's numbers reach about ±0.56). */
const CLIP = 0.3
