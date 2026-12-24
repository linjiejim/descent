import { Arrow, Bar, Curve, Dot, INK, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"

/** A formula's graph on a sheet: x from −2 to 2, the height from −`top` to `top`. */
function Graph({ x, y, s = 56, f, top, color }: { x: number; y: number; s?: number; f: (x: number) => number; top: number; color?: string }) {
  return (
    <>
      <Paper x={x} y={y} w={s} h={s} r={6} />
      <Line d={`M${x + s / 2} ${y + 6}V${y + s - 6}M${x + 6} ${y + s / 2}H${x + s - 6}`} tone="soft" />
      <Curve x={x + 7} y={y + 7} w={s - 14} h={s - 14} from={-2} to={2} f={(v) => (f(v) + top) / (2 * top)} color={color} />
    </>
  )
}
const relu = (z: number) => Math.max(0, z)

/** A folded line over [0, 1]: its corners' heights, evenly spaced. */
const zigzag = (x: number, y: number, w: number, h: number, corners: readonly number[]) => `M${corners.map((v, i) => `${x + (w * i) / (corners.length - 1)} ${y + h * (1 - v)}`).join("L")}`

export default {
  // one neuron: every input times its weight, added up with the bias, then through a gate (here a ReLU)
  neuron: (
    <>
      <Arrow x={56} y={58} to={[116, 82]} color={trace.weights} width={STROKE.subject} />
      <Arrow x={56} y={134} to={[116, 110]} color={trace.weights} width={STROKE.subject} />
      <Arrow x={140} y={36} to={[140, 65]} color={trace.weights} width={STROKE.subject} />
      <Word x={90} y={60} size={14} middle color={trace.weights}>
        w₁
      </Word>
      <Word x={90} y={136} size={14} middle color={trace.weights}>
        w₂
      </Word>
      <Word x={140} y={25} size={15} middle color={trace.weights}>
        b
      </Word>
      {([[38, 50, "x₁"], [38, 142, "x₂"]] as const).map(([x, y, name]) => (
        <g key={name}>
          <circle cx={x} cy={y} r={18} className="fill-popover" stroke={INK} strokeOpacity={0.5} strokeWidth={STROKE.join} />
          <Word x={x} y={y} size={15} middle>
            {name}
          </Word>
        </g>
      ))}
      <circle cx={140} cy={96} r={24} className="fill-popover" stroke={INK} strokeOpacity={0.7} strokeWidth={STROKE.join} />
      <Word x={140} y={95} size={22} middle>
        +
      </Word>
      <Arrow x={170} y={96} w={18} />
      <Graph x={196} y={66} s={60} f={relu} top={2} />
      <Arrow x={264} y={96} w={34} />
    </>
  ),

  // y = 2x + 1 and then 3y − 4 is only 6x − 1, one straight line; with a ReLU between the two it bends; every graph
  // has its own scale, the two results the same one
  nonlinearity: (
    <>
      {[24, 100].map((y, row) => (
        <g key={y}>
          <Graph x={20} y={y} f={(x) => 2 * x + 1} top={6} />
          {row === 0 ? (
            <Arrow x={82} y={y + 28} w={74} />
          ) : (
            <>
              <Arrow x={80} y={y + 28} w={9} />
              <Graph x={94} y={y} f={relu} top={2} color={trace.weights} />
              <Arrow x={154} y={y + 28} w={9} />
            </>
          )}
          <Graph x={168} y={y} f={(x) => 3 * x - 4} top={10} />
          <Line d={`M230 ${y + 25}h8M230 ${y + 31}h8`} width={STROKE.join} />
          <Graph x={244} y={y} f={(x) => 3 * (row === 0 ? 2 * x + 1 : relu(2 * x + 1)) - 4} top={8} color={row === 0 ? undefined : trace.weights} />
        </g>
      ))}
    </>
  ),

  // the same eight neurons: side by side in one layer they make nine pieces, two at a time in four layers sixteen
  depth: (
    <>
      {range(8).map((i) => (
        <Dot key={i} x={48} y={24 + i * 8.6} r={3.2} tone="mid" />
      ))}
      {range(8).map((i) => (
        <Dot key={i} x={27 + Math.floor(i / 2) * 14} y={118 + (i % 2) * 14} r={3.2} tone="ink" color={trace.weights} />
      ))}
      <Bar x={88} y={90} w={208} h={1.25} tone="soft" />
      <Line d={zigzag(92, 28, 200, 48, [0, 0, 1, 0, 1, 0, 1, 0, 1, 0])} width={STROKE.subject} />
      <Line d={zigzag(92, 104, 200, 48, range(17).map((i) => i % 2))} color={trace.weights} width={STROKE.subject} />
    </>
  ),
} satisfies ChapterArt
