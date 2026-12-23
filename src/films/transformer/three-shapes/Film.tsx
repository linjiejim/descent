import * as React from "react"
import { trace } from "@/lab/colors"
import { KINDS, grid, type Kind } from "@/widgets/transformer/three-shapes-data"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import { BG, Box, FG, Line, MUTED, Part, SUNK, fade } from "../chapter-parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 三种形态, five chapters. The grids are the ones the experiment draws (three-shapes-data.ts).
 * 1 同样的零件: three block stacks side by side; then one empty grid, row = reader, column = read.
 *   → the grid stays and fills up: chapter 2.
 * 2 只编码: the grid fills completely; six inputs give six results at once; BERT with one word hidden.
 *   → the same grid loses its upper half: chapter 3.
 * 3 只解码: triangle; the written string grows one by one, the question first; GPT.
 *   → the grid moves right and becomes the encoder-decoder's.
 * 4 编码加解码: encoder box and decoder box, the cross-attention arrow; its grid; 2017 translation, T5.
 * 5 往下: the three grids side by side as A B C (in an order that does not give the answer), the task.
 */

const DATA = trace.data
const ATT = trace.good
const WORDS = Array.from("床前看月光疑")

/** A visibility grid at (x, y) centre, side `s`; `fill` 0..1 lights the readable cells in reading order. */
function Cells({ kind, x, y, s, o = 1, fill = 1 }: { kind: Kind; x: number; y: number; s: number; o?: number; fill?: number }) {
  if (o <= 0.001) return null
  const g = grid(kind)
  const n = g.length
  const c = s / n
  return (
    <Svg>
      <g opacity={o}>
        {g.flatMap((row, r) =>
          row.map((seen, k) => (
            <rect key={`${r}-${k}`} x={x - s / 2 + k * c} y={y - s / 2 + r * c} width={c * 0.88} height={c * 0.88} fill={seen && r / n < fill ? DATA : SUNK} />
          )),
        )}
      </g>
    </Svg>
  )
}

function ChapterOne({ t, b }: StageProps) {
  if (t > b.enc + 0.6) return null
  const stacks = fade(t, b.grid - 0.3)
  return (
    <>
      {KINDS.map((k, i) => {
        const x = 25 + i * 25
        const o = enter(t, b.blk + i * 0.15, 0.4) * stacks
        return [0, 1, 2].map((j) => <Part key={`${k}${j}`} x={x} y={38 - j * 8} w={16} h={6} label="block" o={o} />)
      })}
      <T x={50} y={50} size={3.4} weight={600} o={enter(t, b.three, 0.3) * fade(t, b.who - 0.2) * stacks}>
        3 种接法
      </T>
      <T x={50} y={50} size={3.4} weight={600} o={enter(t, b.who, 0.3) * stacks}>
        差在：谁能读到谁
      </T>
      <Cells kind="enc" x={50} y={30} s={30} o={enter(t, b.grid, 0.5) * fade(t, b.enc)} fill={0} />
      <T x={31} y={30} size={2.8} anchor="end" o={enter(t, b.row, 0.3) * fade(t, b.enc)}>
        一行：在读的位置
      </T>
      <T x={50} y={50} size={2.8} o={enter(t, b.col, 0.3) * fade(t, b.enc)}>
        一列：被读的位置
      </T>
    </>
  )
}

