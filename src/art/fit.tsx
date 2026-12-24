import { Arrow, Axes, Dot, INK, Line, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Points, type Pt } from "./parts"

/** The chapter's twelve points (widgets/fit/descent.ts), and the line that fits them best. */
const XS = [0.16, 0.44, 0.67, 0.87, 1.09, 1.46, 1.65, 1.83, 2.16, 2.29, 2.58, 2.91]
const YS = [0.71, 1.12, 1.57, 2.04, 2.43, 2.79, 2.58, 3.08, 4.11, 3.47, 4.52, 4.93]
const BEST = { w: 1.473, b: 0.556 }

/** A knob turned to a number: 0 points straight up, ±3 are the ends of its turn. */
function Knob({ x, y, name, v }: { x: number; y: number; name: string; v: number }) {
  const at = (deg: number, r: number) => `${x + r * Math.sin((deg * Math.PI) / 180)} ${y - r * Math.cos((deg * Math.PI) / 180)}`
  return (
    <>
      <Line d={range(7).map((i) => `M${at(-135 + i * 45, 27)}L${at(-135 + i * 45, 31)}`).join("")} width={STROKE.join} />
      <circle cx={x} cy={y} r={21} className="fill-popover" stroke={trace.weights} strokeWidth={STROKE.join} />
      <circle cx={x} cy={y} r={21} fill={trace.weights} fillOpacity={0.14} />
      <Line d={`M${at(v * 45, 6)}L${at(v * 45, 18)}`} color={trace.weights} width={3.5} />
      <Word x={x + 38} y={y} size={16} middle start color={trace.weights}>
        {name}
      </Word>
    </>
  )
}

/** The model's picture: x from 0 to 3.1, y from 0 to 5.2. */
const mx = (x: number) => 142 + x * 48
const my = (y: number) => 152 - y * 24.5
const line = ({ w, b }: { w: number; b: number }) => `M${mx(0)} ${my(b)}L${mx(3.1)} ${my(3.1 * w + b)}`

/** The loss's picture, where a line of 0.7x + 1.6 misses the points: 76 to the unit across, 30 up. */
const lx = (x: number) => 26 + x * 76
const ly = (y: number) => 172 - y * 30
const GUESS = (x: number) => 0.7 * x + 1.6

/** The loss of the straight line round its lowest point: ½(ww·dw² + 2wb·dw·db + bb·db²), from the twelve points. */
const H = { ww: 5.975, wb: 3.018, bb: 2 }
const grad = (w: number, b: number) => [H.ww * (w - BEST.w) + H.wb * (b - BEST.b), H.wb * (w - BEST.w) + H.bb * (b - BEST.b)] as const
/** The map of it: b across, w up, 28 to the unit both ways, so that a gradient really stands square to a level line. */
const onMap = (w: number, b: number): Pt => [160 + (b - BEST.b) * 28, 90 - (w - BEST.w) * 28]
/** The level line on which the loss is `d` above its lowest. */
function level(d: number) {
  const [a, c] = [Math.sqrt(H.ww), H.wb / Math.sqrt(H.ww)]
  return `M${range(72)
    .map((i) => {
      const [u, v] = [Math.sqrt(2 * d) * Math.cos((i / 36) * Math.PI), Math.sqrt(2 * d) * Math.sin((i / 36) * Math.PI)]
      const db = v / Math.sqrt(H.bb - c * c)
      return onMap(BEST.w + (u - c * db) / a, BEST.b + db).join(" ")
    })
    .join("L")}Z`
}
/** Gradient descent from the lessons' start A (w = −1, b = 3.5) at a learning rate of 0.22. */
const PATH = range(20).reduce<[number, number][]>(
  (path) => {
    const [w, b] = path[path.length - 1]
    const [gw, gb] = grad(w, b)
    return [...path, [w - 0.22 * gw, b - 0.22 * gb]]
  },
  [[-1, 3.5]],
)

/** What each of the twelve points alone would have the start A do: minus its own gradient, w across, b up, 10 to the unit. */
const STEPS = XS.map((x, i) => {
  const error = -x + 3.5 - YS[i]
  return [42 - 20 * error * x, 104 + 20 * error] as const
})
const MEAN = [0, 1].map((k) => STEPS.reduce((sum, s) => sum + s[k], 0) / STEPS.length) as [number, number]

export default {
  // ŷ = wx + b: turning the two knobs is all that moves the line, from the start A to the best fit; the points stay
  model: (
    <>
      <Knob x={50} y={56} name="w" v={BEST.w} />
      <Knob x={50} y={126} name="b" v={BEST.b} />
      <Axes x={mx(0)} y={24} w={150} h={128} />
      <Points at={XS.map((x, i) => [mx(x), my(YS[i])] as const)} r={3.5} />
      <Line d={line({ w: -1, b: 3.5 })} dash />
      <Line d={line(BEST)} color={trace.weights} width={STROKE.subject} />
    </>
  ),

  // each point's error drawn as a real square: twice as far off is four times the area; the loss is their average
  loss: (
    <>
      {XS.map((x, i) => {
        const [top, bottom] = [Math.min(ly(YS[i]), ly(GUESS(x))), Math.max(ly(YS[i]), ly(GUESS(x)))]
        return <rect key={i} x={lx(x)} y={top} width={bottom - top} height={bottom - top} fill={trace.loss} fillOpacity={0.24} stroke={trace.loss} strokeWidth={STROKE.thin} />
      })}
      <Line d={`M${lx(0)} ${ly(GUESS(0))}L${lx(3.45)} ${ly(GUESS(3.45))}`} tone="ink" width={STROKE.subject} />
      {XS.map((x, i) => (
        <circle key={i} cx={lx(x)} cy={ly(YS[i])} r={3.5} fill={INK} />
      ))}
    </>
  ),

  // the lessons' own loss from above: every step goes square to the level line under it, over the valley and back, and
  // still reaches the bottom
  "gradient-descent": (
    <>
      {[1, 2, 3].map((k) => (
        <Line key={k} d={level(0.5525 * k * k)} />
      ))}
      <Line d={`M${PATH.map(([w, b]) => onMap(w, b).join(" ")).join("L")}`} color={trace.fourth} width={STROKE.join} />
      <Points at={PATH.map(([w, b]) => onMap(w, b))} r={3} color={trace.fourth} />
      <Line d="M155 85l10 10m0 -10l-10 10" tone="ink" width={STROKE.subject} />
      <Dot x={onMap(-1, 3.5)[0]} y={onMap(-1, 3.5)[1]} r={6} color={trace.fourth} tone="ink" />
    </>
  ),

  // the steps the twelve points call for one by one, all from the same place, and their average, which is the step
  // the whole set calls for
  sgd: (
    <>
      {STEPS.map((to, i) => (
        <Arrow key={i} x={42} y={104} to={[to[0], to[1]]} tone="mid" />
      ))}
      <Arrow x={42} y={104} to={MEAN} color={trace.fourth} width={4} />
      <Dot x={42} y={104} r={6} color={trace.fourth} tone="ink" />
    </>
  ),
} satisfies ChapterArt
