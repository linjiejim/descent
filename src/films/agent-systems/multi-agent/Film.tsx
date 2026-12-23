import { LAB_TITLE } from "@/widgets/agent-systems/MultiAgentLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, glide, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, Box, HI, Heads, MUTED, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 多 Agent, five chapters. Solid boxes are model conversations, dashed ones are data or what the program passes on.
 * Generic: no camp, no parcel and no recorded number appears.
 *
 * 1 one conversation filling up with pages
 * 2 the box moves up to become the orchestrator; three subagents under it; briefs go down, conclusions come back
 * 3 the same picture, lit: side by side, and each with its own context
 * 4 the price: a token bar, a brief that loses something, a chain of steps
 * 5 the lab
 */

const CHAPTERS = chaptersOf(script, timing)
const XS = [22, 50, 78]

function One({ t, b }: StageProps) {
  if (t > b.orch) return null
  const o = during(t, b.agent - 0.3, b.orch - 0.6)
  return (
    <>
      <Heads t={t} until={b.orch} list={[[b.agent, "一段对话装下读过的每一页"], [b.again, "带着的内容，每次调用都算输入"], [b.old, "无关的旧内容也一直在"], [b.split, "能不能分给几个做？"]]} />
      <Box x={50} y={34} w={54} h={36} o={o} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Box key={i} x={50} y={21 + i * 6.3} w={46} h={5} o={o * during(t, b.pages - 0.2 + i * 0.25)} dashed lines={[`资料 ${i + 1}`]} color={t > b.again ? HI : MUTED} />
      ))}
    </>
  )
}

function Team({ t, b }: StageProps) {
  if (t < b.orch - 0.7 || t > b.more - 0.2) return null
  const o = during(t, b.orch - 0.5, b.more - 0.8)
  const busy = t > b.tool
  const lit = t > b.own
  return (
    <>
      <Heads
        t={t}
        until={b.more}
        list={[[b.orch, "一个编排者，几个子代理"], [b.cut, "拆开任务，逐个写说明"], [b.only, "子代理只看得到这段说明"], [b.tool, "各自去查，只交回结论"], [b.sum, "编排者汇总后回答"], [b.run, "这里运行时分工，也能预先写好"], [b.same, "一：可以同时开工"], [b.wait, "但要等最慢的那个"], [b.own, "二：长材料留在各自的对话里"]]}
      />
      <Box x={50} y={glide(t, b.orch - 0.4, 30, 18, 0.8)} w={28} h={8} o={o} title="编排者" />
      {XS.map((x, i) => (
        <div key={x}>
          <Box x={x} y={lit ? 38 : 36} w={24} h={lit ? 14 : 10} o={o * during(t, b.subs - 0.2 + i * 0.15)} title={`子代理 ${i + 1}`} lines={lit ? ["说明 · 页面 · 页面"] : []} color={t > b.same ? HI : MUTED} />
          <Arrow from={[50 + (x - 50) * 0.3, 22.8]} to={[x, 30]} o={o * during(t, b.note - 0.2 + i * 0.15, b.concl - 0.3)} dashed />
          <Arrow from={[x, 30]} to={[50 + (x - 50) * 0.3, 22.8]} o={o * during(t, b.concl + i * 0.15)} color={HI} />
          <Box x={x} y={52} w={20} h={5} o={o * during(t, b.tool + i * 0.1, b.own - 0.3) * (busy ? 1 : 0)} dashed lines={["查资料"]} />
        </div>
      ))}
    </>
  )
}

function Price({ t, b }: StageProps) {
  if (t < b.more - 0.6 || t > b.lab - 0.2) return null
  const bars = during(t, b.more - 0.3, b.drop - 0.5)
  const drop = during(t, b.drop - 0.2, b.link - 0.5)
  const chain = during(t, b.link - 0.2, b.lab - 0.8)
  const w = glide(t, b.x15 - 0.2, 4, 60, 0.8)
  return (
    <>
      <Heads t={t} until={b.lab} list={[[b.more, "代价：通常更多的 token"], [b.drop, "交接会丢东西"], [b.link, "有些任务一环扣一环"], [b.no, "依赖多的事，目前不太适合分头做"], [b.enough, "先问：单个 Agent 够不够？"]]} />
      <Box x={18} y={26} w={4} h={7} o={bars} />
      <Box x={16 + w / 2} y={40} w={w} h={7} o={bars * during(t, b.x15 - 0.3)} color={HI} />
      {bars > 0 && (
        <>
          <Box x={38} y={26} w={24} h={5} o={bars} lines={["聊天：1 份"]} />
          <Box x={46} y={49} w={60} h={5} o={bars * during(t, b.x15)} lines={["多 Agent：约 15 份（Anthropic 的数据）"]} color={HI} />
        </>
      )}
      <Box x={24} y={32} w={26} h={14} o={drop} title="编排者" lines={["要查 A、B、C"]} />
      <Box x={76} y={32} w={26} h={14} o={drop} title="子代理" lines={[t > b.dup ? "只收到「去查查」" : "收到说明"]} color={t > b.dup ? HI : MUTED} />
      <Arrow from={[38, 32]} to={[62, 32]} o={drop} dashed />
      {["第一步", "第二步", "第三步"].map((s, i) => (
        <div key={s}>
          <Box x={22 + i * 28} y={32} w={18} h={10} o={chain * during(t, b.link + i * 0.35)} title={s} />
          {i < 2 && <Arrow from={[31.5 + i * 28, 32]} to={[40.5 + i * 28, 32]} o={chain * during(t, b.link + 0.2 + i * 0.35)} />}
        </div>
      ))}
      <Box x={50} y={47} w={46} h={6} o={chain * during(t, b.no - 0.1)} lines={["后一步要等前一步"]} color={HI} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.lab - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.lab, LAB_TITLE]]} />
      <Box x={32} y={24} w={30} h={9} o={during(t, b.lab)} title="单个 Agent" />
      <Box x={68} y={24} w={30} h={9} o={during(t, b.lab + 0.2)} title="编排者加子代理" />
      {[["谁更费输入？", b.bet1], ["谁先做完？", b.bet2], ["谁答得全？", b.bet3]].map(([s, at], i) => (
        <Box key={s} x={22 + i * 28} y={42} w={24} h={9} o={during(t, (at as number) - 0.2)} lines={[s as string]} color={HI} />
      ))}
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <One {...props} />
      <Team {...props} />
      <Price {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "多 Agent", audio, timing, poster: timing.beats.concl + 1, Stage, chapters: CHAPTERS }

export default function MultiAgentFilm() {
  return <LessonFilm film={film} />
}
