import { Arrow, Axes, INK, Line, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Cells, Frame, Pixels, Tokens } from "./parts"

/** Three each of the seasons, the numbers, the mountains and the wine: the trained 64 numbers turned and flattened to two. */
const WORDS = [["夏", 86, 45], ["秋", 141, 43], ["冬", 112, 58], ["三", 256, 144], ["五", 244, 123], ["十", 280, 141], ["山", 54, 109], ["岳", 84, 134], ["峰", 54, 133], ["杯", 283, 55], ["醉", 246, 36], ["樽", 216, 52]] as const

/** A handwritten 7 from the lesson's test images, a hexadecimal digit a pixel, with a margin of three pixels round it. */
const SEVEN = `
04cf857000000000
5eddfcf620000000
130032df80000000
0000006fb8000000
00000008ed400000
00000000bfa00000
000000007fa00000
000000007fa00000
000000007fc00000
000000003fe40000
000000005fe20000
000000007ff50000
000000007ffc3310
00000006cfffffc0
00005adffffffff4
001afffffffbfa50
0019ec7cfb313000
00000006ec000000
00000004ba000000
00000000a8100000`
  .trim()
  .split("\n")
const ink = (r: number, c: number) => parseInt(SEVEN[r - 1]?.[c - 3] ?? "0", 16) / 15
const IMAGE = range(22).map((r) => range(22).map((c) => ink(r, c)))
/** The lesson's kernel for upright edges: the right column of the window minus the left one. */
const EDGES = IMAGE.map((row, r) => row.map((_, c) => range(3).reduce((sum, k) => sum + ink(r + k - 1, c + 1) - ink(r + k - 1, c - 1), 0) / 3))
const PIXEL = 5.3
/** The window it is standing on, and the pixel it gives. */
const SPOT = { r: 8, c: 11 }

/** How much of the first character is still in the state after each step of the lab's untrained network (g = 0.9). */
const KEPT = [1, 0.77, 0.61, 0.47, 0.38, 0.31, 0.26, 0.22, 0.17, 0.13]

/** A trained copier with a state of eight numbers looking back over 9 5 3 3 3 8: for each digit it writes, a weight for each it read. */
const LOOKS = [
  [0.78, 0.19, 0.02, 0, 0, 0],
  [0.23, 0.65, 0.11, 0, 0, 0],
  [0.01, 0.04, 0.84, 0.1, 0.01, 0],
  [0, 0, 0.01, 0.87, 0.09, 0.02],
  [0, 0, 0, 0.05, 0.69, 0.26],
  [0, 0, 0, 0, 0.1, 0.9],
]
const at = (x: number, i: number) => x + 9 + i * 21

export default {
  // twelve of the characters the film follows, where the lesson's trained vectors put them, seen flat from the side
  // that parts them best: what is used alike ends up side by side
  embeddings: (
    <>
      <Axes x={20} y={20} w={280} h={140} />
      {WORDS.map(([word, x, y], i) => (
        <Word key={word} x={x} y={y} size={18} middle color={i < 3 ? trace.data : undefined}>
          {word}
        </Word>
      ))}
    </>
  ),

  // the lesson's 7 and its kernel for upright edges, really convolved: one small table of nine weights slides over the
  // whole picture and answers wherever its edge is
  cnn: (
    <>
      <Paper x={18} y={32} w={22 * PIXEL} h={22 * PIXEL} r={4} />
      <Pixels x={18} y={32} v={IMAGE} size={PIXEL} />
      <Paper x={185} y={32} w={22 * PIXEL} h={22 * PIXEL} r={4} />
      <Pixels x={185} y={32} v={EDGES} size={PIXEL} color={trace.weights} />
      <Cells x={142} y={62} size={10} gap={2} color={trace.weights} v={[[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]]} />
      <Arrow x={144} y={114} w={30} />
      <Frame x={18 + (SPOT.c - 1) * PIXEL} y={32 + (SPOT.r - 1) * PIXEL} w={3 * PIXEL} h={3 * PIXEL} r={2} color={trace.weights} width={STROKE.subject} />
      <Frame x={185 + SPOT.c * PIXEL - 2.5} y={32 + SPOT.r * PIXEL - 2.5} w={PIXEL + 5} h={PIXEL + 5} r={2} color="var(--foreground)" width={STROKE.subject} />
    </>
  ),

  // reading ten characters one by one into the same small state: what is left of the first one, to scale
  rnn: (
    <>
      {KEPT.map((v, i) => (
        <g key={i}>
          <rect x={20 + i * 28.5} y={38} width={23.5} height={56} rx={5} className="fill-popover" stroke={INK} strokeOpacity={0.24} strokeWidth={STROKE.thin} />
          <rect x={20 + i * 28.5} y={38} width={23.5} height={56} rx={5} fill={trace.data} fillOpacity={v} />
          {i > 0 && <Line d={`M${15 + i * 28.5} 66h5`} tone="ink" width={STROKE.join} />}
          <Arrow x={31.75 + i * 28.5} y={113} to={[31.75 + i * 28.5, 100]} />
        </g>
      ))}
      <Tokens x={20} y={118} w={23.5} h={24} gap={5} size={14} items={[..."床前看月光疑是地上霜"]} lit={[0]} />
    </>
  ),

  // six digits copied twice by trained models: through one vector of eight numbers, where they come out wrong, and
  // looking back at every place, line by line as strong as its weight, where they come out right
  seq2seq: (
    <>
      {([22, 176] as const).map((x, k) => (
        <g key={x}>
          {k === 0 ? (
            <Line d={range(6).map((i) => `M${at(x, i)} 50L82.5 82M82.5 98L${at(x, i)} 130`).join("")} tone="mid" />
          ) : (
            LOOKS.map((row, i) => row.map((w, j) => w > 0.03 && <Line key={`${i}${j}`} d={`M${at(x, i)} 130L${at(x, j)} 50`} color={trace.data} width={w * 5} />))
          )}
          <Tokens x={x} y={28} h={18} gap={3} size={11} items={[..."953338"]} />
          <Tokens x={x} y={134} h={18} gap={3} size={11} items={[...(k ? "953338" : "216394")]} lit={k ? range(6) : []} />
        </g>
      ))}
      <Cells x={66.5} y={82} size={3} h={16} gap={1.2} v={[[0.9, 0.5, 0.7, 0.3, 0.8, 0.6, 0.4, 0.9]]} />
    </>
  ),
} satisfies ChapterArt
