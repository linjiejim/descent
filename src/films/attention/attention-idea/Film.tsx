import * as React from "react"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, easeInOut, enter, lerp, pulse, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import { CLASSES, makeRound, mix } from "@/widgets/attention/attention-idea"
import { ONLY_ONE } from "@/widgets/attention/AttentionIdeaAllocLab"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"
import { ASKER, CHARS, DOTS, EXPS, EXP_SUM, GUANG, HEADS, SCORES, SHOWN, WEIGHTS, f2, f3, pct } from "./numbers"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 按内容取信息, five chapters. Everything on screen is 霜 asking in 床前看月光疑是地上霜 with the character vectors of the
 * lesson's second experiment (numbers.ts, held to the data file by film.test.ts). The ten characters stay at the
 * top through chapters 1–4 and each owns a column, so every number is read straight up to its character.
 *
 * 1 要解决的问题: the ten characters come up; a column of four numbers under each; dashed arcs from 霜 to the others;
 *   「简单平均」 puts the same chip under all ten; the chips give way to the term 自注意力.
 *   → the columns stay where they are and carry into chapter 2.
 * 2 打分: 霜's column lights; the dot products appear under the columns; one is worked below, the first four pairs
 *   of 霜 and 光 multiplied one above the other, then the sum of all 64; times four they become the scores; 霜 and
 *   光 are picked out.
 *   → the score row glides up to become the first row of chapter 3.
 * 3 权重: the columns leave; e^score under the scores, their sum; bars grow to the weights; 霜, 光, 疑 labelled.
 *   → the weights stay under their characters.
 * 4 加权平均: the columns return above their weights and feed one output column; scores all equal flattens the
 *   weights to 10% and back; then the three steps as a line, the term 点积注意力, 「关注」, the bars again, 「≠ 依据」.
 * 5 动手: the row leaves; two cards for the two experiments (five items without numbers, no answers); the next
 *   lesson's three words.
 */

const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BG = "var(--background)"
const SUNK = "var(--muted)"
const ASK = trace.data
const SC = trace.loss
const WC = trace.fourth
const OC = trace.second

const CX = (j: number) => 8 + 9.35 * j
const ROW = 13
const COL = (k: number) => 21 + 3.4 * k
const EVEN = CHARS.map(() => 1 / CHARS.length)
const MEAN = mix(EVEN, HEADS)
const BASE = 50
const barH = (w: number) => (w / Math.max(...WEIGHTS)) * 13

type Ctx = StageProps & { mv: (at: number, dur?: number) => number }

function Card({ x, y, w, h, o = 1, stroke = MUTED, fill = BG, sw = 0.25 }: { x: number; y: number; w: number; h: number; o?: number; stroke?: string; fill?: string; sw?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1} fill={fill} stroke={stroke} strokeWidth={sw} opacity={o} />
    </Svg>
  )
}

/** The ten characters, chapters 1 to 4. */
function Characters({ t, b }: Ctx) {
  if (t > b.first + 0.8) return null
  const out = 1 - enter(t, b.first, 0.6)
  return (
    <>
      {CHARS.map((c, j) => {
        const o = enter(t, b.line + 0.12 * j, 0.35) * out
        const asks = j === ASKER ? enter(t, b.shuang, 0.3) : 0
        return (
          <React.Fragment key={c + j}>
            <Card x={CX(j)} y={ROW} w={7.4} h={6} o={o} stroke={asks > 0.5 ? ASK : MUTED} sw={0.25 + 0.3 * asks} fill={asks > 0.5 ? SUNK : BG} />
            <T x={CX(j)} y={ROW} size={3.6} weight={600} o={o} color={asks > 0.5 ? ASK : FG} scale={1 + 0.12 * pulse(t, b.ten + 0.08 * j, 0.4)}>
              {c}
            </T>
          </React.Fragment>
        )
      })}
    </>
  )
}

