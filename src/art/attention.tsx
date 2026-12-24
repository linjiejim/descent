import { Arrow, Bar, Box, INK, Line, Paper, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Cells, Pixels, Tokens } from "./parts"

/** The first round of the lab, asked for 乙: each entry, and the weight that dot product and softmax give it. */
const ROUND = [
  ["丙4", 0.009],
  ["甲2", 0.009],
  ["乙5", 0.487],
  ["甲5", 0.009],
  ["乙8", 0.487],
] as const

/** The lesson's trained model on 甲3 乙7 丙1 丁5 问乙: the question's query, every place's key and value (drawn by size, without the sign), and the weights. */
const QUERY = [-4.64, -3.25, -1.13]
const PLACES = [
  { name: "甲3", k: [0.05, 2.17, -1.81], v: [3.43, -6.39, -5.23], w: 0 },
  { name: "乙7", k: [-3.56, -3.54, -0.41], v: [-7, -4.2, -5.09], w: 0.99 },
  { name: "丙1", k: [2.47, 1.07, 4.51], v: [-5.57, 5.53, -5.36], w: 0 },
  { name: "丁5", k: [-1.92, -4.39, 3.44], v: [-4.95, -9.75, 2.66], w: 0 },
  { name: "问乙", k: [-0.73, -4.67, -0.3], v: [1.41, 1.56, 6.52], w: 0 },
]
const small = (v: number[], top: number) => [v.map((n) => Math.abs(n) / top)]

/** What each head of the poem model reads at the first eight places of its line (the start sign, then 床前看月光，疑): two layers, four heads each. */
const HEADS = [
  [[1], [0.63, 0.37], [0.23, 0.5, 0.28], [0.12, 0.13, 0.56, 0.2], [0.07, 0.02, 0.12, 0.46, 0.33], [0.1, 0.01, 0.02, 0.17, 0.55, 0.15], [0.1, 0.04, 0.01, 0.04, 0.3, 0.38, 0.12], [0.13, 0.13, 0.07, 0.02, 0.04, 0.1, 0.42, 0.1]],
  [[1], [0.59, 0.41], [0.11, 0.66, 0.23], [0.12, 0.4, 0.34, 0.15], [0.1, 0.26, 0.29, 0.2, 0.14], [0.12, 0.1, 0.13, 0.25, 0.25, 0.16], [0.64, 0.01, 0.02, 0.03, 0.13, 0.07, 0.09], [0.08, 0.13, 0.04, 0.05, 0.08, 0.19, 0.33, 0.1]],
  [[1], [0.24, 0.76], [0.28, 0.45, 0.28], [0.82, 0.06, 0.1, 0.03], [0.7, 0.06, 0.18, 0.02, 0.04], [0.38, 0.24, 0.18, 0.07, 0.09, 0.04], [0.05, 0.34, 0.13, 0.31, 0.09, 0.06, 0.02], [0.03, 0.22, 0.07, 0.28, 0.15, 0.16, 0.02, 0.06]],
  [[1], [0.65, 0.35], [0.88, 0.08, 0.04], [0.5, 0.35, 0.1, 0.05], [0.28, 0.25, 0.27, 0.12, 0.09], [0.12, 0.09, 0.27, 0.3, 0.13, 0.1], [0.09, 0.02, 0.07, 0.19, 0.28, 0.15, 0.21], [0.13, 0.01, 0.01, 0.03, 0.15, 0.26, 0.41, 0.01]],
  [[1], [0.65, 0.35], [0.52, 0.27, 0.22], [0.43, 0.23, 0.17, 0.18], [0.47, 0.13, 0.08, 0.1, 0.23], [0.3, 0.06, 0.05, 0.05, 0.13, 0.41], [0.1, 0.02, 0.01, 0.02, 0.04, 0.08, 0.74], [0.05, 0.02, 0.01, 0.01, 0.03, 0.15, 0.7, 0.03]],
  [[1], [0.75, 0.25], [0.42, 0.35, 0.23], [0.13, 0.28, 0.33, 0.26], [0.36, 0.16, 0.09, 0.14, 0.26], [0.32, 0.13, 0.07, 0.1, 0.2, 0.18], [0.35, 0.09, 0.14, 0.04, 0.13, 0.01, 0.24], [0.18, 0.05, 0.02, 0.04, 0.14, 0.05, 0.25, 0.27]],
  [[1], [0.88, 0.12], [0.76, 0.05, 0.19], [0.63, 0.03, 0.16, 0.18], [0.71, 0.07, 0.08, 0.09, 0.05], [0.62, 0.09, 0.06, 0.07, 0.08, 0.08], [0.26, 0.02, 0.03, 0.03, 0.03, 0.01, 0.62], [0.31, 0.02, 0.03, 0.03, 0.02, 0.01, 0.44, 0.14]],
  [[1], [0.96, 0.04], [0.88, 0.08, 0.04], [0.87, 0.07, 0.02, 0.04], [0.84, 0.04, 0.02, 0.03, 0.07], [0.83, 0.02, 0.01, 0.02, 0.03, 0.09], [0.18, 0.09, 0.05, 0.07, 0.12, 0.22, 0.27], [0.27, 0.01, 0, 0.01, 0.02, 0.05, 0.61, 0.03]],
]

