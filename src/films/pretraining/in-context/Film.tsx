import { trace } from "@/lab/colors"
import { KEYS, VALUES, makeRound } from "@/widgets/pretraining/in-context-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, spring, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 上下文学习, five chapters. One thing carries the film: the input box the model reads, with the parameter block
 * beside it. Examples go into the box; the block never changes.
 *
 * 1 给几个例子它就会了      two English–French pairs and a third word type into the box → the answer comes out (示意) → GPT-3.
 * 2 上下文学习              the box is named → the parameter block beside it: no gradient, no update → training vs use.
 * 3 一切都在输入里          the box empties for the next call (examples gone) → a program carries history back → 还在争论.
 * 4 练出这种本事的小模型    a code of six pairs → it is dealt afresh for every question (three rounds) → only the examples.
 * 5 接下来动手做什么        the lab in miniature, no probabilities shown → the weights to compare → the bet.
 *
 * The film never says how the model does on a key the examples never showed: that is the reader's bet.
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"

/** The three codes shown in chapter 4: seeds the lab never reaches, so the film gives away none of its answers. */
export const FILM_NUMBERS = { keys: KEYS.length, values: VALUES.length, codes: [501, 502, 503].map((s) => makeRound(s).code) }

const PAIRS = [
  ["sea", "mer"],
  ["bread", "pain"],
]

function Box({ x, y, w, h, o, color = "var(--input)" }: { x: number; y: number; w: number; h: number; o: number; color?: string }) {
  if (o <= 0.01) return null
  return (
    <Svg>
      <rect x={x} y={y} width={w} height={h} rx={1.4} fill="none" stroke={color} strokeWidth={0.3} opacity={o} />
    </Svg>
  )
}

/** The parameter block: the same squares every time it is drawn. */
function Weights({ x, y, o }: { x: number; y: number; o: number }) {
  if (o <= 0.01) return null
  return (
    <Svg>
      <g opacity={o}>
        {Array.from({ length: 36 }, (_, i) => (
          <rect key={i} x={x + (i % 6) * 2.4} y={y + Math.floor(i / 6) * 2.4} width={2.1} height={2.1} rx={0.3} fill={trace.weights} opacity={0.2 + 0.7 * (((i * 53 + 7) % 37) / 37)} />
        ))}
      </g>
    </Svg>
  )
}

