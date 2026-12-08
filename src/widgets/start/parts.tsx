import { trace } from "@/lab"
import { pct } from "./format"
import { charLabel, type Candidate, type Line } from "./play-model"

/*
 * The two pictures of 「先玩五分钟」: the poem on squared paper (12 squares a row, so a well-formed quatrain is
 * two rows: five characters, a comma, five characters, a full stop), and the bars of what could come next.
 */

/** Who put a character there. */
export type Origin = "you" | "model" | "picked"

export const ORIGIN_COLOR: Record<Origin, string> = {
  you: "var(--foreground)",
  model: trace.data,
  picked: trace.fourth,
}
export const ORIGIN_LABEL: Record<Origin, string> = {
  you: "你写的开头",
  model: "它接的",
  picked: "你替它挑的",
}
/** Lines found word for word in the corpus are underlined in this colour. */
export const FOUND_COLOR = trace.second

const CELL = 40
const COLS = 12
/** Room on each side, so the end mark of a poem that fills its last row has somewhere to go. */
const MARGIN = 24

export function PoemGrid({
  chars,
  origins,
  lines,
  next,
  ended,
  label,
}: {
  chars: string[]
  origins: Origin[]
  lines: Line[]
  /** draw the square the next character will go into */
  next: boolean
  /** the model wrote a newline: the poem is over */
  ended: boolean
  label: string
}) {
  // the end mark doesn't get a row of its own: past the last square it sits in the right margin
  const rows = Math.max(2, Math.ceil((chars.length + (next ? 1 : 0)) / COLS))
  const W = COLS * CELL
  const H = rows * CELL + (rows - 1) * 8
  const at = (i: number) => ({ x: (i % COLS) * CELL, y: Math.floor(i / COLS) * (CELL + 8) })
  // centre of the end mark: in the next square, or in the right margin when the rows are full
  const endAt = chars.length < rows * COLS ? { x: at(chars.length).x + CELL / 2, y: at(chars.length).y + CELL / 2 } : { x: W + MARGIN / 2, y: (rows - 1) * (CELL + 8) + CELL / 2 }
  return (
    <svg viewBox={`${-MARGIN} -1 ${W + 2 * MARGIN} ${H + 8}`} className="mx-auto block h-auto w-full max-w-[36rem]" role="img" aria-label={label}>
      {Array.from({ length: rows * COLS }, (_, i) => {
        const { x, y } = at(i)
        return <rect key={i} x={x} y={y} width={CELL} height={CELL} fill="none" stroke="var(--border)" strokeWidth={1} />
      })}
      {lines
        .filter((l) => l.found.length > 0)
        .map((l) => {
          // one underline per row the line sits on
          const segs: [number, number][] = []
          for (let i = l.start; i < l.end; i++) {
            const last = segs[segs.length - 1]
            if (last && Math.floor(last[1] / COLS) === Math.floor(i / COLS) && last[1] === i - 1) last[1] = i
            else segs.push([i, i])
          }
          return segs.map(([a, b]) => {
            const p = at(a)
            const q = at(b)
            return <line key={`${l.start}-${a}`} x1={p.x + 4} x2={q.x + CELL - 4} y1={p.y + CELL + 3} y2={q.y + CELL + 3} stroke={FOUND_COLOR} strokeWidth={3} strokeLinecap="round" />
          })
        })}
      {chars.map((ch, i) => {
        const { x, y } = at(i)
        return (
          <text key={i} x={x + CELL / 2} y={y + CELL / 2} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={origins[i] === "you" ? 400 : 500} fill={ORIGIN_COLOR[origins[i]]}>
            {ch}
          </text>
        )
      })}
      {next && (
        <g>
          <rect x={at(chars.length).x + 3} y={at(chars.length).y + 3} width={CELL - 6} height={CELL - 6} fill="none" stroke={trace.data} strokeWidth={1.5} strokeDasharray="4 3" />
          <text x={at(chars.length).x + CELL / 2} y={at(chars.length).y + CELL / 2} textAnchor="middle" dominantBaseline="central" fontSize={20} fill="var(--faint-foreground)">
            ？
          </text>
        </g>
      )}
      {ended && (
        <text x={endAt.x} y={endAt.y} textAnchor="middle" dominantBaseline="central" fontSize={20} fill={trace.data}>
          ↵
        </text>
      )}
    </svg>
  )
}

/** The legend under the poem: only the origins that are on the page now. */
export function PoemLegend({ origins, found }: { origins: Origin[]; found: boolean }) {
  const shown = (["you", "model", "picked"] as const).filter((o) => origins.includes(o))
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
      {shown.map((o) => (
        <span key={o} className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full" style={{ background: ORIGIN_COLOR[o] }} aria-hidden />
          {ORIGIN_LABEL[o]}
        </span>
      ))}
      {found && (
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-[3px] w-4 rounded-full" style={{ background: FOUND_COLOR }} aria-hidden />
          诗集里原样有这一句
        </span>
      )}
    </div>
  )
}

/**
 * The most likely next characters as bars on one absolute scale (a full bar is 100%), then everything else as one
 * grey bar. Clicking a character's bar adds that character.
 */
export function NextBars({ top, rest, restCount, onPick, disabled }: { top: Candidate[]; rest: number; restCount: number; onPick?: (id: number) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-1" role="group" aria-label="下一个字的概率">
      {top.map((c, i) => (
        <button
          key={c.id}
          type="button"
          disabled={disabled || !onPick}
          onClick={() => onPick?.(c.id)}
          aria-label={`接「${charLabel(c.ch)}」，概率 ${pct(c.p)}`}
          className="group flex items-center gap-2 rounded-sm px-1 py-0.5 text-left enabled:hover:bg-muted disabled:cursor-default"
        >
          <span className="w-10 shrink-0 text-center text-heading font-medium" style={{ color: i === 0 ? trace.data : undefined }}>
            {c.ch === "\n" ? <span className="text-caption text-muted-foreground">换行</span> : c.ch}
          </span>
          <span className="relative h-4 min-w-0 flex-1 rounded-sm bg-muted">
            <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${Math.max(0.5, c.p * 100)}%`, background: trace.data, opacity: i === 0 ? 1 : 0.6 }} />
          </span>
          <span className="tabular w-14 shrink-0 text-right text-small">{pct(c.p)}</span>
        </button>
      ))}
      <div className="flex items-center gap-2 px-1 py-0.5" aria-label={`其余 ${restCount} 个字合计 ${pct(rest)}`}>
        <span className="w-10 shrink-0 text-center text-caption text-muted-foreground">其余</span>
        <span className="relative h-4 min-w-0 flex-1 rounded-sm bg-muted">
          <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${Math.max(0.5, rest * 100)}%`, background: "var(--faint-foreground)", opacity: 0.6 }} />
        </span>
        <span className="tabular w-14 shrink-0 text-right text-small text-muted-foreground">{pct(rest)}</span>
      </div>
      <p className="m-0 px-1 text-caption text-muted-foreground">
        「其余」是另外 <span className="tabular">{restCount}</span> 个字，每个都有一个概率，合起来是这一条，不能点。「换行」表示这首到此结束。
      </p>
    </div>
  )
}
