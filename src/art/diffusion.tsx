import { Arrow, Bar, INK, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { rng } from "@/engine/rng"
import { trace } from "@/lab/colors"
import { COLS, ROWS, cellOf, draw, memorised, roundData } from "@/widgets/diffusion/generative-core"
import { Cells, Tokens, type Pt } from "./parts"

/*
 * What the chapter's trained models drew is written down here as numbers: their weights are 460 KB, too much for a
 * chapter page. The pictures of digits are 14 × 14, a figure from 0 to 8 for the ink of each pixel.
 */

/** A lot of dots of one size as one path: a stroke of no length with round ends. */
const Cloud = ({ at, r, color, tone = "ink" }: { at: readonly Pt[]; r: number; color?: string; tone?: "ink" | "mid" }) => <Line d={at.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join("")} color={color} tone={tone} width={2 * r} />

function Digit({ x, y, size, ink, color = INK }: { x: number; y: number; size: number; ink: string; color?: string }) {
  const px = size / 14
  return (
    <>
      <rect x={x} y={y} width={size} height={size} rx={size / 14} className="fill-popover" stroke={INK} strokeOpacity={0.16} />
      {/* one path for each strength, all its pixels in it */}
      {range(8).map((k) => (
        <path key={k} d={range(196).flatMap((i) => (Number(ink[i]) === k + 1 ? [`M${(x + (i % 14) * px).toFixed(2)} ${(y + Math.floor(i / 14) * px).toFixed(2)}h${px.toFixed(2)}v${px.toFixed(2)}h${(-px).toFixed(2)}z`] : [])).join("")} fill={color} fillOpacity={(k + 1) / 8} />
      ))}
    </>
  )
}

/** The first round of the lab: the cells its 40 examples fall in, how likely each cell really is (4000 draws), and a hundred new points. */
const CELL = 11
const SEEN = memorised("moons")
const TRUE = (() => {
  const count = Array<number>(COLS * ROWS).fill(0)
  for (const p of draw("moons", 4000, 999)) count[cellOf(p)]++
  return count
})()
const FRESH = roundData("moons").fresh.slice(0, 100)
const onBoard = (x: number) => ([a, b]: Pt): Pt => [x + ((a + 2) / 4) * COLS * CELL, 40.5 + ((1.5 - b) / 3) * ROWS * CELL]

/** The film's ring of points with noise mixed in: cos·data + sin·noise at a noise level from 0 to 1. */
const RING = (() => {
  const r = rng(3)
  return range(110).map(() => {
    const turn = r.next() * 2 * Math.PI
    return { at: [1.1 * Math.cos(turn) + 0.06 * r.normal(), 1.1 * Math.sin(turn) + 0.06 * r.normal()], noise: [r.normal(), r.normal()] }
  })
})()
const mixed = (x: number, level: number) =>
  RING.map(({ at, noise }): Pt => {
    const [c, s] = [Math.cos((level * Math.PI) / 2), Math.sin((level * Math.PI) / 2)]
    const [a, b] = [0, 1].map((k) => Math.max(-2.1, Math.min(2.1, c * at[k] + s * noise[k])))
    return [x + a * 17, 90 - b * 17]
  })

/** Asked for a 4 from the same five noises at strength 0, 1 and 3: what comes out, and what the lesson's classifier reads. */
const ASKED = [
  { strength: 0, reads: [7, 3, 3, 6, 8], ink: [
    "0000000000000000000001000000000000000000000000001343210000013788656200000045100561000001220128300000002555770000000002027300000000000550000000000145101000000235420000000001562100000000001100000000",
    "0000000000000000000000000000000000000000000012456663000000257433661000002430004510000012311354000000014788650000000000223800000000000148200000000102660000000001376300000000025631000000000011000000",
    "0000000000000000000001100000000124676530000001356557510000001011364000000000257520000000003663000000000046411000001003532010000142144223210001587755653100002686542110000001001000000000000000000000",
    "0000000000000000000012100000000000331000000000047212000000001750122000000027203310000000373464000000004878871000000027647830000001276685110000000466200000000001110000000000000000000000000000000000",
    "0000000000000000000000000000000000011210000000246788720000002442488100000012326840000000014584000000000168400000001005871000000000374531000000015425510000000268873000000001254200000000000000000000",
  ] },
  { strength: 1, reads: [9, 4, 4, 4, 4], ink: [
    "0000000000000000000000000000000000000000000000013211110000001763133100000056100551000002620238300000036677771000000244427400000001100171000000000003700000000001035000000000110330000000000001100000",
    "0000000000000000000000000000000001001100000001331035100000126300371000001471003710000004711257100000048888781100000134536800000000000066000000000102650000000000036400000000000232000000000000000000",
    "0000000000000000000000000000000000100110000000112014310000011110253100000101114410000000142352000000001336410000000000451100000000246210110000014630111100000132000010000001100000000000000000000000",
    "0000000000000000000011000000000000100221000000034003410000002830064000000058104710000000761275000000017867862000000257678621000001124752010000000156100000000002530000000000001100000000000000000000",
    "0000000000000000000000000000000000000011000000011103520000000211166100000015214830000000362275000000014645720000000124475000000000113820000000000156000000000002630000000000023100000000000000000000",
  ] },
  { strength: 3, reads: [4, 4, 4, 4, 4], ink: [
    "0000000000000000000000000000000000000001000000024100230000001660004300000036100272000001530117600000147566783000001467647400000001210072000000000002710000000000026000000000000240000000000000100000",
    "0000000000000000000000100000000011011210000002420007400000148200184000001581003810000006821268100000168787881100000345648810000000000186000000000102750000000001026410000000000022000000000000000000",
    "0000000000000000000000000000000000000132000000110003741000014300056100000262003820000003710066000000047556842100000234674211000000015401000000001362110000000014510000000000021000000000000000000000",
    "0000000000000000000000000000000000010342000000131004851000004620077100000077105820000002841187000000058645872000001478788411000000124860000000000078001000000113840100000000013000000000000000000000",
    "0000000000000000000000000000000000010132000000120003851000005410068200000265104840000003852187100000158766861000001344488200000000003850000000000068000000000102850100000000014100000000000000000000",
  ] },
]

/** A 7 drawn in the latent space of 16 numbers (tenths): the noise it starts from, two moments on the way, the end; and that end decoded. */
const LATENTS = [
  [-15, 12, -12, -7, 3, -14, -19, 9, -11, -13, -11, -9, 3, 0, -2, -9],
  [3, 13, -13, -5, 11, -15, -10, -7, -1, -21, -16, -16, 10, -11, -5, -14],
  [13, 11, -8, -9, 11, -14, 1, -11, 1, -27, -11, -17, 18, -20, -2, -9],
  [15, 8, -4, -10, 10, -11, 4, -9, 2, -28, -8, -16, 20, -21, -1, -4],
]
const DECODED = "0000000000000000000000100000000000011000000014310000100001587777775100014534545740000011001046200000000000761000000000038400000000001781000000000028400000000000782000000000018500000000000132000000"

/**
 * Thirteen of the lab's points on their way from the same noise to the two crescents, in fiftieths, x and y by turns: 30
 * steps of the net that learned straight lines between random pairs (every third step), and of the one trained again
 * on its own pairs (start and end, its ways are straight).
 */
const LEARNED = [
  [-73, 60, -66, 54, -60, 49, -55, 44, -51, 39, -49, 35, -49, 32, -49, 30, -51, 28, -54, 27, -58, 28],
  [-58, -35, -53, -32, -48, -28, -43, -25, -40, -21, -38, -17, -38, -13, -41, -9, -48, -5, -59, -2, -70, 0],
  [14, -71, 12, -64, 12, -57, 11, -51, 11, -45, 12, -40, 14, -37, 16, -35, 18, -35, 21, -36, 24, -38],
  [-57, -63, -51, -56, -46, -50, -42, -44, -38, -38, -36, -32, -35, -27, -35, -21, -37, -17, -37, -13, -33, -10],
  [-8, -46, -7, -41, -6, -37, -5, -33, -4, -29, -3, -25, -2, -23, 0, -22, 1, -23, 1, -27, 1, -31],
  [32, -47, 29, -43, 26, -38, 24, -34, 23, -31, 23, -28, 24, -26, 26, -26, 29, -28, 33, -32, 37, -36],
  [52, -74, 47, -67, 43, -60, 39, -53, 37, -48, 36, -43, 36, -39, 37, -36, 39, -34, 42, -34, 46, -35],
  [-37, 6, -34, 5, -30, 5, -28, 5, -26, 5, -25, 5, -26, 6, -28, 8, -32, 12, -37, 17, -43, 24],
  [19, 49, 17, 44, 15, 39, 13, 34, 12, 30, 10, 26, 8, 23, 6, 22, 5, 23, 5, 25, 6, 27],
  [64, 45, 58, 40, 52, 36, 47, 31, 43, 27, 41, 22, 41, 17, 44, 12, 51, 8, 62, 4, 72, 4],
  [-27, 57, -24, 51, -22, 46, -20, 41, -20, 36, -20, 33, -21, 30, -24, 30, -26, 31, -29, 33, -32, 37],
  [91, -43, 82, -39, 74, -35, 68, -32, 63, -28, 59, -26, 58, -24, 58, -23, 59, -21, 62, -20, 66, -20],
  [63, -48, 57, -43, 51, -39, 47, -35, 44, -31, 42, -29, 43, -27, 44, -25, 47, -25, 51, -26, 56, -28],
]
const STRAIGHTENED = [
  [-73, 60, -59, 28],
  [-58, -35, -71, -1],
  [14, -71, 24, -39],
  [-57, -63, -41, -9],
  [-8, -46, 1, -31],
  [32, -47, 38, -36],
  [52, -74, 46, -35],
  [-37, 6, -46, 25],
  [19, 49, 5, 27],
  [64, 45, 72, 4],
  [-27, 57, -33, 37],
  [91, -43, 66, -20],
  [63, -48, 57, -28],
]
const FIFTIETH = 0.78
const way = (x: number, flat: readonly number[]) => range(flat.length / 2).map((i): Pt => [x + flat[2 * i] * FIFTIETH, 90 - flat[2 * i + 1] * FIFTIETH])
/** The crescents themselves, half a circle each. */
const CRESCENTS = [1, -1].map((s) => range(33).flatMap((i) => [s * 50 * (Math.cos((i / 32) * Math.PI) - 0.5), s * 50 * (Math.sin((i / 32) * Math.PI) - 0.25)]))
const along = (points: readonly Pt[]) => `M${points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`

export default {
  // the lab's first round: keep only the cells the 40 examples were in, and new points fall beside them (red); learn how
  // likely every place is, and they fall where they should
  generative: (
    <>
      {[18, 170].map((x, g) => {
        const points = FRESH.map((p) => ({ p, out: g === 0 && !SEEN.has(cellOf(p)) }))
        return (
          <g key={x}>
            <Paper x={x} y={40.5} w={COLS * CELL} h={ROWS * CELL} r={4} />
            {TRUE.map((n, i) => {
              const strength = g ? Math.min(1, n / 130) : SEEN.has(i) ? 0.62 : 0
              return strength > 0.02 && <Bar key={i} x={x + (i % COLS) * CELL} y={40.5 + Math.floor(i / COLS) * CELL} w={CELL} h={CELL} r={0} color={trace.data} tone="ink" opacity={strength * 0.8} />
            })}
            <Cloud at={points.filter((q) => !q.out).map((q) => onBoard(x)(q.p))} r={1.7} />
            <Cloud at={points.filter((q) => q.out).map((q) => onBoard(x)(q.p))} r={2.2} color={trace.error} />
          </g>
        )
      })}
    </>
  ),

  // training mixes noise into the data until nothing is left of it (back along the top); making something new starts
  // from noise and takes a little of it off at a time
  denoising: (
    <>
      {[0.98, 0.3, 0.14, 0].map((level, i) => (
        <Cloud key={level} at={mixed(52 + i * 72, level)} r={1.6} color={i ? trace.data : undefined} tone={i ? "ink" : "mid"} />
      ))}
      <Arrow x={260} y={30} w={-200} />
      <Arrow x={60} y={150} w={200} color={trace.data} width={STROKE.subject} />
    </>
  ),

  // real pictures of the lab, asked for a 4 from the same five noises: at strength 0 it isn't listening, at 1 most are
  // 4s, at 3 all are (blue: read as a 4)
  guidance: (
    <>
      {ASKED.map(({ strength, reads, ink }, r) => (
        <g key={strength}>
          <Word x={34} y={39 + r * 51} size={20} middle tone="mid">
            {strength}
          </Word>
          {ink.map((d, i) => (
            <Digit key={i} x={62 + i * 48} y={17 + r * 51} size={44} ink={d} color={reads[i] === 4 ? trace.data : undefined} />
          ))}
        </g>
      ))}
    </>
  ),

  // the lesson's tiny system, a number drawn the same size everywhere: noise is taken off 16 numbers, the request in
  // hand at every step; one decoder at the end makes 196 pixels of them
  "latent-diffusion": (
    <>
      <Tokens x={74} y={22} h={34} size={20} items={["7"]} lit={[0]} />
      {LATENTS.map((v, i) => (
        <g key={i}>
          <Cells x={18 + i * 42} y={77} size={6} gap={0.4} color={trace.data} v={range(4).map((r) => v.slice(r * 4, r * 4 + 4).map((n) => n / 25))} />
          {i > 0 && <Arrow x={4.5 + i * 42} y={90} w={9} />}
          {i > 0 && <Line d={`M91 60L${9 + i * 42} 80`} color={trace.data} />}
        </g>
      ))}
      <path d="M180 74L206 46V134L180 106Z" fill={trace.weights} fillOpacity={0.88} />
      <Digit x={213} y={45} size={90} ink={DECODED} color={trace.data} />
    </>
  ),

  // the same noise walked to the same two crescents: the ways first learned are bent, so big steps leave them; trained
  // again on its own pairs, the net goes straight, and one step will do
  "flow-matching": (
    <>
      {[LEARNED, STRAIGHTENED].map((ways, g) => {
        const x = 87 + g * 148
        const at = ways.map((w) => way(x, w))
        return (
          <g key={g}>
            <Line d={CRESCENTS.map((c) => along(way(x, c))).join("")} tone="faint" width={11} />
            <Line d={at.map(along).join("")} color={g ? trace.data : undefined} width={STROKE.join} />
            <Cloud at={at.map((w) => w[0])} r={2.2} tone="mid" />
            <Cloud at={at.map((w) => w[w.length - 1])} r={3.6} color={g ? trace.data : undefined} />
          </g>
        )
      })}
    </>
  ),
} satisfies ChapterArt