function ChapterOneTwo({ t, b }: StageProps) {
  const o = span(t, b.hook, b.read - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const w = enter(t, b.noupd, 0.5) * o
  return (
    <>
      <Box x={12} y={14} w={38} h={28} o={enter(t, b.ex) * o} />
      <T x={31} y={11} size={2.6} color={MUTED} o={enter(t, b.ex) * o}>
        这一次的输入
      </T>
      {PAIRS.map(([en, fr], i) => (
        <T key={en} x={31} y={20 + i * 6} size={3.6} o={enter(t, b.two + i * 0.3) * o}>
          {en} → {fr}
        </T>
      ))}
      <T x={31} y={32} size={3.6} weight={600} o={enter(t, b.third) * o}>
        cheese → ？
      </T>
      <T x={31} y={38} size={2.4} color={FAINT} o={enter(t, b.third) * o}>
        示意
      </T>
      <T x={66} y={16} size={2.8} color={MUTED} o={enter(t, b.written) * (1 - enter(t, b.gpt - 0.2, 0.3)) * o}>
        例子就写在输入里
      </T>
      <T x={66} y={24} size={3.4} o={enter(t, b.next) * (1 - enter(t, b.gpt, 0.3)) * o}>
        接着写下一个
      </T>
      <T x={73} y={22} size={3.2} weight={600} o={enter(t, b.g) * (1 - enter(t, b.what - 0.2, 0.3)) * o}>
        GPT-3 论文，2020
      </T>
      <T x={73} y={28} size={2.6} color={MUTED} o={enter(t, b.g) * (1 - enter(t, b.what - 0.2, 0.3)) * o}>
        系统测了这种做法
      </T>
      <Term x={31} y={48} word="上下文学习" gloss="任务和例子都写在输入里" o={enter(t, b.name) * o} size={4} />
      <Weights x={64} y={16} o={w} />
      <T x={71} y={35} size={2.8} o={w}>
        {t >= b.one2 ? "参数：前后同一份" : "参数"}
      </T>
      <T x={71} y={41} size={2.8} o={enter(t, b.grad) * o}>
        没有梯度
      </T>
      <T x={71} y={46} size={2.8} weight={600} o={enter(t, b.upd) * o}>
        没有参数更新
      </T>
      <T x={71} y={12} size={2.6} color={MUTED} o={enter(t, b.train) * o}>
        训练：改参数
      </T>
      <T x={72} y={53} size={2.8} color={MUTED} o={enter(t, b.swap) * o}>
        这里：参数原样，只换输入
      </T>
    </>
  )
}

function ChapterThree({ t, b }: StageProps) {
  const o = span(t, b.read, b.toy - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const next = enter(t, b.gone, 0.4)
  const back = span(t, b.save, b.why - 0.2, 0.4, 0.3)
  return (
    <>
      <Box x={10} y={15} w={34} h={24} o={o * (1 - enter(t, b.why, 0.4))} />
      <T x={27} y={11} size={2.6} color={MUTED} o={o * (1 - enter(t, b.why, 0.4))}>
        当前输入
      </T>
      {PAIRS.map(([en, fr], i) => (
        <T key={en} x={27} y={21 + i * 6} size={3.4} o={enter(t, b.each + i * 0.2) * (1 - next) * o}>
          {en} → {fr}
        </T>
      ))}
      <T x={27} y={27} size={3.2} color={MUTED} o={next * (1 - enter(t, b.put, 0.4)) * o}>
        下一次：例子没带上
      </T>
      {PAIRS.map(([en, fr], i) => (
        <T key={en} x={27} y={21 + i * 6} size={3.4} o={enter(t, b.put + i * 0.2) * back}>
          {en} → {fr}
        </T>
      ))}
      <T x={68} y={24} size={3} o={enter(t, b.cur) * (1 - enter(t, b.gone - 0.2, 0.3)) * o}>
        只看这里面的内容
      </T>
      <T x={68} y={24} size={3.2} weight={600} color={trace.error} o={enter(t, b.gone + 0.3) * (1 - enter(t, b.store - 0.2, 0.3)) * o}>
        就用不上了
      </T>
      <Box x={55} y={18} w={28} h={14} o={back} />
      <T x={69} y={22.5} size={2.8} o={enter(t, b.save) * back}>
        产品的程序
      </T>
      <T x={69} y={27.5} size={2.6} color={MUTED} o={enter(t, b.save + 0.3) * back}>
        存着历史对话
      </T>
      <Svg>
        <path d="M55 36L45 30M45 30L48.4 30.4M45 30L46.6 33" fill="none" stroke={MUTED} strokeWidth={0.35} opacity={enter(t, b.put) * back} />
      </Svg>
      <T x={69} y={37} size={2.8} o={enter(t, b.put) * back}>
        放进输入
      </T>
      <T x={50} y={47} size={2.8} color={MUTED} o={enter(t, b.again3) * (1 - enter(t, b.why - 0.2, 0.3)) * o}>
        新对话：把例子再放进去
      </T>
      <T x={50} y={47} size={3.2} o={enter(t, b.why) * o}>
        为什么几个例子就够
      </T>
      <T x={50} y={52} size={3.6} weight={600} o={enter(t, b.open) * o} scale={lerp(0.9, 1, spring(t, b.open))}>
        研究者还在争论
      </T>
    </>
  )
}

function Code({ x, y, code, o }: { x: number; y: number; code: number[]; o: number }) {
  if (o <= 0.01) return null
  return (
    <>
      {KEYS.map((k, i) => (
        <T key={k} x={x + i * 8} y={y} size={3.2} o={o}>
          {k}
        </T>
      ))}
      {code.map((v, i) => (
        <T key={i} x={x + i * 8} y={y + 6} size={3.2} weight={600} o={o}>
          {VALUES[v]}
        </T>
      ))}
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  const o = span(t, b.toy, b.lab - 0.2, 0.4, 0.3)
  if (o <= 0.01) return null
  const [a, c, d] = FILM_NUMBERS.codes
  const second = enter(t, b.every, 0.3)
  const third = enter(t, b.nomem, 0.3)
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.tiny) * o}>
        一个很小的模型，专门读暗号
      </T>
      <T x={50} y={16} size={2.4} color={MUTED} o={enter(t, b.two2) * o}>
        2 层，宽 48 的小 Transformer
      </T>
      <T x={14} y={22} size={2.6} color={MUTED} o={enter(t, b.code) * o}>
        暗号
      </T>
      <Code x={30} y={20} code={a} o={enter(t, b.six) * (1 - second) * o} />
      <Code x={30} y={20} code={c} o={second * (1 - third) * o} />
      <Code x={30} y={20} code={d} o={third * o} />
      <T x={50} y={34} size={2.8} color={MUTED} o={enter(t, b.one) * (1 - second) * o}>
        一一对应
      </T>
      <T x={50} y={34} size={2.8} color={MUTED} o={second * o}>
        下一题，换一套
      </T>
      <T x={50} y={42} size={3} o={enter(t, b.nomem) * o}>
        记住上一题，也推不出这一题
      </T>
      <T x={50} y={49} size={3.4} weight={600} o={enter(t, b.only) * (1 - enter(t, b.live - 0.2, 0.3)) * o}>
        要靠这一题的例子
      </T>
      <T x={50} y={49} size={3.4} weight={600} o={enter(t, b.live) * o}>
        考的是现场读懂规则
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  const o = enter(t, b.lab, 0.4)
  const r = makeRound(1)
  return (
    <>
      <T x={50} y={10} size={3.4} weight={600} o={enter(t, b.you) * o}>
        你和小模型一起读
      </T>
      {r.examples.slice(0, 2).map((p, i) => (
        <T key={i} x={30} y={20 + i * 6} size={3.4} o={enter(t, b.you + i * 0.2) * o}>
          {KEYS[p.key]} → {VALUES[p.value]}
        </T>
      ))}
      <T x={30} y={34} size={3.6} weight={600} o={enter(t, b.guess) * o}>
        {KEYS[r.query]} → ？
      </T>
      <T x={68} y={20} size={2.8} o={enter(t, b.add) * o}>
        再给一个例子
      </T>
      <T x={68} y={27} size={2.8} o={enter(t, b.bar) * o}>
        六种颜色各占多少概率
      </T>
      <Weights x={61} y={32} o={enter(t, b.cmp) * o} />
      <T x={68} y={49} size={2.8} o={enter(t, b.cmp) * o}>
        逐个对比权重
      </T>
      <T x={50} y={52} size={2.6} color={MUTED} o={enter(t, b.quick) * (1 - enter(t, b.bet, 0.3)) * o}>
        玩错了，换一局
      </T>
      <Term x={30} y={45} word="先押一个" gloss="看完片子，在下面的题里选" o={enter(t, b.pre) * o} size={3.6} />
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.read + 0.4 && <ChapterOneTwo {...props} />}
      {t >= b.read - 0.2 && t < b.toy + 0.4 && <ChapterThree {...props} />}
      {t >= b.toy - 0.2 && t < b.lab + 0.4 && <ChapterFour {...props} />}
      {t >= b.lab - 0.2 && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "训练出来了什么",
  audio,
  timing,
  poster: timing.beats.third + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function InContextFilm() {
  return <LessonFilm film={film} />
}
