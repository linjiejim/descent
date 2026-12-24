import { Arrow, Axes, Bar, Dot, Line, Paper, STROKE, range, type ChapterArt } from "jim-learn/kit/art"
import { rng } from "@/engine/rng"
import { trace } from "@/lab/colors"
import { Cells, Tokens } from "./parts"

/** The film's recorded run: training loss (the mean of the 25 batches before) at a few steps, and what the model writes after 春. */
const RUN = [[0, 5.73], [25, 5.12], [50, 4.78], [100, 4.6], [200, 4.22], [300, 4.14], [400, 4.04], [600, 3.79], [800, 3.68], [1200, 3.42], [1600, 3.26], [2400, 3.07], [3200, 2.98]] as const
const runX = (step: number) => 26 + Math.sqrt(step / 3200) * 268
const runY = (loss: number) => 28 + (5.73 - loss) * 46
const WROTE = [
  { step: 0, loss: 5.73, x: 44, y: 18, text: "春青寂色见宿" },
  { step: 300, loss: 4.14, x: 116, y: 58, text: "春静家秋起，" },
  { step: 3200, loss: 2.98, x: 158, y: 98, text: "春风动树秋，" },
]

/** The lesson's pile, one line drawn for every 250 or so: 3000 clean couplets, 2970 copies, 3000 lines of web junk, 1000 lines of exam couplets. */
const PILE = rng(5).shuffle([...range(12).map(() => "clean"), ...range(12).map(() => "copy"), ...range(12).map(() => "junk"), ...range(4).map(() => "exam")])
/** A couplet: two halves of the same length. */
function Couplet({ x, y, tone, color }: { x: number; y: number; tone?: "mid" | "soft" | "ink"; color?: string }) {
  return [0, 18].map((dx) => <Bar key={dx} x={x + dx} y={y} w={15} h={7} r={2} tone={tone} color={color} />)
}

/** Losses of the lesson's 21 models (mean of two seeds): seven sizes, on three budgets of parameters × tokens. */
const SIZES = [14040, 31152, 51336, 74592, 130320, 198336, 371232]
const BUDGETS = [
  [5.136, 5.171, 5.438, 5.433, 5.606, 5.696, 5.846],
  [4.917, 4.823, 4.928, 4.964, 5.051, 5.287, 5.607],
  [4.767, 4.554, 4.462, 4.483, 4.599, 4.927, 5.069],
]
const sizeX = (i: number) => 48 + (Math.log(SIZES[i] / SIZES[0]) / Math.log(SIZES[6] / SIZES[0])) * 232
const lossY = (loss: number) => 24 + (5.846 - loss) * 74
const LOWEST = BUDGETS.map((row) => row.indexOf(Math.min(...row)))

/** A model's weights: only that they are the same for both prompts matters, so they come from a seed. */
const MODEL = (() => {
  const r = rng(7)
  return range(11).map(() => range(3).map(() => r.uniform(0.15, 1)))
})()

export default {
  // 静夜思 and the same text moved one place: under every token stands its answer, the next one, and nobody wrote it down
  "next-token": (
    <>
      <Tokens x={28} y={34} h={38} gap={7.2} size={20} items={["床", "前", "看", "月", "光", "，"]} />
      {range(6).map((i) => (
        <Arrow key={i} x={47 + i * 45.2} y={80} to={[47 + i * 45.2, 100]} />
      ))}
      <Tokens x={28} y={108} h={38} gap={7.2} size={20} items={["前", "看", "月", "光", "，", "疑"]} lit={range(6)} color={trace.good} />
    </>
  ),

  // the recorded run: the loss falls (steps on a square-root scale) while what it writes after 春 turns from noise at
  // step 0 to a line of verse at step 3200
  "train-gpt": (
    <>
      <Line d={`M${RUN.map(([s, l]) => `${runX(s)} ${runY(l)}`).join("L")}`} color={trace.loss} width={STROKE.subject} />
      {WROTE.map(({ step, loss, x, y, text }) => (
        <g key={step}>
          <Tokens x={x} y={y} h={21} gap={2} size={13} items={[...text]} />
          <Dot x={runX(step)} y={runY(loss)} r={5} color={trace.loss} tone="ink" />
        </g>
      ))}
    </>
  ),

  // what the rules leave of the pile: copies, junk and the exam's own lines go, 3000 lines of 9970 stay
  data: (
    <>
      {PILE.map((kind, i) => {
        const [x, y] = [20 + (i % 4) * 40, 24 + Math.floor(i / 4) * 14]
        return kind === "junk" ? <Bar key={i} x={x} y={y} w={[24, 31, 18, 28][i % 4]} h={7} r={2} /> : <Couplet key={i} x={x} y={y} tone={kind === "clean" ? "ink" : "mid"} color={kind === "clean" ? trace.data : kind === "exam" ? trace.error : undefined} />
      })}
      <Arrow x={186} y={90} w={32} />
      <Paper x={228} y={18} w={72} h={144}>
        {range(12).map((i) => (
          <Couplet key={i} x={247} y={24 + i * 11} tone="ink" color={trace.data} />
        ))}
      </Paper>
    </>
  ),

  // loss against size (the squares' areas are the models' numbers of parameters), one line for each budget: with more to
  // spend, the lowest point moves to a bigger model
  scale: (
    <>
      <Axes x={26} y={18} w={270} h={118} />
      {BUDGETS.map((row, b) => (
        <g key={b}>
          <Line d={`M${row.map((l, i) => `${sizeX(i)} ${lossY(l)}`).join("L")}`} width={STROKE.join} />
          {row.map((l, i) => i !== LOWEST[b] && <Dot key={i} x={sizeX(i)} y={lossY(l)} r={3} tone="mid" />)}
        </g>
      ))}
      {SIZES.map((n, i) => {
        const side = Math.sqrt(n / SIZES[0]) * 4.4
        return <Bar key={n} x={sizeX(i) - side / 2} y={153 - side / 2} w={side} h={side} r={1.5} color={trace.weights} tone={LOWEST.includes(i) ? "ink" : "mid"} />
      })}
      <Line d={`M${LOWEST.map((i, b) => `${sizeX(i)} ${lossY(BUDGETS[b][i])}`).join("L")}`} color={trace.loss} width={STROKE.subject} dash />
      {LOWEST.map((i, b) => (
        <Dot key={b} x={sizeX(i)} y={lossY(BUDGETS[b][i])} r={6} color={trace.loss} tone="ink" />
      ))}
    </>
  ),

  // the same question to the same weights: only the examples in the input differ, and the answer goes with them
  "in-context": (
    <>
      {[["红", "蓝"], ["蓝", "红"]].map(([a, b], r) => (
        <g key={a}>
          <Tokens x={16} y={42 + r * 68} h={28} gap={2} size={15} items={["甲", a]} lit={[1]} />
          <Tokens x={81} y={42 + r * 68} h={28} gap={2} size={15} items={["乙", b]} />
          <Tokens x={146} y={42 + r * 68} h={28} size={15} items={["甲"]} />
          <Arrow x={179} y={56 + r * 68} w={16} />
          <Arrow x={251} y={56 + r * 68} w={14} />
          <Tokens x={272} y={40 + r * 68} h={32} size={17} items={[a]} lit={[0]} />
        </g>
      ))}
      <Paper x={201} y={24} w={44} h={132} r={6} />
      <Cells x={207} y={30} size={9.5} gap={1.6} color={trace.weights} v={MODEL} />
    </>
  ),
} satisfies ChapterArt
