import { LAB_TITLE } from "@/widgets/agent/WorkflowsLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, Box, HI, Heads, MUTED, during } from "../agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 工作流还是 Agent, five chapters. Boxes for model calls are solid, what the program does is dashed. The diagrams
 * are generic: no case of the lab and no recorded result appears.
 *
 * 1 two lanes: 写死的步骤 vs 模型决定
 * 2 chain → route → parallel, one picture each
 * 3 writer → reviewer, and the 依据 box under the reviewer
 * 4 the loop, its cost, start simple
 * 5 the lab
 */

const CHAPTERS = chaptersOf(script, timing)

function Two({ t, b }: StageProps) {
  if (t > b.cname) return null
  const o = during(t, b.both - 0.2, b.cname - 0.7)
  return (
    <>
      <Heads t={t} until={b.cname} list={[[b.both, "同样调模型办事，两类写法"], [b.who, "区别：下一步由谁定"]]} />
      {["第 1 步", "第 2 步", "第 3 步"].map((s, i) => (
        <div key={s}>
          <Box x={24 + i * 18} y={22} w={14} h={8} o={o * during(t, b.fixed - 0.3 + i * 0.2)} title={s} />
          {i < 2 && <Arrow from={[31.5 + i * 18, 22]} to={[34.5 + i * 18, 22]} o={o * during(t, b.fixed + i * 0.2)} dashed />}
        </div>
      ))}
      <Box x={82} y={22} w={22} h={9} o={o * during(t, b.wf)} title="工作流" lines={["步骤在代码里"]} color={HI} />
      <Box x={32} y={40} w={18} h={10} o={o * during(t, b.self - 0.3)} title="模型" />
      <Box x={60} y={40} w={18} h={10} o={o * during(t, b.self)} dashed title="工具" />
      <Arrow from={[41.5, 38]} to={[50.5, 38]} o={o * during(t, b.self)} />
      <Arrow from={[50.5, 43]} to={[41.5, 43]} o={o * during(t, b.self + 0.3)} dashed />
      <Box x={82} y={40} w={22} h={9} o={o * during(t, b.agx)} title="Agent" lines={["下一步模型定"]} color={HI} />
    </>
  )
}

function Flows({ t, b }: StageProps) {
  if (t < b.cname - 0.8 || t > b.jname) return null
  const chain = during(t, b.cname - 0.4, b.rname - 0.5)
  const route = during(t, b.rname - 0.2, b.pname - 0.5)
  const para = during(t, b.pname - 0.2, b.jname - 0.7)
  return (
    <>
      <Heads t={t} until={b.jname} list={[[b.cname, "提示链：一步接一步"], [b.seeonly, "每一步只看得到交给它的东西"], [b.lost, "资料传到了，也要看用对没有"], [b.rname, "路由：先分类，再走专门的路"], [b.pname, "并行：同时做，再合起来"]]} />
      {["读出要办什么", "算金额", "写回复"].map((s, i) => (
        <div key={s}>
          <Box x={20 + i * 30} y={30} w={22} h={10} o={chain * during(t, b.steps + i * 0.25)} title={s} color={t > b.seeonly && i === 1 ? HI : MUTED} />
          {i < 2 && <Arrow from={[31.5 + i * 30, 30]} to={[38.5 + i * 30, 30]} o={chain * during(t, b.pass + i * 0.2)} />}
        </div>
      ))}
      <Box x={18} y={32} w={18} h={10} o={route * during(t, b.sort - 0.3)} title="分类" />
      <Box x={64} y={23} w={30} h={10} o={route * during(t, b.ref)} title="退款路" />
      <Box x={64} y={43} w={30} h={10} o={route * during(t, b.shp)} title="物流路" />
      <Arrow from={[28, 30]} to={[48, 24]} o={route * during(t, b.ref)} />
      <Arrow from={[28, 35]} to={[48, 42]} o={route * during(t, b.shp)} />
      <Box x={32} y={23} w={24} h={10} o={para} title="算金额" />
      <Box x={32} y={43} w={24} h={10} o={para} title="挑规则" />
      <Box x={72} y={33} w={22} h={10} o={para * during(t, b.merge - 0.2)} title="合起来写" />
      <Arrow from={[45, 24]} to={[60, 31]} o={para * during(t, b.merge)} />
      <Arrow from={[45, 42]} to={[60, 36]} o={para * during(t, b.merge)} />
    </>
  )
}

