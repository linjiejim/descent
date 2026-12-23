/** Drawing parts shared by chapter 5.2's films: the chapter-3.3 boxes and lines, and pictures of the shape set. */
import { Svg } from "../kit"
import { HUES, Pixels } from "@/widgets/multimodal/Picture"
import { SIDE } from "@/widgets/multimodal/shapes-set"

export { BG, Box, FAINT, FG, Line, MUTED, Part, SUNK, fade } from "../transformer/chapter-parts"
export { HUES }

/** A whole picture with its top-left corner at (x, y), side `size` in stage units; `grid` 0..1 draws the cuts. */
export function Pic({ cov, color, x, y, size, o = 1, patch, grid = 0 }: { cov: number[]; color: number; x: number; y: number; size: number; o?: number; patch?: number; grid?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <g opacity={o}>
        <Pixels cov={cov} color={color} x={x} y={y} size={size} />
        {patch &&
          grid > 0 &&
          Array.from({ length: SIDE / patch - 1 }, (_, i) => {
            const at = ((i + 1) * patch * size) / SIDE
            return <path key={i} d={`M${x + at} ${y}v${size * grid}M${x} ${y + at}h${size * grid}`} stroke="var(--foreground)" strokeWidth={0.2} />
          })}
      </g>
    </Svg>
  )
}

/** One patch of a picture, its top-left corner at (x, y). */
export function Patch({ cov, color, patch, k, x, y, size, o = 1 }: { cov: number[]; color: number; patch: number; k: number; x: number; y: number; size: number; o?: number }) {
  if (o <= 0.001) return null
  const n = SIDE / patch
  const c = size / patch
  return (
    <Svg>
      <g opacity={o}>
        <rect x={x} y={y} width={size} height={size} fill="var(--muted)" stroke="none" />
        {Array.from({ length: patch * patch }, (_, i) => {
          const v = cov[(Math.floor(k / n) * patch + Math.floor(i / patch)) * SIDE + (k % n) * patch + (i % patch)]
          return v > 0.01 ? <rect key={i} x={x + (i % patch) * c} y={y + Math.floor(i / patch) * c} width={c * 1.02} height={c * 1.02} fill={HUES[color]} opacity={v} stroke="none" /> : null
        })}
      </g>
    </Svg>
  )
}