/** The columns of numbers under the characters: chapters 1–2, and again in chapter 4. */
function Columns({ t, b }: Ctx) {
  const first = span(t, b.vector, b.step2 - 0.1, 0.4, 0.5)
  const again = span(t, b.step3 - 0.1, b.three - 0.3, 0.5, 0.5)
  const o = Math.max(first, again)
  if (o <= 0.001) return null
  const lift = t >= b.step3 - 0.2 ? -1 : 0
  return (
    <>
      {CHARS.map((_, j) => {
        const lit = j === ASKER ? enter(t, b.mine, 0.3) : j === GUANG ? span(t, b.pair, b.four, 0.3, 0.4) : 0
        return HEADS[j].map((v, k) => (
          <T key={`${j}-${k}`} x={CX(j)} y={COL(k) + lift} size={2.4} o={o * enter(t, b.numbers + 0.05 * j, 0.3)} color={lit > 0.5 ? ASK : MUTED} weight={lit > 0.5 ? 600 : 400} className="tabular">
            {f2(v)}
          </T>
        ))
      })}
      {CHARS.map((_, j) => (
        <T key={`m${j}`} x={CX(j)} y={COL(SHOWN) + lift - 0.4} size={2.4} color={FAINT} o={o * enter(t, b.numbers + 0.4, 0.3)}>
          …
        </T>
      ))}
    </>
  )
}

function ChapterOne({ t, b }: Ctx) {
  if (t > b.step1 + 0.6) return null
  const out = 1 - enter(t, b.step1 - 0.1, 0.5)
  const arcs = easeInOut((t - b.others) / 0.9)
  const chips = span(t, b.avgAll, b.own, 0.4, 0.4)
  return (
    <>
      <T x={50} y={41} size={2.6} color={MUTED} o={span(t, b.vector, b.others - 0.2, 0.4, 0.3)}>
        每个位置一个向量：一串数，这里有 64 个数（画出前 {SHOWN} 个）
      </T>
      <T x={50} y={45.5} size={2.6} color={MUTED} o={span(t, b.poems, b.others - 0.2, 0.4, 0.3)}>
        唐诗里训练出来的字向量
      </T>
      {arcs > 0 && (
        <Svg>
          {CHARS.map((_, j) =>
            j === ASKER ? null : (
              <path
                key={j}
                d={`M${CX(ASKER)} ${ROW - 3.2}Q${(CX(ASKER) + CX(j)) / 2} ${ROW - 3.2 - Math.min(9, (ASKER - j) * 1.3) * arcs} ${lerp(CX(ASKER), CX(j), arcs)} ${ROW - 3.2}`}
                stroke={ASK}
                strokeWidth={0.25}
                strokeDasharray="1 0.8"
                fill="none"
                opacity={span(t, b.others, b.avgAll, 0.3, 0.4)}
              />
            ),
          )}
        </Svg>
      )}
      <T x={50} y={42} size={3} weight={500} o={span(t, b.shuang, b.avgAll - 0.2, 0.4, 0.3)}>
        「霜」去看看，别的字带着什么
      </T>
      {CHARS.map((_, j) => (
        <React.Fragment key={j}>
          <Card x={CX(j)} y={38.5} w={8.2} h={5.2} o={chips * out} fill={SUNK} />
          <T x={CX(j)} y={38.5} size={2.4} o={chips * out} className="tabular">
            {f2(MEAN[0])}…
          </T>
        </React.Fragment>
      ))}
      <T x={50} y={44.5} size={2.8} o={chips * out}>
        简单平均：每个位置拿到同一个向量
      </T>
      <T x={50} y={49} size={2.6} color={MUTED} o={enter(t, b.same) * chips}>
        一模一样
      </T>
      <Term x={50} y={42} size={4.6} word="自注意力" gloss="一句话里的位置互相取" o={enter(t, b.selfName) * out} scale={lerp(1.2, 1, spring(t, b.selfName))} />
      <T x={50} y={38} size={2.6} color={MUTED} o={span(t, b.own + 0.4, b.selfName - 0.1, 0.4, 0.3)}>
        按自己的需要去取
      </T>
    </>
  )
}

const PX = (k: number) => 25 + 13 * k

/** One dot product worked out: 霜's numbers over 光's, pair by pair, the products under a line, then all 64 added. */
function PairSum({ t, b }: { t: number; b: StageProps["b"] }) {
  const o = span(t, b.pair - 0.2, b.four - 0.2, 0.3, 0.4)
  if (o <= 0.001) return null
  return (
    <>
      {[
        { label: "霜", y: 42 },
        { label: "× 光", y: 45.2 },
        { label: "得", y: 49 },
      ].map((r) => (
        <T key={r.label} x={12} y={r.y} size={2.4} color={MUTED} o={o}>
          {r.label}
        </T>
      ))}
      <Svg>
        <path d="M9 47.1H70" stroke={FAINT} strokeWidth={0.2} opacity={o} />
      </Svg>
      {HEADS[ASKER].map((v, k) => {
        const at = o * enter(t, b.pair + 0.35 * k, 0.3)
        return (
          <React.Fragment key={k}>
            <T x={PX(k)} y={42} size={2.4} o={at} className="tabular">
              {f3(v)}
            </T>
            <T x={PX(k)} y={45.2} size={2.4} o={at} className="tabular">
              {f3(HEADS[GUANG][k])}
            </T>
            <T x={PX(k)} y={49} size={2.4} color={SC} weight={600} o={o * enter(t, b.pair + 0.35 * k + 0.3, 0.3)} className="tabular">
              {f3(v * HEADS[GUANG][k])}
            </T>
          </React.Fragment>
        )
      })}
      <T x={76} y={45.2} size={2.4} color={MUTED} o={o * enter(t, b.pair + 1.6, 0.3)}>
        … 共 64 对
      </T>
      <T x={87} y={49} size={3} color={SC} weight={600} o={o * enter(t, b.plus, 0.3)} scale={1 + 0.2 * pulse(t, b.plus, 0.6)} className="tabular">
        和 {f2(DOTS[GUANG])}
      </T>
    </>
  )
}

