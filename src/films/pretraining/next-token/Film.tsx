import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1 } from "@/widgets/pretraining/NextTokenGameLab"
import { LAB_TITLE as LAB2 } from "@/widgets/pretraining/NextTokenKindsLab"
import { bits2, pct } from "@/widgets/pretraining/next-token-format"
import { NEXT_TOKEN } from "@/widgets/pretraining/next-token-numbers"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 训练目标, five chapters. One thing carries the film: the characters of 静夜思 in boxes (a poem the small model was
 * trained on, and the screen says so whenever its probabilities show).
 *
 * 1 一个目标
 *   lines of poems fill the screen (大量文字) → 预训练 (Term) → they give way to 床前看月 and a dashed box ？ with
 *   猜下一个 token → each character gets its own box: a token is one of them.
 * 2 答案就在文本里        carried by the token boxes, which slide up into the input row
 *   正确答案？ → a copy of the row drops and shifts one place left: the answers → 换行 at the start, the row
 *   re-forms into the poem's four lines of 24 boxes (24 道题) → one box highlighted with the ones after it covered
 *   (只能看到前面) → 自监督 (Term) → 3290 首.
 * 3 给分布，打分          carried by the prefix 床前看月, which moves to the top
 *   a probability table: bars for the four most likely characters, then 光 → 8.95 比特 → the next box, a comma,
 *   99% and 0.01 比特 → the bars turn into 24 columns, one per box of the poem, with their average → 交叉熵 →
 *   dashed lines: 11.81 (all alike) and 7.84 (held-out poems).
 * 4 为什么能学到不少      carried by the poem's four lines, back from chapter 2
 *   the comma, 故乡, the last character, the rest: each lit with what a guesser needs → 一个平均里混着几种本事 →
 *   语法、事实、推理步骤 (可能) → GPT-2's guess → Llama 3's sentence → 还没有定论: the two sides → BERT: a hidden box
 *   read from both sides.
 * 5 接下来动手做什么
 *   the two experiments by their titles.
 *
 * Neither prediction is on screen: no floor for a repeated opening, no per-kind loss. Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)

const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const ANS = trace.good
const BAD = trace.error

const F = NEXT_TOKEN.film
const E = NEXT_TOKEN.evaluation
const CHARS = Array.from(F.text)
const [LIGHT, COMMA] = F.blanks
const LIGHT_BITS = F.bits[LIGHT.k]
const COMMA_BITS = F.bits[COMMA.k]
const UNIFORM = Math.log2(E.vocab)

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  moon: pct(LIGHT.top[0][1]),
  moonChar: LIGHT.top[0][0],
  light: pct(LIGHT.p),
  lightBits: bits2(LIGHT_BITS),
  comma: pct(COMMA.p),
  commaBits: bits2(COMMA_BITS),
  uniform: bits2(UNIFORM),
  held: bits2(E.all.bits),
  heldPoems: E.poems,
  vocab: E.vocab,
  train: NEXT_TOKEN.trainPoems,
  poemMean: bits2(F.mean),
}

const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

/** A square with a character in it, centred on (x, y). */
function Box({ x, y, w = 6, h = w, ch, o = 1, stroke = MUTED, fill = "none", color = FG, dashed = false, size = 3.2 }: { x: number; y: number; w?: number; h?: number; ch: string; o?: number; stroke?: string; fill?: string; color?: string; dashed?: boolean; size?: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={0.8} fill={fill} stroke={stroke} strokeWidth={0.28} strokeDasharray={dashed ? "0.9 0.7" : undefined} opacity={o} />
      </Svg>
      <T x={x} y={y} size={ch.length > 1 && w < 10 ? 2.4 : size} color={color} o={o}>
        {ch}
      </T>
    </>
  )
}

