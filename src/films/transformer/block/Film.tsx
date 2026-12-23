import * as React from "react"
import { trace } from "@/lab/colors"
import { BLOCK_NUMBERS as N } from "@/widgets/transformer/block-numbers"
import { fmt2 } from "@/widgets/transformer/block-format"
import { LessonFilm } from "../../LessonFilm"
import {
  ChapterMark,
  Draw,
  Svg,
  T,
  Term,
  chaptersOf,
  easeInOut,
  enter,
  lerp,
  span,
  spring,
  type LessonFilmDef,
  type StageProps,
} from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 一个 block, about 3 and a half minutes, five chapters. The vectors, lengths, weights and the standard deviation are block 1
 * of the poem model of start/play reading 床前看月光， (block-numbers.ts; film.test.ts holds it to the model).
 * The ablation numbers are left out: the reader bets on them in experiment 2. All times are beats.
 *
 * 1 一个 block: 「注意力」 box alone; a dashed frame closes around it, MLP joins and each gets a 归一化 in front: a block. The block
 *   shrinks and a second one stacks above it. The sentence's cards come up below, each growing a strip of its 64
 *   real numbers.
 *   → the comma's strip carries the cut: it glides to the left end of a long line.
 * 2 残差流: the line is the stream; a branch leaves it, goes through a part and comes back at ⊕. The comma's
 *   vector before, the addition and the sum, as three strips with their lengths. 「残差连接」 and the open question.
 *   → the sublayer box carries the cut: it splits into the two sublayers of chapter 3.
 * 3 两个子层: attention and MLP boxes; the seven positions with arcs into the comma, thickness = real head-averaged
 *   weight; the MLP's two layers 64 → 256 → 64 with GELU drawn against ReLU; what three positions' MLPs read (after
 *   attention is added back and normalized), each through the same MLP; only the comma's lights.
 *   → the comma's strip carries the cut into chapter 4.
 * 4 归一化放在哪: bars of the comma's numbers, then standardized (std 0.15 → about 1), times the gain, plus the offset (0.82); two wirings side by
 *   side: pre-LN (this model) and post-LN (2017), with the 2020 study under pre.
 * 5 往下动手: from the recap line, the two additions as one stream (x, x′), the final LayerNorm and the score; the two experiment cards; the
 *   inference-time caveat.
 */

const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BG = "var(--background)"
const SUNK = "var(--muted)"
const ATT = trace.good
const MLPC = trace.loss
const NORM = trace.weights
const X = trace.data
// the vectors entering block 1 are small (std 0.15): the film draws them on a scale where that still shows
const FULL = 0.45

const CHARS = ["换行", ...Array.from(N.sentence)]
const COMMA = CHARS.length - 1

type Ctx = StageProps & { mv: (at: number, dur?: number) => number }

function Box({ x, y, w, h, o = 1, stroke = MUTED, sw = 0.25, fill = BG, dash, rx = 1 }: { x: number; y: number; w: number; h: number; o?: number; stroke?: string; sw?: number; fill?: string; dash?: string; rx?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={rx} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} opacity={o} />
    </Svg>
  )
}

function Part({ x, y, w = 16, h = 6, label, color, o = 1, size = 3, hl = 0 }: { x: number; y: number; w?: number; h?: number; label: string; color: string; o?: number; size?: number; hl?: number }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={h} o={o} stroke={color} sw={0.35 + 0.35 * hl} fill={hl > 0.5 ? SUNK : BG} />
      <T x={x} y={y} size={size} weight={500} o={o}>
        {label}
      </T>
    </>
  )
}

/** A vector drawn as a strip of coloured cells: blue above zero, orange below, stronger = larger. Vertical or horizontal. */
function Strip({ v, x, y, len, thick, o = 1, vertical = false, hl = false, full = FULL }: { v: readonly number[]; x: number; y: number; len: number; thick: number; o?: number; vertical?: boolean; hl?: boolean; full?: number }) {
  if (o <= 0.001) return null
  const c = len / v.length
  return (
    <Svg>
      <g opacity={o}>
        {v.map((value, i) => (
          <rect
            key={i}
            x={vertical ? x - thick / 2 : x - len / 2 + i * c}
            y={vertical ? y - len / 2 + i * c : y - thick / 2}
            width={vertical ? thick : c + 0.02}
            height={vertical ? c + 0.02 : thick}
            fill={value >= 0 ? X : trace.loss}
            stroke="none"
            opacity={Math.min(1, Math.abs(value) / full)}
          />
        ))}
        <rect x={vertical ? x - thick / 2 : x - len / 2} y={vertical ? y - len / 2 : y - thick / 2} width={vertical ? thick : len} height={vertical ? len : thick} fill="none" stroke={hl ? FG : MUTED} strokeWidth={hl ? 0.35 : 0.2} />
      </g>
    </Svg>
  )
}

