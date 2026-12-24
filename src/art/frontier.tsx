import { Axes, Dot, INK, Line, Mark, Paper, Press, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Contours, Pixels } from "./parts"

/** Right answers in % when 4, 8, 16, 32 and 64 pairs have to be looked up (public/data/frontier/beyond-attention/runs.json, two seeds averaged), and the numbers carried along after 64 pairs. */
const RECALL = [
  { right: [100, 100, 100, 100, 100], kept: 32768 },
  { right: [99.9, 99.7, 99.3, 96.3, 83.8], kept: 2176, color: trace.data },
  { right: [98, 91.1, 79.5, 57.7, 37.1], kept: 544, color: trace.data },
]
const pct = (i: number, v: number) => [36 + i * 45, 154 - v * 1.14] as const

/** The plane as the lesson's small network answers it (continual-learning-core.ts, seed 2, no old points mixed in), 72 × 36 looks at it: after learning 甲, and after learning 乙 as well. */
const MAPS = [
  { map: "0,0,0,16:4,14:7,13:10,12:13,10:17,9:20,8:22,7:23,7:23,7:23,6:25,6:25,6:25,5:26,5:26,5:26,5:26,4:27,4:27,5:26,6:25,8:23,9:21,10:20,11:18,12:16,14:12,15:9,0,0,0,0,0", a: 92, b: 49 },
  { map: "30:42,31:41,31:41,32:40,32:40,33:39,35:37,37:35,38:34,40:32,42:30,43:29,45:27,46:26,48:24,49:23,51:21,52:20,53:19,55:17,56:16,58:14,59:13,61:11,63:9,65:7,67:5,70:2,0,0,0,0,0,0,0,0", a: 49, b: 92 },
].map((m) => ({
  ...m,
  // each row "from:length", the stretch answered "yes"
  map: m.map.split(",").map((row) => {
    const [from, length = 0] = row.split(":").map(Number)
    return range(72).map((i) => (i >= from && i < from + length ? 0.5 : 0))
  }),
}))

/** The five published results of the lesson, step by step: who did it, 人, 模型 or 程序 (ai-for-research-cases.ts). */
const CASES = ["人模程人", "人模模程", "人模模程人", "人模程人人", "人模程模人"]

/** The lesson's arm (two links of 20 cm) and ball number 30, its camera 4 cm off to the right and up: 6.2 to the cm. */
const cm = (x: number, y: number) => [238 + x * 6.2, 152 - y * 6.2] as const
const BALL = cm(-25.39, 12.4)
const SEEN = cm(-21.39, 16.4)
/** Elbow and fingertip after four corrections: by the ball alone, and by ball and hand together. */
const FOOLED = [cm(-2.1, 19.89), cm(-21.87, 16.88)]
const TRUE = [cm(-6.48, 18.92), cm(-25.62, 13.13)]

function Arm({ to: [elbow, hand], color }: { to: readonly (readonly [number, number])[]; color?: string }) {
  return (
    <>
      <Line d={`M${cm(0, 0).join(" ")}L${elbow.join(" ")}L${hand.join(" ")}`} color={color} tone="soft" width={7} />
      <Dot x={elbow[0]} y={elbow[1]} r={5.5} tone={color ? "ink" : "mid"} color={color} />
    </>
  )
}

