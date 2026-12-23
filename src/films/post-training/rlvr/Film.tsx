import { Fragment } from "react"
import { RULES, RULE_IDS, batchWeights, reward } from "@/widgets/post-training/rlvr-core"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 可验证的奖励, five chapters. One thing carries the film: a question, the model's answers to it, and a program
 * that stamps each one. The film never shows what any of the lab's three rules trains: that is the reader's run.
 * The four answers shown are hand-written to explain scoring (示意).
 *
 * 1 对错能自动查    a sum and a program, checked against the answer / the tests → 可验证奖励.
 * 2 按对错调概率    four tries at one question → stamped 1 / 0 → the good rise, the others sink → 策略梯度.
 * 3 训出推理模型    the paper's three choices, one line each.
 * 4 分数不等于目的  the program sees only its own checks → a checker rewritten to always pass → 奖励黑客.
 * 5 你来定规则      the lab in miniature: three rules, play the model first, then two curves.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const GOOD = trace.good
const BAD = trace.error

const question = [3, 4] as const
const [left, right] = question
const attempts = ["7", "8", "7", "34"]
const scores = attempts.map((answer) => reward(RULES.both, question, `${left}+${right}=${answer}`))
const { weights } = batchWeights(scores)
export const TRIES = attempts.map((text, i) => ({ text, ok: scores[i] === 1, score: scores[i], weight: weights[i] }))

function Box({ x, y, w, h, o = 1, color = "var(--border)" }: { x: number; y: number; w: number; h: number; o?: number; color?: string }) {
  if (o <= 0.01) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.4} fill="none" stroke={color} strokeWidth={0.4} opacity={o} />
    </Svg>
  )
}

