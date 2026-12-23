import { LAB_TITLE } from "@/widgets/ship/ReviewAiLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 审 AI 的产出, five chapters. A page of text that looks fine; four kinds of mistake each paired with its check
 * on one row; a short order of what to check first; then the task. No item of the lab's report appears.
 */

const CHAPTERS = chaptersOf(script, timing)

function Smooth({ t, b }: StageProps) {
  if (t > b.cite - 1.2) return null
  const o = during(t, 0.6, b.cite - 1.6)
  return (
    <>
      <Heads t={t} until={b.cite - 0.8} list={[[1.2, "读着顺，不代表对"], [b.sure, "语气肯定，也一样"], [b.kinds - 0.6, "常见错在哪几类"], [b.all, "逐字核对往往做不到"]]} />
      <Box x={50} y={34} w={50} h={16} o={o} title="一段 AI 生成的文字" lines={["行文流畅、语气肯定"]} color={t > b.sure - 0.2 ? BAD : undefined} />
    </>
  )
}

/** One row per kind of mistake: the mistake on the left, how to check it on the right. */
function Row({ t, at, check, y, name, how, out }: { t: number; at: number; check: number; y: number; name: string; how: string; out: number }) {
  const o = during(t, at - 0.3, out)
  return (
    <>
      <Box x={24} y={y} w={32} h={8} o={o} lines={[name]} color={BAD} />
      <Arrow from={[41, y]} to={[52, y]} o={o * during(t, check - 0.3)} />
      <Box x={71} y={y} w={36} h={8} o={o * during(t, check - 0.2)} lines={[how]} color={OK} />
    </>
  )
}

function CiteNum({ t, b }: StageProps) {
  if (t < b.cite - 1.6 || t > b.cond - 1.2) return null
  const out = b.cond - 1.6
  return (
    <>
      <Heads t={t} until={b.cond - 0.8} list={[[b.cite - 0.8, "编造出处", BAD], [b.find, "一时查不到，先标「未核实」"], [b.fmt, "格式像，不代表真有"], [b.num, "数字对不上", BAD], [b.recalc, "查法：自己重算"], [b.raw, "从原始数据算起"]]} />
      <Row t={t} at={b.cite} check={b.find} y={27} name="编造出处" how="去原处找" out={out} />
      <Row t={t} at={b.num} check={b.recalc} y={41} name="数字对不上" how="自己重算" out={out} />
    </>
  )
}

function CondCode({ t, b }: StageProps) {
  if (t < b.cond - 1.6 || t > b.self - 1.2) return null
  const out = b.self - 1.6
  return (
    <>
      <Heads t={t} until={b.self - 0.8} list={[[b.cond - 0.8, "漏条件", BAD], [b.wide, "研究发现：总结常说得更宽", BAD], [b.back, "查法：回到原文"], [b.only, "条件要跟着结论走"], [b.edge, "代码边界", BAD], [b.run, "查法：拿分界值跑"], [b.two, "读着对和跑出来对不是一回事"]]} />
      <Row t={t} at={b.cond} check={b.back} y={27} name="漏条件" how="对着原文看限定词" out={out} />
      <Row t={t} at={b.edge} check={b.run} y={41} name="代码边界" how="用分界值跑一次" out={out} />
    </>
  )
}

function First({ t, b }: StageProps) {
  if (t < b.self - 1.6 || t > b.report - 1.2) return null
  const o = during(t, b.self - 1.2, b.report - 1.6)
  return (
    <>
      <Heads t={t} until={b.report - 0.8} list={[[b.self - 0.8, "模型审稿可能漏报、多报"], [b.you - 0.6, "结论还要自己核"], [b.first - 0.6, "先查什么"]]} />
      <Box x={50} y={26} w={40} h={8} o={o * during(t, b.self - 1.2)} lines={["模型审稿"]} />
      <Box x={50} y={41} w={60} h={9} o={o * during(t, b.first - 0.3)} title="优先查" lines={["错了代价大、又好核对的"]} color={HI} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.report - 1.4) return null
  return (
    <>
      <Heads t={t} list={[[b.report - 1, "接下来动手"]]} />
      <Box x={50} y={22} w={56} h={9} o={during(t, b.report - 0.8)} title={LAB_TITLE} lines={["材料是编的"]} />
      <Box x={50} y={35} w={60} h={8} o={during(t, b.budget - 0.4)} lines={["次数有限，挑值得查的"]} color={HI} />
      <Box x={50} y={47} w={60} h={8} o={during(t, b.skip - 0.4)} lines={["盯住你跳过的那几条"]} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Smooth {...props} />
      <CiteNum {...props} />
      <CondCode {...props} />
      <First {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "审 AI 的产出", audio, timing, poster: timing.beats.edge, Stage, chapters: CHAPTERS }

export default function ReviewAiFilm() {
  return <LessonFilm film={film} />
}