// ── where the poem's boxes stand in each layout ──────────────────────────────
type Pos = { x: number; y: number }
/** Chapter 1: 床前看月 in the middle. */
const lead = (i: number): Pos => ({ x: 30 + i * 8, y: 27 })
/** Chapter 2: the first two lines in one row, after the newline box. */
const row = (i: number): Pos => ({ x: 14 + (i + 1) * 6.4, y: 17 })
/** Chapters 2 and 4: the whole poem, two lines of six on each side. */
const grid = (i: number): Pos => {
  const line = Math.floor(i / 6)
  return { x: 11 + (i % 6) * 6.4 + (line > 1 ? 44 : 0), y: 18 + (line % 2) * 9 }
}
const mix = (a: Pos, b: Pos, p: number): Pos => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) })

// ── 1 一个目标, and the boxes on into chapter 2 ────────────────────────────────
const SEA = ["床前看月光，疑是地上霜。", "举头望山月，低头思故乡。", "暮雪连青海，阴云覆白山。", "丝管霜天夜，烟尘淮水西。", "一入深宫里，无由得见春。"]
function ChapterOne({ t, b }: StageProps) {
  if (t > b.where + 1) return null
  const sea = 1 - enter(t, b.goal - 0.5, 0.5)
  return (
    <>
      {SEA.map((s, i) => (
        <T key={s} x={i % 2 ? 54 : 46} y={13 + i * 6} size={3.4} color={MUTED} o={enter(t, b.read - 0.4 + i * 0.25, 0.4) * sea}>
          {s}
        </T>
      ))}
      <Term x={50} y={45} word="预训练" gloss="让模型读大量文字的第一个阶段" o={enter(t, b.pre - 0.1, 0.4) * sea} scale={lerp(1.2, 1, spring(t, b.pre))} />
      <T x={50} y={12} size={4.4} weight={600} o={enter(t, b.goal, 0.4) * (1 - enter(t, b.where - 0.2, 0.4))}>
        猜下一个 <span style={{ color: ANS }}>token</span>
      </T>
      <T x={50} y={40} size={2.8} color={MUTED} o={during(t, b.ctx, b.unit - 0.3)}>
        看着前文
      </T>
      <Term x={50} y={40} word="token" gloss="模型读写文字的单位" o={during(t, b.unit, b.where - 0.3)} />
      <T x={50} y={49} size={2.6} color={MUTED} o={during(t, b.small, b.where - 0.3)}>
        这节课的小模型：一个汉字一个 token，逗号、句号也各算一个
      </T>
    </>
  )
}

/** The input boxes: from 床前看月 (chapter 1), to a row, to the poem's four lines. */
function PoemBoxes({ t, b, still }: StageProps) {
  const toRow = move(t, b.where + 0.2, 1, still)
  const toGrid = move(t, b.many - 0.2, 1.1, still)
  const gone = enter(t, b.dist - 0.6, 0.5)
  const back = enter(t, b.why - 0.3, 0.6) * (1 - enter(t, b.big - 0.5, 0.5))
  const inFirst = enter(t, b.goal + 0.2, 0.4)
  const ch4 = t > b.why - 0.5
  // chapter 4 lights what each kind of blank needs
  const lit = (i: number): string | null => {
    if (!ch4) return null
    if (t >= b.fmt - 0.1 && t < b.col - 0.1) return i % 6 === 5 ? HI : null
    if (t >= b.col - 0.1 && t < b.rh - 0.1) return i === 22 || i === 21 ? ANS : null
    if (t >= b.rh - 0.1 && t < b.topic - 0.1) return i === 4 || i === 10 || i === 22 ? BAD : null
    if (t >= b.topic - 0.1 && t < b.one2 - 0.1) return i % 6 !== 5 && i !== 21 && i !== 22 ? HI : null
    return null
  }
  // while only the past is shown, the boxes after the one being guessed are covered
  const cover = during(t, b.only - 0.2, b.self - 0.4)
  return (
    <>
      {CHARS.map((ch, i) => {
        const inRow = i < 11
        const p = ch4 ? grid(i) : mix(mix(lead(i), row(i), toRow), grid(i), toGrid)
        const o = ch4 ? back : (i < 4 ? inFirst : inRow ? enter(t, b.where + 0.4 + i * 0.06, 0.4) : enter(t, b.many + 0.2 + (i - 11) * 0.05, 0.3)) * (1 - gone)
        const color = lit(i)
        const covered = !ch4 && i > 8 ? cover : 0
        return (
          <Box key={i} x={p.x} y={p.y} w={ch4 ? 5.6 : lerp(6, 5.6, toGrid)} ch={ch} o={o * (1 - 0.85 * covered)} stroke={color ?? (!ch4 && i === 8 && cover > 0.3 ? ANS : MUTED)} color={color ?? FG} />
        )
      })}
      <Box x={lead(4).x} y={lead(4).y} ch="？" dashed stroke={ANS} color={ANS} o={enter(t, b.next, 0.3) * (1 - enter(t, b.where + 0.1, 0.3))} />
    </>
  )
}

