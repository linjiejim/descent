import { trace } from "@/lab/colors"
import { BLIND_TITLE } from "@/widgets/evals/JudgeBlindLab"
import { RECORD_TITLE } from "@/widgets/evals/JudgeRecordLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, Closing, FG, Line, MUTED, during, fade, move } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 评生成质量, five chapters. No result of the lesson's recording appears: the two paragraphs are drawn as blank
 * lines, and the only numbers are the paper's.
 * 1 没有标准答案: a multiple-choice card with a tick, then a written paragraph with a question mark; a person and
 *   a model appear as judges.
 * 2 成对比较: one paragraph with two different scores → two paragraphs side by side, one picked; the arena's
 *   anonymous pair and vote; wins gathered into a ranking.
 * 3 模型当裁判: the paragraphs stay, a judge box between; two bars, 85% and 81%.
 * 4 偏差: three words arrive; the two paragraphs trade places; both verdicts name the same one.
 * 5 往下: the two experiments.
 */

const CHAPTERS = chaptersOf(script, timing)
const DATA = trace.data
const BAD = trace.error
const C2 = trace.third

/** A paragraph drawn as lines, its top-left corner box centred at (x, y). */
function Para({ x, y, o, w = 24, h = 18, label, color = MUTED }: { x: number; y: number; o: number; w?: number; h?: number; label?: string; color?: string }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={h} o={o} stroke={color} sw={0.35} />
      <Svg>
        <g opacity={o}>
          {[0.9, 1, 0.75, 0.6].map((f, i) => (
            <path key={i} d={`M${x - w / 2 + 2} ${y - h / 2 + 5.5 + i * 2.8}h${(w - 4) * f}`} stroke={MUTED} strokeWidth={0.55} opacity={0.7} />
          ))}
        </g>
      </Svg>
      {label && (
        <T x={x} y={y - h / 2 + 2.4} size={2.6} color={color} weight={600} o={o}>
          {label}
        </T>
      )}
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.pairs + 0.5) return null
  const out = fade(t, b.pairs)
  return (
    <>
      <Box x={25} y={24} w={30} h={20} o={enter(t, b.mc, 0.4) * out} />
      {["A", "B ✓", "C"].map((s, i) => (
        <T key={s} x={25} y={19 + i * 5} size={3.4} weight={i === 1 ? 600 : 400} color={i === 1 ? DATA : FG} o={enter(t, b.mc + 0.2 * i, 0.3) * out}>
          {s}
        </T>
      ))}
      <Para x={72} y={24} o={enter(t, b.write, 0.4) * out} h={20} />
      <T x={72} y={39} size={7} weight={600} color={BAD} o={enter(t, b.noans, 0.3) * out}>
        ？
      </T>
      <T x={50} y={49} size={3.2} weight={600} o={enter(t, b.judge1, 0.3) * out}>
        得有人
      </T>
      <T x={63} y={49} size={3.2} weight={600} o={enter(t, b.judge2, 0.3) * out}>
        或模型来判
      </T>
    </>
  )
}

