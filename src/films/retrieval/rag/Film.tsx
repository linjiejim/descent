import { LAB_TITLE } from "@/widgets/retrieval/RagLab"
import { HANDBOOK } from "@/widgets/retrieval/rag-handbook"
import { CHUNKS, recall } from "@/widgets/retrieval/rag-pipeline"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 先查再答, five chapters. One thing carries the film: pieces of the handbook moving down the four steps. The
 * demo uses 预约 for search and 使用范围 for chunking. Neither gives away a recorded answer.
 *
 * 1 为什么      a question → the model has no page about it → look up, then answer → RAG
 * 2 切块        the long document → cut into pieces → too small splits a condition → too big carries noise
 * 3 召回重排    all pieces, cheap score → candidates → re-ranked, a few kept → a missed one never returns
 * 4 生成        kept pieces + question → model → the instruction
 * 5 动手        the lab's title and what to watch
 */

const CHAPTERS = chaptersOf(script, timing)
export const DEMO_QUESTION = "预约的工具能保留多久？"
export const PIECES = CHUNKS.medium
export const SMALL = CHUNKS.small.filter((piece) => piece.from.includes("p14"))
export const LARGE = CHUNKS.large.find((piece) => piece.from.includes("p14"))!
const largeTitles = LARGE.from.map((id) => HANDBOOK.find((s) => s.id === id)!.title)
export const DEMO = recall(PIECES, DEMO_QUESTION, 4)

function Why({ t, b }: StageProps) {
  if (t > b.long - 0.4) return null
  return (
    <>
      <Heads t={t} until={b.long} list={[[b.ask, "问一个小机构的规矩"], [b.none, "参数里没有这份手册"], [b.retrain, "重新训练太费事，一改又要再来", BAD], [b.look, "办法：先查资料，再照着答"], [b.full, "检索增强生成（RAG）"], [b.cite, "查到的原文可以一起给用户核对"]]} />
      <Box x={24} y={25} w={32} h={11} o={during(t, b.ask - 0.2, b.long - 0.8)} title="问题" lines={["预约保留多久？"]} />
      <Box x={76} y={25} w={32} h={11} o={during(t, b.never - 0.2, b.long - 0.8)} title="模型" lines={[t > b.sent ? "这次参数没改" : "训练时没见过这本手册"]} color={t > b.sent ? HI : MUTED} />
      <Arrow from={[41, 25]} to={[59, 25]} o={during(t, b.never, b.long - 0.8)} />
      <Box x={76} y={39} w={32} h={6} o={during(t, b.retrain, b.look - 0.3)} lines={["手册改一次，重训一次"]} color={BAD} dashed />
      <Box x={24} y={42} w={32} h={11} o={during(t, b.look, b.long - 0.8)} title="手册" lines={["查出相关的几段"]} color={HI} />
      <Arrow from={[41, 42]} to={[62, 32]} o={during(t, b.answer, b.long - 0.8)} dashed />
      <Term x={66} y={47} word="RAG" gloss="先检索，再生成" size={3.6} o={during(t, b.abbr, b.long - 0.8)} />
    </>
  )
}

function Cut({ t, b }: StageProps) {
  if (t < b.long - 0.6 || t > b.cheap - 0.4) return null
  const o = during(t, b.long - 0.2, b.cheap - 0.7)
  return (
    <>
      <Heads t={t} until={b.cheap} list={[[b.long, "资料很长"], [b.cname, "切成一块块，叫切块"], [b.per, "后面的步骤都按块来"], [b.tiny, "块太小：转借限制和后果分开了", BAD], [b.huge, "块太大：无关的话跟着来", BAD]]} />
      {HANDBOOK.slice(0, 6).map((s, i) => (
        <Box key={s.id} x={18 + (i % 3) * 32} y={20 + Math.floor(i / 3) * 9} w={28} h={7} o={during(t, b.long - 0.2, b.tiny - 0.5)} lines={[`【${s.title}】…`]} dashed={t < b.cname} color={t > b.cname ? HI : MUTED} />
      ))}
      <Term x={50} y={46} word="切块" gloss="把长资料切成检索的单位" size={3.6} o={during(t, b.cname, b.tiny - 0.5)} />
      {SMALL.map((piece, i) => (
        <Box key={piece.text} x={50} y={24 + i * 14} w={88} h={11} o={during(t, b.tiny - 0.3, b.huge - 0.4)} title={`第 ${CHUNKS.small.indexOf(piece) + 1} 块`} lines={[piece.text]} size={2.6} color={BAD} />
      ))}
      <Box x={50} y={30} w={78} h={22} o={during(t, b.huge - 0.2, b.cheap - 0.7)} title={`第 ${CHUNKS.large.indexOf(LARGE) + 1} 块`} lines={largeTitles.map((title) => `【${title}】……`)} size={2.5} color={t > b.longer ? BAD : MUTED} />
      <Box x={50} y={47} w={50} h={5.4} o={during(t, b.longer, b.cheap - 0.7) * o} lines={["选中这块，整块都算进输入"]} color={BAD} />
    </>
  )
}

