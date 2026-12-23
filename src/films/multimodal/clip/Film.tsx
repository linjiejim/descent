import * as React from "react"
import { trace } from "@/lab/colors"
import { matches, matrix, model, round } from "@/widgets/multimodal/clip-model"
import { caption, coverage } from "@/widgets/multimodal/shapes-set"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, Pic, fade } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 对齐图文, five chapters. Pictures and the matrix are the trained model's (clip-model.ts), on a round of its own
 * (not the first one the experiment deals).
 * 1 两种东西: one picture, one sentence, a question mark between.
 *   → both stay; an encoder rises under each: chapter 2.
 * 2 同一个空间: two vectors become two arrows from one origin; the angle closes.
 *   → the picture and sentence multiply into a column and a row: chapter 3.
 * 3 对比学习: four pictures, four sentences, a 4×4 grid; diagonal up, others down; row and column; CLIP.
 *   → the grid gives way to one picture and three class sentences: chapter 4.
 * 4 拿来分类: sentences compared with one picture, the best lights up.
 * 5 往下: the 6×6 of the experiment, unrevealed, then its shuffled matches marked.
 */

const DATA = trace.data
const GOOD = trace.good
const R = round(3)
const M = matrix(R.pictures, R.captions, 32)
const MATCHES = matches(R.pictures, R.captions)
const LETTERS = "甲乙丙丁戊己"
// the four pictures of the grid, each with its own caption in the same order, so the right pairs are the diagonal
const FOUR = R.pictures.slice(0, 4)
const CAPS = FOUR.map((s) => caption(s))
const M4 = matrix(FOUR, CAPS, 32)
const ONE = FOUR[0]

function Arrow({ a, p = 1, color, o }: { a: number; p?: number; color: string; o: number }) {
  if (o <= 0.001) return null
  const x = 50 + 17 * Math.cos(a)
  const y = 40 - 17 * Math.sin(a)
  return (
    <Svg>
      <g opacity={o}>
        <path d={`M50 40L${lerp(50, x, p)} ${lerp(40, y, p)}`} stroke={color} strokeWidth={0.6} />
        <circle cx={lerp(50, x, p)} cy={lerp(40, y, p)} r={0.9} fill={color} />
      </g>
    </Svg>
  )
}

function Pair({ t, b }: StageProps) {
  if (t > b.batch + 0.6) return null
  const out = fade(t, b.batch)
  const space = easeInOut((t - b.space2 + 0.5) / 0.9)
  const close = easeInOut((t - b.near + 0.2) / 1.2)
  return (
    <>
      <Pic cov={coverage(ONE)} color={ONE.color} x={lerp(16, 9, space)} y={lerp(14, 10, space)} size={lerp(20, 12, space)} o={enter(t, b.img, 0.4) * out} />
      <T x={lerp(72, 85, space)} y={lerp(24, 16, space)} size={lerp(4, 3, space)} weight={600} o={enter(t, b.txt, 0.3) * out}>
        「{caption(ONE)}」
      </T>
      <T x={50} y={24} size={6} weight={600} o={span(t, b.same, b.two - 0.3, 0.3, 0.3)}>
        ？
      </T>
      <T x={50} y={44} size={3} color={MUTED} o={span(t, b.cant, b.same - 0.3, 0.3, 0.3)}>
        一边是颜色浓淡，一边是字的编号
      </T>
      <T x={26} y={35} size={2.6} color={MUTED} o={enter(t, b.vitx, 0.3) * (1 - space)}>
        一个小 ViT
      </T>
      <T x={72} y={35} size={2.6} color={MUTED} o={enter(t, b.tf, 0.3) * (1 - space)}>
        读字的小 Transformer
      </T>
      <Part x={26} y={42} w={20} h={7} label="图像编码器" color={DATA} o={enter(t, b.two, 0.3) * (1 - space)} />
      <Part x={72} y={42} w={20} h={7} label="文字编码器" color={GOOD} o={enter(t, b.two, 0.3) * (1 - space)} />
      {Array.from({ length: 8 }, (_, i) => (
        <React.Fragment key={i}>
          <Box x={19 + i * 2} y={50} w={1.7} h={3.5} rx={0.2} fill={DATA} stroke={DATA} o={enter(t, b.vi + i * 0.04, 0.2) * (0.25 + ((i * 5) % 7) / 10) * (1 - space)} />
          <Box x={65 + i * 2} y={50} w={1.7} h={3.5} rx={0.2} fill={GOOD} stroke={GOOD} o={enter(t, b.vt + i * 0.04, 0.2) * (0.25 + ((i * 3) % 7) / 10) * (1 - space)} />
        </React.Fragment>
      ))}
      <Arrow a={lerp(2.4, 1.45, close)} color={DATA} p={space} o={enter(t, b.space2 - 0.4, 0.3) * out} />
      <Arrow a={lerp(0.6, 1.3, close)} color={GOOD} p={space} o={enter(t, b.space2 - 0.4, 0.3) * out} />
      <T x={50} y={47} size={2.8} color={MUTED} o={enter(t, b.space2, 0.3) * out}>
        一起训练，让配对的方向更接近
      </T>
      <T x={50} y={52} size={3.2} weight={600} o={enter(t, b.max, 0.3) * out}>
        相似度最高是 1
      </T>
    </>
  )
}

