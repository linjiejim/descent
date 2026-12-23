/** One picture of chapter 5.2's set as pixels, with the patch grid on top. The noise the model sees is left out. */
import { trace } from "@/lab/colors"
import { SIDE } from "./shapes-set"

export const HUES = [trace.error, trace.good, trace.data, trace.fourth]

export function Pixels({ cov, color, x = 0, y = 0, size = SIDE }: { cov: number[]; color: number; x?: number; y?: number; size?: number }) {
  const c = size / SIDE
  return (
    <g stroke="none">
      <rect x={x} y={y} width={size} height={size} fill="var(--muted)" />
      {cov.map((v, i) => (v > 0.01 ? <rect key={i} x={x + (i % SIDE) * c} y={y + Math.floor(i / SIDE) * c} width={c * 1.02} height={c * 1.02} fill={HUES[color]} opacity={v} /> : null))}
    </g>
  )
}

export function Picture({ cov, color, patch, label, className }: { cov: number[]; color: number; patch?: number; label: string; className?: string }) {
  return (
    <svg viewBox={`-0.2 -0.2 ${SIDE + 0.4} ${SIDE + 0.4}`} className={className ?? "aspect-square w-full"} role="img" aria-label={label}>
      <Pixels cov={cov} color={color} />
      {patch &&
        Array.from({ length: SIDE / patch - 1 }, (_, i) => (
          <path key={i} d={`M${(i + 1) * patch} 0V${SIDE}M0 ${(i + 1) * patch}H${SIDE}`} stroke="var(--foreground)" strokeWidth={0.12} />
        ))}
    </svg>
  )
}
