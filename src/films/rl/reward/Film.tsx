import { Fragment } from "react"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 没有标准答案怎么学, five chapters. One loop (智能体 ↔ 环境) carries chapters 2 and 3; five machines carry 4 and 5.
 *
 * 1 没有标准答案   a training token with its answer ticked → two decisions with no answer key → 强化学习 (Term).
 * 2 奖励从环境来   the two boxes, the action arrow out, the reward arrow back; the running sum grows.
 * 3 策略和价值     the loop stays small on the left; a lookup "情况 → 动作" is 策略; a row of steps where the small
 *                  reward now leads to the large one later is 价值 (示意, labelled).
 * 4 探索还是利用   five machines with hidden odds; a short record that misleads; ε-greedy and the bonus, as words
 *                  and bars. The record shown is made up and labelled 示意, so it gives no experiment away.
 * 5 接下来动手     you and the two players, on the same machines.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const BORDER = "var(--border)"

function Box({ x, y, w, h, o = 1, color = BORDER }: { x: number; y: number; w: number; h: number; o?: number; color?: string }) {
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.5} fill="none" stroke={color} strokeWidth={0.35} opacity={o} />
}

const Arrow = ({ d, o, color = MUTED }: { d: string; o: number; color?: string }) => <path d={d} fill="none" stroke={color} strokeWidth={0.4} opacity={o} />

function ChapterOne({ t, b }: StageProps) {
  const gone = 1 - enter(t, b.loop - 0.4, 0.4)
  if (gone <= 0.01) return null
  const first = gone * (1 - enter(t, b.nokey - 0.2, 0.4))
  const second = gone * span(t, b.chess - 0.3, b.rl - 0.3)
  return (
    <>
      <Svg>
        <g opacity={first * enter(t, 0.5)}>
          <Box x={32} y={27} w={24} h={11} />
          <Box x={68} y={27} w={24} h={11} color={trace.good} />
          <Arrow d="M45 27H55M52.5 25L55 27L52.5 29" o={enter(t, b.answer)} />
        </g>
        <g opacity={second}>
          <Box x={30} y={25} w={28} h={13} o={enter(t, b.chess)} />
          <Box x={70} y={25} w={28} h={13} o={enter(t, b.shop)} />
        </g>
      </Svg>
      <T x={32} y={27} size={4} o={first * enter(t, 0.5)}>床前看月</T>
      <T x={68} y={27} size={5} weight={600} color={trace.good} o={first * enter(t, b.next)}>光</T>
      <T x={68} y={36.5} size={2.6} color={MUTED} o={first * enter(t, b.answer)}>正确答案就在原文里</T>
      <T x={30} y={25} size={3.4} o={second * enter(t, b.chess)}>走哪一步棋</T>
      <T x={70} y={25} size={3.4} o={second * enter(t, b.shop)}>先试哪家饭馆</T>
      <T x={50} y={39} size={3.2} color={MUTED} o={second * enter(t, b.tryIt)}>没有答案本：试了，才知道结果好不好</T>
      <Term x={50} y={29} word="强化学习" gloss="靠试错和打分来学" o={gone * enter(t, b.rl - 0.1)} />
    </>
  )
}

