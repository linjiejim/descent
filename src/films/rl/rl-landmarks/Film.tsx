import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 从下棋到大模型, five chapters.
 *
 * 1 做成过什么        three things it has done → the two questions asked of each.
 * 2 下棋：和自己下    a rule judges → TD-Gammon → AlphaGo's two stages → the versions with rules only.
 * 3 游戏和语言模型    a screen and a score → a simulator → an answer with no rule → people rank → a scorer → RLHF.
 * 4 分数给歪了        a track with a finish and targets; a boat circling one target while the points run up (示意,
 *                     not the lab's grid and not its numbers).
 * 5 接下来动手做什么
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const BORDER = "var(--border)"

function Box({ x, y, w, h, o = 1, color = BORDER }: { x: number; y: number; w: number; h: number; o?: number; color?: string }) {
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.5} fill="none" stroke={color} strokeWidth={0.35} opacity={o} />
}
const arrow = (x1: number, x2: number, y: number) => `M${x1} ${y}H${x2}M${x2 - 2} ${y - 1.5}L${x2} ${y}L${x2 - 2} ${y + 1.5}`

function ChapterOne({ t, b }: StageProps) {
  const gone = 1 - enter(t, b.selfplay - 0.4, 0.4)
  if (gone <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={gone}>
          {[22, 50, 78].map((x, i) => (
            <Box key={x} x={x} y={23} w={22} h={11} o={enter(t, [b.chess, b.game, b.chat][i])} />
          ))}
        </g>
      </Svg>
      {["下棋", "打游戏", "聊天模型"].map((s, i) => (
        <T key={s} x={[22, 50, 78][i]} y={23} size={3.8} o={gone * enter(t, [b.chess, b.game, b.chat][i])}>{s}</T>
      ))}
      <T x={50} y={39} size={3.4} o={gone * enter(t, b.who)}>问一：分是谁给的？</T>
      <T x={50} y={46} size={3.4} o={gone * enter(t, b.cost)}>问二：多试一次要什么代价？</T>
    </>
  )
}

function Games({ t, b }: StageProps) {
  const on = span(t, b.selfplay - 0.1, b.atari - 0.3)
  if (on <= 0.01) return null
  const first = on * (1 - enter(t, b.tdg - 0.3, 0.3))
  const td = on * span(t, b.tdg - 0.1, b.human - 0.4)
  const go = on * enter(t, b.human - 0.3)
  return (
    <>
      <Svg>
        <g opacity={first}>
          <Box x={28} y={27} w={20} h={11} />
          <Box x={72} y={27} w={20} h={11} color={trace.good} />
          <path d={arrow(40, 60, 27)} fill="none" stroke={MUTED} strokeWidth={0.4} />
        </g>
        <g opacity={td * enter(t, b.self)}>
          <path d="M42 24C46 15,54 15,58 24M56 21L58 24L54.5 24" fill="none" stroke={trace.data} strokeWidth={0.5} />
          <path d="M58 33C54 42,46 42,42 33M44 36L42 33L45.5 33" fill="none" stroke={trace.data} strokeWidth={0.5} />
        </g>
        <g opacity={go}>
          <Box x={24} y={25} w={20} h={11} />
          <Box x={52} y={25} w={20} h={11} o={enter(t, b.selfg - 0.3)} color={trace.data} />
          <path d={arrow(35, 41, 25)} fill="none" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.selfg - 0.3)} />
        </g>
      </Svg>
      <T x={28} y={27} size={3.6} o={first}>一盘棋</T>
      <T x={72} y={27} size={3.6} color={trace.good} o={first * enter(t, b.win)}>赢 / 输</T>
      <T x={50} y={39} size={3.2} o={first * enter(t, b.rule)}>由规则判</T>
      <T x={50} y={27} size={4.6} weight={600} o={td}>TD-Gammon</T>
      <T x={50} y={50} size={3} color={MUTED} o={td * enter(t, b.self)}>和自己下棋</T>
      <T x={24} y={25} size={3} o={go * enter(t, b.human)}>人类棋谱</T>
      <T x={52} y={25} size={3} color={trace.data} o={go * enter(t, b.selfg - 0.3)}>自我对弈</T>
      <Term x={80} y={24} word="AlphaGo" gloss="先学人，再和自己下" o={go * enter(t, b.human)} size={3.6} />
      <T x={50} y={41} size={3.2} o={go * enter(t, b.onlyrule)} scale={spring(t, b.onlyrule)}>后来：只给规则，从随机走子开始</T>
      <T x={50} y={48} size={2.8} color={MUTED} o={go * enter(t, b.random)}>AlphaGo Zero、AlphaZero</T>
    </>
  )
}

