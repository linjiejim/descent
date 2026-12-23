import * as React from "react"
import { trace } from "@/lab/colors"
import { LAB_TITLE } from "@/widgets/evals/BenchmarksLab"
import { EXAM, FRESH, N } from "@/widgets/evals/benchmarks"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, Closing, FG, Line, MUTED, during, fade, move } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 基准怎么坏掉, five chapters. No score of the experiment's models is shown: the reader works them out.
 * 1 基准: two models and one paper of questions → ticks count up → the paper is named 基准, then a board.
 * 2 污染: the paper's questions drift into a pile of text the model reads → memorised ticks → 污染; then GSM1k's
 *   two papers, the lower bar 8 points short for some models.
 * 3 怎么查: three tools, each acting on one real exam question (from the experiment's own paper).
 * 4 饱和: bars climbing to the ceiling, then a board that drops all but the best entry.
 * 5 往下: the experiment.
 */

const CHAPTERS = chaptersOf(script, timing)
const DATA = trace.data
const BAD = trace.error
const Q = EXAM[0]
const Q2 = FRESH[0]
export const FILM_NUMBERS = { n: N, q: `${Q[0]}+${Q[1]}=`, reworded: `${Q[0]}加${Q[1]}得`, fresh: `${Q2[0]}+${Q2[1]}=` }

/** A page of questions: rows of lines, ticked from the top as `ticks` goes up. */
function Paper({ x, y, o, ticks = 0, label }: { x: number; y: number; o: number; ticks?: number; label?: string }) {
  return (
    <>
      <Box x={x} y={y} w={18} h={24} o={o} />
      <Svg>
        <g opacity={o}>
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <path d={`M${x - 7} ${y - 8 + i * 3.4}h10`} stroke={MUTED} strokeWidth={0.5} />
              {ticks > i && <path d={`M${x + 4.5} ${y - 8.4 + i * 3.4}l1 1l2 -2.2`} stroke={DATA} strokeWidth={0.45} fill="none" />}
            </g>
          ))}
        </g>
      </Svg>
      {label && (
        <T x={x} y={y + 15} size={2.8} weight={600} o={o}>
          {label}
        </T>
      )}
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.leak + 0.5) return null
  const out = fade(t, b.leak)
  const ticks = enter(t, b.count, 1.6) * 6
  return (
    <>
      {[20, 80].map((x, i) => (
        <Box key={x} x={x} y={25} w={16} h={8} o={enter(t, b.two + i * 0.2, 0.3) * out} />
      ))}
      {["模型甲", "模型乙"].map((n, i) => (
        <T key={n} x={i ? 80 : 20} y={25} size={3} o={enter(t, b.two + i * 0.2, 0.3) * out}>
          {n}
        </T>
      ))}
      <Paper x={50} y={24} o={enter(t, b.same, 0.4) * out} ticks={ticks} />
      <Line d="M30 25H39" p={(t - b.same) / 0.5} o={out} />
      <Line d="M70 25H61" p={(t - b.same) / 0.5} o={out} />
      <Term x={50} y={43} word="基准" gloss="固定的题 + 判分办法" o={enter(t, b.bench, 0.3) * out} />
      <T x={80} y={43} size={3} weight={600} o={enter(t, b.board, 0.3) * out}>
        榜单：1. 甲 2. 乙
      </T>
    </>
  )
}