function Line({ d, p, color = MUTED, sw = 0.25, o = 1, dash }: { d: string; p: number; color?: string; sw?: number; o?: number; dash?: string }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <g opacity={o}>
        <Draw d={d} p={p} stroke={color} strokeWidth={sw} strokeDasharray={dash} fill="none" />
      </g>
    </Svg>
  )
}

function Plus({ x, y, o = 1 }: { x: number; y: number; o?: number }) {
  if (o <= 0.001) return null
  return (
    <>
      <Svg>
        <circle cx={x} cy={y} r={2} fill={BG} stroke={FG} strokeWidth={0.3} opacity={o} />
        <path d={`M${x - 1.1} ${y}H${x + 1.1}M${x} ${y - 1.1}V${y + 1.1}`} stroke={FG} strokeWidth={0.3} opacity={o} />
      </Svg>
    </>
  )
}

const fade = (t: number, out: number) => 1 - enter(t, out, 0.5)

// ── chapter 1: one block ─────────────────────────────────────────────────────

const CARD_X = (i: number) => 17 + i * 11
/** where chapter 2 starts from: the comma's strip */
const C1_COMMA = { x: CARD_X(COMMA), y: 38.8 }
const CARD_LEN = 8

/** The inside of one block: two sublayers, each with a normalization in front of it. */
function Pairs({ y, h, gather, att, mlp, norm }: { y: number; h: number; gather: number; att: number; mlp: number; norm: number }) {
  return (
    <>
      <Part x={lerp(50, 42, gather)} y={y} w={13} h={h} size={2.8} label="注意力" color={ATT} o={att} />
      <Part x={71} y={y} w={13} h={h} size={2.8} label="MLP" color={MLPC} o={mlp} />
      <Part x={29} y={y} w={11} h={h} size={2.6} label="归一化" color={NORM} o={norm} />
      <Part x={58} y={y} w={11} h={h} size={2.6} label="归一化" color={NORM} o={norm} />
    </>
  )
}

function ChapterOne({ t, b, mv }: Ctx) {
  if (t > b.stream + 1.2) return null
  const out = fade(t, b.stream)
  const shrink = mv(b.stackUp - 0.4, 0.8)
  const blockY = lerp(27, 17, shrink)
  const h = lerp(20, 10, shrink)
  const w = 56
  const stack = mv(b.stackUp + 0.1, 0.8)
  const vecIn = enter(t, b.read, 0.4)
  return (
    <>
      {/* the frame that packs the parts */}
      <Box x={50} y={blockY} w={w} h={h} o={enter(t, b.others, 0.5) * out} stroke={FG} dash="1.2 0.8" />
      <Pairs y={blockY} h={lerp(7, 5.5, shrink)} gather={mv(b.others, 0.8)} att={enter(t, b.attn, 0.4) * out} mlp={enter(t, b.others + 0.2, 0.4) * out} norm={enter(t, b.others + 0.4, 0.4) * out} />
      <T x={50} y={blockY - h / 2 - 3} size={4.4} weight={600} o={enter(t, b.blockWord, 0.3) * out * (1 - shrink)} scale={0.85 + 0.15 * spring(t, b.blockWord)}>
        block
      </T>
      <T x={50} y={40} size={2.8} color={MUTED} o={span(t, b.tf, b.others - 0.2, 0.4, 0.3)}>
        Transformer 的一部分
      </T>
      {/* the second block, stacked below the first */}
      <Box x={50} y={blockY + stack * 11.5} w={w} h={h} o={stack * out} stroke={FG} dash="1.2 0.8" />
      <Pairs y={blockY + stack * 11.5} h={5.5} gather={1} att={stack * out} mlp={stack * out} norm={stack * out} />
      <T x={15} y={blockY} size={2.6} color={MUTED} o={enter(t, b.two, 0.3) * out}>
        block 1
      </T>
      <T x={15} y={blockY + 11.5} size={2.6} color={MUTED} o={enter(t, b.two, 0.3) * out}>
        block 2
      </T>
      <T x={85} y={blockY + 6} size={3} weight={600} o={enter(t, b.two, 0.3) * out * (1 - enter(t, b.read, 0.3))}>
        叠了 2 个
      </T>
      {/* the sentence, one vector each */}
      {CHARS.map((c, i) => {
        const at = b.read + i * 0.12
        const comma = i === COMMA
        return (
          <React.Fragment key={i}>
            <T x={CARD_X(i)} y={45.8} size={c === "换行" ? 2.6 : 3.4} weight={500} o={enter(t, at, 0.3) * out}>
              {c}
            </T>
            <T x={CARD_X(i)} y={49.4} size={2.4} color={MUTED} o={enter(t, at + 0.3, 0.3) * out}>
              <span className="tabular">{i}</span>
            </T>
            {/* from b.stream on the comma's strip is chapter two's, which carries it away */}
            <Strip v={N.residIn[i]} x={CARD_X(i)} y={C1_COMMA.y} len={CARD_LEN} thick={3} vertical o={enter(t, b.each + i * 0.08, 0.4) * (comma ? (t < b.stream ? 1 : 0) : out) * vecIn} />
          </React.Fragment>
        )
      })}
      <T x={8} y={49.4} size={2.4} color={MUTED} o={enter(t, b.read + 0.3, 0.3) * out}>
        位置
      </T>
      <T x={50} y={53} size={2.8} color={MUTED} o={enter(t, b.n64, 0.3) * out}>
        每个位置一个向量：64 个数（蓝正橙负）
      </T>
    </>
  )
}

