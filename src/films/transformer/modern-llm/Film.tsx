import * as React from "react"
import { trace } from "@/lab/colors"
import { SWAPS } from "@/widgets/transformer/modern-llm-data"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, type LessonFilmDef, type StageProps } from "../../kit"
import { BG, Box, FG, Line, MUTED, Part, SUNK, fade } from "../chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 现代大模型改了什么, six chapters. No measured number is drawn: the reader bets on the bench's results.
 * 1 骨架没换: a stack of blocks; four parts of one block light up.
 *   → the norm part grows into chapter 2.
 * 2 归一化: eight bars (an example), the mean line; LayerNorm moves them to the mean, RMSNorm only scales.
 * 3 MLP 加门: two matrices; a second path opens, its numbers multiply the first; narrower middle.
 * 4 位置: a table goes; two arrows (query, key) turn by their position; the angle between them.
 * 5 专家混合: a router sends each token to one of the experts; total and used.
 * 6 往下: the four switches as on the bench.
 */

const DATA = trace.data
const ATT = trace.good
const MLPC = trace.loss
/** an example vector, only to draw the two ways of normalising */
const EG = [2.2, 0.6, 1.4, -0.2, 1.8, 1.0, 0.2, 1.6]
const MEAN = EG.reduce((a, b) => a + b, 0) / EG.length
const RMS = Math.sqrt(EG.reduce((a, b) => a + b * b, 0) / EG.length)
const STD = Math.sqrt(EG.reduce((a, b) => a + (b - MEAN) ** 2, 0) / EG.length)

function One({ t, b }: StageProps) {
  if (t > b.norm + 0.6) return null
  const out = fade(t, b.norm)
  const lit = t > b.parts
  const items = ["归一化", "激活函数", "位置", "MLP"]
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Part key={i} x={24} y={38 - i * 9} w={20} h={7} label="block" o={enter(t, b.still + i * 0.1, 0.3) * out} />
      ))}
      {items.map((n, i) => (
        <Part key={n} x={68} y={15 + i * 9} w={24} h={6.5} label={n} color={lit ? DATA : MUTED} o={enter(t, b.parts - 0.5 + i * 0.12, 0.3) * out} />
      ))}
      <T x={24} y={50} size={2.8} color={MUTED} o={enter(t, b.still, 0.3) * out}>
        骨架没换
      </T>
      <T x={46} y={5.5} size={2.6} color={MUTED} o={enter(t, b.f4, 0.3) * out}>
        这节课看 4 处
      </T>
      <T x={68} y={50} size={2.8} o={enter(t, b.parts, 0.3) * out}>
        换的是零件
      </T>
    </>
  )
}