/* The 4×4 grid of chapter 3: cell (r, c) at (44 + c·9, 17 + r·8). */
function Grid({ t, b }: StageProps) {
  if (t < b.batch - 0.1 || t > b.zero + 0.6) return null
  const out = fade(t, b.zero)
  const up = enter(t, b.up, 0.4)
  const down = enter(t, b.down, 0.4)
  return (
    <>
      <T x={50} y={29} size={3.4} weight={600} o={enter(t, b.blank, 0.3) * fade(t, b.lot - 0.2)}>
        刚开始：哪张图配哪句话，分不出
      </T>
      {FOUR.map((s, i) => (
        <React.Fragment key={i}>
          <Pic cov={coverage(s)} color={s.color} x={31} y={14 + i * 8.6} size={7.4} o={enter(t, b.lot + i * 0.08, 0.3) * out} />
          <T x={46 + i * 11} y={9} size={2.4} o={enter(t, b.lot + 0.3 + i * 0.08, 0.3) * out}>
            {CAPS[i].slice(0, 2)}
          </T>
          <T x={46 + i * 11} y={12} size={2.4} o={enter(t, b.lot + 0.3 + i * 0.08, 0.3) * out}>
            {CAPS[i].slice(2)}
          </T>
        </React.Fragment>
      ))}
      {M4.cos.flatMap((row, r) =>
        row.map((v, c) => {
          const o = enter(t, b.sq - 0.4 + (r + c) * 0.05, 0.25) * out
          const right = r === c
          return (
            <React.Fragment key={`${r}${c}`}>
              <Box x={46 + c * 11} y={17.7 + r * 8.6} w={10} h={7.4} o={o} fill={right && up > 0.5 ? "var(--muted)" : undefined} stroke={right && t > b.up ? FG : MUTED} sw={right && t > b.up ? 0.5 : 0.2} />
              <T x={46 + c * 11} y={17.7 + r * 8.6} size={2.6} o={o * down}>
                {v.toFixed(2)}
              </T>
              <T x={46 + c * 11} y={17.7 + r * 8.6} size={2.6} color={MUTED} o={o * (right ? up : 0) * (1 - down)}>
                调高
              </T>
            </React.Fragment>
          )
        }),
      )}
      <T x={15} y={14} size={3} weight={500} o={span(t, b.sixteen, b.cl - 0.3, 0.3, 0.3)}>
        {FOUR.length} 对 → {M4.cos.length * CAPS.length} 格
      </T>
      <T x={15} y={46} size={2.6} color={MUTED} o={span(t, b.others, b.row - 0.3, 0.3, 0.3)}>
        错配就是别人的话
      </T>
      <Line d="M41 17.7H86M84 16.4L86.3 17.7L84 19" p={(t - b.row + 0.2) / 0.6} color={DATA} sw={0.6} o={0.45 * fade(t, b.cl) * out} />
      <Line d="M46 14V47M44.7 45L46 47.3L47.3 45" p={(t - b.col + 0.2) / 0.6} color={GOOD} sw={0.6} o={0.45 * fade(t, b.cl) * out} />
      <Term x={15} y={26} word="对比学习" gloss="认出正确配对" size={3.8} o={enter(t, b.cl, 0.3) * out} />
      <T x={15} y={40} size={3} weight={600} o={enter(t, b.clipw, 0.3) * out}>
        CLIP（2021）
      </T>
      <T x={15} y={45} size={2.8} o={enter(t, b.four, 0.3) * out}>
        4 亿对图文
      </T>
      <T x={62} y={52} size={2.4} color={MUTED} o={enter(t, b.down, 0.3) * out}>
        训练完成后实测的余弦相似度
      </T>
    </>
  )
}