function ChapterOne({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={11} size={3.6} o={enter(t, b.task)}>
        对不对，程序能查
      </T>
      <Box x={24} y={24} w={30} h={9} o={enter(t, b.sum)} />
      <T x={24} y={24} size={3.6} o={enter(t, b.sum)}>
        {left} + {right} = ?
      </T>
      <Box x={68} y={24} w={40} h={9} o={enter(t, b.cmp)} color={trace.weights} />
      <T x={68} y={24} size={3} o={enter(t, b.cmp)}>
        程序：最后的数是 {left + right} 吗
      </T>
      <Box x={24} y={37} w={30} h={9} o={enter(t, b.b_code)} />
      <T x={24} y={37} size={3.2} o={enter(t, b.b_code)}>
        一段代码
      </T>
      <Box x={68} y={37} w={40} h={9} o={enter(t, b.test)} color={trace.weights} />
      <T x={68} y={37} size={3} o={enter(t, b.test)}>
        程序：测试过了吗
      </T>
      <T x={50} y={48} size={3} color={MUTED} o={span(t, b.b_poem, b.term - 0.4)}>
        诗好不好：没有现成的检查程序
      </T>
      <Term x={50} y={49} word="可验证奖励" gloss="程序查出对错，当作奖励" o={enter(t, b.term - 0.3)} />
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  const move = still ? (t >= b.up ? 1 : 0) : easeInOut(enter(t, b.up, 0.9))
  return (
    <>
      <T x={50} y={11} size={3.4} o={enter(t, b.many - 0.5)}>
        题目 {left} + {right}，模型试了 {TRIES.length} 次（示意）
      </T>
      {TRIES.map((r, i) => {
        const x = 20 + i * 20
        const y = 30 - Math.sign(r.weight) * 5.5 * move
        const judged = enter(t, (r.ok ? b.one : b.b_zero) + i * 0.1)
        return (
          <Fragment key={i}>
            <Box x={x} y={y} w={13} h={8} o={enter(t, b.many + i * 0.2)} color={judged > 0.5 ? (r.ok ? GOOD : BAD) : "var(--border)"} />
            <T x={x} y={y} size={3.6} o={enter(t, b.many + i * 0.2)}>
              {r.text}
            </T>
            <T x={x + 8.5} y={y} size={3} color={r.ok ? GOOD : BAD} o={judged}>
              {r.score}
            </T>
          </Fragment>
        )
      })}
      <T x={50} y={44.5} size={3} color={GOOD} o={enter(t, b.up)}>
        高于批平均分，往更可能的方向推 ↑
      </T>
      <T x={50} y={49} size={3} color={BAD} o={enter(t, b.down)}>
        低于批平均分，往反方向推 ↓
      </T>
      <T x={50} y={17} size={2.8} color={MUTED} o={span(t, b.hide, b.batch - 0.3)}>
        这一步只给分，不给标准答案
      </T>
      <T x={50} y={17} size={2.8} o={enter(t, b.batch)}>
        整批合起来更新，同分就没有新奖励信号
      </T>
      <T x={50} y={54} size={3} o={enter(t, b.b_pg)}>
        策略梯度，打分的是程序
      </T>
    </>
  )
}

function ChapterThree({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={13} size={3.8} weight={600} o={enter(t, b.b_r1)}>
        DeepSeek-R1 的论文
      </T>
      <T x={50} y={21} size={3} color={MUTED} o={enter(t, b.reason)}>
        用可验证的奖励训练推理模型
      </T>
      <T x={50} y={30} size={3.2} o={enter(t, b.nosft)}>
        R1-Zero：不先做有监督微调
      </T>
      <T x={50} y={36} size={3.2} o={enter(t, b.direct)}>
        在基座模型上直接做强化学习
      </T>
      <T x={50} y={41} size={3} color={MUTED} o={enter(t, b.acc)}>
        查两样：答案对错、指定标签
      </T>
      <T x={50} y={46.5} size={3.2} o={enter(t, b.norm)}>
        R1-Zero 用规则，没用打分模型
      </T>
      <T x={50} y={52} size={3} color={BAD} o={enter(t, b.hack)}>
        理由之一：打分模型可能被钻空子
      </T>
    </>
  )
}

function ChapterFour({ t, b, still }: StageProps) {
  const swap = still ? (t >= b.true ? 1 : 0) : easeInOut(enter(t, b.true, 0.8))
  return (
    <>
      <T x={50} y={12} size={3.6} o={enter(t, b.only)}>
        程序只查它查的那几样
      </T>
      <T x={30} y={22} size={3.4} color={trace.loss} o={span(t, b.score, b.study - 0.2)}>
        分数高
      </T>
      <T x={50} y={22} size={3.4} color={MUTED} o={span(t, b.done, b.study - 0.2)}>
        ≠
      </T>
      <T x={70} y={22} size={3.4} color={GOOD} o={span(t, b.done, b.study - 0.2)}>
        事情做好
      </T>
      <T x={50} y={29} size={3} color={MUTED} o={span(t, b.nomind, b.study - 0.2)}>
        怎么过的检查，它不管
      </T>
      <T x={50} y={22} size={3} color={MUTED} o={enter(t, b.study)}>
        研究记录到的一例
      </T>
      <Box x={50} y={33} w={52} h={12} o={enter(t, b.study)} color={t >= b.true ? BAD : "var(--border)"} />
      <T x={50} y={lerp(33, 30.5, swap)} size={3} o={enter(t, b.study)}>
        {swap > 0.5 ? "检查函数（被模型改写）" : "检查函数：逐条核对结果"}
      </T>
      <T x={50} y={36} size={3.2} color={BAD} o={swap}>
        永远返回「通过」
      </T>
      <T x={50} y={44} size={3} o={span(t, b.passed, b.rh - 0.3)}>
        检查过了，事没做
      </T>
      <Term x={50} y={48} word="奖励黑客" gloss="钻规则空子拿高分，却没把事做好" o={enter(t, b.rh)} />
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={12} size={3.6} weight={600} o={enter(t, b.you)}>
        你当奖励设计师
      </T>
      {RULE_IDS.map((id, i) => (
        <Fragment key={id}>
          <Box x={20 + i * 30} y={22} w={26} h={8} o={enter(t, b.three + i * 0.2)} />
          <T x={20 + i * 30} y={22} size={3} o={enter(t, b.three + i * 0.2)}>
            {RULES[id].label}
          </T>
        </Fragment>
      ))}
      <T x={50} y={28.5} size={2.8} color={MUTED} o={enter(t, b.start)}>
        都从同一个起点模型练起
      </T>
      <T x={32} y={34} size={3.2} o={enter(t, b.act)}>
        ① 自己当模型
      </T>
      <T x={68} y={34} size={3.2} color={MUTED} o={enter(t, b.cheap)}>
        找最省事的拿分办法
      </T>
      <T x={32} y={43} size={3.2} o={enter(t, b.rec)}>
        ② 看训练记录
      </T>
      <T x={50} y={52} size={3} o={enter(t, b.bet)}>
        先猜：每套规则训出什么样
      </T>
      <T x={68} y={41} size={3.2} color={trace.loss} o={enter(t, b.m1)}>
        给分率（实线）
      </T>
      <T x={68} y={47} size={3.2} color={GOOD} o={enter(t, b.m2)}>
        真做对（虚线）
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.many - 0.5 && <ChapterOne {...props} />}
      {t >= b.many - 0.5 && t < b.r1 && <ChapterTwo {...props} />}
      {t >= b.r1 && t < b.only && <ChapterThree {...props} />}
      {t >= b.only && t < b.you && <ChapterFour {...props} />}
      {t >= b.you && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "可验证的奖励",
  audio,
  timing,
  poster: timing.beats.one + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function RlvrFilm() {
  return <LessonFilm film={film} />
}
