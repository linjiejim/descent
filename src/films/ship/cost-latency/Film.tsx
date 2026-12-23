import { DAILY_GOAL } from "@/widgets/ship/cost-latency-core"
import { LAB_TITLE } from "@/widgets/ship/CostLatencyLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, T, chaptersOf, enter, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 成本与延迟, five chapters. A bill splits into three kinds of token; the prompt's fixed part moves to the front;
 * questions fork into a small and a large model; a timeline of two segments; then the task. No price, no total
 * and no multiple from the lab or the prediction is shown.
 */

const CHAPTERS = chaptersOf(script, timing)

function Bill({ t, b }: StageProps) {
  if (t > b.cache - 1.2) return null
  const o = during(t, 0.5, b.cache - 1.6)
  const k = during(t, b.hit - 0.4)
  return (
    <>
      <Heads t={t} until={b.cache - 0.8} list={[[1.2, "做法不同，账单能差好几倍"], [b.surprise, "先算清楚，再上线", BAD], [b.token, "按 token 收钱"], [b.dear, "输出单价通常高得多"], [b.long, "回答写多长，很要紧"]]} />
      <Box x={50} y={t < b.token ? 33 : 23} w={30} h={8} o={o * during(t, 0.8, b.hit - 0.3)} lines={["账单"]} />
      {["输入·命中缓存", "输入·没命中", "输出"].map((n, i) => (
        <Box key={n} x={20 + i * 30} y={33} w={26} h={10} o={o * k} lines={[n]} color={i === 2 && t > b.dear - 0.3 ? BAD : i === 0 && t > b.low - 0.2 ? OK : undefined} />
      ))}
      {[0, 1, 2].map((i) => (
        <Box key={i} x={20 + i * 30} y={45} w={i === 2 ? 24 : i === 1 ? 14 : 5} h={4} o={o * during(t, b.dear - 0.2 + i * 0.1)} color={i === 2 ? BAD : i === 0 ? OK : HI} />
      ))}
      <T x={50} y={51} size={2.4} o={o * during(t, b.dear)}>单价示意：长短只表示高低，不按比例</T>
    </>
  )
}

function Cache({ t, b }: StageProps) {
  if (t < b.cache - 1.6 || t > b.tier - 1.2) return null
  const o = during(t, b.cache - 1.2, b.tier - 1.6)
  const bad = t > b.stamp - 0.3
  return (
    <>
      <Heads t={t} until={b.tier - 0.8} list={[[b.cache - 0.8, "固定内容排最前，才能复用"], [b.stamp, "开头放时间戳：全部接不上", BAD], [b.expire, "缓存可能过期", BAD]]} />
      {bad && <Box x={17} y={33} w={14} h={10} o={o} lines={["时间戳"]} color={BAD} />}
      <Box x={bad ? 46 : 36} y={33} w={38} h={10} o={o} title="固定说明" lines={[bad ? "按没命中算" : "命中缓存"]} color={bad ? BAD : OK} />
      <Box x={bad ? 79 : 70} y={33} w={20} h={10} o={o} lines={["本次问题"]} color={bad ? BAD : undefined} />
      <T x={50} y={46} size={2.4} o={o}>请求从左往右读</T>
    </>
  )
}

function Route({ t, b }: StageProps) {
  if (t < b.tier - 1.6 || t > b.slow - 0.3) return null
  const o = during(t, b.tier - 1.2, b.slow - 0.7)
  const k = during(t, b.route - 0.6)
  return (
    <>
      <Heads t={t} until={b.slow - 0.6} list={[[b.tier - 0.8, "大模型贵一些，往往也慢一些"], [b.route, "模型路由：按难易分流"], [b.wrong, "分错了，拿到差的回答", BAD], [b.who, "分难易也要有人或程序做"]]} />
      <Box x={16} y={34} w={18} h={10} o={o} lines={["提问"]} />
      <Box x={47} y={34} w={18} h={10} o={o * k} lines={["分难易"]} color={t > b.wrong - 0.3 ? BAD : HI} />
      <Box x={80} y={26} w={22} h={9} o={o} lines={["小模型"]} />
      <Box x={80} y={43} w={22} h={9} o={o} lines={["大模型"]} />
      <Arrow from={[25.5, 34]} to={[37.5, 34]} o={o * k} />
      <Arrow from={[56.5, 32]} to={[68.5, 26]} o={o * k} />
      <Arrow from={[56.5, 36]} to={[68.5, 43]} o={o * k} />
    </>
  )
}

function Wait({ t, b }: StageProps) {
  if (t < b.slow - 0.7 || t > b.yours - 1) return null
  const o = during(t, b.slow - 0.4, b.yours - 1.4)
  const grow = Math.min(1, Math.max(0, (t - b.each) / 3))
  return (
    <>
      <Heads t={t} until={b.yours - 0.6} list={[[b.slow - 0.6, "快慢分两段"], [b.first, "首字等待"], [b.each, "剩余 token 数 = 输出数 − 1"], [b.stream, "边写边显示，读者能早点开始看"], [b.same, "总时间没变短"], [b.change, "价格和速度会变，要重新量", BAD]]} />
      <Box x={24} y={34} w={24} h={10} o={o * during(t, b.slow)} title="首字等待" lines={["发出到第一个"]} color={HI} />
      <Box x={38 + 24 * grow} y={34} w={4 + 48 * grow} h={10} o={o * during(t, b.each - 0.2)} lines={grow > 0.6 ? ["写出剩余 token"] : []} color={OK} />
      <T x={50} y={46} size={2.4} o={o * enter(t, b.each, 0.4)}>时间从左往右，写得越长，后一段越长</T>
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.yours - 1.2) return null
  return (
    <>
      <Heads t={t} list={[[b.yours - 0.8, "接下来动手"]]} />
      <Box x={50} y={22} w={56} h={9} o={during(t, b.yours - 0.6)} title={LAB_TITLE} />
      <Box x={50} y={35} w={60} h={8} o={during(t, b.four - 0.4)} lines={[`每天至少 ${DAILY_GOAL}提问，四条都达标`]} color={HI} />
      <Box x={50} y={47} w={66} h={8} o={during(t, b.made - 0.6)} lines={["公开价算费用，短输入测速估时间"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Bill {...props} />
      <Cache {...props} />
      <Route {...props} />
      <Wait {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "成本与延迟", audio, timing, poster: timing.beats.route, Stage, chapters: CHAPTERS }

export default function CostLatencyFilm() {
  return <LessonFilm film={film} />
}
