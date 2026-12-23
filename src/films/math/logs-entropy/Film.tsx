import * as React from "react"
import { Cloud, CloudRain, Snowflake, Sun, type LucideIcon } from "lucide-react"
import { trace } from "@/lab/colors"
import { BOTH_C, LAB_TITLE as LAB1, P1_C, P2_C } from "@/widgets/math/BitsLab"
import { LAB_TITLE as LAB2, WEATHER_C } from "@/widgets/math/ForecastLab"
import { COINS, FORECASTS, HUNDRED, P1_START, P2_START, RECORD_SHARE, SKY, WEATHERS, bits, both, crossEntropy, entropy, fBits2, fPct, uniform, zerosAfterPoint, type Dist, type Weather } from "@/widgets/math/entropy"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 对数、信息量与交叉熵, six chapters. Two pictures carry the film. A ruler, marked in
 * halvings (bits) along the bottom and in probabilities along the top, carries chapters 1–3; a column chart, height
 * in bits, carries chapters 4–6 and is the second experiment's own chart. The ruler turns into the chart: the two
 * surprise bars of chapters 1 and 3 swing up into the blocks of chapter 4.
 *
 * 1 意外有多大
 *   a forecast card: one bar, 90% sun, 10% rain (the bar is probability 1) → 真晴了: a sun row with a tiny bar, 下雨:
 *   a rain row with a long one (both drawn to the scale chapter 3 will name: these are 0.15 and 3.32 bits, no numbers
 *   yet) → right: 有多意外 = ？ → the three wishes, one by one (0 / larger / add up).
 * 2 对数：数折半的次数         carried by the card's bar, which turns grey: probability 1
 *   coins come in on the right: one, two, three; the blue part of the bar halves each time (1/2, 1/4, 1/8), the
 *   products written beside them → 概率相乘 / 要的是相加 → the ruler fades in under the bar: halvings 0…4, the
 *   probabilities above its ticks; the bar is reset to 1 and halved again, a dashed line from its end down to the
 *   ruler, the marker stepping one tick per halving → the bar goes; 甲 (1 tick) and 乙 (2 ticks) laid end to end,
 *   都发生 3 ticks: the probabilities multiply, the ticks add (the first experiment's picture and colours) → 对数
 *   (Term): 1/8 → 8, 2³ = 8, log₂ 8 = 3 → the bars go; the ruler zooms out to 100, the marker runs to the end, the
 *   hundred-heads probability written out with its 30 zeros.
 * 3 信息量：单位是比特          carried by the ruler, which zooms back, the marker coming back to 1/8 (3)
 *   信息量 (Term), the formula log₂(1 ÷ 概率), the ruler's unit turns from 折半的次数 to 比特 → the bars: heads 1,
 *   sun 0.15, rain 3.32: chapter 1's two bars, now with their numbers → a sure thing: 0; an arrow along the ruler
 *   off the edge: 没有上限.
 * 4 熵：平均有多意外            carried by the sun and rain bars, which swing up into blocks as wide as their
 *   probabilities (90%, 10%) on a bits axis
 *   0.9 × 0.15 + 0.1 × 3.32 ≈ 0.47, the average line → 熵 (Term) → the blocks re-shape: half and half (1), four
 *   alike (2), always sun (0), the line following and its number shown only once it settles → the four values in a
 *   column on the right → as the meaning is said, the blocks go back to four alike (largest), then always sun (0).
 * 5 交叉熵：给猜测打分          carried by the chart's axis
 *   the forecast card, large, with question marks → it moves aside as the record's 20 days come in as big icons
 *   (9 sun, 5 cloud, 6 rain) → the icons settle under the axis, one per column; the card: 1/4, 1/2, 1/4 → the
 *   columns rise: cloud 1, sun and rain 2; the average 1.75, worked out → 交叉熵 (Term) → the card turns to the
 *   record's shares as the columns move: sun drops, rain grows, the average falls to 1.54 onto the dashed
 *   entropy line → 下限 → the card gives rain 0 as the rain columns shoot off the top and the average goes to ∞
 *   → the chart dims; later lessons, 奈特 (Term).
 * 6 接下来动手做什么            carried by the chart's place: the right half, first the first experiment's three bars (甲, 乙
 *   joined on, both), then the chart, back at the film's forecaster
 *   the closing card: the two experiments by their titles, the three goals, what to watch (the columns, the line).
 *
 * Every number on screen comes from @/widgets/math/entropy, the experiments' own functions; film.test.ts checks the
 * ones the narration says. Times come only from beats (b.*). The prediction before the second experiment (a forecast
 * of 90% sun against a third each) is not on screen: neither forecast is shown, nor the third-each score.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const SUN_C = WEATHER_C.sun
const CLOUD_C = WEATHER_C.cloud
const RAIN_C = WEATHER_C.rain
const SNOW_C = trace.weights
const HEADS_C = trace.data
const FLOOR_C = trace.good
const INF_C = trace.error

// ── the numbers: all computed ────────────────────────────────────────────────
const SUN_BITS = bits(SKY[0])
const RAIN_BITS = bits(SKY[1])
const SKY_H = entropy(SKY)
const FILM_Q = FORECASTS.film
/** The film's own example record (9 sunny, 5 cloudy, 6 rainy days), deliberately not the lab's 12 : 5 : 3 so the film never hands over the second goal's answer. */
const FILM_RECORD: Record<Weather, number> = { sun: 9, cloud: 5, rain: 6 }
const FILM_DAYS_N = WEATHERS.reduce((s, w) => s + FILM_RECORD[w], 0)
const FILM_DAYS: readonly number[] = WEATHERS.flatMap((w, i) => Array.from({ length: FILM_RECORD[w] }, () => i))
const FILM_SHARE: Dist = WEATHERS.map((w) => FILM_RECORD[w] / FILM_DAYS_N)
const FILM_FLOOR = entropy(FILM_SHARE)
const filmScore = (q: Dist): number => crossEntropy(FILM_SHARE, q)
const FILM_SCORE = filmScore(FILM_Q)
const NO_RAIN: Dist = [...FORECASTS.noRain]
/** 0.000…0789: the hundred-heads probability written out, three significant figures. */
const HUNDRED_TEXT = `0.${"0".repeat(zerosAfterPoint(HUNDRED.p))}${Math.round(HUNDRED.p / 10 ** -(zerosAfterPoint(HUNDRED.p) + 3))}`

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  coins: COINS.map((c) => ({ p: c.p, bits: c.bits })),
  hundred: { zeros: zerosAfterPoint(HUNDRED.p), bits: HUNDRED.bits, text: HUNDRED_TEXT },
  sunBits: fBits2(SUN_BITS),
  rainBits: fBits2(RAIN_BITS),
  skyEntropy: fBits2(SKY_H),
  half: entropy([0.5, 0.5]),
  four: entropy(uniform(4)),
  sure: entropy([1, 0]),
  filmForecast: FILM_Q,
  filmDayBits: WEATHERS.map((_, i) => bits(FILM_Q[i])),
  filmScore: fBits2(FILM_SCORE),
  record: FILM_RECORD,
  shares: FILM_SHARE,
  floor: fBits2(FILM_FLOOR),
  noRain: { q: NO_RAIN, score: filmScore(NO_RAIN) },
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
/** A value driven through keyed moves, in time order: each move eases from where the last one left it. */
function track(t: number, start: number, moves: { at: number; dur: number; to: number }[], still: boolean) {
  let v = start
  for (const m of moves) v = lerp(v, m.to, move(t, m.at, m.dur, still))
  return v
}
const fx = (v: number) => v.toFixed(2)

/** A weather (or a coin's face) as an icon on the stage, centred on (x, y). */
function Icon({ I, x, y, size = 2.6, color, o = 1 }: { I: LucideIcon; x: number; y: number; size?: number; color: string; o?: number }) {
  return (
    <T x={x} y={y} size={size} color={color} o={o}>
      <I size="1em" strokeWidth={2.2} style={{ display: "block" }} />
    </T>
  )
}
const ICON: Record<string, LucideIcon> = { sun: Sun, cloud: Cloud, rain: CloudRain, snow: Snowflake }

// ── the ruler (chapters 1–3) ─────────────────────────────────────────────────
/** Where 0 bits sits, the left half's right edge, units per bit. */
const RX0 = 8
const RX1 = 58
const U0 = 12
const RULER_Y = 47.5
/** The probability bar: probability 1 is this long. */
const PB = { x: 8, y: 15.5, w: 50, h: 4.4 }
/** The three bar rows above the ruler. */
const ROW = { a: 28, b: 34, c: 40 }
const BAR_H = 3.6

/** Units per bit on the ruler zoomed out: 100 bits fit. */
const U_OUT = (RX1 - 2 - RX0) / 100
/** Units per bit on the ruler: 12, zoomed out to fit 100 bits for the hundred heads, back for chapter 3. */
function rulerScale(t: number, b: Beats, still: boolean) {
  return lerp(U0, U_OUT, zoomOut(t, b, still) * (1 - zoomBack(t, b, still)))
}
const zoomOut = (t: number, b: Beats, still: boolean) => move(t, b.c100 + 0.2, 1.6, still)
const zoomBack = (t: number, b: Beats, still: boolean) => move(t, b.useCount - 0.4, 1.4, still)

function Ruler({ U, o, unit, probs }: { U: number; o: number; unit: string; probs: number }) {
  if (o <= 0.002) return null
  const max = Math.floor((RX1 - RX0) / U + 1e-9)
  const step = U >= 5 ? 1 : U >= 1.5 ? 5 : 10
  const labelEvery = U >= 5 ? 1 : U >= 1.5 ? 10 : 50
  const ticks: number[] = []
  for (let k = 0; k <= max; k += step) ticks.push(k)
  const labels = ticks.filter((k) => k % labelEvery === 0)
  const last = labels[labels.length - 1] ?? 0
  const fr = (k: number) => (k === 0 ? "1" : `1/${2 ** k}`)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${RX0} ${RULER_Y}H${RX1}`} stroke={MUTED} strokeWidth={0.3} />
          {ticks.map((k) => (
            <path key={k} d={`M${fx(RX0 + U * k)} ${RULER_Y}v${k % labelEvery === 0 ? 1.4 : 0.8}`} stroke={MUTED} strokeWidth={0.24} />
          ))}
        </g>
      </Svg>
      {labels.map((k) => (
        <T key={`b${k}`} x={RX0 + U * k} y={RULER_Y + 3.4} size={2.6} color={MUTED} o={o} className="tabular">
          {k}
        </T>
      ))}
      {ticks
        .filter((k) => k <= 4)
        .map((k) => (
          <T key={`p${k}`} x={RX0 + U * k} y={RULER_Y - 3.2} size={2.4} color={MUTED} o={o * probs * clamp01((U - 7) / 3)} className="tabular film-halo">
            {fr(k)}
          </T>
        ))}
      <T x={RX0 + U * last + 3} y={RULER_Y + 3.4} size={2.4} anchor="start" color={MUTED} o={o}>
        {unit}
      </T>
    </>
  )
}

/** A horizontal bar on the ruler's scale, from `from` bits to `to` bits. */
function RBar({ U, from, to, y, color, o = 1, h = BAR_H, x0 = RX0 }: { U: number; from: number; to: number; y: number; color: string; o?: number; h?: number; x0?: number }) {
  if (o <= 0.002) return null
  const w = Math.max(0, (to - from) * U)
  return <rect x={x0 + from * U} y={y - h / 2} width={w} height={h} rx={0.5} fill={color} stroke="none" opacity={o} />
}

// ── the chart (chapters 4–6) ─────────────────────────────────────────────────
interface Frame {
  x0: number
  w: number
  base: number
  /** units per bit */
  s: number
}
const CHART: Frame = { x0: 8, w: 48, base: 47, s: 8.5 }
const CHART_END: Frame = { x0: 58, w: 37, base: 45, s: 7.2 }
const lerpFrame = (a: Frame, c: Frame, p: number): Frame => ({ x0: lerp(a.x0, c.x0, p), w: lerp(a.w, c.w, p), base: lerp(a.base, c.base, p), s: lerp(a.s, c.s, p) })
/** How tall the chart's axis goes, in bits; a taller column runs off the top (∞). */
const AXIS_BITS = 4
const TOP_Y = (f: Frame) => f.base - AXIS_BITS * f.s - 1.6

function Axis({ f, o }: { f: Frame; o: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <g opacity={o}>
          <path d={`M${fx(f.x0)} ${fx(f.base)}H${fx(f.x0 + f.w)}`} stroke={MUTED} strokeWidth={0.3} />
          {[1, 2, 3, 4].map((v) => (
            <path key={v} d={`M${fx(f.x0)} ${fx(f.base - v * f.s)}H${fx(f.x0 + f.w)}`} stroke={FAINT} strokeWidth={0.12} />
          ))}
        </g>
      </Svg>
      {[0, 1, 2, 3, 4].map((v) => (
        <T key={v} x={f.x0 - 1.3} y={f.base - v * f.s} size={2.4} anchor="end" color={MUTED} o={o} className="tabular">
          {v}
        </T>
      ))}
      <T x={f.x0 - 1.3} y={f.base - AXIS_BITS * f.s - 3.6} size={2.4} anchor="end" color={MUTED} o={o}>
        比特
      </T>
    </>
  )
}

/** One block or column: a weather's colour, `h` bits tall, cut at the top of the axis (∞ and past it). */
function Col({ f, x, w, h, color, o = 1 }: { f: Frame; x: number; w: number; h: number; color: string; o?: number }) {
  if (o <= 0.002 || w <= 0.01) return null
  const top = Math.max(TOP_Y(f), f.base - h * f.s)
  // a finite block taller than the axis is cut at the top: a small arrow above it says "goes on past the scale"
  const cut = h !== Infinity && f.base - h * f.s < TOP_Y(f) - 1e-6
  const cx = x + w / 2
  return (
    <>
      <rect x={x} y={top} width={w} height={Math.max(0, f.base - top)} rx={0.3} fill={color} stroke="none" opacity={o} />
      {cut ? <path d={`M${fx(cx - 0.9)} ${fx(top - 0.5)}L${fx(cx)} ${fx(top - 2)}L${fx(cx + 0.9)} ${fx(top - 0.5)}Z`} fill={color} stroke="none" opacity={o} /> : null}
    </>
  )
}

// ── 1 意外有多大 ─────────────────────────────────────────────────────────────
const RULES_X = 69
function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.coin + 1.2) return null
  const out = 1 - enter(t, b.coin - 0.5, 0.5)
  const card = enter(t, 0.2, 0.6)
  const grey = move(t, b.coin, 0.8, still)
  const sunRow = enter(t, b.sunny, 0.4) * out
  const rainRow = enter(t, b.rainy, 0.4) * out
  const sunGrow = move(t, b.sunny + 0.2, 0.6, still)
  const rainGrow = move(t, b.rainy + 0.2, 1.2, still)
  const rules = [
    { at: b.r1, head: "一定发生的事", tail: "算出来是 0" },
    { at: b.r2, head: "越不可能的事", tail: "数越大" },
    { at: b.r3, head: "两件互不相干的事", tail: "都发生时，两个数相加" },
  ]
  const rainEnd = RX0 + RAIN_BITS * U0 * rainGrow
  return (
    <>
      <Svg>
        {/* the forecast: one bar is probability 1; it turns grey as chapter 2 takes it */}
        <g opacity={card}>
          <rect x={PB.x} y={PB.y - PB.h / 2} width={PB.w * SKY[0]} height={PB.h} rx={0.5} fill={SUN_C} stroke="none" opacity={1 - grey} />
          <rect x={PB.x + PB.w * SKY[0]} y={PB.y - PB.h / 2} width={PB.w * SKY[1]} height={PB.h} rx={0.5} fill={RAIN_C} stroke="none" opacity={1 - grey} />
        </g>
        <RBar U={U0} from={0} to={SUN_BITS * sunGrow} y={ROW.b} color={SUN_C} o={sunRow} />
        <RBar U={U0} from={0} to={RAIN_BITS * rainGrow} y={ROW.c} color={RAIN_C} o={rainRow} />
      </Svg>
      <T x={PB.x} y={9.4} size={3} anchor="start" weight={600} o={card * out * enter(t, b.forecast - 0.8, 0.4)}>
        天气预报：明天（只分晴、雨）
      </T>
      <T x={PB.x} y={PB.y + 4.6} size={2.8} anchor="start" weight={600} color={SUN_C} o={card * out * enter(t, b.forecast - 0.4, 0.4)} className="tabular">
        晴 90%
      </T>
      <T x={PB.x + PB.w} y={PB.y + 4.6} size={2.8} anchor="end" weight={600} color={RAIN_C} o={card * out * enter(t, b.forecast - 0.4, 0.4)} className="tabular">
        雨 10%
      </T>
      <T x={PB.x} y={ROW.a} size={2.6} anchor="start" color={MUTED} o={sunRow}>
        揭晓以后，有多意外
      </T>
      <Icon I={Sun} x={RX0 + SUN_BITS * U0 * sunGrow + 3} y={ROW.b} size={3} color={SUN_C} o={sunRow} />
      <T x={RX0 + SUN_BITS * U0 * sunGrow + 5.6} y={ROW.b} size={2.8} anchor="start" o={sunRow}>
        真晴了：<span style={{ color: MUTED }}>没那么意外</span>
      </T>
      <Icon I={CloudRain} x={rainEnd + 3} y={ROW.c} size={3} color={RAIN_C} o={rainRow} />
      <T x={rainEnd + 5.6} y={ROW.c} size={2.8} anchor="start" o={rainRow}>
        下雨：<span style={{ fontWeight: 600, opacity: enter(t, b.much, 0.4) }}>很意外</span>
      </T>
      {/* right: a number for it, and three wishes */}
      <T x={RULES_X} y={9.6} size={3.2} anchor="start" weight={600} o={enter(t, b.oneNum - 0.3, 0.4) * out} scale={lerp(1.15, 1, spring(t, b.oneNum))}>
        有多意外 = <span style={{ color: INF_C }}>？</span>
      </T>
      <T x={RULES_X} y={13.8} size={2.4} anchor="start" color={MUTED} o={enter(t, b.three, 0.4) * out}>
        这个数要满足三条
      </T>
      {rules.map((r, i) => (
        <React.Fragment key={i}>
          <T x={RULES_X} y={18.8 + i * 7.4} size={2.8} anchor="start" weight={600} o={enter(t, r.at, 0.4) * out}>
            <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
              {i + 1}
            </span>
            {r.head}
          </T>
          <T x={RULES_X + 2.6} y={22.4 + i * 7.4} size={2.6} anchor="start" o={enter(t, r.at + 0.8, 0.4) * out} color={i === 2 && pulse(t, b.add, 1.2) > 0.3 ? P2_C : undefined} weight={i === 2 && pulse(t, b.add, 1.2) > 0.3 ? 600 : undefined}>
            {r.tail}
          </T>
        </React.Fragment>
      ))}
    </>
  )
}

// ── 2 对数：数折半的次数 ──────────────────────────────────────────────────────
const COIN_X = [70, 77, 84]
function Coin({ x, y, o }: { x: number; y: number; o: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <circle cx={x} cy={y} r={2.7} fill="none" stroke={HEADS_C} strokeWidth={0.45} opacity={o} />
      </Svg>
      <T x={x} y={y} size={2.8} weight={600} color={HEADS_C} o={o}>
        正
      </T>
    </>
  )
}

/** The blue part of the probability bar: the chance all the coins so far came up heads. */
function headsShare(t: number, b: Beats, still: boolean) {
  return track(t, 1, [
    { at: b.half - 0.2, dur: 0.6, to: 0.5 },
    { at: b.quarter - 0.2, dur: 0.6, to: 0.25 },
    { at: b.eighth - 0.2, dur: 0.6, to: 0.125 },
    // 从一开始: back to 1, then halved again in step with the ruler
    { at: b.fromOne - 0.2, dur: 0.5, to: 1 },
    { at: b.h1 - 0.2, dur: 0.5, to: 0.5 },
    { at: b.h2 - 0.2, dur: 0.5, to: 0.25 },
    { at: b.h3 - 0.2, dur: 0.5, to: 0.125 },
  ], still)
}
/** The share written at the bar's end, only when it sits on 1, 1/2, 1/4 or 1/8. */
const shareLabel = (v: number) => [1, 0.5, 0.25, 0.125].map((x, k) => (Math.abs(v - x) < 0.004 ? (k ? `1/${2 ** k}` : "1") : null)).find(Boolean) ?? null

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.coin - 0.6 || t > b.info + 1) return null
  const U = rulerScale(t, b, still)
  const barO = enter(t, b.coin - 0.4, 0.4) * (1 - enter(t, b.together - 0.3, 0.5))
  const share = headsShare(t, b, still)
  const label = shareLabel(share)
  const coinsO = 1 - enter(t, b.together - 0.3, 0.5)
  const ruler = enter(t, b.count - 0.2, 0.6)
  // the marker: halvings so far on the ruler, following the bar while it is halved again; on to 100 for the coins
  const marker = track(t, 0, [
    { at: b.h1 - 0.2, dur: 0.5, to: 1 },
    { at: b.h2 - 0.2, dur: 0.5, to: 2 },
    { at: b.h3 - 0.2, dur: 0.5, to: 3 },
  ], still)
  // while the ruler zooms out, the marker slides on the stage from 3 (old scale) to 100 (new scale)
  const zo = zoomOut(t, b, still)
  const markerX = zo > 0 ? lerp(RX0 + U0 * 3, RX0 + U_OUT * 100, zo) : RX0 + U * marker
  const markerO = enter(t, b.fromOne, 0.4) * (1 - enter(t, b.together - 0.3, 0.4)) + during(t, b.c100, b.info - 0.6)
  const link = enter(t, b.fromOne + 0.3, 0.4) * (1 - enter(t, b.together - 0.3, 0.4))
  const endX = PB.x + PB.w * share
  // 甲, 乙 and both happening, on the ruler (the first experiment's picture and colours)
  const sumO = 1 - enter(t, b.c100 - 0.4, 0.5)
  const a = enter(t, b.together + 0.2, 0.4) * sumO
  const bb = enter(t, b.plus - 0.2, 0.4) * sumO
  const both = enter(t, b.isThree - 0.3, 0.4) * sumO
  const grow = (at: number) => move(t, at, 0.6, still)
  const sumLabels = 1 - enter(t, b.logWord - 0.3, 0.4)
  const logO = (at: number) => during(t, at, b.c100 - 0.4)
  const hundred = during(t, b.c100, b.info - 0.4)
  return (
    <>
      <Svg>
        {/* the probability bar: grey is 1, blue is all heads so far */}
        <g opacity={barO}>
          <rect x={PB.x} y={PB.y - PB.h / 2} width={PB.w} height={PB.h} rx={0.5} fill={FAINT} stroke="none" opacity={0.5} />
          <rect x={PB.x} y={PB.y - PB.h / 2} width={PB.w * share} height={PB.h} rx={0.5} fill={HEADS_C} stroke="none" />
        </g>
        {/* from the bar's end down to the ruler: the halvings counted */}
        <path d={`M${fx(endX)} ${PB.y + PB.h / 2 + 3.6}L${fx(markerX)} ${RULER_Y - 5}`} stroke={HEADS_C} strokeWidth={0.24} strokeDasharray="0.8 0.7" opacity={link} />
        <circle cx={markerX} cy={RULER_Y} r={1.1} fill={HEADS_C} stroke="none" opacity={Math.min(1, markerO)} />
        <RBar U={U} from={0} to={grow(b.together + 0.2)} y={ROW.a} color={P1_C} o={a} />
        <RBar U={U} from={1} to={1 + 2 * grow(b.plus - 0.2)} y={ROW.b} color={P2_C} o={bb} />
        <path d={`M${fx(RX0 + U)} ${ROW.a}V${ROW.b}`} stroke={P2_C} strokeWidth={0.22} strokeDasharray="0.6 0.6" opacity={bb} />
        <RBar U={U} from={0} to={3 * grow(b.isThree - 0.3)} y={ROW.c} color={BOTH_C} o={both} />
        <path d={`M${fx(RX0 + 3 * U)} ${ROW.b}V${RULER_Y}`} stroke={BOTH_C} strokeWidth={0.24} strokeDasharray="0.6 0.6" opacity={both} />
      </Svg>
      <Ruler U={U} o={ruler * (1 - enter(t, b.info - 0.6, 0.3))} unit="折半的次数" probs={1 - enter(t, b.c100, 0.4)} />
      <T x={PB.x} y={PB.y - 4.6} size={2.6} anchor="start" color={MUTED} o={barO}>
        概率
      </T>
      <T x={Math.max(PB.x + 2.4, endX)} y={PB.y + 4.8} size={2.8} weight={600} color={HEADS_C} o={barO * (label ? 1 : 0)} className="tabular">
        {label ?? ""}
      </T>
      <T x={PB.x} y={PB.y + 10} size={2.4} anchor="start" color={MUTED} o={during(t, b.coin, b.multiply - 0.5)}>
        每次正反各半，互相独立
      </T>
      {/* right: the coins and the products */}
      {COIN_X.map((x, i) => (
        <Coin key={i} x={x} y={11} o={enter(t, [b.c1, b.c2, b.c3][i] - 0.1, 0.3) * coinsO} />
      ))}
      <T x={66} y={19} size={2.8} anchor="start" o={during(t, b.half - 0.2, b.together - 0.3)} className="tabular">
        一枚正面：1/2
      </T>
      <T x={66} y={23.8} size={2.8} anchor="start" o={during(t, b.quarter - 0.3, b.together - 0.3)} className="tabular">
        1/2 × 1/2 = 1/4
      </T>
      <T x={66} y={28.6} size={2.8} anchor="start" o={during(t, b.eighth - 0.3, b.together - 0.3)} className="tabular">
        1/4 × 1/2 = 1/8
      </T>
      <T x={66} y={33} size={2.4} anchor="start" color={MUTED} o={during(t, b.multiply - 0.4, b.together - 0.3)}>
        互不相干的事一起发生：
      </T>
      <T x={66} y={37} size={3} anchor="start" weight={600} o={during(t, b.multiply - 0.2, b.together - 0.3)}>
        概率：相乘
      </T>
      <T x={66} y={41.6} size={3} anchor="start" weight={600} color={INF_C} o={during(t, b.wantAdd - 0.1, b.together - 0.3)}>
        要的是：相加
      </T>
      <T x={markerX + 1.6} y={RULER_Y - 6.4} size={2.6} anchor="start" weight={600} color={HEADS_C} o={during(t, b.h1 - 0.1, b.together - 0.3) * (marker >= 0.5 ? 1 : 0)} className="tabular">
        {Math.round(marker)} 次
      </T>
      {/* 甲 + 乙 = both: the labels at the bars' ends */}
      <T x={RX0 + U + 1.5} y={ROW.a} size={2.6} anchor="start" color={P1_C} o={a * sumLabels} className="tabular">
        甲 1/2：1 次
      </T>
      <T x={RX0 + 3 * U + 1.5} y={ROW.b} size={2.6} anchor="start" color={P2_C} o={bb * sumLabels} className="tabular">
        乙 1/4：2 次
      </T>
      <T x={RX0 + 3 * U + 1.5} y={ROW.c} size={2.6} anchor="start" color={BOTH_C} o={both * sumLabels} className="tabular">
        都发生 1/8：3 次
      </T>
      <T x={66} y={22} size={3} anchor="start" o={during(t, b.together, b.logWord - 0.3)} className="tabular">
        1/2 × 1/4 = 1/8
      </T>
      <T x={66} y={29} size={3.4} anchor="start" weight={600} o={during(t, b.plus - 0.2, b.logWord - 0.3)} className="tabular" scale={t >= b.isThree ? lerp(1.2, 1, spring(t, b.isThree)) : 1}>
        1 次 + 2 次 = {t >= b.isThree - 0.1 ? "3 次" : "？"}
      </T>
      <T x={66} y={17} size={2.4} anchor="start" color={MUTED} o={during(t, b.together, b.logWord - 0.3)}>
        甲、乙互相独立
      </T>
      {/* 对数 */}
      <Term x={66} y={11} anchor="start" word="对数" gloss="2 的几次方等于它" color={HEADS_C} o={logO(b.logWord)} scale={lerp(1.2, 1, spring(t, b.logWord))} />
      <T x={66} y={22.4} size={3} anchor="start" o={logO(b.invert - 0.2)} className="tabular">
        1/8 倒过来：8
      </T>
      <T x={66} y={28} size={3} anchor="start" o={logO(b.pow - 0.2)} className="tabular">
        2<sup style={{ fontSize: "0.6em" }}>3</sup> = 8，所以是 3 次
      </T>
      <T x={66} y={34.6} size={3.6} anchor="start" weight={600} color={HEADS_C} o={logO(b.logIs - 0.2)} className="tabular" scale={t >= b.logIs ? lerp(1.2, 1, spring(t, b.logIs)) : 1}>
        log<sub style={{ fontSize: "0.6em" }}>2</sub> 8 = 3
      </T>
      <T x={66} y={39.4} size={2.6} anchor="start" color={MUTED} o={logO(b.base2 - 0.1)}>
        读作：以 2 为底，8 的对数
      </T>
      {/* a hundred heads */}
      <T x={33} y={17} size={3} weight={600} o={hundred}>
        独立抛 100 次，全是正面的概率约为
      </T>
      <T x={33} y={24} size={2.6} o={during(t, b.zeros - 0.8, b.info - 0.4)} className="tabular">
        {HUNDRED_TEXT}
      </T>
      <T x={33} y={29} size={2.6} color={MUTED} o={during(t, b.zeros, b.info - 0.4)} className="tabular">
        小数点后 {FILM_NUMBERS.hundred.zeros} 个零
      </T>
      <T x={RX0 + U_OUT * 100} y={RULER_Y - 4.4} size={3.2} anchor="end" weight={600} color={HEADS_C} o={during(t, b.is100 - 0.2, b.info - 0.4)} className="tabular" scale={t >= b.is100 ? lerp(1.2, 1, spring(t, b.is100)) : 1}>
        折半 {FILM_NUMBERS.hundred.bits} 次
      </T>
    </>
  )
}

// ── 3 信息量：单位是比特 ──────────────────────────────────────────────────────
function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.info - 1 || t > b.weighWord + 1) return null
  const U = rulerScale(t, b, still)
  const out = 1 - enter(t, b.after, 0.6)
  const ruler = enter(t, b.info - 0.6, 0.4) * (1 - enter(t, b.after + 0.2, 0.8))
  const grow = (at: number, dur = 0.6) => move(t, at, dur, still)
  // the hundred-heads marker comes back with the zoom and settles on 1/8: three halvings, three bits
  // on the stage, from where 100 sat on the zoomed-out ruler to where 3 sits on the normal one
  const zb = zoomBack(t, b, still)
  const backX = lerp(RX0 + U_OUT * 100, RX0 + U0 * 3, zb)
  const backO = during(t, b.info - 0.4, b.coinBit - 0.4)
  const coinO = enter(t, b.coinBit - 0.3, 0.3) * out
  const sunO = enter(t, b.sunBits - 0.6, 0.3) * out
  const rainO = enter(t, b.rainBits - 0.8, 0.3) * out
  const rainW = RAIN_BITS * grow(b.rainBits - 0.8, 1)
  const arrow = move(t, b.nearZero, 1.4, still)
  const ax = lerp(RX1 - 1, 64.5, arrow)
  return (
    <>
      <Ruler U={U} o={ruler} unit={t < b.bitWord - 0.2 ? "折半的次数" : "比特"} probs={1} />
      <Svg>
        <circle cx={backX} cy={RULER_Y} r={1.1} fill={HEADS_C} stroke="none" opacity={backO} />
        <circle cx={RX0 + SUN_BITS * U} cy={RULER_Y} r={0.85} fill={SUN_C} stroke="none" opacity={during(t, b.sunBits, b.rainBits - 0.3)} />
        <RBar U={U} from={0} to={grow(b.coinBit - 0.3)} y={ROW.a} color={FG} o={coinO} />
        <RBar U={U} from={0} to={SUN_BITS * grow(b.sunBits - 0.6)} y={ROW.b} color={SUN_C} o={sunO} />
        <RBar U={U} from={0} to={rainW} y={ROW.c} color={RAIN_C} o={rainO} />
        {/* a sure thing at 0; rarer and rarer, off the edge */}
        <circle cx={RX0} cy={RULER_Y} r={1.1 + 0.5 * pulse(t, b.zeroBit, 1)} fill={FG} stroke="none" opacity={during(t, b.sure, b.after)} />
        <g opacity={during(t, b.nearZero, b.after)}>
          <path d={`M${RX1 - 1} ${RULER_Y}H${fx(ax)}`} stroke={INF_C} strokeWidth={0.45} />
          <path d={`M${fx(ax - 1.4)} ${RULER_Y - 1.2}L${fx(ax)} ${RULER_Y}L${fx(ax - 1.4)} ${RULER_Y + 1.2}`} stroke={INF_C} strokeWidth={0.45} />
        </g>
      </Svg>
      <T x={backX} y={RULER_Y - 7} size={2.8} weight={600} color={HEADS_C} o={backO * (zb >= 1 ? 1 : 0)} className="tabular">
        {t < b.bitWord - 0.2 ? "1/8：3 次" : "1/8：3 比特"}
      </T>
      <T x={RX0 + U + 1.5} y={ROW.a} size={2.8} anchor="start" o={coinO} className="tabular">
        正面（1/2）：<span style={{ fontWeight: 600, opacity: enter(t, b.coinBit, 0.3) }}>1 比特</span>
      </T>
      <Icon I={Sun} x={RX0 + U * SUN_BITS + 3} y={ROW.b} size={3} color={SUN_C} o={sunO} />
      <T x={RX0 + U * SUN_BITS + 5.6} y={ROW.b} size={2.8} anchor="start" o={sunO} className="tabular">
        90% 晴 → <span style={{ color: SUN_C, fontWeight: 600, opacity: enter(t, b.sunBits, 0.3) }}>{fBits2(SUN_BITS)} 比特</span>
      </T>
      <Icon I={CloudRain} x={RX0 + U * rainW + 3} y={ROW.c} size={3} color={RAIN_C} o={rainO} />
      <T x={RX0 + U * rainW + 5.6} y={ROW.c} size={2.8} anchor="start" o={rainO} className="tabular">
        10% 雨 → <span style={{ color: RAIN_C, fontWeight: 600, opacity: enter(t, b.rainBits, 0.3) }}>{fBits2(RAIN_BITS)} 比特</span>
      </T>
      {/* right: the recipe, the name, the unit, the ends */}
      <Term x={66} y={10.5} anchor="start" word="信息量" gloss="用概率算出的意外程度" color={FG} o={during(t, b.infoWord, b.after)} scale={lerp(1.15, 1, spring(t, b.infoWord))} />
      <T x={66} y={22} size={3.2} anchor="start" o={during(t, b.recipe - 0.4, b.after)} className="tabular">
        log<sub style={{ fontSize: "0.6em" }}>2</sub> (1 ÷ 概率)
      </T>
      <T x={66} y={26.6} size={2.4} anchor="start" color={MUTED} o={during(t, b.recipe, b.after)}>
        概率倒过来，再取对数
      </T>
      <T x={66} y={32} size={3} anchor="start" weight={600} o={during(t, b.bitWord, b.after)}>
        单位：比特
      </T>
      <T x={66} y={37} size={2.6} anchor="start" o={during(t, b.zeroBit - 0.3, b.after)}>
        一定发生：0 比特
      </T>
      <T x={67} y={45.6} size={2.6} anchor="start" o={during(t, b.nearZero, b.after)}>
        概率越接近 0，比特越多
      </T>
      <T x={67} y={50} size={2.8} anchor="start" weight={600} color={INF_C} o={during(t, b.noCap, b.after)}>
        没有上限
      </T>
    </>
  )
}

// ── 4 熵：平均有多意外 ───────────────────────────────────────────────────────
type Dist4 = [number, number, number, number]
type Blocks = { share: number; h: number }[]
const KINDS = ["sun", "cloud", "rain", "snow"] as const
const KIND_C = [SUN_C, CLOUD_C, RAIN_C, SNOW_C]
const blocksOf = (p: Dist4): Blocks => p.map((share) => ({ share, h: share > 0 ? bits(share) : 0 }))
/** The distributions chapter 4 shows, in order: 90/10, half and half, four alike, always sun. */
const STATES: { p: Dist4; label: string; value: number }[] = [
  { p: [SKY[0], 0, SKY[1], 0], label: "晴九成、雨一成", value: SKY_H },
  { p: [0.5, 0, 0.5, 0], label: "晴、雨各一半", value: entropy([0.5, 0.5]) },
  { p: [0.25, 0.25, 0.25, 0.25], label: "四种各 1/4", value: entropy(uniform(4)) },
  { p: [1, 0, 0, 0], label: "一定晴", value: entropy([1]) },
]

/** The blocks and the average line at t; `settled` is the state the picture sits on (null while it moves). */
function entropyState(t: number, b: Beats, still: boolean): { blocks: Blocks; line: number; settled: number | null } {
  // half and half, four alike, always sun; then back to four alike (largest) and always sun (0) as the meaning is said
  const keys: [number, number][] = [
    [b.halfHalf - 0.2, 1],
    [b.fourKinds - 0.2, 2],
    [b.sureSun - 0.2, 3],
    [b.evenMax - 0.6, 2],
    [b.oneZero - 0.4, 3],
  ]
  let blocks = blocksOf(STATES[0].p)
  let line = STATES[0].value
  let settled: number | null = 0
  for (const [k, i] of keys) {
    const p = move(t, k, 0.9, still)
    const next = blocksOf(STATES[i].p)
    // between two states a block is as tall as its (moving) share says: height = bits(share), the line = their weighted sum
    blocks = blocks.map((x, j) => {
      const share = lerp(x.share, next[j].share, p)
      return { share, h: p >= 1 ? next[j].h : share > 1e-9 ? bits(share) : 0 }
    })
    line = p >= 1 ? STATES[i].value : blocks.reduce((sum, x) => sum + x.share * x.h, 0)
    if (p >= 1) settled = i
    else if (p > 0) settled = null
  }
  return { blocks, line, settled }
}

function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.after - 0.2 || t > b.score + 1) return null
  const f = CHART
  const swing = move(t, b.after + 0.1, 1.6, still)
  const axis = enter(t, b.after + 0.6, 0.6)
  const { blocks, line, settled } = entropyState(t, b, still)
  const out = 1 - enter(t, b.score - 0.4, 0.5)
  const lineO = enter(t, b.e047 - 0.1, 0.4) * out
  let x = f.x0
  const cols = blocks.map((bl, j) => {
    const w = bl.share * f.w
    const c = { x, w, h: bl.h, color: KIND_C[j] }
    x += w
    return c
  })
  // chapter 3's sun and rain bars (on the ruler) swing up into the first and third blocks
  const fromBar = (j: number) => (j === 0 ? { x: RX0, y: ROW.b - BAR_H / 2, w: SUN_BITS * U0, h: BAR_H } : { x: RX0, y: ROW.c - BAR_H / 2, w: RAIN_BITS * U0, h: BAR_H })
  const lineY = f.base - line * f.s
  const rows = STATES.map((s, i) => ({ ...s, at: [b.e047, b.e1, b.e2, b.e0][i] }))
  const lit = (i: number) => (i === 2 ? pulse(t, b.evenMax, 1.6) : i === 3 ? pulse(t, b.oneZero, 1.6) : 0)
  const shares = during(t, b.weighWord - 0.3, b.halfHalf - 0.3)
  return (
    <>
      <Axis f={f} o={axis * out} />
      <Svg>
        {cols.map((c, j) => {
          if (swing < 1 && (j === 0 || j === 2)) {
            // the swing: from chapter 3's horizontal bar to the upright block
            const a = fromBar(j === 0 ? 0 : 1)
            const top = f.base - c.h * f.s
            return <rect key={j} x={lerp(a.x, c.x, swing)} y={lerp(a.y, top, swing)} width={lerp(a.w, c.w, swing)} height={lerp(a.h, c.h * f.s, swing)} rx={0.3} fill={c.color} stroke="none" />
          }
          return <Col key={j} f={f} x={c.x} w={c.w} h={c.h} color={c.color} o={out} />
        })}
        <path d={`M${f.x0} ${fx(lineY)}H${f.x0 + f.w + 1}`} stroke={FG} strokeWidth={0.5} opacity={lineO} />
      </Svg>
      {/* what each block is: its weather */}
      {cols.map((c, j) =>
        c.w > 3 ? <Icon key={j} I={ICON[KINDS[j]]} x={c.x + c.w / 2} y={f.base + 2.8} size={2.6} color={c.color} o={axis * out * clamp01((c.w - 3) / 2)} /> : null,
      )}
      <T x={f.x0 + (SKY[0] * f.w) / 2} y={f.base + 6.2} size={2.6} weight={600} color={SUN_C} o={shares} className="tabular">
        宽 90%
      </T>
      <T x={f.x0 + f.w - (SKY[1] * f.w) / 2} y={f.base + 6.2} size={2.6} weight={600} color={RAIN_C} o={shares} className="tabular">
        10%
      </T>
      <T x={f.x0 + 1} y={f.base - RAIN_BITS * f.s} size={2.4} anchor="start" color={MUTED} o={during(t, b.weighWord, b.halfHalf - 0.3)}>
        宽是概率，高是信息量
      </T>
      <T x={f.x0 + f.w + 1.8} y={lineY} size={2.8} anchor="start" weight={600} o={lineO * (settled === null ? 0 : 1)} className="tabular">
        {settled === null ? "" : fBits2(STATES[settled].value)}
      </T>
      {/* right */}
      <T x={66} y={10} size={2.8} anchor="start" weight={600} o={during(t, b.avg - 0.3, b.entWord - 0.3)}>
        揭晓以前，平均有多意外？
      </T>
      <Term x={66} y={10.5} anchor="start" word="熵" gloss="按概率加权平均的信息量" color={FG} o={during(t, b.entWord, b.score - 0.4)} scale={lerp(1.2, 1, spring(t, b.entWord))} />
      <T x={66} y={21} size={3} anchor="start" o={during(t, b.w1 - 0.2, b.halfHalf - 0.3)} className="tabular">
        <span style={{ color: SUN_C }}>0.9</span> × {fBits2(SUN_BITS)}
      </T>
      <T x={66} y={26} size={3} anchor="start" o={during(t, b.w2 - 0.2, b.halfHalf - 0.3)} className="tabular">
        + <span style={{ color: RAIN_C }}>0.1</span> × {fBits2(RAIN_BITS)}
      </T>
      <T x={66} y={31.6} size={3.4} anchor="start" weight={600} o={during(t, b.e047 - 0.1, b.halfHalf - 0.3)} className="tabular" scale={t >= b.e047 ? lerp(1.2, 1, spring(t, b.e047)) : 1}>
        ≈ {fBits2(SKY_H)} 比特
      </T>
      {rows.map((r, i) => (
        <React.Fragment key={i}>
          <T x={66} y={21 + i * 5} size={2.8} anchor="start" o={during(t, i === 0 ? b.halfHalf - 0.2 : r.at - 0.3, b.score - 0.4)} scale={1 + 0.1 * lit(i)}>
            {r.label}
          </T>
          <T x={95} y={21 + i * 5} size={3} anchor="end" weight={600} o={during(t, i === 0 ? b.halfHalf - 0.2 : r.at - 0.1, b.score - 0.4)} className="tabular" scale={1 + 0.3 * lit(i)}>
            {fBits2(r.value)}
          </T>
        </React.Fragment>
      ))}
      <T x={66} y={42.6} size={2.8} anchor="start" weight={600} o={during(t, b.uncertain - 0.2, b.score - 0.4)}>
        熵：结果有多不确定
      </T>
      <T x={66} y={47.4} size={2.6} anchor="start" color={MUTED} o={during(t, b.evenMax - 0.2, b.score - 0.4)}>
        种数相同时，一样可能最大
      </T>
      <T x={66} y={51.4} size={2.6} anchor="start" color={MUTED} o={during(t, b.oneZero - 0.2, b.score - 0.4)}>
        一定发生时是 0
      </T>
    </>
  )
}

// ── 5 交叉熵：给猜测打分 ──────────────────────────────────────────────────────
/** The forecast shared by the card, columns, and average line. */
function forecastAt(t: number, b: Beats, still: boolean): Dist {
  const steps: { at: number; dur: number; q: Dist }[] = [
    { at: b.byRecord + 2.4, dur: 1.6, q: FILM_SHARE },
    { at: b.rain0 - 0.2, dur: 1.6, q: NO_RAIN },
    { at: b.lab1 + 0.3, dur: 1, q: FILM_Q },
  ]
  let q: Dist = [...FILM_Q]
  for (const s of steps) {
    const p = move(t, s.at, s.dur, still)
    q = q.map((x, i) => lerp(x, s.q[i], p))
  }
  return q
}

/** Each day's height: rising from 0 when the narration scores it, then following the forecast. */
function dayHeights(t: number, b: Beats, q: Dist, still: boolean): number[] {
  const rise = [move(t, b.d2 - 0.2, 0.7, still), move(t, b.d1 - 0.2, 0.7, still), move(t, b.d2 - 0.2, 0.7, still)]
  return FILM_DAYS.map((wi) => {
    const v = bits(q[wi])
    return v === Infinity ? Infinity : v * rise[wi]
  })
}

/** Where day `d`'s icon sits: first large in a grid as the record is read out, then on the chart's axis. */
function dayIcon(d: number, f: Frame, slot: number, k: number) {
  const gx = 12 + (d % 10) * 4.4
  const gy = 22 + Math.floor(d / 10) * 6
  return { x: lerp(gx, f.x0 + (d + 0.5) * slot, k), y: lerp(gy, f.base + 2.6, k), size: lerp(3.8, Math.min(2.4, slot * 0.85), k) }
}

function ChapterFive({ t, b, still }: StageProps) {
  if (t < b.score - 0.6) return null
  const f = lerpFrame(CHART, CHART_END, move(t, b.lab1 + 0.3, 1.6, still))
  // chapter 6 first shows the first experiment's ruler on the right; the chart comes back for the second
  const gate = Math.min(1, 1 - enter(t, b.lab1 - 0.2, 0.5) + enter(t, b.todo2, 0.5))
  const dim = (1 - 0.65 * enter(t, b.laterW - 0.3, 0.6) * (1 - enter(t, b.todo2, 0.5))) * gate
  const axis = enter(t, b.reportW - 0.2, 0.5)
  const q = forecastAt(t, b, still)
  const known = enter(t, b.rCloud - 0.4, 0.4)
  const heights = dayHeights(t, b, q, still)
  const slot = f.w / FILM_DAYS_N
  const toAxis = move(t, b.reportW - 0.3, 1.2, still)
  const groupPulse = [pulse(t, b.sun12, 1), pulse(t, b.cloud5, 1), pulse(t, b.rain3, 1)]
  const finite = heights.every((h) => h !== Infinity)
  const avg = finite ? heights.reduce((s, h) => s + h, 0) / heights.length : Infinity
  const end = enter(t, b.todo1 + 0.4, 0.6)
  const lineO = enter(t, b.v175 - 0.6, 0.4) * dim
  const lineY = Math.max(TOP_Y(f), f.base - Math.min(avg, 99) * f.s)
  const off = avg > AXIS_BITS
  const floorO = enter(t, b.isEntropy - 0.2, 0.5) * (1 - enter(t, b.todo1 - 0.2, 0.4))
  const floorY = f.base - FILM_FLOOR * f.s
  // the number at the line only when it sits on what the narration says (1.75, then 1.54)
  const sits = [FILM_SCORE, FILM_FLOOR].find((v) => Math.abs(avg - v) < 1e-9)
  // the number at the line waits for the narration: 1.75 on v175, "about 1.54" on v135
  const sitsO = sits === FILM_FLOOR ? enter(t, b.v135 - 0.3, 0.3) : 1
  const card = during(t, b.noTruth - 0.2, b.laterW - 0.3)
  // the card: large in the middle while it is only question marks, then aside as the record comes in
  const aside = move(t, b.days20 - 0.6, 1.2, still)
  const cardAt = { x: lerp(18, 66, aside), y: lerp(16, 9.6, aside), k: lerp(1.35, 1, aside) }
  return (
    <>
      <Axis f={f} o={axis * dim} />
      <Svg>
        {FILM_DAYS.map((wi, d) => {
          const x = f.x0 + d * slot + slot * 0.14
          const lit = groupPulse[wi] + pulse(t, b.bars, 1.2) * end
          return <Col key={d} f={f} x={x} w={slot * 0.72} h={heights[d]} color={WEATHER_C[WEATHERS[wi]]} o={(0.8 + 0.2 * lit) * dim * axis} />
        })}
        {/* the entropy of the record: the floor */}
        <path d={`M${fx(f.x0)} ${fx(floorY)}H${fx(f.x0 + f.w + 1)}`} stroke={FLOOR_C} strokeWidth={0.36} strokeDasharray="1 0.8" opacity={floorO * dim} />
        {/* the average: the cross-entropy */}
        <path d={`M${fx(f.x0)} ${fx(lineY)}H${fx(f.x0 + f.w + 1)}`} stroke={off ? INF_C : FG} strokeWidth={0.5 + 0.4 * pulse(t, b.line, 1.2) * end} opacity={lineO} />
      </Svg>
      {/* the record: large while it is read out, then under the columns */}
      {FILM_DAYS.map((wi, d) => {
        const p = dayIcon(d, f, slot, toAxis)
        return <Icon key={d} I={ICON[WEATHERS[wi]]} x={p.x} y={p.y} size={p.size * (1 + 0.15 * groupPulse[wi] * (1 - toAxis))} color={WEATHER_C[WEATHERS[wi]]} o={dim * enter(t, b.days20 - 0.2 + d * 0.04, 0.3)} />
      })}
      <T x={34} y={17} size={2.6} color={MUTED} o={during(t, b.days20 - 0.1, b.reportW - 0.3)}>
        示例记录，共 {FILM_DAYS_N} 天，每天只记一类
      </T>
      <T x={34} y={37} size={3} weight={600} o={during(t, b.sun12 - 0.2, b.reportW - 0.3)} className="tabular">
        <span style={{ color: SUN_C }}>{FILM_RECORD.sun} 天晴</span>
        <span style={{ opacity: enter(t, b.cloud5 - 0.2, 0.3) }}>
          ，<span style={{ color: CLOUD_C }}>{FILM_RECORD.cloud} 天多云</span>
        </span>
        <span style={{ opacity: enter(t, b.rain3 - 0.2, 0.3) }}>
          ，<span style={{ color: RAIN_C }}>{FILM_RECORD.rain} 天雨</span>
        </span>
      </T>
      {WEATHERS.map((w, i) => {
        const a = FILM_DAYS.indexOf(i)
        return (
          <T key={w} x={f.x0 + (a + FILM_RECORD[w] / 2) * slot} y={f.base + 6.2} size={2.4} color={WEATHER_C[w]} o={enter(t, b.reportW + 0.6, 0.4) * dim * (1 - end)} className="tabular">
            {FILM_RECORD[w]} 天
          </T>
        )
      })}
      {/* the bits each day costs, over the groups, as the narration scores them */}
      {WEATHERS.map((w, i) => {
        const a = FILM_DAYS.indexOf(i)
        const h = heights[a]
        if (h === Infinity) return null
        return (
          <T key={w} x={f.x0 + (a + FILM_RECORD[w] / 2) * slot} y={f.base - h * f.s - 2.2} size={2.6} weight={600} color={WEATHER_C[w]} o={during(t, (i === 1 ? b.d1 : b.d2) + 0.5, b.avgDays - 0.2, 0.2)} className="tabular">
            {fBits2(bits(FILM_Q[i]))} 比特
          </T>
        )
      })}
      {/* ∞ over the rain days */}
      <T x={f.x0 + (FILM_DAYS.indexOf(2) + FILM_RECORD.rain / 2) * slot} y={TOP_Y(f) - 2.2} size={3} weight={600} color={INF_C} o={during(t, b.infDays - 0.3, b.todo1 - 0.3) * dim}>
        ∞
      </T>
      <T x={f.x0 + f.w + 1.8} y={lineY} size={2.8} anchor="start" weight={600} color={off ? INF_C : FG} o={lineO * (1 - end) * (sits !== undefined ? sitsO : 0)} className="tabular">
        {sits === FILM_FLOOR ? "≈ " : ""}{fBits2(sits ?? 0)}
      </T>
      <T x={f.x0 + 0.6} y={floorY - 2.2} size={2.4} anchor="start" weight={600} color={FLOOR_C} o={floorO * dim * (1 - end)} className="tabular">
        {t < b.floorWord ? "记录的熵" : "下限"} ≈ {fBits2(FILM_FLOOR)}
      </T>
      <Term x={66} y={44} anchor="start" word="交叉熵" gloss="按实际发生的天数平均" color={FG} o={during(t, b.ceWord, b.byRecord - 0.3) * dim} scale={lerp(1.15, 1, spring(t, b.ceWord))} />
      <T x={66} y={52} size={2.4} anchor="start" color={MUTED} o={during(t, b.lower, b.byRecord - 0.3)}>
        在这份记录上，越低越好
      </T>
      <ForecastCard t={t} b={b} q={q} known={known} o={card} at={cardAt} />
      <T x={66} y={33} size={2.6} anchor="start" o={during(t, b.avgDays, b.byRecord - 0.3)} className="tabular">
        ({FILM_RECORD.sun} × 2 + {FILM_RECORD.cloud} × 1 + {FILM_RECORD.rain} × 2)
      </T>
      <T x={66} y={37.6} size={3.2} anchor="start" weight={600} o={during(t, b.v175 - 0.2, b.byRecord - 0.3)} className="tabular" scale={t >= b.v175 ? lerp(1.2, 1, spring(t, b.v175)) : 1}>
        ÷ 20 = {fBits2(FILM_SCORE)} 比特
      </T>
      <T x={66} y={33} size={2.6} anchor="start" o={during(t, b.byRecord + 0.4, b.rain0 - 0.3)}>
        照记录里的比例报
      </T>
      <T x={66} y={37.6} size={3.2} anchor="start" weight={600} color={FLOOR_C} o={during(t, b.v135 - 0.2, b.rain0 - 0.3)} className="tabular" scale={t >= b.v135 ? lerp(1.2, 1, spring(t, b.v135)) : 1}>
        ≈ {fBits2(FILM_FLOOR)} 比特
      </T>
      <T x={66} y={42.2} size={2.6} anchor="start" color={FLOOR_C} o={during(t, b.isEntropy, b.rain0 - 0.3)}>
        和这份记录的熵相等
      </T>
      <T x={66} y={46.4} size={2.4} anchor="start" color={MUTED} o={during(t, b.noLower - 0.6, b.rain0 - 0.3)}>
        每天报同一组概率时
      </T>
      <T x={66} y={50.4} size={2.6} anchor="start" o={during(t, b.noLower - 0.2, b.rain0 - 0.3)}>
        换哪种都不会更低
      </T>
      <T x={66} y={34} size={2.8} anchor="start" weight={600} color={INF_C} o={during(t, b.infDays - 0.2, b.laterW - 0.3)}>
        {FILM_RECORD.rain} 个雨天：每天 ∞
      </T>
      <T x={66} y={39} size={2.8} anchor="start" weight={600} color={INF_C} o={during(t, b.infAll - 0.1, b.laterW - 0.3)}>
        交叉熵：无穷大
      </T>
      {/* later lessons */}
      <T x={66} y={13} size={2.6} anchor="start" color={MUTED} o={during(t, b.laterW, b.todo1 - 0.3)}>
        这门课后面
      </T>
      <T x={66} y={18.5} size={3} anchor="start" weight={600} o={during(t, b.classify - 0.1, b.todo1 - 0.3)}>
        教模型分类
      </T>
      <T x={66} y={23.5} size={3} anchor="start" weight={600} o={during(t, b.nextChar - 0.1, b.todo1 - 0.3)}>
        猜下一个字
      </T>
      <T x={66} y={29} size={2.8} anchor="start" o={during(t, b.nextChar + 1, b.todo1 - 0.3)}>
        损失也是交叉熵
      </T>
      <T x={66} y={34} size={2.6} anchor="start" o={during(t, b.natBase, b.lab1 - 0.4)}>
        以 e 为底的自然对数
      </T>
      <T x={66} y={40} size={3} anchor="start" weight={600} o={during(t, b.natWord - 0.2, b.lab1 - 0.4)}>
        单位：奈特
      </T>
    </>
  )
}

const WEATHER_NAME: Record<string, string> = { sun: "晴", cloud: "多云", rain: "雨" }
function ForecastCard({ t, b, q, known, o, at }: { t: number; b: Beats; q: Dist; known: number; o: number; at: { x: number; y: number; k: number } }) {
  if (o <= 0.002) return null
  const { x, y, k } = at
  const MAXW = 16 * k
  const barX = x + 9.4 * k
  const rows = WEATHERS.map((w, i) => ({ w, i, y: y + (5.6 + i * 5) * k }))
  const labels = cardLabels(q)
  return (
    <>
      <T x={x} y={y} size={2.8 * k} anchor="start" weight={600} o={o}>
        预报
      </T>
      <T x={x + 28 * k} y={y} size={2.6 * k} anchor="end" weight={600} color={INF_C} o={o * enter(t, b.scoreQ - 0.2, 0.4) * (1 - known)}>
        怎么打分？
      </T>
      <Svg>
        {rows.map((r) => (
          <rect key={r.w} x={barX} y={r.y - 1.2 * k} width={MAXW * q[r.i] * known} height={2.4 * k} rx={0.3} fill={WEATHER_C[r.w]} stroke="none" opacity={o} />
        ))}
      </Svg>
      {rows.map((r) => (
        <React.Fragment key={r.w}>
          <Icon I={ICON[r.w]} x={x + 1.3 * k} y={r.y} size={2.6 * k} color={WEATHER_C[r.w]} o={o} />
          <T x={x + 3.4 * k} y={r.y} size={2.6 * k} anchor="start" o={o}>
            {WEATHER_NAME[r.w]}
          </T>
          <T x={barX + MAXW * q[r.i] * known + 1} y={r.y} size={2.6 * k} anchor="start" weight={600} color={known > 0.5 ? WEATHER_C[r.w] : MUTED} o={o * (known > 0.5 ? (labels ? 1 : 0) : 0.4 + 0.6 * enter(t, b.guessW, 0.4))} className="tabular">
            {known > 0.5 ? (labels?.[r.i] ?? "") : "？"}
          </T>
        </React.Fragment>
      ))}
    </>
  )
}
/**
 * The card's numbers, the way the narration says them, only once the card sits on a forecast it names: the film's
 * forecaster in fractions (1/4, 1/2), the record's shares and the no-rain one in percent. Nothing while it moves.
 */
function cardLabels(q: Dist): string[] | null {
  const near = (a: Dist) => a.every((x, i) => Math.abs(x - q[i]) < 1e-3)
  if (near(FILM_Q)) return FILM_Q.map((v) => (v === 0.5 ? "1/2" : "1/4"))
  if (near(FILM_SHARE) || near(NO_RAIN)) return q.map((v) => `${Math.round(v * 100)}%`)
  return null
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
/** The first experiment's ruler redrawn small for the closing card: where 0 bits sits and units per bit. */
const LAB1_X = 58
const LAB1_U = 6.5
const LAB1_BITS = [bits(P1_START), bits(P2_START), both(P1_START, P2_START).bits]
function ChapterSix({ t, b, still }: StageProps) {
  if (t < b.todo1 - 0.5) return null
  const card = enter(t, b.todo1 + 0.3, 0.6)
  const labO = during(t, b.lab1 - 0.2, b.todo2, 0.5, 0.5)
  const labGrow = move(t, b.lab1 - 0.2, 0.8, still)
  const [aBits, bBits, bothBits] = LAB1_BITS
  const goals = [
    { at: b.g1, text: "比三种各 1/3 好" },
    { at: b.g2, text: "贴着下限" },
    { at: b.g3, text: `晴超过 ${fPct(RECORD_SHARE[0])}，多云和雨各留一点，` },
  ]
  return (
    <>
      <T x={5} y={10} size={3} anchor="start" weight={600} o={card * enter(t, b.lab1 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB1}
      </T>
      <T x={8.8} y={15} size={2.6} anchor="start" o={card * enter(t, b.drag1 - 0.1, 0.4)}>
        拖两个概率，看<span style={{ color: BOTH_C, fontWeight: 600 }}>比特怎么相加</span>
      </T>
      <T x={5} y={23} size={3} anchor="start" weight={600} o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {LAB2}
      </T>
      <T x={8.8} y={28} size={2.6} anchor="start" color={MUTED} o={card * enter(t, b.sameRec - 0.1, 0.4)}>
        拖三种天气的份数，闯三关：
      </T>
      {goals.map((g, i) => (
        <T key={i} x={8.8} y={33 + i * 4.6} size={2.6} anchor="start" o={card * enter(t, g.at - 0.1, 0.4)}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
            {["①", "②", "③"][i]}
          </span>
          {g.text}
        </T>
      ))}
      <T x={11.6} y={46.2} size={2.6} anchor="start" o={card * enter(t, b.g3Score - 0.1, 0.4)}>
        分数高于各 1/3
      </T>
      {/* the first experiment's ruler, on the right while it is named: 甲, then 乙 joined on, both = their sum */}
      <Svg>
        <RBar x0={LAB1_X} U={LAB1_U} from={0} to={aBits * labGrow} y={20} color={P1_C} o={labO} h={3.2} />
        <RBar x0={LAB1_X} U={LAB1_U} from={aBits * labGrow} to={bothBits * labGrow} y={27} color={P2_C} o={labO} h={3.2} />
        <RBar x0={LAB1_X} U={LAB1_U} from={0} to={bothBits * labGrow} y={34} color={BOTH_C} o={labO} h={3.2} />
      </Svg>
      <T x={LAB1_X + LAB1_U * aBits + 1.5} y={20} size={2.4} anchor="start" color={P1_C} o={labO * labGrow}>
        甲 {aBits} 比特
      </T>
      <T x={LAB1_X + LAB1_U * bothBits + 1.5} y={27} size={2.4} anchor="start" color={P2_C} o={labO * labGrow}>
        乙 {bBits} 比特
      </T>
      <T x={LAB1_X + LAB1_U * bothBits + 1.5} y={34} size={2.4} anchor="start" color={BOTH_C} o={labO * labGrow}>
        都发生 {bothBits} 比特
      </T>
      <T x={LAB1_X} y={41} size={2.4} anchor="start" o={labO}>
        两件事互相独立
      </T>
      <T x={LAB1_X} y={46} size={2.6} anchor="start" weight={600} o={labO * enter(t, b.addUp, 0.4)}>
        概率相乘，比特相加
      </T>
      <T x={5} y={50.5} size={2.8} anchor="start" weight={600} o={card * enter(t, b.bars - 0.3, 0.4)}>
        盯住：<span style={{ color: CLOUD_C }}>每天那根柱子</span>
        <span style={{ opacity: enter(t, b.line - 0.1, 0.4) }}>，和平均线</span>
      </T>
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterSix t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "对数、信息量与交叉熵",
  audio,
  timing,
  // the record's 20 days scored by the film's forecaster, the average worked out, cross-entropy named
  poster: timing.beats.ceWord + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function LogsEntropyFilm() {
  return <LessonFilm film={film} />
}
