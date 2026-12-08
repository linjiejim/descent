import * as React from "react"
import { trace } from "@/lab/colors"
import { LAB_TITLE as LAB1 } from "@/widgets/math/NeighborLab"
import { LAB_TITLE as LAB2 } from "@/widgets/math/MaxLikelihoodLab"
import { CORPUS, FILM_N, FILM_Q0, MING_NEXT, YUE_ANY, best, distribution, drawPositions, drawnShares, entryAt, factor, knob, log10Likelihood, observed, prob, sci, shown, sup, type Dist } from "@/widgets/math/probability"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 概率与分布, about 3 min 44 s (draft timing), five chapters. The data carry the film: the 195 characters that follow
 * 「明」 inside one line of 《全唐诗》's 五言绝句, in the corpus's order (src/widgets/math/probability.ts, the
 * experiments' own counts). They are a grid of cells, then the bars of a distribution, then one bar from 0 to 1 that
 * a pointer is dropped on, and in the last chapter the first twenty of them are the data a one-knob model is scored on.
 *
 * 1 概率：把说不准写成数
 *   「明」 and a box whose character keeps changing (月 年 镜 日: what does follow it) → 说不准 → the box goes up to
 *   the right as a heading; the 195 cells fill the left half, in order, each with its character → the 56 「月」 turn
 *   blue → 56 ÷ 195 ≈ 0.29 → 概率 (Term), a line from 0 (抽不到) to 1 (每次都抽到), for drawing characters at random,
 *   with 0.29 on it: the blue cells flash.
 * 2 分布和采样             carried by the cells, which fly into rows, one row per character, the cell's width
 *   1/195 of the bar's full length: the rows are the counts and, read on a 0–1 axis, the probabilities → 86 种 →
 *   分布 (Term) → the rows slide end to end into one bar from 0 to 1 (加起来正好是 1) → 小模型 gives one like it →
 *   采样 (Term): a pointer drops on the bar where the engine's draw lands and the character pops out (the first draw
 *   is not 「月」) → ten draws, two 「月」 → an orange bar below, the shares of the draws, from 10 draws to 2000
 *   (月 0.28 next to 0.29).
 * 3 条件概率与独立         carried by the bar, which moves down into a stack of three
 *   no character before: 「月」 is a sliver, 0.006 → after 「明」: 0.29 → after 「春」: 「风」 0.21 → 条件概率 (Term)
 *   → the 「明」 bar twice, first draw and second draw, the same → 独立 (Term) → the two bars become the sides of a
 *   square, and the 「月」-「月」 corner is 0.29 × 0.29 ≈ 0.08 of it.
 * 4 似然与最大似然         a cut (the question turns round): the first 20 cells come back, two rows of ten
 *   a knob (0–1) with the two-way split it gives (月 / 不是月) → the six 「月」 light up → each cell gets its factor,
 *   the product written out → 似然 (Term): the knob sweeps and draws the curve → at 0.5, 9.5 × 10⁻⁷; turned to 0.3,
 *   4.9 × 10⁻⁶, the peak → 最大似然 (Term), the peak on 6 ÷ 20 → the opening's 56 ÷ 195 comes back → training a
 *   model on text does the same.
 * 5 接下来动手做什么       the curve shrinks into the right half (carry); the closing card, the two experiments
 *   by their titles on the page, what to do and what to watch. No height of any other batch is shown: the prediction
 *   before the second experiment asks how high the peak is for the first 100.
 *
 * Every number on screen comes from @/widgets/math/probability; film.test.ts checks the ones the narration says.
 * Times come only from beats (b.*), so the picture follows the voice if lines move.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const BORDER = "var(--border)"
const HIT_C = trace.data // 「月」, and a probability as counted
const DRAW_C = trace.loss // the share of the draws
const LIK_C = trace.loss // the likelihood curve
const KNOB_C = trace.weights // the knob

// ── the data: all computed ───────────────────────────────────────────────────
const MING = distribution("明", "next")
const CHUN = distribution("春", "next")
const MING_SHOWN = shown(MING)
const OBS = [...MING_NEXT]
const TOPC = MING_SHOWN.top.map((e) => e.c)
/** The row a character goes to: its rank among the eight most frequent, or the last row (其他). */
const rowOf = (c: string) => {
  const i = TOPC.indexOf(c)
  return i < 0 ? TOPC.length : i
}
const ROWS = [...MING_SHOWN.top.map((e) => ({ c: e.c, n: e.n, p: e.p })), { c: "其他", n: MING_SHOWN.other.n, p: MING_SHOWN.other.p }]
/** Each cell's place in its row (the how-many-th of its kind, in corpus order). */
const SLOT = (() => {
  const seen = new Array(ROWS.length).fill(0)
  return OBS.map((c) => seen[rowOf(c)]++)
})()
/** Where each row starts when the rows are laid end to end, as a share of the whole. */
const ROW_START = ROWS.map((_, i) => ROWS.slice(0, i).reduce((s, r) => s + r.p, 0))
const YUE_N = OBS.filter((c) => c === "月").length

const TEN = drawPositions("明", "next", 10)
const TEN_C = TEN.map((u) => MING.entries[entryAt("明", "next", u)].c)
const SHARE_2000 = drawnShares("明", "next", 2000)
/** How many characters the bars draw on their own; the rest is one lumped 「其他」. */
const TOP_N = MING_SHOWN.top.length

const LIK_BEST = best(FILM_N)
const FILM_OBS = observed(FILM_N)
const Q_PEAK = LIK_BEST.q

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  poems: CORPUS.poems,
  mingTotal: MING.total,
  yue: YUE_N,
  pYue: prob(YUE_N / MING.total),
  kinds: MING.entries.length,
  otherKinds: MING_SHOWN.other.kinds,
  tenDraws: TEN_C,
  tenYue: TEN_C.filter((c) => c === "月").length,
  share2000: prob(SHARE_2000.top[0]),
  pAny: prob(YUE_ANY.p),
  chunTop: CHUN.entries[0].c,
  pChunTop: prob(CHUN.entries[0].p),
  square: prob((YUE_N / MING.total) ** 2),
  filmObs: FILM_OBS.join(""),
  filmK: LIK_BEST.k,
  l05: sci(log10Likelihood(FILM_Q0, FILM_N)),
  lPeak: sci(LIK_BEST.log10),
  qPeak: Q_PEAK,
  rows: ROWS,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

/** A value driven through keyed moves, in time order: each move eases from where the last one left it. */
function track(t: number, start: number, moves: { at: number; dur: number; to: number }[], still: boolean) {
  let v = start
  for (const m of moves) v = lerp(v, m.to, move(t, m.at, m.dur, still))
  return v
}

// ── geometry ─────────────────────────────────────────────────────────────────
/** The grid of chapter 1: 15 × 13 cells on the left. */
const G = { x0: 6.5, y0: 8, pitch: 3.4, size: 3.0, cols: 15 }
const cellXY = (i: number) => [G.x0 + (i % G.cols) * G.pitch + G.size / 2, G.y0 + Math.floor(i / G.cols) * G.pitch + G.size / 2] as const
/** The bars: 0 at BX0, 1 at BX0 + BL. */
const BX0 = 12
const BL = 78
const bx = (p: number) => BX0 + p * BL
/** Chapter 2's rows, and the one bar they join into. */
const ROW_Y = (r: number) => 9.5 + r * 5
const ROW_H = 3.4
const BAR_Y = 22
const BAR_H = 6
const DRAW_Y = 42