export default {
  // looking up pairs of a key and a value: looking back at everything stays right at any number, a memory of fixed size
  // gets them mixed up as they grow. The squares are what each has to carry along after 64 pairs, areas to scale
  "beyond-attention": (
    <>
      <Axes x={28} y={24} w={196} h={130} />
      {RECALL.map(({ right, kept, color }) => {
        const side = Math.sqrt(kept) * 0.27
        const y = pct(4, right[4])[1]
        // the big one stands clear of the small ones
        const x = color ? 224 : 247
        return (
          <g key={kept}>
            <Line d={`M${right.map((v, i) => pct(i, v).join(" ")).join("L")}L${x} ${y}`} color={color} tone="mid" width={STROKE.subject} />
            <rect x={x} y={y - side / 2} width={side} height={side} rx={Math.min(4, side / 5)} fill={color ?? INK} fillOpacity={color ? 1 : 0.44} />
          </g>
        )
      })}
      {range(5).map((i) => (
        <Word key={i} x={pct(i, 0)[0]} y={164} size={12} middle tone="mid">
          {4 * 2 ** i}
        </Word>
      ))}
    </>
  ),

  // where one small network says yes (blue) and where it should (the outlines): taught the disc on the left first, then the wave on the right, it has the second
  // and the first is gone, from 92% right to 49%
  "continual-learning": MAPS.map(({ map, a, b }, i) => {
    const y = 16 + i * 77
    return (
      <g key={i}>
        <Paper x={24} y={y} w={144} h={72} r={3} />
        <Pixels x={24} y={y} v={map} size={2} color={trace.data} />
        <Contours x={60} y={y + 36} a={28.8} b={28.8} k={[1]} color={trace.loss} />
        <Line d={`M${range(25).map((k) => `${96 + k * 3} ${y + 36 - 18 * Math.sin((k * 3 * 3) / 36)}`).join("L")}`} color={trace.loss} />
        {([["甲", a], ["乙", b]] as const).map(([name, v], k) => (
          <g key={name}>
            <Word x={192} y={y + 20 + k * 32} size={13} middle start tone="mid">
              {name}
            </Word>
            <rect x={212} y={y + 10 + k * 32} width={84} height={20} rx={3} fill={INK} fillOpacity={0.09} />
            <rect x={212} y={y + 10 + k * 32} width={v * 0.84} height={20} rx={3} fill={i === 1 && k === 0 ? trace.error : INK} fillOpacity={i === 1 && k === 0 ? 1 : 0.44} />
          </g>
        ))}
      </g>
    )
  }),

  // five published results taken apart into steps: asking the question is a person's work in every one, finding the way
  // the model's
  "ai-for-research": CASES.map((steps, r) =>
    [...steps].map((who, i) => {
      const [x, y] = [24 + i * 55.5, 20 + r * 29.5]
      return who === "人" ? (
        <Press key={`${r}${i}`} x={x} y={y} w={50} h={22}>
          人
        </Press>
      ) : (
        <g key={`${r}${i}`}>
          <rect x={x} y={y} width={50} height={22} rx={5} className={who === "程" ? "fill-popover" : undefined} fill={who === "模" ? trace.weights : undefined} fillOpacity={who === "模" ? 0.18 : 1} stroke={who === "程" ? INK : "none"} strokeOpacity={0.24} />
          <Word x={x + 25} y={y + 11} size={12} middle color={who === "模" ? trace.weights : undefined} tone="mid">
            {who === "模" ? "模型" : "程序"}
          </Word>
        </g>
      )
    }),
  ),

  // a camera that sees everything 4 cm off (dashed): corrected four times by the ball alone, the arm still reaches for
  // where the ball isn't; seeing its hand as well, off by just as much, it takes one from the other and touches it
  embodied: (
    <>
      <Line d="M60 160H270" width={STROKE.join} />
      <Arm to={FOOLED} />
      <Arm to={TRUE} color={trace.data} />
      <circle cx={SEEN[0]} cy={SEEN[1]} r={9.3} fill="none" stroke={trace.error} strokeWidth={STROKE.join} strokeDasharray="3 4" />
      <Dot x={BALL[0]} y={BALL[1]} r={9.3} tone="ink" color={trace.error} />
      <path d={`M${cm(0, 0)[0] - 16} 160a16 16 0 0 1 32 0z`} fill={INK} fillOpacity={0.88} />
    </>
  ),

  // one system, two rulers (the lesson's own example): as good as an educated adult in every test, and it can't take a
  // step without someone nodding. Whether it has got there depends on the ruler
  "agi-asi": (
    <>
      {([["能力", 48, 258, true], ["自主", 126, 104, false]] as const).map(([name, y, x, ok]) => (
        <g key={name}>
          <Word x={24} y={y + 14} size={15} middle start>
            {name}
          </Word>
          <Paper x={66} y={y} w={230} h={28} r={4} />
          <Line d={range(22).map((k) => `M${76 + k * 10} ${y}v${k % 5 ? 7 : 13}`).join("")} tone="mid" />
          <Line d={`M${76} ${y - 14}H${x}`} color={ok ? trace.good : trace.error} width={5} />
          <Mark x={x} y={y - 14} r={9} ok={ok} />
        </g>
      ))}
      <Line d="M226 18V162" tone="ink" dash width={STROKE.join} />
    </>
  ),
} satisfies ChapterArt