/** `rows` × `n` squares of 6 with 2 between them, as one path. */
const squares = (x: number, y: number, n: number, rows = n) => range(rows * n).map((i) => `M${x + (i % n) * 8} ${y + Math.floor(i / n) * 8}h6v6h-6z`).join("")

export default {
  // asked for 乙, the two entries that match share the weight, half each, and the answer is their average: 6.4 of the
  // true 6.5, because the others keep one hundredth each
  "attention-idea": (
    <>
      <Tokens x={26} y={24} w={46} h={34} gap={9.5} size={16} items={ROUND.map(([name]) => name)} lit={[2, 4]} />
      {ROUND.map(([name, w], i) => (
        <Line key={name} d={`M${49 + i * 55.5} 64C${49 + i * 55.5} 100 ${184 + (i - 2) * 6} 88 ${184 + (i - 2) * 6} 116`} color={w > 0.1 ? trace.data : undefined} width={w > 0.1 ? w * 14 : 1} />
      ))}
      <Box x={158} y={120} w={52} h={36} size={18} color={trace.data}>
        6.4
      </Box>
      <Tokens x={26} y={122} w={58} h={32} size={16} items={["乙？"]} />
      <Arrow x={94} y={138} w={54} />
    </>
  ),

  // the question's query against every key gives the weights, nearly all of it on 乙7; what is fetched is that
  // place's value, and it says 7
  qkv: (
    <>
      <Cells x={78} y={22} size={13} h={16} gap={2} v={small(QUERY, 5)} color={trace.data} />
      <Word x={64} y={30} size={14} middle color={trace.data}>
        q
      </Word>
      <Word x={99.5} y={50} size={13} middle tone="mid">
        k
      </Word>
      <Word x={225.5} y={50} size={13} middle tone="mid">
        v
      </Word>
      {PLACES.map(({ name, k, v, w }, i) => (
        <g key={name}>
          <Tokens x={20} y={60 + i * 20} w={40} h={17} size={11} items={[name]} lit={i === 1 ? [0] : []} />
          <Cells x={78} y={61 + i * 20} size={13} h={15} gap={2} v={small(k, 5)} />
          <Bar x={132} y={61 + i * 20} w={62} h={15} r={2} tone="faint" />
          <Bar x={132} y={61 + i * 20} w={Math.max(1.5, w * 62)} h={15} r={Math.min(2, w * 4)} tone="ink" color={trace.data} />
          <Cells x={204} y={61 + i * 20} size={13} h={15} gap={2} v={small(v, 10)} color={i === 1 ? trace.data : undefined} />
        </g>
      ))}
      <Arrow x={254} y={88.5} w={16} color={trace.data} />
      <Word x={288} y={88.5} size={24} middle color={trace.data} weight={600}>
        7
      </Word>
    </>
  ),

  // eight heads on the same text, each with its own idea of where to look, and none may look ahead of its place
  "heads-mask": HEADS.map((v, i) => {
    const [x, y] = [20 + (i % 4) * 72, 22 + Math.floor(i / 4) * 72]
    return (
      <g key={i}>
        <Paper x={x} y={y} w={64} h={64} r={3} />
        <path d={`M${x + 8} ${y}${range(7).map((k) => `v8${k < 6 ? "h8" : ""}`).join("")}V${y + 56}H${x + 64}V${y}z`} fill={INK} fillOpacity={0.09} />
        <Pixels x={x} y={y} v={v} size={8} color={trace.data} />
      </g>
    )
  }),

  // twice as long, four times as many scores; written one token at a time, every new token still has to add a row
  "attention-cost": (
    <>
      {([[4, 34], [8, 82], [16, 162]] as const).map(([n, x]) => (
        <g key={n}>
          <path d={squares(x, 150 - n * 8, n, n - 1)} fill={INK} fillOpacity={0.3} />
          <path d={squares(x, 142, n, 1)} fill={trace.data} />
          <Word x={x + n * 4 - 1} y={162} size={13} middle tone="mid">
            {n}
          </Word>
        </g>
      ))}
    </>
  ),
} satisfies ChapterArt
