/*
 * Shared drawing parts for this chapter's caption films: a headline that changes with the narration, a box with a
 * few lines in it, and arrows. What the model output is solid, what the program does is dashed (agent/loop's rule).
 */
import { trace } from "@/lab/colors"
import { Svg, T, enter } from "../kit"

export const FG = "var(--foreground)"
export const MUTED = "var(--muted-foreground)"
export const HI = trace.data
export const BAD = trace.error
export const OK = trace.good

/** Visible from a to z, fading both ways. */
export const during = (t: number, a: number, z = Infinity, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

/** The headline at the top: each entry [from, text, color?] holds until the next one. */
export function Heads({ t, list, until = Infinity, y = 9.5 }: { t: number; list: [number, string, string?][]; until?: number; y?: number }) {
  return (
    <>
      {list.map(([at, text, color], i) => (
        <T key={at} x={50} y={y} size={3.3} weight={600} color={color} o={during(t, at - 0.15, (list[i + 1]?.[0] ?? until) - 0.45)}>
          {text}
        </T>
      ))}
    </>
  )
}

export interface BoxProps {
  x: number
  y: number
  w: number
  h: number
  o: number
  title?: string
  lines?: string[]
  color?: string
  dashed?: boolean
  size?: number
  mono?: boolean
}

/** A box centred on (x, y): a title and up to a few short lines. */
export function Box({ x, y, w, h, o, title, lines = [], color = MUTED, dashed = false, size = 2.4, mono = false }: BoxProps) {
  if (o <= 0.002) return null
  const n = lines.length + (title ? 1 : 0)
  const step = size * 1.55
  const top = y - ((n - 1) * step) / 2
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1} fill="none" stroke={color} strokeWidth={0.3} strokeDasharray={dashed ? "0.9 0.7" : undefined} opacity={o} />
      </Svg>
      {title && (
        <T x={x} y={top} size={size * 1.08} weight={600} o={o}>
          {title}
        </T>
      )}
      {lines.map((line, i) => (
        <T key={i} x={x} y={top + (i + (title ? 1 : 0)) * step} size={size} o={o}>
          {mono ? <span className="font-mono">{line}</span> : line}
        </T>
      ))}
    </>
  )
}

export function Arrow({ from, to, o, color = MUTED, dashed = false }: { from: [number, number]; to: [number, number]; o: number; color?: string; dashed?: boolean }) {
  if (o <= 0.002) return null
  const [x1, y1] = from
  const [x2, y2] = to
  const a = Math.atan2(y2 - y1, x2 - x1)
  const head = (d: number) => `${x2 - 1.4 * Math.cos(a - d)} ${y2 - 1.4 * Math.sin(a - d)}`
  return (
    <Svg>
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={color} strokeWidth={0.35} strokeDasharray={dashed ? "0.9 0.7" : undefined} opacity={o} fill="none" />
      <path d={`M${head(0.45)}L${x2} ${y2}L${head(-0.45)}`} stroke={color} strokeWidth={0.35} opacity={o} fill="none" />
    </Svg>
  )
}
