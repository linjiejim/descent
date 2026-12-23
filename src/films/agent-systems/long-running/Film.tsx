import { LAB_TITLE } from "@/widgets/agent-systems/LongRunningLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, glide, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 长时间自主, five chapters. One strip of steps runs through the whole film: a window shows what a call can see.
 * Nothing from the lab's record appears.
 *
 * 1 the strip grows; a frame covers only the latest few
 * 2 the old cell with the condition falls outside the frame; later cells turn wrong
 * 3 a file box under the strip, always inside the input
 * 4 save points on the strip, a rewind, a check list
 * 5 the lab
 */

const CHAPTERS = chaptersOf(script, timing)
const N = 10
const x = (i: number) => 9 + i * 9.1

function Strip({ t, b }: StageProps) {
  if (t > b.lab - 0.2) return null
  const o = during(t, b.steps - 0.3, b.lab - 0.8)
  const frame = during(t, b.only - 0.2, b.outside - 0.3)
  const frameX = glide(t, b.drop - 0.2, x(1.5), x(7.5), 1.2)
  const bad = t > b.after
  return (
    <>
      {Array.from({ length: N }, (_, i) => (
        <Box
          key={i}
          x={x(i)}
          y={26}
          w={7.6}
          h={7}
          o={o * during(t, b.steps + i * 0.18)}
          lines={[i === 1 && t > b.key ? "原文" : i === 6 && t > b.extra ? "线索" : `${i + 1}`]}
          color={i === 1 && t > b.key ? HI : i === 6 && t > b.extra && t < b.outside ? HI : bad && i >= 8 && t < b.outside ? BAD : t > b.check && i < 6 ? OK : MUTED}
        />
      ))}
      <Box x={frameX} y={26} w={36} h={11} o={frame} color={HI} />
      <Box x={frameX} y={36} w={24} h={4.5} o={frame} lines={["这次输入里有的"]} />
    </>
  )
}

function Words({ t, b }: StageProps) {
  if (t > b.lab - 0.2) return null
  return (
    <>
      <Heads
        t={t}
        until={b.lab}
        list={[
          [b.steps, "有些任务要做几百步"],
          [b.only, "每次调用只能用上这次输入"],
          [b.each, "每做一步，对话多一段"],
          [b.drop, "装不下：丢掉或压缩旧内容"],
          [b.key, "丢掉的可能正好要紧"],
          [b.extra, "条件原文没了，回复里可能还有线索"],
          [b.lost, "做过哪些，也可能看不出来"],
          [b.done, "报告照样可能说全部完成"],
          [b.silent, "这几种错不会自己报警"],
          [b.outside, "写到对话外面"],
          [b.handoff, "像一张交班单"],
          [b.pfile, "进度文件每次都带上"],
          [b.miss, "文件写漏了，一样会错"],
          [b.cp, "检查点：做一段存一份"],
          [b.rewind, "从出错之前那份接着来"],
          [b.mail, "发出的邮件、付掉的钱收不回"],
          [b.check, "验证：拿结果对照要求"],
          [b.auto, "能让程序查的，让程序查"],
        ]}
      />
      <Box x={50} y={47} w={40} h={7} o={during(t, b.done - 0.1, b.outside - 0.3)} lines={["「全部完成」？"]} color={BAD} />
    </>
  )
}

function Tools({ t, b }: StageProps) {
  if (t < b.outside - 0.4 || t > b.lab - 0.2) return null
  const file = during(t, b.outside - 0.2, b.cp - 0.5)
  const save = during(t, b.cp - 0.2, b.lab - 0.8)
  const list = during(t, b.check - 0.2, b.lab - 0.8)
  const rows = [["新要求", b.req], ["做完了哪些", b.fin], ["下一步", b.next]] as const
  return (
    <>
      <Box x={50} y={44} w={34} h={18} o={file} title="进度文件" color={t > b.miss ? BAD : HI} lines={rows.map(([s, at]) => (t > at - 0.2 ? s : " "))} />
      <Arrow from={[50, 34.5]} to={[50, 31]} o={file * during(t, b.pfile)} color={HI} />
      {[x(2), x(5), x(8)].map((px, i) => (
        <Box key={px} x={px} y={36} w={9} h={4.5} o={save * during(t, b.snap + i * 0.25, b.check - 0.4)} lines={["存档"]} color={HI} />
      ))}
      <Arrow from={[x(7), 42]} to={[x(5), 42]} o={save * during(t, b.rewind, b.mail - 0.3)} />
      <Box x={50} y={47} w={38} h={6} o={save * during(t, b.mail - 0.1, b.check - 0.3)} lines={["存档收不回已经发出去的"]} color={BAD} />
      <Box x={50} y={44} w={44} h={12} o={list} title="要求清单" lines={[t > b.items ? "逐项对照：通过 / 没通过" : " "]} color={OK} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.lab - 0.6) return null
  return (
    <>
      <Heads t={t} list={[[b.lab, LAB_TITLE]]} />
      {Array.from({ length: N }, (_, i) => (
        <Box key={i} x={x(i)} y={26} w={7.6} h={7} o={during(t, b.lab + i * 0.05)} lines={["?"]} color={MUTED} />
      ))}
      {[["拖时间轴", b.drag], ["有限次查看", b.peek], ["重复也算跑偏", b.pick]].map(([s, at], i) => (
        <Box key={s} x={22 + i * 28} y={43} w={24} h={9} o={during(t, (at as number) - 0.2)} lines={[s as string]} color={HI} />
      ))}
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Words {...props} />
      <Strip {...props} />
      <Tools {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "长时间自主", audio, timing, poster: timing.beats.after + 1, Stage, chapters: CHAPTERS }

export default function LongRunningFilm() {
  return <LessonFilm film={film} />
}