/** The first draw lands at `b.draw`; the ten draws follow from `b.ten`, spaced so the tenth lands before 「只有两个」. */
const drawStep = (b: Beats) => Math.min(0.36, Math.max(0.12, (b.two - b.ten - 0.45) / 9))
const drawAt = (b: Beats, i: number) => (i === 0 ? b.draw : b.ten + drawStep(b) * i)
/** When the tenth draw has come out of its pointer: from here on 「2 / 10」 can be said. */
const tenDone = (b: Beats) => drawAt(b, 9) + 0.5

/** The knob through chapter 4: 0.5, a wiggle, a sweep that draws the curve, back to 0.5, down to the peak. */
export function knobAt(t: number, b: Beats, still = false) {
  return track(
    t,
    FILM_Q0,
    [
      { at: b.knobWord, dur: 0.7, to: 0.68 },
      { at: b.knobWord + 0.8, dur: 0.7, to: FILM_Q0 },
      { at: b.withKnob - 0.2, dur: 0.5, to: 0 },
      { at: b.withKnob + 0.35, dur: 1.6, to: 1 },
      { at: b.likWord + 0.2, dur: 0.7, to: FILM_Q0 },
      // reaches 0.3 as 「零点三」 is said
      { at: b.q03 - 0.45, dur: 0.9, to: Q_PEAK },
      // the closing card: 「拧旋钮」, then 「先找到最高点」
      { at: b.lab2, dur: 0.8, to: 0.12 },
      { at: b.findPeak, dur: 1.0, to: Q_PEAK },
    ],
    still,
  )
}
/** How much of the curve is drawn: it follows the knob's sweep from 0 to 1. */
const curveDrawn = (t: number, b: Beats, still: boolean) => (t < b.withKnob + 0.35 ? 0 : still ? 1 : clamp01((t - b.withKnob - 0.35) / 1.6))

// ── small drawing parts ──────────────────────────────────────────────────────
/** A distribution as one bar from 0 to 1: the eight most frequent a segment each, the rest one segment; `hit` in colour, the rest grey. */
function StackBar({ d, y, h = BAR_H, o, hit, x0 = BX0, len = BL, hitColor = HIT_C, dimOthers = 0.22 }: { d: Dist; y: number; h?: number; o: number; hit?: string; x0?: number; len?: number; hitColor?: string; dimOthers?: number }) {
  if (o <= 0.002) return null
  let acc = 0
  const segs = shown(d)
  const parts = [...segs.top.map((e) => ({ c: e.c, p: e.p })), { c: "其他", p: segs.other.p }]
  return (
    <g opacity={o}>
      {parts.map((s, i) => {
        const x = x0 + acc * len
        acc += s.p
        const on = s.c === hit
        return <rect key={i} x={fx(x)} y={fx(y - h / 2)} width={fx(s.p * len)} height={h} fill={on ? hitColor : i === parts.length - 1 ? FAINT : MUTED} opacity={on ? 0.9 : dimOthers + (i === parts.length - 1 ? 0 : 0.12 * ((i % 2) + 1))} stroke="var(--background)" strokeWidth={0.15} />
      })}
    </g>
  )
}

