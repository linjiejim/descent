import { Arrow, INK, Line, STROKE, Word, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Cells, Tokens, type Pt } from "./parts"

/** Rows 1366 to 1372 of the little poem model's table, their first fourteen numbers of 64; 1369 is 月. */
const TABLE = [
  [-0.15, -0.09, -0.04, -0.06, 0.16, 0.02, -0.08, -0.05, 0.04, -0.1, 0.12, 0.03, 0.11, -0.15],
  [-0.02, -0.01, 0.1, -0.07, 0, -0.01, 0.04, 0.02, -0.09, 0.04, 0.02, 0.05, 0.09, -0.05],
  [-0.14, 0, 0.04, -0.35, 0.03, 0.12, -0.17, -0.19, -0.03, -0.16, 0.25, -0.06, -0.04, -0.13],
  [0.02, 0.13, 0.1, 0.02, -0.04, 0.08, -0.01, -0.06, 0, 0.13, 0.02, 0.07, -0.2, -0.02],
  [0.06, -0.04, 0.09, 0.12, -0.05, -0.07, 0.17, -0.01, 0.06, 0.12, -0.09, 0.04, 0.09, -0.04],
  [-0.05, -0.2, -0.25, -0.13, 0.03, -0.09, -0.19, -0.2, 0.04, -0.21, 0.17, -0.23, 0.19, -0.22],
  [0.07, -0.12, 0.15, -0.05, -0.02, -0.02, -0.05, 0.03, 0.04, -0.14, 0.02, -0.12, 0.04, -0.07],
].map((row) => row.map((v) => v * 5))

/** Which way each token of 月月月中花 points before its place is told, in degrees; one place further on turns it by 32 more. */
const HANDS = [90, 90, 90, 215, 330]
const TURN = 32
const hand = (x: number, deg: number, r: number): Pt => [x + r * Math.cos((deg * Math.PI) / 180), 66 - r * Math.sin((deg * Math.PI) / 180)]

export default {
  // the lesson's own tokenizer on the end of its line: the pair it met often enough has become one token, and each
  // token has its number
  tokenization: (
    <>
      <Tokens x={33} y={24} h={34} gap={10} size={18} items={[..."疑是地上霜。"]} />
      <Arrow x={56} y={64} to={[68, 88]} color={trace.data} />
      <Arrow x={88} y={64} to={[76, 88]} color={trace.data} />
      {[138, 182, 226, 270].map((x) => (
        <Arrow key={x} x={x} y={64} to={[x, 88]} />
      ))}
      <Tokens x={33} y={94} w={[78, 34, 34, 34, 34]} h={34} gap={10} size={18} items={["疑是", "地", "上", "霜", "。"]} lit={[0]} />
      {([[72, 1947], [138, 538], [182, 332], [226, 614], [270, 258]] as const).map(([x, id], i) => (
        <Word key={id} x={x} y={146} size={14} middle tone="mid" color={i === 0 ? trace.data : undefined}>
          {id}
        </Word>
      ))}
    </>
  ),

  // a token's number is only the number of a row: 1369 fetches 月's from the table of learned numbers
  "embedding-table": (
    <>
      <Tokens x={20} y={64} h={40} size={21} items={["月"]} lit={[0]} />
      <Word x={40} y={118} size={13} middle tone="mid">
        1369
      </Word>
      <Arrow x={68} y={84} w={20} />
      <Cells x={96} y={28} size={10} h={13} gap={2.5} v={TABLE.slice(0, 3)} />
      <Cells x={127} y={77.5} size={10} h={13} gap={2.5} v={[TABLE[3]]} color={trace.weights} />
      <Cells x={96} y={100} size={10} h={13} gap={2.5} v={TABLE.slice(4)} />
    </>
  ),

  // the same character three times has the same vector; turned by its place in the line, each points another way
  position: (
    <>
      {HANDS.map((deg, i) => {
        const x = 52 + i * 54
        const color = i < 3 ? trace.data : undefined
        const [a, b] = [hand(x, deg, 12), hand(x, deg - i * TURN, 12)]
        return (
          <g key={i}>
            <circle cx={x} cy={66} r={24} className="fill-popover" stroke={INK} strokeOpacity={0.24} strokeWidth={STROKE.thin} />
            {i > 0 && <Line d={`M${x} 66L${hand(x, deg, 21).join(" ")}`} dash />}
            {i > 0 && <Line d={`M${a.join(" ")}A12 12 0 0 1 ${b.join(" ")}`} />}
            <Arrow x={x} y={66} to={[...hand(x, deg - i * TURN, 21)]} tone="ink" color={color} width={STROKE.subject} />
          </g>
        )
      })}
      <Tokens x={33} y={112} h={38} gap={16} size={20} items={[..."月月月中花"]} lit={[0, 1, 2]} />
    </>
  ),
} satisfies ChapterArt
