import { Bar, Box, Dot, INK, Line, STROKE, Word, range, type ChapterArt } from "jim-learn/kit/art"
import { epsilonGreedy, makeBandit, runBandit } from "@/engine/rl-bandit"
import { HOOP, heightAt, noise, reinforce, throwShot, type Knobs } from "@/engine/rl-pg"
import { trace } from "@/lab/colors"

/** Thirty pulls on the lab's machines 2 (they win 56, 34, 18, 12 and 74% of the time), by a player who never tries another and by one who does one time in ten. */
const MACHINES = makeBandit(2)
const PLAYERS = [0, 0.1].map((eps) => runBandit(MACHINES, epsilonGreedy(eps), 30))
const BEST_MACHINE = MACHINES.p.indexOf(Math.max(...MACHINES.p))

/** The lesson's maze (S...  .#.x  ....  o.#G) with the best score the learned table has for each square, one lost twentieth per step from the flag. */
const MAZE: (number | "wall" | "pit" | "treat" | "flag")[][] = [
  [7.7, 8.1, 8.6, 8.1],
  [8.1, "wall", 9.0, "pit"],
  [8.6, 9.0, 9.5, 10],
  ["treat", 8.6, "wall", "flag"],
]
/** The way the table points, from the start to the flag. */
const WAY = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 3], [3, 3]]
const SPECIAL = { pit: { text: "−10", color: trace.error }, treat: { text: "2", color: trace.fourth }, flag: { text: undefined, color: trace.good } }

/** The finish, its pole standing at (x, y). */
function Flag({ x, y, k = 1, color = INK }: { x: number; y: number; k?: number; color?: string }) {
  return (
    <>
      <path d={`M${x} ${y - 24 * k}h${20 * k}l${-5 * k} ${6.5 * k}l${5 * k} ${6.5 * k}h${-20 * k}z`} fill={color} fillOpacity={color === INK ? 0.44 : 1} />
      <Line d={`M${x} ${y}v${-24 * k}`} color={color} tone="ink" width={STROKE.subject} />
    </>
  )
}

/** The lab's first game: throws with the knobs it starts from, and with those thirty throws later; 62 to the metre across, 84 up. */
const START: Knobs = { angle: 45, speed: 6.3 }
const LEARNED = reinforce(START, 1, 30, 1, true).final
const HAND = [28, 150] as const
/** A ball's flight, as far as the net or the floor. */
const flight = (k: Knobs) => `M${range(81).map((i) => i / 20).filter((x) => heightAt(k, x) > -0.1).map((x) => `${HAND[0] + x * 62} ${HAND[1] - heightAt(k, x) * 84}`).join("L")}`
const throws = (k: Knobs) => noise(4, 9).map((z) => flight(throwShot(k, z).shot))
const [RIM_X, RIM_Y] = [HAND[0] + HOOP.x * 62, HAND[1] - HOOP.y * 84]

/** The boat's round about the target, and where on it a point of the clock stands. */
const ROUND = { x: 128, y: 76, r: 52 }
const onRound = (turn: number, r = ROUND.r) => [ROUND.x + r * Math.cos(turn), ROUND.y + r * Math.sin(turn)] as const

