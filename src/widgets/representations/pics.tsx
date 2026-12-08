import * as React from "react"
import { trace } from "@/lab"
import { SIZE, maxAbs, type Img } from "./cnn"

/*
 * The small drawings the two experiments (and the film) share: an image as a grid of grey cells, a feature map as a
 * grid of signed cells, a window drawn on either. Colours: ink is the foreground, a kernel and its window are
 * `weights`, a positive map value is `second`, a negative one `loss`.
 */

export const INK = "var(--foreground)"
export const KERNEL_C = trace.weights
export const POS_C = trace.second
export const NEG_C = trace.loss
export const MARK_C = trace.fourth

/** Pointer position on an SVG whose viewBox is `-1 -1 size+2 size+2`, as (row, col) in cells. */
export function cellAt(e: { clientX: number; clientY: number }, el: SVGSVGElement | null, size: number): [number, number] | null {
  if (!el) return null
  const box = el.getBoundingClientRect()
  if (box.width === 0) return null
  const x = ((e.clientX - box.left) / box.width) * (size + 2) - 1
  const y = ((e.clientY - box.top) / box.height) * (size + 2) - 1
  const c = Math.min(size - 1, Math.max(0, Math.floor(x)))
  const r = Math.min(size - 1, Math.max(0, Math.floor(y)))
  return [r, c]
}

interface FrameProps {
  size?: number
  children?: React.ReactNode
  label: string
  svgRef?: React.Ref<SVGSVGElement>
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void
  onPointerMove?: (e: React.PointerEvent<SVGSVGElement>) => void
  onPointerUp?: (e: React.PointerEvent<SVGSVGElement>) => void
  interactive?: boolean
}

/** The square the cells sit in: the picture's edge and room for a window that hangs over it. */
export function Frame({ size = SIZE, children, label, svgRef, interactive, ...handlers }: FrameProps) {
  return (
    <svg
      ref={svgRef}
      viewBox={`-1 -1 ${size + 2} ${size + 2}`}
      className="block h-auto w-full select-none"
      style={interactive ? { touchAction: "none", cursor: "crosshair" } : undefined}
      role="img"
      aria-label={label}
      {...handlers}
    >
      <rect x={0} y={0} width={size} height={size} fill="var(--background)" stroke="var(--border)" strokeWidth={0.08} />
      {children}
    </svg>
  )
}

/** A picture: each cell grey by its value (0 = nothing, 1 = full ink). */
export const ImageCells = React.memo(function ImageCells({ img, size = SIZE, color = INK, opacity = 1 }: { img: Img; size?: number; color?: string; opacity?: number }) {
  const cells: React.ReactNode[] = []
  for (let i = 0; i < img.length; i++) {
    const v = img[i]
    if (v < 0.02) continue
    cells.push(<rect key={i} x={i % size} y={Math.floor(i / size)} width={1.02} height={1.02} fill={color} opacity={Math.min(1, v) * opacity} />)
  }
  return <g>{cells}</g>
})

/** A feature map: positive cells in one colour, negative in the other, strength by |value| ÷ `norm`. */
export const MapCells = React.memo(function MapCells({ map, size = SIZE, norm, opacity = 1 }: { map: Img; size?: number; norm?: number; opacity?: number }) {
  const n = norm && norm > 0 ? norm : maxAbs(map) || 1
  const cells: React.ReactNode[] = []
  for (let i = 0; i < map.length; i++) {
    const v = map[i] / n
    if (Math.abs(v) < 0.02) continue
    cells.push(<rect key={i} x={i % size} y={Math.floor(i / size)} width={1.02} height={1.02} fill={v > 0 ? POS_C : NEG_C} opacity={Math.min(1, Math.abs(v)) * opacity} />)
  }
  return <g>{cells}</g>
})

/** The 3×3 window centred on (r, c), or the single output cell it makes. */
export function WindowBox({ r, c, span = 3, color = KERNEL_C, width = 0.22 }: { r: number; c: number; span?: 1 | 3; color?: string; width?: number }) {
  const half = (span - 1) / 2
  return <rect x={c - half} y={r - half} width={span} height={span} fill="none" stroke={color} strokeWidth={width} pointerEvents="none" />
}