function Zero({ t, b }: StageProps) {
  if (t < b.zero - 0.1 || t > b.recap + 0.6) return null
  const out = fade(t, b.recap)
  return (
    <>
      <Pic cov={coverage(ONE)} color={ONE.color} x={12} y={16} size={22} o={enter(t, b.zero + 0.2, 0.4) * out} />
      <T x={66} y={13} size={3} weight={600} o={enter(t, b.nocls, 0.3) * out}>
        不另训分类器
      </T>
      {CAPS.slice(0, 3).map((c, i) => {
        const hit = i === M4.pick[0] && t > b.best
        return (
          <React.Fragment key={c}>
            <Part x={66} y={22 + i * 8.5} w={28} h={6.4} label={`「${c}」`} color={hit ? FG : MUTED} fill={hit ? "var(--muted)" : undefined} o={enter(t, b.sent + i * 0.12, 0.3) * out} />
            <Line d={`M35 27L51.5 ${22 + i * 8.5}`} p={(t - b.best + 0.6) / 0.5} color={hit ? DATA : MUTED} sw={hit ? 0.7 : 0.2} o={out} />
            <T x={86} y={22 + i * 8.5} size={2.8} o={enter(t, b.best, 0.3) * out}>
              {M4.cos[0][i].toFixed(2)}
            </T>
          </React.Fragment>
        )
      })}
      <T x={23} y={45} size={2.6} color={MUTED} o={enter(t, b.seen, 0.3) * out}>
        多准：看训练时见过什么
      </T>
      <Term x={66} y={47} word="零样本分类" gloss="没给这个任务标过训练图" o={enter(t, b.zsw, 0.3) * out} size={3.6} />
    </>
  )
}

function Recap({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  const shown = enter(t, b.rev, 0.5)
  return (
    <>
      {R.pictures.map((s, i) => (
        <Pic key={i} cov={coverage(s)} color={s.color} x={14} y={10 + i * 6.8} size={6} o={enter(t, b.six + i * 0.08, 0.3)} />
      ))}
      {R.captions.map((c, i) => (
        <React.Fragment key={c}>
          <T x={34} y={13 + i * 6.8} size={2.5} o={enter(t, b.six + i * 0.08, 0.3)}>
            {LETTERS[i]} {c}
          </T>
          <T x={55 + i * 6.8} y={8} size={2.4} o={enter(t, b.then, 0.3)}>
            {LETTERS[i]}
          </T>
        </React.Fragment>
      ))}
      {M.cos.flatMap((row, r) =>
        row.map((_, c) => {
          const x = 55 + c * 6.8
          const y = 13 + r * 6.8
          return (
            <React.Fragment key={`${r}${c}`}>
              <Box x={x} y={y} w={6} h={6} fill={DATA} o={enter(t, b.then + (r + c) * 0.04, 0.25) * (0.08 + 0.8 * M.p[r][c] * shown)} />
              {MATCHES[r] === c && <Box x={x} y={y} w={6} h={6} fill="none" stroke={FG} sw={0.6} o={enter(t, b.dia, 0.3)} />}
            </React.Fragment>
          )
        }),
      )}
      <T x={72} y={53} size={2.6} weight={500} o={span(t, b.swap, b.dia - 0.2, 0.3, 0.3)}>
        训练时一批：{model(2).batch}、{model(8).batch}、{model(32).batch} 对
      </T>
      <T x={72} y={53} size={2.8} weight={600} o={enter(t, b.dia, 0.3)}>
        框里是正确配对
      </T>
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <Pair {...p} />
      <Grid {...p} />
      <Zero {...p} />
      <Recap {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "对齐图文", audio, timing, poster: timing.beats.down + 1.5, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
