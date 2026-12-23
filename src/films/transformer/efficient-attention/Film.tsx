import * as React from "react"
import { trace } from "@/lab/colors"
import { POSITIONS, cells, reads, type Pattern } from "@/widgets/transformer/efficient-attention-core"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, SUNK, fade } from "../chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 省钱的注意力与长上下文, six chapters. The grids are reads() of the experiment (24 positions, window 6).
 * 1 全看很贵: a triangle for 12 positions becomes one for 24; the kept keys and values under it.
 *   → the kept strip becomes chapter 2's key/value blocks.
 * 2 分组共享: eight query heads over eight kv pairs, which merge into two.
 * 3 滑动窗口: the triangle loses all but a band; the kept strip stops growing; hops across layers; alternation.
 *   → the band gains columns: chapter 4.
 * 4 稀疏与线性: window plus landmarks; a stream folded into one fixed box.
 * 5 撑到更长: a ruler of trained positions, a longer one squeezed back onto it.
 * 6 往下: the three experiments.
 * Not said: any accuracy of the trained models (the reader bets on one).
 */

const DATA = trace.data
const ATT = trace.good
const N = POSITIONS
const W = 6

function Tri({ pattern, x, y, s, n = N, o = 1 }: { pattern: Pattern; x: number; y: number; s: number; n?: number; o?: number }) {
  if (o <= 0.001) return null
  const c = s / n
  return (
    <Svg>
      <g opacity={o}>
        {Array.from({ length: n * n }, (_, i) => {
          const r = Math.floor(i / n)
          const k = i % n
          return <rect key={i} x={x - s / 2 + k * c} y={y - s / 2 + r * c} width={c * 0.86} height={c * 0.86} fill={reads(pattern, W, r, k) ? DATA : SUNK} />
        })}
      </g>
    </Svg>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.gqa + 0.6) return null
  const out = fade(t, b.gqa)
  const grow = easeInOut((t - b.x4 + 0.8) / 0.9)
  return (
    <>
      <Tri pattern="full" x={22} y={27} s={17} n={12} o={enter(t, b.full - 0.3, 0.4) * out} />
      <Tri pattern="full" x={57} y={29} s={34} n={24} o={grow * out} />
      <T x={22} y={40} size={2.8} o={enter(t, b.full, 0.3) * out}>
        12 个位置：{cells("full", W, 12)} 格
      </T>
      <T x={57} y={50} size={2.8} weight={600} o={enter(t, b.x4, 0.3) * out}>
        24 个位置：{cells("full", W, 24)} 格
      </T>
      <T x={86} y={24} size={2.8} o={enter(t, b.keep, 0.3) * out}>
        键和值
      </T>
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} x={86} y={28 + i * 1.8} w={8} h={1.4} rx={0.2} o={enter(t, b.keep + i * 0.08, 0.2) * out} fill={SUNK} stroke={ATT} />
      ))}
      <T x={86} y={52} size={2.6} color={MUTED} o={enter(t, b.keep, 0.3) * out}>
        一直存着
      </T>
      <T x={30} y={53} size={3} weight={600} o={enter(t, b.calc, 0.3) * out}>
        盯住：算多少{t > b.store ? "，存多少" : ""}
      </T>
    </>
  )
}

