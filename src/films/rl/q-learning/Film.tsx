import { Fragment } from "react"
import { trace } from "@/lab/colors"
import { qUpdate, zeroQ } from "@/engine/rl-grid.ts"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * Q 学习, five chapters. One object carries it: a square with four numbers in it, then a row of them.
 *
 * 1 迷宫和一张表    a small grid (not the lesson's maze) → one square opens into four directions, each a number, all 0.
 * 2 走一步改一个数   that square and the next: reward + γ × the next square's best, then the move towards it.
 * 3 往回传          a corridor of four squares; three episodes of the real qUpdate (α = 1, γ = 0.9, goal +10):
 *                   10, then 9, then 8.1 appear, one square further back each time.
 * 4 折扣和探索       two ways to one flag, unwalked squares stay 0, then no more random steps.
 * 5 接下来动手       you, then the empty table.
 *
 * Times come only from beats (b.*). The corridor is not the lesson's maze, so the film says nothing about it.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const BORDER = "var(--border)"

const ALPHA = 1
const GAMMA = 0.9
/** The value of each of the three squares before the goal after `episodes` walks down the corridor. */
export function corridor(episodes: number): number[] {
  const q = zeroQ(4, 1)
  for (let e = 0; e < episodes; e++) for (let s = 0; s < 3; s++) qUpdate(q, s, 0, s === 2 ? 10 : 0, s + 1, s === 2, ALPHA, GAMMA)
  return [q[0][0], q[1][0], q[2][0]]
}
const AFTER = [corridor(1), corridor(2), corridor(3)]
export const FILM_NUMBERS = { after: AFTER, gamma: GAMMA }

const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))

function Square({ x, y, s, o = 1, color = BORDER }: { x: number; y: number; s: number; o?: number; color?: string }) {
  return <rect x={x - s / 2} y={y - s / 2} width={s} height={s} fill="none" stroke={color} strokeWidth={0.35} opacity={o} />
}

function ChapterOne({ t, b }: StageProps) {
  const gone = 1 - enter(t, b.update - 0.4, 0.4)
  if (gone <= 0.01) return null
  const maze = gone * (1 - enter(t, b.tbl - 0.4, 0.4))
  const open = gone * enter(t, b.tbl - 0.1)
  return (
    <>
      <Svg>
        <g opacity={maze * enter(t, 0.5)}>
          {Array.from({ length: 12 }, (_, i) => (
            <Square key={i} x={38 + (i % 4) * 8} y={16 + Math.floor(i / 4) * 8} s={8} />
          ))}
          <circle cx={38} cy={16} r={2} fill={trace.data} />
          <path d="M40.5 16H44M42.5 14.5L44 16L42.5 17.5" fill="none" stroke={MUTED} strokeWidth={0.35} opacity={enter(t, b.where)} />
        </g>
        <g opacity={open}>
          <Square x={50} y={29} s={22} />
          <path d="M39 18L61 40M61 18L39 40" stroke={BORDER} strokeWidth={0.2} opacity={enter(t, b.dirs)} />
        </g>
      </Svg>
      <T x={50} y={45} size={3} o={maze * enter(t, b.maze)}>动作决定下一步站在哪</T>
      {([["上", 50, 21.5], ["右", 56.5, 29], ["下", 50, 36.5], ["左", 43.5, 29]] as const).map(([d, x, y], i) => (
        <T key={d} x={x} y={y} size={2.8} o={open * enter(t, b.dirs + i * 0.15)} color={d === "右" && t > b.q ? trace.data : undefined}>
          {d} 0
        </T>
      ))}
      <Term x={20} y={27} word="Q 值" gloss="往那走以后能指望多少分" o={gone * enter(t, b.q - 0.1)} />
      <T x={50} y={50} size={3} color={MUTED} o={gone * enter(t, b.allzero)}>没试过：全是 0</T>
      <T x={81} y={29} size={3} o={gone * enter(t, b.one)}>走一步，改一个</T>
    </>
  )
}

