import { LAB_TITLE } from "@/widgets/agent/MemoryNotesLab"
import { SKILL_LAB_TITLE } from "@/widgets/agent/MemorySkillsLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 记忆与技能, five chapters. Today and tomorrow as two boxes with nothing between them; a notebook appears between
 * them; its lines go out of date; a shelf of skill files whose names are always in the input and whose text is
 * opened only when needed; then the two labs. No recorded conversation or answer appears.
 */

const CHAPTERS = chaptersOf(script, timing)

function Gap({ t, b }: StageProps) {
  if (t > b.bname - 0.3) return null
  const o = during(t, b.day - 1, b.bname - 0.7)
  return (
    <>
      <Heads t={t} until={b.bname} list={[[b.day, "今天说过的，明天还在吗？"], [b.same, "聊天不改变模型"], [b.empty, "输入里没有，就用不上", BAD], [b.program, "看着记得：是程序替它存了"], [b.save, "要记住，得程序存下来"]]} />
      <Box x={22} y={32} w={26} h={14} o={o} title="今天" lines={["说了几件事"]} />
      <Box x={78} y={32} w={26} h={14} o={o * during(t, b.day)} title="明天" lines={[t > b.empty ? "输入里是空的" : "新的一次输入"]} color={t > b.empty ? BAD : undefined} />
      <Box x={50} y={32} w={20} h={11} o={o * during(t, b.save - 0.2)} dashed title="存下来" color={HI} />
    </>
  )
}

function Book({ t, b }: StageProps) {
  if (t < b.bname - 0.8 || t > b.how - 0.5) return null
  const o = during(t, b.bname - 0.4, b.how - 1)
  const old = t > b.old
  return (
    <>
      <Heads t={t} until={b.how} list={[[b.bname, "记事本"], [b.note, "聊完：记几条"], [b.load, "下次开口前：放进输入"], [b.longer, "记得越多，占的输入越多"], [b.decide, "记什么，常常也是模型决定"], [b.old, "记下的东西会过时", BAD], [b.noauto, "记事本不会自己更新", BAD], [b.nodate, "「这周」「今天」要带日期", BAD], [b.sure, "对的错的，读起来一样肯定", BAD], [b.edit, "能查、能改、能删"], [b.check, "回头对照原始对话，改笔记"]]} />
      <Box x={18} y={32} w={22} h={13} o={o} title="对话" lines={["今天"]} />
      <Box x={50} y={32} w={30} h={20} o={o} title="记事本" lines={t > b.note ? [old ? "住址（可能已搬）" : "住址", old ? "口味（可能变了）" : "口味", t > b.nodate ? "这周……（哪一周？）" : "别的要记的"] : []} color={old ? BAD : HI} />
      <Box x={82} y={32} w={22} h={13} o={o * during(t, b.load - 0.3)} title="下次" lines={["输入"]} />
      <Arrow from={[29.5, 32]} to={[34.5, 32]} o={o * during(t, b.note - 0.2)} />
      <Arrow from={[65.5, 32]} to={[70.5, 32]} o={o * during(t, b.load)} />
      <Box x={50} y={49} w={44} h={6} o={o * during(t, b.check)} lines={["原始对话记录：拿来核对"]} dashed />
    </>
  )
}

function Skills({ t, b }: StageProps) {
  if (t < b.how - 0.9 || t > b.guest - 0.3) return null
  const o = during(t, b.how - 0.5, b.guest - 0.8)
  return (
    <>
      <Heads t={t} until={b.guest} list={[[b.how, "另一类要记的：做事的方法"], [b.sname, "写成文件，叫一个技能"], [b.idx, "先带目录和读取工具的说明"], [b.full, "要求读取后，下次请求带正文"], [b.idle, "无关的话，不必去翻"], [b.light, "目录和工具说明也占输入"], [b.safe, "来源要可靠", BAD]]} />
      <Box x={24} y={33} w={30} h={24} o={o} title={t > b.full ? "下一次请求" : "第一次请求"} lines={t > b.idx ? ["技能甲、乙的目录", "读取工具说明", ...(t > b.full ? ["技能甲正文"] : [])] : []} />
      <Box x={76} y={25} w={30} h={10} o={o * during(t, b.sname - 0.2)} dashed title="技能甲" lines={["全文"]} color={t > b.full ? HI : undefined} />
      <Box x={76} y={41} w={30} h={10} o={o * during(t, b.sname)} dashed title="技能乙" lines={["全文"]} />
      <Arrow from={[60.5, 25]} to={[39.5, 29]} o={o * during(t, b.full)} color={HI} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.guest - 0.7) return null
  return (
    <>
      <Heads t={t} list={[[b.guest, "接下来动手"]]} />
      <Box x={50} y={22} w={60} h={9} o={during(t, b.guest)} title={LAB_TITLE} lines={t > b.three ? ["三种记忆，同样的问题"] : []} />
      <Box x={50} y={35} w={60} h={9} o={during(t, b.file2 - 0.3)} title={SKILL_LAB_TITLE} />
      <Box x={50} y={48} w={60} h={7} o={during(t, b.valid - 0.6)} lines={["答得肯定时，依据还算数吗？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Gap {...props} />
      <Book {...props} />
      <Skills {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "记忆与技能", audio, timing, poster: timing.beats.full + 0.8, Stage, chapters: CHAPTERS }

export default function MemorySkillsFilm() {
  return <LessonFilm film={film} />
}