// ── chapter 2: the residual stream ───────────────────────────────────────────

const STREAM_Y = 24
const PART_X = 50

function ChapterTwo({ t, b, mv }: Ctx) {
  if (t < b.stream - 0.1 || t > b.parts + 1) return null
  const out = fade(t, b.parts)
  const lineP = easeInOut((t - b.flow) / 1.2)
  const branch = easeInOut((t - b.readIn) / 0.8)
  const back = easeInOut((t - b.addBack + 0.3) / 0.8)
  const glideIn = mv(b.stream, 0.9)
  const lensOut = enter(t, b.comma, 0.4)
  // the comma's strip travels from chapter 1 to the head of the stream
  const sx = lerp(C1_COMMA.x, 10, glideIn)
  const sy = lerp(C1_COMMA.y, STREAM_Y, glideIn)
  const rows = [
    { at: b.comma, len: b.l1, y: 37, name: "进来的 x", v: N.x, value: N.xLen },
    { at: b.l1 + 0.6, len: b.l2, y: 44, name: "注意力加的一笔", v: N.attn, value: N.attnLen },
    { at: b.l3 - 0.3, len: b.l3, y: 51, name: "相加之后", v: N.mid, value: N.midLen },
  ]
  return (
    <>
      <Line d={`M14 ${STREAM_Y}H90`} p={lineP} sw={1} color={X} o={out} />
      <Strip v={N.x} x={sx} y={sy} len={CARD_LEN} thick={3} vertical o={out} />
      <Term x={50} y={34} word="残差流" gloss="从头流到尾的这串向量" o={enter(t, b.streamWord, 0.3) * out * (1 - enter(t, b.plus - 0.3, 0.3))} />
      {/* the branch: read, compute, add back */}
      <Line d={`M30 ${STREAM_Y}V13H${PART_X - 7}`} p={branch} o={out} />
      <Part x={PART_X} y={13} w={14} h={6} label="子层" color={FG} o={enter(t, b.readIn, 0.3) * out} />
      <Line d={`M${PART_X + 7} 13H68V${STREAM_Y - 2}`} p={back} o={out} />
      <Plus x={68} y={STREAM_Y} o={enter(t, b.addBack, 0.3) * out} />
      <T x={30} y={10} size={2.6} color={MUTED} o={enter(t, b.readIn, 0.3) * out}>
        读数
      </T>
      <T x={64} y={8} size={2.6} color={MUTED} o={enter(t, b.delta, 0.3) * out}>
        算出一笔改动
      </T>
      <T x={76} y={STREAM_Y - 3.6} size={2.6} color={MUTED} o={enter(t, b.addBack, 0.3) * out * (1 - enter(t, b.resWord - 0.3, 0.3))}>
        加回去
      </T>
      <T x={50} y={34} size={4} weight={600} o={span(t, b.plus, b.comma - 0.2, 0.3, 0.3) * out}>
        是加，不是换
      </T>
      <T x={50} y={40} size={2.8} color={MUTED} o={span(t, b.still, b.comma - 0.2, 0.3, 0.3) * out}>
        往下传的是原来的向量加上改动
      </T>
      {/* the comma's three vectors */}
      <T x={14} y={31} size={2.6} color={MUTED} anchor="start" o={lensOut * out}>
        第 1 层，「，」这个位置
      </T>
      {rows.map((r, i) => (
        <React.Fragment key={i}>
          <T x={29} y={r.y} size={2.6} anchor="end" o={enter(t, r.at, 0.3) * out}>
            {r.name}
          </T>
          <Strip v={r.v} x={53} y={r.y} len={44} thick={4} o={enter(t, r.at, 0.4) * out} />
          <T x={78} y={r.y} size={3} weight={600} anchor="start" o={enter(t, r.len, 0.3) * out} scale={0.9 + 0.1 * spring(t, r.len)}>
            <span className="tabular">长度 {fmt2(r.value)}</span>
          </T>
        </React.Fragment>
      ))}
      <T x={42} y={31} size={2.4} color={MUTED} anchor="start" o={enter(t, b.l1, 0.3) * fade(t, b.resWord - 0.3) * out}>
        长度＝各数平方和开根号
      </T>
      <T x={90} y={31} size={2.4} color={MUTED} anchor="end" o={span(t, b.notSum, b.resWord - 0.3, 0.3, 0.3) * out}>
        不是 1.20 + 0.76
      </T>
      <T x={84} y={14} size={3.6} weight={600} o={enter(t, b.resWord, 0.3) * out}>
        残差连接
      </T>
      <T x={84} y={18.4} size={2.4} color={MUTED} o={enter(t, b.open2, 0.3) * out}>
        为什么好训：还没有定论
      </T>
    </>
  )
}

