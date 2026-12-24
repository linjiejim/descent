import { Arrow, Curve, Dot, Line, Mark, Paper, Press, Rows, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Tokens } from "./parts"

/** The bell a score on 100 questions falls under, for a model that is right on a share `p` of all questions; its top is 1. */
const bell = (p: number) => (score: number) => Math.exp(-((score - p) ** 2) / ((2 * p * (1 - p)) / 100))
/** A score on the canvas: from 57.5% to 83.5%, one point is 10.4 wide. */
const scoreX = (p: number) => 25 + (p - 0.575) * 1040

/** The questions the contaminated model of the second case got wrong (benchmarks-runs.json, leak-both): on the exam it had read, and on a hundred new ones of the same kind. */
const WRONG = [
  { x: 24, right: 97, at: [43, 55, 59] },
  { x: 174, right: 72, at: [0, 4, 9, 10, 15, 16, 18, 19, 27, 28, 34, 42, 44, 45, 50, 51, 56, 59, 60, 61, 62, 63, 64, 73, 74, 80, 88, 98] },
]

/** An answer that is being judged: the short one of the two, or the long one. */
function Answer({ x, y, long }: { x: number; y: number; long?: boolean }) {
  return (
    <Paper x={x} y={y} w={96} h={58} r={6}>
      <Rows x={x + 13} y={y + 14} w={long ? [68, 60, 70, 40] : [66, 38]} gap={9} h={4} tone="mid" color={long ? trace.third : trace.data} />
    </Paper>
  )
}

/** The ten starting examples in order; the first prompt answers three of them as 分类：退款, with words the program can't read. */
const WORDY = [0, 1, 4]

export default {
  // the lesson's two models, really right on 70% and 71% of all questions, and where their score lands on an exam of
  // 100: the bells are 1 point apart and 4.6 points (one standard error) wide
  noise: (
    <>
      <Curve x={25} y={26} w={270} h={118} from={0.575} to={0.835} f={bell(0.7)} area tone="mid" />
      <Curve x={25} y={26} w={270} h={118} from={0.575} to={0.835} f={bell(0.71)} area color={trace.data} />
      <Line d="M20 144H300" width={STROKE.join} />
      <Line d={`M${scoreX(0.7)} 30V144`} dash />
      <Line d={`M${scoreX(0.71)} 30V144`} color={trace.data} dash />
      <Word x={scoreX(0.7) - 1} y={162} size={14} end tone="mid">
        70
      </Word>
      <Word x={scoreX(0.71) + 1} y={162} size={14} color={trace.data}>
        71
      </Word>
    </>
  ),

  // one model on two hundred-question papers: the one it had read in training, 97 right, and a new one of the same
  // kind, 72 right; every dot is one of its answers, in red the wrong ones
  benchmarks: WRONG.map(({ x, right, at }) => (
    <g key={x}>
      <Paper x={x} y={16} w={122} h={122} />
      {range(100).map((i) => (
        <Dot key={i} x={x + 11.5 + (i % 10) * 11} y={27.5 + Math.floor(i / 10) * 11} r={3.6} tone={at.includes(i) ? "ink" : "soft"} color={at.includes(i) ? trace.error : undefined} />
      ))}
      <Word x={x + 61} y={155} size={18} middle color={right === 72 ? trace.error : undefined}>
        {right}
      </Word>
    </g>
  )),

  // the same two answers, asked in both orders: whichever is shown first wins, so the judge went by the place
  judging: (
    <>
      <Answer x={52} y={20} />
      <Answer x={186} y={20} long />
      <Answer x={52} y={102} long />
      <Answer x={186} y={102} />
      <Arrow x={176} y={82} to={[136, 98]} />
      <Arrow x={144} y={82} to={[184, 98]} />
      {[20, 102].map((y) => (
        <g key={y}>
          <rect x={52} y={y} width={96} height={58} rx={6} fill="none" stroke={trace.error} strokeWidth={STROKE.subject} />
          <Press x={32} y={y + 18} w={30} h={22} color={trace.error}>
            胜
          </Press>
        </g>
      ))}
    </>
  ),

  // the reply 分类：退款 and the ten starting examples: "the right word is in there" passes all ten, the program's own
  // "nothing but the word" passes seven
  "your-evals": (
    <>
      <Tokens x={66} y={20} items={["分", "类", "：", "退", "款"]} w={34} h={34} gap={4} size={18} lit={[0, 1, 2]} color={trace.error} />
      {(["包含", "相等"] as const).map((rule, r) => (
        <g key={rule}>
          <Word x={24} y={95 + r * 44} size={14} middle start tone="mid">
            {rule}
          </Word>
          {range(10).map((i) => (
            <Mark key={i} x={78 + i * 23} y={95 + r * 44} r={9} ok={!(r === 1 && WORDY.includes(i))} />
          ))}
        </g>
      ))}
    </>
  ),
} satisfies ChapterArt
