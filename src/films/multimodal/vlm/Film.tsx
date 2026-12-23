import * as React from "react"
import { trace } from "@/lab/colors"
import { PICTURES, answer, look, read } from "@/widgets/multimodal/vlm-model"
import { coverage } from "@/widgets/multimodal/shapes-set"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, T, Term, chaptersOf, easeInOut, enter, lerp, span, type LessonFilmDef, type StageProps } from "../../kit"
import { Box, FG, Line, MUTED, Part, Pic, fade } from "../parts"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 多模态大模型, four chapters. The picture, the question and the answer are the experiment's model's.
 * 1 语言模型只收向量: characters turn into columns of numbers; a picture arrives beside them with a question mark.
 *   → the picture stays on the left and becomes the pipeline's start: chapter 2.
 * 2 编码器和投影层: picture → encoder → columns (locked) → projector → taller columns → in front of the question's
 *   columns → language model → the answer, one character at a time.
 *   → the row of columns gives way to three other ways: chapter 3.
 * 3 别的接法和语音: cross-attention; no encoder; sound → spectrogram → vectors.
 * 4 往下: the four tables with their shapes.
 */

const SPEC = PICTURES[0]
const COV = coverage(SPEC)
const ASK = "几个？"
const SEEN = look(SPEC)
const SAID = answer(SEEN, ASK).text
const TABLES = [SEEN.patches, SEEN.features, SEEN.projected, read(SEEN, ASK).input]
const IMG = trace.data
const TXT = trace.good

/* A vector as a column of shaded cells. */
function Vec({ x, y, n, color, o, seed = 1, h = 1.8 }: { x: number; y: number; n: number; color: string; o: number; seed?: number; h?: number }) {
  if (o <= 0.001) return null
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Box key={i} x={x} y={y + i * h} w={2.2} h={h * 0.85} rx={0.2} fill={color} stroke={color} sw={0.1} o={o * (0.25 + (((i + seed) * 7) % 9) / 13)} />
      ))}
    </>
  )
}

function One({ t, b }: StageProps) {
  if (t > b.enc + 0.6) return null
  const out = fade(t, b.enc - 0.2)
  return (
    <>
      {Array.from(ASK).map((c, i) => (
        <React.Fragment key={i}>
          <T x={16 + i * 8} y={18} size={4} o={enter(t, b.char + i * 0.1, 0.3) * out}>
            {c}
          </T>
          <Line d={`M${16 + i * 8} 21.5V25.5`} p={(t - b.vec + 0.4) / 0.3} o={out} />
          <Vec x={16 + i * 8} y={28} n={6} color={TXT} seed={i} o={enter(t, b.vec + i * 0.1, 0.3) * out} />
        </React.Fragment>
      ))}
      <T x={24} y={45} size={2.8} color={MUTED} o={enter(t, b.flow, 0.3) * out}>
        模型里只有向量
      </T>
      <Pic cov={COV} color={SPEC.color} x={lerp(56, 8, easeInOut((t - b.enc + 0.6) / 0.8))} y={17} size={20} o={enter(t, b.img, 0.4) * fade(t, b.enc)} />
      <T x={66} y={45} size={3.6} weight={600} o={enter(t, b.img + 0.5, 0.3) * out}>
        图 → 一串向量？
      </T>
    </>
  )
}

