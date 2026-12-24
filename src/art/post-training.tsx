import { Arrow, Bar, Box, Dot, INK, Line, Mark, Paper, Rows, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Tokens } from "./parts"

/** A token of the chat template: solid, unlike the text it frames. */
function Special({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <>
      <rect x={x} y={y} width={32} height={32} rx={6} fill={INK} fillOpacity={0.88} />
      <Word x={x + 16} y={y + 16} size={15} middle className="fill-background">
        {children}
      </Word>
    </>
  )
}

/** Two of the lab's answers to 「写一联，开头用水」. What the lesson's program counts as scenery (preference-core.ts), the opening character apart, is marked. */
const ANSWERS = [
  { lines: ["水声秋夕夜，", "霜月日年庭。"], scene: "秋霜月日" },
  { lines: ["水声寒好久，", "山色峰微余。"], scene: "山" },
]

/** Four sums asked before the reinforcement learning starts, what the model writes, and whether the program that checks both the sum and the question pays. */
const SUMS = [
  { asked: "3+2", wrote: "3+2=5", ok: true },
  { asked: "7+5", wrote: "7+5=12", ok: true },
  { asked: "7+8", wrote: "3+6=9", ok: false },
  { asked: "3+7", wrote: "3+4=7", ok: false },
]

/** The lab's record of one question under three system prompts: how many characters each reply has. */
const REPLIES = [59, 847, 108]