function Loop({ t, b }: StageProps) {
  const on = span(t, b.loop - 0.2, b.dilemma - 0.3)
  if (on <= 0.01) return null
  // chapter 3 moves the loop aside to make room
  const aside = enter(t, b.policy - 0.3, 0.6)
  const k = 1 - 0.45 * aside
  const cx = 50 - 27 * aside
  const agent = cx - 20 * k
  const env = cx + 20 * k
  const back = on * (1 - enter(t, b.value - 0.2, 0.3) * aside)
  return (
    <>
      <Svg>
        <g opacity={on}>
          <Box x={agent} y={29} w={17 * k} h={11 * k} color={trace.data} />
          <Box x={env} y={29} w={17 * k} h={11 * k} o={enter(t, b.env)} />
          <Arrow d={`M${agent} ${29 - 6.5 * k}C${agent + 6} ${29 - 17 * k},${env - 6} ${29 - 17 * k},${env} ${29 - 6.5 * k}`} o={enter(t, b.act)} color={trace.data} />
        </g>
        <g opacity={back}>
          <Arrow d={`M${env} ${29 + 6.5 * k}C${env - 6} ${29 + 17 * k},${agent + 6} ${29 + 17 * k},${agent} ${29 + 6.5 * k}`} o={enter(t, b.num)} color={trace.good} />
        </g>
      </Svg>
      <T x={agent} y={29} size={3.6 * k + 0.4} o={on * enter(t, b.agent)}>智能体</T>
      <T x={env} y={29} size={3.6 * k + 0.4} o={on * enter(t, b.env)}>环境</T>
      <T x={cx} y={29 - 14.4 * k - 2.5} size={2.8} color={trace.data} o={on * enter(t, b.act)}>动作</T>
      <T x={cx} y={29 + 17 * k} size={3} color={trace.good} weight={600} o={back * enter(t, b.rw)} scale={spring(t, b.rw)}>奖励（一个数）</T>
      <T x={50} y={52} size={3} o={span(t, b.total - 0.4, b.notsaid - 0.3)}>目标：奖励加起来尽量多</T>
      <T x={50} y={52} size={3} o={span(t, b.which - 0.2, b.later - 0.4)}>不说「该做哪个」，只说「刚才这个值多少分」</T>
      <T x={50} y={52} size={3} o={span(t, b.later - 0.1, b.policy - 0.3)}>奖励可能很晚才来：整盘棋下完才知道输赢</T>
    </>
  )
}

/** Chapter 3, on the right of the loop. The three steps and their rewards are made up to show the idea. */
function PolicyValue({ t, b }: StageProps) {
  const pol = span(t, b.see - 0.2, b.value - 0.3)
  const val = span(t, b.val - 0.2, b.dilemma - 0.3)
  if (pol <= 0.01 && val <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={pol}>
          {[22, 31, 40].map((y, i) => (
            <g key={y} opacity={enter(t, b.see + i * 0.3)}>
              <Box x={58} y={y} w={17} h={6.5} />
              <Box x={85} y={y} w={17} h={6.5} color={trace.data} />
              <Arrow d={`M68 ${y}H75M73 ${y - 1.5}L75 ${y}L73 ${y + 1.5}`} o={enter(t, b.do1)} />
            </g>
          ))}
        </g>
        <g opacity={val}>
          {[54, 70, 86].map((x, i) => (
            <g key={x}>
              <Box x={x} y={27} w={11} h={9} color={i === 2 ? trace.good : BORDER} />
              {i < 2 && <Arrow d={`M${x + 6} 27H${x + 10}M${x + 8.5} 25.7L${x + 10} 27L${x + 8.5} 28.3`} o={1} />}
            </g>
          ))}
        </g>
      </Svg>
      {["路口", "死胡同", "门口"].map((s, i) => (
        <T key={s} x={58} y={[22, 31, 40][i]} size={2.8} o={pol * enter(t, b.see + i * 0.3)}>{s}</T>
      ))}
      {["往右", "掉头", "进门"].map((s, i) => (
        <T key={s} x={85} y={[22, 31, 40][i]} size={2.8} color={trace.data} o={pol * enter(t, b.do1 + i * 0.2)}>{s}</T>
      ))}
      <Term x={71} y={11} word="策略" gloss="情况 → 动作" o={pol * enter(t, b.pol)} />
      <Term x={70} y={11} word="价值" gloss="往后总共能指望拿多少" o={val} />
      {["+0", "+0", "+10"].map((s, i) => (
        <T key={i} x={[54, 70, 86][i]} y={27} size={3.6} weight={i === 2 ? 600 : 400} color={i === 2 ? trace.good : undefined} o={val * enter(t, b.future + i * 0.3)}>{s}</T>
      ))}
      <T x={54} y={36} size={2.4} color={MUTED} o={val * enter(t, b.now)}>奖励：眼前 0</T>
      <T x={54} y={39.5} size={2.4} color={MUTED} o={val * enter(t, b.long)}>价值：不低</T>
      <T x={70} y={45} size={2.4} color={MUTED} o={val * enter(t, b.big)}>示意的三步路</T>
    </>
  )
}

const X = [18, 34, 50, 66, 82]
/** A made-up record of a few pulls, only to show that a short record can mislead. */
const RECORD = ["2 / 3", "0 / 1", "1 / 2", "0 / 2", "1 / 4"]