function Two({ t, b }: StageProps) {
  if (t < b.gqa - 0.1 || t > b.win + 0.6) return null
  const out = fade(t, b.win)
  const merge = easeInOut((t - b.share) / 0.9)
  const x = (i: number) => 15 + i * 10
  const target = (i: number) => (i < 4 ? 30 : 70)
  return (
    <>
      <Term x={50} y={12} word="分组查询注意力" gloss="GQA" size={3.8} o={enter(t, b.gqaw - 0.3, 0.3) * out} />
      {Array.from({ length: 8 }, (_, i) => (
        <React.Fragment key={i}>
          <Box x={x(i)} y={25} w={8} h={5} o={enter(t, b.gqa + i * 0.05, 0.3) * out} stroke={DATA} />
          <T x={x(i)} y={25} size={2.4} o={enter(t, b.gqa + i * 0.05, 0.3) * out}>
            查询
          </T>
          <Line d={`M${x(i)} 27.5L${lerp(x(i), target(i), merge)} 37.5`} p={enter(t, b.gqa + 0.3, 0.5)} o={out} />
          <Box x={lerp(x(i), target(i), merge)} y={40} w={8} h={5} o={enter(t, b.gqa + 0.3, 0.3) * out * (merge > 0.05 && i % 4 ? 0 : 1)} fill={SUNK} stroke={ATT} />
          <T x={lerp(x(i), target(i), merge)} y={40} size={2.4} o={enter(t, b.gqa + 0.3, 0.3) * out * (merge > 0.05 && i % 4 ? 0 : 1)}>
            键值
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={49} size={3.2} weight={600} o={enter(t, b.less, 0.3) * out}>
        例：8 个查询头分 2 组，键和值从 8 套变 2 套
      </T>
      <T x={50} y={53.5} size={2.6} color={MUTED} o={enter(t, b.same, 0.3) * out}>
        打分的格子一个没少
      </T>
    </>
  )
}

function Three({ t, b }: StageProps) {
  if (t < b.win - 0.1 || t > b.other + 0.6) return null
  const out = fade(t, b.other)
  const band = easeInOut((t - b.near + 0.3) / 0.8)
  const hops = span(t, b.far - 0.2, b.alt - 0.2, 0.3, 0.3)
  const alt = enter(t, b.alt - 0.2, 0.3)
  const X = (i: number) => 46 + i * 2.1
  return (
    <>
      <Term x={24} y={11} word="滑动窗口" o={enter(t, b.winw, 0.3) * out} size={3.8} />
      <Tri pattern="full" x={24} y={33} s={32} o={enter(t, b.win, 0.3) * (1 - band) * out} />
      <Tri pattern="window" x={24} y={33} s={32} o={band * out} />
      <T x={72} y={22} size={2.8} o={enter(t, b.out, 0.3) * fade(t, b.far - 0.3) * out}>
        滑出窗口的键和值：丢掉
      </T>
      <T x={72} y={30} size={3.4} weight={600} o={enter(t, b.flat, 0.3) * fade(t, b.far - 0.3) * out}>
        最多存窗口那么多
      </T>
      <T x={72} y={38} size={2.8} color={MUTED} o={enter(t, b.cost, 0.3) * fade(t, b.far - 0.3) * out}>
        代价：这一层读不到窗口外
      </T>
      {[0, 1, 2].map((l) => (
        <React.Fragment key={l}>
          {Array.from({ length: 24 }, (_, i) => (
            <Box key={i} x={X(i)} y={22 + l * 8} w={1.7} h={3} rx={0.2} o={hops * out} fill={23 - i <= (l + 1) * (W - 1) && t > b.hop + l * 0.5 ? DATA : SUNK} stroke="none" />
          ))}
        </React.Fragment>
      ))}
      <T x={72} y={16} size={2.8} o={hops * out}>
        叠 1、2、3 层，能传到多远（窗口 {W}）
      </T>
      <T x={72} y={46} size={2.8} weight={600} o={enter(t, b.none, 0.3) * hops * out}>
        最左边够不到：没有这条路
      </T>
      {["全看", "窗口", "全看", "窗口"].map((n, i) => (
        <Part key={i} x={72} y={40 - i * 7} w={22} h={5.5} label={`${n}层`} color={n === "窗口" ? ATT : FG} o={alt * enter(t, b.alt + i * 0.12, 0.3) * out} />
      ))}
      <T x={72} y={49} size={2.8} o={enter(t, b.alt, 0.3) * out}>
        交替着放
      </T>
    </>
  )
}

function Four({ t, b }: StageProps) {
  if (t < b.other - 0.1 || t > b.long + 0.6) return null
  const out = fade(t, b.long)
  const first = fade(t, b.lin - 0.3)
  const second = enter(t, b.lin - 0.3, 0.4)
  return (
    <>
      <Term x={70} y={15} word="稀疏注意力" o={enter(t, b.sparse, 0.3) * first * out} size={3.8} />
      <Tri pattern="sparse" x={26} y={31} s={36} o={enter(t, b.other, 0.4) * first * out} />
      <T x={70} y={27} size={2.8} o={enter(t, b.pattern, 0.3) * first * out}>
        例：附近全读，远处隔几个读一个
      </T>
      <T x={70} y={37} size={2.8} color={MUTED} o={enter(t, b.y19, 0.3) * first * out}>
        这个花样仍按平方涨，论文的安排不是
      </T>
      <Term x={50} y={14} word="线性注意力" o={enter(t, b.lin, 0.3) * out} size={3.8} />
      {Array.from({ length: 8 }, (_, i) => (
        <React.Fragment key={i}>
          <Box x={12 + i * 6} y={29} w={5} h={5} o={second * out} stroke={DATA} />
          <Line d={`M${12 + i * 6} 31.5Q${12 + i * 6} 38 68 38`} p={(t - b.lin - i * 0.15) / 0.6} o={out * second} />
        </React.Fragment>
      ))}
      <Part x={78} y={38} w={20} h={10} label="状态" color={ATT} o={enter(t, b.state, 0.3) * out} fill={SUNK} />
      <T x={78} y={47} size={2.8} o={enter(t, b.state, 0.3) * out}>
        大小固定
      </T>
      <T x={40} y={50} size={2.8} color={MUTED} o={enter(t, b.limit2, 0.3) * out}>
        能记住的细节也有限
      </T>
    </>
  )
}

function Five({ t, b }: StageProps) {
  if (t < b.long - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  const squeeze = easeInOut((t - b.squeeze) / 1)
  const x1 = lerp(90, 46, squeeze)
  return (
    <>
      <T x={50} y={12} size={3.4} weight={600} o={enter(t, b.longer, 0.3) * out}>
        位置也要撑得住
      </T>
      <T x={10} y={22} size={2.8} anchor="start" o={enter(t, b.long, 0.3) * out}>
        训练时见过的位置
      </T>
      <Line d="M10 28H46M10 26V30M46 26V30" p={enter(t, b.long, 0.6)} o={out} color={FG} sw={0.5} />
      <T x={10} y={38} size={2.8} anchor="start" o={enter(t, b.unseen, 0.3) * out}>
        想读的更长位置
      </T>
      <Line d={`M10 44H${x1}M10 42V46M${x1} 42V46`} p={enter(t, b.unseen - 0.4, 0.6)} o={out} color={DATA} sw={0.7} />
      <T x={72} y={28} size={2.8} color={MUTED} o={enter(t, b.unseen, 0.3) * fade(t, b.interpw) * out}>
        超出的部分没训练过
      </T>
      <Term x={72} y={26} word="位置插值" gloss="按比例压回原来的范围" o={enter(t, b.interpw, 0.3) * out} size={3.8} />
      <T x={72} y={44} size={3} o={enter(t, b.ft, 0.3) * out}>
        那篇论文：再微调一小段
      </T>
    </>
  )
}

function Six({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  return (
    <>
      <Tri pattern="window" x={19} y={25} s={24} o={enter(t, b.draw, 0.4)} />
      <T x={19} y={42} size={2.8} weight={500} o={enter(t, b.draw, 0.3)}>
        画可见范围
      </T>
      <T x={19} y={47} size={2.6} color={MUTED} o={enter(t, b.count, 0.3)}>
        当场算格子和存量
      </T>
      {Array.from({ length: 12 }, (_, i) => (
        <Box key={i} x={42 + (i % 4) * 5.5} y={19 + Math.floor(i / 4) * 6} w={4.4} h={4.4} o={enter(t, b.twelve + i * 0.05, 0.3)} stroke={ATT} />
      ))}
      <T x={50} y={42} size={2.8} weight={500} o={enter(t, b.twelve, 0.3)}>
        12 个小模型
      </T>
      <T x={50} y={47} size={2.6} color={MUTED} o={enter(t, b.first, 0.3)}>
        取回最前面那个符号？
      </T>
      <Part x={81} y={22} w={24} h={8} label="现训 Transformer" color={DATA} o={enter(t, b.train, 0.3)} size={2.6} />
      <Line d="M81 26V32" p={enter(t, b.save - 0.3, 0.4)} />
      <Part x={81} y={36} w={24} h={8} label="我的模型" color={ATT} o={enter(t, b.save, 0.3)} />
      <T x={81} y={47} size={2.6} color={MUTED} o={enter(t, b.save, 0.3)}>
        过线才能记成绩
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

export const film: LessonFilmDef = { title: "省钱的注意力与长上下文", audio, timing, poster: timing.beats.flat + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
