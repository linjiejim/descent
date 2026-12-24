import { Arrow, Bar, Box, Curve, Dot, INK, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { rng } from "@/engine/rng"
import { trace } from "@/lab/colors"
import { HILLS, HILL_ROOTS } from "@/widgets/math/derivatives"
import { Tokens, type Pt } from "./parts"

type Matrix = readonly [readonly [number, number], readonly [number, number]]

/** The lesson's F: the stem and the top bar, then the middle bar. */
const F: Pt[][] = [
  [[0, 0], [0, 2], [1, 2]],
  [[0, 1], [1, 1]],
]

const UNIT = 22
const [W, H] = [104, 132]

/**
 * A window on the plane, its whole-number grid lines and the F moved by a matrix; (ox, oy) is the origin. The lines are
 * cut to the window by arithmetic: what a clip path hides still counts as drawn when the page is checked for overlaps.
 */
function Plane({ x, y, ox, oy, m }: { x: number; y: number; ox: number; oy: number; m: Matrix }) {
  const move = ([a, b]: Pt) => [(m[0][0] * a + m[0][1] * b) * UNIT, -(m[1][0] * a + m[1][1] * b) * UNIT] as const
  const to = (p: Pt) => `${x + ox + move(p)[0]} ${y + oy + move(p)[1]}`
  /** The line through p along d, both before the matrix moves them, from edge to edge of the window. */
  const across = (p: Pt, d: Pt) => {
    const [px, py] = move(p)
    const [dx, dy] = move(d)
    const cuts = [dx && [(-ox - px) / dx, (W - ox - px) / dx], dy && [(-oy - py) / dy, (H - oy - py) / dy]].filter((c) => typeof c === "object")
    const from = Math.max(...cuts.map((c) => Math.min(...c)))
    const end = Math.min(...cuts.map((c) => Math.max(...c)))
    const inside = (dx !== 0 || (px > -ox && px < W - ox)) && (dy !== 0 || (py > -oy && py < H - oy))
    return inside && from < end ? `M${x + ox + px + from * dx} ${y + oy + py + from * dy}L${x + ox + px + end * dx} ${y + oy + py + end * dy}` : ""
  }
  return (
    <>
      <Paper x={x} y={y} w={W} h={H} r={4} />
      <Line d={range(21).map((k) => across([k - 10, 0], [0, 1]) + across([0, k - 10], [1, 0])).join("")} tone="soft" width={1} />
      <Line d={F.map((stroke) => `M${stroke.map(to).join("L")}`).join("")} color={trace.weights} width={4} />
      <Dot x={x + ox} y={y + oy} r={3} tone="ink" />
    </>
  )
}

/** The hills curve on the canvas, from −1.9 to 1.75: 74.5 to the unit across, 92.3 up. */
const hx = (x: number) => 24 + (x + 1.9) * 74.5
const hy = (x: number) => 150 - (HILLS.f(x) - 0.5) * 92.3
/** Where you stand on it, and how steep the canvas shows it there. */
const [SX, SY] = [hx(-0.2), hy(-0.2)]
const TILT = (HILLS.d(-0.2)! * 92.3) / 74.5

/** The angles between one random direction in d dimensions and `n` others, in radians, on either side of it; every number is drawn from the normal distribution. */
function angles(d: number, n: number) {
  const r = rng(20261208)
  const draw = () => range(d).map(() => r.normal())
  const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0)
  const first = draw()
  return range(n).map(() => {
    const v = draw()
    return Math.acos(dot(first, v) / Math.sqrt(dot(first, first) * dot(v, v))) * (r.next() < 0.5 ? -1 : 1)
  })
}
const FAN = [{ d: 2, x: 88, color: undefined }, { d: 100, x: 232, color: trace.data }].map((f) => ({ ...f, rays: angles(f.d, 40) }))

/** An accuracy on the canvas: the true 70% stands at x, one point is 5 wide. */
const share = (x: number, v: number) => x + (v - 0.7) * 500

