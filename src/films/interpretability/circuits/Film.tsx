import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1 } from "@/widgets/interpretability/CircuitsLab"
import { LAB_TITLE as LAB2 } from "@/widgets/interpretability/CircuitsPatchLab"
import { HEADS, N_HEAD } from "@/widgets/interpretability/circuits-core"
import data from "@/widgets/interpretability/circuits-film.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { FG, Head, MUTED, Todo, during } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 回路与归因图, five chapters. One thing carries the film: the row of characters 甲 乙 丙 丁 戊 己 甲 with arrows over it.
 *
 * 1 一个回答谁算的   the row appears, a question mark after the last 甲.
 * 2 归纳头           an arrow from 乙 to 甲 (看前一个字), then from the last 甲 to 乙 (取出) → the two real attention
 *   matrices of the tiny model, side by side.
 * 3 关掉和换回去     eight head boxes: one goes dark and the answer fades; a broken copy of the row, one box swapped back.
 * 4 归因图           a small node graph (示意), dashed around what it does not explain.
 * 5 动手             the two experiments.
 *
 * Which heads matter, how many, and what patching 1.1 gives (the predictions) are never on screen.
 */

const CHAPTERS = chaptersOf(script, timing)
export const CHARS = data.chars
const N = CHARS.length
const cx = (i: number) => 20 + i * 10

function Row({ t, b }: StageProps) {
  if (t < b.small - 0.5 || t > b.who - 0.3) return null
  const out = (1 - enter(t, b.ours - 0.7, 0.4)) * enter(t, b.small - 0.3)
  const arrow = (from: number, to: number, o: number, color: string, y: number) => (
    <path d={`M ${cx(from)} 27 Q ${(cx(from) + cx(to)) / 2} ${y} ${cx(to)} 27`} fill="none" stroke={color} strokeWidth={0.5} opacity={o} />
  )
  return (
    <>
      <Svg>
        {arrow(1, 0, out * enter(t, b.prev - 0.2), trace.second, 19)}
        {arrow(6, 1, out * enter(t, b.look - 0.1), trace.weights, 13)}
        {CHARS.map((_, i) => (
          <rect key={i} x={cx(i) - 4} y={28} width={8} height={8} rx={1} fill={i < 2 || i === 6 ? "var(--muted)" : "none"} stroke={MUTED} strokeWidth={0.2} opacity={out * enter(t, b.ab - 0.6 + i * 0.08)} />
        ))}
      </Svg>
      {CHARS.map((ch, i) => (
        <T key={i} x={cx(i)} y={32} size={4} weight={600} o={out * enter(t, (i === 6 ? b.again : b.ab) - 0.3 + i * 0.05)}>
          {ch}
        </T>
      ))}
      <T x={cx(7)} y={32} size={4.4} weight={600} color={trace.good} o={out * enter(t, b.bee - 0.2)} scale={lerp(1.3, 1, spring(t, b.bee))}>
        乙
      </T>
      <T x={10} y={21} size={2.6} anchor="start" color={MUTED} o={out * enter(t, b.prev)}>
        记下前一个是「甲」
      </T>
      <Term x={50} y={45} word="归纳头" gloss="见过的后面跟什么，就推什么" o={out * during(t, b.word - 0.1, b.layers - 0.3)} scale={lerp(1.15, 1, spring(t, b.word))} />
      <T x={50} y={46} size={2.8} color={MUTED} o={out * enter(t, b.fetch)}>
        第二层的头：找到前面是「甲」的位置，取出「乙」
      </T>
    </>
  )
}

function Matrix({ x, att, title, o, t, at }: { x: number; att: number[]; title: string; o: number; t: number; at: number }) {
  const c = 26 / N
  return (
    <>
      <Svg>
        {att.map((v, k) => (
          <rect key={k} x={x + (k % N) * c} y={20 + Math.floor(k / N) * c} width={c * 0.9} height={c * 0.9} rx={0.2} fill={trace.data} opacity={o * (0.08 + 0.92 * v * enter(t, at))} />
        ))}
      </Svg>
      {CHARS.map((ch, i) => (
        <T key={`r${i}`} x={x - 2} y={20 + i * c + c / 2} size={2.4} o={o}>
          {ch}
        </T>
      ))}
      {CHARS.map((ch, i) => (
        <T key={`c${i}`} x={x + i * c + c / 2} y={18} size={2.4} o={o}>
          {ch}
        </T>
      ))}
      <T x={x + 13} y={50} size={2.8} o={o}>
        {title}
      </T>
    </>
  )
}

function Matrices({ t, b }: StageProps) {
  if (t < b.ours - 0.6 || t > b.who) return null
  const o = enter(t, b.ours - 0.3) * (1 - enter(t, b.who - 0.8, 0.4))
  return (
    <>
      <Matrix x={16} att={data.prev} title="第一层：多半看前一个" o={o} t={t} at={b.dark - 0.4} />
      <Matrix x={60} att={data.induction} title="第二层：甲去看乙" o={o} t={t} at={b.dark} />
    </>
  )
}

