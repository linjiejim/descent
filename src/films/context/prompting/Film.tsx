import * as React from "react"
import { LAB_TITLE } from "@/widgets/context/PromptingLab"
import { CASES, SWITCHES, TASK } from "@/widgets/context/prompting-shop"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 提示怎么起作用, five chapters. One thing carries the film: one customer message on the left, and what goes with
 * it to the model on the right. No recorded reply or score is shown: the answers drawn are the format asked for,
 * on a message that is not among the seven the lab uses.
 *
 * 1 提示是材料   message → three wanted fields → prompt + message → model (参数不变)
 * 2 格式        a sentence reply vs a fixed object → 写明字段 → 接口限制
 * 3 例子        pairs stack up → a house rule → a wrong example
 * 4 角色        one line added on top of the task
 * 5 动手        three switches around the task
 */

const CHAPTERS = chaptersOf(script, timing)
/** A message of the film's own, not one of the lab's. */
export const MESSAGE = "订单 DD-40001 的杯盖缺了一角，想换。"
export const OBJECT = JSON.stringify({ order_id: "DD-40001", category: "质量", action: "换货" }, null, 2).split("\n")
export const LAB_MESSAGES = CASES.map((c) => c.message)

function One({ t, b }: StageProps) {
  if (t > b.shape - 0.2) return null
  const z = b.shape - 0.6
  return (
    <>
      <Heads t={t} until={b.shape} list={[[b.many, "很多客服消息"], [b.oid, "程序要取三样东西"], [b.prompt, "写一段提示，和消息一起发"], [b.unsaid, "没写进去的要求，它没处知道"], [b.text, "提示是这次输入里的文字"], [b.param, "模型的参数一个不改"], [b.gone, "下次不带上，就没有了", BAD]]} />
      <Box x={26} y={22} w={48} h={8} o={during(t, b.many - 0.3, z)} lines={[MESSAGE]} size={2.3} />
      {([["订单号", b.oid], ["问题类别", b.cat], ["要的处理", b.act]] as const).map(([label, at], i) => (
        <Box key={label} x={11 + i * 14} y={33} w={13} h={6} o={during(t, at, b.prompt - 0.5)} lines={[label]} color={HI} />
      ))}
      <Box x={26} y={36} w={48} h={12} o={during(t, b.prompt - 0.2, z)} title="提示" lines={[t > b.text ? "这次输入里的文字" : "要做什么、要什么样"]} color={HI} />
      <Arrow from={[51, 30]} to={[62, 30]} o={during(t, b.send, z)} />
      <Box x={77} y={30} w={28} h={14} o={during(t, b.send, z)} title="模型" lines={[t > b.param ? "参数不变" : "读这次的输入"]} color={t > b.param && t < b.gone ? OK : FG} />
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.shape - 0.5 || t > b.ex) return null
  const z = b.ex - 0.6
  return (
    <>
      <Heads t={t} until={b.ex} list={[[b.shape, "先说清要什么样子"], [b.prog, "人读得懂，程序不一定", BAD], [b.which, "程序该从哪个字开始取？", BAD], [b.fix, "写明固定格式和字段名"], [b.ask, "这是请求，要看这次回答"], [b.limit, "有的接口能在生成时限制格式"], [b.val, "格式对了，值仍要查", BAD]]} />
      <Box x={26} y={31} w={42} h={18} o={during(t, b.human - 0.3, z)} dashed title="一段话" lines={["订单是 DD-40001，", "杯盖缺角，想换一个。"]} color={t > b.prog ? BAD : MUTED} />
      <Box x={74} y={30} w={42} h={23} o={during(t, b.fix, z)} title="程序能读的 JSON" lines={OBJECT} mono size={2.2} color={HI} />
      <Box x={26} y={46} w={30} h={6} o={during(t, b.prog, b.fix - 0.2)} lines={["程序：取哪个词？"]} color={BAD} />
      <Box x={74} y={46} w={36} h={6} o={during(t, b.field, z)} lines={[t > b.val ? "形状对 ≠ 内容对" : t > b.limit ? "结构化输出：接口限制格式" : "字段名写进提示"]} color={t > b.val ? BAD : HI} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.ex - 0.5 || t > b.role) return null
  const z = b.role - 0.6
  return (
    <>
      <Heads t={t} until={b.role} list={[[b.ex, "第二样：例子"], [b.pair, "消息配上想要的输出"], [b.follow, "接着写时照这个样子"], [b.rule, "归类习惯，用例子好讲"], [b.ship, "寄错货算哪类，各店可能不同"], [b.wrong, "例子写错，也可能学去", BAD], [b.same, "例子要一致，也要覆盖不同情况"]]} />
      {[0, 1, 2].map((i) => {
        const [msg, out] = [["买的是白瓷，寄来紫砂", "其他 · 换货"], ["你们包装真用心", "其他 · 无"], ["dd20057 到哪了", "DD-20057 · 查询"]][i]
        const o = during(t, b.pair + i * 0.35 - 0.3, z)
        return (
          <React.Fragment key={msg}>
            <Box x={28} y={21 + i * 9} w={38} h={7} o={o} lines={[msg]} />
            <Arrow from={[48, 21 + i * 9]} to={[55, 21 + i * 9]} o={o} />
            <Box x={72} y={21 + i * 9} w={32} h={7} o={o} lines={[t > b.wrong && i === 2 ? "DD-20057 · 退款（标错）" : out]} color={t > b.wrong && i === 2 ? BAD : t > b.rule && i === 0 ? HI : FG} />
          </React.Fragment>
        )
      })}
      <Box x={50} y={49} w={40} h={6} o={during(t, b.rule, z)} lines={[t > b.same ? "一致，并覆盖不同情况" : t > b.wrong ? "错的样子也会传过去" : "店里的习惯：发错货归「其他」"]} color={t > b.wrong ? BAD : HI} />
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.role - 0.5 || t > b.toggle) return null
  const z = b.toggle - 0.6
  return (
    <>
      <Heads t={t} until={b.toggle} list={[[b.role, "第三样：角色"], [b.eg, "开头写一句你是谁"], [b.tone, "厂商文档：影响关注点和语气"]]} />
      <Box x={50} y={24} w={66} h={8} o={during(t, b.eg - 0.2, z)} lines={[SWITCHES[0].text]} color={HI} />
      <Box x={50} y={37} w={76} h={12} o={during(t, b.role, z)} title="任务" lines={[TASK.slice(0, TASK.indexOf("和顾客")), TASK.slice(TASK.indexOf("和顾客"))]} size={2.2} />
      <Box x={50} y={48} w={30} h={6} o={during(t, b.tone, z)} lines={["关注点、语气"]} />
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.toggle - 0.5) return null
  return (
    <>
      <Heads t={t} list={[[b.toggle, LAB_TITLE], [b.guess, "哪一样最顶用？先想想"]]} />
      {SWITCHES.map((s, i) => (
        <Box key={s.id} x={24 + i * 26} y={21} w={22} h={8} o={during(t, b.toggle + i * 0.2 - 0.2)} title={s.label} color={HI} />
      ))}
      <Box x={50} y={33} w={44} h={6} o={during(t, b.keep - 0.2)} lines={["任务那一句一直在"]} />
      <Box x={27} y={43} w={32} h={8} o={during(t, b.read - 0.2)} lines={["程序读得出几条？"]} color={HI} />
      <Box x={73} y={43} w={32} h={8} o={during(t, b.right - 0.2)} lines={["全对几条？"]} color={HI} />
      <Box x={50} y={52} w={44} h={5} o={during(t, b.rec - 0.2)} lines={["每种组合都有真实记录"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <One {...props} />
      <Two {...props} />
      <Three {...props} />
      <Four {...props} />
      <Five {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "提示怎么起作用", audio, timing, poster: timing.beats.field + 1, Stage, chapters: CHAPTERS }

export default function PromptingFilm() {
  return <LessonFilm film={film} />
}
