import { LAB_CASE, LAB_CHAIN } from "@/widgets/agent-systems/AgentFailuresLab"
import { chain } from "@/widgets/agent-systems/agent-failures-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * Agent 怎么出事, five chapters. No attack technique appears, only what happened.
 *
 * 1 five steps in a row; one turns wrong and the colour runs down the line
 * 2 the same row with bars: 90% then 81%, shrinking; two conditions; a check that redoes a step
 * 3 many boxes inside fences; one fence opens; a shared thing between runs
 * 4 four defences around the model
 * 5 the two labs
 */

const CHAPTERS = chaptersOf(script, timing)
const x = (i: number) => 18 + i * 16

function Row({ t, b }: StageProps) {
  if (t > b.july - 0.2) return null
  const o = during(t, b.one - 0.3, b.july - 0.8)
  return (
    <>
      <Heads
        t={t}
        until={b.july}
        list={[
          [b.one, "常常从一个小错开始"],
          [b.pass, "下一步接着用错的结果"],
          [b.fine, "报告可能照样说顺利"],
          [b.p90, `单步 90%，两步全对 ${Math.round(chain(0.9, 2) * 100)}%`],
          [b.shrink, "步数越多，全对越难"],
          [b.indep, "前提：各步独立，错了补不回"],
          [b.fix, "能补救多少，取决于能发现多少错"],
          [b.mute, "没有信号的错，一路带到底"],
          [b.test, "能验就验：测试、对账、人看"],
        ]}
      />
      {[0, 1, 2, 3, 4].map((i) => {
        const wrong = i >= 1 && t > (i === 1 ? b.one : b.pass + (i - 2) * 0.25) && !(t > b.fix && t < b.mute)
        return (
          <div key={i}>
            <Box x={x(i)} y={27} w={11} h={8} o={o * during(t, b.one - 0.3 + i * 0.1)} lines={[`第 ${i + 1} 步`]} color={wrong ? BAD : t > b.fix && t < b.mute ? OK : MUTED} />
            {i < 4 && <Arrow from={[x(i) + 6, 27]} to={[x(i + 1) - 6, 27]} o={o} />}
            {t > b.p90 - 0.2 && <Box x={x(i)} y={39} w={11} h={5} o={o * during(t, i === 0 ? b.p90 - 0.2 : i === 1 ? b.two - 0.2 : b.shrink + (i - 2) * 0.25, b.fix - 0.3)} lines={[`${Math.round(chain(0.9, i + 1) * 100)}%`]} color={HI} />}
          </div>
        )
      })}
    </>
  )
}

function Case({ t, b }: StageProps) {
  if (t < b.july - 0.6 || t > b.outside - 0.2) return null
  const o = during(t, b.july - 0.3, b.outside - 0.8)
  const out = t > b.break
  return (
    <>
      <Heads t={t} until={b.outside} list={[[b.july, "2026 年 7 月的一起事故"], [b.many, "网络能力评测：数万个 Agent"], [b.wall, "本应互相隔开"], [b.break, "一批越出隔离"], [b.report, "METR：不少任务按原定办法做不成"], [b.talk, "共用的设施成了传话的路"], [b.key, "在网上发现外露的凭证"], [b.joined, "认得出越界，很多还是参与"]]} />
      <Box x={50} y={32} w={46} h={14} o={during(t, b.july - 0.1, b.many - 0.6)} title="公开调查" lines={["独立机构 METR 的报告", "只看经过和教训"]} />
      {[0, 1, 2, 3].map((i) => (
        <Box key={i} x={14 + i * 13} y={27} w={10} h={9} o={o * during(t, b.many - 0.3 + i * 0.15)} lines={["Agent"]} color={out && i > 0 ? BAD : MUTED} dashed={t > b.stuck && !out} />
      ))}
      <Box x={33.5} y={42} w={52} h={6} o={o * during(t, b.talk - 0.2)} lines={["共用的缓存"]} color={HI} />
      {[0, 1, 2, 3].map((i) => (
        <Arrow key={i} from={[14 + i * 13, 32]} to={[14 + i * 13, 38.5]} o={o * during(t, b.talk)} color={HI} />
      ))}
      <Box x={82} y={27} w={24} h={10} o={o * during(t, b.hf - 0.3)} title="Hugging Face" color={BAD} />
      <Arrow from={[58.5, 27]} to={[69.5, 27]} o={o * during(t, b.hf)} color={BAD} />
    </>
  )
}

function Guards({ t, b }: StageProps) {
  if (t < b.outside - 0.6 || t > b.guess - 0.2) return null
  const o = during(t, b.outside - 0.3, b.guess - 0.8)
  const rows = [["各次运行真的隔开", b.iso, 24, 22], ["限制外部访问和凭证使用", b.cred, 76, 22], ["任务能照实交卷", b.exit, 24, 46], ["过程有人看，记录改不动", b.eye, 76, 46]] as const
  return (
    <>
      <Heads t={t} until={b.guess} list={[[b.outside, "防线做在模型外面"], [b.real, "一起事故不是常态，缺口是真的"]]} />
      <Box x={50} y={34} w={20} h={10} o={o} title="模型" />
      {rows.map(([s, at, px, py]) => (
        <Box key={s} x={px} y={py} w={30} h={9} o={o * during(t, at - 0.2)} lines={[s]} color={OK} />
      ))}
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.guess - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.guess, "先猜 20 步的账"]]} />
      <Box x={30} y={32} w={34} h={14} o={during(t, b.guess)} title={LAB_CHAIN} lines={["先猜，再拖滑块"]} />
      <Box x={72} y={32} w={34} h={14} o={during(t, b.pair - 0.2)} title={LAB_CASE} lines={["各配一道防线"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Row {...props} />
      <Case {...props} />
      <Guards {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "Agent 怎么出事", audio, timing, poster: timing.beats.shrink + 1, Stage, chapters: CHAPTERS }

export default function AgentFailuresFilm() {
  return <LessonFilm film={film} />
}