function Pipe({ t, b }: StageProps) {
  if (t < b.enc - 0.1 || t > b.other + 0.6) return null
  const out = fade(t, b.other)
  const move = easeInOut((t - b.front + 0.4) / 0.9)
  const projected = t > b.pj
  return (
    <>
      <Pic cov={COV} color={SPEC.color} x={8} y={17} size={20} patch={6} grid={enter(t, b.each - 0.5, 0.6)} o={enter(t, b.enc, 0.2) * out} />
      <Line d="M29 27H33M31.5 25.6L33.2 27L31.5 28.4" p={(t - b.encw + 0.3) / 0.4} o={out} />
      <Part x={43} y={27} w={18} h={8} label="图像编码器" color={IMG} o={enter(t, b.encw, 0.3) * out} />
      <T x={43} y={35} size={2.8} weight={600} o={enter(t, b.lock, 0.3) * fade(t, b.cat) * out}>
        冻结：参数不改
      </T>
      <T x={43} y={20} size={2.6} color={MUTED} o={enter(t, b.ready, 0.3) * fade(t, b.cat) * out}>
        常常是现成的
      </T>
      {Array.from({ length: 4 }, (_, i) => (
        <Vec key={i} x={lerp(57 + i * 3.4, 14 + i * 3.4, move)} y={lerp(projected ? 16 : 19, 38, move)} n={projected ? 8 : 5} color={IMG} seed={i} h={lerp(1.8, 1.3, move)} o={enter(t, b.each + i * 0.1, 0.3) * out} />
      ))}
      <T x={43} y={39} size={2.6} color={MUTED} o={span(t, b.prev, b.cat - 0.2, 0.3, 0.3)}>
        上一节练过图文配对的那个
      </T>
      <T x={64} y={33} size={2.6} color={MUTED} o={span(t, b.alike, b.lv - 0.2, 0.3, 0.3)}>
        对语言模型来说，都是一列向量
      </T>
      <T x={62} y={11} size={2.6} color={MUTED} o={span(t, b.each, b.mis - 0.2, 0.3, 0.3)}>
        每小块一个（画 4 个）
      </T>
      <T x={76} y={23} size={2.8} o={span(t, b.mis, b.pj - 0.2, 0.3, 0.3)}>
        维度对不上
      </T>
      <Term x={80} y={23} word="投影层" gloss="乘一个矩阵" size={3.6} o={enter(t, b.pj, 0.3) * fade(t, b.cat - 0.2)} />
      {Array.from(ASK).map((c, i) => (
        <React.Fragment key={i}>
          <Vec x={29 + i * 3.4} y={38} n={8} h={1.3} color={TXT} seed={i + 4} o={enter(t, b.back + i * 0.08, 0.3) * out} />
          <T x={29 + i * 3.4} y={51} size={2.4} o={enter(t, b.back + i * 0.08, 0.3) * out}>
            {c}
          </T>
        </React.Fragment>
      ))}
      <T x={19} y={51} size={2.6} color={MUTED} o={enter(t, b.front, 0.3) * out}>
        图在前
      </T>
      <T x={61} y={34} size={2.8} o={span(t, b.position, b.next, 0.3, 0.3)}>
        每行加位置向量
      </T>
      <Line d="M41 43H49M47.5 41.6L49.2 43L47.5 44.4" p={(t - b.next + 0.4) / 0.4} o={out} />
      <Part x={60} y={43} w={19} h={8} label="语言模型" color={TXT} o={enter(t, b.next - 0.2, 0.3) * out} />
      <Line d="M70.5 43H75M73.5 41.6L75.2 43L73.5 44.4" p={(t - b.write + 0.3) / 0.3} o={out} />
      {Array.from(SAID).map((c, i) => (
        <T key={i} x={80 + i * 5} y={43} size={4.4} weight={600} o={enter(t, b.write + i * 0.5, 0.3) * out}>
          {c}
        </T>
      ))}
      <T x={73} y={12} size={3.2} weight={600} o={enter(t, b.lv, 0.3) * out}>
        LLaVA（2023）
      </T>
      <T x={73} y={17} size={2.8} color={MUTED} o={enter(t, b.lin, 0.3) * out}>
        投影 = 一个线性层
      </T>
      <T x={73} y={22} size={2.8} color={MUTED} o={enter(t, b.pjonly, 0.3) * out}>
        先只训投影{t > b.both ? "，再连语言模型一起" : ""}
      </T>
    </>
  )
}

