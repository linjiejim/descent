import { trace } from "@/lab/colors"
import { TOP_HAN } from "@/widgets/post-training/distillation-core"
import numbers from "@/widgets/post-training/distillation-numbers.json"
import { softmaxVec } from "@/engine"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 蒸馏, five chapters. One thing carries the film: a row of bars, one per candidate next character. A textbook
 * shows one full bar; a teacher shows them all; temperature flattens them; several teachers average them. The bars
 * are 示意 (made-up logits put through the engine's softmax); the film gives no result of the students: that is the
 * reader's bet.
 *
 * 1 大模型教小模型   a big box and a small box, an arrow → 蒸馏, 老师, 学生.
 * 2 硬标签和软标签   one full bar → the teacher's bars → the paper's example, car, truck, carrot.
 * 3 温度            the bars at T = 1 → divided by a temperature → back to 1.
 * 4 几个专家合成一个 two teachers' bars → their mean → averaging weights → generated data.
 * 5 动手当一回学生   the lab in miniature.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const WORDS = ["日", "月", "山", "风", "树"]
/** made-up scores, only to draw a shape */
const LOGITS = [4.2, 3.0, 2.0, 0.6, -0.4]
const OTHER = [2.6, 4.0, 1.0, 2.2, -0.4]
export const HOT = 2.5
export const probsAt = (logits: number[], t: number) => Array.from(softmaxVec(logits.map((v) => v / t)))

/** For the tests. */
export const FILM_NUMBERS = { rounds: numbers.rounds.length, hot: probsAt(LOGITS, HOT), one: probsAt(LOGITS, 1) }

/** Bars for the candidates, left edge x, baseline y, full height h. */
function Bars({ x, y, h, p, color, o = 1, step = 6, labels = true }: { x: number; y: number; h: number; p: number[]; color: string; o?: number; step?: number; labels?: boolean }) {
  if (o <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={o}>
          {p.map((v, i) => (
            <rect key={i} x={x + i * step} y={y - Math.max(0.2, v * h)} width={step * 0.65} height={Math.max(0.2, v * h)} fill={color} />
          ))}
        </g>
      </Svg>
      {labels &&
        WORDS.map((w, i) => (
          <T key={w} x={x + i * step + step * 0.32} y={y + 2.8} size={2.8} o={o}>
            {w}
          </T>
        ))}
    </>
  )
}

function ChapterOne({ t, b }: StageProps) {
  return (
    <>
      <Svg>
        <rect x={10} y={16} width={32} height={24} rx={2} fill="none" stroke={trace.weights} strokeWidth={0.5} opacity={enter(t, b.big - 0.5)} />
        <rect x={66} y={23} width={16} height={11} rx={1.5} fill="none" stroke={trace.data} strokeWidth={0.5} opacity={enter(t, b.small)} />
        <path d="M45 28H62M59 25.5L62 28L59 30.5" fill="none" stroke={MUTED} strokeWidth={0.5} opacity={enter(t, b.learn)} />
      </Svg>
      <T x={26} y={28} size={4} o={enter(t, b.big - 0.5)}>
        大模型
      </T>
      <T x={74} y={28.5} size={3} o={enter(t, b.small)}>
        小模型
      </T>
      <T x={26} y={45} size={3} color={MUTED} o={span(t, b.cost, b.term - 0.3)}>
        又大又贵
      </T>
      <Term x={53} y={8.5} word="蒸馏" gloss="小模型学大模型的输出" o={enter(t, b.term)} />
      <T x={26} y={45} size={3.6} color={trace.weights} weight={600} o={enter(t, b.tea)}>
        老师
      </T>
      <T x={74} y={41} size={3.6} color={trace.data} weight={600} o={enter(t, b.stu)}>
        学生
      </T>
      <T x={50} y={52} size={3} o={enter(t, b.still)}>
        学生练的仍是猜下一个 token，对照的目标换了
      </T>
    </>
  )
}

function ChapterTwo({ t, b }: StageProps) {
  const bmw = span(t, b.car - 0.3, b.temp, 0.4, 0.3)
  const bars = 1 - enter(t, b.car - 0.5, 0.3)
  return (
    <>
      <T x={28} y={12} size={3} o={enter(t, b.one - 1) * bars}>
        课本
      </T>
      <Bars x={14} y={40} h={24} p={[1, 0, 0, 0, 0]} color={trace.loss} o={enter(t, b.one) * bars} />
      <Term x={28} y={49} word="硬标签" o={enter(t, b.hl) * bars} size={3.6} />
      <T x={72} y={12} size={3} o={enter(t, b.each) * bars}>
        老师（示意）
      </T>
      <Bars x={58} y={40} h={24} p={FILM_NUMBERS.one} color={trace.data} o={enter(t, b.p) * bars} />
      <Term x={72} y={49} word="软标签" o={enter(t, b.sl) * bars} size={3.6} />
      <T x={50} y={53} size={2.8} color={MUTED} o={span(t, b.sun, b.car - 0.6)}>
        课本说是「日」，老师还觉得「月」也像话（示意）
      </T>
      {bmw > 0.01 && (
        <>
          <T x={50} y={12} size={2.8} color={MUTED} o={bmw}>
            论文的例子：把一张宝马的图认错
          </T>
          <T x={20} y={27} size={5} o={enter(t, b.car) * bmw}>
            宝马
          </T>
          <T x={52} y={21} size={3.6} o={enter(t, b.truck) * bmw}>
            垃圾车：很少见
          </T>
          <T x={56} y={34} size={3.6} o={enter(t, b.carrot) * bmw}>
            胡萝卜：更少见得多
          </T>
          <T x={50} y={47} size={3.8} weight={600} o={enter(t, b.know) * bmw} scale={lerp(0.9, 1, spring(t, b.know))}>
            错法之间的差别，也是知识
          </T>
        </>
      )}
    </>
  )
}

function ChapterThree({ t, b, still }: StageProps) {
  const heat = still ? (t >= b.t ? 1 : 0) : easeInOut(enter(t, b.flat - 1, 1.2))
  const temp = lerp(1, HOT, heat)
  return (
    <>
      <Bars x={35} y={38} h={26} p={probsAt(LOGITS, temp)} color={trace.data} />
      <T x={50} y={10} size={3.4} o={span(t, b.sure, b.t - 0.2)}>
        太自信：小概率挤在零附近
      </T>
      <T x={50} y={10} size={3.6} weight={600} o={enter(t, b.t)} className="tabular">
        softmax(输出 / T)，T = {temp.toFixed(1)}
      </T>
      <T x={50} y={47} size={3} o={span(t, b.train, b.back - 0.2)}>
        学生训练时用同一个 T
      </T>
      <T x={50} y={47} size={3} o={enter(t, b.back)}>
        推理时 T 换回 1
      </T>
      <T x={50} y={52} size={2.5} color={MUTED}>
        （示意）
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  const first = 1 - enter(t, b.base - 0.4, 0.3)
  const second = span(t, b.base - 0.2, b.make - 0.4, 0.3, 0.3)
  const a = FILM_NUMBERS.one
  const c = probsAt(OTHER, 1)
  return (
    <>
      <Bars x={8} y={30} h={18} p={a} color={trace.weights} o={enter(t, b.exp) * first} step={5} />
      <Bars x={8} y={49} h={14} p={c} color={trace.weights} o={enter(t, b.exp + 0.4) * first} step={5} />
      <Svg>
        <path d="M40 33H55M52.5 31L55 33L52.5 35" fill="none" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.mean) * first} />
      </Svg>
      <Bars x={62} y={40} h={24} p={a.map((v, i) => (v + c[i]) / 2)} color={trace.data} o={enter(t, b.mean) * first} step={6} />
      <T x={76} y={12} size={3} o={enter(t, b.mean) * first}>
        概率取平均
      </T>
      {second > 0.01 && (
        <>
          <T x={50} y={14} size={3.2} o={second}>
            同一底子微调，结构也相同
          </T>
          {[0, 1, 2].map((i) => (
            <T key={i} x={22 + i * 14} y={28} size={3} color={trace.weights} o={second * enter(t, b.base + i * 0.2)}>
              参数 {i + 1}
            </T>
          ))}
          <T x={74} y={28} size={3.4} weight={600} color={trace.data} o={enter(t, b.w) * second}>
            → 试着平均
          </T>
          <T x={50} y={42} size={2.8} color={MUTED} o={enter(t, b.w + 0.3) * second}>
            合并后逐项测试
          </T>
        </>
      )}
      <T x={50} y={40} size={3.2} o={enter(t, b.pass - 0.4)}>
        老师的毛病也可能传给学生
      </T>
      <T x={50} y={47} size={3.2} o={enter(t, b.less)}>
        学生比老师小，能装下的有限
      </T>
      <T x={20} y={27} size={3.4} color={trace.weights} o={enter(t, b.make - 0.3)}>
        老师
      </T>
      <T x={50} y={27} size={3.4} o={enter(t, b.make)}>
        → 生成数据 →
      </T>
      <T x={80} y={27} size={3.4} color={trace.data} o={enter(t, b.make + 0.4)}>
        小模型微调
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={13} size={3.8} weight={600} o={enter(t, b.you)}>
        ① 你当学生：猜老师还看好哪个字
      </T>
      <T x={50} y={23} size={3} o={enter(t, b.see)}>看概率最高的 {TOP_HAN} 个汉字和 {numbers.rounds[0].options.length} 个选项</T>
      <T x={50} y={35} size={3.8} weight={600} o={enter(t, b.two)}>
        ② 两个学生，同样几联
      </T>
      <T x={32} y={42} size={3} color={trace.loss} o={enter(t, b.two)}>
        只看课本
      </T>
      <T x={68} y={42} size={3} color={trace.data} o={enter(t, b.with)}>
        看老师的概率
      </T>
      <T x={50} y={39} size={3.2} o={span(t, b.bet, b.two - 0.2)}>
        先押一个：谁的损失更低？
      </T>
      <T x={29} y={50} size={2.6} o={enter(t, b.loss)}>
        留出联句：{numbers.rows[0].runs[0].curve.length} 次里最低的损失
      </T>
      <T x={74} y={50} size={2.6} o={enter(t, b.copy)}>
        全部生成样本中的照抄比例
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.one - 1.2 && <ChapterOne {...props} />}
      {t >= b.one - 1.2 && t < b.sure - 0.6 && <ChapterTwo {...props} />}
      {t >= b.sure - 0.6 && t < b.exp - 0.4 && <ChapterThree {...props} />}
      {t >= b.exp - 0.4 && t < b.you - 0.3 && <ChapterFour {...props} />}
      {t >= b.you - 0.3 && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "蒸馏",
  audio,
  timing,
  poster: timing.beats.sl + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function DistillationFilm() {
  return <LessonFilm film={film} />
}
