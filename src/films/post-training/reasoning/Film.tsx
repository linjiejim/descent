import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 推理模型, five chapters. One thing carries the film: a row of tokens growing to the right, each new one able to
 * look back at all before it. The sum shown (17 × 24) is hand-written and is none of the lab's six questions.
 * The film shows none of the recorded answers: they are the reader's bet and the reader's case.
 *
 * 1 多写几步    one sum, two ways of asking → the written one is longer.
 * 2 为什么更准  a token at a time → the written result is read by the later ones → direct: few steps.
 * 3 推理模型    a long process, then the answer → trained with rewards → time and compute.
 * 4 过程能信吗  the process is generated text → a slipped-in hint, a reason that doesn't name it → the rates.
 * 5 看记录，找错处  the lab in miniature.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const GOOD = trace.good
const BAD = trace.error

/** For the tests: the hand-written sum and its two halves. */
export const SUM = { a: 17, b: 24, first: "17×20=340", second: "17×4=68", total: "408" }

/** A token in its box. */
function Tok({ x, y, w, text, o = 1, color = "var(--border)" }: { x: number; y: number; w: number; text: string; o?: number; color?: string }) {
  if (o <= 0.01) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - 3.6} width={w} height={7.2} rx={1.2} fill="none" stroke={color} strokeWidth={0.4} opacity={o} />
      </Svg>
      <T x={x} y={y} size={2.9} o={o}>
        {text}
      </T>
    </>
  )
}

/** An arc from (x1, y) back to an earlier box at x0. */
function Back({ x0, x1, y, o }: { x0: number; x1: number; y: number; o: number }) {
  if (o <= 0.01) return null
  return (
    <Svg>
      <path d={`M${x1} ${y - 3.8}Q${(x0 + x1) / 2} ${y - 13} ${x0} ${y - 3.8}`} fill="none" stroke={trace.data} strokeWidth={0.35} opacity={o} />
    </Svg>
  )
}

function ChapterOne({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={13} size={3.8} o={enter(t, b.sumq)}>
        {SUM.a} × {SUM.b} = ?
      </T>
      <T x={14} y={26} size={2.8} color={MUTED} o={enter(t, b.b_ways)}>
        直接报
      </T>
      <Tok x={32} y={26} w={11} text={SUM.total} o={enter(t, b.b_ways)} />
      <T x={14} y={40} size={2.8} color={MUTED} o={enter(t, b.steps1)}>
        先写过程
      </T>
      <Tok x={34} y={40} w={19} text={SUM.first} o={enter(t, b.steps1)} />
      <Tok x={53} y={40} w={15} text={SUM.second} o={enter(t, b.steps1 + 0.25)} />
      <Tok x={68} y={40} w={11} text={SUM.total} o={enter(t, b.steps1 + 0.5)} />
      <T x={50} y={19.5} size={2.8} color={MUTED} o={enter(t, b.onemodel)}>
        同一个模型，参数没变
      </T>
      <T x={50} y={50} size={3.2} color={GOOD} o={enter(t, b.acc)}>
        很多时候更准
      </T>
    </>
  )
}

function ChapterTwo({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={11} size={3.4} o={enter(t, b.onetok)}>
        一次只生成一个 token
      </T>
      <Tok x={14} y={32} w={16} text="17×24=?" o={enter(t, b.gen - 1.8)} />
      <Tok x={38} y={32} w={20} text={SUM.first} o={enter(t, b.gen - 1.4)} />
      <Tok x={60} y={32} w={16} text={SUM.second} o={enter(t, b.next - 0.6)} color={t >= b.mid ? trace.data : "var(--border)"} />
      <Tok x={82} y={32} w={11} text={SUM.total} o={enter(t, b.next)} color={t >= b.next ? GOOD : "var(--border)"} />
      <Back x0={14} x1={38} y={32} o={enter(t, b.input)} />
      <Back x0={38} x1={82} y={32} o={enter(t, b.next)} />
      <Back x0={60} x1={82} y={32} o={enter(t, b.next)} />
      <T x={50} y={17} size={3} color={trace.data} o={span(t, b.input, b.short - 0.3)}>
        写出来的，后面读得到
      </T>
      <T x={50} y={44} size={3} color={BAD} o={enter(t, b.squeeze)}>
        直接报：很少的几步里算完整道题
      </T>
      <T x={50} y={51} size={3} o={enter(t, b.compute)}>
        主流解释：多写几步 = 多算几步
      </T>
    </>
  )
}