function Bars({ x, values, o, color }: { x: number; values: number[]; o: number; color: string }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <g opacity={o}>
        <line x1={x - 1} x2={x + 33} y1={32} y2={32} stroke={MUTED} strokeWidth={0.2} />
        {values.map((v, i) => (
          <rect key={i} x={x + i * 4} y={v > 0 ? 32 - v * 6 : 32} width={3} height={Math.abs(v) * 6} fill={color} />
        ))}
      </g>
    </Svg>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.norm - 0.1 || t > b.act + 0.6) return null
  const out = fade(t, b.act)
  const a = easeInOut((t - b.sub) / 1)
  const r = easeInOut((t - b.size) / 1)
  return (
    <>
      <T x={25} y={11} size={3.4} weight={600} o={enter(t, b.ln, 0.3) * out}>
        LayerNorm
      </T>
      <Bars x={9} o={enter(t, b.ln, 0.3) * out} color={DATA} values={EG.map((v) => lerp(v, (v - MEAN) / STD, a))} />
      <T x={25} y={49} size={2.8} o={enter(t, b.sub, 0.3) * out}>
        减平均值，再缩放
      </T>
      <T x={75} y={11} size={3.4} weight={600} o={enter(t, b.rmsw, 0.3) * out}>
        RMSNorm
      </T>
      <Bars x={59} o={enter(t, b.rmsw, 0.3) * out} color={ATT} values={EG.map((v) => lerp(v, v / RMS, r))} />
      <T x={75} y={49} size={2.8} o={enter(t, b.size, 0.3) * out}>
        不减，只按整体大小缩放
      </T>
      <T x={50} y={54} size={2.4} color={MUTED} o={enter(t, b.simple, 0.3) * out}>
        论文：算得更简单（图中 8 个数是示例）
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.act - 0.1 || t > b.pos + 0.6) return null
  const out = fade(t, b.pos)
  const gate = enter(t, b.sw, 0.4)
  const narrow = easeInOut((t - b.narrow) / 0.7)
  const h = lerp(12, 9, narrow)
  const y = lerp(29, 20, easeInOut((t - b.sw + 0.3) / 0.7))
  return (
    <>
      <T x={50} y={9} size={3.4} weight={600} o={enter(t, b.mlp, 0.3) * out}>
        {t > b.sw ? "SwiGLU" : "原来的 MLP"}
      </T>
      <Part x={22} y={y} w={14} h={h} label="放宽" color={MLPC} o={enter(t, b.mlp, 0.3) * out} />
      <Part x={46} y={y} w={16} h={7} label={t > b.sw ? "Swish：门" : "激活函数"} o={enter(t, b.mlp + 0.2, 0.3) * out} />
      <Part x={80} y={y} w={14} h={h} label="收回" color={MLPC} o={enter(t, b.three - 0.4, 0.3) * out} />
      <Line d={`M29 ${y}H38M54 ${y}H${t > b.times ? 61 : 73}`} p={enter(t, b.mlp + 0.3, 0.5)} o={out} />
      <Part x={22} y={39} w={14} h={h} label="另一路" color={ATT} o={gate * out} />
      <Line d={`M15 ${y}H10V39H15`} p={gate} o={out} />
      <Line d="M29 39H65V23" p={(t - b.door) / 0.8} o={out} color={ATT} sw={0.4} />
      <Part x={65} y={20} w={8} h={6} label="×" size={3.6} color={ATT} o={enter(t, b.times, 0.3) * out} />
      <Line d="M69 20H73" p={enter(t, b.times, 0.3)} o={out} />
      <T x={50} y={49} size={2.8} o={enter(t, b.third, 0.3) * fade(t, b.no - 0.3) * out}>
        3 个矩阵{t > b.narrow ? "：中间做窄，参数差不多" : ""}
      </T>
      <T x={50} y={49} size={2.8} color={MUTED} o={enter(t, b.no, 0.3) * out}>
        为什么常常更好：提出它的作者说没有解释
      </T>
    </>
  )
}