function Heads8({ t, b }: StageProps) {
  if (t < b.who - 0.5 || t > b.big - 0.4) return null
  const out = 1 - enter(t, b.big - 1, 0.4)
  const broken = enter(t, b.broken - 0.2)
  const dim = enter(t, b.kill) * (1 - enter(t, b.broken - 0.6))
  return (
    <>
      <Svg>
        {HEADS.map((i) => {
          const x = 14 + (i % N_HEAD) * 9
          const y = i < N_HEAD ? 33 : 21
          const off = i === N_HEAD ? dim : 0
          const swapped = i === N_HEAD && t >= b.back
          return <rect key={i} x={x} y={y} width={7} height={8} rx={1} fill={swapped ? trace.good : "var(--muted)"} stroke={i === N_HEAD ? FG : "none"} strokeWidth={0.3} opacity={out * enter(t, b.who - 0.3 + i * 0.05) * (1 - 0.85 * off) + (swapped ? pulse(t, b.back) * 0.3 : 0)} />
        })}
        <line x1={50} y1={31} x2={62} y2={31} stroke={MUTED} strokeWidth={0.4} opacity={out * enter(t, b.kill)} />
      </Svg>
      <T x={31} y={45} size={2.4} color={MUTED} o={out * enter(t, b.who)}>
        {HEADS.length} 个头，挑一个（哪一个是示意）
      </T>
      <T x={74} y={31} size={6} weight={600} color={t >= b.return ? trace.good : t >= b.broken ? trace.error : FG} o={out * enter(t, b.kill - 0.2) * (1 - 0.7 * dim * enter(t, b.bad - 0.2))}>
        {t >= b.broken && t < b.return ? "？" : "乙"}
      </T>
      <T x={74} y={40} size={2.6} color={MUTED} o={out * during(t, b.need - 0.2, b.broken - 0.6)}>
        这一刻离了它不行
      </T>
      <T x={74} y={40} size={2.6} color={MUTED} o={out * during(t, b.via - 0.2, b.big - 0.8)}>
        这一次，只换它就够了
      </T>
      <T x={31} y={51} size={2.6} color={trace.error} o={out * broken}>
        改坏的输入：开头的「甲」换成别的字
      </T>
    </>
  )
}

const NODES = [
  { x: 14, y: 40, label: "输入的字" },
  { x: 38, y: 24, label: "特征甲" },
  { x: 38, y: 40, label: "特征乙" },
  { x: 62, y: 32, label: "特征丙" },
  { x: 86, y: 32, label: "输出" },
]
const EDGES = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]

function Graph({ t, b }: StageProps) {
  if (t < b.big - 0.5 || t > b.you) return null
  const out = 1 - enter(t, b.you - 0.8, 0.4)
  return (
    <>
      <Svg>
        {EDGES.map(([i, j], k) => (
          <line key={k} x1={NODES[i].x} y1={NODES[i].y} x2={NODES[j].x} y2={NODES[j].y} stroke={trace.weights} strokeWidth={0.4} opacity={out * enter(t, b.push - 0.2 + k * 0.2)} />
        ))}
        {NODES.map((n, i) => (
          <circle key={i} cx={n.x} cy={n.y} r={2} fill={trace.data} opacity={out * enter(t, b.map - 0.3 + i * 0.1)} />
        ))}
        <rect x={32} y={17} width={36} height={29} rx={2} fill="none" stroke={MUTED} strokeWidth={0.3} strokeDasharray="1.2 1" opacity={out * enter(t, b.proxy - 0.2)} />
      </Svg>
      {NODES.map((n, i) => (
        <T key={i} x={n.x} y={n.y + 4.6} size={2.4} o={out * enter(t, b.map - 0.2 + i * 0.1)}>
          {n.label}
        </T>
      ))}
      <T x={50} y={50} size={2.6} color={MUTED} o={out * during(t, b.proxy - 0.1, b.given - 0.4)}>
        {t < b.gap2 ? "替身模型补回误差，对齐这条提示的输出" : "输出相同，计算过程未必相同"}
      </T>
      <T x={50} y={50} size={2.6} color={MUTED} o={out * during(t, b.given - 0.1, b.see - 0.4)}>
        注意力当作给定：图不回答为什么看那儿
      </T>
      <T x={90} y={52} size={2.4} color={MUTED} anchor="end" o={out * enter(t, b.map)}>
        图是示意
      </T>
    </>
  )
}

function Last(p: StageProps) {
  const { b, t } = p
  if (t < b.you - 0.5) return null
  return (
    <Todo
      {...p}
      items={[
        { at: b.you - 0.3, title: LAB1, sub: "只有几次测量，找出单独关掉就坏事的头", subAt: b.find2 - 0.2 },
        { at: b.each - 0.3, title: LAB2, sub: "两种办法说的是不是同一批", subAt: b.same - 0.2 },
      ]}
    />
  )
}

function Stage(props: StageProps) {
  const { t, b } = props
  return (
    <>
      <Head
        t={t}
        end={b.you - 0.4}
        items={[
          [b.before, "前两节：模型里记着什么"],
          [b.answer, "这一节：答案是哪几步算出来的"],
          [b.ab - 0.2, "见过「甲乙」，又来一个「甲」"],
          [b.layers, "这里用两层配合"],
          [b.ours, "小模型里两个头的注意力"],
          [b.who, "关掉一个头，看输出"],
          [b.notsame, "离了它不行，不等于是它一个做的"],
          [b.broken, "换回一个头，看答案回不回来"],
          [b.big, "归因图：哪个特征推动了哪个"],
          [b.see, "看得到哪一步，就说到哪一步"],
        ]}
      />
      <T x={50} y={31} size={9} weight={600} color={MUTED} o={during(t, b.answer - 0.2, b.small - 0.4)} scale={lerp(1.3, 1, spring(t, b.answer))}>
        ？
      </T>
      <Row {...props} />
      <Matrices {...props} />
      <Heads8 {...props} />
      <Graph {...props} />
      <Last {...props} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = { title: "回路与归因图", audio, timing, poster: timing.beats.fetch + 0.6, Stage, chapters: CHAPTERS }

export default function CircuitsFilm() {
  return <LessonFilm film={film} />
}