function Find({ t, b }: StageProps) {
  if (t < b.cheap - 0.6 || t > b.pack - 0.4) return null
  const end = b.pack - 0.7
  return (
    <>
      <Heads t={t} until={b.pack} list={[[b.cheap, "二 召回：从资料库里挑出候选"], [b.fast, "这里逐块打分，资料多可用索引"], [b.rr, "三 重排：细读候选，只留几块"], [b.pay, "读得细更费，只给候选用"], [b.gone, "漏掉的块，挑不回来", BAD]]} />
      {Array.from({ length: PIECES.length }, (_, i) => {
        const cand = DEMO.some((c) => c.i === i)
        return <Box key={i} x={10 + i * (80 / (PIECES.length - 1))} y={19} w={7} h={6} o={during(t, b.cheap - 0.3, end)} lines={[String(i + 1)]} size={2.6} color={cand && t > b.cand - 0.2 ? HI : MUTED} dashed={t > b.gone && !cand} />
      })}
      {DEMO.map((c, k) => (
        <Box key={c.i} x={14 + k * 24} y={33} w={20} h={8} o={during(t, b.cand, end)} title={`候选 ${c.i + 1}`} lines={[PIECES[c.i].from.length > 1 ? "几段拼在一起" : "一段"]} color={t > b.few && k > 2 ? MUTED : HI} dashed={t > b.few && k > 2} size={2.2} />
      ))}
      <Term x={25} y={47} word="召回" gloss="粗筛出候选" size={3.4} o={during(t, b.rc, end)} />
      <Term x={75} y={47} word="重排" gloss="细读后重新排序" size={3.4} o={during(t, b.rr, end)} />
      <Box x={50} y={47} w={20} h={6} o={during(t, b.both, b.rr - 0.3)} lines={["关键词 / 向量"]} />
    </>
  )
}

function Gen({ t, b }: StageProps) {
  if (t < b.pack - 0.6 || t > b.book - 0.4) return null
  const o = during(t, b.pack - 0.3, b.book - 0.7)
  return (
    <>
      <Heads t={t} until={b.book} list={[[b.pack, "四 生成：资料加问题交给模型"], [b.rule, "只按资料答，没有就直说"], [b.wish, "这是要求，照不照做要查记录"], [b.more, "块越多，输入越长，花费越高"], [b.mid, "每一步的中间结果都要能看"]]} />
      <Box x={23} y={24} w={32} h={9} o={o} title="留下的几块" lines={["【预约】……"]} color={HI} />
      <Box x={23} y={38} w={32} h={9} o={during(t, b.qq - 0.3, b.book - 0.7)} title="问题" lines={["能保留多久？"]} />
      <Box x={63} y={31} w={20} h={10} o={o} lines={["模型"]} size={3} color={FG} />
      <Arrow from={[40, 24]} to={[52, 29]} o={o} />
      <Arrow from={[40, 38]} to={[52, 33]} o={during(t, b.qq, b.book - 0.7)} />
      <Box x={63} y={45} w={40} h={6} o={during(t, b.rule, b.book - 0.7)} lines={["系统提示：只根据给出的资料回答"]} dashed />
      <Arrow from={[63, 42]} to={[63, 37]} o={during(t, b.rule, b.book - 0.7)} dashed />
      <Box x={87} y={31} w={18} h={8} o={during(t, b.wish, b.book - 0.7)} lines={["回答", "要核对"]} color={BAD} />
      <Arrow from={[73, 31]} to={[77, 31]} o={during(t, b.wish, b.book - 0.7)} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.book - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.book, LAB_TITLE]]} />
      {["1 切块", "2 召回", "3 重排", "4 生成"].map((s, i) => (
        <Box key={s} x={16 + i * 22.6} y={25} w={18} h={8} o={during(t, b.four - 0.3 + i * 0.15)} lines={[s]} size={3} color={FG} />
      ))}
      <Box x={50} y={38} w={56} h={7} o={during(t, b.hand - 0.2)} lines={[t > b.left - 0.2 ? "盯住：要靠的话，还剩几处在手里" : "每一步：手里有哪些块"]} size={2.8} color={HI} />
      <Box x={50} y={49} w={40} h={6} o={during(t, b.three - 0.2)} lines={["小块 · 中块 · 大块"]} size={2.8} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Why {...props} />
      <Cut {...props} />
      <Find {...props} />
      <Gen {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "先查再答", audio, timing, poster: timing.beats.cand + 1, Stage, chapters: CHAPTERS }

export default function RagFilm() {
  return <LessonFilm film={film} />
}
