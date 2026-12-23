import * as React from "react"
import { trace } from "@/lab"
import { MAZE } from "./q-learning-core"

/* The maze drawn as a grid of squares; the caller says what each square shows. */

export const SQUARE = 56

export function cellMark(i: number): string {
  if (i === MAZE.goal) return "旗"
  if (MAZE.treats.includes(i)) return "糖"
  if (MAZE.pits.includes(i)) return "坑"
  return ""
}

export function MazeGrid({ label, known, fill, children }: { label: string; known?: (i: number) => boolean; fill?: (i: number) => { color: string; opacity: number } | null; children?: (i: number, x: number, y: number) => React.ReactNode }) {
  const w = MAZE.width * SQUARE
  const h = MAZE.height * SQUARE
  return (
    <svg viewBox={`-1 -1 ${w + 2} ${h + 2}`} role="img" aria-label={label} className="mx-auto block w-full max-w-64">
      {Array.from({ length: MAZE.width * MAZE.height }, (_, i) => {
        const x = (i % MAZE.width) * SQUARE
        const y = Math.floor(i / MAZE.width) * SQUARE
        const seen = known?.(i) ?? true
        const f = seen ? fill?.(i) : null
        const wall = seen && MAZE.walls.includes(i)
        return (
          <g key={i}>
            <rect x={x} y={y} width={SQUARE} height={SQUARE} fill={wall ? "var(--muted-foreground)" : seen ? "var(--background)" : "var(--muted)"} stroke="var(--border)" />
            {f && <rect x={x + 1} y={y + 1} width={SQUARE - 2} height={SQUARE - 2} fill={f.color} opacity={f.opacity} />}
            {!seen && (
              <text x={x + SQUARE / 2} y={y + SQUARE / 2 + 5} textAnchor="middle" fontSize={14} fill="var(--faint-foreground)">
                ?
              </text>
            )}
            {seen && cellMark(i) && (
              <text x={x + SQUARE / 2} y={y + 17} textAnchor="middle" fontSize={13} fontWeight={600} fill={i === MAZE.goal ? trace.good : MAZE.pits.includes(i) ? trace.error : trace.fourth}>
                {cellMark(i)}
              </text>
            )}
            {seen && children?.(i, x, y)}
          </g>
        )
      })}
    </svg>
  )
}
