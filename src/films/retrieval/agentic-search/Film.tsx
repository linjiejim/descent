import { LAB_TITLE } from "@/widgets/retrieval/AgenticSearchLab"
import { MAX_CALLS, SEARCH_TOP, TOOL_DEFS } from "@/widgets/retrieval/agentic-search-tools"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 让模型自己去查, four chapters. One thing carries the film: the handbook on the right and who reaches into it.
 * No recorded answer, count or cost is shown.
 *
 * 1 固定流水线   program → one search with the question's words → model → no way back
 * 2 交给模型     two tools → the model asks, the program runs, the result returns → loop, with a cap
 * 3 代价         each round one more model call, everything resent
 * 4 动手         the lab's title, the two buttons, what to count
 */

const CHAPTERS = chaptersOf(script, timing)
export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name)

function Fixed({ t, b }: StageProps) {
  if (t > b.tool - 0.5) return null
  const end = b.two - 0.5
  return (
    <>
      <Heads t={t} until={b.tool} list={[[b.prog, "上一课：程序安排检索和重排"], [b.words, "这次只搜一次，不重排"], [b.cannot, "模型没法要求再查", BAD], [b.cheap, "好处：简单、快、便宜"], [b.two, "依据常分在两三处"]]} />
      <Box x={17} y={28} w={24} h={10} o={during(t, b.words - 0.3, end)} title="程序" lines={["搜一次"]} dashed />
      <Box x={50} y={28} w={24} h={10} o={during(t, b.words, end)} title="手册" lines={[`最多 ${SEARCH_TOP} 段原文`]} color={t > b.gap ? BAD : MUTED} />
      <Box x={83} y={28} w={24} h={10} o={during(t, b.hand - 0.2, end)} title="模型" lines={[t > b.cannot ? "只能回答" : "读这几段"]} color={FG} />
      <Arrow from={[30, 28]} to={[37, 28]} o={during(t, b.words, end)} dashed />
      <Arrow from={[63, 28]} to={[70, 28]} o={during(t, b.hand, end)} dashed />
      <Box x={50} y={43} w={44} h={6} o={during(t, b.gap, b.cheap - 0.3)} lines={["关键的一段没搜到，就一直缺着"]} color={BAD} />
      <Box x={28} y={29} w={34} h={10} o={during(t, b.two - 0.2, b.tool - 0.7)} title="第一处" lines={["电钻属于哪一类"]} color={t > b.kind ? HI : MUTED} />
      <Box x={72} y={29} w={34} h={10} o={during(t, b.two, b.tool - 0.7)} title="第二处" lines={["这一类怎么规定"]} color={t > b.rule ? HI : MUTED} />
      <Arrow from={[46, 29]} to={[54, 29]} o={during(t, b.rule, b.tool - 0.7)} />
    </>
  )
}

function Tools({ t, b }: StageProps) {
  if (t < b.tool - 0.7 || t > b.price - 0.4) return null
  const end = b.price - 0.7
  return (
    <>
      <Heads t={t} until={b.price} list={[[b.tool, "把搜索变成模型的工具"], [b.out, "模型说要用哪个，程序执行"], [b.back, "结果放回对话，再决定下一步"], [b.agent, "这就是一个小 Agent"], [b.jit, "按需去查：即时检索"], [b.limit, `程序设上限：最多 ${MAX_CALLS} 次模型调用`]]} />
      <Box x={20} y={30} w={24} h={12} o={during(t, b.tool - 0.3, end)} title="模型" lines={["决定查什么"]} color={FG} />
      <Box x={52} y={30} w={20} h={12} o={during(t, b.out - 0.2, end)} title="程序" lines={["执行工具"]} dashed />
      <Box x={82} y={23} w={22} h={8} o={during(t, b.sfind - 0.2, end)} title={TOOL_NAMES[0]} lines={["按关键词搜"]} color={HI} />
      <Box x={82} y={38} w={22} h={8} o={during(t, b.open - 0.2, end)} title={TOOL_NAMES[1]} lines={["按编号打开"]} color={HI} />
      <Arrow from={[33, 27]} to={[41, 27]} o={during(t, b.out, end)} />
      <Arrow from={[41, 34]} to={[33, 34]} o={during(t, b.back, end)} dashed />
      <Arrow from={[63, 28]} to={[70, 24]} o={during(t, b.run, end)} dashed />
      <Arrow from={[63, 32]} to={[70, 37]} o={during(t, b.run, end)} dashed />
      <Term x={20} y={46} word={t > b.jit ? "即时检索" : "Agent"} gloss={t > b.jit ? "用到时才去查" : "循环里用工具的模型"} size={3.6} o={during(t, b.agent, end)} />
      <Box x={60} y={47} w={36} h={5.4} o={during(t, b.next, end)} lines={["换个词搜，还是打开一段？"]} />
    </>
  )
}

function Cost({ t, b }: StageProps) {
  if (t < b.price - 0.6 || t > b.play - 0.4) return null
  const end = b.play - 0.7
  return (
    <>
      <Heads t={t} until={b.play} list={[[b.price, "能改主意，要付代价", BAD], [b.more, "多查一轮，多一次模型调用"], [b.again, "之前的内容仍占输入空间"], [b.slower, "更慢，输入 token 更多"], [b.off, "搜偏了：花了调用，没有进展", BAD], [b.enough, "简单问题，固定做法常常够"]]} />
      <Box x={22} y={22} w={26} h={6} o={during(t, b.price, end)} lines={["第 1 次调用：问题"]} />
      <Box x={30} y={31} w={42} h={6} o={during(t, b.more, end)} lines={["第 2 次：问题 + 搜索结果"]} color={t > b.again ? HI : MUTED} />
      <Box x={38} y={40} w={58} h={6} o={during(t, b.more + 0.4, end)} lines={["第 3 次：问题 + 搜索结果 + 打开的全文"]} color={t > b.again ? HI : MUTED} />
      <Box x={82} y={26} w={24} h={14} o={during(t, b.both - 0.2, end)} title="混着用" lines={["先查一批", "不够再查"]} />
      <Box x={50} y={50} w={30} h={5} o={during(t, b.tok, end)} lines={["长度是示意"]} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.play - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.play, LAB_TITLE]]} />
      <Box x={30} y={22} w={24} h={8} o={during(t, b.btn - 0.2)} lines={["搜索"]} size={3.2} color={FG} />
      <Box x={70} y={22} w={24} h={8} o={during(t, b.btn)} lines={["打开"]} size={3.2} color={FG} />
      <Box x={50} y={32} w={50} h={4.4} o={during(t, b.head - 0.2, b.write - 0.3)} lines={["结果只给标题和开头几个字"]} />
      <Box x={50} y={32} w={40} h={4.4} o={during(t, b.write)} lines={["两问的题，两问都答"]} />
      <Box x={30} y={39} w={32} h={8} o={during(t, b.count - 0.2)} lines={["用了几步？"]} size={2.8} color={HI} />
      <Box x={70} y={39} w={32} h={8} o={during(t, b.base - 0.2)} lines={["每一问有依据吗？"]} size={2.8} color={HI} />
      <Box x={50} y={50} w={44} h={6} o={during(t, b.rec - 0.2)} lines={["两份记录：固定流水线、Agent"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Fixed {...props} />
      <Tools {...props} />
      <Cost {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "让模型自己去查", audio, timing, poster: timing.beats.back + 1, Stage, chapters: CHAPTERS }

export default function AgenticSearchFilm() {
  return <LessonFilm film={film} />
}
