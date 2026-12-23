import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * AI 做科研, five chapters. The five cases of the page are not shown: who did which step is the reader's to guess.
 *
 * 1 一句话，很多步     a headline → it breaks open into unlabelled steps with one marked "?".
 * 2 研究的五步         the same five boxes stay; each gets its name as it is said.
 * 3 能不能自动判对错   the fourth box grows into the stage: a program's tick, a proof checked line by line, then
 *                      a material and a paper with no such judge.
 * 4 读结论时查什么     the headline comes back, with three questions under it.
 * 5 接下来动手做什么   one card with three choices.
 *
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const BORDER = "var(--border)"
const XS = [14, 32, 50, 68, 86]
const NAMES = ["定问题", "出方案", "做实验", "判对错", "挑和解读"]

function Box({ x, y, w, h, o = 1, color = BORDER }: { x: number; y: number; w: number; h: number; o?: number; color?: string }) {
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.5} fill="none" stroke={color} strokeWidth={0.35} opacity={o} />
}

/** Chapters 1 and 2: a headline, then the five steps under it. */
function Chain({ t, b }: StageProps) {
  const on = 1 - enter(t, b.special - 0.2, 0.4)
  if (on <= 0.01) return null
  const head = on * (1 - enter(t, b.split - 0.4, 0.4))
  const at = [b.ask, b.plan, b.run, b.judge, b.pick]
  return (
    <>
      <Svg>
        <g opacity={head}>
          <Box x={50} y={18} w={54} h={12} o={enter(t, b.title)} />
        </g>
        <g opacity={on * enter(t, b.steps - 0.2)}>
          {XS.map((x, i) => (
            <Box key={x} x={x} y={32} w={15} h={11} color={t > at[i] ? trace.data : BORDER} />
          ))}
          {XS.slice(0, 4).map((x) => (
            <path key={x} d={`M${x + 8} 32H${x + 10}`} stroke={MUTED} strokeWidth={0.4} />
          ))}
        </g>
      </Svg>
      <T x={50} y={18} size={3.8} o={head * enter(t, b.title)}>「模型做出了新发现」</T>
      {XS.map((x, i) => (
        <T key={x} x={x} y={32} size={2.6} o={on * enter(t, at[i])} scale={spring(t, at[i])}>{NAMES[i]}</T>
      ))}
      <T x={50} y={46} size={3.6} weight={600} o={head * enter(t, b.one) * (1 - enter(t, b.behind - 0.3, 0.3))}>它做的是哪一步？</T>
      <T x={50} y={46} size={3.2} o={head * enter(t, b.behind)}>背后可能还有人和别的程序</T>
      <T x={50} y={46} size={3} o={on * enter(t, b.anyone)}>每一步：人、模型或程序？</T>
      <T x={14} y={43} size={2.4} color={MUTED} o={on * enter(t, b.good)}>什么算好</T>
    </>
  )
}

