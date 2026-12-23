import { trace } from "@/lab/colors"
import n from "@/widgets/post-training/preference-numbers.json"
import { HAND_PAIRS } from "@/widgets/post-training/preference-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 偏好对齐, five chapters. One thing carries the film: two answers to one request, side by side. A person marks one;
 * the mark becomes data; a reward model turns it into a score (RLHF), or the two answers are pushed apart directly
 * (DPO). The film gives no result of the runs: what ten pairs can move is the reader's bet.
 *
 * 1 只知道哪个更好    the request and two real answers → no right one → a mark on one → 偏好数据.
 * 2 先学打分，再去争分  the two cards give the reward model its lesson → scores → the model reaches up, a leash to
 *   the original.
 * 3 直接用偏好训练    the two cards again: one rises, one sinks, against a dashed frozen line.
 * 4 偏好是谁的        labelers → agreeing answers get picked → can a few pairs move anything?
 * 5 你来当标注员      the lab in miniature: ten pairs, the bet, the three readings.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const GOOD = trace.good
const BAD = trace.error
const PAIR = n.sets[0][0]

/** For the tests. */
export const FILM_NUMBERS = { pairs: HAND_PAIRS, a: PAIR.a, b: PAIR.b, ch: PAIR.ch }

/** An answer on its card, centred at (x, y). */
function Card({ x, y, text, o = 1, color = "var(--border)" }: { x: number; y: number; text: string; o?: number; color?: string }) {
  if (o <= 0.01) return null
  return (
    <>
      <Svg>
        <rect x={x - 20} y={y - 4} width={40} height={8} rx={1.2} fill="none" stroke={color} strokeWidth={0.35} opacity={o} />
      </Svg>
      <T x={x} y={y} size={3} o={o}>
        {text}
      </T>
    </>
  )
}