function Arrow({ x, y, a, color, o }: { x: number; y: number; a: number; color: string; o: number }) {
  if (o <= 0.001) return null
  const x2 = x + 12 * Math.cos(a)
  const y2 = y - 12 * Math.sin(a)
  return (
    <Svg>
      <g opacity={o}>
        <line x1={x} y1={y} x2={x2} y2={y2} stroke={color} strokeWidth={0.6} />
        <circle cx={x2} cy={y2} r={0.9} fill={color} />
      </g>
    </Svg>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.pos - 0.1 || t > b.moe + 0.6) return null
  const out = fade(t, b.moe)
  const gone = enter(t, b.ropew, 0.4)
  const turn = easeInOut((t - b.turn) / 1.2)
  return (
    <>
      <Box x={22} y={30} w={20} h={26} o={enter(t, b.table, 0.3) * (1 - gone) * out} stroke={trace.second} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Box key={i} x={22} y={20 + i * 5} w={17} h={3} o={enter(t, b.table + i * 0.07, 0.2) * (1 - gone) * out} fill={SUNK} />
      ))}
      <T x={22} y={48} size={2.8} o={enter(t, b.table, 0.3) * (1 - gone) * out}>
        学出来的位置表
      </T>
      <Term x={22} y={16} word="RoPE" gloss="不要位置表" o={gone * out} size={3.8} />
      <Arrow x={62} y={38} a={0.25 + turn * 1.1} color={DATA} o={enter(t, b.ropew, 0.3) * out} />
      <Arrow x={62} y={38} a={0.1 + turn * 0.5} color={ATT} o={enter(t, b.ropew, 0.3) * out} />
      <T x={84} y={22} size={2.8} color={DATA} o={enter(t, b.turn, 0.3) * out}>
        查询（靠后）转得多
      </T>
      <T x={85} y={35} size={2.8} color={ATT} o={enter(t, b.turn, 0.3) * out}>
        键（靠前）转得少
      </T>
      <T x={66} y={48} size={3.2} weight={600} o={enter(t, b.gap2, 0.3) * out}>
        点积里，位置只以相隔多远出现
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.moe - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  const main = fade(t, b.gqaw - 0.3)
  const pickOn = enter(t, b.pick, 0.3)
  return (
    <>
      <Term x={50} y={11} word="专家混合" o={enter(t, b.moew, 0.3) * main * out} size={3.8} />
      {[0, 1, 2, 3].map((i) => (
        <Part key={i} x={72} y={19 + i * 8} w={18} h={6} label={`专家 ${i + 1}`} color={MLPC} fill={pickOn > 0.5 && i === 2 ? SUNK : BG} o={enter(t, b.many + i * 0.1, 0.3) * main * out} />
      ))}
      <Part x={14} y={31} w={14} h={6} label="token" color={DATA} o={enter(t, b.route - 0.3, 0.3) * main * out} />
      <Part x={38} y={31} w={16} h={8} label="路由器" color={FG} o={enter(t, b.route, 0.3) * main * out} />
      <Line d="M21 31H30" p={enter(t, b.route, 0.4)} o={main * out} />
      <Line d="M46 31L63 35" p={(t - b.pick) / 0.6} o={main * out} color={DATA} sw={0.6} />
      <T x={38} y={45} size={2.6} color={MUTED} o={enter(t, b.pick, 0.3) * main * out}>
        图中只挑 1 个{t > b.part ? "：只经过一小部分" : ""}
      </T>
      <T x={25} y={52} size={2.8} weight={600} o={enter(t, b.total, 0.3) * main * out}>
        一共：所有专家
      </T>
      <T x={70} y={52} size={2.8} weight={600} o={enter(t, b.used, 0.3) * main * out}>
        用到：挑中的
      </T>
      <T x={50} y={28} size={3.6} weight={600} o={enter(t, b.gqaw, 0.3) * out}>
        注意力：分组共享键值
      </T>
      <T x={50} y={36} size={2.8} color={MUTED} o={enter(t, b.nextl, 0.3) * out}>
        下一节细讲
      </T>
    </>
  )
}

function Six({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  return (
    <>
      <T x={50} y={9} size={3.4} weight={600} o={enter(t, b.bench, 0.3)}>
        换零件台
      </T>
      {SWAPS.map((s, i) => (
        <React.Fragment key={s.id}>
          <Part x={29} y={16 + i * 7} w={28} h={5.4} label={s.from} size={2.4} o={enter(t, b.four + i * 0.12, 0.3)} />
          <Line d={`M44 ${16 + i * 7}H56`} p={enter(t, b.four + i * 0.12, 0.5)} />
          <Part x={71} y={16 + i * 7} w={28} h={5.4} label={s.to} size={2.4} color={DATA} o={enter(t, b.four + i * 0.12 + 0.2, 0.3)} />
        </React.Fragment>
      ))}
      <T x={50} y={45} size={2.8} o={enter(t, b.same, 0.3)}>
        同一个小模型、同一份唐诗{t > b.seeds ? "，3 个随机种子" : ""}
      </T>
      <T x={50} y={49.5} size={2.6} color={MUTED} o={enter(t, b.tiny, 0.3) * fade(t, b.betw - 0.2)}>
        很小的模型：高低不能直接搬到大模型
      </T>
      <T x={50} y={50} size={3.4} weight={600} o={enter(t, b.betw, 0.3)}>
        先押，再换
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
      <Six {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "现代大模型改了什么", audio, timing, poster: timing.beats.times + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