function Two({ t, b, still }: StageProps) {
  if (t < b.leak - 0.2 || t > b.check + 0.5) return null
  const out = fade(t, b.check)
  const slide = move(t, b.mix, still, 1.2)
  const gsm = enter(t, b.paper, 0.4)
  const early = out * (1 - gsm)
  return (
    <>
      <Box x={70} y={27} w={36} h={28} o={enter(t, b.leak, 0.4) * early} />
      <T x={70} y={16} size={2.8} color={MUTED} o={enter(t, b.leak, 0.4) * early}>
        模型读过的语料
      </T>
      <Svg>
        <g opacity={enter(t, b.leak, 0.4) * early}>
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d={`M55 ${20 + i * 2.6}h${12 + ((i * 7) % 16)}`} stroke={MUTED} strokeWidth={0.45} />
          ))}
        </g>
      </Svg>
      <Paper x={25} y={28} o={early} label="考题" />
      <Box x={lerp(25, 70, slide)} y={lerp(28, 33, slide)} w={14} h={4} o={enter(t, b.public, 0.3) * early} stroke={BAD} sw={0.5} />
      <T x={lerp(25, 70, slide)} y={lerp(28, 33, slide)} size={2.6} color={BAD} o={enter(t, b.public, 0.3) * early}>
        {FILM_NUMBERS.q}
      </T>
      <T x={50} y={47} size={3} weight={500} o={during(t, b.memo, b.term - 0.2) * out}>
        考场上见过原题，靠记住就能答
      </T>
      <Term x={25} y={48} word="污染" o={enter(t, b.term, 0.3) * early} color={BAD} />
      <T x={50} y={12} size={3} color={FG} o={gsm * out}>
        GSM1k 论文（2024）：照 GSM8k 另出新题
      </T>
      {[
        { y: 24, label: "原卷 GSM8k", w: 50, at: b.paper, c: MUTED },
        { y: 34, label: "新题 GSM1k", w: 44.4, at: b.newset, c: DATA },
      ].map((r) => (
        <Svg key={r.label}>
          <rect x={30} y={r.y - 2.5} width={r.w * enter(t, r.at, 0.8)} height={5} rx={0.8} fill={r.c} opacity={0.8 * gsm * out} stroke="none" />
        </Svg>
      ))}
      <T x={28} y={24} size={2.6} anchor="end" o={gsm * out}>
        原卷
      </T>
      <T x={28} y={34} size={2.6} anchor="end" o={enter(t, b.newset, 0.3) * out}>
        新题
      </T>
      <T x={50} y={44} size={3.6} weight={600} color={DATA} o={enter(t, b.drop8, 0.3) * out}>
        有些模型最多低 8 个百分点
      </T>
      <T x={50} y={50} size={3} color={MUTED} o={enter(t, b.most, 0.3) * out}>
        很多最强的模型几乎不掉（条长为示意）
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.check - 0.2 || t > b.full + 0.5) return null
  const out = fade(t, b.full)
  const cols = [
    { at: b.dup, x: 20, title: "查重", sub: "训练数据里找原文", q: FILM_NUMBERS.q },
    { at: b.reword, x: 50, title: "换写法", sub: "同一道题，换个写法", q: FILM_NUMBERS.reworded },
    { at: b.fresh, x: 80, title: "换新题", sub: "同类，没出现过的", q: FILM_NUMBERS.fresh },
  ]
  return (
    <>
      <T x={50} y={11} size={3.2} weight={500} o={enter(t, b.check, 0.3) * out}>
        考题：{FILM_NUMBERS.q}
      </T>
      {cols.map((c) => (
        <Box key={c.title} x={c.x} y={28} w={26} h={24} o={enter(t, c.at, 0.4) * out} />
      ))}
      {cols.map((c) => (
        <T key={c.title} x={c.x} y={21} size={3.6} weight={600} color={DATA} o={enter(t, c.at, 0.4) * out}>
          {c.title}
        </T>
      ))}
      {cols.map((c) => (
        <T key={c.sub} x={c.x} y={28} size={2.4} color={MUTED} o={enter(t, c.at, 0.4) * out}>
          {c.sub}
        </T>
      ))}
      {cols.map((c) => (
        <T key={c.q} x={c.x} y={35} size={3.2} weight={500} o={enter(t, c.at + 0.4, 0.4) * out}>
          {c.q}
        </T>
      ))}
      <T x={50} y={46} size={3.2} weight={600} o={enter(t, b.blind, 0.3) * out}>
        每一种都有盲区
      </T>
      <T x={20} y={51} size={2.4} color={MUTED} o={enter(t, b.need, 0.3) * out}>
        得看得到训练数据
      </T>
      <T x={65} y={51} size={2.4} color={MUTED} o={enter(t, b.need + 0.8, 0.3) * out}>
        得看漏进去的是什么
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.full - 0.2 || t > b.todo1 + 0.5) return null
  const out = fade(t, b.todo1 - 0.4)
  const rise = enter(t, b.old, 2.2)
  const chase = enter(t, b.goal, 0.4)
  const bars = [62, 71, 78, 84]
  const versions = [74, 79, 72, 86, 77]
  return (
    <>
      <Line d="M15 14H85" p={enter(t, b.full, 0.6)} color={FG} o={out * (1 - chase)} dash="1 0.8" />
      <T x={85} y={11} size={2.4} anchor="end" color={MUTED} o={enter(t, b.full, 0.3) * out * (1 - chase)}>
        满分（示意）
      </T>
      <Svg>
        <g opacity={enter(t, b.full, 0.4) * out * (1 - chase)}>
          {bars.map((v, i) => {
            const h = (lerp(v, 93 + i * 0.8, rise) / 100) * 30
            return <rect key={i} x={24 + i * 14} y={44 - h} width={8} height={h} rx={0.8} fill={DATA} opacity={0.75} stroke="none" />
          })}
        </g>
      </Svg>
      <Term x={50} y={50} word="饱和" gloss="挤在顶上，分不出高下" size={3.4} o={enter(t, b.term2, 0.3) * out * (1 - chase)} />
      <T x={50} y={11} size={3} weight={500} o={enter(t, b.goal, 0.3) * out}>
        榜单成了目标（示意）
      </T>
      {versions.map((v, i) => {
        const best = v === Math.max(...versions)
        const gone = best ? 0 : enter(t, b.withdraw, 0.5)
        const x = 18 + i * 16
        return (
          <Box key={i} x={x} y={27} w={13} h={10} o={enter(t, b.private + i * 0.12, 0.3) * out * (1 - gone * 0.85)} stroke={best && t > b.withdraw ? DATA : MUTED} sw={best && t > b.withdraw ? 0.6 : 0.25} />
        )
      })}
      {versions.map((v, i) => {
        const best = v === Math.max(...versions)
        const gone = best ? 0 : enter(t, b.withdraw, 0.5)
        return (
          <React.Fragment key={v}>
            <T x={18 + i * 16} y={24.8} size={2.4} color={MUTED} o={enter(t, b.private + i * 0.12, 0.3) * out * (1 - gone * 0.85)}>
              版本 {i + 1}
            </T>
            <T x={18 + i * 16} y={29} size={3.4} weight={600} o={enter(t, b.private + i * 0.12, 0.3) * out * (1 - gone * 0.85)}>
              {v}
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={40} size={2.8} color={MUTED} o={enter(t, b.private, 0.3) * out}>
        同一家模型，发布前私下测多个版本
      </T>
      <T x={50} y={47} size={3.2} weight={600} color={DATA} o={enter(t, b.withdraw, 0.3) * out}>
        只留最好的那个上榜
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
        { at: b.case, title: LAB_TITLE, watch: "每张是一个很小的加法模型", color: BAD },
        { at: b.three, title: "三次取证，然后指认", watch: "两个案子都做完：哪项两次都管用", color: DATA },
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

export const film: LessonFilmDef = { title: "基准怎么坏掉", audio, timing, poster: timing.beats.blind + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
