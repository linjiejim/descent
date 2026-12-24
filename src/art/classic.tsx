import { Arrow, Bar, Box, Dot, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { rng } from "@/engine/rng"
import { trace } from "@/lab/colors"
import { Cells, Net, Points, type Pt } from "./parts"

/** The lesson's table with two columns (classic/trees.ts), its first 110 rows: a band and a block are one class, one row in ten is mislabelled. */
const ROWS = (() => {
  const r = rng(11)
  return range(110).map(() => {
    const far = Math.sqrt(r.next())
    const turn = r.uniform(0, 2 * Math.PI)
    const [a, b] = [far * Math.cos(turn), far * Math.sin(turn)]
    const inside = (a > -0.55 && a < -0.05) || (a > 0.35 && b > -0.1 && b < 0.6)
    return { a, b, on: r.next() < 0.1 ? !inside : inside }
  })
})()
/** The table's two columns as a square on the canvas. */
const px = (a: number) => 232 + a * 66
const py = (b: number) => 90 - b * 66
/** The questions the trained tree asks that change an answer, and where it cuts for each. */
const CUTS = [
  { at: [84, 34], cut: [px(-0.047), 24, px(-0.047), 156], tag: [px(-0.047), 140] },
  { at: [50, 74], cut: [px(-0.551), 24, px(-0.551), 156], tag: [px(-0.551), 40] },
  { at: [118, 74], cut: [px(0.368), 24, px(0.368), 156], tag: [px(0.368), 40] },
  { at: [134, 114], cut: [px(0.368), py(-0.191), 298, py(-0.191)], tag: [px(0.72), py(-0.191)] },
] as const
/** Where its answers hang, and whether each is the coloured class. */
const LEAVES = [[33, 114, false], [67, 114, true], [101, 114, false], [118, 150, false], [150, 150, true]] as const

/** The lesson's three clumps (classic/kmeans.ts), and the way each centre goes from its first random place. */
const CLUMPS = (() => {
  const r = rng(20261208)
  return range(90).map((i): Pt => {
    const [x, y] = [[-2.2, 2.1], [2.1, 2.3], [0.1, -1.5]][i % 3]
    return [r.normal(x, 0.55), r.normal(y, 0.55)]
  })
})()
const WAYS: Pt[][] = [
  [[0.27, -1.59], [1.46, 0.76], [2.16, 2.43]],
  [[-0.25, -1.62], [-0.45, -1.42], [0.12, -1.62]],
  [[-3.24, 2.48], [-2.03, 2.31], [-2.1, 2.22]],
]
const clump = (x: number) => ([a, b]: Pt): Pt => [x + a * 18, 96 - b * 18]

export default {
  // the trained tree's questions, one comparison each, and the cuts they make in the table's plane: always straight
  // up or straight across
  trees: (
    <>
      <Line d="M84 34L50 74M84 34L118 74M50 74L35 106M50 74L65 106M118 74L103 106M118 74L134 114M134 114L120 142M134 114L148 142" />
      {LEAVES.map(([x, y, on]) => (
        <Bar key={`${x}${y}`} x={x - 9} y={y - 7} w={18} h={18} r={4} tone={on ? "ink" : "mid"} color={on ? trace.data : undefined} />
      ))}
      <Paper x={166} y={24} w={132} h={132} r={4} />
      <rect x={px(-0.551)} y={24} width={px(-0.047) - px(-0.551)} height={132} fill={trace.data} fillOpacity={0.16} />
      <rect x={px(0.368)} y={24} width={298 - px(0.368)} height={py(-0.191) - 24} fill={trace.data} fillOpacity={0.16} />
      <Points at={ROWS.filter((p) => !p.on).map((p) => [px(p.a), py(p.b)] as const)} r={2} />
      <Points at={ROWS.filter((p) => p.on).map((p) => [px(p.a), py(p.b)] as const)} r={2} color={trace.data} />
      {CUTS.map(({ cut: [x1, y1, x2, y2] }) => (
        <Line key={`${x1}${y1}`} d={`M${x1} ${y1}L${x2} ${y2}`} tone="ink" width={STROKE.join} />
      ))}
      {CUTS.flatMap(({ at, tag }, i) => [at, tag].map(([x, y], k) => (
        <g key={`${i}${k}`}>
          <circle cx={x} cy={y} r={k ? 8 : 12} className="fill-popover" stroke="var(--foreground)" strokeOpacity={0.7} strokeWidth={STROKE.thin} />
          <Word x={x} y={y} size={k ? 11 : 13} middle>
            {i + 1}
          </Word>
        </g>
      )))}
    </>
  ),

  // points without labels, and the three groups k-means ends with: each centre has walked to the middle of the points
  // nearest to it
  unsupervised: (
    <>
      <Points at={CLUMPS.map(clump(84))} r={2.6} />
      <Arrow x={146} y={90} w={28} />
      <Line d={`M${clump(240)([0.1, 0.93]).join(" ")}L${clump(240)([3.2, -0.65]).join(" ")}M${clump(240)([0.1, 0.93]).join(" ")}L${clump(240)([-0.05, 4]).join(" ")}M${clump(240)([0.1, 0.93]).join(" ")}L${clump(240)([-3.2, -0.98]).join(" ")}`} dash />
      <Points at={CLUMPS.map(clump(240))} r={2.6} />
      {WAYS.map((way, i) => (
        <g key={i}>
          <Line d={`M${way.map((p) => clump(240)(p).join(" ")).join("L")}`} color={trace.weights} width={STROKE.subject} />
          <Dot x={clump(240)(way[2])[0]} y={clump(240)(way[2])[1]} r={7} color={trace.weights} tone="ink" />
        </g>
      ))}
    </>
  ),

  // the lab's four cases and what did best on each: a price list and its rule, a table and boosted trees, twenty days
  // of sales and a straight line, the sound of a faulty machine (a slow sway with a fast hum on it) and a network
  "which-model": (
    <>
      {range(4).map((i) => (
        <g key={i}>
          <Paper x={20 + i * 72} y={24} w={64} h={56} />
          <Arrow x={52 + i * 72} y={87} to={[52 + i * 72, 105]} />
        </g>
      ))}
      {range(3).map((i) => (
        <g key={i}>
          <Bar x={30} y={36 + i * 13} w={[22, 16, 24][i]} h={5} />
          <Word x={74} y={43 + i * 13} size={11} end tone="mid">
            {["8", "10", "12"][i]}
          </Word>
        </g>
      ))}
      <Cells x={101} y={35} size={10} h={7} gap={1.5} v={[[0.9, 0.9, 0.9, 0.9], [0.2, 0.5, 0.1, 0.3], [0.4, 0.2, 0.3, 0.1], [0.1, 0.3, 0.5, 0.4]]} />
      <Points at={[[176, 68], [184, 58], [193, 63], [201, 49], [210, 52], [217, 38]]} r={3} />
      <Line d={`M${range(45).map((t) => `${244 + t * 1.09} ${52 - 9 * Math.sin(t * 0.19 + 0.6) - 5 * Math.sin(t * 2.1)}`).join("L")}`} tone="ink" width={STROKE.thin} />

      <Box x={28} y={118} w={48} h={32} size={15} mono>
        if
      </Box>
      <Line d="M124 116L110 134M124 116L138 134M110 134L102 152M110 134L118 152M138 134L130 152M138 134L146 152" color={trace.weights} width={STROKE.join} />
      <Points at={[[124, 116], [110, 134], [138, 134], [102, 152], [118, 152], [130, 152], [146, 152]]} r={3.4} color={trace.weights} />
      <Line d="M174 152L218 116" color={trace.weights} width={STROKE.subject} />
      <Net x={246} y={114} w={44} h={40} r={4.5} layers={[3, 4, 2]} lit={() => true} wire={() => true} />
    </>
  ),
} satisfies ChapterArt