function ChapterTwo({ t, b, mv }: Ctx) {
  if (t < b.step1 || t > b.step3) return null
  const times = mv(b.four, 0.6)
  const up = mv(b.step2, 0.8)
  const rowY = lerp(38.5, 23, up)
  const out = 1 - enter(t, b.step3 - 0.3, 0.3)
  return (
    <>
      {CHARS.map((_, j) => {
        const hot = j === ASKER ? enter(t, b.selfDot) : j === GUANG ? enter(t, b.guang) : 0
        const val = times < 0.5 ? DOTS[j] : SCORES[j]
        return (
          <T key={j} x={CX(j)} y={rowY} size={hot > 0.5 ? 3 : 2.6} color={SC} weight={hot > 0.5 ? 600 : 400} o={enter(t, b.dotName + 0.06 * j, 0.3) * out} scale={1 + 0.2 * pulse(t, b.four + 0.3, 0.5)} className="tabular">
            {f2(val)}
          </T>
        )
      })}
      <T x={50} y={43} size={2.6} color={SC} o={span(t, b.score1, b.pair - 0.2, 0.4, 0.3)}>
        点积：「霜」的向量和每个位置的向量
      </T>
      <PairSum t={t} b={b} />
      <T x={50} y={52.4} size={2.4} color={MUTED} o={span(t, b.unitLen - 0.3, b.four - 0.2, 0.4, 0.3)}>
        64 是数的个数；这批字向量都缩成单位长度
      </T>
      <T x={50} y={43} size={2.6} color={SC} o={span(t, b.four, b.step2, 0.4, 0.3)}>
        打分 = 点积 × 4（倍数是为了看得清）
      </T>
      <T x={50} y={47.5} size={2.8} o={span(t, b.selfDot, b.step2 - 0.1, 0.4, 0.3)} className="tabular">
        霜对自己 {f2(SCORES[ASKER])}，光 {f2(SCORES[GUANG])}
      </T>
    </>
  )
}

function ChapterThree({ t, b }: Ctx) {
  if (t < b.step2 || t > b.step3 + 0.6) return null
  const out = 1 - enter(t, b.step3 - 0.3, 0.5)
  return (
    <>
      <T x={50} y={19} size={2.4} color={SC} o={enter(t, b.step2 + 0.6) * out}>
        打分
      </T>
      {CHARS.map((_, j) => (
        <T key={j} x={CX(j)} y={30.5} size={2.4} color={MUTED} o={enter(t, b.exp + 0.06 * j, 0.3) * out} className="tabular">
          {EXPS[j].toFixed(j === ASKER ? 1 : 2)}
        </T>
      ))}
      <T x={50} y={27} size={2.4} color={MUTED} o={enter(t, b.exp) * out}>
        取指数：e 的打分次方
      </T>
      <T x={50} y={34} size={2.6} o={enter(t, b.divide) * out} className="tabular">
        权重 = 指数 ÷ 总和 {EXP_SUM.toFixed(1)}
      </T>
      <Term x={22} y={39} size={3} word="注意力权重" o={enter(t, b.attnW) * out} />
      <Term x={20} y={18.5} size={3.2} word="softmax" o={enter(t, b.softmax) * span(t, b.softmax, b.exp + 2, 0.3, 0.4)} />
    </>
  )
}