export default {
  // 甲 (3, 1) laid flat and 乙 (1, 2) turned to 45°, 90° and 135° from it, lengths to scale: the dot products are 5, 0
  // and −5, 甲's length times 乙's shadow on it
  vectors: (
    <>
      <Line d="M49 148H128M207 142V78M49 142V78" dash tone="mid" />
      <Arrow x={128} y={148} to={[286, 148]} tone="ink" width={STROKE.subject} />
      {([[79, "5"], [0, "0"], [-79, "−5"]] as const).map(([dx, dot]) => {
        const dy = dx ? 79 : 112
        return (
          <g key={dot}>
            <Arrow x={128} y={148} to={[128 + dx, 148 - dy]} width={STROKE.subject} />
            <Word x={128 + dx * 1.16} y={dx ? 54 : 23} size={18} middle color={trace.third}>
              {dot}
            </Word>
          </g>
        )
      })}
      <Line d="M49 148H207" color={trace.third} width={5} />
      <Dot x={128} y={148} r={5} color={trace.third} tone="ink" />
    </>
  ),

  // the film's matrix, columns (1, 1) and (−1, 2): the F and the whole grid move together, lines stay straight and the
  // origin stays put
  matrices: (
    <>
      <Plane x={20} y={24} ox={42} oy={121} m={[[1, 0], [0, 1]]} />
      <Plane x={196} y={24} ox={64} oy={121} m={[[1, -1], [1, 2]]} />
      {(["1", "−1", "1", "2"] as const).map((n, i) => (
        <Word key={i} x={150 + (i % 2) * 21} y={58 + Math.floor(i / 2) * 20} size={14} middle>
          {n}
        </Word>
      ))}
      <Line d="M142 46H137V90H142M178 46H183V90H178" />
      <Arrow x={140} y={110} w={40} />
    </>
  ),

  // the lesson's hills curve and its tangent at −0.2: it slopes up to the right, so down is to the left; the three flat
  // places are two valleys, one lower than the other, and a hilltop
  derivatives: (
    <>
      <Curve x={24} y={30} w={272} h={120} from={-1.9} to={1.75} f={(x) => ((HILLS.f(x) - 0.5) * 92.3) / 120} tone="mid" />
      {HILL_ROOTS.map((x) => (
        <Line key={x} d={`M${hx(x) - 18} ${hy(x)}h36`} tone="ink" width={STROKE.join} />
      ))}
      <Line d={`M${SX} ${SY}l10 ${-10 * TILT}`} color={trace.fourth} width={STROKE.subject} />
      <Arrow x={SX} y={SY} to={[SX - 46, SY + 46 * TILT]} color={trace.fourth} width={STROKE.subject} />
      <Dot x={SX} y={SY} r={6} color={trace.fourth} tone="ink" />
    </>
  ),

  // √(1 + 甲² + 2乙²) at (1, 1): a small change in 甲 goes through squaring (× 2), adding (× 1) and the root (× ¼) and
  // comes out half as big, bars to scale
  "chain-rule": (
    <>
      {([1, 2, 2, 0.5] as const).map((v, i) => (
        <rect key={i} x={18 + i * 90} y={94 - v * 27} width={14} height={v * 54} rx={3} fill={INK} fillOpacity={0.44} />
      ))}
      {(["×2", "×1", "×¼"] as const).map((k, i) => (
        <Box key={k} x={45 + i * 90} y={69} w={50} h={50} size={18} color={trace.fourth}>
          {k}
        </Box>
      ))}
      {(["x²", "+", "√"] as const).map((f, i) => (
        <Word key={f} x={70 + i * 90} y={52} size={15} middle tone="mid">
          {f}
        </Word>
      ))}
    </>
  ),

  // 明月 stands in the poems 56 times; 195 places follow a 明, 374 come before a 月. The same 56 are 0.29 of the first
  // and 0.15 of the second: the strips' lengths are the two totals
  probability: (
    <>
      {([[0, 195, "0.29", 1], [1, 374, "0.15", 0]] as const).map(([row, total, p, asked]) => (
        <g key={p}>
          <Tokens x={24} y={20 + row * 76} h={26} gap={3} size={15} items={["明", "月"]} lit={[asked]} />
          <Bar x={24} y={52 + row * 76} w={(total / 374) * 272} h={32} r={4} />
          <Bar x={24} y={52 + row * 76} w={(56 / 374) * 272} h={32} r={4} tone="ink" color={trace.data} />
          <Word x={24 + (28 / 374) * 272} y={68 + row * 76} size={14} middle className="fill-background">
            {p}
          </Word>
        </g>
      ))}
    </>
  ),

  // every time the probability halves, one more bit
  "logs-entropy": (
    <>
      {(["1", "½", "¼", "⅛"] as const).map((p, i) => (
        <g key={p}>
          <Word x={34} y={36 + i * 36} size={16} middle tone="mid">
            {p}
          </Word>
          <Bar x={54} y={24 + i * 36} w={128 / 2 ** i} h={24} r={3} tone="mid" />
          {range(i).map((k) => (
            <Bar key={k} x={206 + k * 30} y={24 + i * 36} w={24} h={24} r={4} tone="ink" color={trace.loss} />
          ))}
        </g>
      ))}
    </>
  ),

  // the second experiment's exams, estimate and 95% interval, against the true 70%: a hundred questions drawn fairly
  // give wide intervals round it, 1600 leaning to the easy ones give narrow intervals that miss it
  statistics: (
    <>
      {(
        [
          [110, [0.74, 0.68, 0.73, 0.76, 0.75, 0.77, 0.62, 0.7, 0.68], 100],
          [236, [0.769, 0.754, 0.766, 0.774, 0.772, 0.776, 0.742, 0.76, 0.754], 1600],
        ] as const
      ).map(([x, exams, n]) => (
        <g key={n}>
          <Line d={`M${x} 18V144`} tone="ink" width={STROKE.join} />
          <Word x={x} y={157} size={13} middle tone="mid" color={n === 1600 ? trace.error : undefined}>
            {n}
          </Word>
          {exams.map((p, i) => {
            const reach = 1.96 * Math.sqrt((p * (1 - p)) / n)
            return (
              <g key={i}>
                <Line d={`M${share(x, p - reach)} ${27 + i * 13.5}H${share(x, p + reach)}`} color={n === 1600 ? trace.error : undefined} width={STROKE.subject} />
                <Dot x={share(x, p)} y={27 + i * 13.5} r={3.5} tone={n === 1600 ? "ink" : "mid"} color={n === 1600 ? trace.error : undefined} />
              </g>
            )
          })}
        </g>
      ))}
    </>
  ),

  // 40 random directions and their real angles from a given one: in two dimensions they point everywhere, in a hundred
  // nearly all of them stand at a right angle
  "high-dimensions": FAN.map(({ d, x, rays, color }) => (
    <g key={d}>
      <Line d={rays.map((a) => `M${x} 83L${x + 62 * Math.cos(a)} ${83 - 62 * Math.sin(a)}`).join("")} color={color} width={STROKE.thin} />
      <Arrow x={x} y={83} to={[x + 62, 83]} tone="ink" width={STROKE.subject} />
      <Word x={x} y={160} size={14} middle tone="mid" color={color}>
        {d}
      </Word>
    </g>
  )),
} satisfies ChapterArt
