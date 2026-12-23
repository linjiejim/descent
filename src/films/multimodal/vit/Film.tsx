import * as React from "react"
import { trace } from "@/lab/colors"
import { PICTURES, patchSize, tokenCount } from "@/widgets/multimodal/vit-model"
import { SIDE, coverage } from "@/widgets/multimodal/shapes-set"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, Patch, Pic, fade } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 图像变成 token, five chapters. The picture is the experiment's own (vit-model.ts PICTURES).
 * 1 图不是一串字: a row of characters; a big picture slides in, its two directions marked.
 *   → the picture stays and moves left: chapter 2.
 * 2 切成小块: cut lines draw across it; its 36 patches fly out into two rows; one patch → 48 numbers → a vector.
 *   → the row of patches stays: chapter 3.
 * 3 位置向量: the patches jumble into a heap, then return to order with a number under each.
 *   → the ordered row moves up into the blocks: chapter 4.
 * 4 和读文字一样: row → blocks → mean → heads; the paper's extra token.
 * 5 往下: the picture with three knobs, the answer table with its last line marked.
 */

const SPEC = PICTURES[0]
const COV = coverage(SPEC)
const P = 4
const N = tokenCount(P)
const DATA = trace.data

/* Where patch k sits: in the cut picture, in two rows of 18, or in a heap. */
const inPicture = (k: number) => ({ x: 8 + (k % 6) * 5, y: 14 + Math.floor(k / 6) * 5, s: 5 })
const inRows = (k: number) => ({ x: 42 + (k % 12) * 4.6, y: 16 + Math.floor(k / 12) * 6.6, s: 4.2 })
const inHeap = (k: number) => ({ x: 47 + ((k * 17) % 36) * 1.35, y: 18 + ((k * 23) % 13), s: 4.2 })
const mix = (a: ReturnType<typeof inRows>, b: ReturnType<typeof inRows>, p: number) => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), s: lerp(a.s, b.s, p) })

function ChapterOne({ t, b }: StageProps) {
  if (t > b.cut + 0.6) return null
  const move = easeInOut((t - b.cut + 0.5) / 0.9)
  return (
    <>
      {Array.from("床前看月光").map((w, i) => {
        const o = enter(t, b.tok - 0.3 + i * 0.1, 0.3) * fade(t, b.img + 0.4)
        return (
          <React.Fragment key={i}>
            <Box x={30 + i * 10} y={29} w={8} h={8} o={o} stroke={DATA} />
            <T x={30 + i * 10} y={29} size={4} o={o}>
              {w}
            </T>
          </React.Fragment>
        )
      })}
      <Pic cov={COV} color={SPEC.color} x={lerp(35, 8, move)} y={14} size={30} o={enter(t, b.img, 0.5) * fade(t, b.cut + 0.2)} />
      <T x={50} y={49} size={3} color={MUTED} o={span(t, b.two, b.vec - 0.3, 0.3, 0.3)}>
        一大片像素：横着排，也竖着排
      </T>
      <Line d="M36 11H64M62 9.8L64.3 11L62 12.2" p={(t - b.two + 0.3) / 0.5} o={fade(t, b.vec - 0.3)} color={FG} />
      <Line d="M68 15V43M66.8 41L68 43.3L69.2 41" p={(t - b.two) / 0.5} o={fade(t, b.vec - 0.3)} color={FG} />
      <T x={50} y={49} size={3.6} weight={600} o={enter(t, b.vec - 0.2, 0.3) * fade(t, b.cut)}>
        图 → 一串向量？
      </T>
    </>
  )
}