function Two({ t, b, still }: StageProps) {
  if (t < b.pairs - 0.2 || t > b.judge + 0.5) return null
  const out = fade(t, b.judge)
  const split = move(t, b.two, still)
  const arenaIn = enter(t, b.arena, 0.4)
  const rankIn = enter(t, b.many, 0.3)
  const first = out * (1 - arenaIn)
  return (
    <>
      <Para x={lerp(50, 27, split)} y={25} o={enter(t, b.score, 0.4) * first} label="回答" />
      <Para x={73} y={25} o={enter(t, b.two, 0.5) * first} label="另一段" />
      <T x={50} y={42} size={3.2} color={C2} o={during(t, b.seven, b.two) * out}>
        甲打 7 分
      </T>
      <T x={50} y={48} size={3.2} color={BAD} o={during(t, b.five, b.two) * out}>
        乙打 5 分
      </T>
      <T x={50} y={11} size={3.6} weight={600} o={enter(t, b.which, 0.3) * first}>
        哪个更好？
      </T>
      <Term x={50} y={44} word="成对比较" o={enter(t, b.term, 0.3) * first} />
      {/* the arena */}
      <T x={50} y={11} size={3} weight={500} o={arenaIn * out * (1 - rankIn)}>
        Chatbot Arena：两个匿名模型
      </T>
      <Para x={28} y={25} o={enter(t, b.anon, 0.4) * out * (1 - rankIn)} label="模型 ？" />
      <Para x={72} y={25} o={enter(t, b.anon, 0.4) * out * (1 - rankIn)} label="模型 ？" color={t > b.vote ? DATA : MUTED} />
      <T x={72} y={40} size={3} color={DATA} weight={600} o={enter(t, b.vote, 0.3) * out * (1 - rankIn)}>
        ↑ 用户投票
      </T>
      <T x={50} y={48} size={2.8} color={MUTED} o={enter(t, b.reveal, 0.3) * out * (1 - rankIn)}>
        投完才揭晓是谁
      </T>
      {/* wins into a ranking */}
      <T x={30} y={12} size={2.8} color={MUTED} o={enter(t, b.many + 0.35, 0.3) * out}>
        许多次胜负
      </T>
      {["甲 胜 乙", "丙 胜 甲", "乙 胜 丙", "甲 胜 丙"].map((s, i) => (
        <T key={s} x={30} y={19 + i * 5} size={3} o={enter(t, b.many + 0.35 + i * 0.25, 0.3) * out}>
          {s}
        </T>
      ))}
      <Line d="M42 26H54M52 24.2L54.2 26L52 27.8" p={(t - b.rank) / 0.5} o={out} />
      {["1  甲", "2  乙", "3  丙"].map((s, i) => (
        <T key={s} x={68} y={20 + i * 6} size={3.4} weight={600} o={enter(t, b.rank + i * 0.2, 0.3) * out}>
          {s}
        </T>
      ))}
      <T x={50} y={48} size={2.8} o={enter(t, b.square, 0.3) * out}>
        4 个模型 6 对，40 个模型 780 对
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.judge - 0.2 || t > b.bias + 0.5) return null
  const out = fade(t, b.bias)
  const bars = enter(t, b.paper, 0.4)
  return (
    <>
      <T x={22} y={24} size={3.4} weight={600} o={enter(t, b.cost, 0.3) * out * (1 - bars)}>
        请人评：贵
      </T>
      <Box x={70} y={24} w={24} h={11} o={enter(t, b.modelj, 0.4) * out * (1 - bars)} stroke={DATA} sw={0.5} />
      <T x={70} y={24} size={3.4} weight={600} color={DATA} o={enter(t, b.modelj, 0.4) * out * (1 - bars)}>
        模型裁判
      </T>
      <T x={50} y={11} size={3} weight={500} o={bars * out}>
        论文（2023）：去掉平局后的一致率
      </T>
      {[
        { at: b.g85, v: 85, y: 24, label: "裁判模型 和 人", c: DATA },
        { at: b.g81, v: 81, y: 36, label: "人 和 人", c: MUTED },
      ].map((r) => (
        <Svg key={r.label}>
          <rect x={34} y={r.y - 3} width={(r.v / 100) * 52 * enter(t, r.at, 0.7)} height={6} rx={0.8} fill={r.c} opacity={0.8 * out} stroke="none" />
        </Svg>
      ))}
      {[
        { at: b.g85, y: 24, label: "裁判模型和人", v: "85%" },
        { at: b.g81, y: 36, label: "人和人", v: "81%" },
      ].map((r) => (
        <T key={r.label} x={32} y={r.y} size={2.6} anchor="end" o={enter(t, r.at, 0.3) * out}>
          {r.label}
        </T>
      ))}
      <T x={84} y={24} size={3.4} weight={600} anchor="start" o={enter(t, b.g85, 0.3) * out}>
        85%
      </T>
      <T x={82} y={36} size={3.4} weight={600} anchor="start" o={enter(t, b.g81, 0.3) * out}>
        81%
      </T>
      <T x={50} y={47} size={3} o={enter(t, b.fifth, 0.3) * out}>
        专家之间大约每 5 对有 1 对看法不同
      </T>
    </>
  )
}

function Four({ t, b, still }: StageProps) {
  if (t < b.bias - 0.2 || t > b.todo1 + 0.5) return null
  const out = fade(t, b.todo1 - 0.4)
  const words = out * (1 - enter(t, b.sw - 0.3, 0.3))
  const trade = move(t, b.sw, still, 1.2)
  const pair = enter(t, b.sw, 0.4) * out
  return (
    <>
      {[
        { at: b.pos, x: 20, s: "位置" },
        { at: b.long, x: 50, s: "长度" },
        { at: b.self, x: 80, s: "自己写的" },
      ].map((w) => (
        <Box key={w.s} x={w.x} y={28} w={24} h={14} o={enter(t, w.at, 0.3) * words} stroke={BAD} sw={0.5} />
      ))}
      {[
        { at: b.pos, x: 20, s: "偏位置" },
        { at: b.long, x: 50, s: "偏长的" },
        { at: b.self, x: 80, s: "偏自己写的" },
      ].map((w) => (
        <T key={w.s} x={w.x} y={28} size={3.6} weight={600} color={BAD} o={enter(t, w.at, 0.3) * words}>
          {w.s}
        </T>
      ))}
      <T x={50} y={12} size={3} weight={500} o={enter(t, b.lean, 0.3) * words}>
        裁判也会偏
      </T>
      <Para x={lerp(30, 70, trade)} y={27 - 7 * Math.sin(Math.PI * trade)} o={pair} label="X" color={DATA} />
      <Para x={lerp(70, 30, trade)} y={27 + 7 * Math.sin(Math.PI * trade)} o={pair} label="Y" color={C2} />
      <T x={50} y={10} size={3} weight={500} o={enter(t, b.sw, 0.3) * out}>
        交换顺序，再评一次
      </T>
      <T x={50} y={40} size={3.2} weight={600} color={DATA} o={enter(t, b.same, 0.3) * out}>
        两次都选 X → X 赢
      </T>
      <T x={50} y={47} size={3.2} weight={600} o={enter(t, b.tie, 0.3) * out}>
        否则记平
      </T>
      <T x={50} y={53} size={2.6} color={MUTED} o={enter(t, b.nope, 0.3) * out}>
        长度、自家偏好：换顺序查不出，拿人评过的样本对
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
        { at: b.blind, title: BLIND_TITLE, watch: "看完再揭晓里面的秘密", color: DATA },
        { at: b.record, title: RECORD_TITLE, watch: "盯住：换了顺序，结论变不变", color: C2 },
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

export const film: LessonFilmDef = { title: "评生成质量", audio, timing, poster: timing.beats.g81 + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