function Others({ t, b }: StageProps) {
  if (t < b.other - 0.1 || t > b.recap + 0.6) return null
  const first = fade(t, b.audio - 0.2)
  const out = fade(t, b.recap)
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.not, 0.3) * fade(t, b.fl - 0.2)}>
        接法不止一种
      </T>
      <T x={25} y={12} size={3.2} weight={600} o={enter(t, b.fl, 0.3) * first}>
        Flamingo：插层
      </T>
      {["语言模型层", "交叉注意力", "语言模型层"].map((w, i) => (
        <Part key={i} x={25} y={20 + i * 9} w={24} h={6.5} label={w} color={i === 1 ? IMG : TXT} o={enter(t, i === 1 ? b.xa : b.fl + i * 0.1, 0.3) * first} />
      ))}
      <Line d="M5 29H12.5M11 27.6L12.7 29L11 30.4" p={(t - b.kv + 0.3) / 0.4} color={IMG} sw={0.5} o={first} />
      <T x={7} y={34} size={2.6} color={MUTED} o={enter(t, b.kv, 0.3) * first}>
        图像
      </T>
      <T x={25} y={46} size={2.8} o={enter(t, b.q, 0.3) * first}>
        查询来自文字{t > b.kv ? "，键和值来自图" : ""}
      </T>
      <T x={73} y={12} size={3.2} weight={600} o={enter(t, b.noenc, 0.3) * first}>
        不要单独的编码器
      </T>
      <Part x={60} y={26} w={14} h={7} label="图像块" color={IMG} o={enter(t, b.gm, 0.3) * first} />
      <Line d="M67.5 26H76M74.5 24.6L76.2 26L74.5 27.4" p={(t - b.direct + 0.2) / 0.4} o={first} />
      <Part x={85} y={26} w={16} h={7} label="语言模型" color={TXT} o={enter(t, b.gm, 0.3) * first} />
      <T x={72} y={35} size={2.8} o={enter(t, b.direct, 0.3) * first}>
        Gemma 4（12B 款）：直接投影
      </T>
      <Term x={50} y={11} word="语音" gloss="也变成一串向量" size={3.6} o={enter(t, b.snd, 0.3) * out} />
      {Array.from({ length: 24 }, (_, i) => (
        <Box key={i} x={8 + i * 1.2} y={28} w={0.7} h={2 + ((i * 11) % 9)} rx={0.3} fill={FG} stroke={FG} sw={0.05} o={enter(t, b.wh + i * 0.015, 0.2) * out} />
      ))}
      <Line d="M38 28H42M40.5 26.6L42.2 28L40.5 29.4" p={(t - b.spec + 0.3) / 0.3} o={out} />
      {Array.from({ length: 48 }, (_, i) => (
        <Box key={i} x={45 + (i % 8) * 2} y={23 + Math.floor(i / 8) * 2} w={1.9} h={1.9} rx={0.1} fill={IMG} stroke={IMG} sw={0.05} o={enter(t, b.spec + (i % 8) * 0.05, 0.2) * (0.15 + ((i * 7) % 11) / 13) * out} />
      ))}
      <T x={52} y={39} size={2.8} o={enter(t, b.spec, 0.3) * out}>
        频谱图（示意）
      </T>
      <Line d="M62 28H68M66.5 26.6L68.2 28L66.5 29.4" p={(t - b.spec - 0.5) / 0.3} o={out} />
      <Part x={79} y={28} w={18} h={7} label="编码器" color={IMG} o={enter(t, b.spec + 0.5, 0.3) * out} />
      <T x={50} y={48} size={3} weight={500} o={enter(t, b.cut, 0.3) * out}>
        Gemma 4（12B 款）：40 毫秒一段，直接投影
      </T>
    </>
  )
}

function Recap({ t, b }: StageProps) {
  if (t < b.recap - 0.1) return null
  return (
    <>
      <Pic cov={COV} color={SPEC.color} x={7} y={19} size={16} o={enter(t, b.recap + 0.2, 0.4)} />
      <T x={15} y={40} size={2.6} color={MUTED} o={enter(t, b.small, 0.3)}>
        很小的看图回答模型
      </T>
      <T x={15} y={45} size={3} weight={600} o={enter(t, b.qs, 0.3)}>
        {ASK}
      </T>
      {["小块表", "编码器输出", "投影以后", "拼接后加位置"].map((w, i) => (
        <React.Fragment key={w}>
          <Part x={45} y={17 + i * 9} w={24} h={6.5} label={w} color={IMG} o={enter(t, b.qs + i * 0.15, 0.3)} />
          <T x={74} y={17 + i * 9} size={3.2} weight={600} o={enter(t, b.row + i * 0.12, 0.3)}>
            {TABLES[i].length} 行
          </T>
          <T x={87} y={17 + i * 9} size={3.2} weight={600} o={enter(t, b.col + i * 0.12, 0.3)}>
            {TABLES[i][0].length} 列
          </T>
        </React.Fragment>
      ))}
    </>
  )
}

function Stage(p: StageProps) {
  return (
    <>
      <ChapterMark t={p.t} chapters={CHAPTERS} />
      <One {...p} />
      <Pipe {...p} />
      <Others {...p} />
      <Recap {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "多模态大模型", audio, timing, poster: timing.beats.write + 2, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
