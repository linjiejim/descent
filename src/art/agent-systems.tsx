import { Axes, Bar, Curve, Dot, Line, Mark, Paper, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { trace } from "@/lab/colors"
import { Arc, Frame } from "./parts"

/** The camping question's model calls in ms (multi-agent-runs.json): one agent's three, and a team's, with four subagents at work at the same time between the splitting up and the putting together. */
const ALONE = [448, 1393, 836]
const TEAM = { split: 1194, subs: [[543, 518, 606], [416, 457, 495], [390, 714, 480], [344, 561, 643, 521]], join: 563 }
const ms = (t: number) => 24 + t * 0.071
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0)
const END = TEAM.split + Math.max(...TEAM.subs.map(sum))

/** Calls one after another from `start`, each as long as it took. */
function Calls({ start, times, y, h, color }: { start: number; times: readonly number[]; y: number; h: number; color?: string }) {
  return times.map((t, i) => {
    const from = start + sum(times.slice(0, i))
    return <Bar key={i} x={ms(from)} y={y} w={ms(from + t) - ms(from) - 1.5} h={h} r={2.5} tone={color ? "ink" : "mid"} color={color} />
  })
}

/** The booking page of the lesson, 640 × 480, on the canvas: where the recording clicked, and what lies there. */
const on = (x: number, y: number) => [60 + x * 0.3125, 15 + y * 0.3125] as const
const [SLOT, CANCEL] = [on(555, 254), on(203, 320)]

