import { REQUESTS } from "@/widgets/post-training/character-cases"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 模型的性格与规矩, five chapters. One thing carries the film: what stands between a request and the reply, built up
 * layer by layer: training, then the text put in front at deployment. No recorded answer and no result of the two
 * places appears: those are the reader's guess and bet. The two sample replies of the opening are hand-written (示意).
 *
 * 1 风格从哪来        one question, a one-line reply and a cautious one.
 * 2 训练定默认        the model box: data → default; a written document beside it → critique and revise.
 * 3 部署时的系统提示  a strip of text slides in front of the conversation; the box stays; two replies; the order.
 * 4 拒答的分寸        a scale between too loose and too tight.
 * 5 看记录            the lab in miniature.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"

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
      <T x={50} y={13} size={3.6} o={enter(t, b.sameq)}>
        「喝咖啡影响睡眠吗？」
      </T>
      <Box x={27} y={29} w={38} h={12} o={enter(t, b.oneline)} />
      <T x={27} y={29} size={3} o={enter(t, b.oneline)}>
        会。睡前几小时别喝。
      </T>
      <Box x={73} y={29} w={38} h={16} o={enter(t, b.caveats)} />
      <T x={73} y={25} size={2.8} o={enter(t, b.caveats)}>
        先说几点要注意：
      </T>
      <T x={73} y={30} size={2.8} color={MUTED} o={enter(t, b.caveats)}>
        因人而异；看喝多少；
      </T>
      <T x={73} y={34} size={2.8} color={MUTED} o={enter(t, b.caveats)}>
        看几点喝……
      </T>
      <T x={50} y={43} size={2.6} color={MUTED} o={enter(t, b.caveats)}>
        两段都是示意
      </T>
      <T x={50} y={50} size={3.4} o={enter(t, b.where)}>
        风格和分寸从哪来？
      </T>
    </>
  )
}

function ChapterTwo({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={10} size={3.4} weight={600} o={enter(t, b.first)}>
        第一层：训练
      </T>
      <Box x={20} y={21} w={28} h={8} o={enter(t, b.demo)} />
      <T x={20} y={21} size={3} o={enter(t, b.demo)}>
        示范 + 偏好
      </T>
      <Svg>
        <path d="M35 21H44M42 19.4L44 21L42 22.6" fill="none" stroke={MUTED} strokeWidth={0.35} opacity={enter(t, b.default - 0.4)} />
      </Svg>
      <Box x={60} y={21} w={28} h={10} o={enter(t, b.first)} color={trace.weights} />
      <T x={60} y={19.5} size={3} color={trace.weights} o={enter(t, b.first)}>
        模型
      </T>
      <T x={60} y={23.5} size={2.6} o={enter(t, b.default)}>
        默认的样子
      </T>
      <T x={28} y={33} size={3} o={enter(t, b.oai)}>
        OpenAI 模型规范
      </T>
      <T x={72} y={33} size={3} o={enter(t, b.ant)}>
        Anthropic 章程
      </T>
      <T x={50} y={39} size={2.8} color={MUTED} o={enter(t, b.guide)}>
        用来指导训练
      </T>
      <T x={50} y={45} size={3} o={span(t, b.rules, b.paper - 0.3)}>
        照原则批改自己的回答 → 再训练
      </T>
      <T x={50} y={45} size={3} o={span(t, b.paper, b.aim - 0.3)}>
        无害性由模型判，有用性由人判
      </T>
      <T x={50} y={50} size={3} color={trace.error} o={enter(t, b.aim)}>
        写下的是目标，不保证处处做到
      </T>
    </>
  )
}

