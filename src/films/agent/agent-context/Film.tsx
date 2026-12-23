import { LAB_TITLE } from "@/widgets/agent/AgentContextLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 上下文是稀缺资源, five chapters. A stack of history that grows, then one way out per chapter: the stack is
 * squeezed into a summary, written out to a notebook, or handed to a second context. The last chapter shows five
 * blank records with three slots. No record text or recorded answer of the lab appears.
 */

const CHAPTERS = chaptersOf(script, timing)

function Pile({ t, b }: StageProps) {
  if (t > b.zname - 0.3) return null
  const o = 1 - (t > b.zname - 0.8 ? Math.min(1, (t - b.zname + 0.8) / 0.4) : 0)
  return (
    <>
      <Heads t={t} until={b.zname} list={[[b.grow, "每做一步，记录长一截"], [b.junk, "网页、菜单、报错，都堆着"], [b.again, "不替你存：每次重新发"], [b.cap, "一次能读的长度有上限", BAD], [b.find, "越多，越不容易准确找回", BAD], [b.pick, "下一步该带上什么？"], [b.eng, "上下文工程：挑什么、怎么放"]]} />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <Box key={n} x={34} y={47 - n * 6} w={36} h={5} o={o * during(t, b.grow - 0.4 + n * 0.35)} lines={[`第 ${n + 1} 步的记录`]} />
      ))}
      <Box x={76} y={30} w={24} h={12} o={o * during(t, b.again - 0.2)} title="模型" lines={["这一次的输入"]} color={HI} />
      <Arrow from={[53, 30]} to={[63, 30]} o={o * during(t, b.again)} />
    </>
  )
}

function Squeeze({ t, b }: StageProps) {
  if (t < b.zname - 0.8 || t > b.nname - 0.3) return null
  const o = during(t, b.zname - 0.4, b.nname - 0.8)
  const clearing = during(t, b.raw - 0.4, b.nname - 0.8)
  return (
    <>
      <Heads t={t} until={b.nname} list={[[b.zname, "压缩：旧内容改写成摘要"], [b.gone, "摘要可能漏掉细节", BAD], [b.say1, "比如顺口提过的一句要求", BAD], [b.unknown, "说不准以后哪条有用"], [b.raw, "先确认能取回同一份原文"], [b.url, "能取回原文，才只留网址"], [b.safe, "网页会变，重要条款另存"]]} />
      {[0, 1, 2, 3].map((n) => (
        <Box key={n} x={24} y={22 + n * 7} w={28} h={5} o={o * (1 - clearing)} lines={["一段旧记录"]} />
      ))}
      <Arrow from={[40, 32]} to={[58, 32]} o={o * (1 - clearing) * during(t, b.sum - 0.3)} />
      <Box x={75} y={32} w={28} h={10} o={o * (1 - clearing) * during(t, b.sum)} title="摘要" lines={[t > b.gone ? "有些细节不在了" : "短很多"]} color={t > b.gone ? BAD : HI} />
      <Box x={28} y={33} w={34} h={14} o={clearing} title="查询返回" lines={t > b.url ? ["网址：留着", "正文：清掉了"] : ["网址", "正文一大段"]} color={t > b.url ? HI : undefined} />
      <Box x={74} y={33} w={30} h={10} o={clearing * during(t, b.url + 0.5)} lines={["已确认能取回原文"]} dashed />
    </>
  )
}

function Notes({ t, b }: StageProps) {
  if (t < b.nname - 0.8 || t > b.sname - 0.3) return null
  const o = during(t, b.nname - 0.4, b.sname - 0.8)
  return (
    <>
      <Heads t={t} until={b.sname} list={[[b.nname, "记笔记：写到上下文外面"], [b.back, "要用时再读回来"], [b.todo, "比如待办清单：做完划掉"], [b.notin, "没记下的，光翻笔记找不到", BAD], [b.whenq, "记什么、什么时候记"]]} />
      <Box x={24} y={33} w={28} h={16} o={o} title="上下文" lines={["正在做的这一步"]} />
      <Box x={76} y={33} w={28} h={16} o={o * during(t, b.outside - 0.3)} title="笔记" lines={["记下的几条"]} dashed />
      <Arrow from={[39, 29]} to={[61, 29]} o={o * during(t, b.outside)} />
      <Arrow from={[61, 38]} to={[39, 38]} o={o * during(t, b.back)} dashed />
      <Box x={50} y={49} w={34} h={6} o={o * during(t, b.notin)} lines={["原记录还在就回查"]} color={BAD} />
    </>
  )
}

function Isolate({ t, b }: StageProps) {
  if (t < b.sname - 0.8 || t > b.yourturn - 0.3) return null
  const o = during(t, b.sname - 0.4, b.yourturn - 0.8)
  return (
    <>
      <Heads t={t} until={b.yourturn} list={[[b.sname, "隔离：另一个上下文做一段活"], [b.brief, "主线只收一小段结论"], [b.unseen, "过程也就看不到了", BAD], [b.mix, "三种各有代价，常混着用"]]} />
      <Box x={24} y={33} w={26} h={16} o={o} title="主线" lines={["只收结论"]} />
      <Box x={74} y={33} w={32} h={18} o={o * during(t, b.other - 0.3)} title="另一次模型调用" lines={t > b.lots ? ["材料、材料、材料", "一步步的过程"] : []} dashed color={t > b.unseen ? BAD : HI} />
      <Arrow from={[37.5, 29]} to={[57.5, 29]} o={o * during(t, b.other)} />
      <Arrow from={[57.5, 38]} to={[37.5, 38]} o={o * during(t, b.brief - 0.2)} />
      <Box x={47.5} y={47} w={20} h={5.5} o={o * during(t, b.brief)} lines={["一小段结论"]} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.yourturn - 0.7) return null
  return (
    <>
      <Heads t={t} list={[[b.yourturn, "换你当压缩的人"]]} />
      <Box x={50} y={18} w={56} h={7} o={during(t, b.yourturn)} title={LAB_TITLE} />
      {[0, 1, 2, 3, 4].map((n) => (
        <Box key={n} x={18 + n * 16} y={32} w={13} h={10} o={during(t, b.three - 0.6 + n * 0.12)} lines={[`记录 ${n + 1}`]} color={t > b.three && n < 3 ? HI : undefined} dashed={t > b.three && n > 2} />
      ))}
      <Box x={50} y={46} w={56} h={7} o={during(t, b.ask - 0.2)} lines={[t > b.say ? "缺了信息时，回答会不会说缺？" : t > b.count ? "接手的模型实际答对几个？" : "后面的问题，答得出吗？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Pile {...props} />
      <Squeeze {...props} />
      <Notes {...props} />
      <Isolate {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "上下文是稀缺资源", audio, timing, poster: timing.beats.brief + 0.5, Stage, chapters: CHAPTERS }

export default function AgentContextFilm() {
  return <LessonFilm film={film} />
}
