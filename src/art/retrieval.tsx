import { Arrow, Bar, INK, Line, Mark, Paper, STROKE, Word, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Net, Tokens } from "./parts"

/**
 * The handbook cut in three ways, pieces in characters (rag-pipeline.ts), and the generator question's trip through
 * them (rag-runs.json): which pieces were put in front of the model, and the one it needed that was left behind.
 * `right` of the lesson's eight questions came out right.
 */
const CUTS = [
  { right: 5, sizes: [33, 21, 15, 30, 20, 21, 21, 25, 26, 33, 33, 26, 22, 42, 22, 22, 24, 45, 22, 31, 25, 14, 32, 32, 9, 35, 26, 16], kept: [6, 9, 11], lost: 12 },
  { right: 8, sizes: [87, 85, 73, 81, 86, 69, 78, 87, 77], kept: [1, 2, 3] },
  { right: 8, sizes: [212, 224, 210, 77], kept: [0, 1, 2] },
]
const CHARS = 723

/** The drill question's model calls, in input tokens (agentic-search-runs.json): one call after one search, or three that each send everything before them again. */
const CALLS = [401, 614, 882]
const FIXED = 169
const tokens = (n: number) => (n / 882) * 238

/** A sheet of four lines, the third being the one the answer rests on: there, missing, or out of date. */
function Sheet({ x, y, line }: { x: number; y: number; line: "there" | "lost" | "old" }) {
  return (
    <Paper x={x} y={y} w={64} h={38} r={5}>
      {[38, 44, 46, 30].map((w, i) =>
        i === 2 ? (
          <Line key={i} d={`M${x + 10} ${y + 23}h${w}`} color={line === "there" ? trace.data : trace.error} width={line === "lost" ? STROKE.join : 4} dash={line === "lost"} />
        ) : (
          <Bar key={i} x={x + 9} y={y + 7.5 + i * 7} w={w} h={3} />
        ),
      )}
    </Paper>
  )
}
/** Three wrong answers of the lesson, and where the line is in the handbook, in the input and in the answer. */
const TRIPS = [
  ["there", "lost", "lost"],
  ["there", "there", "lost"],
  ["old", "old", "old"],
] as const

export default {
  // the lesson's question about an old strategist: keyword search puts the poem with two 一 in it first, the vectors put
  // the right one first, which shares no character with the question
  "vector-search": (
    <>
      <Line d="M75 54L35 108M75 54L83 108" width={STROKE.join} />
      <Arrow x={216} y={56} to={[236, 102]} color={trace.data} width={STROKE.subject} />
      <Tokens x={59} y={20} items={[..."一位古代军师"]} w={32} h={32} gap={2.5} size={17} />
      <Tokens x={24} y={110} items={[..."一岁一枯荣"]} w={22} h={24} gap={2.5} size={13} />
      <Tokens x={176} y={110} items={[..."功盖三分国"]} w={22} h={24} gap={2.5} size={13} lit={[0, 1, 2, 3, 4]} />
      <Mark x={84} y={153} />
      <Mark x={236} y={153} ok />
    </>
  ),

  // the same handbook in 28, 9 and 4 pieces, widths to scale: in blue what the model was given for one question. Cut
  // fine, a sentence it needed stays behind (red); cut coarse, nearly the whole book goes in
  rag: CUTS.map(({ right, sizes, kept, lost }, r) => (
    <g key={r}>
      {sizes.map((n, i) => {
        const x = 24 + (sizes.slice(0, i).reduce((sum, m) => sum + m, 0) / CHARS) * 232
        const color = kept.includes(i) ? trace.data : i === lost ? trace.error : undefined
        return <rect key={i} x={x} y={24 + r * 48} width={(n / CHARS) * 232 - 1.5} height={36} rx={1.5} fill={color ?? INK} fillOpacity={color ? 1 : 0.2} />
      })}
      <Word x={297} y={42 + r * 48} size={14} end middle color={lost ? trace.error : undefined}>
        {`${right}/8`}
      </Word>
    </g>
  )),

  // what each model call of one question reads, to scale: a pipeline searches once and answers from that, wrongly here;
  // the agent asks again, and each time everything before is sent along with what it just found
  "agentic-search": (
    <>
      <Bar x={24} y={22} w={tokens(FIXED)} h={24} r={3} tone="ink" color={trace.data} />
      <Mark x={24 + tokens(FIXED) + 18} y={34} r={8} />
      <Line d="M24 62H296" tone="soft" />
      {CALLS.map((n, i) => {
        const before = i ? CALLS[i - 1] : 0
        return (
          <g key={n}>
            {before > 0 && <Bar x={24} y={78 + i * 28} w={tokens(before) - 1.5} h={24} r={3} />}
            <Bar x={24 + tokens(before)} y={78 + i * 28} w={tokens(n - before)} h={24} r={3} tone="ink" color={trace.data} />
          </g>
        )
      })}
      <Mark x={24 + tokens(882) + 18} y={146} r={8} ok />
    </>
  ),

  // three wrong answers told apart by where the line they needed was lost: on the way into the input, on the way into
  // the answer, or outdated from the start
  "rag-failures": (
    <>
      {["资料库", "输入", "回答"].map((name, c) => (
        <Word key={name} x={56 + c * 104} y={24} size={12} middle tone="mid">
          {name}
        </Word>
      ))}
      {TRIPS.map((trip, r) =>
        trip.map((line, c) => (
          <g key={`${r}${c}`}>
            <Sheet x={24 + c * 104} y={36 + r * 45} line={line} />
            {c < 2 && <Arrow x={95 + c * 104} y={55 + r * 45} w={26} />}
          </g>
        )),
      )}
    </>
  ),

  // a 200-page handbook, 150,000 tokens, asked about: training puts it into the weights, retrieval sends 2,000 tokens of
  // it with the question, a long context all of it; the bars are to scale
  "rag-or-finetune": (["微调", "检索", "全文"] as const).map((name, r) => (
    <g key={name}>
      <Word x={24} y={40 + r * 50} size={14} middle start tone="mid">
        {name}
      </Word>
      {r > 0 && <Bar x={r === 1 ? 211 : 66} y={28 + r * 50} w={r === 1 ? 2 : 147} h={24} r={r === 1 ? 1 : 3} tone="ink" color={trace.data} />}
      <Net x={244} y={26 + r * 50} w={46} h={28} layers={[2, 3, 2]} r={5} color={trace.weights} lit={() => r === 0} wire={() => r === 0} />
    </g>
  )),
} satisfies ChapterArt
