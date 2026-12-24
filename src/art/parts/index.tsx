import { Dot, INK, Line, STROKE, Word, range, type Tone } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"

/*
 * What this course's drawings are made of, beside the kit's parts (jim-learn/kit/art): tokens, matrices, networks,
 * distributions, data points, the level lines of a loss, drawn the way the lessons' own experiments and films draw
 * them. Colours are the course's (lab/colors.ts): blue for data and tokens, purple for weights, orange for the loss,
 * and amber for a gradient or a slope, as math/chain-rule and fit/gradient-descent have it.
 *
 * Points that only have to look random come from a seed: `rng(7)` in @/engine/rng, never typed by hand.
 */

export type Pt = readonly [x: number, y: number]

/** How strongly a cell speaks for a number from −1 to 1: 0 is still there, faintly. */
const strength = (v: number) => 0.1 + 0.9 * Math.min(1, Math.abs(v))

/**
 * Text as the model reads it: a row of boxes, one per token. "" is a token whose word doesn't matter, null a place
 * that is still empty; `lit` are the ones in colour. The i-th box starts at x + i × (w + gap), unless `w` lists widths.
 */
export function Tokens({ x, y, items, w, h = 32, gap = 4, size = h * 0.5, lit = [], color = trace.data }: { x: number; y: number; items: readonly (string | null)[]; w?: number | readonly number[]; h?: number; gap?: number; size?: number; lit?: readonly number[]; color?: string }) {
  const width = (i: number) => (typeof w === "object" ? w[i] : (w ?? h))
  return items.map((word, i) => {
    const left = x + range(i).reduce((sum, k) => sum + width(k) + gap, 0)
    const tint = lit.includes(i) ? color : undefined
    const line = { x: left, y, width: width(i), height: h, rx: Math.min(6, h / 5), stroke: tint ?? INK, strokeWidth: STROKE.thin }
    return (
      <g key={i}>
        {word === null ? <rect {...line} fill="none" strokeOpacity={tint ? 1 : 0.44} strokeDasharray="3 4" /> : <rect {...line} className="fill-popover" strokeOpacity={tint ? 0.6 : 0.24} />}
        {word !== null && tint && <rect {...line} stroke="none" fill={tint} fillOpacity={0.16} />}
        {word && (
          <Word x={left + width(i) / 2} y={y + h / 2} size={size} middle color={tint}>
            {word}
          </Word>
        )}
      </g>
    )
  })
}

/**
 * Numbers as a grid of cells, row by row: a matrix, a heat map, an embedding (one row). The further from 0, the
 * stronger the cell. With a `color`, negative numbers stay grey, as the lessons draw them; null leaves a cell out.
 */
export function Cells({ x, y, v, size = 20, h = size, gap = 2, color }: { x: number; y: number; v: readonly (readonly (number | null)[])[]; size?: number; h?: number; gap?: number; color?: string }) {
  return v.map((row, r) => row.map((n, c) => n !== null && <rect key={`${r}-${c}`} x={x + c * (size + gap)} y={y + r * (h + gap)} width={size} height={h} rx={Math.min(2, size / 8)} fill={color && n >= 0 ? color : INK} fillOpacity={strength(n) * (color && n >= 0 ? 1 : 0.6)} />))
}

/** A distribution: one bar per value, side by side on the baseline `y`, a value of 1 being `h` high. `names` go under. */
export function Bars({ x, y, v, w = 18, h, gap = 6, lit = [], color = trace.data, names, size = 13 }: { x: number; y: number; v: readonly number[]; w?: number; h: number; gap?: number; lit?: readonly number[]; color?: string; names?: readonly string[]; size?: number }) {
  return v.map((n, i) => {
    const left = x + i * (w + gap)
    const on = lit.includes(i)
    return (
      <g key={i}>
        <path d={`M${left} ${y}v${-Math.max(1, n * h)}h${w}V${y}z`} fill={on ? color : INK} fillOpacity={on ? 1 : 0.24} />
        {names && (
          <Word x={left + w / 2} y={y + size * 0.95} size={size} middle tone="mid" color={on ? color : undefined}>
            {names[i]}
          </Word>
        )}
      </g>
    )
  })
}

type NetBox = { x: number; y: number; w: number; h: number; layers: readonly number[] }

/** Where neuron `i` of layer `l` of a <Net> is, to hang a word or an arrow on it. */
export function neuronAt({ x, y, w, h, layers }: NetBox, l: number, i: number): Pt {
  const gap = h / Math.max(1, Math.max(...layers) - 1)
  return [x + (layers.length > 1 ? (w * l) / (layers.length - 1) : w / 2), y + h / 2 + (i - (layers[l] - 1) / 2) * gap]
}

/**
 * Layers of neurons, each joined to every one in the next layer; the outer neurons' centres lie on the box. In colour:
 * the neurons for which `lit(layer, i)` holds, the wires for which `wire(layer, from, to)` does.
 */
