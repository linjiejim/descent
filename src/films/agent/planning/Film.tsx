import { LAB_TITLE } from "@/widgets/agent/PlanningCatchLab"
import { RUNS_TITLE } from "@/widgets/agent/PlanningRunsLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, MUTED, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 规划与验证, five chapters. A task with a checklist, then one added step per chapter. No puzzle of the lab and no
 * recorded outcome appears.
 */

const CHAPTERS = chaptersOf(script, timing)

function One({ t, b }: StageProps) {
  if (t > b.pname - 0.4) return null
  const o = during(t, b.many - 0.3, b.pname - 1)
  return (
    <>
      <Heads t={t} until={b.pname} list={[[b.many, "一道有好几条要求的题"], [b.one, "漏一条，整个答案就错了", BAD], [b.straight, "一次回答里也能逐步试算"], [b.steps, "办法：让它多走几步"]]} />
      {[1, 2, 3, 4].map((n) => (
        <Box key={n} x={30} y={14 + n * 9} w={28} h={7} o={o * during(t, b.many + n * 0.2)} lines={[`要求 ${n}${n === 3 && t > b.one ? "：没满足" : ""}`]} color={n === 3 && t > b.one ? BAD : MUTED} />
      ))}
      <Box x={72} y={32} w={24} h={11} o={o * during(t, b.many + 0.6)} title="答案" />
    </>
  )
}

function Steps({ t, b }: StageProps) {
  if (t < b.pname - 0.9 || t > b.sname) return null
  const plan = during(t, b.pname - 0.4, b.aname - 0.6)
  const along = during(t, b.aname - 0.3, b.sname - 0.7)
  return (
    <>
      <Heads t={t} until={b.sname} list={[[b.pname, "先计划：先写怎么做"], [b.follow2, "再照计划做"], [b.aname, "边做边查：做一步，看一眼"], [b.rpaper, "ReAct：推理和行动交替"], [b.tools2, "能查能跑，就是那个循环"]]} />
      <Box x={24} y={30} w={24} h={14} o={plan} title="写计划" lines={["先看哪几条"]} />
      <Box x={70} y={30} w={24} h={14} o={plan * during(t, b.follow2 - 0.2)} title="照着做" />
      <Arrow from={[37, 30]} to={[56.5, 30]} o={plan * during(t, b.follow2)} />
      <Box x={22} y={30} w={18} h={10} o={along} title="想" />
      <Box x={50} y={30} w={18} h={10} o={along} title="做一步" dashed />
      <Box x={78} y={30} w={18} h={10} o={along * during(t, b.look - 0.2)} title="看结果" dashed color={HI} />
      <Arrow from={[32, 30]} to={[40, 30]} o={along} />
      <Arrow from={[60, 30]} to={[68, 30]} o={along * during(t, b.look)} />
      <Box x={50} y={47} w={60} h={6} o={along * during(t, b.look + 0.4)} lines={["看到的结果，决定下一步"]} color={HI} />
    </>
  )
}

function Review({ t, b }: StageProps) {
  if (t < b.sname - 0.9 || t > b.ext) return null
  const self = during(t, b.sname - 0.4, b.oname - 0.6)
  const other = during(t, b.oname - 0.3, b.ext - 0.7)
  return (
    <>
      <Heads t={t} until={b.ext} list={[[b.sname, "自查：再调同一个模型"], [b.samem, "当作自己的回答，检查并改错"], [b.oname, "他审：同一个模型当审核员，先判过不过"], [b.noctx, "审核员也能看到解题过程"], [b.cannot, "它也会看错", BAD]]} />
      <Box x={26} y={30} w={24} h={14} o={self} title="模型" lines={["先答，再查"]} />
      <Box x={74} y={30} w={24} h={14} o={self} title="它的答案" />
      <Arrow from={[38.5, 26]} to={[61.5, 26]} o={self} />
      <Arrow from={[61.5, 34]} to={[38.5, 34]} o={self} />
      <Box x={24} y={30} w={24} h={12} o={other} title="作答的模型调用" />
      <Box x={74} y={30} w={24} h={12} o={other} title="审核的模型调用" color={t > b.cannot ? BAD : HI} />
      <Arrow from={[36.5, 30]} to={[61, 30]} o={other * during(t, b.fresh)} />
      <Box x={50} y={46} w={40} h={6} o={other * during(t, b.noctx, b.cannot - 0.3)} lines={["题目 + 上次的完整回答"]} />
    </>
  )
}

function Outside({ t, b }: StageProps) {
  if (t < b.ext - 0.9 || t > b.judge2 - 0.3) return null
  const o = during(t, b.ext - 0.4, b.judge2 - 0.9)
  return (
    <>
      <Heads t={t} until={b.judge2} list={[[b.ext, "一种不靠模型判断的检查"], [b.code, "要求写成代码，逐条核对"], [b.tests, "写代码时：跑测试"], [b.extra, "程序核对不调模型，请模型修改才再花钱"]]} />
      <Box x={24} y={30} w={20} h={11} o={o} title="模型" />
      <Box x={72} y={30} w={28} h={14} o={o * during(t, b.code - 0.2)} dashed title={t > b.tests ? "测试" : "程序核对"} lines={t > b.each2 ? ["第 1 条 ✓", "第 2 条 ✗"] : []} color={HI} />
      <Arrow from={[34.5, 27]} to={[57.5, 27]} o={o * during(t, b.code)} />
      <Arrow from={[57.5, 34]} to={[34.5, 34]} o={o * during(t, b.err - 0.2)} dashed />
      <Box x={46} y={45} w={24} h={6} o={o * during(t, b.err, b.extra - 0.3)} lines={["把报错交回去"]} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.judge2 - 0.7) return null
  return (
    <>
      <Heads t={t} list={[[b.judge2, "接下来动手"]]} />
      <Box x={50} y={23} w={60} h={9} o={during(t, b.judge2)} title={LAB_TITLE} />
      <Box x={50} y={36} w={60} h={9} o={during(t, b.five - 0.2)} title={RUNS_TITLE} />
      <Box x={50} y={49} w={50} h={7} o={during(t, b.end - 0.2)} lines={[t > b.gain ? "怎么结束的？换来了什么？" : "每一次是怎么结束的？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <One {...props} />
      <Steps {...props} />
      <Review {...props} />
      <Outside {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "规划与验证", audio, timing, poster: timing.beats.noctx + 1, Stage, chapters: CHAPTERS }

export default function PlanningFilm() {
  return <LessonFilm film={film} />
}
