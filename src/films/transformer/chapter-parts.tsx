/** Small drawing parts shared by the films of chapter 3.3 (three-shapes and after). */
import { Draw, Svg, T, enter } from "../kit"

export const MUTED = "var(--muted-foreground)"
export const FAINT = "var(--faint-foreground)"
export const FG = "var(--foreground)"
export const BG = "var(--background)"
export const SUNK = "var(--muted)"

/** 1 before `out`, fading to 0 just after it. */
export const fade = (t: number, out: number) => 1 - enter(t, out, 0.5)

export function Box({ x, y, w, h, o = 1, stroke = MUTED, sw = 0.25, fill = BG, dash, rx = 1 }: { x: number; y: number; w: number; h: number; o?: number; stroke?: string; sw?: number; fill?: string; dash?: string; rx?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={Math.max(0, w)} height={Math.max(0, h)} rx={rx} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} opacity={o} />
    </Svg>
  )
}

export function Part({ x, y, w = 16, h = 6, label, color = MUTED, o = 1, size = 2.8, fill }: { x: number; y: number; w?: number; h?: number; label: string; color?: string; o?: number; size?: number; fill?: string }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={h} o={o} stroke={color} sw={0.4} fill={fill} />
      <T x={x} y={y} size={size} weight={500} o={o}>
        {label}
      </T>
    </>
  )
}

export function Line({ d, p, color = MUTED, sw = 0.25, o = 1, dash }: { d: string; p: number; color?: string; sw?: number; o?: number; dash?: string }) {
  if (o <= 0.001 || p <= 0.001) return null
  return (
    <Svg>
      <g opacity={o}>
        <Draw d={d} p={Math.min(1, p)} stroke={color} strokeWidth={sw} strokeDasharray={dash} fill="none" />
      </g>
    </Svg>
  )
}