export function Net({ r = 7, color = trace.weights, lit, wire, ...box }: NetBox & { r?: number; color?: string; lit?: (l: number, i: number) => boolean; wire?: (l: number, from: number, to: number) => boolean }) {
  const all = box.layers.flatMap((n, l) => range(n).map((i) => ({ l, i, at: neuronAt(box, l, i), on: lit?.(l, i) ?? false })))
  const wires = all.flatMap((a) => all.filter((b) => b.l === a.l + 1).map((b) => ({ a, b, on: wire?.(a.l, a.i, b.i) ?? false })))
  return (
    <>
      {/* the wires in colour go over the grey ones */}
      {[...wires.filter((e) => !e.on), ...wires.filter((e) => e.on)].map(({ a, b, on }) => (
        <path key={`${a.l}-${a.i}-${b.i}`} d={`M${a.at.join(" ")}L${b.at.join(" ")}`} stroke={on ? color : INK} strokeOpacity={on ? 1 : 0.24} strokeWidth={on ? STROKE.join : 1} />
      ))}
      {all.map(({ l, i, at, on }) => (
        <g key={`${l}-${i}`}>
          <circle cx={at[0]} cy={at[1]} r={r} className="fill-popover" stroke={on ? color : INK} strokeOpacity={on ? 1 : 0.6} strokeWidth={STROKE.join} />
          {on && <circle cx={at[0]} cy={at[1]} r={r} fill={color} />}
        </g>
      ))}
    </>
  )
}

/** Data points: samples, words on a map, the people in a poll. One size everywhere, so they read as the same thing. */
export function Points({ at, r = 4, color, tone = "ink" }: { at: readonly Pt[]; r?: number; color?: string; tone?: Tone }) {
  return at.map(([x, y], i) => <Dot key={i} x={x} y={y} r={r} color={color} tone={color ? tone : "mid"} />)
}

/** The level lines of a loss with its lowest point at (x, y), seen from above: ellipses of half-axes a·k, b·k, one for each k. */
export function Contours({ x, y, a, b, k = [0.25, 0.5, 0.75, 1], color = INK }: { x: number; y: number; a: number; b: number; k?: readonly number[]; color?: string }) {
  return k.map((s) => <ellipse key={s} cx={x} cy={y} rx={a * s} ry={b * s} fill="none" stroke={color} strokeOpacity={color === INK ? 0.3 : 0.7} strokeWidth={STROKE.thin} />)
}

/** A curved arrow: back to the start of a loop, over what lies between, from one token to another. Its middle bows `bow` to the left of the way it goes. */
export function Arc({ from, to, bow, tone = "mid", color = INK, width = STROKE.join, dash, head = true }: { from: Pt; to: Pt; bow: number; tone?: Tone; color?: string; width?: number; dash?: boolean; head?: boolean }) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  const len = Math.hypot(dx, dy) || 1
  // a quadratic curve's middle is half way to its control point
  const c: Pt = [(from[0] + to[0]) / 2 + (dy / len) * bow * 2, (from[1] + to[1]) / 2 - (dx / len) * bow * 2]
  const angle = Math.atan2(to[1] - c[1], to[0] - c[0])
  const wing = (turn: number) => `${to[0] - 7 * Math.cos(angle + turn)} ${to[1] - 7 * Math.sin(angle + turn)}`
  const line = { tone, color, width }
  const shaft = `M${from.join(" ")}Q${c.join(" ")} ${to.join(" ")}`
  const tip = head ? `M${wing(-0.7)}L${to.join(" ")}L${wing(0.7)}` : ""
  // dashed, the head is a line of its own: its short strokes would be lost between the dashes
  return dash ? (
    <>
      <Line d={shaft} {...line} dash />
      {head && <Line d={tip} {...line} />}
    </>
  ) : (
    <Line d={shaft + tip} {...line} />
  )
}

/** A frame round some of the things on the canvas: the context window, a kernel on a picture, a sandbox, the row being read. */
export function Frame({ x, y, w, h, r = 6, color = INK, dash, width = STROKE.join }: { x: number; y: number; w: number; h: number; r?: number; color?: string; dash?: boolean; width?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke={color} strokeOpacity={color === INK ? 0.44 : 1} strokeWidth={width} strokeDasharray={dash ? "3 4" : undefined} />
}

/** A picture made of pixels, `v` from 0 (nothing) to 1 row by row: one path for each of eight shades, so that a whole image stays light. Negative pixels are grey under a `color`, as in Cells. */
export function Pixels({ x, y, v, size, color = INK }: { x: number; y: number; v: readonly (readonly number[])[]; size: number; color?: string }) {
  const shades = new Map<number, string>()
  v.forEach((row, r) =>
    row.forEach((n, c) => {
      const shade = Math.round(Math.max(-1, Math.min(1, n)) * 8)
      if (shade) shades.set(shade, `${shades.get(shade) ?? ""}M${+(x + c * size).toFixed(2)} ${+(y + r * size).toFixed(2)}h${size}v${size}h${-size}z`)
    }),
  )
  return [...shades].map(([shade, d]) => <path key={shade} d={d} fill={shade > 0 ? color : INK} fillOpacity={(Math.abs(shade) / 8) * (color !== INK && shade > 0 ? 1 : 0.8)} />)
}
