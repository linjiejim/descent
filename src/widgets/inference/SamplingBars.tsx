import { trace } from "@/lab/colors"
import { pct, type Bar } from "./sampling-core"

/** One horizontal bar per character, its probability written beside it. */
export function SamplingBars({ bars, max, label }: { bars: Bar[]; max: number; label: string }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={label}>
      {bars.map((b) => (
        <li key={b.id} className="m-0 grid grid-cols-[2rem_1fr_4rem] items-center gap-2 text-small">
          <span className="text-center font-medium">{b.ch === "\n" ? "换行" : b.ch}</span>
          <span className="h-3 rounded-sm bg-muted">
            <span className="block h-3 rounded-sm" style={{ width: `${max > 0 ? Math.min(100, (b.p / max) * 100) : 0}%`, background: trace.data }} />
          </span>
          <span className="tabular text-right text-muted-foreground">{pct(b.p)}</span>
        </li>
      ))}
    </ul>
  )
}
