import * as React from "react"
import { LAB_TITLE } from "@/widgets/context/ContextRotLab"
import { TASKS } from "@/widgets/context/context-rot-shop"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, type LessonFilmDef, type StageProps } from "../../kit"
import { BAD, Box, FG, HI, Heads, MUTED, OK, during } from "../../agent/agent-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 长上下文退化, four chapters. One thing carries the film: a log drawn as thin rows with the needed row
 * marked. No recorded answer and no score of this lesson's run appears.
 *
 * 1 装得下就够吗   the log and the window line, far apart → 收得进 vs 找对
 * 2 研究测到什么   the needed row slides to the middle → a similar row appears beside it → 未定论
 * 3 怎么量         one bar with only the needed row → longer bars, the row unchanged → two tasks
 * 4 动手           the lab's title, the two questions, the bet
 */

const CHAPTERS = chaptersOf(script, timing)
export const QUESTIONS = TASKS.map((x) => x.label)

/** A log as rows; `mark` is the row the question needs, `twin` a look-alike. */
function Log({ x, y, w, rows, mark, twin, o }: { x: number; y: number; w: number; rows: number; mark: number; twin?: number; o: number }) {
  if (o <= 0.002) return null
  return (
    <Svg>
      {Array.from({ length: rows }, (_, i) => (
        <rect key={i} x={x} y={y + i * 1.6} width={w * (0.65 + ((i * 7) % 5) * 0.07)} height={0.9} fill={i === mark ? trace.good : i === twin ? trace.error : "var(--muted-foreground)"} opacity={o * (i === mark || i === twin ? 1 : 0.35)} />
      ))}
    </Svg>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.others - 0.2) return null
  const z = b.others - 0.6
  return (
    <>
      <Heads t={t} until={b.others} list={[[b.far, "离窗口上限还很远"], [b.whole, "整份放进去，看着没风险"], [b.kinds, "日志、合同、聊天记录，常这么做"], [b.fit, "装得下，只说明收得进"], [b.use, "找对、用对，是另一件事", BAD], [b.name, "长上下文退化"], [b.grad, "常是逐渐变差"], [b.only, "不能只看装不装得下"]]} />
      <Log x={12} y={17} w={30} rows={20} mark={11} o={during(t, 0.5, z)} />
      <Svg>
        <path d="M10 52H46" stroke={FG} strokeWidth={0.5} opacity={during(t, b.far, z)} />
      </Svg>
      <T x={54} y={52} size={2.4} o={during(t, b.far, z)}>
        窗口上限
      </T>
      <Box x={72} y={24} w={34} h={8} o={during(t, b.fit, z)} lines={["接口收得进"]} color={OK} />
      <Box x={72} y={36} w={34} h={8} o={during(t, b.use, z)} lines={["答得对不对？"]} color={BAD} />
      <Term x={72} y={46} word="长上下文退化" gloss="材料变多，回答变差" size={3} o={during(t, b.name, z)} />
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.others - 0.5 || t > b.how) return null
  const z = b.how - 0.6
  return (
    <>
      <Heads t={t} until={b.how} list={[[b.others, "别人测到了什么"], [b.mid, "埋在中间更容易错过", BAD], [b.ends, "开头和结尾往往好些"], [b.many, "18 个模型：越长成绩越低"], [b.unlike, "问题和目标句的意思有多接近？"], [b.distract, "一条相似句子也会让分数掉", BAD], [b.retest, "那批模型的结果，新模型要重测"], [b.open, "原因还没有定论"]]} />
      <Log x={12} y={17} w={30} rows={22} mark={t > b.ends ? 0 : t > b.mid ? 11 : 4} twin={t > b.distract ? 13 : undefined} o={during(t, b.others, z)} />
      <Box x={72} y={23} w={40} h={8} o={during(t, b.mid, b.many - 0.3)} title="Lost in the Middle" lines={["2023 年的研究"]} />
      <Box x={72} y={23} w={40} h={8} o={during(t, b.many, z)} title="Chroma 的报告" lines={["2025 年，18 个模型"]} />
      <Box x={72} y={35} w={40} h={9} o={during(t, b.unlike, z)} lines={["问题和目标句的意思相差越远", "记录变长时，成绩降得越快"]} color={HI} />
      <Box x={72} y={45} w={40} h={7} o={during(t, b.distract, z)} lines={[t > b.open ? "为什么：未定论" : t > b.retest ? "换了模型要重测" : "红色那条是干扰句"]} color={t > b.retest ? MUTED : BAD} />
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.how - 0.5 || t > b.find) return null
  const z = b.find - 0.6
  const bars = [
    { label: "只放必要的", rows: 1, at: b.how },
    { label: "加一些无关的", rows: 5, at: b.grow },
    { label: "再加长", rows: 10, at: b.grow + 0.5 },
    { label: "更长", rows: 17, at: b.grow + 1 },
  ]
  return (
    <>
      <Heads t={t} until={b.find} list={[[b.how, "自己的应用有没有问题？"], [b.bare, "只放必要的内容，先多问几次"], [b.grow, "一档一档加长，每档多问几次"], [b.same, "要用的内容不变，只变其余"], [b.luck, "只问一次，对错可能碰巧"], [b.blame, "比较各档答对的比例"], [b.task, "任务分开看"], [b.absent, "一次没看到下降，不等于没有"]]} />
      {bars.map((bar, i) => (
        <React.Fragment key={bar.label}>
          <Log x={10 + i * 22} y={17} w={17} rows={bar.rows} mark={0} o={during(t, bar.at, z)} />
          <T x={18 + i * 22} y={48} size={2.4} o={during(t, bar.at, z)}>
            {bar.label}
          </T>
        </React.Fragment>
      ))}
      <Box x={50} y={53} w={44} h={4.8} o={during(t, b.task, z)} lines={["一种任务稳，另一种未必"]} color={HI} />
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.find - 0.5) return null
  return (
    <>
      <Heads t={t} list={[[b.find, LAB_TITLE]]} />
      <Box x={27} y={25} w={36} h={11} o={during(t, b.find - 0.2)} title={QUESTIONS[0]} lines={["钥匙放在哪"]} color={HI} />
      <Box x={73} y={25} w={36} h={11} o={during(t, b.sum - 0.2)} title={QUESTIONS[1]} lines={["还有几个托盘没还"]} color={HI} />
      <Box x={50} y={39} w={46} h={7} o={during(t, b.bet - 0.2)} lines={["押：从哪一档开始答错"]} />
      <Box x={50} y={49} w={46} h={7} o={during(t, b.see - 0.2)} lines={["交卷后看录下的回答"]} />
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

export const film: LessonFilmDef = { title: "长上下文为什么会退化", audio, timing, poster: timing.beats.distract + 1, Stage, chapters: CHAPTERS }

export default function ContextRotFilm() {
  return <LessonFilm film={film} />
}