/** The labels under a StackBar's wide segments (text goes outside the SVG layer). */
function StackLabels({ d, y, o, hit, x0 = BX0, len = BL, min = 2.8 }: { d: Dist; y: number; o: number; hit?: string; x0?: number; len?: number; min?: number }) {
  if (o <= 0.002) return null
  const segs = shown(d)
  const parts = [...segs.top.map((e) => ({ c: e.c, p: e.p })), { c: "其他", p: segs.other.p }]
  let a = 0
  return (
    <>
      {parts.map((s, i) => {
        const x = x0 + (a + s.p / 2) * len
        a += s.p
        if (s.p * len < min) return null
        return (
          <T key={i} x={x} y={y} size={2.4} weight={s.c === hit ? 600 : 400} color={s.c === hit ? HIT_C : MUTED} o={o}>
            {s.c === "其他" ? `其他（${segs.other.kinds} 种字合在一起）` : s.c}
          </T>
        )
      })}
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <Cells t={t} b={b} still={still} />
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <Curve t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

/** Cell i fills in from just after 「写成数字」 while 「统计……」 is said, the last one just as 「一百九十五处」 lands. */
const cellIn = (b: Beats, i: number) => lerp(b.asNum + 0.8, b.total - 0.25, i / (OBS.length - 1))

/**
 * The 195 cells, from the grid of chapter 1 to the rows of chapter 2 and on into one bar: the same rectangles all
 * the way, so the counts visibly become the bars. Gone once the bar is whole (chapter 2's StackBar takes over).
 */
function Cells({ t, b, still }: StageProps) {
  if (t < b.asNum + 0.6 || t > b.isOne + 1) return null
  const toRows = (i: number) => move(t, b.many + 0.004 * i, 1.3, still)
  const toBar = move(t, b.addUp - 0.1, 1.2, still)
  const out = 1 - enter(t, b.isOne + 0.3, 0.5)
  const unit = BL / MING.total
  return (
    <Svg>
      <g opacity={out}>
        {OBS.map((c, i) => {
          const appear = enter(t, cellIn(b, i), 0.25)
          if (appear <= 0) return null
          const [gx, gy] = cellXY(i)
          const r = rowOf(c)
          const rx = BX0 + SLOT[i] * unit
          const ry = ROW_Y(r)
          const sx = bx(ROW_START[r]) + SLOT[i] * unit
          const k = toRows(i)
          const x = lerp(lerp(gx - G.size / 2, rx, k), sx, toBar)
          const y = lerp(lerp(gy - G.size / 2, ry - ROW_H / 2, k), BAR_Y - BAR_H / 2, toBar)
          const w = lerp(G.size, unit, k)
          const h = lerp(lerp(G.size, ROW_H, k), BAR_H, toBar)
          const yue = c === "月"
          const lit = yue ? enter(t, b.yue + 0.01 * SLOT[i], 0.3) : 0
          const flash = yue ? pulse(t, b.zeroOne + 0.6, 1.2) : 0
          const fill = lit > 0 ? HIT_C : r === ROWS.length - 1 ? FAINT : MUTED
          const fillO = lerp(0, r === ROWS.length - 1 ? 0.45 : 0.5, k) + lit * 0.85 * (1 - k) + (yue ? 0.85 * k : 0)
          return (
            <g key={i} opacity={appear}>
              <rect x={fx(x)} y={fx(y)} width={fx(w)} height={fx(h)} rx={lerp(0.45, 0.05, k)} fill={yue && lit > 0 ? HIT_C : fill} fillOpacity={Math.min(1, fillO + flash * 0.15)} stroke={yue && lit > 0 ? HIT_C : BORDER} strokeWidth={lerp(0.16, 0, k)} />
              {k < 0.6 && (
                <text x={fx(x + w / 2)} y={fx(y + h / 2 + 0.85)} fontSize={2.4} stroke="none" textAnchor="middle" fill={lit > 0.5 ? "var(--background)" : MUTED} opacity={1 - k / 0.6} fontWeight={yue ? 600 : 400}>
                  {c}
                </text>
              )}
            </g>
          )
        })}
      </g>
    </Svg>
  )
}

// ── 1 概率：把说不准写成数 ──────────────────────────────────────────────────────
const CANDS = MING.entries.slice(0, 5).map((e) => e.c).filter((c) => c !== "朝")

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.many + 1) return null
  // the opening pair, centre stage, until it goes up to the right as the heading
  const up = move(t, b.asNum, 1.0, still)
  const px = lerp(44, 70, up)
  const py = lerp(26, 9.5, up)
  const ps = lerp(1, 0.34, up)
  // while 「接什么字」 is asked, the box tries the characters that do follow 「明」; at 「说不准」 it is a question again
  const flick = t >= b.which - 0.2 && t < b.unsure - 0.1 ? CANDS[Math.floor((t - b.which + 0.2) / 0.3) % CANDS.length] : null
  const right = 79
  const panelB = during(t, b.divide - 0.2, b.prob - 0.1)
  return (
    <>
      <Svg>
        <rect x={fx(px + 6 * ps)} y={fx(py - 5.5 * ps)} width={fx(11 * ps)} height={fx(11 * ps)} rx={1.2 * ps} fill="none" stroke={MUTED} strokeWidth={0.25} opacity={enter(t, b.ming, 0.4) * (1 - up)} />
        {/* 0 … 1: the line probability lives on */}
        <g opacity={during(t, b.zeroOne - 0.2, b.many - 0.2)}>
          <line x1={64} x2={94} y1={33} y2={33} stroke={FG} strokeWidth={0.3} />
          <line x1={64} x2={64} y1={31.8} y2={34.2} stroke={FG} strokeWidth={0.3} />
          <line x1={94} x2={94} y1={31.8} y2={34.2} stroke={FG} strokeWidth={0.3} />
          <circle cx={lerp(64, 94, YUE_N / MING.total)} cy={33} r={0.9 + 0.5 * pulse(t, b.zeroOne + 0.6, 1.2)} fill={HIT_C} opacity={enter(t, b.zeroOne + 0.6, 0.4)} />
        </g>
      </Svg>
      <T x={50} y={12} size={2.6} color={MUTED} o={during(t, b.hook, b.asNum)}>
        一首五言绝句里
      </T>
      <T x={px} y={py} size={9 * ps} weight={600} o={enter(t, b.hook + 0.4, 0.4) * (1 - up)}>
        明
      </T>
      <T x={px + 11.5 * ps} y={py} size={6 * ps} weight={600} color={flick ? FAINT : MUTED} o={enter(t, b.ming, 0.4) * (1 - up)}>
        {flick ?? "？"}
      </T>
      <T x={50} y={40} size={3.2} weight={600} color={MUTED} o={during(t, b.unsure, b.asNum)}>
        说不准
      </T>
      {/* the heading, and what was counted */}
      <T x={right} y={9.5} size={2.8} weight={600} o={enter(t, b.asNum + 0.6, 0.4)}>
        「明」后面的字
      </T>
      <T x={right} y={14} size={2.4} color={MUTED} o={during(t, b.asNum + 0.8, b.divide)}>
        《全唐诗》电子语料里，按句式选出
      </T>
      <T x={right} y={17.5} size={2.4} color={MUTED} o={during(t, b.corpus, b.divide)} className="tabular">
        {CORPUS.poems} 首五言绝句
      </T>
      <T x={right} y={21} size={2.4} color={MUTED} o={during(t, b.sameLine, b.divide)}>
        同一句里，紧跟在「明」后面
      </T>
      <T x={right} y={25} size={3.4} weight={600} o={during(t, b.total, b.prob - 0.1)} className="tabular" scale={lerp(1.2, 1, spring(t, b.total))}>
        {MING.total} 处
      </T>
      <T x={right} y={30.5} size={3} weight={600} color={HIT_C} o={during(t, b.yue, b.prob - 0.1)} className="tabular">
        其中 {YUE_N} 处是「月」
      </T>
      <T x={right} y={39} size={4} weight={600} o={panelB} className="tabular" scale={lerp(1.2, 1, spring(t, b.p29))}>
        {YUE_N} ÷ {MING.total} ≈ <span style={{ color: HIT_C }}>{prob(YUE_N / MING.total)}</span>
      </T>
      <T x={right} y={45} size={2.4} color={MUTED} o={enter(t, b.estimate, 0.4) * panelB}>
        按这批诗来估：
      </T>
      <T x={right} y={49} size={2.6} o={enter(t, b.estimate + 0.3, 0.4) * panelB}>
        「明」后面接「月」的概率
      </T>
      {/* 概率: a number from 0 to 1 */}
      <Term x={right} y={17} word="概率" gloss="0 到 1 之间的一个数" color={HIT_C} o={during(t, b.prob, b.many - 0.2)} scale={lerp(1.15, 1, spring(t, b.prob))} />
      <T x={64} y={37} size={2.6} weight={600} className="tabular" o={during(t, b.zeroOne + 0.2, b.many - 0.2)}>
        0
      </T>
      <T x={94} y={37} size={2.6} weight={600} className="tabular" o={during(t, b.zeroOne + 0.2, b.many - 0.2)}>
        1
      </T>
      <T x={64} y={41} size={2.4} color={MUTED} o={during(t, b.zero, b.many - 0.2)}>
        抽不到
      </T>
      <T x={94} y={41} size={2.4} color={MUTED} anchor="end" o={during(t, b.one, b.many - 0.2)}>
        每次都抽到
      </T>
      <T x={79} y={46} size={2.4} color={MUTED} o={during(t, b.zeroOne, b.many - 0.2)}>
        随机抽字时
      </T>
      <T x={lerp(64, 94, YUE_N / MING.total)} y={29.5} size={2.6} weight={600} color={HIT_C} className="tabular" o={during(t, b.zeroOne + 0.6, b.many - 0.2)}>
        {prob(YUE_N / MING.total)}
      </T>
    </>
  )
}

