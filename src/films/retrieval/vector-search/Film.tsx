import * as React from "react"
import { LAB_TITLE } from "@/widgets/retrieval/VectorSearchLab"
import { PASSAGES, TOP, rank, sentenceVector } from "@/widgets/retrieval/vector-search-core"
import { charTokens } from "@/engine/bm25"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 向量检索, five chapters. One thing carries the film: a question on the left and the passages it is matched
 * against. The demonstration question is not one of the lab's eight, and no result of the lab is shown.
 *
 * 1 按意思找     a shelf of passages → the few that answer → 检索/召回率 → the asker's words vs the writer's
 * 2 关键词       the demo question, shared characters marked, rare ones weigh more → BM25 → no shared character
 * 3 向量         text → a row of numbers → arrows; the closest directions → a trained model vs this page's average
 * 4 最近的几段   one by one → a jump index → there is always a nearest one
 * 5 动手         the lab's title and what to watch
 */

const CHAPTERS = chaptersOf(script, timing)
export const DEMO = "花落了多少"
export const DEMO_KEYWORD = rank("keyword", DEMO)
export const DEMO_VECTOR = rank("vector", DEMO)
const demo = PASSAGES[DEMO_KEYWORD.order[0]]
const vectorPreview = sentenceVector(DEMO)!.slice(0, 3).map((x) => x.toFixed(2)).join(" ") + " …"
const shared = new Set(charTokens(DEMO))
const second = "夜来风雨声，花落知多少。"

function Shelf({ t, b }: StageProps) {
  if (t > b.count - 0.3) return null
  const o = during(t, b.many - 0.2, b.asker - 0.5)
  return (
    <>
      <Heads t={t} until={b.count} list={[[b.many, "资料很多，只要答得上的那几段"], [b.ret, "这件事叫检索"], [b.asker, "问的人和写的人，用词常常不一样"]]} />
      {Array.from({ length: 24 }, (_, i) => {
        const chosen = i === 4 || i === 13 || i === 20
        return <Box key={i} x={20 + (i % 8) * 8.6} y={22 + Math.floor(i / 8) * 8} w={7} h={6} o={o} lines={["段落"]} size={2.4} color={chosen && t > b.few ? HI : MUTED} />
      })}
      <Term x={32} y={46} word="检索" gloss="把相关段落找回来" size={3.6} o={during(t, b.ret, b.asker - 0.5)} />
      <Term x={68} y={46} word="召回率" gloss="相关段落找回了几成" size={3.6} o={during(t, b.rec, b.asker - 0.5)} />
      <Box x={27} y={30} w={36} h={13} o={during(t, b.asker, b.count - 0.6)} title="问的人" lines={["「累坏了」"]} size={2.8} />
      <Box x={73} y={30} w={40} h={13} o={during(t, b.writer, b.count - 0.6)} title="写的人" lines={["「感到十分疲倦」"]} size={2.8} />
    </>
  )
}

function Keyword({ t, b }: StageProps) {
  if (t < b.count - 0.6 || t > b.nums - 0.3) return null
  const o = during(t, b.count - 0.3, b.exact - 0.4)
  const chars = [...second]
  return (
    <>
      <Heads t={t} until={b.nums} list={[[b.count, "办法一：看相同的字，问法先去重"], [b.rr, "少见的字分量重，长段打折"], [b.the, "哪段都有的字，说明不了什么"], [b.name, "常用的一种打分：BM25"], [b.exact, "原样的词：型号、人名、订单号"], [b.zero, "一个字都对不上，就找不到", BAD]]} />
      <Box x={50} y={19} w={40} h={7} o={o} lines={[`问：${DEMO}`]} size={3} color={FG} />
      {chars.map((c, i) => (
        <Box key={i} x={17 + i * 6} y={32} w={5.4} h={7} o={o} lines={[c]} size={3.2} color={t > b.count + 0.4 && shared.has(c) ? HI : MUTED} />
      ))}
      <Box x={50} y={42} w={36} h={6} o={o} lines={[`《${demo.title}》里的一句`]} color={MUTED} />
      <Term x={50} y={51} word="BM25" gloss="按相同的字词打分" size={3.6} o={during(t, b.name, b.exact - 0.4)} />
      {["型号 XR-200", "人名 王孙", "订单号 A-1093"].map((w, i) => (
        <Box key={w} x={20 + i * 30} y={32} w={26} h={8} o={during(t, b.exact - 0.2, b.zero - 0.6)} lines={[w]} size={2.8} color={HI} />
      ))}
      <Box x={27} y={32} w={36} h={9} o={during(t, b.zero - 0.2, b.nums - 0.6)} lines={["问：累坏了"]} size={3} color={FG} />
      <Box x={73} y={32} w={40} h={9} o={during(t, b.zero - 0.1, b.nums - 0.6)} lines={["资料：感到十分疲倦"]} size={2.8} />
      <Box x={50} y={47} w={60} h={7} o={during(t, b.zero + 0.3, b.nums - 0.6)} lines={["说的是一件事，相同的字一个也没有"]} size={2.8} color={BAD} />
    </>
  )
}