function Judge({ t, b }: StageProps) {
  if (t < b.jname - 0.8 || t > b.loop) return null
  const o = during(t, b.jname - 0.4, b.loop - 0.7)
  return (
    <>
      <Heads t={t} until={b.loop} list={[[b.jname, "评估者-优化者：一个写，一个审"], [b.onbasis, "审的人靠给他看的依据"], [b.partial, "能看出缺资料，也未必能核实答案"]]} />
      <Box x={24} y={27} w={22} h={11} o={o * during(t, b.writer - 0.2)} title="写稿" />
      <Box x={72} y={27} w={22} h={11} o={o * during(t, b.checker - 0.2)} title="审稿" color={t > b.onbasis ? HI : MUTED} />
      <Arrow from={[36, 25]} to={[60, 25]} o={o * during(t, b.checker)} />
      <Arrow from={[60, 30]} to={[36, 30]} o={o * during(t, b.redo - 0.2)} dashed />
      <Box x={48} y={36} w={22} h={5.5} o={o * during(t, b.redo, b.onbasis - 0.3)} lines={["按意见改一次"]} />
      <Box x={72} y={46} w={22} h={8} o={o * during(t, b.onbasis - 0.1)} dashed title="依据" />
      <Arrow from={[72, 41.5]} to={[72, 33.5]} o={o * during(t, b.onbasis)} dashed />
    </>
  )
}

function Agent({ t, b }: StageProps) {
  if (t < b.loop - 0.8 || t > b.five - 0.2) return null
  const o = during(t, b.loop - 0.4, b.five - 0.8)
  return (
    <>
      <Heads t={t} until={b.five} list={[[b.loop, "Agent 循环：模型自己挑工具"], [b.other, "没料到的情况，可以换条路"], [b.more, "调用次数和输入量更难预料"], [b.easy, "先用最简单的做法，测出更好才加"]]} />
      <Box x={25} y={30} w={20} h={12} o={o} title="模型" />
      <Box x={70} y={22} w={26} h={8} o={o * during(t, b.tools - 0.2)} dashed title="查订单" />
      <Box x={70} y={32} w={26} h={8} o={o * during(t, b.tools)} dashed title="查物流" color={t > b.other ? HI : MUTED} />
      <Box x={70} y={42} w={26} h={8} o={o * during(t, b.tools + 0.2)} dashed title="计算" />
      <Arrow from={[35.5, 27]} to={[56, 23]} o={o * during(t, b.tools)} />
      <Arrow from={[35.5, 31]} to={[56, 32]} o={o * during(t, b.other)} color={HI} />
      <Box x={30} y={48} w={34} h={6} o={o * during(t, b.more - 0.1, b.easy - 0.3)} lines={["成本和错误可能累积"]} color={HI} />
      <Box x={38} y={52} w={52} h={5} o={o * during(t, b.measure - 0.3)} lines={["单次调用 → 工作流 → Agent"]} color={HI} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.five - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.five, LAB_TITLE]]} />
      {["提示链", "路由", "并行", "评估-优化", "Agent"].map((s, i) => (
        <Box key={s} x={12 + i * 19} y={25} w={16} h={9} o={during(t, b.five + i * 0.15)} title={s} />
      ))}
      <Box x={30} y={43} w={30} h={9} o={during(t, b.bet - 0.2)} lines={["先押对错"]} color={HI} />
      <Box x={70} y={43} w={34} h={9} o={during(t, b.find - 0.2)} lines={["错在哪一步？"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Two {...props} />
      <Flows {...props} />
      <Judge {...props} />
      <Agent {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "工作流还是 Agent", audio, timing, poster: timing.beats.sort + 1, Stage, chapters: CHAPTERS }

export default function WorkflowsFilm() {
  return <LessonFilm film={film} />
}
