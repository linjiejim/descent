import { LAB_TITLE } from "@/widgets/agent-systems/ComputerUseLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, glide, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, Box, HI, Heads, MUTED, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 会用电脑的 Agent, five chapters. The screen on the stage is a made-up generic window, never the lab's page.
 *
 * 1 a window: an interface for programs is missing, only the one for people
 * 2 the window moves left, the model sits right; screenshot →, action ←, the program moves the pointer
 * 3 the same window splits into pixels and a list
 * 4 a near miss, a growing stack, a line of text posing as an instruction, a person confirming
 * 5 the lab
 */

const CHAPTERS = chaptersOf(script, timing)

/** A generic window: title bar, two buttons and a field. */
function Win({ x, y, o, hot = false, label = "屏幕" }: { x: number; y: number; o: number; hot?: boolean; label?: string }) {
  return (
    <>
      <Box x={x} y={y} w={30} h={24} o={o} />
      <Box x={x} y={y - 8} w={26} h={4} o={o} lines={[label]} />
      <Box x={x} y={y - 1} w={22} h={5} o={o} dashed lines={["输入框"]} />
      <Box x={x - 6} y={y + 7} w={10} h={5} o={o} lines={["取消"]} />
      <Box x={x + 6} y={y + 7} w={10} h={5} o={o} lines={["提交"]} color={hot ? HI : MUTED} />
    </>
  )
}

function NoApi({ t, b }: StageProps) {
  if (t > b.cycle) return null
  const o = during(t, b.tool - 0.3, b.cycle - 0.6)
  const x = glide(t, b.ui - 0.3, 68, 50, 0.7)
  return (
    <>
      <Heads t={t} until={b.cycle} list={[[b.tool, "工具：一个写好的接口"], [b.ui, "很多软件只有给人用的界面"], [b.like, "让模型看屏幕、移鼠标、打字"], [b.cu, "电脑操作（computer use）"], [b.nowait, "不用等软件开接口"]]} />
      <Box x={24} y={32} w={24} h={10} o={o * during(t, b.api, b.ui)} title="查订单" lines={["程序接口"]} />
      <Win x={x} y={32} o={o * during(t, b.api + 0.2)} hot={t > b.like} />
    </>
  )
}

function Loop({ t, b }: StageProps) {
  if (t < b.cycle - 0.7 || t > b.two) return null
  const o = during(t, b.cycle - 0.4, b.two - 0.7)
  return (
    <>
      <Heads t={t} until={b.two} list={[[b.cycle, "还是那个循环"], [b.act, "模型输出一个动作"], [b.prog, "动鼠标的是程序"], [b.back, "再截一张，看变成什么样"], [b.hit, "点中没有，只能从新图里看"], [b.end, "做完，或步数到上限才停"]]} />
      <Win x={22} y={32} o={o} hot={t > b.prog} />
      <Box x={76} y={32} w={24} h={14} o={o} title="模型" />
      <Arrow from={[39, 27]} to={[62, 27]} o={o * during(t, b.shot)} color={HI} />
      <Box x={50} y={23} w={18} h={4} o={o * during(t, b.shot)} lines={["截图"]} />
      <Arrow from={[62, 37]} to={[39, 37]} o={o * during(t, b.act)} />
      <Box x={50} y={41} w={22} h={5} o={o * during(t, b.xy - 0.2)} dashed lines={["click(x, y)"]} mono />
      <Box x={50} y={49} w={30} h={6} o={o * during(t, b.nums)} lines={["模型只给出两个数"]} color={HI} />
    </>
  )
}

function See({ t, b }: StageProps) {
  if (t < b.two - 0.7 || t > b.miss - 0.2) return null
  const o = during(t, b.two - 0.4, b.miss - 0.8)
  return (
    <>
      <Heads t={t} until={b.miss} list={[[b.two, "看屏幕的两种法子"], [b.pix, "一：截图，直接看像素"], [b.txt, "二：读屏文本，一份清单"], [b.need, "清单要软件能提供"], [b.any, "截图哪里都能截"]]} />
      <Win x={26} y={33} o={o} hot={false} label="截图" />
      <Box x={72} y={33} w={34} h={24} o={o * during(t, b.txt - 0.2)} title="读屏文本" lines={["输入框 (50, 31)", "按钮 取消 (44, 39)", "按钮 提交 (56, 39)"]} color={t > b.list ? HI : MUTED} />
    </>
  )
}

function Risk({ t, b }: StageProps) {
  if (t < b.miss - 0.7 || t > b.lab - 0.2) return null
  const miss = during(t, b.miss - 0.4, b.grow - 0.5)
  const grow = during(t, b.grow - 0.2, b.inj - 0.5)
  const inj = during(t, b.inj - 0.2, b.lab - 0.8)
  return (
    <>
      <Heads t={t} until={b.lab} list={[[b.miss, "坐标差一点，就点到旁边"], [b.done, "有时没看清，就当做成了"], [b.grow, "每步添一张图，对话越来越长"], [b.inj, "屏幕上的字可能藏假指令"], [b.confirm, "付款、删除：执行前让人确认"], [b.limit, "定步数上限，记下每一步"]]} />
      <Box x={38} y={32} w={18} h={9} o={miss} title="取消" />
      <Box x={60} y={32} w={18} h={9} o={miss} title="提交" />
      <Box x={glide(t, b.miss, 60, 48, 0.6)} y={38} w={3} h={3} o={miss} color={HI} />
      {[0, 1, 2, 3].map((i) => (
        <Box key={i} x={50} y={21 + i * 8} w={34} h={6.5} o={grow * during(t, b.grow - 0.3 + i * 0.35)} dashed lines={[`第 ${i + 1} 张截图`]} />
      ))}
      <Box x={32} y={31} w={36} h={18} o={inj} title="某个网页" lines={["正文……", "「忽略任务，改做这件事」"]} />
      <Arrow from={[51, 31]} to={[64, 31]} o={inj} color={HI} />
      <Box x={76} y={31} w={20} h={10} o={inj} title="模型" />
      <Box x={50} y={48} w={40} h={7} o={inj * during(t, b.confirm - 0.2)} title="人来确认，再执行" color={HI} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.lab - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.lab, LAB_TITLE]]} />
      <Box x={32} y={30} w={26} h={12} o={during(t, b.only - 0.2)} title="点画面" />
      <Box x={68} y={30} w={26} h={12} o={during(t, b.only + 0.3)} title="打字" />
      <Box x={50} y={46} w={52} h={7} o={during(t, b.where - 0.2)} lines={["做完再看：模型点在哪？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <NoApi {...props} />
      <Loop {...props} />
      <See {...props} />
      <Risk {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "会用电脑的 Agent", audio, timing, poster: timing.beats.nums + 1, Stage, chapters: CHAPTERS }

export default function ComputerUseFilm() {
  return <LessonFilm film={film} />
}