function Update({ t, b }: StageProps) {
  const on = span(t, b.update - 0.1, b.back - 0.3)
  if (on <= 0.01) return null
  return (
    <>
      <Svg>
        <g opacity={on}>
          <Square x={32} y={20} s={14} color={trace.data} />
          <Square x={68} y={20} s={14} />
          <path d="M40 20H60M57 17.5L60 20L57 22.5" fill="none" stroke={MUTED} strokeWidth={0.4} />
        </g>
      </Svg>
      <T x={32} y={20} size={3} o={on}>这一格</T>
      <T x={68} y={20} size={3} o={on * enter(t, b.nextq)}>下一格</T>
      <T x={50} y={16} size={2.8} color={trace.good} o={on * enter(t, b.r)}>奖励 r</T>
      <T x={68} y={31} size={2.8} o={on * enter(t, b.nextq)}>最高的 Q</T>
      <T x={50} y={39} size={3.6} o={on * enter(t, b.sum)} scale={spring(t, b.sum)}>看上去值 = r + γ × 下一格最高的 Q</T>
      <T x={50} y={44.5} size={2.6} color={MUTED} o={on * enter(t, b.shrink)}>γ 略小于 1</T>
      <T x={50} y={50} size={3.2} weight={600} o={on * enter(t, b.move)}>新值 = 旧值 + α ×（看上去值 − 旧值）</T>
      <Term x={14} y={47} word="Q 学习" o={on * enter(t, b.name)} size={3.6} />
      <T x={88} y={47} size={2.8} color={MUTED} o={on * enter(t, b.lr)}>α：学习率</T>
    </>
  )
}

const CX = [23, 41, 59, 77]

function Corridor({ t, b }: StageProps) {
  const on = span(t, b.back - 0.1, b.gamma - 0.2)
  if (on <= 0.01) return null
  const rounds = [b.first + 0.6, b.grow, b.third + 0.6]
  return (
    <>
      <Svg>
        <g opacity={on}>
          {CX.map((x, i) => (
            <Square key={x} x={x} y={27} s={15} color={i === 3 ? trace.good : BORDER} />
          ))}
        </g>
      </Svg>
      <T x={CX[0]} y={15} size={2.6} color={MUTED} o={on}>起点</T>
      <T x={CX[3]} y={27} size={3.4} color={trace.good} o={on * enter(t, b.ten)}>终点 +10</T>
      {[0, 1, 2].map((s) => {
        // square s gets its value in round 3 − s
        const round = 2 - s
        const v = AFTER[round][s]
        return (
          <Fragment key={s}>
            <T x={CX[s]} y={27} size={5} color={MUTED} o={on * (1 - enter(t, rounds[round], 0.3))}>0</T>
            <T x={CX[s]} y={27} size={5} weight={600} color={trace.good} o={on * enter(t, rounds[round])} scale={spring(t, rounds[round])} className="tabular">
              {fmt(v)}
            </T>
          </Fragment>
        )
      })}
      <T x={50} y={40} size={3.2} o={on * span(t, b.first, b.second - 0.2)}>第 1 局</T>
      <T x={50} y={40} size={3.2} o={on * span(t, b.second, b.third - 0.2)}>第 2 局</T>
      <T x={50} y={40} size={3.2} o={on * span(t, b.third, b.only - 0.4)}>第 3 局</T>
      <T x={50} y={40} size={3.2} o={on * enter(t, b.only - 0.1)}>每次只改走过的那一格：要走很多局</T>
      <T x={50} y={47} size={2.8} color={MUTED} o={on * enter(t, b.first)}>这里取学习率 α = 1、折扣 γ = 0.9</T>
    </>
  )
}