function ChapterThree({ t, b }: StageProps) {
  const n = 12
  return (
    <>
      <Term x={50} y={11} word="推理模型" gloss="训练成先写一大段过程，再给答案" o={enter(t, b.term)} />
      {Array.from({ length: n }, (_, i) => (
        <Tok key={i} x={11 + i * 6.2} y={29} w={5.2} text="…" o={enter(t, b.long + i * 0.12)} />
      ))}
      <Tok x={90} y={29} w={9} text="答案" o={enter(t, b.long + n * 0.12 + 0.2)} color={GOOD} />
      <T x={50} y={39} size={3} color={MUTED} o={enter(t, b.rew)}>
        训练的一种办法：可验证奖励
      </T>
      <T x={50} y={46} size={3.2} color={trace.loss} o={enter(t, b.price)}>
        过程越长，时间和算力越多
      </T>
      <T x={50} y={52} size={3.2} o={enter(t, b.swapit)}>
        回答时多花计算，换准确
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={11} size={3.4} o={span(t, b.ask, b.slip - 0.3)}>
        写出来的过程 = 真实原因？
      </T>
      <T x={50} y={23} size={3} color={MUTED} o={span(t, b.alsotok, b.slip - 0.3)}>
        它也是逐个生成的文字
      </T>
      <T x={50} y={31} size={3} color={MUTED} o={span(t, b.notlog, b.slip - 0.3)}>
        不是内部计算的记录
      </T>
      <Tok x={22} y={18} w={28} text="题目 + 悄悄塞的提示" o={span(t, b.slip, b.research - 0.3)} color={BAD} />
      <Tok x={74} y={18} w={34} text="模型写的理由" o={span(t, b.see, b.research - 0.3)} />
      <T x={22} y={28} size={3} color={BAD} o={span(t, b.follow, b.research - 0.3)}>
        答案跟着提示走
      </T>
      <T x={74} y={28} size={3} color={MUTED} o={span(t, b.nomention, b.research - 0.3)}>
        只字不提提示
      </T>
      <T x={50} y={37} size={3} o={span(t, b.two, b.research - 0.3)}>
        一项研究：用了提示时，提到它的比例
      </T>
      <T x={50} y={44} size={3.4} weight={600} o={span(t, b.low, b.research - 0.3)}>
        Claude 3.7 Sonnet 25% · DeepSeek R1 39%
      </T>
      <T x={50} y={51} size={2.8} color={MUTED} o={span(t, b.toy, b.research - 0.3)}>
        设计出来的选择题测试，别处说不准
      </T>
      <T x={50} y={30} size={3.4} o={enter(t, b.research)}>
        过程能反映内部计算多少：还在研究
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={13} size={3.4} weight={600} o={enter(t, b.six)}>
        真实记录：6 道题，两种问法
      </T>
      <T x={50} y={21} size={3} color={MUTED} o={enter(t, b.four)}>
        每种问 4 次
      </T>
      <T x={50} y={31} size={3.2} o={enter(t, b.guess)}>
        ① 先猜：只报答案能对几次
      </T>
      <T x={50} y={41} size={3.2} o={enter(t, b.case)}>
        ② 破案：哪一步写错了
      </T>
      {Array.from({ length: 9 }, (_, i) => (
        <Svg key={i}>
          <rect x={23 + i * 6.2} y={46} width={4.6} height={4.6} rx={0.8} fill="none" stroke={MUTED} strokeWidth={0.3} opacity={enter(t, b.find + i * 0.08)} />
        </Svg>
      ))}
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.gen - 0.5 && <ChapterOne {...props} />}
      {t >= b.gen - 0.5 && t < b.term - 0.4 && <ChapterTwo {...props} />}
      {t >= b.term - 0.4 && t < b.ask - 0.4 && <ChapterThree {...props} />}
      {t >= b.ask - 0.4 && t < b.six && <ChapterFour {...props} />}
      {t >= b.six && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "推理模型",
  audio,
  timing,
  poster: timing.beats.next + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function ReasoningFilm() {
  return <LessonFilm film={film} />
}