/** The weight bars: grown in chapter 3, kept (and brought back at the end of chapter 4). */
function Bars({ t, b, mv }: Ctx) {
  const first = span(t, b.weights, b.step3 - 0.3, 0.3, 0.4)
  const back = span(t, b.like - 0.3, b.first, 0.4, 0.5)
  const o = Math.max(first, back)
  if (o <= 0.001) return null
  const grow = t > b.like - 1 ? 1 : mv(b.weights, 1.0)
  return (
    <>
      <Svg>
        {WEIGHTS.map((w, j) => (
          <rect key={j} x={CX(j) - 2.6} y={BASE - barH(w) * grow} width={5.2} height={barH(w) * grow} rx={0.5} fill={j === ASKER ? ASK : WC} opacity={o} />
        ))}
        <path d={`M3 ${BASE}H97`} stroke={FAINT} strokeWidth={0.2} opacity={o} />
      </Svg>
      {WEIGHTS.map((w, j) => {
        const named = j === ASKER ? b.p68 : j === GUANG ? b.p9 : j === 5 ? b.p5 : b.rest
        const big = j === ASKER || j === GUANG || j === 5
        return (
          <T key={j} x={CX(j)} y={BASE - barH(w) * grow - 1.8} size={big ? 3 : 2.4} weight={big ? 600 : 400} color={big ? FG : MUTED} o={o * enter(t, t > b.like - 1 ? b.like - 0.3 : named, 0.3)} className="tabular">
            {pct(w)}
          </T>
        )
      })}
      <T x={50} y={53.2} size={2.4} color={MUTED} o={first * enter(t, b.nonneg)}>
        权重都不小于 0，加起来等于 1
      </T>
    </>
  )
}

function ChapterFour({ t, b }: Ctx) {
  if (t < b.step3 - 0.2 || t > b.first + 0.8) return null
  const mixing = span(t, b.step3 - 0.1, b.three - 0.3, 0.5, 0.5)
  const flat = span(t, b.allSame + 0.2, b.three - 0.4, 0.5, 0.4)
  const w = WEIGHTS.map((x) => lerp(x, 1 / CHARS.length, flat))
  // the output is that frame's weights applied; the words say 10% only once every weight has got there
  const out = mix(w, HEADS)
  const even = flat > 0.999
  const max = Math.max(...WEIGHTS)
  const end = 1 - enter(t, b.first, 0.5)
  return (
    <>
      {mixing > 0 && (
        <>
          {CHARS.map((_, j) => (
            <T key={j} x={CX(j)} y={36} size={2.4} color={WC} weight={600} o={mixing * enter(t, b.scaleBy + 0.04 * j, 0.3)} className="tabular">
              ×{f2(w[j])}
            </T>
          ))}
          <Svg>
            {CHARS.map((_, j) => (
              <path key={j} d={`M${CX(j)} 37.8L50 43`} stroke={j === ASKER ? ASK : WC} strokeWidth={0.12 + (w[j] / max) * 1.1} opacity={mixing * enter(t, b.add, 0.6) * (0.5 + 0.5 * (j === ASKER ? pulse(t, b.mainly, 1) : pulse(t, b.mixed, 1.2)))} />
            ))}
          </Svg>
          <Card x={50} y={46} w={50} h={5.6} o={mixing * enter(t, b.add + 0.4)} stroke={OC} fill={SUNK} />
          <T x={50} y={46} size={3} color={OC} weight={600} o={mixing * enter(t, b.add + 0.6)} className="tabular">
            {out.map(f2).join("　")}　…
          </T>
          <T x={50} y={51.5} size={2.6} o={mixing * enter(t, b.newVec)}>
            {even ? "打分全一样：权重都是 10%，又是简单平均" : "「霜」取回来的向量：十个向量的加权平均"}
          </T>
        </>
      )}
      <T x={50} y={21} size={3.4} weight={500} o={span(t, b.three, b.first, 0.4, 0.4) * end}>
        打分 → 权重 → 加权平均
      </T>
      <Term x={50} y={26.6} size={4} word="点积注意力" o={enter(t, b.attn) * end} scale={lerp(1.2, 1, spring(t, b.attn))} />
      <T x={50} y={32.6} size={2.6} color={MUTED} o={span(t, b.like, b.notPick - 0.2, 0.4, 0.3)}>
        名字听着像「关注」，本课做的是这三步算术
      </T>
      <T x={50} y={32.6} size={2.6} o={span(t, b.every, b.high - 0.2, 0.4, 0.3)}>
        本课不是只挑一个：每个位置都有权重
      </T>
      <T x={50} y={32.6} size={2.8} weight={600} o={span(t, b.notReason, b.first, 0.4, 0.4) * end} color={trace.error}>
        权重高 ≠ 模型依据了它
      </T>
      <T x={50} y={36.4} size={2.4} color={MUTED} o={span(t, b.coefWord, b.first, 0.4, 0.4) * end}>
        它只是加权平均里的系数
      </T>
      <T x={50} y={39.8} size={2.4} color={MUTED} o={span(t, b.debate, b.first, 0.4, 0.4) * end}>
        权重能在什么条件下解释预测，还有争论
      </T>
    </>
  )
}