function ChapterThree({ t, b, still }: StageProps) {
  const slide = still ? (t >= b.front ? 1 : 0) : easeInOut(enter(t, b.front - 0.4, 0.9))
  return (
    <>
      <T x={50} y={10} size={3.4} weight={600} o={enter(t, b.second)}>
        第二层：系统提示
      </T>
      <Box x={lerp(17, 24, slide)} y={21} w={26} h={8} o={enter(t, b.sys)} color={trace.data} />
      <T x={lerp(17, 24, slide)} y={21} size={3} color={trace.data} o={enter(t, b.sys)}>
        系统提示
      </T>
      <Box x={55} y={21} w={28} h={8} o={enter(t, b.front - 0.6)} />
      <T x={55} y={21} size={3} o={enter(t, b.front - 0.6)}>
        用户的话
      </T>
      <Box x={84} y={21} w={18} h={10} o={enter(t, b.front)} color={trace.weights} />
      <T x={84} y={21} size={3} color={trace.weights} o={enter(t, b.front)}>
        模型
      </T>
      <T x={84} y={30} size={2.6} color={MUTED} o={enter(t, b.noweight)}>
        参数不变
      </T>
      <T x={50} y={38} size={3} o={span(t, b.swap, b.product - 0.3)}>
        换一段系统提示
      </T>
      <T x={50} y={43.5} size={3} o={span(t, b.differ, b.product - 0.3)}>
        语气和能做的事可以不一样
      </T>
      <T x={50} y={40} size={3.2} o={enter(t, b.product)}>
        看到的样子 = 训练 + 系统提示
      </T>
      <T x={50} y={52} size={2.8} color={MUTED} o={enter(t, b.rank)}>
        要求冲突时：规范里排了先后
      </T>
      <T x={50} y={46} size={2.8} color={MUTED} o={enter(t, b.devs)}>
        开发者的指令，一般在用户的要求前面
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={11} size={3.6} o={enter(t, b.no)}>
        拒答也是训练和指示出来的
      </T>
      <Svg>
        <path d="M14 27H86" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.no + 0.6)} />
        <circle cx={50} cy={27} r={1.6} fill={trace.data} opacity={enter(t, b.line)} />
      </Svg>
      <T x={18} y={21} size={3} color={trace.error} o={enter(t, b.loose)}>
        拒得太少
      </T>
      <T x={18} y={33} size={2.6} color={MUTED} o={enter(t, b.loose)}>
        可能帮人做坏事
      </T>
      <T x={82} y={21} size={3} color={trace.error} o={enter(t, b.tight)}>
        拒得太多
      </T>
      <T x={82} y={33} size={2.6} color={MUTED} o={enter(t, b.tight)}>
        正当问题没人答
      </T>
      <T x={50} y={21} size={3} o={enter(t, b.line)}>
        分寸
      </T>
      <T x={82} y={38} size={2.6} color={MUTED} o={enter(t, b.extra)}>
        提醒说教太多也算
      </T>
      <T x={50} y={43} size={3} o={enter(t, b.intent)}>
        难处：意图常常看不清
      </T>
      <Term x={50} y={50} word="谁来定分寸" gloss="各家做法不同，还有争论" o={span(t, b.who, timing.duration)} />
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={13} size={3.6} weight={600} o={enter(t, b.blind)}>
        ① 盲猜
      </T>
      <T x={50} y={21} size={3} o={enter(t, b.which)}>
        这段回答配的是哪个系统提示？
      </T>
      <T x={50} y={33} size={3.6} weight={600} o={enter(t, b.mild)}>
        ② {REQUESTS.length} 个不同的请求
      </T>
      <Box x={32} y={42} w={26} h={8} o={enter(t, b.places)} />
      <T x={32} y={42} size={3} o={enter(t, b.places)}>
        场合一
      </T>
      <Box x={68} y={42} w={26} h={8} o={enter(t, b.places + 0.2)} />
      <T x={68} y={42} size={3} o={enter(t, b.places + 0.2)}>
        场合二
      </T>
      <T x={50} y={51} size={3} color={MUTED} o={enter(t, b.changed)}>
        哪些变了，哪些没变
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.first - 0.4 && <ChapterOne {...props} />}
      {t >= b.first - 0.4 && t < b.second - 0.4 && <ChapterTwo {...props} />}
      {t >= b.second - 0.4 && t < b.no - 0.4 && <ChapterThree {...props} />}
      {t >= b.no - 0.4 && t < b.blind - 0.4 && <ChapterFour {...props} />}
      {t >= b.blind - 0.4 && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "模型的性格与规矩",
  audio,
  timing,
  poster: timing.beats.noweight + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function CharacterFilm() {
  return <LessonFilm film={film} />
}
