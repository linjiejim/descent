import * as React from "react"
import { trace } from "@/lab/colors"
import { DATA as RUNS, MILLION, kept } from "@/widgets/frontier/beyond-attention-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, SUNK, fade } from "../../transformer/chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 注意力之外, five chapters.
 * 1 全看的账: a row of positions, the last one reaching back to all; the cache strip under it; the count for a
 *   million positions; two alternatives, open question.  → the row of positions stays: chapter 2.
 * 2 并进一张表: the positions drop into one table of fixed size; a query reads it.  → the table stays: chapter 3.
 * 3 状态与混合: a state passed along step by step; an input-dependent gate; layers mixed 3 to 1.
 * 4 同时填很多位置: a row of masked cells, filled in three rounds (a drawing, not a model's output).
 * 5 往下: the lookup task with pairs made up for the picture (none from the test set), the two readouts, the two accounts.
 * Not said: any accuracy (the reader bets on one).
 */

const DATA = trace.data
const ATT = trace.good
const N = 12
const X = (i: number) => 14 + i * 6.4
const num = (x: number) => x.toLocaleString("zh-CN")

function Row({ y, o = 1, t, from = 0 }: { y: number; o?: number; t: number; from?: number }) {
  return (
    <>
      {Array.from({ length: N }, (_, i) => (
        <Box key={i} x={X(i)} y={y} w={4.6} h={4.6} o={o * enter(t, from + i * 0.05, 0.3)} stroke={DATA} />
      ))}
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.linear + 0.6) return null
  const out = fade(t, b.linear)
  const second = fade(t, b.ways - 0.4)
  return (
    <>
      <Row y={20} t={t} o={out * second} from={0.2} />
      {Array.from({ length: N - 1 }, (_, i) => (
        <Line key={i} d={`M${X(N - 1)} 17Q${(X(i) + X(N - 1)) / 2} ${17 - (N - i) * 0.9} ${X(i)} 17`} p={(t - b.back - i * 0.04) / 0.6} o={out * second} />
      ))}
      {Array.from({ length: N }, (_, i) => (
        <React.Fragment key={i}>
          <Box x={X(i)} y={28} w={4.6} h={3} rx={0.3} o={enter(t, b.keep - 0.6 + i * 0.07, 0.25) * out * second} fill={SUNK} stroke={ATT} />
        </React.Fragment>
      ))}
      <T x={50} y={34} size={2.8} o={enter(t, b.keep, 0.3) * out * second}>
        每个位置的键和值都留着
      </T>
      <T x={50} y={43} size={4.4} weight={600} o={enter(t, b.huge - 0.3, 0.3) * out * second}>
        {MILLION / 10_000} 万个位置：{num(kept("soft", MILLION))} 个数
      </T>
      <T x={50} y={49} size={2.6} color={MUTED} o={enter(t, b.huge, 0.3) * out * second}>
        按本节小模型的尺寸算（{RUNS.layers} 层、宽 {RUNS.width}）
      </T>
      {["线性注意力", "状态空间模型"].map((n, i) => (
        <Part key={n} x={36 + i * 28} y={26} w={24} h={9} label={n} color={DATA} o={enter(t, b.ways + i * 0.2, 0.3) * out} />
      ))}
      <T x={50} y={42} size={3.4} weight={600} o={enter(t, b.unsure, 0.3) * out}>
        能不能取代全看：还没有定论
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.linear - 0.1 || t > b.ssm + 0.6) return null
  const out = fade(t, b.ssm)
  const mix = easeInOut((t - b.mixup) / 0.8)
  return (
    <>
      <Term x={24} y={11} word="线性注意力" o={enter(t, b.lin, 0.3) * out} size={3.8} />
      <Row y={20} t={t} o={out} from={b.linear} />
      {Array.from({ length: N }, (_, i) => (
        <Line key={i} d={`M${X(i)} 22.5L50 31`} p={(t - b.add - i * 0.1) / 0.5} o={out * fade(t, b.read - 0.2)} />
      ))}
      {Array.from({ length: 16 }, (_, i) => {
        const r = Math.floor(i / 4), c = i % 4
        return <Box key={i} x={44 + c * 4} y={33 + r * 4} w={3.6} h={3.6} rx={0.3} o={enter(t, b.add + 0.2, 0.4) * out} stroke={ATT} fill={mix > 0.3 && (i * 7) % 5 < 2 ? DATA : SUNK} />
      })}
      <T x={33} y={39} size={2.8} anchor="end" o={enter(t, b.add + 0.3, 0.3) * out}>
        一张表
      </T>
      <Line d="M76 39H61" p={enter(t, b.read, 0.5)} o={out} color={FG} sw={0.5} />
      <Part x={83} y={39} w={13} h={7} label="查询" color={DATA} o={enter(t, b.read - 0.2, 0.3) * out} />
      <T x={83} y={30} size={2.8} o={enter(t, b.same, 0.3) * fade(t, b.twok - 0.3) * out}>
        大小定死
      </T>
      <T x={83} y={28} size={3} weight={600} o={enter(t, b.twok - 0.2, 0.3) * out}>
        大状态：{num(kept("linear16", 65))} 个数
      </T>
      <T x={83} y={32.5} size={2.6} color={MUTED} o={enter(t, b.twok, 0.3) * out}>
        前文多长都是它
      </T>
      <T x={20} y={48} size={3.2} weight={600} o={enter(t, b.mixup, 0.3) * out}>
        叠在一起，取出来可能会串
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.ssm - 0.1 || t > b.diff + 0.6) return null
  const out = fade(t, b.diff)
  const first = fade(t, b.stack - 0.4)
  return (
    <>
      <Term x={50} y={12} word="状态空间模型" o={enter(t, b.ssmw, 0.3) * first * out} size={3.8} />
      {[0, 1, 2, 3].map((i) => (
        <React.Fragment key={i}>
          <Part x={18 + i * 21} y={28} w={12} h={8} label="状态" color={ATT} o={enter(t, b.step + i * 0.35, 0.3) * first * out} fill={SUNK} />
          <Box x={18 + i * 21} y={42} w={6} h={5} o={enter(t, b.step + i * 0.35, 0.3) * first * out} stroke={DATA} />
          <Line d={`M${18 + i * 21} 39.5V32`} p={enter(t, b.step + i * 0.35, 0.4)} o={first * out} />
          {i < 3 && <Line d={`M${24 + i * 21} 28H${33 + i * 21}`} p={enter(t, b.step + i * 0.35 + 0.2, 0.3)} o={first * out} color={FG} sw={0.4} />}
        </React.Fragment>
      ))}
      <T x={50} y={19} size={3} weight={600} o={enter(t, b.mambaw, 0.3) * first * out}>
        Mamba：当前输入决定记什么、忘什么
      </T>
      <T x={50} y={50} size={2.6} color={MUTED} o={enter(t, b.gate, 0.3) * fade(t, b.nokv - 0.2) * first * out}>
        下面的方块是输入
      </T>
      <T x={50} y={50} size={2.8} o={enter(t, b.nokv, 0.3) * first * out}>
        过去的键和值不用存
      </T>
      {["省钱层", "省钱层", "省钱层", "全看层"].map((n, i) => (
        <Part key={i} x={38} y={45 - i * 8} w={30} h={6.4} label={n} color={n === "全看层" ? DATA : ATT} o={enter(t, b.stack + i * 0.15 - 0.2, 0.3) * out} />
      ))}
      <T x={72} y={25} size={3.4} weight={600} o={enter(t, b.stack, 0.3) * out}>
        混着用
      </T>
      <T x={72} y={32} size={2.8} color={MUTED} o={enter(t, b.full, 0.3) * out}>
        例：每 3 层夹 1 层全看
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.diff - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  const n = 10
  // which round fills each cell: a drawing of the idea
  const round = [1, 3, 2, 1, 2, 3, 1, 3, 2, 1]
  const shown = (r: number) => (r === 1 ? t > b.guess + 0.6 : r === 2 ? t > b.stay : t > b.full2 - 0.4)
  return (
    <>
      <Term x={50} y={14} word="扩散语言模型" gloss="改生成次序，仍可用全看注意力" o={enter(t, b.diff, 0.3) * out} size={3.8} />
      {round.slice(0, n).map((r, i) => (
        <React.Fragment key={i}>
          <Box x={14 + i * 8} y={29} w={6.4} h={7} o={enter(t, b.mask + i * 0.05 - 0.3, 0.3) * out} fill={shown(r) ? DATA : SUNK} stroke={DATA} />
          <T x={14 + i * 8} y={29} size={3} color={MUTED} o={enter(t, b.mask, 0.3) * out * (shown(r) ? 0 : 1)}>
            ?
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={39} size={2.8} o={enter(t, b.guess, 0.3) * fade(t, b.cache - 0.3) * out}>
        遮住的位置一起猜，有把握的才留下
      </T>
      <T x={50} y={46} size={2.6} color={MUTED} o={enter(t, b.mask, 0.3) * fade(t, b.cache - 0.3) * out}>
        以 LLaDA 为例，填空过程示意
      </T>
      <T x={50} y={43} size={3.6} weight={600} o={enter(t, b.cache, 0.3) * out}>
        原版 LLaDA 用不上常规 KV 缓存
      </T>
      <T x={50} y={49} size={2.6} color={MUTED} o={enter(t, b.cache, 0.3) * out}>
        论文中有些任务仍能更快
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  const task = fade(t, b.drag - 0.3)
  const drag = easeInOut((t - b.drag) / 1.4)
  return (
    <>
      {["7→C", "31→A", "2→P", "90→E"].map((p, i) => (
        <Part key={p} x={18 + i * 13} y={20} w={11} h={6.4} label={p} color={ATT} o={enter(t, b.recap + i * 0.15, 0.3) * task} />
      ))}
      <Part x={76} y={20} w={17} h={6.4} label="31 配什么？" color={DATA} o={enter(t, b.ask, 0.3) * task} />
      <T x={50} y={31} size={2.8} o={enter(t, b.space, 0.3) * task}>
        键 {RUNS.keys} 种，值 {RUNS.values} 种
      </T>
      <T x={32} y={43} size={3.6} weight={600} o={enter(t, b.acc, 0.3) * task}>
        答对多少
      </T>
      <T x={68} y={43} size={3.6} weight={600} o={enter(t, b.carry, 0.3) * task}>
        带着走多少
      </T>
      <Line d="M18 44H82M18 44V14" p={enter(t, b.drag - 0.3, 0.5)} />
      <Line d={`M18 40L${lerp(18, 80, drag)} ${lerp(40, 17, drag)}`} p={enter(t, b.drag, 0.2)} color={DATA} sw={0.8} />
      <Line d={`M18 38H${lerp(18, 80, drag)}`} p={enter(t, b.drag, 0.2)} color={ATT} sw={0.8} />
      <T x={70} y={16} size={2.8} color={DATA} o={enter(t, b.drag + 0.8, 0.3)}>
        全看
      </T>
      <T x={80} y={35} size={2.8} color={ATT} o={enter(t, b.drag + 0.8, 0.3)}>
        固定状态
      </T>
      <T x={50} y={50} size={2.6} color={MUTED} o={enter(t, b.drag, 0.3)}>
        前文越长 →（示意，不按比例）
      </T>
    </>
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

export const film: LessonFilmDef = { title: "注意力之外", audio, timing, poster: timing.beats.same + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
