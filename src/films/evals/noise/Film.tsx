import { trace } from "@/lab/colors"
import { BARS_TITLE } from "@/widgets/evals/NoiseBarsLab"
import { DUEL_TITLE } from "@/widgets/evals/NoiseDuelLab"
import { pct0, pts1, signed } from "@/widgets/evals/noise-format"
import { DISC, DISC_INDEPENDENT, GAP, N_GAME, boxes, P_STRONG, P_WEAK, Z95, difference, exam, kinds, questionsFor, varPaired, varUnpaired } from "@/widgets/evals/noise"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, Closing, FG, MUTED, during, fade, move } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 榜单差 1 分是不是噪声, five chapters. Batches are the lesson's own simulation, on seeds neither experiment uses
 * (900, 902); the game's rounds are never shown.
 * 1 差 1 分: two score cards 72 and 71 → 100 questions under them → each score becomes a point with ±1 standard error
 *   on one line, the two bars overlapping.
 * 2 分数会晃: the cards turn into the set truth 71% / 70%; batch one (+1) and batch two (−3) land as dots on a
 *   difference axis, either side of zero.
 * 3 配对比较: the first batch's hundred questions as a grid in four boxes; the agreeing ones fade; the one-only
 *   questions gather into two columns, 5 against 4; two ±1 SE bars (3.0 paired, 6.4 unpaired).
 * 4 要多少题: two 95% bars (from the setting's own variances) shrink as the question count climbs; 2700 and 16000;
 *   then the two models independent: the bars are the same.
 * 5 往下: the two experiments by their titles.
 */

const CHAPTERS = chaptersOf(script, timing)
const DATA = trace.data
const WEAK = trace.third
const PAIR_C = trace.data
const SEP_C = trace.fourth

const FIRST = exam(900, N_GAME)
const SECOND = exam(902, N_GAME)
const SE70 = Math.sqrt(P_WEAK * (1 - P_WEAK) / N_GAME)
const D1 = difference(FIRST)
const D2 = difference(SECOND)
const GRID = kinds(900, N_GAME)

/** Standard error of the difference at n questions, from the setting itself. */
const half = (variance: number, n: number) => Z95 * Math.sqrt(variance / n)
const NEED_P = questionsFor(varPaired())
const NEED_U = questionsFor(varUnpaired)

export const FILM_NUMBERS = {
  first: { strong: FIRST.strong, weak: FIRST.weak, onlyStrong: FIRST.counts[1], onlyWeak: FIRST.counts[2], paired: pts1(D1.sePaired), unpaired: pts1(D1.seUnpaired), diff: signed(D1.diff) },
  second: { strong: SECOND.strong, weak: SECOND.weak, diff: signed(D2.diff) },
  truth: [pct0(P_STRONG), pct0(P_WEAK)],
  need: { paired: NEED_P, unpaired: NEED_U },
}

/** A score card. */
function Card({ x, y, name, score, o }: { x: number; y: number; name: string; score: string; o: number }) {
  return (
    <>
      <Box x={x} y={y} w={20} h={13} o={o} />
      <T x={x} y={y - 3} size={2.6} color={MUTED} o={o}>
        {name}
      </T>
      <T x={x} y={y + 2.4} size={6} weight={600} o={o} className="tabular">
        {score}
      </T>
    </>
  )
}

function One({ t, b, still }: StageProps) {
  if (t > b.rig + 0.5) return null
  const out = fade(t, b.rig)
  const up = move(t, b.stat, still)
  // 60…80 points → x 10…90
  const X = (v: number) => 10 + ((v - 60) / 20) * 80
  return (
    <>
      <Card x={lerp(35, 30, up)} y={lerp(27, 15, up)} name="模型甲" score={String(FIRST.strong)} o={enter(t, b.a72, 0.3) * out} />
      <Card x={lerp(65, 70, up)} y={lerp(27, 15, up)} name="模型乙" score={String(FIRST.weak)} o={enter(t, b.b71, 0.3) * out} />
      <T x={50} y={lerp(27, 15, up)} size={6} weight={600} o={during(t, b.who, b.stat) * out}>
        ？
      </T>
      <Svg>
        {Array.from({ length: N_GAME }, (_, i) => (
          <rect key={i} x={37 + (i % 20) * 1.3} y={39 + Math.floor(i / 20) * 1.3} width={1} height={1} rx={0.15} fill={MUTED} stroke="none" opacity={0.75 * enter(t, b.hundred + i * 0.006, 0.2) * (1 - up)} />
        ))}
      </Svg>
      <T x={50} y={49} size={2.6} color={MUTED} o={enter(t, b.hundred, 0.3) * (1 - up)}>
        {N_GAME} 道题
      </T>
      <Svg>
        <g opacity={enter(t, b.se46, 0.4) * out}>
          <path d="M10 44H90" stroke={MUTED} strokeWidth={0.2} />
          {[60, 65, 70, 75, 80].map((v) => (
            <path key={v} d={`M${X(v)} 44v0.9`} stroke={MUTED} strokeWidth={0.2} />
          ))}
          {[
            { v: FIRST.strong, y: 30, c: DATA },
            { v: FIRST.weak, y: 37, c: WEAK },
          ].map((s) => (
            <g key={s.v}>
              <path d={`M${X(s.v - SE70 * 100)} ${s.y}H${X(s.v + SE70 * 100)}`} stroke={s.c} strokeWidth={1} strokeLinecap="round" opacity={0.7} />
              <circle cx={X(s.v)} cy={s.y} r={1.2} fill={s.c} />
            </g>
          ))}
        </g>
      </Svg>
      {[60, 65, 70, 75, 80].map((v) => (
        <T key={v} x={X(v)} y={47.4} size={2.4} color={MUTED} o={enter(t, b.se46, 0.4) * out} className="tabular">
          {`${v}%`}
        </T>
      ))}
      <T x={14} y={30} size={2.6} color={DATA} o={enter(t, b.se46, 0.4) * out}>
        甲
      </T>
      <T x={14} y={37} size={2.6} color={WEAK} o={enter(t, b.se46, 0.4) * out}>
        乙
      </T>
      <T x={50} y={24} size={3.2} weight={600} o={enter(t, b.se46, 0.4) * out}>
        各带约 ±{pts1(SE70)} 个百分点（一个标准误）
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.rig - 0.2 || t > b.pair + 0.5) return null
  const out = fade(t, b.pair)
  const X = (v: number) => 50 + v * 5
  return (
    <>
      <T x={50} y={10} size={2.8} color={MUTED} o={enter(t, b.sim, 0.3) * out}>
        模拟里预先定好的真实正确率
      </T>
      <Card x={32} y={19} name="强的模型" score={FILM_NUMBERS.truth[0]} o={enter(t, b.p71, 0.3) * out} />
      <Card x={68} y={19} name="弱的模型" score={FILM_NUMBERS.truth[1]} o={enter(t, b.p70, 0.3) * out} />
      <T x={50} y={32} size={3} o={during(t, b.draw, b.first)}>
        每道题独立随机抽
      </T>
      <T x={50} y={39} size={3} o={during(t, b.disc, b.first)}>
        {`题库里 ${pct0(DISC)} 的题一对一错`}
      </T>
      <T x={50} y={46} size={2.8} o={during(t, b.shares, b.first)}>
        {`强的独对占全库 ${pct0(boxes().onlyStrong)}，弱的占 ${pct0(boxes().onlyWeak)}`}
      </T>
      <Svg>
        <g opacity={enter(t, b.first, 0.4) * out}>
          <path d="M14 46H86" stroke={MUTED} strokeWidth={0.2} />
          <path d={`M${X(0)} 33V47`} stroke={FG} strokeWidth={0.3} />
          <path d={`M${X(GAP * 100)} 33V46`} stroke={FG} strokeWidth={0.3} strokeDasharray="0.9 0.7" />
          <circle cx={X(D1.diff * 100)} cy={35} r={1.5} fill={DATA} opacity={enter(t, b.up1, 0.3)} />
          <circle cx={X(D2.diff * 100)} cy={42} r={1.5} fill={WEAK} opacity={enter(t, b.down3, 0.3)} />
        </g>
      </Svg>
      <T x={X(0)} y={50} size={2.4} color={MUTED} o={enter(t, b.first, 0.4) * out}>
        0：同分
      </T>
      <T x={14} y={50} size={2.4} color={MUTED} anchor="start" o={enter(t, b.first, 0.4) * out}>
        ← 弱的更高
      </T>
      <T x={86} y={50} size={2.4} color={MUTED} anchor="end" o={enter(t, b.first, 0.4) * out}>
        强的更高 →
      </T>
      <T x={X(D1.diff * 100) + 3} y={35} size={2.8} anchor="start" color={DATA} o={enter(t, b.up1, 0.3) * out}>
        {`第一批 ${FIRST.strong} 比 ${FIRST.weak}：${FILM_NUMBERS.first.diff}`}
      </T>
      <T x={X(D2.diff * 100) - 3} y={42} size={2.8} anchor="end" color={WEAK} o={enter(t, b.down3, 0.3) * out}>
        {`第二批 ${SECOND.strong} 比 ${SECOND.weak}：${FILM_NUMBERS.second.diff}`}
      </T>
      <T x={50} y={29} size={3.2} weight={600} o={enter(t, b.only1, 0.3) * out}>
        真实差距只有 {Math.round(GAP * 100)} 分（虚线）
      </T>
    </>
  )
}

const FILL = ["var(--muted-foreground)", DATA, WEAK, "none"]
function Three({ t, b, still }: StageProps) {
  if (t < b.pair - 0.2 || t > b.more + 0.5) return null
  const out = fade(t, b.more)
  const drop = enter(t, b.noeff, 0.6)
  const gather = move(t, b.split, still)
  const bars = enter(t, b.sep, 0.4)
  let s = 0
  let w = 0
  const X = (v: number) => 56 + v * 3.2
  return (
    <>
      <Svg>
        <g opacity={enter(t, b.pair + 0.2, 0.4) * out * (1 - bars * 0.55)}>
          {GRID.map((k, i) => {
            const gx = 8 + (i % 10) * 3.4
            const gy = 11 + Math.floor(i / 10) * 3.4
            let tx = gx
            let ty = gy
            if (k === 1 || k === 2) {
              const n = k === 1 ? s++ : w++
              tx = k === 1 ? 14 : 24
              ty = 15 + n * 4.2
            }
            const one = k === 1 || k === 2
            return (
              <rect
                key={i}
                x={lerp(gx, tx, one ? gather : 0)}
                y={lerp(gy, ty, one ? gather : 0)}
                width={2.8}
                height={2.8}
                rx={0.4}
                fill={FILL[k]}
                fillOpacity={k === 0 ? 0.35 : 1}
                stroke={k === 3 ? MUTED : "none"}
                strokeWidth={0.2}
                opacity={one ? 1 : 1 - Math.max(drop * 0.7, gather)}
              />
            )
          })}
        </g>
      </Svg>
      {[
        { at: b.bothR, label: "两个都对", c: MUTED, y: 17 },
        { at: b.bothW, label: "两个都错", c: MUTED, y: 22 },
        { at: b.noeff, label: "对分差没影响", c: FG, y: 27 },
      ].map((l) => (
        <T key={l.label} x={50} y={l.y} size={3} anchor="start" color={l.c} o={during(t, l.at, b.split) * out}>
          {l.label}
        </T>
      ))}
      <T x={15.4} y={47} size={2.8} color={DATA} o={enter(t, b.o5, 0.3) * out * (1 - bars * 0.55)}>
        {`强独对 ${FIRST.counts[1]}`}
      </T>
      <T x={25.4} y={51} size={2.8} color={WEAK} o={enter(t, b.o4, 0.3) * out * (1 - bars * 0.55)}>
        {`弱独对 ${FIRST.counts[2]}`}
      </T>
      <T x={66} y={16} size={3} weight={600} o={enter(t, b.byQ, 0.3) * out}>
        这一批分差 {FILM_NUMBERS.first.diff} 的标准误
      </T>
      <Svg>
        <g opacity={out}>
          <path d={`M${X(0)} 21V43`} stroke={FG} strokeWidth={0.25} opacity={enter(t, b.sep, 0.3)} />
          {[
            { se: D1.sePaired, y: 27, c: PAIR_C, o: enter(t, b.se3, 0.3) },
            { se: D1.seUnpaired, y: 37, c: SEP_C, o: enter(t, b.se64, 0.3) },
          ].map((r) => (
            <g key={r.y} opacity={r.o}>
              <path d={`M${X((D1.diff - r.se) * 100)} ${r.y}H${X((D1.diff + r.se) * 100)}`} stroke={r.c} strokeWidth={1.4} strokeLinecap="round" opacity={0.75} />
              <circle cx={X(D1.diff * 100)} cy={r.y} r={1.3} fill={r.c} />
            </g>
          ))}
        </g>
      </Svg>
      <T x={X(0)} y={46} size={2.4} color={MUTED} o={enter(t, b.sep, 0.3) * out}>
        0
      </T>
      <T x={58} y={31.5} size={2.8} anchor="start" color={PAIR_C} o={enter(t, b.se3, 0.3) * out}>
        {`逐题算差：${FILM_NUMBERS.first.paired}`}
      </T>
      <T x={58} y={41.5} size={2.8} anchor="start" color={SEP_C} o={enter(t, b.se64, 0.3) * out}>
        {`当两场无关的考试：${FILM_NUMBERS.first.unpaired}`}
      </T>
      <Term x={66} y={50} word="配对比较" gloss="分差没变，误差条窄了" size={3.8} o={enter(t, b.paired, 0.3) * out} />
    </>
  )
}

function Four({ t, b, still }: StageProps) {
  if (t < b.more - 0.2 || t > b.todo1 + 0.5) return null
  const out = fade(t, b.todo1)
  // the question count: 100 → 1000 (「题数变多」) → the paired requirement → the unpaired one
  const logN = lerp(lerp(lerp(2, 3, move(t, b.grow, still, 1.4)), Math.log10(NEED_P), move(t, b.n27, still, 0.6)), Math.log10(NEED_U), move(t, b.n16, still, 0.8))
  const n = Math.round(10 ** logN)
  const indep = move(t, b.indep, still)
  const vp = lerp(varPaired(), varPaired(DISC_INDEPENDENT), indep)
  const X = (v: number) => 50 + v * 3
  const rows = [
    { name: "配对", h: half(vp, n), y: 24, c: PAIR_C },
    { name: "不配对", h: half(varUnpaired, n), y: 34, c: SEP_C },
  ]
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.more, 0.3) * out} className="tabular">
        {`题数 ${n}`}
      </T>
      <T x={50} y={16} size={2.6} color={MUTED} o={enter(t, b.more, 0.3) * out}>
        按设定算的近似 95% 置信区间半宽
      </T>
      <Svg>
        <g opacity={enter(t, b.more, 0.4) * out}>
          <path d={`M${X(0)} 20V40`} stroke={FG} strokeWidth={0.25} />
          {rows.map((r) => (
            <g key={r.name}>
              <path d={`M${X(Math.max(-13, (GAP - r.h) * 100))} ${r.y}H${X(Math.min(13, (GAP + r.h) * 100))}`} stroke={r.c} strokeWidth={1.6} strokeLinecap="round" opacity={0.75} />
              <circle cx={X(GAP * 100)} cy={r.y} r={1.3} fill={r.c} />
            </g>
          ))}
        </g>
      </Svg>
      {rows.map((r) => (
        <T key={r.name} x={8} y={r.y} size={2.8} anchor="start" color={r.c} o={enter(t, b.more, 0.4) * out}>
          {`${r.name} ±${pts1(r.h)}`}
        </T>
      ))}
      <T x={X(0)} y={43} size={2.4} color={MUTED} o={enter(t, b.more, 0.4) * out}>
        0
      </T>
      <T x={30} y={49} size={3.4} weight={600} color={PAIR_C} o={enter(t, b.n27, 0.3) * out * fade(t, b.howAlike)}>
        配对：约 {Math.round(NEED_P / 100) * 100} 题
      </T>
      <T x={70} y={49} size={3.4} weight={600} color={SEP_C} o={enter(t, b.n16, 0.3) * out * fade(t, b.howAlike)}>
        不配对：约 {(NEED_U / 10000).toFixed(1)} 万题
      </T>
      <T x={50} y={49} size={3.2} weight={600} o={enter(t, b.indep, 0.3) * out}>
        各错各的，按设定算需要的题数相同
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  return (
    <Closing
      t={t}
      at={b.todo1}
      items={[
        { at: b.game, title: DUEL_TITLE, watch: "判完看：挑分高的，长远看能判对几成", color: trace.third },
        { at: b.lab2, title: BARS_TITLE, watch: "拖题数，看哪一条先离开 0", color: trace.data },
      ]}
    />
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <One {...p} />
      <Two {...p} />
      <Three {...p} />
      <Four {...p} />
      <Five {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "榜单差 1 分是不是噪声", audio, timing, poster: timing.beats.paired + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