// ── 2 答案就在文本里 ─────────────────────────────────────────────────────────
function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.where - 0.2 || t > b.dist + 0.5) return null
  const rowsO = 1 - enter(t, b.many - 0.4, 0.4)
  const drop = move(t, b.offset - 0.2, 1, still)
  const nlO = enter(t, b.input - 0.2, 0.4)
  const gridO = enter(t, b.many + 0.6, 0.5) * (1 - enter(t, b.dist - 0.6, 0.4))
  const count = Math.round(24 * move(t, b.q24 - 0.8, 1, still))
  return (
    <>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.ans, b.noLabel - 0.2)}>
        正确答案从哪来？
      </T>
      <T x={50} y={9} size={3.2} weight={600} o={during(t, b.offset - 0.2, b.many - 0.4)}>
        错开一位
      </T>
      {/* the answers: the same characters, one place to the left */}
      {CHARS.slice(0, 12).map((ch, i) => {
        const from = row(i)
        const to = row(i - 1)
        return <Box key={i} x={lerp(from.x, to.x, drop)} y={lerp(17, 33, drop)} w={6} ch={ch} stroke={ANS} color={ANS} o={enter(t, b.offset - 0.3, 0.3) * rowsO} />
      })}
      <Box x={row(-1).x} y={17} ch="换行" o={nlO * rowsO} />
      <T x={4} y={17} size={2.6} anchor="start" color={MUTED} o={nlO * rowsO}>
        输入
      </T>
      <T x={4} y={33} size={2.6} anchor="start" color={ANS} o={enter(t, b.isAns - 0.3, 0.3) * rowsO}>
        答案
      </T>
      <T x={50} y={42} size={2.8} o={enter(t, b.noLabel, 0.4) * rowsO}>
        不用请人标：下一个字本来就写在文本里
      </T>
      <Box x={grid(0).x - 6.4} y={18} w={5.6} ch="换行" o={gridO * enter(t, b.nl, 0.3)} />
      <T x={50} y={38} size={3.2} weight={600} o={gridO * enter(t, b.c24 - 0.2, 0.4) * (1 - enter(t, b.only - 0.3, 0.4))} className="tabular">
        《静夜思》连标点 24 个字符
      </T>
      <T x={50} y={45} size={3.6} weight={600} color={ANS} o={gridO * enter(t, b.q24 - 0.8, 0.3) * (1 - enter(t, b.only - 0.3, 0.4))} className="tabular">
        {count} 道题
      </T>
      <T x={50} y={40} size={2.8} o={during(t, b.only, b.self - 0.3)}>
        猜这一格时，后面的字看不到
      </T>
      <T x={50} y={46} size={2.8} color={MUTED} o={during(t, b.allAt - 0.2, b.self - 0.3)}>
        所以这些题可以一次做完
      </T>
      <T x={50} y={39} size={2.8} o={during(t, b.count - 0.2, b.tang - 0.4)}>
        输入有几个 token，就有几道题
      </T>
      <Term x={50} y={46} word="自监督" gloss="答案取自数据本身" color={ANS} o={during(t, b.ssl - 0.1, b.tang - 0.4)} scale={lerp(1.2, 1, spring(t, b.ssl))} />
      <T x={50} y={40} size={3.2} weight={600} o={during(t, b.tang, b.dist - 0.6)} className="tabular">
        小模型的练习：只有五言绝句
      </T>
      <T x={50} y={47} size={3.6} weight={600} o={during(t, b.n3290 - 0.1, b.dist - 0.6)} className="tabular">
        {NEXT_TOKEN.trainPoems} 首
      </T>
    </>
  )
}

