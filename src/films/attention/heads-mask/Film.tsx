import * as React from "react"
import { trace } from "@/lab/colors"
import { HEADS_MASK_NUMBERS as N } from "@/widgets/attention/heads-mask-numbers"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Draw, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 多头与因果掩码, about 3 min, six chapters. Every weight and score drawn is the poem model's
 * (heads-mask-numbers.ts; film.test.ts holds them to the words). Nothing about the two training records of the
 * case is shown: the reader has to work that out. All times are beats.
 *
 * 1 一个头不够: the sentence in cards; under it one head's weights for 霜 as bars; a second head's row slides in
 *   (the previous character, then the comma). The paper's claim; 多头注意力.
 *   → the two rows of bars gather into the 64-cell strip of chapter 2.
 * 2 切成几份: a strip of 64 cells splits into four of 16; each gets its own q, k, v; the four results close up
 *   into 64 again and pass a linear layer. Then the count: 4 × 16 and 1 × 64, the same 16640.
 *   → the four groups' columns carry on as the four columns of maps.
 * 3 真实的八张图: 2 × 4 maps of the real model on 床前看月光，疑是地上霜。; one row lit; no names.
 *   → the sentence stays and drops to the card row of chapter 4.
 * 4 每个位置都在猜: cards, each with the character it has to guess; all appear at once; loss, average, update.
 *   → the cards for 床 and 前 stay.
 * 5 因果掩码: 前 is already in the input; the cards become the rows and columns of the real score table of
 *   床前看月光， (with the newline); the upper triangle turns into −∞, then the table into weights with zeros.
 * 6 往下动手: the two experiments.
 */

const MUTED = "var(--muted-foreground)"
const FG = "var(--foreground)"
const BG = "var(--background)"
const SUNK = "var(--muted)"
const HOT = trace.fourth
const HEADS = [trace.data, trace.loss, trace.weights, trace.good]

const SENTENCE = ["↵", ..."床前看月光，疑是地上霜。"]
const PROMPT = SENTENCE.slice(0, 7)
/** the position whose two rows of weights chapter 1 shows: 霜 */
const ASKING = SENTENCE.indexOf("霜")

type Ctx = StageProps & { mv: (at: number, dur?: number) => number }
const fade = (t: number, out: number) => 1 - enter(t, out - 0.4, 0.4)
const near = (t: number, a: number, z: number) => t > a - 0.6 && t < z + 0.2

function Box({ x, y, w, h, o = 1, stroke = MUTED, fill = BG, sw = 0.25, rx = 0.8 }: { x: number; y: number; w: number; h: number; o?: number; stroke?: string; fill?: string; sw?: number; rx?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={rx} fill={fill} stroke={stroke} strokeWidth={sw} opacity={o} />
    </Svg>
  )
}

function Line({ d, p, o = 1, color = MUTED, sw = 0.25 }: { d: string; p: number; o?: number; color?: string; sw?: number }) {
  if (o <= 0.001 || p <= 0) return null
  return (
    <Svg>
      <g opacity={o}>
        <Draw d={d} p={p} stroke={color} strokeWidth={sw} fill="none" />
      </g>
    </Svg>
  )
}

const CARD = (i: number) => 14 + i * 6