function ChapterOne({ t, b }: StageProps) {
  const marked = t >= b.better
  return (
    <>
      <T x={50} y={13} size={3.6} o={enter(t, b.req - 0.8)}>
        写一联诗，开头是「{PAIR.ch}」
      </T>
      <Card x={28} y={28} text={PAIR.a} o={enter(t, b.two)} color={marked ? GOOD : "var(--border)"} />
      <Card x={72} y={28} text={PAIR.b} o={enter(t, b.two + 0.3)} />
      <T x={50} y={43} size={3} color={MUTED} o={span(t, b.none, b.demo - 0.2)}>
        没有哪个是标准答案
      </T>
      <T x={28} y={36} size={3.2} color={GOOD} o={enter(t, b.better)} scale={lerp(0.8, 1, spring(t, b.better))}>
        ✓ 更好（示意）
      </T>
      <T x={50} y={44} size={3} color={MUTED} o={span(t, b.demo, b.rec - 0.3)}>
        有监督微调要一个示范回答，这里给不出唯一的
      </T>
      <Term x={50} y={45} word="偏好数据" gloss="要求、两个回答、人选了哪个" o={span(t, b.term, b.rank - 0.3)} />
      <T x={50} y={47} size={3.2} o={enter(t, b.rank)}>
        只说谁比谁好，没说好多少
      </T>
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  const reach = still ? (t >= b.high ? 1 : 0) : easeInOut(enter(t, b.high - 0.3, 1))
  return (
    <>
      <Card x={24} y={17} text={PAIR.a} o={1} color={GOOD} />
      <Card x={24} y={28} text={PAIR.b} o={1} />
      <Svg>
        <path d="M45 22.5H57M54.5 20.5L57 22.5L54.5 24.5" fill="none" stroke={MUTED} strokeWidth={0.4} opacity={enter(t, b.pred)} />
        <rect x={59} y={16} width={30} height={13} rx={2} fill="none" stroke={trace.weights} strokeWidth={0.45} opacity={enter(t, b.pred)} />
      </Svg>
      <T x={74} y={20.5} size={3.4} weight={600} color={trace.weights} o={enter(t, b.term2 - 0.6)}>
        奖励模型
      </T>
      <T x={74} y={25.5} size={2.8} color={MUTED} o={enter(t, b.score)}>
        给回答打分
      </T>
      <T x={47} y={17} size={3.2} color={GOOD} o={enter(t, b.score)}>
        高
      </T>
      <T x={47} y={28} size={3.2} color={MUTED} o={enter(t, b.score)}>
        低
      </T>
      <T x={16} y={39} size={3} o={enter(t, b.more)}>
        语言模型
      </T>
      <Svg>
        <g opacity={enter(t, b.more)}>
          <circle cx={30} cy={45} r={1.6} fill="none" stroke={MUTED} strokeWidth={0.35} />
          <path d={`M31.6 45Q${lerp(40, 52, reach)} ${lerp(45, 50, reach)} ${lerp(34, 72, reach)} ${lerp(45, 41, reach)}`} fill="none" stroke={trace.data} strokeWidth={0.4} strokeDasharray={t >= b.pen ? "1.2 0.8" : undefined} />
          <circle cx={lerp(34, 72, reach)} cy={lerp(45, 41, reach)} r={1.6} fill={trace.data} />
        </g>
      </Svg>
      <T x={30} y={51} size={2.6} color={MUTED} o={enter(t, b.more)}>
        原模型
      </T>
      <T x={80} y={39} size={3} color={trace.data} o={enter(t, b.high)}>
        得分更高
      </T>
      <T x={58} y={52} size={2.8} o={enter(t, b.pen)}>
        惩罚：别离原模型太远
      </T>
      <T x={50} y={9.5} size={3.4} weight={600} o={enter(t, b.abbr)}>
        RLHF：按人的反馈做强化学习
      </T>
    </>
  )
}

function ChapterThree({ t, b, still }: StageProps) {
  const up = still ? (t >= b.up ? 1 : 0) : easeInOut(enter(t, b.up, 0.8))
  const down = still ? (t >= b.down ? 1 : 0) : easeInOut(enter(t, b.down, 0.8))
  return (
    <>
      <Term x={50} y={8.5} word="DPO" gloss="不训奖励模型，直接训语言模型" o={enter(t, b.two2)} />
      <Svg>
        <path d="M6 33H94" stroke={MUTED} strokeWidth={0.3} strokeDasharray="1.2 1" opacity={enter(t, b.ref2 - 2)} />
      </Svg>
      <Card x={28} y={lerp(33, 24, up)} text={PAIR.a} o={enter(t, b.two2)} color={GOOD} />
      <Card x={72} y={lerp(33, 42, down)} text={PAIR.b} o={enter(t, b.two2)} color={t >= b.down ? BAD : "var(--border)"} />
      <T x={28} y={17.5} size={3} color={GOOD} o={up}>
        更可能 ↑
      </T>
      <T x={72} y={48.5} size={3} color={BAD} o={down}>
        更不可能 ↓
      </T>
      <T x={50} y={52.5} size={2.6} color={MUTED} o={span(t, b.ref2, b.paper - 0.3)}>
        虚线：冻住的原模型给它们的概率（示意）
      </T>
      <T x={50} y={52.5} size={2.8} o={enter(t, b.paper)}>
        论文：出发点和奖励模型是同一套假设
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  return (
    <>
      <T x={50} y={13} size={3.6} weight={600} o={enter(t, b.data)}>
        数据里偏爱什么，模型就往哪学
      </T>
      <T x={50} y={24} size={3} o={span(t, b.label, b.study - 0.2)}>
        论文自述：对齐到的是标注员和研究者
      </T>
      <T x={50} y={30} size={3} color={MUTED} o={span(t, b.group, b.study - 0.2)}>
        这一群人的偏好，不是所有人的
      </T>
      <T x={50} y={24} size={3} color={MUTED} o={span(t, b.study, b.q - 0.2)}>
        有研究发现
      </T>
      <T x={50} y={31} size={3.4} o={span(t, b.agree, b.q - 0.2)}>
        人有时更喜欢附和自己观点的回答
      </T>
      <T x={50} y={40} size={3.4} color={BAD} o={span(t, b.flat, b.q - 0.2)}>
        模型可能更爱顺着你说
      </T>
      <T x={50} y={30} size={3.8} o={enter(t, b.q)}>
        只给很少几对，能带动新写的回答吗？
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  return (
    <>
      {Array.from({ length: HAND_PAIRS }, (_, i) => (
        <Svg key={i}>
          <rect x={17 + i * 6.8} y={13} width={5} height={5} rx={0.8} fill={i < 7 ? GOOD : "none"} fillOpacity={0.5} stroke={GOOD} strokeWidth={0.3} opacity={enter(t, b.ten + i * 0.12)} />
        </Svg>
      ))}
      <T x={50} y={25} size={3.4} weight={600} o={enter(t, b.you)}>
        {HAND_PAIRS} 对回答，一对挑一个
      </T>
      <T x={32} y={33} size={3.2} o={enter(t, b.guess)}>
        ① 先押一个
      </T>
      <T x={68} y={33} size={3.2} o={enter(t, b.btn)}>
        ② 点训练
      </T>
      <T x={50} y={42} size={3} o={enter(t, b.m1)}>
        这十对偏向谁
      </T>
      <T x={50} y={47} size={3} o={enter(t, b.m2)}>
        新回答变了没有
      </T>
      <T x={50} y={52} size={3} o={enter(t, b.m3)}>
        听话率掉没掉
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      {t < b.first && <ChapterOne {...props} />}
      {t >= b.first && t < b.two2 - 0.5 && <ChapterTwo {...props} />}
      {t >= b.two2 - 0.5 && t < b.data && <ChapterThree {...props} />}
      {t >= b.data && t < b.you && <ChapterFour {...props} />}
      {t >= b.you && <ChapterFive {...props} />}
    </>
  )
}

export const film: LessonFilmDef = {
  title: "偏好对齐",
  audio,
  timing,
  poster: timing.beats.term + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function PreferenceFilm() {
  return <LessonFilm film={film} />
}