function ChapterTwo({ t, b }: StageProps) {
  if (t < b.enc - 0.1 || t > b.dec + 0.6) return null
  const out = fade(t, b.dec)
  const move = easeInOut((t - b.all + 0.4) / 0.8)
  const bert = enter(t, b.bertW - 0.3, 0.4)
  return (
    <>
      <Cells kind="enc" x={lerp(50, 22, move)} y={30} s={30} o={out} fill={(t - b.full + 0.8) / 0.8} />
      <Term x={lerp(80, 63, move)} y={13} word="只编码" gloss="每个位置读整段输入" o={enter(t, b.encW, 0.3) * out} />
      {WORDS.map((w, i) => {
        const x = 46 + i * 9
        const hidden = i === 3 && t > b.hide
        return (
          <React.Fragment key={i}>
            <Box x={x} y={29} w={7} h={6} o={enter(t, b.all - 0.3 + i * 0.03, 0.3) * out} fill={hidden ? SUNK : BG} />
            <T x={x} y={29} size={3.4} o={enter(t, b.all - 0.3 + i * 0.03, 0.3) * out}>
              {hidden ? "？" : w}
            </T>
            <Line d={`M${x} 32.5V39`} p={(t - b.all) / 0.5} o={out * (1 - bert)} />
            <Box x={x} y={42} w={7} h={5} o={enter(t, b.all + 0.3, 0.3) * out * (1 - bert)} stroke={ATT} />
          </React.Fragment>
        )
      })}
      <T x={68} y={49} size={2.8} color={MUTED} o={enter(t, b.all, 0.3) * out * (1 - bert)}>
        {t > b.tag ? "比如给整句打标签：读完整句再判断" : "一次，每个位置同时给出结果"}
      </T>
      {[1, 2, 4, 5].map((i) => (
        <Line key={i} d={`M${46 + i * 9} 33Q${(46 + i * 9 + 73) / 2} ${44 + Math.abs(i - 3)} 73 33`} p={(t - b.sides + 0.3) / 0.7} color={DATA} o={out} />
      ))}
      <T x={68} y={47} size={3.2} weight={600} o={enter(t, b.bertW, 0.3) * out}>
        BERT（2018）：只编码
      </T>
      <T x={68} y={52} size={2.6} color={MUTED} o={enter(t, b.sides, 0.3) * out}>
        训练时：遮住一些词，用两边来猜
      </T>
    </>
  )
}

function ChapterThree({ t, b }: StageProps) {
  if (t < b.dec - 0.1 || t > b.both + 0.6) return null
  const out = fade(t, b.both)
  const written = t > b.next + 0.4 ? 2 : t > b.one + 0.3 ? 1 : 0
  return (
    <>
      <Cells kind="dec" x={22} y={30} s={30} o={enter(t, b.dec, 0.4) * out} />
      <Term x={66} y={13} word="只解码" gloss="只读自己和前面" o={enter(t, b.decW, 0.3) * out} />
      <T x={22} y={50} size={2.8} color={MUTED} o={enter(t, b.tri, 0.3) * out}>
        剩下一个三角
      </T>
      {["山", "水", "月", "＞", "月", "水"].map((w, i) => {
        const x = 46 + i * 9
        const ans = i >= 4
        const o = ans ? (i - 4 < written ? 1 : 0) : enter(t, b.front - 0.4 + i * 0.1, 0.3)
        return (
          <React.Fragment key={i}>
            <Box x={x} y={31} w={7} h={6} o={o * out} stroke={ans ? ATT : MUTED} />
            <T x={x} y={31} size={3.4} o={o * out}>
              {w}
            </T>
          </React.Fragment>
        )
      })}
      <Line d="M73 35Q68 43 46 35" p={(t - b.one + 0.3) / 0.6} o={out} color={DATA} />
      <T x={55} y={26} size={2.6} color={MUTED} o={enter(t, b.ask, 0.3) * out}>
        先写题目
      </T>
      <T x={86} y={26} size={2.6} color={MUTED} o={enter(t, b.one, 0.3) * out}>
        接着写答案
      </T>
      <T x={68} y={41.4} size={2.8} o={enter(t, b.cmask, 0.3) * out}>
        因果掩码：右边挡掉{t > b.guess ? "，看不到要猜的字" : ""}
      </T>
      <T x={68} y={46} size={3.2} weight={600} o={enter(t, b.gptW, 0.3) * out}>
        GPT（2018）：只解码
      </T>
      <T x={68} y={51} size={2.6} color={MUTED} o={enter(t, b.ours, 0.3) * out}>
        前几节的小 GPT 也是
      </T>
    </>
  )
}

