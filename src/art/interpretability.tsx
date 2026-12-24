import { Arrow, Bar, Dot, Line, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Arc, Bars, Cells, Tokens } from "./parts"

/**
 * The 64 numbers the poem model has for 春风 after its first layer, less their mean and scaled, as the lesson's
 * autoencoder gets them, in tenths; which of its 256 features light up on them; and the 64 numbers it builds from those.
 */
const VECTOR = [-10, 5, 12, 4, -1, 0, 9, -12, 9, 6, 3, 6, 7, -3, -5, 3, 1, -7, -2, -11, -3, 9, 6, -2, -3, -1, -6, -7, -7, 19, -13, -6, -6, -6, -1, 0, -2, 6, 17, 5, 17, -5, -10, -6, -4, 5, -1, 6, -2, 8, -7, 1, 0, -4, -9, 7, -9, 0, 0, 7, -3, -7, 27, -12]
const LIT: Record<number, number> = { 52: 0.2, 70: 0.05, 79: 0.27, 89: 0.18, 112: 1.48, 166: 0.26, 226: 2.5, 244: 0.66, 250: 0.66 }
const REBUILT = [-7, 2, 10, 5, -1, 1, 9, -9, 10, 6, 2, 5, 6, -3, -5, 0, -1, -7, 0, -7, -4, 5, 4, -2, -3, 0, -3, -6, -3, 12, -10, -5, -2, -3, -4, 0, -3, 7, 10, 4, 13, -6, -9, -5, -5, 5, 0, 5, 0, 7, -8, 1, -1, -3, -4, 5, -9, -2, 2, 5, -5, -8, 15, -9]
/** Numbers in tenths as a block of eight by eight. */
const block = (v: readonly number[]) => range(8).map((r) => v.slice(r * 8, r * 8 + 8).map((n) => n / 16))

/** The toy model's five features in its two numbers, as trained with features that always come together, and with ones that are absent nine times in ten. */
const DIRECTIONS = [
  [[0.103, -0.995], [-0.995, -0.103], [0.002, -0.005], [-0.01, -0.001], [-0.024, -0.001]],
  [[-0.938, 0.59], [-0.835, -0.737], [0.456, -1], [0.28, 1.049], [1.082, 0.098]],
]

const char = (i: number) => 33 + i * 35

export default {
  // a probe adds up the 64 numbers at one place, each with a weight of its own, and says whether the character is a
  // thing of the landscape: right 95% of the time, against 71% when every character gets a label at random and 56% when
  // the labels are shuffled (dashed: guessing)
  probing: (
    <>
      <Cells x={20} y={38} size={11.8} gap={1.2} color={trace.data} v={block(VECTOR)} />
      <Line d={range(8).map((i) => `M128 ${43.9 + i * 13}L170 90`).join("")} color={trace.weights} />
      <Dot x={174} y={90} r={9} color={trace.weights} tone="ink" />
      <Bars x={212} y={148} w={24} gap={8} h={112} v={[0.952, 0.712, 0.556]} lit={[0]} />
      <Line d="M206 92H306" dash />
      {([["95%", 224, 30], ["71%", 256, 57], ["56%", 288, 75]] as const).map(([p, x, y], i) => (
        <Word key={p} x={x} y={y} size={13} middle tone="mid" color={i ? undefined : trace.data}>
          {p}
        </Word>
      ))}
    </>
  ),

  // the plane is all the room there is, two numbers: features that always come together get two directions at a right
  // angle, the other three none (the point); rare ones are all five kept, a pentagon
  superposition: (
    <>
      {DIRECTIONS.map((features, g) => {
        const x = 88 + g * 144
        return (
          <g key={g}>
            <Line d={`M${x - 64} 90h128M${x} 26v128`} tone="soft" width={STROKE.join} />
            {features.map(([a, b], i) => Math.hypot(a, b) > 0.5 && <Arrow key={i} x={x} y={90} to={[x + a * 56, 90 - b * 56]} color={trace.weights} width={STROKE.subject} />)}
            <Dot x={x} y={90} r={4.5} color={trace.weights} tone="ink" />
          </g>
        )
      })}
    </>
  ),

  // 64 mixed numbers, 256 features of which only nine light up here, and the numbers built again from those nine: close,
  // not the same
  sae: (
    <>
      <Cells x={18} y={64} size={5.8} gap={0.8} color={trace.data} v={block(VECTOR)} />
      <Arrow x={76} y={90} w={18} />
      {range(256).map((i) => (
        <Bar key={i} x={101 + (i % 16) * 7.4} y={31 + Math.floor(i / 16) * 7.4} w={6.4} h={6.4} r={1.2} tone={LIT[i] ? "ink" : "faint"} color={LIT[i] ? trace.weights : undefined} opacity={LIT[i] ? Math.min(1, 0.45 + LIT[i] / 2) : undefined} />
      ))}
      <Arrow x={226} y={90} w={18} />
      <Cells x={250} y={64} size={5.8} gap={0.8} color={trace.data} v={block(REBUILT)} />
    </>
  ),

  // two heads that work together: in the first layer 乙 notes that 甲 came before it; in the second the last 甲 looks for
  // that note, finds 乙, and 乙 is copied to the end
  circuits: (
    <>
      <Tokens x={18} y={84} w={30} h={34} gap={5} size={17} items={["甲", "乙", "丙", "丁", "戊", "己", "甲"]} lit={[1]} color={trace.good} />
      <Tokens x={272} y={84} w={30} h={34} size={17} items={["乙"]} lit={[0]} color={trace.good} />
      <Arc from={[char(1) - 4, 79]} to={[char(0), 79]} bow={-14} color={trace.weights} width={STROKE.subject} />
      <Arc from={[char(6), 79]} to={[char(1) + 4, 79]} bow={-52} color={trace.weights} width={STROKE.subject} />
      <Arc from={[char(1), 123]} to={[287, 123]} bow={-34} color={trace.good} dash />
    </>
  ),
} satisfies ChapterArt