export default {
  // one training pair of the lesson: three template tokens mark who speaks and where it ends, and the loss counts only
  // in the answer
  sft: (
    <>
      <Special x={18} y={30}>问</Special>
      <Tokens x={54} y={30} items={["月"]} />
      <Special x={18} y={82}>答</Special>
      <Tokens x={54} y={82} items={[..."月向天边下，"]} lit={range(6)} color={trace.loss} />
      <Tokens x={54} y={118} items={[..."花从日里生。"]} lit={range(6)} color={trace.loss} />
      <Special x={270} y={118}>完</Special>
    </>
  ),

  // a 32 × 32 matrix of the lesson's model kept as it is, and a rank of 4 beside it, all to scale: 1024 numbers locked,
  // 128 + 128 trained, whose product is a change of the whole matrix
  lora: (
    <>
      <Bar x={22} y={44} w={112} h={112} r={4} tone="soft" />
      <Line d="M70 96v-9a8 8 0 0 1 16 0v9" tone="ink" width={3} />
      <Bar x={64} y={95} w={28} h={22} r={4} tone="ink" />
      <Line d="M143 100h14M150 93v14" tone="ink" width={STROKE.subject} />
      <Bar x={166} y={44} w={14} h={112} r={2} color={trace.weights} tone="ink" />
      <Bar x={186} y={24} w={112} h={14} r={2} color={trace.weights} tone="ink" />
      <rect x={186} y={44} width={112} height={112} rx={4} fill={trace.weights} fillOpacity={0.14} stroke={trace.weights} strokeWidth={STROKE.thin} strokeDasharray="3 4" />
    </>
  ),

  // no right answer, only which of two is better; here the lesson's own marker is a program that likes scenery, four
  // words of it against one
  preference: (
    <>
      {ANSWERS.map(({ lines, scene }, a) => (
        <g key={a}>
          <Paper x={18 + a * 160} y={42} w={124} h={96}>
            {lines.flatMap((line, l) =>
              [...line].map((ch, i) => {
                const [x, y] = [18 + a * 160 + 17 + i * 18.4, 72 + l * 36]
                return (
                  <g key={`${l}${i}`}>
                    {scene.includes(ch) && <Bar x={x - 9} y={y - 12} w={18} h={24} r={4} color={trace.data} tone="soft" />}
                    <Word x={x} y={y} size={16} middle color={scene.includes(ch) ? trace.data : undefined}>
                      {ch}
                    </Word>
                  </g>
                )
              }),
            )}
          </Paper>
        </g>
      ))}
      <Line d="M154 80L166 90L154 100" color={trace.good} width={3.5} />
      <Mark x={138} y={44} ok r={11} />
    </>
  ),

  // the program looks the answer up in the sum: right pays 1 and grows likelier, anything else pays 0 and sinks, even
  // 3 + 6 = 9, which is true but wasn't asked
  rlvr: (
    <>
      {SUMS.map(({ asked, wrote, ok }, i) => (
        <g key={asked}>
          <Word x={52} y={36 + i * 36} size={17} middle tone="mid">
            {asked}
          </Word>
          <Arrow x={78} y={36 + i * 36} w={24} />
          <Box x={114} y={22 + i * 36} w={92} h={28} size={17} color={ok ? trace.good : trace.error}>
            {wrote}
          </Box>
          <Mark x={232} y={36 + i * 36} ok={ok} r={9} />
          <Arrow x={274} y={36 + i * 36 + (ok ? 11 : -11)} to={[274, 36 + i * 36 - (ok ? 11 : -11)]} color={ok ? trace.good : trace.error} width={STROKE.subject} />
        </g>
      ))}
    </>
  ),

  // the lesson's record, 24 tries each: asked for the answer alone, 3.5 tokens and 6 right; writing the steps first, 743
  // tokens (a square is 3.5 of them, to scale) and 24 right
  reasoning: (
    <>
      {[1, 212].map((n, r) => (
        <g key={n}>
          <Box x={18} y={39.5 + r * 73} w={28} h={28} size={17}>
            ?
          </Box>
          <Line d={r ? "M52 126.5h6" : "M52 53.5H164"} width={STROKE.join} />
          {range(n).map((i) => (
            <rect key={i} x={64 + (19 - Math.floor(i / 11)) * 5.5} y={r ? 97 + (i % 11) * 5.5 : 51.3} width={4.4} height={4.4} rx={1} fill={INK} fillOpacity={r ? 0.6 : 0.88} />
          ))}
          <Arrow x={180} y={53.5 + r * 73} w={24} />
          {range(24).map((i) => (
            <Dot key={i} x={219 + (i % 6) * 15.4} y={30.4 + r * 73 + Math.floor(i / 6) * 15.4} r={5.4} tone={r || i < 6 ? "ink" : "soft"} color={r || i < 6 ? trace.good : undefined} />
          ))}
        </g>
      ))}
    </>
  ),

  // the same next character, taught two ways: the book says 日 and nothing else; the teacher says 60, 25, 10 and a
  // little for the rest
  distillation: (
    <>
      {([["日", 1, 0.6], ["月", 0, 0.25], ["山", 0, 0.1], ["…", 0, 0.05]] as const).map(([ch, book, teacher], i) => (
        <g key={ch}>
          <Word x={160} y={36 + i * 36} size={20} middle color={i < 3 ? trace.data : undefined} tone="mid">
            {ch}
          </Word>
          <Bar x={140 - Math.max(2, book * 120)} y={24 + i * 36} w={Math.max(2, book * 120)} h={24} r={2} tone="mid" />
          <Bar x={180} y={24 + i * 36} w={teacher * 120} h={24} r={2} color={trace.data} tone="ink" />
        </g>
      ))}
    </>
  ),

  // the same model and the same question under three system prompts (the blue text in front): replies of 59, 847 and
  // 108 characters, a line for every 60
  character: (
    <>
      {REPLIES.map((n, i) => {
        const x = 20 + i * 98
        const lines = n / 60
        return (
          <Paper key={n} x={x} y={16} w={84} h={148}>
            <Bar x={x} y={16} w={84} h={22} r={8} color={trace.data} tone="mid" />
            <Bar x={x + 10} y={24} w={[38, 58, 48][i]} h={6} color={trace.data} tone="ink" />
            <Bar x={x + 34} y={46} w={40} h={8} r={4} tone="mid" />
            <Rows x={x + 10} y={63} w={range(Math.ceil(lines)).map((l) => 64 * Math.min(1, lines - l))} gap={6.6} h={3.6} tone="mid" />
          </Paper>
        )
      })}
    </>
  ),
} satisfies ChapterArt