function Scores({ t, b }: StageProps) {
  const on = span(t, b.atari - 0.1, b.hack - 0.3)
  if (on <= 0.01) return null
  const game = on * (1 - enter(t, b.answer - 0.4, 0.4))
  const lm = on * enter(t, b.answer - 0.3)
  return (
    <>
      <Svg>
        <g opacity={game}>
          <Box x={28} y={27} w={22} h={18} />
          <path d="M20 33H36M27 33V30H30V33" fill="none" stroke={MUTED} strokeWidth={0.4} />
          <path d={arrow(42, 56, 27)} fill="none" stroke={MUTED} strokeWidth={0.4} />
        </g>
        <g opacity={lm}>
          {[18, 28, 38].map((y, i) => (
            <Box key={y} x={22} y={y} w={20} h={7} o={enter(t, b.answer + i * 0.2)} />
          ))}
          <path d={arrow(36, 45, 28)} fill="none" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.order)} />
          <Box x={60} y={28} w={20} h={11} color={trace.weights} o={enter(t, b.scorer)} />
          <path d={arrow(73, 80, 28)} fill="none" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.rise)} />
        </g>
      </Svg>
      <T x={28} y={23} size={3} o={game * enter(t, b.screen)}>游戏画面</T>
      <T x={72} y={23} size={3.4} color={trace.good} o={game * enter(t, b.up)}>分涨了 +1</T>
      <T x={72} y={31} size={3.4} color={trace.error} o={game * enter(t, b.down)}>分跌了 −1</T>
      <T x={50} y={45} size={3.2} o={game * enter(t, b.sim)}>模拟器里跑，输了重来</T>
      {["回答甲", "回答乙", "回答丙"].map((s, i) => (
        <T key={s} x={22} y={[18, 28, 38][i]} size={2.8} o={lm * enter(t, b.answer + i * 0.2)}>{s}</T>
      ))}
      <T x={50} y={47} size={3.2} o={lm * span(t, b.norule - 0.1, b.people - 0.3)}>有没有帮助：很难靠规则判</T>
      <T x={41} y={23} size={2.6} color={MUTED} o={lm * enter(t, b.people)}>人来排序</T>
      <T x={60} y={28} size={3.2} color={trace.weights} o={lm * enter(t, b.scorer)}>奖励模型</T>
      <T x={87} y={28} size={3} o={lm * enter(t, b.rise)}>语言模型</T>
      <Term x={60} y={43} word="RLHF" gloss="用人的比较训出的分来训练" o={lm * enter(t, b.name)} />
    </>
  )
}

/** A boat going round one target: the picture is a sketch, not the experiment's grid. */
function Hack({ t, b }: StageProps) {
  const on = span(t, b.hack - 0.1, b.do - 0.3)
  if (on <= 0.01) return null
  const run = on * enter(t, b.boat - 0.2)
  const a = Math.max(0, t - b.circle) * 3
  const points = Math.floor(Math.max(0, t - b.circle) * 2.5) * 10
  return (
    <>
      <Svg>
        <g opacity={run}>
          <path d="M16 36C32 20,54 46,84 26" fill="none" stroke={BORDER} strokeWidth={5} />
          <circle cx={38} cy={32} r={2} fill="none" stroke={trace.fourth} strokeWidth={0.8} />
          <path d="M84 20V30L92 23Z" fill="none" stroke={trace.good} strokeWidth={0.6} />
          {t > b.circle && <circle cx={38 + 6 * Math.cos(a)} cy={32 + 4.5 * Math.sin(a)} r={1.6} fill={trace.data} />}
        </g>
      </Svg>
      <T x={50} y={13} size={3.4} o={on * enter(t, b.gap) * (1 - enter(t, b.rh - 0.3, 0.3))}>分数，不等于你想要的</T>
      <T x={38} y={43} size={2.8} color={trace.fourth} o={run * enter(t, b.targets)}>撞靶子：给分</T>
      <T x={85} y={36} size={2.8} color={MUTED} o={run * enter(t, b.finish)}>划完赛道：不给</T>
      <T x={38} y={51} size={3} o={run * enter(t, b.circle)}>原地打转</T>
      <T x={68} y={47} size={4} className="tabular" o={run * enter(t, b.high)}>分 {points}</T>
      <T x={68} y={52} size={2.2} color={MUTED} o={run * enter(t, b.high)}>示意</T>
      <Term x={50} y={11} word="奖励黑客" gloss="分很高，事没做好" o={on * enter(t, b.rh)} />
    </>
  )
}

function Closing({ t, b }: StageProps) {
  const on = enter(t, b.do - 0.1)
  if (on <= 0.01) return null
  return (
    <>
      <T x={50} y={15} size={3.6} o={on * enter(t, b.five)}>看病历：五个案例</T>
      <T x={32} y={24} size={3} o={enter(t, b.two)}>分从哪来</T>
      <T x={68} y={24} size={3} o={enter(t, b.two + 0.3)}>靠什么核对表现</T>
      <T x={50} y={37} size={3.6} o={enter(t, b.grid)}>小网格：复现一次钻空子</T>
      <T x={50} y={47} size={3} o={enter(t, b.watchw)}>盯住：改靶子的分值，走法怎么变</T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <ChapterOne {...p} />
      <Games {...p} />
      <Scores {...p} />
      <Hack {...p} />
      <Closing {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "从下棋到大模型", audio, timing, poster: timing.beats.selfg + 0.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