/** One head's weights of 霜 as bars under the cards; `y` is the baseline. */
function Bars({ weights, y, o, color, grow, label, mark }: { weights: readonly number[]; y: number; o: number; color: string; grow: number; label: string; mark: number }) {
  if (o <= 0.001) return null
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M11 ${y}H${CARD(ASKING) + 3}`} stroke={MUTED} strokeWidth={0.2} />
          {weights.slice(0, ASKING + 1).map((w, i) => (
            <rect key={i} x={CARD(i) - 1.6} y={y - 11 * w * grow} width={3.2} height={11 * w * grow} fill={color} opacity={i === mark ? 1 : 0.45} />
          ))}
        </g>
      </Svg>
      <T x={91} y={y - 2.4} size={2.4} color={MUTED} o={o}>
        {label}
      </T>
    </>
  )
}

function ChapterOne({ t, b, mv }: Ctx) {
  if (t > b.split + 0.2) return null
  const out = fade(t, b.split)
  const first = N.maps[0][0][ASKING]
  const second = N.maps[1][0][ASKING]
  const prev = SENTENCE.indexOf("上")
  const comma = SENTENCE.indexOf("，")
  const gather = mv(b.split - 0.6, 0.6)
  return (
    <>
      {SENTENCE.map((c, i) => (
        <React.Fragment key={i}>
          <Box x={CARD(i)} y={11} w={5.2} h={6} o={enter(t, i * 0.04, 0.3) * out} fill={i === ASKING ? SUNK : BG} stroke={i === ASKING ? FG : MUTED} />
          <T x={CARD(i)} y={11} size={3} weight={500} o={enter(t, i * 0.04, 0.3) * out}>
            {c}
          </T>
        </React.Fragment>
      ))}
      <T x={CARD(ASKING)} y={6.2} size={2.4} color={MUTED} o={enter(t, b.oneHead, 0.3) * out}>
        它在读
      </T>
      <Bars weights={first} y={lerp(28, 25, gather)} o={enter(t, b.weights, 0.3) * out} color={HEADS[0]} grow={easeInOut((t - b.weights) / 0.8)} label="一个头" mark={prev} />
      <T x={50} y={33} size={3} o={span(t, b.only1, b.example - 0.3, 0.3, 0.3) * out}>
        一个位置，一组权重，取回一个加权平均
      </T>
      <T x={CARD(prev)} y={31} size={2.4} color={HEADS[0]} o={enter(t, b.prevc, 0.3) * out}>
        前一个字
      </T>
      <Bars weights={second} y={lerp(42, 30, gather)} o={enter(t, b.punct, 0.3) * out} color={HEADS[1]} grow={easeInOut((t - b.punct) / 0.8)} label="另一个头" mark={comma} />
      <T x={CARD(comma)} y={45} size={2.4} color={HEADS[1]} o={enter(t, b.punct + 0.3, 0.3) * out}>
        标点
      </T>
      <T x={50} y={50} size={2.8} color={MUTED} o={span(t, b.said, b.row - 0.3, 0.3, 0.3) * out}>
        原论文：多个头能同时关注不同方面的信息
      </T>
      <T x={50} y={53.5} size={2.8} weight={500} o={span(t, b.hinder - 0.8, b.row - 0.3, 0.3, 0.3) * out}>
        只用一个头，取平均会妨碍这一点
      </T>
      <Term x={50} y={50} word="多头注意力" gloss="并排几套注意力，一起算" o={enter(t, b.mha, 0.3) * out} scale={0.9 + 0.1 * spring(t, b.mha)} />
    </>
  )
}

/** x of cell i of the 64 when the four groups stand `gap` apart. */
const cellX = (i: number, gap: number) => 18 + i + (Math.floor(i / N.headWidth) - 1.5) * gap

function Strip({ y, gap, o, color, h = 3 }: { y: number; gap: number; o: number; color: (i: number) => string; h?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <g opacity={o}>
        {Array.from({ length: N.width }, (_, i) => (
          <rect key={i} x={cellX(i, gap)} y={y - h / 2} width={0.85} height={h} fill={color(i)} />
        ))}
      </g>
    </Svg>
  )
}

const GROUP_X = (g: number, gap: number) => cellX(g * N.headWidth, gap) + N.headWidth / 2

function ChapterTwo({ t, b, mv }: Ctx) {
  if (!near(t, b.split, b.real)) return null
  const out = fade(t, b.real)
  const diagram = 1 - enter(t, b.count - 0.6, 0.4)
  const cut = mv(b.four, 0.8)
  const gap = 6 * cut
  const glue = mv(b.glue, 0.8)
  const colored = (i: number) => (cut > 0.3 ? HEADS[Math.floor(i / N.headWidth)] : MUTED)
  const d = diagram * out
  return (
    <>
      <Strip y={11} gap={gap} o={enter(t, b.split, 0.4) * d} color={colored} />
      <T x={50} y={18} size={3.6} weight={600} o={span(t, b.notBigger, b.n64 - 0.2, 0.3, 0.3) * d}>
        不是放大几倍
      </T>
      <T x={50} y={6.5} size={2.6} color={MUTED} o={enter(t, b.n64, 0.3) * (1 - enter(t, b.n16, 0.3)) * d}>
        每个向量 {N.width} 个数
      </T>
      {HEADS.map((color, g) => (
        <React.Fragment key={g}>
          <T x={GROUP_X(g, gap)} y={6.5} size={2.6} color={color} o={enter(t, b.n16, 0.3) * d}>
            头 {g + 1}：{N.headWidth} 个
          </T>
          <Line d={`M${GROUP_X(g, gap)} 13V17`} p={easeInOut((t - b.qkv) / 0.4)} o={d} />
          <Box x={GROUP_X(g, gap)} y={21} w={16} h={7} o={enter(t, b.qkv, 0.4) * d} stroke={color} />
          <T x={GROUP_X(g, gap)} y={19.6} size={2.4} o={enter(t, b.qkv, 0.4) * d}>
            自己的 q、k、v
          </T>
          <T x={GROUP_X(g, gap)} y={22.8} size={2.4} color={MUTED} o={enter(t, b.each + g * 0.1, 0.3) * d}>
            自己的权重
          </T>
          <Line d={`M${GROUP_X(g, gap)} 25V29`} p={easeInOut((t - b.each - 0.4) / 0.4)} o={d} />
        </React.Fragment>
      ))}
      {/* the four results, closing up into one vector */}
      <Strip y={31.5} gap={6 * (1 - glue)} o={enter(t, b.each + 0.6, 0.4) * d} color={(i) => HEADS[Math.floor(i / N.headWidth)]} />
      <T x={90} y={31.5} size={2.4} color={MUTED} o={enter(t, b.glue + 0.5, 0.3) * d}>
        拼回 {N.width}
      </T>
      <Line d="M50 33.5V37" p={easeInOut((t - b.linear) / 0.4)} o={d} />
      <Box x={50} y={40} w={34} h={6} o={enter(t, b.linear, 0.3) * d} />
      <T x={50} y={40} size={2.8} weight={500} o={enter(t, b.linear, 0.3) * d}>
        线性层：乘一个矩阵
      </T>
      <Line d="M50 43V46.5" p={easeInOut((t - b.matrix) / 0.4)} o={d} />
      <Strip y={49} gap={0} o={enter(t, b.blend - 0.3, 0.4) * d} color={(i) => HEADS[(i * 7) % 4]} />
      <T x={90} y={49} size={2.4} color={MUTED} o={enter(t, b.blend, 0.3) * d}>
        混在一起
      </T>
      {/* the count */}
      {[
        { at: b.count, y: 17, name: `${N.nHead} 个头，每个 ${N.headWidth} 宽`, groups: N.nHead },
        { at: b.big, y: 31, name: `1 个头，${N.width} 宽`, groups: 1 },
      ].map((r) => (
        <React.Fragment key={r.name}>
          <T x={18} y={r.y - 4} size={2.8} anchor="start" o={enter(t, r.at, 0.3) * out}>
            {r.name}
          </T>
          <Svg>
            <g opacity={enter(t, r.at, 0.3) * out}>
              {Array.from({ length: r.groups }, (_, g) => (
                <rect key={g} x={18 + g * (40 / r.groups)} y={r.y - 1.5} width={40 / r.groups - (r.groups > 1 ? 0.8 : 0)} height={4} fill={r.groups > 1 ? HEADS[g] : MUTED} />
              ))}
            </g>
          </Svg>
          <T x={73} y={r.y + 0.5} size={4.2} weight={600} o={enter(t, r.at + 0.2, 0.3) * out} scale={0.9 + 0.1 * spring(t, r.at + 0.2)}>
            <span className="tabular">{N.attentionParams}</span>
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={39} size={2.6} color={MUTED} o={enter(t, b.count, 0.3) * out}>
        一层注意力的参数（q、k、v 和输出线性层，含偏置）
      </T>
      <T x={50} y={45} size={3} o={enter(t, b.compute, 0.3) * out}>
        原论文：总计算量也大致相当
      </T>
      <T x={50} y={51} size={2.8} color={MUTED} o={enter(t, b.eightH, 0.3) * out}>
        原论文的取法：8 个头，每个 64 宽
      </T>
    </>
  )
}

const MAP = 14
const MAP_X = (h: number) => 18 + h * 19
const MAP_Y = (l: number) => 12.5 + l * 17.5

function Grid({ rows, x, y, size }: { rows: readonly (readonly number[])[]; x: number; y: number; size: number }) {
  const c = size / rows.length
  return (
    <>
      <rect x={x} y={y} width={size} height={size} fill={SUNK} />
      {rows.map((row, t) => row.map((w, s) => (w > 0.005 ? <rect key={`${t}-${s}`} x={x + s * c} y={y + t * c} width={c * 0.94} height={c * 0.94} fill={HOT} opacity={Math.min(1, w)} /> : null)))}
    </>
  )
}

function ChapterThree({ t, b }: Ctx) {
  if (!near(t, b.real, b.train)) return null
  const out = fade(t, b.train)
  const lit = span(t, b.rowRead, b.dark - 0.2, 0.3, 0.3)
  const rowH = MAP / SENTENCE.length
  return (
    <>
      <T x={50} y={8} size={3.4} weight={500} o={enter(t, b.real, 0.3) * out}>
        床前看月光，疑是地上霜。
      </T>
      {N.maps.map((layer, l) =>
        layer.map((rows, h) => (
          <Svg key={`${l}-${h}`}>
            <g opacity={enter(t, b.real + 0.4 + (l * 4 + h) * 0.12, 0.3) * out}>
              <Grid rows={rows} x={MAP_X(h)} y={MAP_Y(l)} size={MAP} />
            </g>
          </Svg>
        )),
      )}
      {N.maps.map((_, l) => (
        <T key={l} x={9} y={MAP_Y(l) + MAP / 2} size={2.6} color={MUTED} o={enter(t, b.real + 0.4, 0.3) * out}>
          第 {l + 1} 层
        </T>
      ))}
      <Box x={MAP_X(0) + MAP / 2} y={MAP_Y(0) + rowH * (ASKING + 0.5)} w={MAP + 1} h={rowH + 0.5} o={lit * out} fill="none" stroke={FG} sw={0.35} rx={0.2} />
      <T x={50} y={48} size={2.8} o={lit * out}>
        框住的一行：「霜」这个位置在读各个位置
      </T>
      <T x={50} y={48} size={2.8} o={span(t, b.dark, b.differ - 0.2, 0.3, 0.3) * out}>
        颜色越深，权重越大
      </T>
      <T x={50} y={48} size={3} weight={500} o={span(t, b.differ, b.names - 0.3, 0.3, 0.3) * out}>
        图样不一样
      </T>
      <T x={50} y={52.5} size={2.8} color={MUTED} o={span(t, b.unclear, b.names - 0.3, 0.3, 0.3) * out}>
        多数看不出清楚的分工
      </T>
      <T x={50} y={48} size={3} weight={500} o={enter(t, b.names, 0.3) * out}>
        不给头起名字
      </T>
      <T x={50} y={52.5} size={2.8} color={MUTED} o={enter(t, b.notReason, 0.3) * out}>
        权重高，不等于模型依据了它
      </T>
    </>
  )
}

const BIG = (i: number) => 14 + i * 12

function ChapterFour({ t, b }: Ctx) {
  if (!near(t, b.train, b.trap)) return null
  const out = fade(t, b.trap)
  const chars = SENTENCE.slice(1, 8) // 床前看月光，疑
  const n = chars.length - 1
  return (
    <>
      {chars.slice(0, n).map((c, i) => {
        const at = i === 0 ? b.p1 : i === 1 ? b.p2 : b.all + 0.05 * i
        return (
          <React.Fragment key={i}>
            <Box x={BIG(i)} y={14} w={8} h={8} o={enter(t, b.train + i * 0.06, 0.3) * out} />
            <T x={BIG(i)} y={14} size={4} weight={500} o={enter(t, b.train + i * 0.06, 0.3) * out}>
              {c}
            </T>
            <Line d={`M${BIG(i)} 18.6V24`} p={easeInOut((t - (i < 2 ? at : b.every)) / 0.4)} o={out} />
            <T x={BIG(i)} y={27} size={3} color={MUTED} o={enter(t, b.every + i * 0.05, 0.3) * (1 - enter(t, at, 0.3)) * out}>
              ?
            </T>
            <T x={BIG(i)} y={28} size={4} weight={600} color={trace.good} o={enter(t, at, 0.3) * out} scale={0.85 + 0.15 * spring(t, at)}>
              {chars[i + 1]}
            </T>
          </React.Fragment>
        )
      })}
      <T x={87} y={14} size={2.6} color={MUTED} o={enter(t, b.train, 0.3) * out}>
        读到的字
      </T>
      <T x={87} y={28} size={2.6} color={MUTED} o={enter(t, b.p1, 0.3) * out}>
        要猜的字
      </T>
      <Line d={`M${BIG(0) - 4} 33v2H${BIG(n - 1) + 4}v-2`} p={easeInOut((t - b.feed) / 0.6)} o={out} />
      <T x={50} y={39} size={3} weight={500} o={enter(t, b.all, 0.3) * out}>
        一句话喂进去，所有位置一次算完
      </T>
      <T x={50} y={44} size={2.8} color={MUTED} o={enter(t, b.vocab, 0.3) * out}>
        每一处：给词表里每个字一个概率
      </T>
      <T x={50} y={48.5} size={2.8} color={MUTED} o={enter(t, b.higher, 0.3) * out}>
        真正的下一个字概率越高，损失越小
      </T>
      <T x={50} y={53} size={2.8} weight={500} o={enter(t, b.average, 0.3) * out}>
        各处损失取平均 → 拿去改参数
      </T>
    </>
  )
}

const CELL = 5.6
const GX = 14
const GY = 12

function ChapterFive({ t, b }: Ctx) {
  if (!near(t, b.trap, b.lab1)) return null
  const out = fade(t, b.lab1)
  const table = enter(t, b.tableW, 0.4)
  const corner = enter(t, b.corner, 0.3) * (1 - enter(t, b.neg, 0.3))
  const masked = t >= b.neg
  const weighted = t >= b.soft
  const cards = 1 - enter(t, b.tableW - 0.5, 0.4)
  return (
    <>
      {/* 床 asks, 前 is right there */}
      {Array.from("床前看月光").map((c, i) => (
        <React.Fragment key={i}>
          <Box x={26 + i * 12} y={22} w={8} h={8} o={enter(t, b.trap + i * 0.05, 0.3) * cards * out} fill={i === 0 ? SUNK : BG} stroke={i === 1 ? trace.error : i === 0 ? FG : MUTED} sw={i < 2 ? 0.45 : 0.25} />
          <T x={26 + i * 12} y={22} size={4} weight={500} o={enter(t, b.trap + i * 0.05, 0.3) * cards * out}>
            {c}
          </T>
        </React.Fragment>
      ))}
      <T x={26} y={31} size={2.8} o={enter(t, b.trap, 0.3) * cards * out}>
        要猜下一个字
      </T>
      <T x={38} y={14.5} size={3} weight={600} color={trace.error} o={enter(t, b.ans, 0.3) * cards * out}>
        答案就在输入里
      </T>
      <Line d="M36 19C32 15 30 15 28 18" p={easeInOut((t - b.seen) / 0.6)} o={cards * out} color={trace.error} sw={0.4} />
      <T x={50} y={40} size={3.2} weight={500} o={enter(t, b.seen, 0.3) * cards * out}>
        能读后面，就等于看到答案
      </T>
      {/* the table */}
      {PROMPT.map((c, i) => (
        <React.Fragment key={i}>
          <T x={GX + i * CELL + CELL / 2} y={GY - 2} size={2.6} o={table * out}>
            {c}
          </T>
          <T x={GX - 2.6} y={GY + i * CELL + CELL / 2} size={2.6} o={table * out}>
            {c}
          </T>
        </React.Fragment>
      ))}
      {N.scores.map((row, r) =>
        row.map((score, c) => {
          const future = c > r
          const value = weighted ? (future ? "0" : N.weights[r][c].toFixed(2)) : future && masked ? "−∞" : (score + 0).toFixed(1).replace("-0.0", "0.0")
          const x = GX + c * CELL
          const y = GY + r * CELL
          const shade = weighted && !future ? N.weights[r][c] * 0.6 : 0
          return (
            <React.Fragment key={`${r}-${c}`}>
              <Svg>
                <g opacity={table * out}>
                  <rect x={x} y={y} width={CELL - 0.4} height={CELL - 0.4} fill={future && (masked || corner > 0.5) ? SUNK : BG} stroke={MUTED} strokeWidth={0.15} />
                  {shade > 0 && <rect x={x} y={y} width={CELL - 0.4} height={CELL - 0.4} fill={HOT} opacity={shade} />}
                </g>
              </Svg>
              <T x={x + CELL / 2 - 0.2} y={y + CELL / 2 - 0.2} size={2.4} color={future && masked ? MUTED : FG} o={table * out}>
                <span className="tabular">{value}</span>
              </T>
            </React.Fragment>
          )
        }),
      )}
      <Box x={GX + 2 * CELL + CELL / 2 - 0.2} y={GY + CELL + CELL / 2 - 0.2} w={CELL} h={CELL} o={span(t, b.tableW, b.neg, 0.3, 0.3) * out} fill="none" stroke={trace.error} sw={0.5} rx={0.2} />
      {/* the diagonal boundary */}
      <Line d={`M${GX + CELL - 0.2} ${GY}${Array.from({ length: PROMPT.length - 1 }, (_, i) => `V${GY + (i + 1) * CELL - 0.2}H${GX + (i + 2) * CELL - 0.2}`).join("")}`} p={easeInOut((t - b.corner) / 0.8)} o={table * out} color={FG} sw={0.45} />
      <T x={76} y={13} size={2.6} color={MUTED} o={table * out * (1 - enter(t, b.maskWord - 0.3, 0.3))}>
        行：提问的位置
      </T>
      <T x={76} y={17} size={2.6} color={MUTED} o={enter(t, b.colW, 0.3) * out * (1 - enter(t, b.maskWord - 0.3, 0.3))}>
        列：被读的位置
      </T>
      <T x={76} y={23} size={2.8} color={trace.error} o={span(t, b.tableW + 0.6, b.corner - 0.2, 0.3, 0.3) * out}>
        红框：「床」读「前」
      </T>
      <T x={76} y={23} size={2.8} o={span(t, b.corner, b.maskWord - 0.2, 0.3, 0.3) * out}>
        右上角：后面的位置
      </T>
      <Term x={76} y={15} word="因果掩码" gloss="挡住后面的位置" o={enter(t, b.maskWord, 0.3) * out} scale={0.9 + 0.1 * spring(t, b.maskWord)} />
      <T x={76} y={26} size={2.8} o={enter(t, b.neg, 0.3) * out * (1 - enter(t, b.soft, 0.3))}>
        后面的打分 → 负无穷
      </T>
      <T x={76} y={26} size={2.8} o={enter(t, b.soft, 0.3) * out}>
        softmax 后：权重是 0
      </T>
      <T x={76} y={31} size={2.6} color={MUTED} o={enter(t, b.past, 0.3) * out}>
        只读自己和前面
      </T>
      <T x={76} y={39} size={2.8} o={enter(t, b.writing, 0.3) * out}>
        续写时：后面还没写出来
      </T>
      <T x={76} y={44} size={2.8} weight={600} o={enter(t, b.block, 0.3) * out}>
        训练时挡住后面
      </T>
      <T x={76} y={48} size={2.8} weight={600} o={enter(t, b.same2, 0.3) * out}>
        两边看到的才一样
      </T>
      <T x={GX + (CELL * 7) / 2} y={53.5} size={2.4} color={MUTED} o={table * out}>
        {weighted ? "写诗小模型第 1 层第 1 个头的权重" : "写诗小模型第 1 层第 1 个头的打分"}
      </T>
    </>
  )
}

function ChapterSix({ t, b }: Ctx) {
  if (t < b.lab1 - 0.2) return null
  const cards = [
    { x: 28, at: b.offHead, title: "八个头，一个一个关", color: trace.data },
    { x: 72, at: b.case, title: "破案：两份训练记录", color: trace.loss },
  ]
  return (
    <>
      <T x={50} y={11} size={3.4} weight={600} o={enter(t, b.labs, 0.3)}>
        下面两个实验
      </T>
      {cards.map((c, i) => (
        <React.Fragment key={c.title}>
          <Box x={c.x} y={30} w={40} h={28} o={enter(t, i === 0 ? b.labs : b.case, 0.4)} stroke={c.color} sw={0.4} />
          <T x={c.x} y={21} size={3} weight={600} o={enter(t, i === 0 ? b.labs + 0.2 : c.at, 0.3)}>
            {c.title}
          </T>
        </React.Fragment>
      ))}
      <Svg>
        <g opacity={enter(t, b.offHead, 0.4)}>
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={15 + (i % 4) * 7} y={26 + Math.floor(i / 4) * 7} width={5} height={5} fill={i === 3 && t > b.offHead + 0.6 ? SUNK : trace.data} stroke={MUTED} strokeWidth={0.2} />
          ))}
        </g>
      </Svg>
      <T x={28} y={42} size={2.6} color={MUTED} o={enter(t, b.maps, 0.3)}>
        哪些图变了，损失变了多少
      </T>
      <T x={72} y={30} size={2.8} o={enter(t, b.two, 0.3)}>
        甲、乙：一份有一处不对
      </T>
      <T x={72} y={36} size={2.8} o={enter(t, b.limit, 0.3)}>
        取证次数有限
      </T>
      <T x={72} y={42} size={2.8} weight={600} o={enter(t, b.accuse, 0.3)}>
        先想好看什么，再指认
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
      <ChapterSix {...ctx} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "多头与因果掩码",
  audio,
  timing,
  // the eight maps of the real model
  poster: timing.beats.differ + 0.5,
  Stage,
  chapters: CHAPTERS,
}

export default function HeadsMaskFilm() {
  return <LessonFilm film={film} />
}