function ChapterFour({ t, b }: StageProps) {
  if (t < b.both - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  return (
    <>
      <Term x={35} y={11} word="编码加解码" o={enter(t, b.bothW, 0.3) * out} size={4} />
      <Part x={18} y={30} w={18} h={11} label="编码器" color={DATA} o={enter(t, b.encode, 0.3) * out} />
      <Part x={50} y={30} w={18} h={11} label="解码器" color={ATT} o={enter(t, b.decode, 0.3) * out} />
      <T x={18} y={45} size={2.8} o={enter(t, b.encode, 0.3) * out}>
        输入：山水月
      </T>
      <Line d="M18 42V36" p={(t - b.encode) / 0.4} o={out} />
      <T x={18} y={50} size={2.6} color={MUTED} o={enter(t, b.vecs, 0.3) * out}>
        每个输入位置一个向量
      </T>
      <T x={50} y={45} size={2.8} o={enter(t, b.past, 0.3) * out}>
        输出：月水…
      </T>
      <T x={50} y={50} size={2.6} color={MUTED} o={enter(t, b.past, 0.3) * out}>
        只读自己写过的
      </T>
      <Line d="M50 36V42" p={(t - b.past) / 0.4} o={out} />
      <Line d="M27.5 30H40.5M38.5 28.5L40.8 30L38.5 31.5" p={(t - b.back) / 0.7} color={FG} sw={0.5} o={out} />
      <T x={34} y={21} size={3} weight={600} o={enter(t, b.crossW, 0.3) * out}>
        交叉注意力
      </T>
      <T x={34} y={39} size={2.4} color={MUTED} o={enter(t, b.once2, 0.3) * out}>
        {t > b.step ? "每写一步都读一次" : "编码器只算一次"}
      </T>
      <Cells kind="both" x={80} y={28} s={28} o={enter(t, b.decode, 0.4) * out} />
      <T x={80} y={44} size={2.6} weight={500} o={span(t, b.y17, b.t5w - 0.2, 0.3, 0.3) * out}>
        2017 年的论文：做翻译
      </T>
      <T x={80} y={44} size={2.6} weight={500} o={enter(t, b.t5w, 0.3) * out}>
        T5（2019）也用它
      </T>
      <T x={80} y={48.5} size={2.6} color={MUTED} o={enter(t, b.io, 0.3) * out}>
        任务写成文字进、文字出
      </T>
      <T x={50} y={53} size={2.4} color={MUTED} o={enter(t, b.own, 0.3) * out}>
        各自论文的选择，不代表某类任务只能这么做
      </T>
    </>
  )
}

function ChapterFive({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  // an order of its own: the experiment shuffles again, and the film names none of them
  const show: Kind[] = ["dec", "both", "enc"]
  return (
    <>
      <T x={50} y={11} size={3.2} weight={600} o={enter(t, b.rev, 0.3)}>
        任务：山水月风花云 → 云花风月水山
      </T>
      {show.map((k, i) => (
        <React.Fragment key={k}>
          <Cells kind={k} x={22 + i * 28} y={29} s={21} o={enter(t, b.three2 + i * 0.2, 0.4)} />
          <T x={22 + i * 28} y={43.5} size={3} weight={500} o={enter(t, b.three2 + i * 0.2, 0.4)}>
            模型{"甲乙丙"[i]}
            {t > b.bet ? "：哪种？" : ""}
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={50} size={2.8} color={MUTED} o={span(t, b.right, b.count - 0.3, 0.3, 0.3)}>
        这一次：测试题都写对了，光看输出认不出来
      </T>
      <T x={50} y={50} size={2.8} color={MUTED} o={enter(t, b.count, 0.3)}>
        看：几行几列，哪一块读不到
      </T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <ChapterOne {...p} />
      <ChapterTwo {...p} />
      <ChapterThree {...p} />
      <ChapterFour {...p} />
      <ChapterFive {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "三种形态", audio, timing, poster: timing.beats.crossW + 1, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