// ── 2 分布和采样 ──────────────────────────────────────────────────────────────
function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.many - 0.5 || t > b.any + 1.6) return null
  const rowsO = during(t, b.many + 0.6, b.addUp + 0.3)
  const asProb = enter(t, b.distWord - 0.3, 0.5)
  const barO = enter(t, b.isOne + 0.1, 0.3)
  // chapter 3 takes the bar down into its stack
  const leave3 = move(t, b.any, 1.0, still)
  const barY = lerp(BAR_Y, SLOT3_Y[1], leave3)
  const barH = lerp(BAR_H, SLOT3_H, leave3)
  const out = 1 - enter(t, b.any - 0.3, 0.5)
  // the pointer: where the first draw lands, then the ten (the first of them is that same draw)
  const drops = TEN.map((u, i) => ({ u, c: TEN_C[i], at: drawAt(b, i) }))
  // from 「抽到两千个」 the number of draws grows from 10 to 2000, there by 「零点二八」
  const nDraws = t < b.many2000 ? 10 : Math.round(10 * Math.pow(200, still ? 1 : clamp01((t - b.many2000) / Math.max(0.6, b.p28 - b.many2000 - 0.25))))
  const shares = drawnShares("明", "next", Math.min(2000, nDraws))
  const drawBar = during(t, b.many2000 - 0.4, b.any - 0.3)
  const yueShare = shares.top[0]
  const top = BAR_Y - BAR_H / 2
  const bottom = BAR_Y + BAR_H / 2
  const first = { i: entryAt("明", "next", TEN[0]), from: MING.entries.slice(0, entryAt("明", "next", TEN[0])).reduce((a, e) => a + e.p, 0) }
  return (
    <>
      <Svg>
        {/* the rows' 0 … 1 axis, once they read as probabilities */}
        <g opacity={rowsO * asProb}>
          {[0, 0.25, 0.5].map((v) => (
            <line key={v} x1={bx(v)} x2={bx(v)} y1={7.8} y2={ROW_Y(ROWS.length - 1) + 2.4} stroke={BORDER} strokeWidth={v === 0 ? 0.25 : 0.15} />
          ))}
        </g>
        {/* the bar, whole: 0 to 1 */}
        <g opacity={barO}>
          <StackBar d={MING} y={barY} h={barH} o={1} hit={t < b.any + 0.6 ? "月" : undefined} dimOthers={lerp(0.22, 0.1, leave3)} />
        </g>
        <g opacity={during(t, b.isOne - 0.2, b.smallModel - 0.2)}>
          <path d={`M${bx(0)} ${bottom + 4.6} v1.2 H${bx(1)} v-1.2`} stroke={FG} strokeWidth={0.25} fill="none" />
        </g>
        {/* the first pointer lands in the lumped rest: outline the stretch of the character it came out as */}
        {first.i >= TOP_N && (
          <rect x={fx(bx(first.from))} y={fx(top)} width={fx(MING.entries[first.i].p * BL)} height={BAR_H} fill="none" stroke={FG} strokeWidth={0.3} opacity={during(t, b.draw + 0.2, b.ten - 0.1, 0.2, 0.3) * out} />
        )}
        {/* pointers */}
        {drops.map((d, i) => {
          if (t < d.at) return null
          const fall = still ? 1 : clamp01((t - d.at) / 0.28)
          const o = (i === 0 ? during(t, d.at, b.ten - 0.1, 0.1, 0.2) : during(t, d.at, b.many2000 - 0.3, 0.1, 0.3)) * out
          const x = bx(d.u)
          const y = lerp(10.5, top - 0.3, easeInOut(fall))
          return (
            <g key={i} opacity={o}>
              <line x1={x} x2={x} y1={y - 4} y2={y - 1.6} stroke={FG} strokeWidth={0.3} />
              <path d={`M${fx(x)} ${fx(y)}l-1 -1.8h2z`} fill={FG} />
            </g>
          )
        })}
        {/* the draws' shares, as a bar under it */}
        <g opacity={drawBar}>
          {(() => {
            let a = 0
            const parts = [...shares.top, shares.other]
            return parts.map((p, i) => {
              const x = bx(a)
              a += p
              return <rect key={i} x={fx(x)} y={fx(DRAW_Y - 2)} width={fx(p * BL)} height={4} fill={i === 0 ? DRAW_C : i === parts.length - 1 ? FAINT : MUTED} opacity={i === 0 ? 0.9 : 0.3} stroke="var(--background)" strokeWidth={0.15} />
            })
          })()}
          {/* where the probability's 「月」 ends, marked on the draws' bar */}
          <line x1={bx(MING.entries[0].p)} x2={bx(MING.entries[0].p)} y1={DRAW_Y - 3.4} y2={DRAW_Y + 2.6} stroke={HIT_C} strokeWidth={0.3} />
        </g>
      </Svg>
      {/* the rows' labels and values */}
      {ROWS.map((r, i) => (
        <React.Fragment key={r.c}>
          <T x={9.5} y={ROW_Y(i)} size={i === ROWS.length - 1 ? 2.4 : 2.8} weight={600} anchor="end" color={r.c === "月" ? HIT_C : i === ROWS.length - 1 ? MUTED : FG} o={rowsO} scale={1 + 0.25 * (["年", "镜", "日"].includes(r.c) ? pulse(t, b.others + 0.2, 1) : 0)}>
            {r.c}
          </T>
          <T x={bx(r.p) + 1.2} y={ROW_Y(i)} size={2.4} anchor="start" color={MUTED} o={rowsO * (1 - asProb)} className="tabular">
            {r.n}
          </T>
          <T x={bx(r.p) + 1.2} y={ROW_Y(i)} size={2.4} anchor="start" color={r.c === "月" ? HIT_C : MUTED} o={rowsO * asProb} className="tabular">
            {prob(r.p)}
            {i === ROWS.length - 1 ? `（${MING_SHOWN.other.kinds} 种字）` : ""}
          </T>
        </React.Fragment>
      ))}
      <T x={94} y={9} size={2.6} anchor="end" o={during(t, b.kinds - 0.1, b.addUp + 0.3)} className="tabular">
        「明」后面：一共 <span style={{ fontWeight: 600 }}>{MING.entries.length}</span> 种字
      </T>
      {[0, 0.25, 0.5].map((v) => (
        <T key={v} x={bx(v)} y={6.4} size={2.4} color={MUTED} o={rowsO * asProb} className="tabular">
          {String(v)}
        </T>
      ))}
      <Term x={76} y={30} word="分布" gloss="每一种可能，和它的概率" o={during(t, b.distWord, b.addUp)} scale={lerp(1.15, 1, spring(t, b.distWord))} />
      {/* the bar, labels */}
      <StackLabels d={MING} y={bottom + 2.2} o={barO * during(t, b.isOne, b.ten - 0.2)} hit="月" />
      <T x={bx(0)} y={top - 2.4} size={2.4} color={MUTED} className="tabular" o={during(t, b.isOne, b.draw - 0.2)}>
        0
      </T>
      <T x={bx(1)} y={top - 2.4} size={2.4} color={MUTED} className="tabular" o={during(t, b.isOne, b.draw - 0.2)}>
        1
      </T>
      <T x={50} y={bottom + 10} size={3.2} weight={600} o={during(t, b.isOne, b.smallModel - 0.2)} scale={lerp(1.2, 1, spring(t, b.isOne))}>
        所有的概率加起来 = 1
      </T>
      <T x={50} y={bottom + 15.5} size={2.6} color={MUTED} o={during(t, b.always, b.smallModel - 0.2)}>
        这 {MING.total} 处，每处恰好接一个字
      </T>
      <T x={50} y={bottom + 20} size={2.4} color={FAINT} o={during(t, b.always + 0.4, b.smallModel - 0.2)} className="tabular">
        条上的小数是四舍五入的；按次数算，{MING.total} ÷ {MING.total} = 1
      </T>
      <T x={50} y={10} size={2.8} o={during(t, b.smallModel, b.draw - 0.2)}>
        这门课的小模型接下一个字时，给的也是一个分布
      </T>
      <FlowRow t={t} b={b} y={bottom + 13} />
      <T x={50} y={bottom + 21.5} size={2.4} color={MUTED} o={during(t, b.vocab + 0.4, b.draw - 0.2)}>
        上面画的还是统计出来的「明」后面的字，不是小模型给的
      </T>
      <Term x={50} y={bottom + 18} word="采样" gloss="按分布随机抽一个" o={during(t, b.sampleWord, b.ten - 0.2)} size={4} scale={lerp(1.15, 1, spring(t, b.sampleWord))} />
      {/* what came out: the first draw under its pointer, then all ten in a row */}
      <T x={bx(TEN[0])} y={bottom + 6.4} size={3.4} weight={600} color={TEN_C[0] === "月" ? HIT_C : FG} o={during(t, b.draw + 0.3, b.ten - 0.1, 0.4, 0.2)} scale={lerp(1.3, 1, spring(t, b.draw + 0.3))}>
        {TEN_C[0]}
      </T>
      <T x={bx(MING.entries[0].p / 2) + 3} y={top - 2.4} size={2.4} color={HIT_C} o={during(t, b.easier, b.ten - 0.2)}>
        单个字里，「月」最宽：最容易抽到
      </T>
      <T x={50} y={bottom + 11} size={2.6} color={MUTED} o={during(t, b.notAlways, b.ten - 0.2)}>
        这一次，第一下抽到的是「{TEN_C[0]}」
      </T>
      {TEN_C.map((c, i) => {
        const at = i === 0 ? b.ten : drawAt(b, i) + 0.28
        return (
          <T key={i} x={20 + i * 5.6} y={bottom + 6} size={3.2} weight={600} color={c === "月" ? HIT_C : FG} o={during(t, at, b.any - 0.3, 0.2)} scale={lerp(1.3, 1, spring(t, at))}>
            {c}
          </T>
        )
      })}
      <T x={84} y={bottom + 6} size={2.8} weight={600} color={HIT_C} className="tabular" o={during(t, Math.max(b.two - 0.1, tenDone(b)), b.any - 0.3)}>
        「月」{FILM_NUMBERS.tenYue} / {TEN.length}
      </T>
      <T x={bx(1)} y={DRAW_Y - 4.4} size={2.4} anchor="end" color={DRAW_C} className="tabular" o={drawBar}>
        抽 {Math.min(2000, nDraws)} 次，抽到各个字的比例
      </T>
      <T x={BX0} y={top - 2.4} size={2.4} anchor="start" color={HIT_C} o={during(t, b.many2000 - 0.4, b.any - 0.3)}>
        统计出来的概率
      </T>
      <T x={bx(yueShare) - 0.6} y={DRAW_Y + 4.6} size={2.8} weight={600} anchor="end" color={DRAW_C} className="tabular" o={during(t, b.p28 - 0.2, b.any - 0.3)}>
        {prob(yueShare)}
      </T>
      <T x={bx(MING.entries[0].p) + 1} y={top - 2.4} size={2.8} weight={600} anchor="start" color={HIT_C} className="tabular" o={during(t, b.p28, b.any - 0.3)}>
        {prob(MING.entries[0].p)}
      </T>
      <T x={50} y={51} size={2.8} o={during(t, b.closer - 0.3, b.any - 0.3)}>
        一般来说，独立地抽，抽得越多，比例越接近概率
      </T>
    </>
  )
}

