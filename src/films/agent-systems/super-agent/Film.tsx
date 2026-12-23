import { LAB_TITLE } from "@/widgets/agent-systems/SuperAgentLab"
import { FEATURES } from "@/widgets/agent-systems/super-agent-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, glide, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, MUTED, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 常驻 Agent, five chapters. One system diagram is built up piece by piece and stays on stage.
 *
 * 1 the word, four cards around it, then the cards give way to 工程特征
 * 2 one session box; an event source appears on its left and wakes it
 * 3 the box becomes the dispatcher, two working sessions drop out of it
 * 4 a log under them, a machine that breaks and is replaced; a chat channel on the right
 * 5 the lab's switches
 */

const CHAPTERS = chaptersOf(script, timing)

function Word({ t, b }: StageProps) {
  if (t > b.resident) return null
  const o = during(t, b.sa - 0.3, b.resident - 0.6)
  const cards = [["很多工具的产品", b.tools], ["分头干活的一队", b.team], ["趋势预测里的词", b.trend], ["系统架构名", b.arch]] as const
  return (
    <>
      <Heads t={t} until={b.resident} list={[[b.sa, "「超级智能体」"], [b.none, "没有统一定义"], [b.feat, "拆成能查证的工程特征"], [b.solve, "解决什么？多出什么？"]]} />
      {cards.map(([s, at], i) => (
        <Box key={s} x={i % 2 ? 70 : 30} y={i < 2 ? 25 : 41} w={30} h={10} o={o * during(t, at - 0.2)} lines={[s]} color={t > b.feat ? MUTED : HI} dashed={t > b.feat} />
      ))}
    </>
  )
}

function System({ t, b }: StageProps) {
  if (t < b.resident - 0.6 || t > b.switch - 0.2) return null
  const o = during(t, b.resident - 0.3, b.switch - 0.7)
  const multi = during(t, b.router - 0.2)
  const down = t > b.broke && t < b.again
  return (
    <>
      <Heads
        t={t}
        until={b.switch}
        list={[
          [b.resident, "一：常驻"],
          [b.fail, "事件也能叫醒它"],
          [b.take, "先判断该不该接"],
          [b.knock, "交给模型判断要花调用"],
          [b.router, "二：编排者分派"],
          [b.sep, "各用各的上下文"],
          [b.hand_over, "代价：派活和交接"],
          [b.outside, "三：记录放在环境之外"],
          [b.broke, "环境坏了，换一台接着做"],
          [b.store, "代价：存记录、能重建"],
          [b.channel, "四：接进聊天渠道"],
          [b.fake, "入口多了，假指令机会也多"],
          [b.summary, "这四个是本课的归纳"],
        ]}
      />
      <Box x={50} y={20} w={24} h={7} o={o} title={t > b.router ? "编排者会话" : "一个会话"} />
      <Box x={15} y={20} w={18} h={9} o={o * during(t, b.fail - 0.2)} title="事件" lines={["测试、消息"]} dashed color={t > b.fake ? BAD : HI} />
      <Arrow from={[24.5, 20]} to={[37.5, 20]} o={o * during(t, b.call)} color={HI} />
      {[36, 64].map((x, i) => (
        <div key={x}>
          <Box x={x} y={glide(t, b.router - 0.2, 22, 34, 0.7)} w={22} h={7} o={o * multi} title={`工作会话 ${i + 1}`} />
          <Arrow from={[50 + (x - 50) * 0.3, 24]} to={[x, 30]} o={o * during(t, b.workers)} />
        </div>
      ))}
      <Box x={36} y={47} w={22} h={7} o={o * during(t, b.outside)} title="会话记录" lines={t > b.append ? ["只追加"] : []} color={HI} />
      <Box x={64} y={47} w={22} h={7} o={o * during(t, b.outside + 0.3)} dashed title={down ? "环境坏了" : t > b.again ? "新的环境" : "运行环境"} color={down ? BAD : MUTED} />
      <Arrow from={[47.5, 47]} to={[52.5, 47]} o={o * during(t, b.again)} color={HI} />
      <Box x={85} y={20} w={18} h={9} o={o * during(t, b.channel - 0.2)} title="聊天渠道" dashed color={t > b.fake ? BAD : HI} />
      <Arrow from={[75.5, 20]} to={[62.5, 20]} o={o * during(t, b.channel)} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.switch - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.switch, LAB_TITLE]]} />
      {FEATURES.map((f, i) => (
        <Box key={f.id} x={28 + (i % 2) * 44} y={21 + Math.floor(i / 2) * 11} w={38} h={8} o={during(t, b.switch + i * 0.2)} lines={[f.label]} />
      ))}
      <Box x={50} y={45} w={46} h={7} o={during(t, b.step - 0.2)} lines={[t > b.grow ? "图上多出什么？代价是什么？" : "一件件推"]} color={HI} />
      <Box x={50} y={52} w={30} h={4.5} o={during(t, b.hand - 0.2)} lines={["示意：手写规则"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Word {...props} />
      <System {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "常驻 Agent", audio, timing, poster: timing.beats.sep + 1, Stage, chapters: CHAPTERS }

export default function SuperAgentFilm() {
  return <LessonFilm film={film} />
}