function Discount({ t, b }: StageProps) {
  const on = span(t, b.gamma - 0.1, b.do - 0.3)
  if (on <= 0.01) return null
  const one = on * (1 - enter(t, b.two2 - 0.3, 0.3))
  const two = on * span(t, b.two2 - 0.1, b.never - 0.3)
  const fog = on * span(t, b.never - 0.2, b.stop - 0.3)
  const end = on * enter(t, b.stop - 0.2)
  return (
    <>
      <Svg>
        <g opacity={two}>
          <path d="M24 30C36 14,64 14,76 30" fill="none" stroke={trace.good} strokeWidth={0.6} />
          <path d="M24 30C26 56,74 56,76 30" fill="none" stroke={MUTED} strokeWidth={0.4} />
          <circle cx={24} cy={30} r={2} fill={trace.data} />
          <circle cx={76} cy={30} r={2} fill={trace.good} />
        </g>
        <g opacity={fog}>
          {[30, 40, 50, 60, 70].map((x, i) => (
            <rect key={x} x={x - 4} y={23} width={8} height={8} fill={i > 2 ? "var(--muted)" : "none"} stroke={BORDER} strokeWidth={0.3} />
          ))}
        </g>
      </Svg>
      <Term x={50} y={18} word="折扣 γ" gloss="每往回传一格乘一次" o={one * enter(t, b.disc - 0.1)} />
      {["10", "9", "8.1"].map((s, i) => (
        <T key={s} x={68 - i * 18} y={36} size={5} color={trace.good} o={one * enter(t, b.each + i * 0.35)}>{s}</T>
      ))}
      <T x={50} y={46} size={3} color={MUTED} o={one * enter(t, b.smaller)}>越远的奖励，显得越小</T>
      <T x={50} y={14} size={3} color={trace.good} o={two * enter(t, b.higher)}>走得少：打折少，分高</T>
      <T x={50} y={52} size={3} color={MUTED} o={two * enter(t, b.higher)}>走得多：打折多，分低</T>
      {["3.1", "4.0", "6.2", "0", "0"].map((s, i) => (
        <T key={i} x={30 + i * 10} y={27} size={2.8} o={fog}>{s}</T>
      ))}
      <T x={65} y={36} size={2.8} color={MUTED} o={fog * enter(t, b.never)}>没走过：一直是 0</T>
      <T x={50} y={45} size={3.2} o={fog * enter(t, b.random)}>训练时留一部分随机乱走（探索率 ε）</T>
      <T x={50} y={54} size={2.2} color={MUTED} o={fog}>格里的数是示意</T>
      <T x={50} y={26} size={3.6} o={end}>看成绩时：不乱走</T>
      <T x={50} y={34} size={3.6} o={end * enter(t, b.best)}>每格挑 Q 值最高的方向</T>
    </>
  )
}

function Closing({ t, b }: StageProps) {
  const on = enter(t, b.do - 0.1)
  if (on <= 0.01) return null
  return (
    <>
      <Svg>
        {[26, 74].map((cx, k) => (
          <g key={cx} opacity={on * enter(t, k ? b.empty : b.you)}>
            {Array.from({ length: 9 }, (_, i) => (
              <rect key={i} x={cx - 9 + (i % 3) * 6} y={15 + Math.floor(i / 3) * 6} width={6} height={6} fill={!k && i ? "var(--muted)" : "none"} stroke={BORDER} strokeWidth={0.3} />
            ))}
          </g>
        ))}
      </Svg>
      <T x={26} y={38} size={3.2} o={on * enter(t, b.hidden)}>你走：看不见地图</T>
      <T x={74} y={38} size={3.2} o={enter(t, b.empty)}>一张空表从零练</T>
      <T x={50} y={46} size={3} o={enter(t, b.spread)}>盯住一：分数往回传到了哪</T>
      <T x={50} y={52} size={3} o={enter(t, b.lead)}>盯住二：照表走会走到哪</T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <ChapterOne {...p} />
      <Update {...p} />
      <Corridor {...p} />
      <Discount {...p} />
      <Closing {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "Q 学习", audio, timing, poster: timing.beats.third + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