export default {
  // a row for each machine, a column for each pull, green when it won: without trying, all thirty pulls go to a poor
  // machine; with one random pull in ten the best of the five, the green one, is found and kept
  reward: (
    <>
      {PLAYERS.map(({ arms, rewards }, g) => (
        <g key={g}>
          {range(5).map((m) => (
            <g key={m}>
              <Box x={18} y={19 + g * 75 + m * 13.5} w={20} h={11} r={3} color={m === BEST_MACHINE ? trace.good : undefined} />
              <Line d={`M44 ${24.5 + g * 75 + m * 13.5}H302`} tone="faint" />
            </g>
          ))}
          {arms.map((m, t) => (
            <Dot key={t} x={50 + t * 8.6} y={24.5 + g * 75 + m * 13.5} r={3.6} tone={rewards[t] ? "ink" : "mid"} color={rewards[t] ? trace.good : undefined} />
          ))}
        </g>
      ))}
    </>
  ),

  // the lab's maze after 200 games: the flag's 10 has come back square by square to the start, and the table points
  // the way it came
  "q-learning": (
    <>
      {MAZE.flatMap((row, r) =>
        row.map((v, c) => {
          const [x, y] = [20 + c * 71, 20 + r * 36]
          const way = WAY.some(([a, b]) => a === r && b === c)
          if (v === "wall") return <Bar key={`${r}${c}`} x={x} y={y} w={67} h={32} r={5} tone="mid" />
          if (typeof v === "string") return <Box key={`${r}${c}`} x={x} y={y} w={67} h={32} size={16} color={SPECIAL[v].color}>{SPECIAL[v].text}</Box>
          return (
            <Box key={`${r}${c}`} x={x} y={y} w={67} h={32} size={15} color={way ? trace.data : undefined}>
              {v === 10 ? v : v.toFixed(1)}
            </Box>
          )
        }),
      )}
      {/* from each square of the way to the next, across the gap between them */}
      {WAY.slice(1).map(([r, c], i) => {
        const down = r > WAY[i][0]
        const [x, y] = down ? [53.5 + c * 71, 18 + r * 36] : [18 + c * 71, 36 + r * 36]
        return <path key={i} d={down ? `M${x - 6} ${y - 4}h12l-6 8z` : `M${x - 4} ${y - 6}v12l8 -6z`} fill={trace.data} />
      })}
      <Flag x={258} y={156} k={0.88} color={trace.good} />
    </>
  ),

  // throws by the engine's own flight and shake of the hand: the knobs start too weak (grey); moved thirty times
  // towards the throws that scored better, they reach the hoop (purple)
  "policy-gradient": (
    <>
      <Line d={throws(START).join("")} tone="mid" />
      <Line d={throws(LEARNED).join("")} color={trace.weights} />
      <Line d={flight(LEARNED)} color={trace.weights} width={STROKE.subject} />
      <Line d={`M${RIM_X - 13} ${RIM_Y}l5 22M${RIM_X - 4} ${RIM_Y}l2 22M${RIM_X + 4} ${RIM_Y}l-2 22M${RIM_X + 13} ${RIM_Y}l-5 22`} tone="mid" />
      <Line d={`M${RIM_X - 15} ${RIM_Y}h34M${RIM_X + 19} ${RIM_Y + 6}v-42`} tone="ink" width={3.5} />
      <Dot x={HAND[0]} y={HAND[1]} r={6} tone="ink" />
    </>
  ),

  // the lab's boat race: the finish pays 10 once, the target 2 each time it is passed; in 40 moves the boat goes round
  // it 13 times, 26 points, and never finishes
  "rl-landmarks": (
    <>
      <Line d="M34 152H248" dash width={STROKE.join} />
      <Flag x={260} y={160} k={1.7} />
      <Word x={280} y={104} size={24} weight={600} middle tone="mid">
        10
      </Word>
      <Line d={`M30 152C56 148 ${ROUND.x - ROUND.r} 116 ${onRound(Math.PI).join(" ")}`} color={trace.data} width={STROKE.subject} />
      <circle cx={ROUND.x} cy={ROUND.y} r={ROUND.r} fill="none" stroke={trace.data} strokeWidth={STROKE.subject} />
      {range(13).map((i) => {
        const [x, y] = onRound(Math.PI + ((i + 1) / 14) * 2 * Math.PI)
        return <Dot key={i} x={x} y={y} r={6.5} color={trace.fourth} tone="ink" />
      })}
      <Word x={ROUND.x} y={ROUND.y} size={42} weight={600} middle color={trace.fourth}>
        26
      </Word>
      <Dot x={30} y={152} r={7} color={trace.data} tone="ink" />
    </>
  ),
} satisfies ChapterArt
