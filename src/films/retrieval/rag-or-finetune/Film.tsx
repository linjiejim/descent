import { LAB_TITLE } from "@/widgets/retrieval/RagOrFinetuneLab"
import { PATHS } from "@/widgets/retrieval/rag-or-finetune-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 微调、RAG 还是长上下文, four chapters. One thing carries the film: two places something can live, the model's
 * parameters (left) and this call's input (right). No card and no figure of the lab is shown.
 *
 * 1 缺什么        an unhappy answer → material or a way of doing → try the prompt first
 * 2 微调          samples → parameters change → new facts are hard, more making-up, retrain on change
 * 3 检索和长上下文  the whole file into the input / only a few pieces → costs of each → combine / no single answer
 * 4 动手          six cards, four paths
 */

const CHAPTERS = chaptersOf(script, timing)
export const FOUR = PATHS

function One({ t, b }: StageProps) {
  if (t > b.tune - 0.6) return null
  const end = b.tune - 0.8
  return (
    <>
      <Heads t={t} until={b.tune} list={[[b.bad, "答得不合要求"], [b.mat, "缺资料，还是缺做法？"], [b.try, "缺做法：先改提示，量一量"], [b.fast, "改提示最便宜"]]} />
      <Box x={28} y={28} w={34} h={14} o={during(t, b.mat - 0.2, end)} title="缺资料" lines={[t > b.price ? "不知道今天的价格" : " "]} color={HI} />
      <Box x={72} y={28} w={34} h={14} o={during(t, b.way - 0.2, end)} title="缺做法" lines={[t > b.form ? "不按你的格式写" : " "]} color={OK} />
      <Box x={72} y={43} w={34} h={7} o={during(t, b.try, end)} lines={["要求 + 例子，写进提示"]} />
      <Box x={72} y={51} w={20} h={5} o={during(t, b.measure, end)} lines={["够不够？"]} />
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.tune - 0.8 || t > b.input - 0.4) return null
  const end = b.input - 0.7
  return (
    <>
      <Heads t={t} until={b.input} list={[[b.tune, "微调：拿你的样本接着训练"], [b.weights, "改的是参数"], [b.fact, "记新事实：有些实验中不如检索增强", BAD], [b.make, "学会了，还可能更爱编", BAD], [b.again, "事实一变，再训一次"], [b.use, "常见用处：稳定的做法和标准"]]} />
      <Box x={22} y={29} w={24} h={11} o={during(t, b.sample - 0.3, end)} title="样本" lines={["输入和想要的输出"]} />
      <Box x={70} y={29} w={28} h={14} o={during(t, b.tune - 0.3, end)} title="模型参数" lines={[t > b.weights ? "改动留在这里" : " "]} color={t > b.weights ? HI : MUTED} />
      <Arrow from={[35, 29]} to={[55, 29]} o={during(t, b.sample, end)} />
      <Term x={45} y={45} word="微调" gloss="在原模型上接着训练" size={3.6} o={during(t, b.tune, end)} />
      <Box x={76} y={45} w={32} h={6} o={during(t, b.use, end)} lines={["固定格式、分类标准"]} color={HI} />
      <Box x={76} y={45} w={28} h={6} o={during(t, b.again, b.use - 0.3)} lines={["价格一改，重新训练"]} color={BAD} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.input - 0.6 || t > b.cards - 0.4) return null
  const split = b.both - 0.5
  const end = b.cards - 0.7
  return (
    <>
      <Heads t={t} until={b.cards} list={[[b.input, "缺资料：放进这次的输入"], [b.whole, "一、整份放进去"], [b.each, "代价：每问都给全文留空间", BAD], [b.middle, "长输入中间的内容容易被忽略", BAD], [b.some, "二、只查出相关几段"], [b.index, "代价：维护索引，可能漏段", BAD], [b.both, "两样都缺：组合"], [b.batch, "先攒一批自己的问题，量过再定"], [b.nosingle, "有些没有唯一答案"]]} />
      <Term x={26} y={20} word="长上下文" gloss="本课用法：整份放入" size={3.4} o={during(t, b.lname, split)} />
      <Term x={74} y={20} word="检索" gloss="每次取相关几段" size={3.4} o={during(t, b.rname, split)} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Box key={i} x={26} y={30 + i * 4.6} w={28} h={4} o={during(t, b.whole - 0.3 + i * 0.1, split)} lines={[""]} color={t > b.middle && i === 2 ? BAD : HI} dashed={t > b.middle && i === 2} />
      ))}
      <Box x={26} y={53} w={32} h={4.4} o={during(t, b.stable, b.each - 0.2)} lines={["少又稳定：最省事"]} size={2.4} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Box key={i} x={74} y={30 + i * 4.6} w={28} h={4} o={during(t, b.some - 0.3, split)} lines={[""]} color={i === 1 || i === 3 ? HI : MUTED} dashed={!(i === 1 || i === 3)} />
      ))}
      <Box x={74} y={53} w={36} h={4.4} o={during(t, b.many, split)} lines={[t > b.cite ? "多、常变、要出处" : "资料多、常变"]} size={2.4} />
      <Box x={28} y={33} w={32} h={11} o={during(t, b.both, end)} title="语气" lines={["交给微调"]} color={OK} />
      <Box x={72} y={33} w={32} h={11} o={during(t, b.both + 0.3, end)} title="价格" lines={["当场查"]} color={HI} />
      <Box x={50} y={48} w={44} h={7} o={during(t, b.nosingle, end)} lines={["看账单，看谁来维护"]} size={2.8} />
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.cards - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.cards, LAB_TITLE]]} />
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <Box key={n} x={10 + (n - 1) * 16} y={22} w={13} h={8} o={during(t, b.cards - 0.2 + n * 0.1)} lines={[`卡 ${n}`]} size={2.8} color={FG} />
      ))}
      {FOUR.map((p, i) => (
        <Box key={p} x={17 + i * 22} y={35} w={19} h={6} o={during(t, b.pick - 0.2)} lines={[p]} size={2.8} color={HI} />
      ))}
      <Box x={50} y={47} w={56} h={7} o={during(t, b.trio - 0.2, b.why - 0.4)} lines={["缺什么 · 多大多常变 · 问多少回"]} size={2.6} />
      <Box x={32} y={47} w={28} h={7} o={during(t, b.why - 0.2)} lines={["看四条路的理由"]} size={2.6} />
      <Box x={68} y={47} w={28} h={7} o={during(t, b.sum - 0.2)} lines={["动一动那笔账"]} size={2.6} />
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

export const film: LessonFilmDef = { title: "微调、RAG 还是长上下文", audio, timing, poster: timing.beats.some + 1, Stage, chapters: CHAPTERS }

export default function RagOrFinetuneFilm() {
  return <LessonFilm film={film} />
}