function Vectors({ t, b }: StageProps) {
  if (t < b.nums - 0.6 || t > b.each - 0.3) return null
  const o = during(t, b.nums - 0.2, b.each - 0.6)
  const tips: [number, number, string, string][] = [
    [70, 23, "问题", HI],
    [78, 30, "段落甲", OK],
    [46, 22, "段落乙", MUTED],
    [86, 46, "段落丙", MUTED],
  ]
  return (
    <>
      <Heads t={t} until={b.each} list={[[b.nums, "办法二：一段话换成一串数"], [b.dir, "这次用余弦相似度比方向"], [b.model, "常用专门训练的模型"], [b.avg, "只对有向量的字取平均"], [b.ahead, "资料的向量提前算好，存起来"], [b.redo, "换了向量模型，全部重算"]]} />
      <Box x={20} y={22} w={28} h={7} o={o} lines={[DEMO]} size={2.8} color={FG} />
      <Box x={20} y={36} w={30} h={7} o={o} lines={[vectorPreview]} mono size={2.4} color={HI} />
      <Arrow from={[20, 26]} to={[20, 32]} o={o} />
      <Term x={20} y={46} word="向量" gloss="一串有顺序的数" size={3.4} o={during(t, b.vname, b.model - 0.3)} />
      {tips.map(([x, y, name, color], i) => {
        const show = during(t, (i === 0 ? b.q : b.arr) - 0.2, b.each - 0.6) * (i === 0 && t < b.q ? 0 : 1)
        const near = t > b.pick && i === 1
        return (
          <React.Fragment key={name}>
            <Arrow from={[60, 46]} to={[x, y]} o={show} color={near ? OK : color} />
            <Box x={x} y={y - 3.4} w={12} h={4.6} o={show} lines={[name]} color={near ? OK : color} />
          </React.Fragment>
        )
      })}
      <Box x={20} y={50} w={30} h={5.4} o={during(t, b.model, b.ahead - 0.4)} lines={["编码模型（示意）"]} />
      <Box x={20} y={50} w={30} h={5.4} o={during(t, b.ahead, b.each - 0.6)} lines={[t > b.redo ? "旧向量作废" : "向量库：存着"]} color={t > b.redo ? BAD : HI} />
      <Box x={60} y={52} w={44} h={5} o={during(t, b.pick + 0.4, b.each - 0.6)} lines={["箭头是示意，真实向量有很多维"]} />
    </>
  )
}

function Nearest({ t, b }: StageProps) {
  if (t < b.each - 0.6 || t > b.play - 0.3) return null
  const o = during(t, b.each - 0.3, b.play - 0.6)
  const at = Math.floor(Math.max(0, t - b.each) * 6) % 10
  return (
    <>
      <Heads t={t} until={b.play} list={[[b.each, "段落少：一段段比过去"], [b.approx, "段落很多：近似最近邻索引"], [b.lose, "少比很多次，可能漏掉最近的", BAD], [b.always, "没有答案，也总有最近的几段"], [b.both, "两种办法常常合起来用"]]} />
      {Array.from({ length: 10 }, (_, i) => (
        <Box key={i} x={11 + i * 8.7} y={28} w={7} h={7} o={o} lines={[String(i + 1)]} size={2.8} color={t < b.approx ? (i === at ? HI : MUTED) : [1, 4, 6].includes(i) ? HI : MUTED} dashed={t > b.approx && ![1, 4, 6].includes(i)} />
      ))}
      <Term x={50} y={42} word="近似最近邻" gloss="只比一部分，换速度" size={3.6} o={during(t, b.approx, b.always - 0.4)} />
      <Box x={50} y={45} w={50} h={9} o={during(t, b.always - 0.2, b.play - 0.6)} title={t > b.both ? "关键词 + 向量" : `前 ${TOP} 名照样交出来`} lines={[t > b.both ? "两份排名合成一份" : "排第一，不等于能回答"]} color={HI} size={2.6} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.play - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.play, LAB_TITLE]]} />
      <Box x={27} y={26} w={36} h={12} o={during(t, b.play - 0.1)} title="读 12 段唐诗" lines={["问法是今天的话"]} />
      <Box x={73} y={26} w={36} h={12} o={during(t, b.three - 0.2)} title="挑 3 段" lines={["先挑的排前面"]} />
      <Box x={50} y={45} w={60} h={9} o={during(t, b.gold - 0.2)} lines={["盯住：参考答案在两种办法里排第几"]} size={2.8} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Shelf {...props} />
      <Keyword {...props} />
      <Vectors {...props} />
      <Nearest {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "向量检索", audio, timing, poster: timing.beats.count + 1.5, Stage, chapters: CHAPTERS }

export default function VectorSearchFilm() {
  return <LessonFilm film={film} />
}
