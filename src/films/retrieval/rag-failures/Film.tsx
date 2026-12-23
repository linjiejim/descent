import { LAB_TITLE } from "@/widgets/retrieval/RagFailuresLab"
import { KINDS } from "@/widgets/retrieval/rag-failures-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * RAG 怎么坏、怎么评, four chapters. One thing carries the film: the road from the handbook to the answer
 * (资料 → 模型 → 回答), with the break marked on it. No recorded case is shown.
 *
 * 1 同样是错    one wrong sentence → the road → is the needed line in the material?
 * 2 四种坏法    the four names, each marked at its place on the road, with where to fix it
 * 3 两把尺子    retrieval (recall, precision) / generation (faithfulness) → the grader errs too
 * 4 动手        the lab's title and the two looks
 */

const CHAPTERS = chaptersOf(script, timing)
export const NAMES = KINDS

function Road({ o, mark }: { o: number; mark: number }) {
  return (
    <>
      {["索引", "给模型的资料", "回答"].map((s, i) => (
        <Box key={s} x={18 + i * 32} y={24} w={22} h={9} o={o} lines={[s]} size={3} color={mark === i ? BAD : FG} />
      ))}
      <Arrow from={[30, 24]} to={[38, 24]} o={o} />
      <Arrow from={[62, 24]} to={[70, 24]} o={o} />
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.kinds - 0.4) return null
  return (
    <>
      <Heads t={t} until={b.kinds} list={[[b.word, "一句错话", BAD], [b.diff, "坏的地方可能很不一样"], [b.ask, "先问：要的话在资料里吗？"], [b.spare, "先定位，免得改错地方"]]} />
      <Road o={during(t, b.inn - 0.3, b.kinds - 0.7)} mark={t > b.there ? 1 : -1} />
      <Box x={82} y={40} w={24} h={6} o={during(t, b.word, b.inn - 0.4)} lines={["回答：错的"]} color={BAD} />
      <Box x={50} y={40} w={64} h={6} o={during(t, b.there, b.kinds - 0.7)} lines={["在：查生成　　不在：查资料源和检索"]} color={HI} />
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.kinds - 0.6 || t > b.rulers - 0.4) return null
  const end = b.rulers - 0.7
  const mark = t > b.n4 ? 2 : t > b.n3 ? 0 : t > b.n2 ? 2 : t > b.n1 ? 1 : -1
  const fixes: [number, number, string][] = [
    [b.fix1, b.n2, "改检索：打分、切块、多查几次"],
    [b.fix2, b.n3, "改生成：指令，或让程序核对"],
    [b.fix3, b.n4, "改资料：谁来更新、旧版怎么下架"],
    [b.fight, end, "抽读原回答，查前后矛盾"],
  ]
  return (
    <>
      <Heads t={t} until={b.rulers} list={[[b.kinds, "四种坏法"], [b.n1, `一 ${NAMES[0]}`], [b.n2, `二 ${NAMES[1]}`], [b.n3, `三 ${NAMES[2]}`], [b.n4, `四 ${NAMES[3]}`]]} />
      <Road o={during(t, b.kinds - 0.3, end)} mark={mark} />
      {fixes.map(([at, until, text]) => (
        <Box key={text} x={50} y={40} w={52} h={7} o={during(t, at - 0.2, until - 0.3)} lines={[text]} size={2.8} color={HI} />
      ))}
      {NAMES.map((n, i) => (
        <Box key={n} x={14 + i * 24} y={50} w={21} h={5.4} o={during(t, [b.n1, b.n2, b.n3, b.n4][i], end)} lines={[n]} color={MUTED} />
      ))}
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.rulers - 0.6 || t > b.play - 0.4) return null
  const end = b.play - 0.7
  return (
    <>
      <Heads t={t} until={b.play} list={[[b.rulers, "两把分开的尺子"], [b.fname, "忠实度：说的话有没有依据"], [b.notsame, "忠实于资料，不等于答对", BAD], [b.err, "打分的程序和模型也会错", BAD], [b.same2, "同一批题：改前改后各跑一遍"]]} />
      <Box x={28} y={24} w={38} h={10} o={during(t, b.rulers - 0.3, end)} title="量检索" lines={["资料进得对不对"]} color={HI} />
      <Box x={72} y={24} w={38} h={10} o={during(t, b.rulers, end)} title="量生成" lines={["回答用得对不对"]} color={OK} />
      <Term x={17} y={37} word="召回率" gloss="要的找回几成" size={3.2} o={during(t, b.rec, end)} />
      <Term x={39} y={37} word="精确率" gloss="找回的几成有用" size={3.2} o={during(t, b.prec, end)} />
      <Term x={72} y={37} word="忠实度" gloss="话有没有依据" size={3.2} o={during(t, b.fa, end)} />
      <Box x={50} y={50} w={60} h={6} o={during(t, b.notsame, b.same2 - 0.3)} lines={["旧版资料 + 忠实的回答 = 忠实地答错"]} color={BAD} />
      <Box x={50} y={50} w={60} h={6} o={during(t, b.same2, end)} lines={["固定一批题，拿记录比"]} color={HI} />
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.play - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.play, LAB_TITLE]]} />
      {[1, 2, 3, 4].map((n) => (
        <Box key={n} x={14 + (n - 1) * 24} y={23} w={20} h={8} o={during(t, b.play - 0.2 + n * 0.12)} lines={[`案子 ${n}`]} size={3} color={BAD} />
      ))}
      <Box x={50} y={35} w={40} h={6} o={during(t, b.lim - 0.2)} lines={["每案取证 2 次"]} size={2.8} />
      <Box x={50} y={43} w={50} h={6} o={during(t, b.first - 0.2)} lines={["先看哪一样？再指认一步"]} size={2.8} color={HI} />
      <Box x={50} y={51} w={46} h={6} o={during(t, b.again - 0.2)} lines={["改一步后的第二份记录"]} size={2.8} />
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

export const film: LessonFilmDef = { title: "RAG 怎么坏、怎么评", audio, timing, poster: timing.beats.n2 + 1, Stage, chapters: CHAPTERS }

export default function RagFailuresFilm() {
  return <LessonFilm film={film} />
}