/** Chapter 3: judging. */
function Judge({ t, b }: StageProps) {
  const on = span(t, b.special - 0.1, b.three - 0.4)
  if (on <= 0.01) return null
  const intro = on * (1 - enter(t, b.program - 0.3, 0.3))
  const auto = on * span(t, b.program - 0.2, b.material - 0.4)
  const hard = on * enter(t, b.material - 0.3)
  return (
    <>
      <Svg>
        <g opacity={auto}>
          <Box x={24} y={24} w={24} h={14} />
          <Box x={64} y={24} w={26} h={14} color={trace.good} o={enter(t, b.yes - 0.2)} />
          <path d="M37 24H50M48 22.5L50 24L48 25.5" fill="none" stroke={MUTED} strokeWidth={0.4} />
          {[19, 24, 29].map((y, i) => (
            <path key={y} d={`M16 ${y}H32`} stroke={trace.data} strokeWidth={0.6} opacity={enter(t, b.proof + i * 0.3)} />
          ))}
          {[19, 24, 29].map((y, i) => (
            <path key={y} d={`M34 ${y}l1 1l2 -2.4`} fill="none" stroke={trace.good} strokeWidth={0.5} opacity={enter(t, b.stepcheck + i * 0.3)} />
          ))}
        </g>
        <g opacity={hard}>
          <Box x={28} y={25} w={26} h={13} color={trace.error} />
          <Box x={72} y={25} w={26} h={13} color={trace.fourth} o={enter(t, b.review - 0.3)} />
        </g>
      </Svg>
      <T x={50} y={27} size={5} weight={600} o={intro * enter(t, b.special)}>判对错</T>
      <T x={64} y={24} size={3.2} o={auto * enter(t, b.program)}>检查程序</T>
      <T x={64} y={36} size={3} color={trace.good} o={auto * enter(t, b.yes)}>行 / 不行</T>
      <T x={24} y={36} size={2.6} color={MUTED} o={auto * enter(t, b.proof)}>证明</T>
      <Term x={50} y={45} word="形式语言" gloss="按严格规则组合符号的语言" o={auto * enter(t, b.formalw) * (1 - enter(t, b.wrong - 0.3, 0.3))} />
      <T x={50} y={47} size={3.4} o={auto * enter(t, b.wrong)}>错了就丢掉，一轮轮再试</T>
      <T x={28} y={25} size={3} o={hard}>材料做出来没有</T>
      <T x={28} y={36} size={2.8} color={trace.error} o={hard * enter(t, b.nojudge)}>没有干脆的裁判</T>
      <T x={28} y={42} size={2.6} color={MUTED} o={hard * enter(t, b.test)}>靠实验测，也可能看错</T>
      <T x={72} y={25} size={3} o={hard * enter(t, b.review - 0.3)}>论文好不好</T>
      <Term x={72} y={38} word="同行评审" gloss="请同领域的人审稿" o={hard * enter(t, b.peerw)} size={3.6} />
    </>
  )
}

/** Chapter 4: three questions about a claim. */
function Read({ t, b }: StageProps) {
  const on = span(t, b.three - 0.1, b.cards - 0.3)
  if (on <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={on}>
          <Box x={50} y={14} w={54} h={9} />
          {[25, 35, 45].map((y, i) => (
            <Box key={y} x={50} y={y} w={70} h={8} o={enter(t, [b.newwho, b.tries2, b.doubt][i])} color={trace.data} />
          ))}
        </g>
      </Svg>
      <T x={50} y={14} size={3.2} o={on}>「模型做出了新发现」</T>
      <T x={50} y={25} size={3} o={on * enter(t, b.newwho)}>对谁新？靠什么确认？</T>
      <T x={50} y={35} size={3} o={on * enter(t, b.tries2)}>试几次，成几次？</T>
      <T x={50} y={45} size={3} o={on * enter(t, b.doubt)}>有没有质疑和更正？</T>
    </>
  )
}

function Closing({ t, b }: StageProps) {
  const on = enter(t, b.cards - 0.1)
  if (on <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={on}>
          <Box x={50} y={28} w={76} h={32} />
          {[30, 50, 70].map((x, i) => (
            <Box key={x} x={x} y={29} w={17} h={7} o={enter(t, [b.person, b.model, b.machine][i])} color={trace.data} />
          ))}
        </g>
      </Svg>
      <T x={50} y={18} size={3.6} o={on}>五张卡，一步一步分工</T>
      {["人", "模型", "程序或机器"].map((s, i) => (
        <T key={s} x={[30, 50, 70][i]} y={29} size={2.8} o={enter(t, [b.person, b.model, b.machine][i])}>{s}</T>
      ))}
      <T x={50} y={40} size={3} o={enter(t, b.watchw)}>盯住：这五例里哪几步都是人做的</T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <Chain {...p} />
      <Judge {...p} />
      <Read {...p} />
      <Closing {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "AI 做科研", audio, timing, poster: timing.beats.pick + 0.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
