import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 从 AGI 到 ASI, five chapters. The six texts of the page are not shown: sorting them is the reader's.
 *
 * 1 一个词，几种意思  the two words, one above the other on a single line of "how far" → neither has one definition.
 * 2 三把尺子          the line splits into three rulers, each with what it reads.
 * 3 怎么量            the three rulers stay; under each, the thing that gets counted.
 * 4 争在哪            the rulers fade; three questions, the last struck as not guessed.
 * 5 接下来动手做什么  six cards with their sources covered.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const BORDER = "var(--border)"
const YS = [17, 29, 41]
const COLORS = [trace.data, trace.weights, trace.good]

function Box({ x, y, w, h, o = 1, color = BORDER }: { x: number; y: number; w: number; h: number; o?: number; color?: string }) {
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.5} fill="none" stroke={color} strokeWidth={0.35} opacity={o} />
}

function Words({ t, b }: StageProps) {
  const on = 1 - enter(t, b.three - 0.5, 0.4)
  if (on <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={on * enter(t, b.many)}>
          <path d="M14 42H86M84 40.5L86 42L84 43.5" fill="none" stroke={MUTED} strokeWidth={0.4} />
          <circle cx={18} cy={42} r={1.4} fill={MUTED} opacity={enter(t, b.single)} />
          <circle cx={46} cy={42} r={1.4} fill={trace.data} />
          <circle cx={76} cy={42} r={1.4} fill={trace.weights} opacity={enter(t, b.beyond)} />
        </g>
      </Svg>
      <Term x={50} y={14} word="AGI" gloss="通用人工智能" o={on * enter(t, b.agi) * (1 - enter(t, b.super - 0.3, 0.3))} size={6} />
      <T x={50} y={28} size={3.4} o={on * enter(t, b.arrive) * (1 - enter(t, b.abbr - 0.2, 0.3))}>到了没有？</T>
      <T x={46} y={48} size={2.8} color={trace.data} o={on * enter(t, b.many)}>很多事都能做</T>
      <T x={18} y={48} size={2.8} color={MUTED} o={on * enter(t, b.single)}>只擅长少数任务</T>
      <Term x={76} y={24} word="ASI" gloss="超级智能" o={on * enter(t, b.super)} size={5} />
      <Term x={46} y={24} word="AGI" gloss="通用人工智能" o={on * enter(t, b.super)} size={5} />
      <T x={76} y={48} size={2.8} color={trace.weights} o={on * enter(t, b.beyond)}>几乎各方面远超人</T>
      <T x={50} y={11} size={3.6} weight={600} o={on * enter(t, b.nodefw) * (1 - enter(t, b.askw - 0.3, 0.3))} scale={spring(t, b.nodefw)}>都没有公认的定义</T>
      <T x={50} y={11} size={3.6} weight={600} o={on * enter(t, b.askw)}>先问：你指的是什么？</T>
    </>
  )
}

/** Chapters 2 and 3: three rulers, then what each one counts. */
function Rulers({ t, b }: StageProps) {
  const on = span(t, b.three - 0.2, b.debate - 0.4)
  if (on <= 0.01) return null
  const names = ["能力", "经济价值", "自主"]
  const reads = ["会做什么，多好", "值得付钱的工作", "人要盯多紧"]
  const counts = ["认知测验的分", "做得了几成工作", "人插几次手"]
  const at = [b.ability, b.economy, b.autonomy]
  const count = [b.exam, b.jobs, b.hands]
  return (
    <>
      <Svg>
        <g opacity={on}>
          {YS.map((y, i) => (
            <g key={y} opacity={enter(t, b.three + i * 0.2)}>
              <path d={`M32 ${y + 2}H64${Array.from({ length: 9 }, (_, k) => `M${32 + k * 4} ${y + 2}v-1.6`).join("")}`} fill="none" stroke={t > at[i] ? COLORS[i] : BORDER} strokeWidth={0.45} />
            </g>
          ))}
        </g>
      </Svg>
      {YS.map((y, i) => (
        <T key={y} x={18} y={y} size={3.4} weight={600} color={COLORS[i]} o={on * enter(t, at[i])}>{names[i]}</T>
      ))}
      {YS.map((y, i) => (
        <T key={y} x={48} y={y - 1.8} size={2.7} o={on * enter(t, at[i])}>{reads[i]}</T>
      ))}
      {YS.map((y, i) => (
        <T key={y} x={81} y={y} size={2.8} color={COLORS[i]} o={on * enter(t, count[i])}>{counts[i]}</T>
      ))}
      <T x={50} y={50} size={3} o={on * enter(t, b.one) * (1 - enter(t, b.together - 0.3, 0.3))}>一段定义：用一把，或两把</T>
      <T x={50} y={50} size={3} o={on * enter(t, b.together) * (1 - enter(t, b.number - 0.3, 0.3))}>结论要和尺子一起说</T>
      <T x={50} y={50} size={3} o={on * enter(t, b.number) * (1 - enter(t, b.differ - 0.3, 0.3))}>尺子要量出具体的数</T>
      <T x={50} y={50} size={3} o={on * enter(t, b.differ)}>换题、换清单，数可能不同</T>
    </>
  )
}

function Argue({ t, b }: StageProps) {
  const on = span(t, b.debate - 0.1, b.six - 0.3)
  if (on <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={on}>
          {[19, 28.5, 38, 47.5].map((y, i) => (
            <Box key={y} x={50} y={y} w={66} h={8} o={enter(t, [b.bar, b.body, b.learn, b.noyear][i])} color={i === 3 ? BORDER : trace.data} />
          ))}
        </g>
      </Svg>
      <T x={50} y={11} size={4} weight={600} o={on * enter(t, b.debate)}>还没有定论</T>
      <T x={50} y={19} size={3} o={on * enter(t, b.bar)}>门槛：普通人，还是最强的专家？</T>
      <T x={50} y={28.5} size={3} o={on * enter(t, b.body)}>要不要身体？</T>
      <T x={50} y={38} size={3} o={on * enter(t, b.learn)}>看会多少，还是学得多快？</T>
      <T x={50} y={47.5} size={3} color={MUTED} o={on * enter(t, b.noyear)}>哪一年到：本课不猜</T>
    </>
  )
}

function Closing({ t, b }: StageProps) {
  const on = enter(t, b.six - 0.1)
  if (on <= 0.01) return null
  const xs = [26, 50, 74]
  return (
    <>
      <Svg>
        <g opacity={on}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x = xs[i % 3]
            const y = i < 3 ? 20 : 33
            return (
              <g key={i} opacity={enter(t, b.six + i * 0.15)}>
                <Box x={x} y={y} w={20} h={10} color={t > b.pick ? trace.data : BORDER} />
                <path d={`M${x - 7} ${y - 1.5}h14M${x - 7} ${y + 1.5}h9`} stroke={MUTED} strokeWidth={0.5} fill="none" />
              </g>
            )
          })}
        </g>
      </Svg>
      <T x={50} y={10} size={3.4} o={on}>六段话，出处藏起来</T>
      <T x={50} y={43} size={3} o={enter(t, b.pick)}>每段选一类或两类，再揭晓</T>
      <T x={50} y={49} size={3} o={enter(t, b.watchw)}>盯住：换一把尺子，结论会不会变</T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <Words {...p} />
      <Rulers {...p} />
      <Argue {...p} />
      <Closing {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "从 AGI 到 ASI", audio, timing, poster: timing.beats.autonomy + 0.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