function Cut({ t, b }: StageProps) {
  if (t < b.rgb - 0.1 || t > b.into + 0.8) return null
  const patch = t >= b.eight && t < b.row ? 8 : P
  const fly = easeInOut((t - b.line + 0.3) / 1.0)
  const heap = easeInOut((t - b.bag + 0.3) / 0.8) * (1 - easeInOut((t - b.plus + 0.5) / 0.9))
  const up = easeInOut((t - b.into) / 0.7)
  const gone = fade(t, b.into + 0.2)
  return (
    <>
      <Pic cov={COV} color={SPEC.color} x={8} y={14} size={30} patch={patch} grid={easeInOut((t - b.knife) / 0.8)} o={enter(t, b.cut, 0.2) * fade(t, b.lost - 0.2)} />
      {t > b.line - 0.3 &&
        Array.from({ length: N }, (_, k) => {
          const at = mix(mix(mix(inPicture(k), inRows(k), easeInOut((t - b.line + 0.3 - k * 0.012) / 0.8) * Math.min(1, fly * 4)), inHeap(k), heap), { x: 14 + k * 2, y: 9, s: 1.8 }, up)
          return <Patch key={k} cov={COV} color={SPEC.color} patch={P} k={k} x={at.x} y={at.y} size={at.s} o={gone} />
        })}
      <T x={23} y={9} size={3} weight={600} o={span(t, b.rgb, b.cut + 1.0, 0.3, 0.3)}>
        每个像素：3 个数
      </T>
      <T x={69} y={46} size={3} o={patch === P ? 0 : enter(t, b.eight, 0.3)}>
        每块 {patchSize(patch)} 个数
      </T>
      <T x={66} y={49} size={2.8} color={MUTED} o={enter(t, b.times, 0.3) * fade(t, b.lost - 0.2)}>
        {P} × {P} 个像素 × 3 种颜色
      </T>
      <Term x={70} y={8} word="小块" gloss="patch" o={enter(t, b.knife, 0.3) * fade(t, b.size)} />
      <T x={23} y={49} size={2.8} color={MUTED} o={enter(t, b.y, 0.3) * fade(t, b.size)}>
        2020 年的论文：切开当 token
      </T>
      <T x={23} y={49} size={3} weight={500} o={enter(t, b.size, 0.3) * fade(t, b.lost - 0.2)}>
        {SIDE}×{SIDE} 像素{t >= b.four ? `，边长 ${patch}` : ""}
      </T>
      <T x={69} y={11} size={3.6} weight={600} o={enter(t, b.n, 0.3) * fade(t, b.vit - 0.3)}>
        {tokenCount(patch)} 块 = {tokenCount(patch)} 个 token
      </T>
      <Patch cov={COV} color={SPEC.color} patch={P} k={7} x={43} y={37} size={9} o={enter(t, b.forty - 0.6, 0.3) * fade(t, b.lost - 0.2)} />
      <Line d="M54 41.5H59.5M57.8 40L60 41.5L57.8 43" p={(t - b.forty + 0.2) / 0.4} o={fade(t, b.lost - 0.2)} color={FG} />
      <T x={67} y={41.5} size={3.2} weight={500} o={enter(t, b.forty, 0.3) * fade(t, b.lost - 0.2)}>
        {patchSize(P)} 个数
      </T>
      <Line d="M74 41.5H79.5M77.8 40L80 41.5L77.8 43" p={(t - b.mat) / 0.4} o={fade(t, b.lost - 0.2)} color={FG} />
      <T x={77} y={37.5} size={2.4} color={MUTED} o={enter(t, b.mat, 0.3) * fade(t, b.lost - 0.2)}>
        乘矩阵
      </T>
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={i} x={84} y={34 + i * 3} w={3} h={2.6} rx={0.3} fill={DATA} stroke={DATA} o={enter(t, b.one + i * 0.04, 0.25) * (0.3 + 0.12 * ((i * 5) % 6)) * fade(t, b.lost - 0.2)} />
      ))}
      <Term x={69} y={11} word="ViT" gloss="Vision Transformer" o={enter(t, b.vit, 0.3) * fade(t, b.lost - 0.2)} />
      <T x={23} y={24} size={3.2} weight={600} o={enter(t, b.att, 0.3) * fade(t, b.plus - 0.5)}>
        注意力不看先后
      </T>
      <T x={23} y={31} size={2.8} color={MUTED} o={enter(t, b.bag, 0.3) * fade(t, b.plus - 0.5)}>
        像一袋拼图
      </T>
      {Array.from({ length: N }, (_, k) => {
        const at = inRows(k)
        return (
          <T key={k} x={at.x + 2.1} y={at.y + 5.3} size={2.4} weight={600} o={enter(t, b.plus + 0.4 + k * 0.012, 0.25) * fade(t, b.into)}>
            {k + 1}
          </T>
        )
      })}
      <T x={23} y={24} size={3.2} weight={600} o={enter(t, b.plus, 0.3) * fade(t, b.into)}>
        块向量 + 位置向量
      </T>
      <Term x={23} y={38} word="位置向量" gloss="第几块，各一个" size={3.6} o={enter(t, b.pname, 0.3) * fade(t, b.into)} />
      <T x={69} y={43} size={2.8} color={MUTED} o={enter(t, b.trained, 0.3) * fade(t, b.into)}>
        这些数也在训练中学
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  if (t < b.into || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  return (
    <>
      {[0, 1].map((i) => (
        <Part key={i} x={50} y={17 + i * 8} w={72} h={6} label="block：注意力 + MLP" o={enter(t, b.into + 0.2 + i * 0.15, 0.3) * out} />
      ))}
      {[8, 30, 60, 88].map((x, i) => (
        <Line key={i} d={`M50 11Q${(50 + x) / 2} 2 ${x} 11`} p={(t - b.read) / 0.6} o={fade(t, b.mean) * 0.9} color={DATA} />
      ))}
      <T x={50} y={34} size={2.8} color={MUTED} o={enter(t, b.nomask, 0.3) * fade(t, b.mean - 0.2)}>
        每一块读所有块，不挡任何一边
      </T>
      <T x={82} y={31} size={2.6} color={MUTED} o={enter(t, b.more, 0.3) * out}>
        读多少：训练决定
      </T>
      <Line d="M50 29V33" p={(t - b.mean + 0.3) / 0.4} o={out} />
      <Part x={50} y={36.5} w={24} h={6} label={`${N} 个向量取平均`} color={DATA} o={enter(t, b.mean, 0.3) * out} />
      {["颜色", "形状", "个数", "哪几个角"].map((w, i) => (
        <React.Fragment key={w}>
          <Line d={`M50 40L${26 + i * 16} 44`} p={(t - b.heads - i * 0.08) / 0.4} o={out} />
          <Part x={26 + i * 16} y={47} w={13} h={5.5} label={w} o={enter(t, b.heads + i * 0.08, 0.3) * out} />
        </React.Fragment>
      ))}
      <T x={82} y={36.5} size={2.6} color={MUTED} o={enter(t, b.extra, 0.3) * out}>
        原论文：加一个分类 token
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  if (t < b.recap) return null
  return (
    <>
      <Pic cov={COV} color={SPEC.color} x={8} y={14} size={28} patch={P} grid={1} o={enter(t, b.recap + 0.2, 0.4)} />
      <T x={22} y={48} size={2.8} color={MUTED} o={enter(t, b.small, 0.3)}>
        几个练过认图的小 ViT
      </T>
      <T x={55} y={48} size={2.6} color={MUTED} o={span(t, b.only, b.watch - 0.2, 0.3, 0.3)}>
        只认这一种小图
      </T>
      {["改块的大小", "关掉位置向量", "打乱小块"].map((w, i) => (
        <Part key={w} x={55} y={18 + i * 9} w={24} h={6.5} label={w} color={DATA} o={enter(t, [b.s, b.p, b.m][i], 0.3)} />
      ))}
      {["颜色", "形状", "个数", "哪几个角"].map((w, i) => (
        <Part key={w} x={83} y={18 + i * 7} w={18} h={5} label={w} color={i === 3 && t > b.corner ? FG : MUTED} fill={i === 3 && t > b.last ? "var(--muted)" : undefined} o={enter(t, b.watch + i * 0.06, 0.3)} />
      ))}
      <T x={72} y={49} size={3} weight={600} o={enter(t, b.corner, 0.3)}>
        还说得出东西在哪几个角吗
      </T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <ChapterOne {...p} />
      <Cut {...p} />
      <ChapterFour {...p} />
      <ChapterFive {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "图像变成 token", audio, timing, poster: timing.beats.n + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
