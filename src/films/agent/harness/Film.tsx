import { LAB_TITLE } from "@/widgets/agent/HarnessLab"
import { PHASES } from "@/widgets/agent/harness-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 驾驭层, five chapters. One model box, the program growing around it; the six steps of a turn as a row that lights
 * up in order; a log under it that survives when the memory box empties; then an action done twice. The crash window
 * the lab asks about is not shown.
 */

const CHAPTERS = chaptersOf(script, timing)
const STEPS = [PHASES.build, PHASES.call, PHASES.logReply, PHASES.check, PHASES.run, PHASES.logResult]

function Around({ t, b }: StageProps) {
  if (t > b.round - 0.3) return null
  const o = during(t, b.one - 1, b.round - 0.7)
  return (
    <>
      <Heads t={t} until={b.round} list={[[b.one, "回复可以有文字，也可以有工具调用"], [b.prog, "事情要程序去做"], [b.hname, "模型外面这套程序：驾驭层"], [b.steady, "稳不稳，很大一部分看它"], [b.diff, "同一个模型，换套程序可能差很多"]]} />
      <Box x={50} y={32} w={18} h={9} o={o} title="模型" />
      <Box x={50} y={32} w={70} h={30} o={o * during(t, b.hname - 0.2)} dashed color={HI} />
      {["查订单", "算钱", "办退款"].map((n, i) => (
        <Box key={n} x={28 + i * 22} y={42} w={16} h={5.5} o={o * during(t, b.prog + i * 0.2)} lines={[n]} dashed />
      ))}
    </>
  )
}

function Turn({ t, b }: StageProps) {
  if (t < b.round - 0.8 || t > b.crash - 0.3) return null
  const o = during(t, b.round - 0.4, b.crash - 0.8)
  const at = t > b.putback ? 5 : t > b.exec ? 4 : t > b.valid ? 3 : t > b.model ? 1 : t > b.ctx ? 0 : -1
  return (
    <>
      <Heads t={t} until={b.crash} list={[[b.round, "转一轮要做什么"], [b.ctx, "拼上下文：规矩、任务、经过"], [b.notes, "记事本、技能目录也在这步放进去"], [b.model, "调模型，拿到回复"], [b.valid, "执行前先校验参数"], [b.exec, "参数合格才执行，结果放回对话"], [b.error, "参数出错，跳过执行并返回错误", BAD], [b.stop, "转到不要工具，或到上限"], [b.money2, "上限：免得一直转着花钱"]]} />
      {STEPS.map((s, i) => (
        <Box key={s} x={11 + i * 15.6} y={32} w={13} h={9} o={o * during(t, b.round + i * 0.1)} lines={[s]} dashed={i !== 1} color={i === at ? HI : undefined} />
      ))}
      <Arrow from={[89, 39]} to={[11, 39]} o={o * during(t, b.stop - 1.2)} dashed />
    </>
  )
}

function Log({ t, b }: StageProps) {
  if (t < b.crash - 0.8 || t > b.bad - 0.4) return null
  const o = during(t, b.crash - 0.4, b.bad - 0.9)
  const lost = t > b.lost && t < b.back
  return (
    <>
      <Heads t={t} until={b.bad} list={[[b.crash, "长任务可能碰上崩溃、重启", BAD], [b.lost, "程序退出，只在内存里的对话就没了", BAD], [b.append, "每走一步，日志添一条"], [b.noedit, "只往后添，不回头改"], [b.survive, "日志在循环外面：崩了它还在"], [b.back, "重启：照日志拼回，接着做"], [b.saved, "不用从头来"]]} />
      <Box x={50} y={24} w={44} h={10} o={o} title="内存里的对话" lines={[lost ? "（空了）" : "第 1、2、3 步……"]} color={lost ? BAD : undefined} />
      {[0, 1, 2, 3].map((n) => (
        <Box key={n} x={23 + n * 18} y={44} w={15} h={7} o={o * during(t, b.append + n * 0.4)} lines={[`日志第 ${n + 1} 条`]} color={HI} />
      ))}
      <Arrow from={[50, 39.5]} to={[50, 30]} o={o * during(t, b.back)} color={HI} />
    </>
  )
}

function Twice({ t, b }: StageProps) {
  if (t < b.bad - 0.8 || t > b.live - 0.3) return null
  const o = during(t, b.bad - 0.5, b.live - 0.8)
  return (
    <>
      <Heads t={t} until={b.live} list={[[b.bad, "有的动作做两遍就出事", BAD], [b.read, "重复查询不会改订单"], [b.money, "发钱、发信、下单：多一次多一份", BAD], [b.keyname, "带上编号"], [b.dup, "记录有效时能认出重复"], [b.asks, "或者：重做前先问做成了没有"]]} />
      <Box x={26} y={30} w={24} h={10} o={o * during(t, b.read - 0.3)} title="查订单" lines={["不改订单"]} />
      <Box x={72} y={30} w={26} h={10} o={o * during(t, b.money - 0.4)} title="发钱" lines={["做几次算几次"]} color={BAD} />
      <Box x={34} y={46} w={28} h={7} o={o * during(t, b.keyname)} lines={["同一个编号，发两次"]} dashed />
      <Box x={76} y={46} w={22} h={7} o={o * during(t, b.dup)} lines={["只办一次"]} color={HI} />
      <Arrow from={[49, 46]} to={[64, 46]} o={o * during(t, b.dup - 0.2)} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.live - 0.7) return null
  return (
    <>
      <Heads t={t} list={[[b.live, "接下来动手"]]} />
      <Box x={50} y={21} w={56} h={9} o={during(t, b.live)} title={LAB_TITLE} lines={t > b.replay ? ["模型回复：回放真实记录"] : []} />
      <Box x={50} y={34} w={56} h={7} o={during(t, b.unplug - 0.4)} lines={["走一步　拔电源　重启"]} />
      <Box x={50} y={47} w={56} h={7} o={during(t, b.two)} lines={["模型调用几次？退款几笔？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Around {...props} />
      <Turn {...props} />
      <Log {...props} />
      <Twice {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "驾驭层", audio, timing, poster: timing.beats.stop, Stage, chapters: CHAPTERS }

export default function HarnessFilm() {
  return <LessonFilm film={film} />
}