function Machines({ t, b }: StageProps) {
  const on = enter(t, b.dilemma - 0.1)
  if (on <= 0.01) return null
  const act = 1 - enter(t, b.do - 0.3)
  const lit = span(t, b.use - 0.2, b.tryOther - 0.2)
  const other = span(t, b.tryOther, b.epsW - 0.2)
  return (
    <>
      <Svg>
        <g opacity={on * act}>
          {X.map((x, i) => (
            <Box key={x} x={x} y={24} w={12} h={13} color={i === 0 && lit > 0.5 ? trace.data : i === 3 && other > 0.5 ? trace.third : BORDER} />
          ))}
        </g>
      </Svg>
      {X.map((x, i) => (
        <Fragment key={x}>
          <T x={x} y={22} size={3} o={on * act}>{i + 1} 号</T>
          <T x={x} y={27} size={3} color={MUTED} o={on * act * (1 - enter(t, b.avg - 0.2))}>?%</T>
          <T x={x} y={27} size={2.8} o={act * enter(t, b.avg)} className="tabular">{RECORD[i]}</T>
        </Fragment>
      ))}
      <T x={50} y={11} size={2.6} color={MUTED} o={act * enter(t, b.avg)}>赢的次数 / 拉的次数（示意）</T>
      <T x={50} y={36} size={3} o={span(t, b.hidden - 0.2, b.avg - 0.2)}>每台中奖的机会不同，事先不告诉你</T>
      <T x={50} y={36} size={3} o={span(t, b.est - 0.4, b.use - 0.3)}>平均得分，当作价值的估计</T>
      <Term x={50} y={40} word="利用" gloss="拉目前平均最高的那台" o={span(t, b.use - 0.1, b.tryOther - 0.2)} />
      <T x={50} y={50} size={2.8} color={MUTED} o={span(t, b.luck - 0.2, b.tryOther - 0.2)}>只拉了 3 次的 2 / 3，说明不了什么</T>
      <Term x={50} y={40} word="探索" gloss="有时试试别的" o={span(t, b.exploreW - 0.1, b.epsW - 0.3)} />
      <T x={50} y={50} size={2.8} color={MUTED} o={span(t, b.cost - 0.2, b.epsW - 0.3)}>多探索：付代价。不探索：可能错过好机器</T>
      <T x={50} y={37} size={3.8} weight={600} o={span(t, b.epsW - 0.2, b.bonus - 0.3)}>ε-贪心</T>
      <T x={50} y={43.5} size={3} o={span(t, b.mostly - 0.1, b.bonus - 0.3)}>其余时候：拉平均最高的</T>
      <T x={50} y={49} size={3} color={trace.third} o={span(t, b.rare - 0.1, b.bonus - 0.3)}>ε 的概率：随便拉一台</T>
      <T x={50} y={37} size={3.8} weight={600} o={span(t, b.bonus - 0.2, b.do - 0.3)}>给拉得少的加分（UCB）</T>
      <T x={50} y={44} size={3} o={span(t, b.bonus, b.do - 0.3)}>挑「平均得分 + 加分」最高的那台</T>
      <T x={50} y={49.5} size={2.6} color={MUTED} o={span(t, b.chance - 0.2, b.do - 0.3)}>拉得越多，加分越小</T>
    </>
  )
}

function Closing({ t, b }: StageProps) {
  const on = enter(t, b.do - 0.1)
  if (on <= 0.01) return null
  return (
    <>
      <Term x={25} y={18} word="你" gloss="30 次" color={trace.data} o={on * enter(t, b.you)} />
      <Term x={50} y={18} word="ε-贪心" gloss="30 次" color={trace.loss} o={on * enter(t, b.same - 0.6)} />
      <Term x={75} y={18} word="UCB" gloss="30 次" color={trace.weights} o={on * enter(t, b.same - 0.3)} />
      <T x={50} y={30} size={3} o={enter(t, b.same)}>同一组机器，同样的运气</T>
      <T x={50} y={40} size={3} o={enter(t, b.where)}>盯住一：多少次花在最好的那台上</T>
      <T x={50} y={47} size={3} o={enter(t, b.many)}>盯住二：很多局平均，谁的总分高</T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <ChapterOne {...p} />
      <Loop {...p} />
      <PolicyValue {...p} />
      <Machines {...p} />
      <Closing {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "没有标准答案怎么学", audio, timing, poster: timing.beats.rl + 0.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
