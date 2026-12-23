import * as React from "react"
import { trace } from "@/lab/colors"
import { GPT2_SMALL, blockParams, count, parts } from "@/widgets/transformer/count-params-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, SUNK, fade } from "../chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)
const P = parts(GPT2_SMALL)
const PER = (P.total - P.token - P.position - 2 * GPT2_SMALL.width) / GPT2_SMALL.layers
const MLP_SHARE = P.mlp / blockParams(GPT2_SMALL)

/*
 * 数一数一个 GPT, five chapters. Every number is parts(GPT2_SMALL) from count-params-core.ts.
 * 1 参数在哪: two tables at the left, a stack of blocks at the right.
 *   → the token table grows into the middle: chapter 2.
 * 2 两张表: rows = vocabulary, columns = width; the position table under it; 50257 × 768.
 *   → the table's width becomes the side of the squares: chapter 3.
 * 3 一个 block: four d×d squares; the width cut into heads; two MLP matrices, eight squares; the bar 1/3 : 2/3.
 *   → the bar shrinks into one layer of chapter 4.
 * 4 GPT-2: one layer → twelve → plus the tables, as one growing bar.
 * 5 要算多少: one weight, a multiply and an add; ≈ 2 × weights; the five sliders and two goals.
 * Not said: what changing the head count does to the total (the reader bets on it).
 */

const TAB = trace.data
const ATT = trace.good
const MLPC = trace.loss

function One({ t, b }: StageProps) {
  if (t > b.table + 0.6) return null
  const out = fade(t, b.table)
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.many, 0.3) * out}>
        参数在哪？
      </T>
      <Part x={28} y={25} w={20} h={8} label="向量表" color={TAB} o={enter(t, b.tables, 0.3) * out} />
      <Part x={28} y={37} w={20} h={6} label="位置表" color={trace.second} o={enter(t, b.tables + 0.2, 0.3) * out} />
      {[0, 1, 2, 3].map((i) => (
        <Part key={i} x={70} y={41 - i * 7} w={22} h={5.5} label="block" o={enter(t, b.blocks + i * 0.12, 0.3) * out} />
      ))}
      <T x={28} y={48} size={2.8} color={MUTED} o={enter(t, b.tables, 0.3) * out}>
        入口的 2 张表
      </T>
      <T x={70} y={48} size={2.8} color={MUTED} o={enter(t, b.blocks, 0.3) * out}>
        叠很多层
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.table - 0.1 || t > b.block + 0.6) return null
  const out = fade(t, b.block)
  const h = 24
  return (
    <>
      <Term x={74} y={13} word="向量表" o={enter(t, b.tok, 0.3) * out} />
      <Box x={32} y={25} w={26} h={h} o={enter(t, b.tok, 0.3) * out} stroke={TAB} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Box key={i} x={32} y={16 + i * 3.6} w={24} h={2.4} o={enter(t, b.row + i * 0.07, 0.25) * out} fill={SUNK} />
      ))}
      <T x={10} y={25} size={2.4} o={enter(t, b.row, 0.3) * out}>
        {t > b.v ? "50257 行" : "每个 token 一行"}
      </T>
      <Line d="M19 39.5H45M19 38.5V40.5M45 38.5V40.5" p={enter(t, b.width, 0.5)} o={out} />
      <T x={32} y={42.5} size={2.8} o={enter(t, b.width, 0.3) * out}>
        {t > b.d ? "宽度 768" : "宽度"}
      </T>
      <Box x={32} y={48} w={26} h={6} o={enter(t, b.postab, 0.3) * out} stroke={trace.second} />
      <T x={32} y={48} size={2.8} o={enter(t, b.postab, 0.3) * out}>
        位置表{t > b.len ? "：长度 × 宽度" : ""}
      </T>
      <T x={72} y={27} size={3.2} o={enter(t, b.d, 0.3) * out}>
        <span className="tabular">50257 × 768</span>
      </T>
      <T x={72} y={35} size={4.2} weight={600} o={enter(t, b.n38, 0.3) * out} scale={0.9 + 0.1 * spring(t, b.n38)}>
        <span className="tabular">≈ 3860 万</span>
      </T>
      <T x={72} y={20} size={2.6} color={MUTED} o={enter(t, b.v, 0.3) * out}>
        GPT-2 最小号
      </T>
    </>
  )
}

