import { Arrow, Dot, INK, Line, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { SIDE, coverage, type Spec } from "@/widgets/multimodal/shapes-set"
import { Cells, type Pt } from "./parts"

/*
 * The pictures are the chapter's own 24 × 24 set, computed; what its trained models make of them is written down here
 * as numbers, because their weights would weigh on a chapter page.
 */

/** The set's four colours, as widgets/multimodal/Picture.tsx draws them: red, green, blue, yellow. */
const HUES = [trace.error, trace.good, trace.data, trace.fourth]

/** One of the set's pictures, or a square piece of it: (col, row) of `cut` × `cut` pieces. */
function Pixels({ x, y, size, spec, cut = 1, col = 0, row = 0 }: { x: number; y: number; size: number; spec: Spec; cut?: number; col?: number; row?: number }) {
  const n = SIDE / cut
  const px = size / n
  const cov = coverage(spec)
  return (
    <>
      <rect x={x} y={y} width={size} height={size} rx={Math.min(3, size / 14)} className="fill-popover" stroke={INK} strokeOpacity={0.24} strokeWidth={STROKE.thin} />
      {range(n * n).map((i) => {
        const v = cov[(row * n + Math.floor(i / n)) * SIDE + col * n + (i % n)]
        // a covered pixel reaches a little under its neighbours, or the seams between them would show
        const [w, h] = [(i % n) + 1 < n && v > 0.95 ? px + 0.4 : px, i + n < n * n && v > 0.95 ? px + 0.4 : px]
        return v > 0.05 && <rect key={i} x={x + (i % n) * px} y={y + Math.floor(i / n) * px} width={w} height={h} fill={HUES[spec.color]} fillOpacity={v} />
      })}
    </>
  )
}

/** Four pictures of one round of the lab, the sentence that goes with each, and how alike the model trained on batches of 32 finds every picture and every sentence (cosine). */
const PAIRS: { spec: Spec; words: [string, string]; alike: number[] }[] = [
  { spec: { color: 2, shape: 0, count: 0, seed: 100058 }, words: ["一个", "蓝色圆"], alike: [0.98, 0.4, 0.11, 0.26] },
  { spec: { color: 1, shape: 0, count: 3, seed: 100056 }, words: ["四个", "绿色圆"], alike: [0.34, 0.99, 0.53, 0.09] },
  { spec: { color: 3, shape: 0, count: 3, seed: 100055 }, words: ["四个", "黄色圆"], alike: [0.09, 0.54, 0.99, 0.09] },
  { spec: { color: 2, shape: 2, count: 3, seed: 100057 }, words: ["四个", "蓝色三角"], alike: [0.22, 0.05, 0.11, 0.99] },
]

/** What the lesson's small language model is given for 「两个蓝色方块」 and 「几个？」: 16 vectors from the picture, 3 from the characters; the first 12 of the 48 numbers of each, in tenths. */
const INPUT = [
  [0, -10, 9, -5, -5, 0, 2, 0, -8, 0, 2, 0],
  [3, -8, 6, -3, -5, 2, 4, -2, -5, 0, 0, 3],
  [1, -10, -2, -2, 4, -2, 4, -4, 0, -4, -4, -1],
  [1, -10, -2, -3, 4, -2, 4, -2, 1, -3, -4, 1],
  [1, -8, 2, -6, -2, 0, -6, -5, -3, -2, 6, 6],
  [-1, -9, 0, -3, 5, 0, 6, -2, -2, -3, -5, -2],
  [0, -9, -2, -2, 3, -1, 2, -3, 2, -5, -4, 1],
  [0, -10, -2, -3, 5, -2, 4, -3, 2, -4, -5, 0],
  [2, -10, -1, -2, 5, -1, 3, -2, 0, -3, -5, 0],
  [1, -9, -1, -2, 4, -1, 4, -2, 1, -3, -5, 1],
  [-2, -10, 7, -5, 0, -1, 3, 1, -4, 0, -1, -3],
  [3, -9, 7, -2, -6, 1, 1, -2, -6, 1, 1, 5],
  [1, -11, -2, -1, 3, -2, 4, -4, 3, -4, -4, 2],
  [0, -10, -2, -3, 5, -1, 3, -2, 1, -3, -5, -2],
  [4, -6, 3, -6, -5, 1, -6, -7, -3, -2, 7, 6],
  [-1, -9, 0, -4, 5, 1, 7, -2, -2, -3, -5, -2],
  [-1, -1, 1, -1, 1, -1, 1, 0, 0, -1, 0, -1],
  [1, 0, -1, 1, 0, 0, 0, -1, 0, 0, -2, -2],
  [0, 0, -1, -2, -1, -1, 1, 0, -1, 0, 0, 0],
]

/** How far down the box the ball is (thousandths) at each of 101 frames, five seconds: by the rules, and by the network that has only the first two and then its own guesses. */
const TRUE = [371, 373, 378, 387, 398, 412, 429, 449, 472, 498, 527, 559, 594, 632, 673, 717, 764, 814, 867, 923, 919, 863, 810, 760, 713, 669, 628, 590, 555, 523, 494, 468, 445, 424, 407, 393, 382, 374, 369, 367, 368, 372, 379, 389, 402, 418, 437, 459, 484, 512, 543, 577, 614, 654, 697, 743, 792, 844, 899, 943, 886, 831, 780, 732, 686, 644, 605, 568, 535, 504, 477, 453, 431, 413, 398, 385, 376, 369, 366, 366, 368, 374, 383, 394, 409, 426, 447, 471, 497, 527, 560, 595, 634, 675, 720, 768, 818, 872, 929, 913, 857]
const GUESSED = [371, 373, 378, 386, 397, 410, 427, 446, 468, 494, 523, 555, 590, 628, 669, 713, 760, 809, 861, 918, 923, 886, 850, 818, 790, 766, 745, 725, 708, 693, 681, 672, 665, 662, 662, 665, 670, 679, 691, 706, 724, 744, 768, 795, 825, 858, 895, 935, 920, 879, 840, 806, 776, 748, 723, 700, 679, 662, 647, 636, 627, 622, 620, 621, 625, 632, 642, 656, 672, 691, 713, 738, 765, 796, 829, 865, 905, 941, 913, 876, 842, 813, 789, 767, 748, 732, 717, 706, 696, 690, 687, 686, 689, 694, 703, 714, 729, 746, 767, 790, 818]
/** Frames across, height in the box up: 200 to the box, whose floor is at 158. */
const ball = (at: readonly number[], frame: number): Pt => [30 + frame * 2.6, 158 - (1 - at[frame] / 1000) * 200]
const fall = (at: readonly number[]) => `M${at.map((_, i) => ball(at, i).map((v) => v.toFixed(1)).join(" ")).join("L")}`

export default {
  // one of the lab's pictures cut into nine pieces of 8 × 8 pixels, and the same nine in a row, as a sentence of
  // tokens; the numbers say where each one was
  vit: (
    <>
      {range(9).map((i) => {
        const piece = { size: 27, spec: { color: 2, shape: 0, count: 2, seed: 100008 }, cut: 3, col: i % 3, row: Math.floor(i / 3) }
        return (
          <g key={i}>
            <Pixels x={117 + (i % 3) * 29.5} y={16 + Math.floor(i / 3) * 29.5} {...piece} />
            <Pixels x={18 + i * 32.1} y={122} {...piece} />
            <Word x={31.5 + i * 32.1} y={161} size={13} middle color={trace.data}>
              {i + 1}
            </Word>
          </g>
        )
      })}
      <Arrow x={160} y={106} to={[160, 118]} />
    </>
  ),

  // every picture against every sentence: the trained pair of encoders puts what belongs together close (the diagonal)
  // and the rest apart (a cell is as strong as the cosine squared)
  clip: (
    <>
      {PAIRS.map(({ spec, words, alike }, r) => (
        <g key={r}>
          <Pixels x={24} y={48 + r * 30.5} size={27} spec={spec} />
          {words.map((w, l) => (
            <Word key={w} x={90 + r * 60} y={23 + l * 14} size={12} middle tone="mid">
              {w}
            </Word>
          ))}
          <Cells x={62} y={48 + r * 30.5} size={56} h={27} gap={4} color={trace.data} v={[alike.map((c) => c ** 2)]} />
        </g>
      ))}
    </>
  ),

  // the picture's 16 pieces go through the encoder and the projector and come out as vectors as long as a character's;
  // the language model reads them in one row, the picture first, then 几个？
  vlm: (
    <>
      <Pixels x={18} y={52} size={76} spec={{ color: 2, shape: 1, count: 1, seed: 100073 }} />
      {range(3).map((i) => (
        <Line key={i} d={`M${37 + i * 19} 52v76M18 ${71 + i * 19}h76`} width={1} />
      ))}
      <path d="M102 76L120 52V128L102 104Z" fill={trace.weights} fillOpacity={0.88} />
      <Line d="M128 40V32H243V40" color={trace.data} width={STROKE.join} />
      {INPUT.map((v, i) => (
        <Cells key={i} x={128 + i * 7.3 + (i > 15 ? 4 + (i - 16) * 11 : 0)} y={49} size={i > 15 ? 14 : 5.7} h={5.4} gap={1.6} color={i > 15 ? undefined : trace.data} v={v.map((n) => [Math.abs(n) / 7])} />
      ))}
      {[..."几个？"].map((ch, i) => (
        <Word key={ch} x={255.8 + i * 18.3} y={146} size={14} middle>
          {ch}
        </Word>
      ))}
    </>
  ),

  // a ball thrown in a box, five seconds from left to right: where the rules take it (grey), and where a network takes
  // it that goes on from its own guesses (red); the balls at the right stand at the same moment
  "video-world": (
    <>
      <Line d="M18 158H302" tone="ink" width={STROKE.join} />
      <Line d={fall(TRUE)} width={STROKE.subject} />
      <Line d={fall(GUESSED)} color={trace.error} width={STROKE.subject} />
      <Dot x={ball(TRUE, 0)[0]} y={ball(TRUE, 0)[1]} r={10} tone="ink" />
      <Dot x={ball(TRUE, 75)[0]} y={ball(TRUE, 75)[1]} r={10} tone="ink" />
      <Dot x={ball(GUESSED, 75)[0]} y={ball(GUESSED, 75)[1]} r={10} color={trace.error} tone="ink" />
    </>
  ),
} satisfies ChapterArt