/** 「小模型接下一个字时」: 前文 → 小模型 → 字表里每个字一个概率. */
function FlowRow({ t, b, y }: { t: number; b: Beats; y: number }) {
  const boxes = [
    { x: 24, w: 18, text: "前文 …「明」", at: b.smallModel + 0.2 },
    { x: 50, w: 14, text: "小模型", at: b.smallModel + 0.6 },
    { x: 76, w: 30, text: "字表里每个字一个概率", at: b.vocab - 0.1 },
  ]
  const out = 1 - enter(t, b.draw - 0.2, 0.4)
  return (
    <>
      <Svg>
        {boxes.map((bx_, i) => (
          <g key={i} opacity={enter(t, bx_.at, 0.4) * out}>
            <rect x={bx_.x - bx_.w / 2} y={y - 2.6} width={bx_.w} height={5.2} rx={0.8} fill="none" stroke={i === 2 ? HIT_C : MUTED} strokeWidth={0.22} />
            {i > 0 && <path d={`M${fx(boxes[i - 1].x + boxes[i - 1].w / 2 + 0.8)} ${y}H${fx(bx_.x - bx_.w / 2 - 1.4)}l-1.1 -0.8v1.6l1.1 -0.8`} stroke={MUTED} strokeWidth={0.22} fill={MUTED} />}
          </g>
        ))}
      </Svg>
      {boxes.map((bx_, i) => (
        <T key={i} x={bx_.x} y={y} size={2.6} weight={i === 1 ? 600 : 400} color={i === 2 ? HIT_C : FG} o={enter(t, bx_.at, 0.4) * out}>
          {bx_.text}
        </T>
      ))}
    </>
  )
}

