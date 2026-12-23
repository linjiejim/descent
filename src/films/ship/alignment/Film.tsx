import { LAB_TITLE } from "@/widgets/ship/AlignmentLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { Arrow, BAD, Box, HI, Heads, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * AI 安全, five chapters. A wish becomes a score; the score is pushed and drifts from the wish (two bars, no
 * numbers, no curve: the lab's curve is the prediction); the stakes grow with what the system can do; three
 * published frameworks as three boxes; then the task.
 */

const CHAPTERS = chaptersOf(script, timing)

function Proxy({ t, b }: StageProps) {
  if (t > b.push - 1) return null
  const o = during(t, 0.6, b.push - 1.4)
  return (
    <>
      <Heads t={t} until={b.push - 0.6} list={[[1.2, "对齐：让模型做真正想要的事"], [b.score - 0.6, "真正想要的很难写成分数"], [b.proxy, "只好找替身指标"], [b.please, "讨人喜欢，分可能更高", BAD]]} />
      <Box x={24} y={34} w={30} h={11} o={o} lines={["真正想要的"]} color={OK} />
      <Arrow from={[39.5, 34]} to={[60.5, 34]} o={o * during(t, b.score - 0.4)} dashed />
      <Box x={76} y={34} w={30} h={11} o={o * during(t, b.proxy - 0.3)} title="替身分数" lines={[t > b.please - 0.2 ? "让人满意的打分" : "点赞、长度"]} color={HI} />
    </>
  )
}

function Push({ t, b }: StageProps) {
  if (t < b.push - 1.4 || t > b.big - 1) return null
  const o = during(t, b.push - 1.1, b.big - 1.4)
  const k = Math.min(1, Math.max(0, (t - b.gap + 0.6) / 4))
  return (
    <>
      <Heads t={t} until={b.big - 0.6} list={[[b.push - 0.6, "训练朝着分数使劲"], [b.gap, "优化越狠，可能差得越远", BAD], [b.hack, "奖励黑客是同一件事的一种"], [b.good, "古德哈特现象"], [b.down, "论文实验里，两个模型的评分一升一降", BAD]]} />
      <Box x={24 + 0} y={28} w={10 + 14 * k} h={8} o={o} lines={[t >= b.down ? "模仿者评分" : "分数"]} color={HI} />
      <Box x={24} y={43} w={24 - 12 * k} h={8} o={o} lines={[t >= b.down ? "标准分" : "目标"]} color={k > 0.6 ? BAD : OK} />
      <Box x={70} y={35} w={32} h={10} o={o * during(t, b.good - 0.2)} title="指标被使劲优化" lines={["可能和目标脱节"]} color={BAD} />
    </>
  )
}

function Stakes({ t, b }: StageProps) {
  if (t < b.big - 1.4 || t > b.frame - 1) return null
  const o = during(t, b.big - 1.1, b.frame - 1.4)
  return (
    <>
      <Heads t={t} until={b.frame - 0.6} list={[[b.big - 0.6, "风险也看权限和防护", BAD], [b.act, "直接操作多了一条造成损失的途径"]]} />
      <Box x={30} y={34} w={28} h={11} o={o} title="生成文字" lines={["可能影响决定"]} />
      <Box x={70} y={34} w={28} h={11} o={o * during(t, b.act - 0.4)} title="执行操作" lines={["还可能付错钱"]} color={BAD} />
    </>
  )
}

function Frames({ t, b }: StageProps) {
  if (t < b.frame - 1.4 || t > b.world - 1) return null
  const o = during(t, b.frame - 1.1, b.world - 1.4)
  const names = [["Anthropic", "扩展政策 RSP"], ["OpenAI", "准备框架"], ["Google DeepMind", "前沿安全框架"]]
  return (
    <>
      <Heads t={t} until={b.world - 0.6} list={[[b.frame - 0.6, "发布强模型前：风险框架"], [b.gate, "能力门槛 → 评估风险 → 防护措施"], [b.three, "公开的三个例子"], [b.volu, "大多自愿执行，各不相同"], [b.fact, "事实：文件公开了"], [b.debate, "争论：做得够不够", BAD], [b.report, "部署前测试不能可靠预测", BAD], [b.neutral, "只摆各自写明的内容"]]} />
      <Box x={50} y={24} w={52} h={8} o={o * during(t, b.frame - 1, b.three - 0.5)} lines={[t > b.gate - 0.2 ? "分清承诺、计划和建议" : "公司写下的风险框架"]} />
      <Box x={50} y={36} w={40} h={6} o={o * during(t, b.line - 0.2, b.three - 0.5)} lines={["没到门槛，不等于没风险"]} color={BAD} />
      {names.map(([a, c], i) => (
        <Box key={a} x={19 + i * 31} y={34} w={28} h={13} o={o * during(t, b.three - 0.3 + i * 0.2)} title={a} lines={[c]} color={HI} />
      ))}
      <Box x={50} y={49} w={70} h={6} o={o * during(t, b.report - 0.2, b.neutral - 0.4)} lines={["国际 AI 安全报告 2026"]} color={BAD} />
    </>
  )
}

function You({ t, b }: StageProps) {
  if (t < b.world - 1.2) return null
  return (
    <>
      <Heads t={t} list={[[b.world - 0.8, "接下来动手"]]} />
      <Box x={50} y={22} w={56} h={9} o={during(t, b.world - 0.6)} title={LAB_TITLE} lines={["编出来的小世界"]} />
      <Box x={50} y={35} w={60} h={8} o={during(t, b.yours - 0.4)} lines={["打分掺一点讨好，拉大挑选范围"]} />
      <Box x={50} y={47} w={60} h={8} o={during(t, b.two - 0.4)} lines={["平均打分和平均目标值"]} color={HI} />
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Proxy {...props} />
      <Push {...props} />
      <Stakes {...props} />
      <Frames {...props} />
      <You {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "AI 安全", audio, timing, poster: timing.beats.good, Stage, chapters: CHAPTERS }

export default function AlignmentFilm() {
  return <LessonFilm film={film} />
}