/** The first round's five items, by class only: their numbers and the shares stay blank. */
const DEMO = makeRound(1).items.map((it) => `${CLASSES[it.cls]} ?`)

function ChapterFive({ t, b, still }: Ctx) {
  if (t < b.first) return null
  const one = enter(t, b.first + 0.3, 0.4)
  const two = lerp(0.3, 1, enter(t, b.second - 0.1, 0.4)) * enter(t, b.first + 0.5, 0.4)
  const swap = still ? (t >= b.swap ? 1 : 0) : easeInOut((t - b.swap) / 1.0)
  const sx = (i: number) => 58 + 6.6 * i
  const chars = ["床", "前", "看", "月", "光"]
  return (
    <>
      <Card x={26} y={26.5} w={46} h={36} o={one} stroke={t < b.second ? FG : MUTED} />
      <T x={26} y={11.8} size={3} weight={600} o={one}>
        实验一：当一回注意力
      </T>
      <T x={26} y={16} size={2.4} color={MUTED} o={enter(t, b.first + 0.9)}>
        问一类条目的数字平均
      </T>
      {DEMO.map((d, i) => (
        <React.Fragment key={i}>
          <T x={11} y={20 + 2.9 * i} size={2.4} o={enter(t, b.first + 1.3 + 0.25 * i)}>
            {d}
          </T>
          <Card x={26} y={20 + 2.9 * i} w={20} h={1.9} o={enter(t, b.hand + 0.1 * i)} fill={SUNK} />
          <T x={41} y={20 + 2.9 * i} size={2.4} color={MUTED} o={enter(t, b.hand + 0.1 * i)}>
            ?%
          </T>
        </React.Fragment>
      ))}
      <T x={26} y={34.8} size={2.4} weight={600} o={enter(t, b.hand + 0.5)}>
        共分 100%
      </T>
      <T x={26} y={38.4} size={2.4} o={enter(t, b.compare)}>
        交卷后，和点积注意力的分法比
      </T>
      <T x={26} y={41.8} size={2.4} o={enter(t, b.only)}>
        也和{ONLY_ONE}比
      </T>
      <Card x={74} y={26.5} w={46} h={36} o={two} stroke={MUTED} />
      <T x={74} y={11.8} size={3} weight={600} o={two}>
        实验二：换个位置
      </T>
      {chars.map((c, i) => {
        const to = i === 1 ? 4 : i === 4 ? 1 : i
        const x = lerp(sx(i), sx(to), swap)
        const y = 26 - (i === 1 ? 5 : i === 4 ? -5 : 0) * Math.sin(Math.PI * swap)
        return (
          <React.Fragment key={c}>
            <Card x={x} y={y} w={5.6} h={5} o={two} />
            <T x={x} y={y} size={2.8} weight={600} o={two}>
              {c}
            </T>
          </React.Fragment>
        )
      })}
      <T x={74} y={36.5} size={2.6} o={enter(t, b.watch)}>
        权重跟着谁走？
      </T>
      <T x={50} y={47.5} size={2.6} color={MUTED} o={enter(t, b.sameVec)}>
        这一节：打分和取回用同一个向量
      </T>
      <T x={50} y={52} size={3.2} weight={600} o={enter(t, b.qkv)}>
        下一节：分成查询、键、值
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  const { t, still } = props
  const ctx: Ctx = { ...props, mv: (at, dur = 0.9) => (still ? (t >= at ? 1 : 0) : easeInOut((t - at) / dur)) }
  return (
    <>
      <Characters {...ctx} />
      <Columns {...ctx} />
      <ChapterOne {...ctx} />
      <ChapterTwo {...ctx} />
      <ChapterThree {...ctx} />
      <Bars {...ctx} />
      <ChapterFour {...ctx} />
      <ChapterFive {...ctx} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "按内容取信息",
  audio,
  timing,
  // the weights just grown under their characters: the lesson in one frame
  poster: timing.beats.p68 + 1.4,
  Stage,
  chapters: CHAPTERS,
}

export default function AttentionIdeaFilm() {
  return <LessonFilm film={film} />
}