// ── 3 条件概率与独立 ──────────────────────────────────────────────────────────
const SLOT3_Y = [13, 25.5, 38]
const SLOT3_H = 5
function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.any - 0.3 || t > b.flip + 0.8) return null
  const out = 1 - enter(t, b.indep - 0.3, 0.5)
  const anyO = enter(t, b.inPoems + 0.4, 0.5) * out
  const mingO = enter(t, b.any + 0.6, 0.4)
  const mingLit = enter(t, b.knowMing, 0.4)
  const chunO = enter(t, b.chun, 0.5) * out
  // 独立: the 「明」 bar twice; 相乘: the two become a square's sides
  const twoO = during(t, b.indep + 0.7, b.flip - 0.2)
  const sq = move(t, b.together - 0.3, 1.3, still)
  const S = { x: 24, y: 11, s: 38 }
  const pY = YUE_N / MING.total
  const up = move(t, b.indep - 0.2, 0.9, still)
  const mingY = lerp(SLOT3_Y[1], 15, up)
  const H = SLOT3_H
  const condO = during(t, b.condWord, b.indep - 0.3)
  return (
    <>
      <Svg>
        {/* no character before: 「月」 a sliver of all the pairs */}
        <g opacity={anyO}>
          <rect x={bx(0)} y={SLOT3_Y[0] - H / 2} width={fx(BL)} height={H} fill={MUTED} opacity={0.22} />
          <rect x={bx(0)} y={SLOT3_Y[0] - H / 2} width={fx(Math.max(0.4, YUE_ANY.p * BL))} height={H} fill={HIT_C} />
          <circle cx={bx(0) + 0.3} cy={SLOT3_Y[0]} r={3.4} fill="none" stroke={HIT_C} strokeWidth={0.3} opacity={pulse(t, b.p006, 1.4)} />
        </g>
        {/* after 「明」: the bar chapter 2 left, at the second slot (chapter 2 draws it until it has moved) */}
        {t > b.any + 1 && t < b.together + 1.4 && (
          <g opacity={mingO * (1 - sq)}>
            <StackBar d={MING} y={mingY} h={H} o={1} hit={mingLit > 0.5 || t > b.indep - 0.3 ? "月" : undefined} dimOthers={0.1 + 0.12 * mingLit} />
          </g>
        )}
        <g opacity={chunO}>
          <StackBar d={CHUN} y={SLOT3_Y[2]} h={H} o={1} hit={t > b.feng - 0.2 ? "风" : undefined} />
        </g>
        {/* the second draw: the same bar again */}
        <g opacity={twoO * (1 - sq)}>
          <StackBar d={MING} y={30} h={H} o={1} hit="月" />
        </g>
        {/* the square: first draw across the top, second down the left, 「月」 × 「月」 in the corner */}
        <g opacity={during(t, b.together - 0.3, b.flip - 0.2)}>
          {(() => {
            const parts = [...MING_SHOWN.top.map((e) => e.p), MING_SHOWN.other.p]
            let a = 0
            return parts.map((p, i) => {
              const s0 = a
              a += p
              const c = i === 0 ? HIT_C : i === parts.length - 1 ? FAINT : MUTED
              const op = i === 0 ? 0.9 : 0.3
              return (
                <g key={i}>
                  {/* the top edge, from the first bar */}
                  <rect x={fx(lerp(bx(s0), S.x + s0 * S.s, sq))} y={fx(lerp(15 - H / 2, S.y - 2.6, sq))} width={fx(lerp(p * BL, p * S.s, sq))} height={fx(lerp(H, 2, sq))} fill={c} opacity={op} stroke="var(--background)" strokeWidth={0.12} />
                  {/* the left edge, from the second bar */}
                  <rect x={fx(lerp(bx(s0), S.x - 2.6, sq))} y={fx(lerp(30 - H / 2, S.y + s0 * S.s, sq))} width={fx(lerp(p * BL, 2, sq))} height={fx(lerp(H, p * S.s, sq))} fill={c} opacity={op} stroke="var(--background)" strokeWidth={0.12} />
                </g>
              )
            })
          })()}
          <g opacity={enter(t, b.together + 0.9, 0.5)}>
            <rect x={S.x} y={S.y} width={S.s} height={S.s} fill="none" stroke={FG} strokeWidth={0.2} />
            <line x1={S.x + pY * S.s} x2={S.x + pY * S.s} y1={S.y} y2={S.y + S.s} stroke={MUTED} strokeWidth={0.15} strokeDasharray="0.6 0.5" />
            <line x1={S.x} x2={S.x + S.s} y1={S.y + pY * S.s} y2={S.y + pY * S.s} stroke={MUTED} strokeWidth={0.15} strokeDasharray="0.6 0.5" />
            <rect x={S.x} y={S.y} width={fx(pY * S.s)} height={fx(pY * S.s)} fill={HIT_C} opacity={0.75 + 0.2 * pulse(t, b.times, 1.2)} />
          </g>
        </g>
      </Svg>
      <T x={BX0} y={SLOT3_Y[0] - 4.6} size={2.8} anchor="start" o={anyO}>
        这批诗里，不看前一个字：后一个字是「月」 <span className="tabular" style={{ color: HIT_C, fontWeight: 600 }}>{prob(YUE_ANY.p)}</span>
      </T>
      <T x={BX0} y={SLOT3_Y[1] - 4.6} size={2.8} anchor="start" o={enter(t, b.knowMing, 0.4) * out}>
        前一个字是「明」：「月」 <span className="tabular" style={{ color: HIT_C, fontWeight: 600 }}>{prob(YUE_N / MING.total)}</span>
      </T>
      <T x={BX0} y={SLOT3_Y[2] - 4.6} size={2.8} anchor="start" o={chunO}>
        前一个字是「春」：
        <span style={{ opacity: enter(t, b.feng - 0.2, 0.3) }}>
          最常见的是「{CHUN.entries[0].c}」 <span className="tabular" style={{ color: HIT_C, fontWeight: 600 }}>{prob(CHUN.entries[0].p)}</span>
        </span>
      </T>
      <Term x={50} y={47} word="条件概率" size={4} o={condO} scale={lerp(1.15, 1, spring(t, b.condWord))} />
      <T x={50} y={51.5} size={2.6} color={MUTED} o={condO * (1 - enter(t, b.modelCond - 0.3, 0.3))}>
        知道一件事，再看另一件事的概率
      </T>
      <T x={50} y={51.5} size={2.4} o={condO * enter(t, b.modelCond - 0.3, 0.3)}>
        上面三条是统计出来的；小模型给的分布，也是看了前文的条件概率
      </T>
      {/* 独立 */}
      <T x={BX0} y={10.4} size={2.8} anchor="start" o={twoO * (1 - enter(t, b.together - 0.7, 0.35))}>
        第一次抽
      </T>
      <T x={BX0} y={25.4} size={2.8} anchor="start" o={twoO * (1 - enter(t, b.together - 0.7, 0.35))}>
        第二次抽：不管第一次抽到什么，分布都一样
      </T>
      <Term x={50} y={42} word="独立" gloss="知道一件事，另一件的概率不变" size={4} o={during(t, b.indepWord, b.together - 0.3)} scale={lerp(1.15, 1, spring(t, b.indepWord))} />
      <T x={S.x + S.s / 2} y={S.y - 5.2} size={2.6} color={MUTED} o={enter(t, b.together + 0.9, 0.5) * during(t, b.together, b.flip - 0.2)}>
        第一次
      </T>
      <T x={S.x - 4.4} y={S.y + 3} size={2.6} anchor="end" color={MUTED} o={enter(t, b.together + 0.9, 0.5) * during(t, b.together, b.flip - 0.2)}>
        第二次
      </T>
      <T x={64} y={20} size={2.8} anchor="start" o={during(t, b.together + 1.2, b.flip - 0.2)}>
        两次都是「月」：
      </T>
      <T x={64} y={26} size={3.2} weight={600} anchor="start" className="tabular" o={during(t, b.times - 0.2, b.flip - 0.2)} scale={lerp(1.1, 1, spring(t, b.times))}>
        {prob(pY)} × {prob(pY)} ≈ <span style={{ color: HIT_C }}>{prob(pY * pY)}</span>
      </T>
      <T x={64} y={32} size={2.6} anchor="start" color={MUTED} o={during(t, b.times + 0.5, b.flip - 0.2)}>
        整个方块是 1
      </T>
    </>
  )
}

