/* Small pieces the four films of 可解释性 share. */
import { Svg, T, enter, type StageProps } from "../kit"

export const FG = "var(--foreground)"
export const MUTED = "var(--muted-foreground)"

export const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.3) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))

/** The headline at the top: each entry holds until the next one starts; the last until `end`. */
export function Head({ t, items, end = 1e9, y = 9 }: { t: number; items: [number, string][]; end?: number; y?: number }) {
  return (
    <>
      {items.map(([from, text], i) => (
        <T key={text} x={50} y={y} size={3.4} weight={600} o={during(t, from - 0.15, (items[i + 1]?.[0] ?? end) - 0.45, 0.35, 0.25)} className="tabular">
          {text}
        </T>
      ))}
    </>
  )
}

/** A horizontal bar with its name on the left and value on the right. */
export function HBar({ x, y, w, frac, color, name, value, o = 1 }: { x: number; y: number; w: number; frac: number; color: string; name: string; value: string; o?: number }) {
  return (
    <>
      <Svg>
        <rect x={x} y={y - 1.6} width={w} height={3.2} rx={0.4} fill="var(--muted)" opacity={o} />
        <rect x={x} y={y - 1.6} width={Math.max(0.1, w * frac)} height={3.2} rx={0.4} fill={color} opacity={o} />
      </Svg>
      <T x={x - 1.5} y={y} size={2.6} anchor="end" o={o}>
        {name}
      </T>
      <T x={x + w + 1.5} y={y} size={2.8} anchor="start" weight={600} o={o} className="tabular">
        {value}
      </T>
    </>
  )
}

/** The two experiments of a lesson, named as the page names them, each with one line under it. */
export function Todo({ t, items }: StageProps & { items: { at: number; title: string; sub: string; subAt: number }[] }) {
  return (
    <>
      {items.map((it, i) => (
        <div key={it.title}>
          <T x={14} y={18 + i * 17} size={3.4} anchor="start" weight={600} o={enter(t, it.at, 0.4)}>
            {i + 1}　{it.title}
          </T>
          <T x={19} y={25 + i * 17} size={2.8} anchor="start" color={MUTED} o={enter(t, it.subAt, 0.4)}>
            {it.sub}
          </T>
        </div>
      ))}
    </>
  )
}
