import { LAB_TITLE } from "@/widgets/agent/ProtocolsLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, Box, HI, Heads, MUTED, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 协议, five chapters, one picture that widens: 模型 ← 程序 → 工具服务 → another Agent. The program stays in the
 * middle throughout; each chapter lights the pair that protocol is between. Three programs at the start collapse
 * into the one in the middle. No message here quotes a real wire: the lab has them, marked 示意.
 */

const CHAPTERS = chaptersOf(script, timing)

function Opening({ t, b }: StageProps) {
  if (t > b.fname) return null
  const out = during(t, b.three - 0.3, b.fname - 0.8)
  return (
    <>
      <Heads t={t} until={b.fname} list={[[b.three, "三个 Agent，都要查订单"], [b.each, "各接一遍，就要写三份"], [b.pacts, "几层约定，各管一段"], [b.mix, "先分清：谁和谁说话"]]} />
      {[0, 1, 2].map((i) => (
        <div key={i}>
          <Box x={22} y={21 + i * 11} w={22} h={8} o={out * during(t, b.three - 0.2 + i * 0.2)} title={`Agent ${i + 1}`} />
          <Arrow from={[33.5, 21 + i * 11]} to={[63, 32]} o={out * during(t, b.all + i * 0.15)} color={t > b.each && t < b.pacts ? HI : MUTED} />
        </div>
      ))}
      <Box x={76} y={32} w={24} h={11} o={out * during(t, b.all - 0.2)} title="订单系统" />
      <Box x={50} y={51} w={30} h={6} o={during(t, b.thrice, b.pacts - 0.3)} lines={["同样的接法写 3 份"]} color={HI} />
    </>
  )
}

/** The widening picture: 模型 — 程序 — 服务器 / Agent. */
function Middle({ t, b }: StageProps) {
  if (t < b.fname - 0.8 || t > b.play - 0.2) return null
  const out = during(t, b.fname - 0.6, b.play - 0.8)
  const phase = t < b.mname - 0.4 ? "fc" : t < b.aname - 0.4 ? "mcp" : "a2a"
  return (
    <>
      <Heads
        t={t}
        until={b.play}
        list={[
          [b.fname, "函数调用：程序和模型之间"],
          [b.noexec, "模型提出调用请求，不执行工具"],
          [b.differ, "各家字段名不完全一样"],
          [b.mname, "MCP：程序和工具服务之间"],
          [b.once, "订单服务接一次，多个程序用"],
          [b.decide, "发给模型什么，由程序决定"],
          [b.aname, "A2A：Agent 和 Agent 之间"],
          [b.direct, "可以直接回复，也可以开任务"],
          [b.immediate, "这次要求立即返回，稍后查进度"],
        ]}
      />
      <Box x={15} y={30} w={20} h={12} o={out * during(t, b.fname)} title="模型" color={phase === "fc" ? HI : MUTED} />
      <Box x={47} y={30} w={20} h={12} o={out} dashed title="你的程序" />
      <Box x={79} y={24} w={24} h={11} o={out * during(t, b.move - 0.3)} title="MCP 服务器" lines={["订单工具"]} color={phase === "mcp" ? HI : MUTED} />
      <Box x={79} y={43} w={24} h={11} o={out * during(t, b.aname)} title="订单 Agent" lines={[t > b.cardx ? "名片：会查订单" : "另一个 Agent"]} color={phase === "a2a" ? HI : MUTED} />
      {/* function calling */}
      <Arrow from={[37, 27]} to={[25.5, 27]} o={out * during(t, b.send)} color={phase === "fc" ? HI : MUTED} dashed />
      <Arrow from={[25.5, 33]} to={[37, 33]} o={out * during(t, b.noexec)} color={phase === "fc" ? HI : MUTED} />
      <Box x={31} y={47} w={40} h={6} o={during(t, b.args, b.exec - 0.4)} lines={["调 get_order，订单号 …"]} mono />
      <Box x={47} y={47} w={34} h={6} o={during(t, b.exec - 0.2, b.differ - 0.4)} dashed lines={["执行工具，结果放回对话"]} />
      {/* MCP */}
      <Arrow from={[58, 27]} to={[66.5, 23]} o={out * during(t, b.ask)} dashed color={phase === "mcp" ? HI : MUTED} />
      <Box x={31} y={47} w={30} h={6} o={during(t, b.ask, b.invoke - 0.3)} lines={["有哪些工具？"]} />
      <Box x={47} y={47} w={30} h={6} o={during(t, b.invoke - 0.1, b.aname - 0.5)} lines={[t > b.result ? "结果" : "调用请求"]} />
      {/* A2A */}
      <Arrow from={[58, 34]} to={[66.5, 41]} o={out * during(t, b.give)} dashed color={HI} />
      <Box x={33} y={49} w={38} h={6} o={during(t, b.state - 0.2, b.fin - 0.3)} lines={["任务进行中，返回编号"]} />
      <Box x={33} y={49} w={38} h={6} o={during(t, b.fin - 0.1, b.play - 0.8)} lines={[t > b.hidden ? "怎么做的：看不见" : "任务完成，附结果"]} />
    </>
  )
}

function Lab({ t, b }: StageProps) {
  if (t < b.play - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.play, LAB_TITLE]]} />
      {["函数调用", "MCP", "A2A"].map((name, i) => (
        <Box key={name} x={22 + i * 28} y={25} w={22} h={10} o={during(t, b.play + i * 0.2)} title={name} />
      ))}
      <Box x={30} y={44} w={32} h={9} o={during(t, b.pair - 0.2)} lines={["谁发给谁？"]} color={HI} />
      <Box x={70} y={44} w={32} h={9} o={during(t, b.doer - 0.2)} lines={["执行的是谁？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Opening {...props} />
      <Middle {...props} />
      <Lab {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "协议", audio, timing, poster: timing.beats.once, Stage, chapters: CHAPTERS }

export default function ProtocolsFilm() {
  return <LessonFilm film={film} />
}
