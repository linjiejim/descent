import { LAB_TITLE } from "@/widgets/context/ContextEngineeringLab"
import { PIECES, QUESTION } from "@/widgets/context/context-engineering-shop"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 上下文工程, four chapters. One thing carries the film: the pile of material on the left and the request on the
 * right that only some of it enters. Which combination answered right or wrong is never shown.
 *
 * 1 资料很多   the question → the pile → an arrow into 请求 → the three questions
 * 2 放什么     rule and date light up → missing one → 不确定 → old policy beside new → filtered by date
 * 3 放哪多少   a column: material on top, question at the bottom → small and dense → summary
 * 4 动手       the lab's title and what to watch
 */

const CHAPTERS = chaptersOf(script, timing)
export const LABELS = PIECES.map((p) => p.label)

function One({ t, b }: StageProps) {
  if (t > b.first - 0.2) return null
  const z = b.first - 0.6
  return (
    <>
      <Heads t={t} until={b.first} list={[[b.ask, "顾客问：还能退吗？"], [b.need, "模型得看到资料"], [b.pile, "店里的资料一大堆"], [b.all, "全塞进去，好不好？"], [b.prog, "进哪些，程序决定"], [b.name, "上下文工程"], [b.what, "放什么、放哪、放多少"]]} />
      {([["退货政策", b.pol], ["订单记录", b.ord], ["聊天记录", b.chat], ["各种通知", b.misc]] as const).map(([label, at], i) => (
        <Box key={label} x={17} y={20 + i * 8.5} w={24} h={7} o={during(t, at - 0.2, z)} lines={[label]} />
      ))}
      <Arrow from={[30, 32]} to={[57, 32]} o={during(t, b.prog, z)} dashed />
      <Box x={76} y={32} w={34} h={24} o={during(t, b.prog - 0.2, z)} title="这一次的请求" lines={["程序挑过的资料", "顾客的问题"]} color={HI} />
      <Term x={44} y={47} word="上下文工程" gloss="决定给模型看什么" size={3.4} o={during(t, b.name, z)} />
      <Box x={76} y={52} w={34} h={4.8} o={during(t, b.ask - 0.1, z)} lines={["还能退吗？"]} />
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.first - 0.5 || t > b.place) return null
  const z = b.place - 0.6
  return (
    <>
      <Heads t={t} until={b.place} list={[[b.first, "放什么"], [b.rule, "现在的规矩和签收日期"], [b.lack, "缺一样，就只能猜", BAD], [b.noord, "订单没放进去，签收日期就没有", BAD], [b.unsure, "写明：资料不够就说不确定"], [b.old, "库里还躺着旧版政策"], [b.clash, "两版打架，未必分得清", BAD], [b.filter, "能按日期滤掉的，先滤掉"], [b.stale, "过时的摘要也一样", BAD]]} />
      <Box x={28} y={23} w={32} h={9} o={during(t, b.first, z)} title="现行政策" lines={["新的执行日期"]} color={t > b.rule ? OK : MUTED} />
      <Box x={72} y={23} w={32} h={9} o={during(t, b.first + 0.2, z)} title="订单记录" lines={["哪天签收"]} color={t > b.date ? (t > b.lack && t < b.old ? BAD : OK) : MUTED} dashed={t > b.lack && t < b.old} />
      <Box x={50} y={39} w={44} h={6} o={during(t, b.unsure, b.old - 0.3)} lines={["提示里：资料不够就写「不确定」"]} color={HI} />
      <Box x={28} y={39} w={32} h={9} o={during(t, b.old, z)} title="旧版政策" lines={[t > b.filter ? "按日期滤掉" : "条件不一样"]} color={t > b.clash ? BAD : MUTED} dashed={t > b.filter} />
      <Box x={72} y={39} w={32} h={9} o={during(t, b.clash, z)} lines={[t > b.filter ? "进请求的只有现行版" : "两版，哪个算数？"]} color={t > b.filter ? OK : BAD} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.place - 0.5 || t > b.pick) return null
  const z = b.pick - 0.6
  return (
    <>
      <Heads t={t} until={b.pick} list={[[b.place, "放哪"], [b.top, "厂商建议：长资料在前，问题在后"], [b.test, "换模型要自己测"], [b.reason, "每一段都要说得出为什么在"], [b.size, "放多少"], [b.small, "尽量少、信息量高"], [b.pay, "多一段多一份钱，也可能分走注意"], [b.sum, "太长时：旧内容缩成摘要"], [b.lose, "摘要会丢细节，要检查", BAD]]} />
      <Box x={30} y={25} w={36} h={14} o={during(t, b.place, z)} title="长资料" lines={["放前面"]} color={t > b.top ? HI : MUTED} />
      <Box x={30} y={40} w={36} h={7} o={during(t, b.place, z)} lines={["问题放最后"]} color={t > b.end ? HI : MUTED} />
      <Box x={74} y={26} w={34} h={8} o={during(t, b.small, z)} lines={["够用、干净的一小份"]} color={OK} />
      <Box x={74} y={37} w={34} h={8} o={during(t, b.pay, z)} lines={[t > b.attn ? "无关内容也占注意" : "每个 token 都计费"]} color={t > b.attn ? BAD : FG} />
      <Box x={74} y={48} w={34} h={7} o={during(t, b.sum, z)} lines={["旧对话 → 摘要"]} />
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.pick - 0.5) return null
  return (
    <>
      <Heads t={t} list={[[b.pick, LAB_TITLE]]} />
      <Box x={50} y={19} w={86} h={6} o={during(t, b.pick)} lines={[QUESTION]} size={2.1} />
      {LABELS.map((label, i) => (
        <Box key={label} x={14 + i * 18} y={29} w={17} h={7} o={during(t, b.pick + i * 0.15)} lines={[label]} size={1.9} color={HI} />
      ))}
      <Box x={50} y={39} w={40} h={6} o={during(t, b.rec - 0.2)} lines={["每一组都有真实记录"]} />
      <Box x={27} y={49} w={32} h={7} o={during(t, b.right - 0.2)} lines={["结论对不对？"]} color={HI} />
      <Box x={73} y={49} w={32} h={7} o={during(t, b.tok - 0.2)} lines={["用了多少 token？"]} color={HI} />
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
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "上下文工程", audio, timing, poster: timing.beats.clash + 1, Stage, chapters: CHAPTERS }

export default function ContextEngineeringFilm() {
  return <LessonFilm film={film} />
}