const SQ = 10
function Square({ x, y, label, color, o }: { x: number; y: number; label: string; color: string; o: number }) {
  return (
    <>
      <Box x={x} y={y} w={SQ} h={SQ} o={o} stroke={color} sw={0.4} rx={0.4} />
      <T x={x} y={y} size={2.4} o={o}>
        {label}
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.block - 0.1 || t > b.gpt2 + 0.6) return null
  const out = fade(t, b.gpt2)
  const attOut = 1 - enter(t, b.wide - 0.4, 0.4)
  const bar = enter(t, b.frac - 0.3, 0.4)
  const split = easeInOut((t - b.split) / 0.7)
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.layer, 0.3) * out}>
        一层 block，宽度记作 d
      </T>
      {["查询", "键", "值", "输出"].map((n, i) => (
        <Square key={n} x={lerp(20 + i * 20, 9 + i * 12, enter(t, b.wide - 0.4, 0.6))} y={25} label={n} color={ATT} o={enter(t, b.four + i * 0.12, 0.3) * out * (1 - bar)} />
      ))}
      <T x={50} y={35} size={2.8} color={MUTED} o={enter(t, b.side, 0.3) * attOut * out}>
        每个方阵 d 行 d 列
      </T>
      <T x={50} y={42} size={4} weight={600} o={enter(t, b.four2, 0.3) * attOut * out}>
        注意力 ≈ 4d²
      </T>
      {/* heads: the width cut up */}
      {[0, 1, 2, 3].map((i) => (
        <Box key={i} x={38 + i * 8 + (i - 1.5) * split * 1.5} y={49} w={8} h={3} o={enter(t, b.split - 0.2, 0.3) * attOut * out} fill={SUNK} stroke={ATT} />
      ))}
      <T x={50} y={53.5} size={2.6} o={enter(t, b.div, 0.3) * attOut * out}>
        每个头的宽度 = d ÷ 头数
      </T>
      {Array.from({ length: 8 }, (_, i) => (
        <Square key={i} x={58 + (i % 4) * 11} y={21 + Math.floor(i / 4) * 11} label="d²" color={MLPC} o={enter(t, b.wide + i * 0.08, 0.3) * out * (1 - bar)} />
      ))}
      <T x={27} y={35} size={3} o={enter(t, b.wide, 0.3) * out * (1 - bar)}>
        注意力 4 份
      </T>
      <T x={74} y={42} size={3.6} weight={600} o={enter(t, b.eight, 0.3) * out * (1 - bar)}>
        MLP ≈ 8d²
      </T>
      {/* the share */}
      <Box x={23} y={28} w={26} h={9} o={bar * out} fill={SUNK} stroke={ATT} sw={0.5} />
      <Box x={63} y={28} w={52} h={9} o={bar * out} fill={SUNK} stroke={MLPC} sw={0.5} />
      <T x={23} y={28} size={3} o={bar * out}>
        注意力 4d²
      </T>
      <T x={63} y={28} size={3.4} weight={600} o={bar * out}>
        MLP 8d² ≈ 三分之二
      </T>
      <T x={50} y={40} size={2.8} color={MUTED} o={bar * out}>
        条件：MLP 放宽 4 倍、宽度大。d=768 时是 {(MLP_SHARE * 100).toFixed(1)}%
      </T>
      <T x={50} y={47} size={2.8} o={enter(t, b.tiny, 0.3) * out}>
        归一化和偏置：只随 d 增加，很小
      </T>
    </>
  )
}

/** widths in stage units of a number of parameters, on the scale of the whole GPT-2 small */
const W = (n: number) => (n / P.total) * 84