// ── 3 给分布，打分 ───────────────────────────────────────────────────────────
const BAR_ROWS = [...LIGHT.top.slice(0, 3), [LIGHT.ch, LIGHT.p] as const]
const PREFIX = CHARS.slice(0, LIGHT.k)
/** The column chart: one column per box of the poem, height in bits. */
const CHART = { x0: 8, step: 3.1, base: 45, s: 2.3 }

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.dist - 0.6 || t > b.why + 0.6) return null
  const inO = enter(t, b.dist - 0.3, 0.5)
  const tableO = enter(t, b.table - 0.2, 0.4) * (1 - enter(t, b.loss - 0.3, 0.5))
  const demo = enter(t, b.jys - 0.2, 0.4)
  const isComma = move(t, b.comma + 0.1, 0.6, still)
  const chartO = enter(t, b.loss - 0.1, 0.5) * (1 - enter(t, b.why - 0.4, 0.5))
  const rise = move(t, b.loss, 1.2, still)
  const y = (bits: number) => CHART.base - bits * CHART.s
  return (
    <>
      {PREFIX.map((ch, i) => (
        <Box key={i} x={22 + i * 6.4} y={13} ch={ch} o={inO * (1 - enter(t, b.loss - 0.3, 0.4))} />
      ))}
      <Box x={22 + 4 * 6.4} y={13} ch={t >= b.comma ? "光" : "？"} stroke={ANS} color={t >= b.comma ? FG : ANS} dashed={t < b.comma} o={inO * (1 - enter(t, b.loss - 0.3, 0.4))} />
      <Box x={22 + 5 * 6.4} y={13} ch="？" stroke={ANS} color={ANS} dashed o={enter(t, b.cm - 0.2, 0.3) * (1 - enter(t, b.loss - 0.3, 0.4))} />
      <T x={68} y={13} size={2.6} anchor="start" color={MUTED} o={demo * (1 - enter(t, b.loss - 0.3, 0.4))}>
        《静夜思》（训练时读过）
      </T>
      <T x={50} y={33} size={3.4} weight={600} o={during(t, b.notOne - 0.2, b.table - 0.2, 0.3, 0.2)}>
        交上来的不是一个字
      </T>
      <T x={50} y={33} size={3} o={during(t, b.jys - 0.1, b.prefix - 0.2, 0.3, 0.2)}>
        看「床前看月」后面这一格
      </T>
      <Term x={50} y={33} word="概率表" gloss="词表里每个字，各给一个概率" o={during(t, b.table, b.jys - 0.3)} />
      {/* the four bars of the blank after 床前看月 */}
      {BAR_ROWS.map(([ch, p], i) => {
        const isAnswer = i === BAR_ROWS.length - 1
        const at = isAnswer ? b.pLight : i === 0 ? b.pMoon : b.prefix + 0.3 * i
        const o = tableO * demo * enter(t, at - 0.2, 0.4) * (1 - isComma)
        const yy = 23 + i * 6.4
        return (
          <span key={ch}>
            <Svg>
              <rect x={30} y={yy - 1.8} width={Math.max(0.3, p * 250 * move(t, at - 0.2, 0.7, still))} height={3.6} rx={0.5} fill={isAnswer ? ANS : HI} opacity={o} />
            </Svg>
            <T x={26} y={yy} size={3.2} o={o} color={isAnswer ? ANS : FG} weight={isAnswer ? 600 : undefined}>
              {ch}
            </T>
            <T x={31.5 + Math.max(0.3, p * 250)} y={yy} size={2.8} anchor="start" o={o} className="tabular">
              {pct(p)}
            </T>
          </span>
        )
      })}
      <T x={50} y={50.5} size={2.6} color={MUTED} o={tableO * demo * enter(t, b.pLight, 0.4) * (1 - isComma)}>
        只列了最高的三个和正确的字
      </T>
      <T x={72} y={32} size={3.6} weight={600} color={ANS} o={tableO * enter(t, b.b9 - 0.2, 0.3) * (1 - isComma)} scale={lerp(1.25, 1, spring(t, b.b9))} className="tabular">
        记 {bits2(LIGHT_BITS)} 比特
      </T>
      <T x={72} y={38} size={2.6} color={MUTED} o={tableO * enter(t, b.right, 0.4) * (1 - isComma)}>
        只看正确的字
      </T>
      {/* the next blank: a comma */}
      <Svg>
        <rect x={30} y={27} width={Math.max(0.3, COMMA.p * 40 * isComma)} height={4} rx={0.5} fill={ANS} opacity={tableO * isComma} />
      </Svg>
      <T x={26} y={29} size={3.6} weight={600} color={ANS} o={tableO * isComma}>
        ，
      </T>
      <T x={72} y={29} size={3} anchor="start" o={tableO * enter(t, b.p99 - 0.2, 0.4)} className="tabular">
        {pct(COMMA.p)}
      </T>
      <T x={50} y={40} size={3.6} weight={600} color={ANS} o={tableO * enter(t, b.b001 - 0.2, 0.3)} scale={lerp(1.25, 1, spring(t, b.b001))} className="tabular">
        记 {bits2(COMMA_BITS)} 比特
      </T>
      {/* 24 columns and their average */}
      <Svg>
        <g opacity={chartO}>
          <path d={`M${CHART.x0 - 1} ${CHART.base}H${CHART.x0 + 24 * CHART.step}`} stroke={MUTED} strokeWidth={0.3} />
          {F.bits.map((v, i) => (
            <rect key={i} x={CHART.x0 + i * CHART.step} y={y(v * rise)} width={2.2} height={Math.max(0.15, v * rise * CHART.s)} rx={0.3} fill={i % 6 === 5 ? ANS : HI} />
          ))}
          <path d={`M${CHART.x0 - 1} ${fx(y(F.mean))}H${CHART.x0 + 24 * CHART.step}`} stroke={FG} strokeWidth={0.35} opacity={enter(t, b.avg, 0.4)} />
          <path d={`M${CHART.x0 - 1} ${fx(y(UNIFORM))}H${CHART.x0 + 24 * CHART.step}`} stroke={BAD} strokeWidth={0.3} strokeDasharray="1 0.8" opacity={enter(t, b.nothing, 0.4)} />
          <path d={`M${CHART.x0 - 1} ${fx(y(E.all.bits))}H${CHART.x0 + 24 * CHART.step}`} stroke={MUTED} strokeWidth={0.3} strokeDasharray="1 0.8" opacity={enter(t, b.unseen, 0.4)} />
        </g>
      </Svg>
      {CHARS.map((ch, i) => (
        <T key={i} x={CHART.x0 + i * CHART.step + 1.1} y={CHART.base + 2.6} size={2.4} o={chartO} color={MUTED}>
          {ch}
        </T>
      ))}
      <T x={CHART.x0 - 1} y={8.5} size={2.6} anchor="start" color={MUTED} o={chartO}>
        《静夜思》每一格记的比特（训练时读过）
      </T>
      <T x={CHART.x0 + 24 * CHART.step + 1} y={y(F.mean) + 1.2} size={2.4} anchor="start" o={chartO * enter(t, b.avg, 0.4)} className="tabular">
        本首 {bits2(F.mean)}
      </T>
      <Term x={70} y={9} word="交叉熵损失" gloss="各格比特的平均" size={3.6} o={chartO * enter(t, b.ce - 0.2, 0.4) * (1 - enter(t, b.nothing - 0.3, 0.3))} />
      <T x={CHART.x0 + 24 * CHART.step} y={y(UNIFORM) - 2} size={2.6} anchor="end" color={BAD} o={chartO * enter(t, b.v3590 - 0.2, 0.4)} className="tabular">
        {E.vocab} 个平分：{bits2(UNIFORM)} 比特
      </T>
      <T x={CHART.x0 + 24 * CHART.step + 1} y={y(E.all.bits) - 1.2} size={2.4} anchor="start" color={MUTED} o={chartO * enter(t, b.n366 - 0.2, 0.4)} className="tabular">
        没练过 {bits2(E.all.bits)}
      </T>
    </>
  )
}

