import { trace } from "@/lab"

/*
 * One head's attention weights as a grid: row t is the position asking, column s the position it reads, the darker
 * the cell the larger the weight. Label size is in cells: at 14 cells across, 0.78 is 13 px or more once the map is
 * 260 px wide, so don't draw labels on anything narrower. Shared by the two experiments of attention/heads-mask.
 */
export function HeadsMaskMap({ att, head, T, labels, title, className }: { att: ArrayLike<number>; head: number; T: number; labels?: readonly string[]; title: string; className?: string }) {
  const pad = labels ? 1.3 : 0
  const size = T + pad
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={title}>
      <rect x={pad} y={pad} width={T} height={T} className="fill-sunken" />
      {Array.from({ length: T }, (_, t) =>
        Array.from({ length: T }, (_, s) => {
          const w = att[(head * T + t) * T + s]
          return w > 0.005 ? <rect key={`${t}-${s}`} x={pad + s} y={pad + t} width={0.94} height={0.94} style={{ fill: trace.fourth, fillOpacity: Math.min(1, w) }} /> : null
        }),
      )}
      {labels?.map((c, i) => (
        <g key={i} className="fill-muted-foreground" fontSize={0.78}>
          <text x={pad + i + 0.47} y={pad - 0.35} textAnchor="middle">
            {c}
          </text>
          <text x={pad - 0.25} y={pad + i + 0.76} textAnchor="end">
            {c}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** The characters as the grid labels them: the newline in front is an arrow. */
export const mapLabels = (text: string): string[] => ["↵", ...Array.from(text)]