// ── chapter 3: the two parts ─────────────────────────────────────────────────

const PX = (i: number) => 17 + i * 11

function gelu(x: number) {
  return 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x * x * x)))
}
const curve = (f: (x: number) => number, x0: number, y0: number, sx: number, sy: number) =>
  Array.from({ length: 61 }, (_, i) => {
    const x = -3 + i / 10
    return `${i ? "L" : "M"}${(x0 + x * sx).toFixed(2)} ${(y0 - f(x) * sy).toFixed(2)}`
  }).join("")

function ChapterThree({ t, b, mv }: Ctx) {
  if (t < b.parts - 0.1 || t > b.norm + 1) return null
  const out = fade(t, b.norm)
  const split = mv(b.parts, 0.8)
  const att = enter(t, b.first, 0.3)
  const attSection = span(t, b.first - 0.3, b.mlpWord - 0.3, 0.3, 0.4) * out
  const mlpSection = span(t, b.mlpWord - 0.1, b.alone - 0.3, 0.3, 0.4) * out
  const own = enter(t, b.alone - 0.1, 0.4) * out
  const pickC = enter(t, b.onlyOne, 0.3)
  const y = 40
  return (
    <>
      <Part x={lerp(38, 30, split)} y={10} w={22} h={7} label="注意力" color={ATT} o={enter(t, b.parts + 0.4, 0.3) * out} hl={span(t, b.first, b.mlpWord - 0.3)} />
      <Part x={lerp(62, 70, split)} y={10} w={22} h={7} label="MLP" color={MLPC} o={enter(t, b.parts + 0.4, 0.3) * out} hl={enter(t, b.mlpWord, 0.3)} />
      <T x={50} y={24} size={3} color={MUTED} o={span(t, b.twoParts, b.first - 0.2, 0.3, 0.3)}>
        两个子层，各写回一笔改动
      </T>
      {/* attention: arcs into the comma */}
      {CHARS.map((c, i) => (
        <React.Fragment key={i}>
          <T x={PX(i)} y={y + 4} size={c === "换行" ? 2.6 : 3.4} weight={i === COMMA ? 600 : 400} o={att * attSection}>
            {c}
          </T>
          <Box x={PX(i)} y={y} w={7} h={2} o={att * attSection} fill={i === COMMA ? SUNK : BG} stroke={i === COMMA ? FG : MUTED} />
          <Line
            d={i === COMMA ? `M${PX(i) - 2} ${y - 1}C${PX(i) - 8} ${y - 8} ${PX(i) + 8} ${y - 8} ${PX(i) + 2} ${y - 1}` : `M${PX(i)} ${y - 1}Q${(PX(i) + PX(COMMA)) / 2} ${y - 5 - (COMMA - i) * 2.6} ${PX(COMMA)} ${y - 1}`}
            p={easeInOut((t - b.pull - i * 0.08) / 0.7)}
            color={ATT}
            sw={lerp(0.3, 0.2 + 5 * N.weights[i], enter(t, b.avg, 0.5))}
            o={attSection * lerp(1, 0.25 + 3 * N.weights[i], enter(t, b.avg, 0.5))}
          />
          <T x={PX(i)} y={y + 8.5} size={2.6} color={MUTED} o={enter(t, b.avg + i * 0.05, 0.3) * attSection}>
            <span className="tabular">{fmt2(N.weights[i])}</span>
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={53} size={2.6} color={MUTED} o={enter(t, b.avg, 0.3) * attSection}>
        第 1 层，「，」分给各位置的权重，4 个头的平均
      </T>
      <T x={50} y={53} size={2.8} color={MUTED} o={span(t, b.pull, b.avg - 0.2, 0.3, 0.2) * attSection}>
        从自己和前面的位置取信息
      </T>
      <T x={50} y={19} size={2.6} color={MUTED} o={enter(t, b.avg + 0.6, 0.3) * attSection}>
        四个头各算 16 个数，拼成 64 个再变换；平均只为方便看
      </T>
      {/* MLP: two linear layers around GELU */}
      <T x={70} y={16.5} size={2.6} color={MUTED} o={enter(t, b.ffn, 0.3) * mlpSection}>
        论文里叫前馈网络
      </T>
      {[
        { x: 17, h: 8, label: "64", at: b.two2 },
        { x: 38, h: 26, label: "256", at: b.big },
        { x: 59, h: 8, label: "64", at: b.back },
      ].map((l) => (
        <React.Fragment key={l.x}>
          <Box x={l.x} y={37} w={5} h={l.h} o={enter(t, b.mlpWord + 0.2, 0.4) * mlpSection} fill={SUNK} stroke={MLPC} />
          <T x={l.x} y={53} size={3.2} weight={600} o={enter(t, l.at, 0.3) * mlpSection}>
            <span className="tabular">{l.label}</span>
          </T>
        </React.Fragment>
      ))}
      <Line d="M19.5 33L35.5 24M19.5 41L35.5 50M40.5 24L56.5 33M40.5 50L56.5 41" p={easeInOut((t - b.two2) / 0.9)} o={mlpSection} />
      <T x={27.5} y={37} size={2.4} color={MUTED} o={enter(t, b.two2, 0.3) * mlpSection}>
        线性层
      </T>
      <T x={48.5} y={37} size={2.4} color={MUTED} o={enter(t, b.two2 + 0.3, 0.3) * mlpSection}>
        线性层
      </T>
      <T x={38} y={17} size={2.6} color={MUTED} o={enter(t, b.relu, 0.3) * mlpSection}>
        原论文用 ReLU
      </T>
      <T x={38} y={20.5} size={2.6} weight={500} o={enter(t, b.gelu, 0.3) * mlpSection}>
        这个模型用 GELU
      </T>
      <T x={6} y={20.5} size={2.6} color={MUTED} anchor="start" o={enter(t, b.widen, 0.3) * mlpSection}>
        放宽到 4 倍
      </T>
      {/* GELU against ReLU */}
      <Line d="M66 44H94M80 26V48" p={enter(t, b.gelu, 0.4)} o={mlpSection} color={FAINT} />
      <Line d={curve((x) => Math.max(0, x), 80, 44, 4.5, 5.5)} p={enter(t, b.gelu, 0.8)} o={mlpSection} color={MUTED} />
      <Line d={curve(gelu, 80, 44, 4.5, 5.5)} p={easeInOut((t - b.gelu) / 1.2)} o={mlpSection} color={MLPC} sw={0.5} />
      <T x={78.5} y={30} size={2.4} color={MLPC} anchor="end" o={enter(t, b.gelu, 0.3) * mlpSection}>
        橙线：GELU 近似
      </T>
      <T x={78.5} y={34} size={2.4} color={MUTED} anchor="end" o={enter(t, b.gelu, 0.3) * mlpSection}>
        灰线：ReLU
      </T>
      {/* every position through the same MLP */}
      {[2, 4, COMMA].map((i, k) => {
        const x = 25 + k * 25
        const lit = i === COMMA
        return (
          <React.Fragment key={i}>
            <Strip v={N.mlpIn[i]} full={2.5} x={x} y={23} len={16} thick={3} o={own * (lit ? 1 : 1 - 0.75 * pickC)} hl={lit && pickC > 0.5} />
            <Line d={`M${x} 25V31`} p={own} o={own * (lit ? 1 : 1 - 0.75 * pickC)} />
            <Part x={x} y={34.5} w={18} h={6} label="同一个 MLP" size={2.6} color={MLPC} o={own * (lit ? 1 : 1 - 0.75 * pickC)} hl={lit ? pickC : 0} />
            <Line d={`M${x} 37.5V43`} p={own} o={own * (lit ? 1 : 1 - 0.75 * pickC)} />
            <T x={x} y={47} size={3.6} weight={lit ? 600 : 400} o={own * (lit ? 1 : 1 - 0.6 * pickC)}>
              「{CHARS[i]}」
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={15.2} size={2.6} color={MUTED} o={enter(t, b.shared, 0.3) * own}>
        各位置单独算，参数是同一套
      </T>
      <T x={50} y={19} size={2.4} color={MUTED} o={own}>
        进 MLP 的：注意力加回、再归一化后的向量
      </T>
      <T x={50} y={53.5} size={2.6} color={MUTED} o={enter(t, b.carry, 0.3) * own}>
        别的字的信息，靠前面的注意力搬过来
      </T>
    </>
  )
}

// ── chapter 4: where the normalization goes ──────────────────────────────────

/** the comma's first 32 numbers: as they come in, standardized, times the gain, plus the offset */
const BARS = N.x.slice(0, 32)

function Flow({ x, t, b, pre, o }: { x: number; t: number; b: Record<string, number>; pre: boolean; o: number }) {
  if (o <= 0.001) return null
  const y0 = 17
  return (
    <>
      {/* after-the-sum wiring: the main line stops at the normalization box and goes on below it */}
      <Line d={pre ? `M${x - 8} ${y0}V47` : `M${x - 8} ${y0}V40.3M${x - 8} 45.7V47`} p={enter(t, pre ? b.copy : b.y2017, 0.8)} sw={0.9} color={X} o={o} />
      <Line d={`M${x - 8} 21H${x + 6}V25`} p={enter(t, pre ? b.copy : b.y2017, 0.8)} o={o} />
      {pre ? (
        <>
          <Part x={x + 6} y={28} w={14} h={5.4} label="归一化" size={2.6} color={NORM} o={o} />
          <Line d={`M${x + 6} 30.7V33.3`} p={1} o={o} />
          <Part x={x + 6} y={36} w={14} h={5.4} label="子层" size={2.6} color={FG} o={o} />
          <Line d={`M${x + 6} 38.7V42H${x - 6}`} p={1} o={o} />
          <Plus x={x - 8} y={42} o={o} />
        </>
      ) : (
        <>
          <Part x={x + 6} y={28} w={14} h={5.4} label="子层" size={2.6} color={FG} o={o} />
          <Line d={`M${x + 6} 30.7V36H${x - 6}`} p={1} o={o} />
          <Plus x={x - 8} y={36} o={o} />
          <Part x={x - 8} y={43} w={14} h={5.4} label="归一化" size={2.6} color={NORM} o={o} />
        </>
      )}
      <T x={x} y={13} size={3.4} weight={600} o={o}>
        {pre ? "前置归一化" : "后置归一化"}
      </T>
    </>
  )
}

function ChapterFour({ t, b, mv }: Ctx) {
  if (t < b.norm - 0.1 || t > b.recap + 1) return null
  const out = fade(t, b.recap)
  const barSection = fade(t, b.copy - 0.3) * out * enter(t, b.norm, 0.4)
  const norm = mv(b.unit - 0.3, 0.9)
  const gain = enter(t, b.g, 0.3)
  const times = mv(b.g, 0.6)
  const plus = mv(b.c, 0.6)
  const flows = enter(t, b.copy - 0.1, 0.4) * out
  return (
    <>
      <T x={50} y={11} size={3.6} weight={600} o={enter(t, b.norm, 0.3) * barSection}>
        层归一化
      </T>
      <T x={50} y={15.5} size={2.6} color={MUTED} o={enter(t, b.norm + 0.4, 0.3) * barSection}>
        对一个位置的 64 个数单独做（图中画前 32 个）
      </T>
      {/* bars: the comma's numbers, before and after */}
      <Line d="M14 33H86" p={1} o={barSection} color={FAINT} />
      <Svg>
        <g opacity={barSection * enter(t, b.norm + 0.3, 0.4)}>
          {BARS.map((v, i) => {
            const u = lerp(lerp(lerp(v, N.z[i], norm), N.gained[i], times), N.norm[i], plus)
            const h = u * 4.5
            return <rect key={i} x={14 + i * 2.25} y={h > 0 ? 33 - h : 33} width={1.6} height={Math.abs(h)} fill={u >= 0 ? X : trace.loss} stroke="none" />
          })}
        </g>
      </Svg>
      <T x={50} y={48} size={3} o={enter(t, b.sub, 0.3) * fade(t, b.small) * barSection}>
        减掉平均值，再按波动大小缩放
      </T>
      <T x={50} y={48} size={3.4} weight={600} o={enter(t, b.small, 0.3) * fade(t, b.g - 0.2) * barSection}>
        <span className="tabular">
          标准差 {fmt2(N.xStd)}{norm > 0.5 ? " → 约 1" : ""}
        </span>
      </T>
      <T x={50} y={48} size={3} o={gain * fade(t, b.c + 0.4) * barSection}>
        再乘学出来的倍数{t > b.c ? "，加偏移" : ""}
      </T>
      <T x={50} y={48} size={3.4} weight={600} o={enter(t, b.c + 0.7, 0.3) * barSection}>
        <span className="tabular">乘倍数、加偏移后：标准差 {fmt2(N.normStd)}</span>
      </T>
      <T x={50} y={53} size={2.6} color={MUTED} o={gain * barSection}>
        倍数和偏移每个数各一组，训练出来的
      </T>
      {/* two wirings */}
      <Flow x={28} t={t} b={b} pre o={flows} />
      <Flow x={74} t={t} b={b} pre={false} o={enter(t, b.y2017, 0.4) * out} />
      <T x={50} y={6.5} size={2.8} color={MUTED} o={enter(t, b.keep, 0.3) * fade(t, b.preWord) * flows}>
        归一化这一步不改主路
      </T>
      <T x={28} y={50} size={2.4} color={MUTED} o={enter(t, b.gpt2, 0.3) * out}>
        这个模型、GPT-2
      </T>
      <T x={74} y={50} size={2.4} color={MUTED} o={enter(t, b.postWord, 0.3) * out}>
        2017 年原论文
      </T>
      <T x={28} y={53.3} size={2.4} color={MUTED} o={enter(t, b.y2020, 0.3) * out}>
        2020 年研究：开始时梯度不易过大
      </T>
    </>
  )
}

// ── chapter 5: the whole block, then the experiments ─────────────────────────

function ChapterFive({ t, b }: Ctx) {
  if (t < b.recap - 0.1) return null
  const out = fade(t, b.labs - 0.2)
  const rows = [
    { y: 17, part: "注意力", color: ATT, at: b.r2 },
    { y: 31, part: "MLP", color: MLPC, at: b.r4 },
  ]
  const cards = enter(t, b.labs - 0.2, 0.4)
  return (
    <>
      {rows.map((r, i) => {
        const at = i === 0 ? b.recap + 0.2 : b.r3 + 0.2
        return (
          <React.Fragment key={r.part}>
            <Line d={`M8 ${r.y}H92`} p={enter(t, at, 0.8)} sw={0.9} color={X} o={out} />
            <Part x={30} y={r.y - 6} w={16} h={5} label="归一化" color={NORM} o={enter(t, at, 0.3) * out} size={2.6} />
            <Part x={52} y={r.y - 6} w={16} h={5} label={r.part} color={r.color} o={enter(t, r.at, 0.3) * out} size={2.6} />
            <Line d={`M18 ${r.y}V${r.y - 6}H22M38 ${r.y - 6}H44M60 ${r.y - 6}H70V${r.y - 2}`} p={enter(t, at, 0.8)} o={out} />
            <Plus x={70} y={r.y} o={enter(t, i === 0 ? b.r3 : b.r4 + 0.8, 0.3) * out} />
          </React.Fragment>
        )
      })}
      {/* one stream: what leaves the first addition (x′) is what the second sublayer starts from */}
      <Line d="M92 17V21.5H8V30M6.8 28L8 30L9.2 28" p={enter(t, b.r3 + 0.2, 0.8)} sw={0.5} color={X} o={out} />
      <Line d="M92 31V37.5H38V40.6M36.8 38.8L38 40.6L39.2 38.8" p={enter(t, b.finalNorm - 0.3, 0.6)} sw={0.5} color={X} o={out} />
      <T x={6} y={14} size={2.8} o={enter(t, b.recap + 0.2, 0.3) * out}>
        x
      </T>
      <T x={81} y={14.2} size={2.8} weight={600} o={enter(t, b.r3 + 0.2, 0.3) * out}>
        x′
      </T>
      <T x={12.5} y={33.8} size={2.8} weight={600} o={enter(t, b.r3 + 0.6, 0.3) * out}>
        x′
      </T>
      <Part x={38} y={44} w={24} h={6} label="最后一次归一化" size={2.6} color={NORM} o={enter(t, b.finalNorm, 0.3) * out} />
      <Line d="M50 44H62" p={enter(t, b.score, 0.4)} o={out} />
      <Part x={72} y={44} w={20} h={6} label="给下一个字打分" size={2.6} color={FG} o={enter(t, b.score, 0.3) * out} />
      {/* the two experiments */}
      <Box x={27} y={26} w={40} h={26} o={cards} stroke={MUTED} />
      <Box x={73} y={26} w={40} h={26} o={enter(t, b.labs + 0.2, 0.4)} stroke={MUTED} />
      <T x={27} y={18} size={3.2} weight={600} o={enter(t, b.labs, 0.3)}>
        实验一
      </T>
      <T x={27} y={24} size={2.8} o={enter(t, b.step, 0.3)}>
        一步步算完一个 block
      </T>
      <T x={27} y={31} size={2.8} color={MUTED} o={enter(t, b.swapW, 0.3)}>
        「前」换成「头」
      </T>
      <T x={27} y={34.5} size={2.6} color={MUTED} o={enter(t, b.which, 0.3)}>
        哪些位置跟着变？
      </T>
      <T x={73} y={18} size={3.2} weight={600} o={enter(t, b.labs + 0.3, 0.3)}>
        实验二
      </T>
      <T x={73} y={24} size={2.8} o={enter(t, b.cut, 0.3)}>
        拆零件：某层拆掉一样
      </T>
      <T x={73} y={27.5} size={2.6} color={MUTED} o={enter(t, b.cut + 0.3, 0.3)}>
        注意力、MLP 或归一化
      </T>
      <T x={73} y={31} size={2.6} color={MUTED} o={enter(t, b.unseen, 0.3)}>
        看留出的诗上的损失
      </T>
      <T x={73} y={34.6} size={2.8} weight={600} o={enter(t, b.betW, 0.3)}>
        先押，再看
      </T>
      <T x={50} y={46} size={3} weight={500} o={enter(t, b.after, 0.3)}>
        训练好以后动手拆
      </T>
      <T x={50} y={51} size={2.8} color={MUTED} o={enter(t, b.cant, 0.3)}>
        回答不了：不带它从头训练会怎样
      </T>
    </>
  )
}

export function Stage(props: StageProps) {
  const { t, still } = props
  const ctx: Ctx = { ...props, mv: (at, dur = 0.9) => (still ? (t >= at ? 1 : 0) : easeInOut((t - at) / dur)) }
  return (
    <>
      <ChapterOne {...ctx} />
      <ChapterTwo {...ctx} />
      <ChapterThree {...ctx} />
      <ChapterFour {...ctx} />
      <ChapterFive {...ctx} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "一个 block",
  audio,
  timing,
  // the comma's three vectors with their lengths
  poster: timing.beats.l3 + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function BlockFilm() {
  return <LessonFilm film={film} />
}