// ── 4 为什么能学到不少 ───────────────────────────────────────────────────────
const NEEDS = [
  { beat: "fmt", until: "col", text: "猜逗号：要摸清格式", color: HI },
  { beat: "col", until: "rh", text: "猜「故乡」的「乡」：要记得哪两个字常连着", color: ANS },
  { beat: "rh", until: "topic", text: "猜第四句末字：常要顾及押韵（光、霜、乡）", color: BAD },
  { beat: "topic", until: "one2", text: "猜别的字：还得看这首诗在写什么", color: HI },
]
function ChapterFour({ t, b }: StageProps) {
  if (t < b.why - 0.5 || t > b.turn + 0.6) return null
  return (
    <>
      <T x={50} y={9.5} size={3.2} weight={600} o={during(t, b.whyQ - 0.3, b.big - 0.5)}>
        不同的空，要知道的不一样
      </T>
      {NEEDS.map((n) => (
        <T key={n.beat} x={50} y={39} size={3} color={n.color} weight={600} o={during(t, b[n.beat] - 0.1, b[n.until] - 0.3, 0.3, 0.2)}>
          {n.text}
        </T>
      ))}
      <T x={50} y={40} size={3.4} weight={600} o={during(t, b.one2, b.big - 0.5)}>
        一个平均损失里，混着好几种本事
      </T>
      {/* what a lot of text may help with */}
      <T x={50} y={10} size={2.8} color={MUTED} o={during(t, b.big, b.und - 0.5)}>
        文本大得多时，可能帮着猜得更准的
      </T>
      {[
        ["语法", "gram"],
        ["事实", "fact"],
        ["推理步骤", "reason"],
      ].map(([word, beat], i) => (
        <Box key={word} x={28 + i * 22} y={19} w={14} h={7} ch={word} o={during(t, b[beat] - 0.1, b.und - 0.5)} />
      ))}
      <T x={50} y={30} size={2.6} color={MUTED} o={during(t, b.paper - 0.2, b.und - 0.5)}>
        GPT-2 的论文（2019）推测：
      </T>
      <T x={50} y={36} size={3} o={during(t, b.paper, b.und - 0.5)}>
        容量够大的模型，为了预测得更好，
      </T>
      <T x={50} y={41} size={3} o={during(t, b.task - 1, b.und - 0.5)}>
        会开始学文本里示范过的任务
      </T>
      <T x={50} y={30} size={2.6} color={MUTED} o={during(t, b.llamaW - 0.1, b.paper - 0.4)}>
        Llama 3 的论文（2024）里写道：
      </T>
      <T x={50} y={36} size={3} o={during(t, b.struct - 0.2, b.paper - 0.4)}>
        模型从读的文字中学到语言的结构，
      </T>
      <T x={50} y={41} size={3} o={during(t, b.world - 0.2, b.paper - 0.4)}>
        和大量关于世界的知识
      </T>
      {/* the argument, two sides */}
      <T x={50} y={11} size={3.6} weight={600} o={during(t, b.und - 0.2, b.notAll - 0.5)}>
        猜得准，算不算懂？还没有定论
      </T>
      <T x={26} y={23} size={2.8} weight={600} o={during(t, b.form - 1.6, b.notAll - 0.5)}>
        一种主张
      </T>
      <T x={26} y={29} size={2.6} o={during(t, b.form - 0.4, b.notAll - 0.5)}>
        只学文字形式，
      </T>
      <T x={26} y={33.5} size={2.6} o={during(t, b.form, b.notAll - 0.5)}>
        原则上学不到意义
      </T>
      <T x={72} y={23} size={2.8} weight={600} o={during(t, b.game - 0.2, b.notAll - 0.5)}>
        一个实验
      </T>
      <T x={72} y={29} size={2.6} o={during(t, b.game, b.notAll - 0.5)}>
        下棋模型内部，
      </T>
      <T x={72} y={33.5} size={2.6} o={during(t, b.rep - 0.2, b.notAll - 0.5)}>
        找到了棋盘的表示
      </T>
      <T x={72} y={40} size={2.4} color={MUTED} o={during(t, b.tiny - 0.4, b.notAll - 0.5)}>
        只是下棋这一个小任务
      </T>
      {/* not every model guesses the next one */}
      <T x={50} y={11} size={3.2} weight={600} o={during(t, b.notAll, b.turn - 0.4)}>
        不是所有模型都练「猜下一个」
      </T>
      {["床", "前", "看", "？", "光"].map((ch, i) => (
        <Box key={i} x={34 + i * 8} y={27} ch={ch} dashed={i === 3} stroke={i === 3 ? ANS : MUTED} color={i === 3 ? ANS : FG} o={during(t, b.bertW - 0.2, b.turn - 0.4)} />
      ))}
      <Svg>
        <g opacity={during(t, b.sides - 0.2, b.turn - 0.4)} stroke={ANS} strokeWidth={0.4} fill="none">
          <path d="M42 33 Q50 40 57 32.5 M57 32.5 l-2.2 .7 M57 32.5 l-.3 2.3" />
          <path d="M66 33 Q63 37 59.5 32.5 M59.5 32.5 l.2 2.3 M59.5 32.5 l2.2 .6" />
        </g>
      </Svg>
      <T x={50} y={45} size={2.8} o={during(t, b.masked - 0.2, b.turn - 0.4)}>
        BERT：遮住一些 token，看两边来猜
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterFive({ t, b }: StageProps) {
  if (t < b.turn - 0.6) return null
  const o = enter(t, b.turn - 0.3, 0.5)
  return (
    <>
      <T x={10} y={11} size={3.4} anchor="start" weight={600} o={o}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={14} y={17} size={2.8} anchor="start" o={enter(t, b.held - 0.2, 0.4)}>
        一首没参与训练的诗，空一个字
      </T>
      <T x={14} y={22} size={2.8} anchor="start" o={enter(t, b.six - 0.4, 0.4)}>
        把概率分给 6 个字
      </T>
      <T x={14} y={27} size={2.8} anchor="start" o={enter(t, b.submit, 0.4)}>
        点「交卷」，和小模型对：平均每个字几比特
      </T>
      <T x={10} y={37} size={3.4} anchor="start" weight={600} o={enter(t, b.second - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={14} y={43} size={2.8} anchor="start" o={enter(t, b.six2 - 0.2, 0.4)}>
        6 类空
      </T>
      <T x={14} y={48} size={2.8} anchor="start" color={ANS} weight={600} o={enter(t, b.freq - 0.6, 0.4)}>
        盯住：模型比只按字频猜好多少
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <ChapterOne {...props} />
      <PoemBoxes {...props} />
      <ChapterTwo {...props} />
      <ChapterThree {...props} />
      <ChapterFour {...props} />
      <ChapterFive {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "训练目标",
  audio,
  timing,
  poster: timing.beats.q24 + 0.6,
  Stage,
  chapters: CHAPTERS,
}

export default function NextTokenFilm() {
  return <LessonFilm film={film} />
}
