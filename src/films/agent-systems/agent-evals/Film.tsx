import { LAB_TITLE } from "@/widgets/agent-systems/AgentEvalsLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 评 Agent, five chapters. The dots are a made-up example (marked 示意 on screen), not the lab's record.
 *
 * 1 one run, one tick; it splits into many runs
 * 2 the same row read two ways, and tokens per success
 * 3 tasks on a human-time line, the 50% point
 * 4 a scoreboard with cracks: bad test, seen answer, the runner
 * 5 the lab
 */

const CHAPTERS = chaptersOf(script, timing)
const DOTS = [1, 1, 0, 1, 1, 0, 1, 1]
const dx = (i: number) => 15 + i * 10

function Rates({ t, b }: StageProps) {
  if (t > b.horizon - 0.2) return null
  const o = during(t, b.demo - 0.3, b.horizon - 0.8)
  return (
    <>
      <Heads
        t={t}
        until={b.horizon}
        list={[
          [b.demo, "成功了一次，说明什么？"],
          [b.did, "只说明它做成过"],
          [b.many, "同一道题跑很多次"],
          [b.shaky, "次数太少，成功率很不稳"],
          [b.env, "对错看环境里的结果"],
          [b.once1, "至少一次：有没有本事做到"],
          [b.every, "次次都对：靠不靠得住"],
          [b.money, "每成功一次，平均用多少 token？"],
          [b.together, "成功率、用量、步数一起报"],
        ]}
      />
      {DOTS.map((d, i) => (
        <Box key={i} x={t > b.many - 0.3 ? dx(i) : 50} y={28} w={7.5} h={7.5} o={o * (i === 0 ? 1 : during(t, b.many - 0.2 + i * 0.12))} lines={[d ? "对" : "错"]} color={d ? OK : BAD} />
      ))}
      <Box x={50} y={36} w={24} h={4.5} o={o * during(t, b.many)} lines={["示意，不是记录"]} />
      <Box x={32} y={45} w={30} h={8} o={o * during(t, b.once1 - 0.1)} title="至少一次" lines={[DOTS.some(Boolean) ? "是" : "否"]} color={t < b.every ? HI : MUTED} />
      <Box x={68} y={45} w={30} h={8} o={o * during(t, b.every - 0.1)} title="次次都对" lines={[DOTS.every(Boolean) ? "是" : "否"]} color={t > b.every && t < b.money ? HI : MUTED} />
      <Box x={50} y={53} w={52} h={5} o={o * during(t, b.money)} lines={["全部 token 数 ÷ 成功次数"]} color={HI} />
    </>
  )
}

function Horizon({ t, b }: StageProps) {
  if (t < b.horizon - 0.6 || t > b.bench - 0.2) return null
  const o = during(t, b.horizon - 0.3, b.bench - 0.8)
  const marks = [["几分钟", "常成"], ["几十分钟", "多半成"], ["几小时", "一半成"], ["几天", "少成"]]
  return (
    <>
      <Heads t={t} until={b.bench} list={[[b.horizon, "时间跨度"], [b.half, "一半把握做成的任务"], [b.human, "人做要多久"], [b.longer, "前沿模型的长期趋势是变长"], [b.hard, "量任务难度，不是运行时长"], [b.est, "人的用时很多是估的"]]} />
      <Arrow from={[10, 36]} to={[91, 36]} o={o} />
      <Box x={84} y={41} w={16} h={4} o={o} lines={["人要花的时间"]} />
      {marks.map(([m, r], i) => (
        <div key={m}>
          <Box x={20 + i * 20} y={29} w={15} h={6} o={o * during(t, b.horizon + i * 0.2)} lines={[m]} />
          <Box x={20 + i * 20} y={20} w={15} h={5} o={o * during(t, b.half - 0.4 + i * 0.2)} lines={[r]} color={i === 2 && t > b.half ? HI : MUTED} />
        </div>
      ))}
      <Box x={60} y={49} w={36} h={7} o={o * during(t, b.human)} title="时间跨度：几小时" color={HI} />
      <Box x={24} y={49} w={24} h={5} o={o * during(t, b.horizon + 0.5)} lines={["示意"]} />
    </>
  )
}

function Broken({ t, b }: StageProps) {
  if (t < b.bench - 0.6 || t > b.lab - 0.2) return null
  const o = during(t, b.bench - 0.3, b.lab - 0.8)
  return (
    <>
      <Heads t={t} until={b.lab} list={[[b.bench, "基准分也会出问题"], [b.audit, "有的题，测试或题面有问题"], [b.leak, "有的答案，模型训练时见过"], [b.frame, "跑评测的程序也会改变分数"], [b.knobs, "运行设置和打分方式"], [b.trace, "打开轨迹，一步步读"]]} />
      <Box x={50} y={22} w={26} h={9} o={o} title="榜单分数" />
      {[["题坏了", b.audit], ["见过答案", b.leak], ["程序卡住", b.frame]].map(([s, at], i) => (
        <div key={s}>
          <Box x={22 + i * 28} y={36} w={22} h={8} o={o * during(t, (at as number) - 0.2)} lines={[s as string]} color={BAD} />
          <Arrow from={[22 + i * 28, 31.5]} to={[50 + (i - 1) * 9, 27]} o={o * during(t, at as number)} />
        </div>
      ))}
      <Box x={50} y={49} w={50} h={7} o={o * during(t, b.trace - 0.2)} lines={["调用 → 返回 → 调用 → …… → 停在哪？"]} color={HI} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.lab - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.lab, LAB_TITLE]]} />
      <Box x={32} y={27} w={28} h={10} o={during(t, b.lab)} title="方案甲" />
      <Box x={68} y={27} w={28} h={10} o={during(t, b.lab + 0.2)} title="方案乙" />
      <Box x={32} y={44} w={28} h={8} o={during(t, b.blind - 0.2)} lines={["猜哪边更稳"]} color={HI} />
      <Box x={68} y={44} w={28} h={8} o={during(t, b.ten - 0.2)} lines={["看十次的结果"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Rates {...props} />
      <Horizon {...props} />
      <Broken {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "评 Agent", audio, timing, poster: timing.beats.every + 1, Stage, chapters: CHAPTERS }

export default function AgentEvalsFilm() {
  return <LessonFilm film={film} />
}