// ── 4 似然与最大似然 ──────────────────────────────────────────────────────────
const C4 = { x0: 12.5, pitch: 8.4, y1: 10, y2: 20.5, size: 5.4 }
const c4xy = (i: number) => [C4.x0 + (i % 10) * C4.pitch, i < 10 ? C4.y1 : C4.y2] as const
/** The curve's box in chapter 4 (knob 0 … 1 across, likelihood 0 … its peak up), and in the closing card. */
const CV = { x0: 12, x1: 88, y0: 46, y1: 36 }
const MINI = { x0: 56, x1: 92, y0: 40, y1: 25 }
type Box = typeof CV
const boxAt = (t: number, b: Beats, still: boolean): Box => {
  const k = move(t, b.todo1 - 0.2, 1.2, still)
  return { x0: lerp(CV.x0, MINI.x0, k), x1: lerp(CV.x1, MINI.x1, k), y0: lerp(CV.y0, MINI.y0, k), y1: lerp(CV.y1, MINI.y1, k) }
}
/** The knob's marks: the ends, and the two positions the film reads. */
const TICKS = [0, FILM_Q0, Q_PEAK, 1]
const rel = (q: number) => {
  const l = log10Likelihood(q, FILM_N)
  return l === -Infinity ? 0 : 10 ** (l - LIK_BEST.log10)
}
function curvePath(box: Box, upto: number) {
  const n = Math.max(1, Math.round(200 * upto))
  return Array.from({ length: n + 1 }, (_, i) => {
    const q = Math.min(upto, i / 200)
    return `${i ? "L" : "M"}${fx(lerp(box.x0, box.x1, q))} ${fx(lerp(box.y0, box.y1, rel(q)))}`
  }).join("")
}

/** The knob's track, the knob and the likelihood curve: from 「一个旋钮」 to the end, shrinking into the closing card. */
function Curve({ t, b, still }: StageProps) {
  if (t < b.knobWord - 0.5) return null
  const box = boxAt(t, b, still)
  const X = (q: number) => lerp(box.x0, box.x1, q)
  const Y = (r: number) => lerp(box.y0, box.y1, r)
  const q = knobAt(t, b, still)
  const o = enter(t, b.knobWord - 0.4, 0.4)
  const drawn = curveDrawn(t, b, still)
  const curveO = enter(t, b.withKnob + 0.3, 0.3)
  const ticks = 1 - enter(t, b.todo1 - 0.3, 0.4)
  const shareO = during(t, b.share - 0.3, b.opening - 0.3)
  // while the opening's 56 ÷ 195 is back, this curve (the first twenty) stays faint so it is not read as that batch's
  const dim = 1 - 0.75 * during(t, b.opening - 0.3, b.todo1 - 0.3, 0.4, 0.4)
  return (
    <>
      <Svg>
        <g opacity={o * dim}>
          <line x1={box.x0} x2={box.x1} y1={box.y0} y2={box.y0} stroke={FG} strokeWidth={0.3} />
          {TICKS.map((v) => (
            <line key={v} x1={X(v)} x2={X(v)} y1={box.y0} y2={box.y0 + 1} stroke={FG} strokeWidth={0.25} opacity={ticks} />
          ))}
          <path d={curvePath(box, drawn)} fill="none" stroke={LIK_C} strokeWidth={0.45} opacity={curveO} />
          <line x1={X(Q_PEAK)} x2={X(Q_PEAK)} y1={Y(1)} y2={box.y0} stroke={LIK_C} strokeWidth={0.2} strokeDasharray="0.7 0.5" opacity={shareO} />
          <circle cx={X(Q_PEAK)} cy={Y(1)} r={1.6} fill="none" stroke={LIK_C} strokeWidth={0.3} opacity={pulse(t, b.peak, 1.3) + pulse(t, b.where, 1.2)} />
          <line x1={X(q)} x2={X(q)} y1={box.y0} y2={Y(rel(q) * curveO)} stroke={KNOB_C} strokeWidth={0.35} opacity={curveO} />
          <circle cx={X(q)} cy={box.y0} r={1.1} fill={KNOB_C} />
          <circle cx={X(q)} cy={Y(rel(q))} r={0.8} fill={KNOB_C} opacity={curveO} />
        </g>
      </Svg>
      {TICKS.map((v) => (
        <T key={v} x={X(v)} y={box.y0 + 3} size={2.4} color={MUTED} className="tabular" o={o * ticks * dim}>
          {String(v)}
        </T>
      ))}
      <T x={(box.x0 + box.x1) / 2} y={box.y0 + 6.2} size={2.4} color={MUTED} o={during(t, b.withKnob - 0.2, b.todo1 - 0.3) * dim}>
        横轴：旋钮　纵轴：这 {FILM_N} 处的似然
      </T>
      <T x={box.x1} y={box.y0 - 2.4} size={2.6} anchor="end" color={KNOB_C} o={during(t, b.knobWord - 0.4, b.withKnob)}>
        旋钮：给「月」的概率 <span className="tabular">{knob(q)}</span>
      </T>
    </>
  )
}