/** The items (1 to 10) whose price was set, step by step, when only the last three rounds were sent along (long-running-runs.json): seven done, then all over again; three that should have kept their price got the discount. */
const SET = [1, 2, 3, 5, 6, 8, 9, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const WRONG = [10, 13, 16]
const step = (i: number) => [40 + i * 15.6, 158 - SET[i] * 13] as const

/** Ten runs of the same task twice over (agent-evals-runs.json): model calls against the limit, and which came out right. */
const RUNS = [
  { x: 24, calls: 4, cap: 4, right: (i: number) => i === 0 },
  { x: 172, calls: 2, cap: 3, right: () => true },
]

export default {
  // the same question answered by one agent and by a team of four subagents, time to scale: the team spends more on
  // splitting the work and putting it together than it saves, 3.8 seconds against 2.7
  "multi-agent": (
    <>
      <Calls start={0} times={ALONE} y={22} h={26} />
      <Word x={ms(sum(ALONE)) + 10} y={35} size={14} middle start>
        2.7 s
      </Word>
      <Line d={`M${ms(sum(ALONE))} 18V152`} dash />
      <Calls start={0} times={[TEAM.split]} y={64} h={82} />
      {TEAM.subs.map((times, i) => (
        <Calls key={i} start={TEAM.split} times={times} y={64 + i * 21} h={19} color={trace.data} />
      ))}
      <Calls start={END} times={[TEAM.join]} y={64} h={82} />
      <Word x={ms(END + TEAM.join)} y={164} size={14} end>
        3.8 s
      </Word>
    </>
  ),

  // the recorded run that only sees screenshots: it clicks the free slot, a form opens, it clicks 取消, the form closes,
  // and so on, six times over, until its steps are used up
  "computer-use": (
    <>
      <Paper x={60} y={15} w={200} h={150} r={8} />
      {range(3).map((i) => (
        <Bar key={i} x={on(24 + i * 120, 0)[0]} y={on(0, 54)[1]} w={33.75} h={10} r={2.5} />
      ))}
      {range(4).map((row) => (
        <g key={row}>
          <Bar x={on(36, 0)[0]} y={on(0, 124 + row * 62)[1]} w={22} h={5} />
          <Bar x={on(508, 0)[0]} y={on(0, 115 + row * 62)[1]} w={28.7} h={9.4} r={2} tone={row === 2 ? "ink" : "soft"} />
        </g>
      ))}
      <Paper x={on(130, 0)[0]} y={on(0, 120)[1]} w={118} h={75} r={6} />
      <Bar x={on(154, 0)[0]} y={on(0, 302)[1]} w={31} h={10.6} r={2.5} tone="ink" />
      <Arc from={[CANCEL[0] + 2, CANCEL[1] - 9]} to={[SLOT[0] - 14, SLOT[1] - 7]} bow={17} color={trace.error} width={STROKE.subject} />
      <Arc from={[SLOT[0] - 2, SLOT[1] + 9]} to={[CANCEL[0] + 20, CANCEL[1] + 3]} bow={15} color={trace.error} width={STROKE.subject} />
      <Word x={(SLOT[0] + CANCEL[0]) / 2 + 2} y={(SLOT[1] + CANCEL[1]) / 2 - 1} size={16} middle color={trace.error}>
        ×6
      </Word>
    </>
  ),

  // item by item, step by step: after seven the rounds that said so are no longer sent, it starts again from the first,
  // and three prices that were to stay as they were get changed (red)
  "long-running": (
    <>
      <Axes x={24} y={18} w={272} h={144} />
      <Line d={`M${range(7).map((i) => step(i).join(" ")).join("L")}`} width={STROKE.subject} />
      <Line d={`M${step(6).join(" ")}L${step(7).join(" ")}`} dash width={STROKE.join} />
      <Line d={`M${range(10).map((i) => step(i + 7).join(" ")).join("L")}`} width={STROKE.subject} />
      {SET.map((_, i) => (
        <Dot key={i} x={step(i)[0]} y={step(i)[1]} r={WRONG.includes(i) ? 7 : 4.5} tone="ink" color={WRONG.includes(i) ? trace.error : undefined} />
      ))}
    </>
  ),

  // a test fails at night: an agent that waits to be asked starts when somebody comes in, one that listens to events is
  // done by then
  "super-agent": (
    <>
      <Bar x={72} y={20} w={140} h={142} r={4} tone="faint" />
      <Word x={84} y={38} size={13} tone="mid">
        夜里
      </Word>
      <Word x={224} y={38} size={13} tone="mid">
        早上
      </Word>
      <Line d="M110 52V154" dash color={trace.error} width={STROKE.join} />
      {([["等人问", 76, 230], ["常驻", 128, 122]] as const).map(([name, y, start], i) => (
        <g key={name}>
          <Word x={24} y={y} size={13} middle start tone={i ? "ink" : "mid"}>
            {name}
          </Word>
          <Line d={i ? `M112 ${y}H122` : `M112 ${y}H230`} dash width={STROKE.join} />
          <Mark x={110} y={y} r={8} />
          <Bar x={start} y={y - 11} w={56} h={22} r={4} tone={i ? "ink" : "mid"} color={i ? trace.data : undefined} />
        </g>
      ))}
      <Mark x={194} y={128} r={8} ok />
    </>
  ),

  // ten runs with a calculator and a limit of four calls, ten without and a limit of three, a block for each call: the
  // calculator eats up the calls, and nine times the last request is cut off
  "agent-evals": RUNS.map(({ x, calls, cap, right }) => (
    <g key={x}>
      {range(10).map((i) => {
        const left = x + 1 + i * 12.6
        return (
          <g key={i}>
            {range(calls).map((k) => {
              const cut = calls === cap && k === calls - 1 && !right(i)
              return cut ? <Frame key={k} x={left + 0.75} y={133.75 - (k + 1) * 25} w={8.5} h={20.5} r={2} color={trace.error} width={STROKE.thin} /> : <Bar key={k} x={left} y={133 - (k + 1) * 25} w={10} h={22} r={2} tone="mid" />
            })}
            <Mark x={left + 5} y={148} r={5} ok={right(i)} />
          </g>
        )
      })}
      <Line d={`M${x} ${129.5 - cap * 25}h124`} tone="ink" color={calls === cap ? trace.error : undefined} width={STROKE.subject} />
    </g>
  )),

  // the chance that every one of n steps goes right, pⁿ, up to a hundred steps: at 95% a step it is 36% after twenty,
  // at 99% it stays above that for a hundred
  "agent-failures": (
    <>
      <Axes x={40} y={20} w={250} h={126} />
      <Curve x={40} y={20} w={250} h={126} from={0} to={100} f={(n) => 0.99 ** n} tone="mid" />
      <Line d={`M40 ${146 - 0.358 * 126}H90V146`} dash color={trace.error} width={STROKE.join} />
      <Curve x={40} y={20} w={250} h={126} from={0} to={100} f={(n) => 0.95 ** n} color={trace.error} />
      <Dot x={90} y={146 - 0.358 * 126} r={6} tone="ink" color={trace.error} />
      <Word x={102} y={94} size={17} color={trace.error}>
        36%
      </Word>
      <Word x={90} y={158} size={13} middle tone="mid">
        20
      </Word>
      <Word x={244} y={138} size={13} color={trace.error}>
        95%
      </Word>
      <Word x={244} y={74} size={13} tone="mid">
        99%
      </Word>
    </>
  ),
} satisfies ChapterArt
