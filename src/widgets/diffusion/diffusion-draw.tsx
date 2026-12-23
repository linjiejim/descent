/** Drawing shared by the chapter's experiments and films: point clouds and 14×14 images as a few SVG paths. */
import { trace } from "@/lab/colors"

/** One path with a round-capped zero-length stroke per point: draw it with strokeLinecap="round". */
export function dotsPath(points: ArrayLike<number>, cx: number, cy: number, scale: number): string {
  let d = ""
  for (let i = 0; i < points.length; i += 2) {
    const x = cx + Math.max(-2.4, Math.min(2.4, points[i])) * scale
    const y = cy - Math.max(-1.8, Math.min(1.8, points[i + 1])) * scale
    d += `M${x.toFixed(2)} ${y.toFixed(2)}h0`
  }
  return d
}

export function Dots({ points, cx, cy, scale, r, color = trace.data, opacity = 1 }: { points: ArrayLike<number>; cx: number; cy: number; scale: number; r: number; color?: string; opacity?: number }) {
  return <path d={dotsPath(points, cx, cy, scale)} fill="none" stroke={color} strokeWidth={2 * r} strokeLinecap="round" opacity={opacity} />
}

/** A square plot of the plane, x in [−2, 2], y in [−1.5, 1.5]. */
export function CloudPlot({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 400 300" role="img" aria-label={label} className={className ?? "w-full rounded-md bg-sunken"}>
      {children}
    </svg>
  )
}

const LEVELS = 8

/** A 14×14 image (pixels in −1..1) as squares whose opacity is the ink, grouped into one path per grey level. */
export function Digit({ image, x, y, size, o = 1 }: { image: ArrayLike<number>; x: number; y: number; size: number; o?: number }) {
  const px = size / 14
  const paths = Array.from({ length: LEVELS }, () => "")
  for (let i = 0; i < 196; i++) {
    const ink = Math.max(0, Math.min(1, (image[i] + 1) / 2))
    const level = Math.round(ink * LEVELS)
    if (level < 1) continue
    paths[level - 1] += `M${(x + (i % 14) * px).toFixed(2)} ${(y + Math.floor(i / 14) * px).toFixed(2)}h${px.toFixed(2)}v${px.toFixed(2)}h-${px.toFixed(2)}z`
  }
  return (
    <g opacity={o}>
      <rect x={x} y={y} width={size} height={size} fill="var(--muted)" />
      {paths.map((d, l) => (d ? <path key={l} d={d} fill="var(--foreground)" opacity={(l + 1) / LEVELS} /> : null))}
    </g>
  )
}

/** A row or grid of images for the page. `images` is flat, 196 numbers each. */
export function DigitGrid({ images, columns, label }: { images: Float32Array; columns: number; label: string }) {
  const n = images.length / 196
  const rows = Math.ceil(n / columns)
  return (
    <svg viewBox={`0 0 ${columns * 60 - 4} ${rows * 60 - 4}`} role="img" aria-label={label} className="w-full" style={{ maxWidth: columns * 72 }}>
      {Array.from({ length: n }, (_, i) => (
        <Digit key={i} image={images.subarray(i * 196, (i + 1) * 196)} x={(i % columns) * 60} y={Math.floor(i / columns) * 60} size={56} />
      ))}
    </svg>
  )
}