function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.flip - 0.3 || t > b.todo1 + 0.5) return null
  const q = knobAt(t, b, still)
  const cellsO = during(t, b.dataHere - 0.3, b.opening - 0.2)
  const lit = enter(t, b.six, 0.4)
  const facO = during(t, b.timesKnob - 0.2, b.opening - 0.2)
  const facRest = enter(t, b.timesRest - 0.2, 0.4)
  const splitO = during(t, b.knobWord - 0.2, b.six - 0.2)
  const formulaO = during(t, b.twentyNums - 0.2, b.opening - 0.2)
  // the figures are worked from the knob as it is written (two decimals), so the product on screen is its own
  const qd = Math.round(q * 100) / 100
  const L = log10Likelihood(qd, FILM_N)
  const X = (v: number) => lerp(CV.x0, CV.x1, v)
  const Y = (r: number) => lerp(CV.y0, CV.y1, r)
  const k = LIK_BEST.k
  const miss = FILM_N - k
  const late = 1 - enter(t, b.todo1 - 0.3, 0.4)
  return (
    <>
      <Svg>
        {/* the twenty cells */}
        <g opacity={cellsO}>
          {FILM_OBS.map((c, i) => {
            const [x, y] = c4xy(i)
            const yue = c === "月"
            const o = enter(t, b.dataHere - 0.3 + i * 0.05, 0.3)
            return <rect key={i} x={fx(x - C4.size / 2)} y={fx(y - C4.size / 2)} width={C4.size} height={C4.size} rx={0.6} fill={yue ? HIT_C : "none"} fillOpacity={yue ? 0.85 * lit : 0} stroke={yue && lit > 0.5 ? HIT_C : BORDER} strokeWidth={0.2} opacity={o} />
          })}
        </g>
        {/* the split the knob sets: 「月」 q, the rest 1 − q */}
        <g opacity={splitO}>
          <rect x={X(0)} y={28} width={fx(q * (CV.x1 - CV.x0))} height={4} fill={HIT_C} opacity={0.85} />
          <rect x={fx(X(q))} y={28} width={fx((1 - q) * (CV.x1 - CV.x0))} height={4} fill={MUTED} opacity={0.3} />
        </g>
      </Svg>
      {FILM_OBS.map((c, i) => {
        const [x, y] = c4xy(i)
        const yue = c === "月"
        const o = enter(t, b.dataHere - 0.3 + i * 0.05, 0.3) * cellsO
        return (
          <React.Fragment key={i}>
            <T x={x} y={y + 0.1} size={3} weight={yue ? 600 : 400} color={yue && lit > 0.5 ? "var(--background)" : MUTED} o={o}>
              {c}
            </T>
            <T x={x} y={y + 4.6} size={2.4} color={yue ? HIT_C : MUTED} className="tabular" o={facO * (yue ? 1 : facRest)}>
              {knob(factor(q, c))}
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={32} size={3} weight={600} o={during(t, b.flip, b.howSet - 0.4)}>
        换个问法：这串数据固定不动
      </T>
      <T x={50} y={34} size={3} weight={600} o={during(t, b.howSet - 0.2, b.simplest - 0.2)}>
        模型该怎么定？
      </T>
      <T x={50} y={34} size={2.8} o={during(t, b.simplest, b.knobWord - 0.4)}>
        最简单的模型：只管「明」后面是不是「月」
      </T>
      {/* the split, in words */}
      <T x={X(q / 2)} y={25.5} size={2.6} color={HIT_C} o={splitO} className="tabular">
        「月」{knob(q)}
      </T>
      <T x={X((1 + q) / 2)} y={25.5} size={2.6} color={MUTED} o={splitO} className="tabular">
        不是「月」：1 − 旋钮 = {knob(1 - q)}
      </T>
      {/* the data, counted */}
      <T x={50} y={30} size={3} o={during(t, b.six, b.twentyNums - 0.2)} className="tabular">
        最前面 {FILM_N} 处：<span style={{ color: HIT_C, fontWeight: 600 }}>{k} 处「月」</span>，{miss} 处别的字
      </T>
      {/* the product */}
      <T x={50} y={30} size={3} o={formulaO} className="tabular">
        <span style={{ opacity: enter(t, b.assume - 0.1, 0.3) }}>这串结果，假定互相独立：</span>
        {knob(qd)}
        {sup(k)} × {knob(1 - qd)}
        {sup(miss)} {L === -Infinity ? "=" : "≈"} <span style={{ color: LIK_C, fontWeight: 600 }}>{sci(L)}</span>
      </T>
      <Term x={76} y={37} word="似然" gloss="随旋钮变的这个乘积" size={3.8} color={LIK_C} o={during(t, b.likWord, b.pick - 0.2)} scale={lerp(1.15, 1, spring(t, b.likWord))} />
      <T x={X(q) + 1.6} y={Y(rel(q)) - 1.4} size={2.8} weight={600} anchor="start" color={LIK_C} className="tabular" o={during(t, b.q05 - 0.2, b.pick - 0.2)}>
        {sci(L)}
      </T>
      <T x={X(Q_PEAK) - 1.6} y={Y(1) - 1.4} size={2.8} weight={600} anchor="end" color={LIK_C} o={during(t, b.peak, b.opening - 0.3)}>
        最高点
      </T>
      <Term x={76} y={37} word="最大似然" gloss="选让似然最大的旋钮" size={3.6} color={LIK_C} o={during(t, b.mleWord, b.opening - 0.2)} scale={lerp(1.15, 1, spring(t, b.mleWord))} />
      <T x={76} y={44.2} size={2.6} className="tabular" o={during(t, b.share - 0.3, b.opening - 0.3)}>
        统计出来的比例：{k} ÷ {FILM_N} = <span style={{ fontWeight: 600 }}>{knob(Q_PEAK)}</span>
      </T>
      {/* back to the opening, and on to training */}
      <T x={50} y={11} size={3} o={during(t, b.opening, b.todo1 - 0.3) * late} className="tabular">
        开头：<span style={{ color: HIT_C, fontWeight: 600 }}>{YUE_N} ÷ {MING.total} ≈ {prob(YUE_N / MING.total)}</span>
      </T>
      <T x={50} y={16} size={2.6} o={during(t, b.answer - 0.3, b.todo1 - 0.3)} className="tabular">
        只靠计数的模型里，用全部 {MING.total} 处，最大似然给出的正是它
      </T>
      <T x={50} y={23} size={3} weight={600} o={during(t, b.later, b.todo1 - 0.3)}>
        训练小模型：
      </T>
      <T x={50} y={27.5} size={2.8} o={during(t, b.asBig - 0.6, b.todo1 - 0.3)}>
        看着前文，让训练文字里实际接上的字，概率尽量大
      </T>
    </>
  )
}

// ── 5 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterFive({ t, b }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const one = enter(t, b.labs, 0.5)
  const two = enter(t, b.lab2 - 0.2, 0.4)
  const n = Math.round(10 * Math.pow(200, clamp01((t - b.dragDraws) / 2)))
  const s = drawnShares("明", "next", n)
  let a = 0
  return (
    <>
      <Svg>
        {/* experiment 1: the 「明」 bar and an orange bar of draws under it */}
        <g opacity={one}>
          <StackBar d={MING} y={29} h={4.4} o={1} hit="月" x0={6} len={40} />
          {[...s.top, s.other].map((p, i) => {
            const x = 6 + a * 40
            a += p
            return <rect key={i} x={fx(x)} y={fx(33.6)} width={fx(p * 40)} height={3} fill={i === 0 ? DRAW_C : MUTED} opacity={i === 0 ? 0.9 : 0.3} stroke="var(--background)" strokeWidth={0.12} />
          })}
        </g>
      </Svg>
      <T x={50} y={50} size={2.8} color={MUTED} o={during(t, b.labs - 0.1, b.lab1 + 0.4)}>
        下面有两个实验
      </T>
      <T x={5} y={10} size={2.8} anchor="start" weight={600} o={enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={8.6} y={15} size={2.6} anchor="start" o={enter(t, b.pick1 - 0.1, 0.4)}>
        挑一个字，选看哪一边
      </T>
      <T x={8.6} y={19.5} size={2.6} anchor="start" o={enter(t, b.dragDraws - 0.1, 0.4)}>
        拖「抽几次」：<span style={{ color: DRAW_C }}>抽到的比例</span>离<span style={{ color: HIT_C }}>概率</span>多近
      </T>
      <T x={6} y={40} size={2.4} anchor="start" color={DRAW_C} className="tabular" o={enter(t, b.dragDraws, 0.4)}>
        抽 {n} 次
      </T>
      <T x={52} y={10} size={2.8} anchor="start" weight={600} o={two}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={55.6} y={15} size={2.6} anchor="start" o={enter(t, b.findPeak - 0.1, 0.4)}>
        先拧旋钮，找到最高点
      </T>
      <T x={55.6} y={19.5} size={2.6} anchor="start" o={enter(t, b.more - 0.1, 0.4)}>
        再拖第二个滑条，多看些「明」
      </T>
      <T x={50} y={48} size={3} weight={600} o={enter(t, b.where - 0.2, 0.4)}>
        盯住：<span style={{ color: LIK_C }}>最高点在哪</span>
        <span style={{ opacity: enter(t, b.howHigh - 0.1, 0.4) }}>，有多高</span>
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "概率与分布",
  audio,
  timing,
  // the rows of the distribution, read as probabilities, with 分布 on screen
  poster: timing.beats.distWord + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function ProbabilityFilm() {
  return <LessonFilm film={film} />
}