function Four({ t, b }: StageProps) {
  if (t < b.gpt2 - 0.1 || t > b.ops + 0.6) return null
  const out = fade(t, b.ops)
  const layers = t < b.l12 ? 1 : Math.min(12, 1 + Math.floor((t - b.l12) / 0.07))
  const tables = easeInOut((t - b.all) / 0.8)
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.gpt2, 0.3) * out}>
        GPT-2 最小号：宽 768，12 层
      </T>
      <Svg>
        <g opacity={enter(t, b.per - 0.2, 0.3) * out}>
          {Array.from({ length: layers }, (_, i) => (
            <rect key={i} x={8 + i * W(PER)} y={22} width={W(PER) * 0.9} height={8} fill={MLPC} />
          ))}
          <rect x={8 + 12 * W(PER)} y={22} width={W(P.token + P.position) * tables} height={8} fill={TAB} />
        </g>
      </Svg>
      <T x={8} y={35} size={2.8} anchor="start" o={enter(t, b.per, 0.3) * out}>
        一层 ≈ {count(Math.round(PER))}
      </T>
      <T x={8} y={40} size={3.4} anchor="start" weight={600} o={enter(t, b.n85, 0.3) * out}>
        12 层 ≈ 8500 万
      </T>
      <T x={92} y={35} size={2.8} anchor="end" color={MUTED} o={enter(t, b.all, 0.3) * out}>
        两张表 ≈ 3938 万
      </T>
      <T x={72} y={43} size={4.4} weight={600} o={enter(t, b.n124, 0.3) * out} scale={0.9 + 0.1 * spring(t, b.n124)}>
        合计 ≈ {count(P.total)}
      </T>
      <T x={50} y={49} size={2.8} color={MUTED} o={span(t, b.same, b.n117 - 0.3, 0.3, 0.3) * out}>
        打分和查表用同一张向量表，只数一次
      </T>
      <T x={50} y={49} size={2.8} o={enter(t, b.n117, 0.3) * out}>
        报告写 117M{t > b.card ? "，后来更正；模型卡写 124M" : ""}
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.ops - 0.1) return null
  const out = fade(t, b.lab - 0.2)
  const show = enter(t, b.lab - 0.2, 0.4)
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.how, 0.3) * out}>
        要算多少
      </T>
      <Part x={22} y={24} w={16} h={8} label="token 的数" o={enter(t, b.mul - 0.6, 0.3) * out} />
      <Part x={50} y={24} w={16} h={8} label="× 权重" color={ATT} o={enter(t, b.mul, 0.3) * out} />
      <Part x={78} y={24} w={16} h={8} label="+ 累加" color={MLPC} o={enter(t, b.add, 0.3) * out} />
      <Line d="M30.5 24H41.5M58.5 24H69.5" p={enter(t, b.mul, 0.5)} o={out} color={FG} />
      <T x={50} y={38} size={4} weight={600} o={enter(t, b.twice, 0.3) * out}>
        一遍 ≈ 2 × 权重个数
      </T>
      <T x={50} y={45} size={2.8} color={MUTED} o={enter(t, b.approx, 0.3) * out}>
        估算：只数 block 里的矩阵乘法，读前文和打分另算
      </T>
      {["词表", "上下文", "层数", "宽度", "头数"].map((n, i) => (
        <React.Fragment key={n}>
          <T x={20} y={14 + i * 6} size={2.8} anchor="end" o={enter(t, b.build + i * 0.12, 0.3)}>
            {n}
          </T>
          <Line d={`M23 ${14 + i * 6}H52`} p={enter(t, b.build + i * 0.12, 0.5)} o={show} />
          <Box x={30 + ((i * 7) % 17)} y={14 + i * 6} w={2.4} h={2.4} rx={1.2} o={enter(t, b.build + i * 0.12, 0.3)} fill={SUNK} stroke={FG} />
        </React.Fragment>
      ))}
      <T x={76} y={18} size={3} weight={500} o={enter(t, b.g1, 0.3)}>
        目标一：凑出 GPT-2 小号的总数
      </T>
      <T x={76} y={29} size={3} weight={500} o={enter(t, b.g2, 0.3)}>
        目标二：预算里搭一个
      </T>
      <T x={50} y={50} size={2.8} color={MUTED} o={enter(t, b.watch, 0.3)}>
        盯住：拖动时，哪一条在变长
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

export const film: LessonFilmDef = { title: "数一数一个 GPT", audio, timing, poster: timing.beats.n124 + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
