import { trace } from "@/lab/colors"
import { BLIND_TITLE } from "@/widgets/inference/QuantizationBlindLab"
import { ROUND_TITLE } from "@/widgets/inference/QuantizationRoundLab"
import { encode, levels, usedCodes } from "@/widgets/inference/quantization-core"
import numbers from "@/widgets/inference/quantization-numbers.json"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, enter, lerp, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 量化, five chapters. One picture carries it: a number line with ticks, and weights as dots that move to the
 * nearest tick.
 *
 * 1 权重是一堆小数    eight real weights as numbers → the count 33 万 → 1.3 MB, and 28 GB for 7e9 weights.
 * 2 缩放和舍入        the 8-bit ticks, then one weight blown up between two ticks: ÷ step, round, × step back.
 * 3 位数越少刻度越粗  three lines of the same eight weights at 8, 4 and 2 bits; the error bound grows.
 * 4 一个步长还是很多个 a made-up row with one large value (marked 示意): the small ones all land on 0; a step per row.
 * 5 动手              the two experiments' titles and the two columns to watch.
 *
 * The answer to the lab's guesses (which bits lose how much, and the 4-bit step ratio) never appears.
 * Times come only from beats.
 */

const CHAPTERS = chaptersOf(script, timing)
const MUTED = "var(--muted-foreground)"
const HI = trace.data
const OK = trace.good
const WARN = trace.error

const SAMPLE = numbers.sample
const MAX = Math.max(...SAMPLE.map(Math.abs))
const W = SAMPLE[0]
const eight = encode(SAMPLE, 8)
export const FILM_NUMBERS = {
  params: numbers.params,
  mb: (numbers.params * 4) / 1e6,
  gb7e9: (7e9 * 4) / 1e9,
  w: W,
  step: eight.scale,
  ratio: W / eight.scale,
  code: eight.q[0],
  back: eight.q[0] * eight.scale,
  levels: [8, 4, 2].map(usedCodes),
}

const during = (t: number, a: number, z: number, fin = 0.4, fout = 0.35) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
/** x of a value on a line that spans −max … max between 12 and 88. */
const xOf = (v: number, max = MAX) => 50 + (v / max) * 38

function Line({ y, bits, o, max = MAX }: { y: number; bits: number; o: number; max?: number }) {
  const top = levels(bits)
  const step = max / top
  return (
    <Svg>
      <line x1={12} x2={88} y1={y} y2={y} stroke={MUTED} strokeWidth={0.2} opacity={o} />
      {Array.from({ length: 2 * top + 1 }, (_, i) => {
        const x = xOf((i - top) * step, max)
        return <line key={i} x1={x} x2={x} y1={y - 1.4} y2={y + 1.4} stroke={MUTED} strokeWidth={top > 30 ? 0.07 : 0.25} opacity={o} />
      })}
    </Svg>
  )
}

function Dots({ y, values, bits, move, o, max = MAX, color = HI }: { y: number; values: readonly number[]; bits: number; move: number; o: number; max?: number; color?: string }) {
  const { q, scale } = encode(values, bits)
  return (
    <Svg>
      {values.map((v, i) => (
        <circle key={i} cx={xOf(lerp(v, q[i] * scale, move), max)} cy={y} r={0.9} fill={color} opacity={o * 0.9} />
      ))}
    </Svg>
  )
}

function Words({ t, b }: StageProps) {
  const head = (a: number, z: number, text: string, color?: string) => (
    <T x={50} y={8} size={3.2} weight={600} color={color} o={during(t, a, z - 0.15, 0.3, 0.2)}>
      {text}
    </T>
  )
  return (
    <>
      {head(b.w, b.small, "模型的权重是很多小数")}
      {head(b.small, b.b32, "这个写诗的小模型")}
      {head(b.b32, b.seven, "每个数用 32 位存")}
      {head(b.seven, b.shrink, "70 亿个权重的模型")}
      {head(b.shrink, b.question, "让每个数少占几位")}
      {head(b.question, b.notrain, "少占几位，会丢掉什么？")}
      {head(b.notrain, b.stepw, "不重新训练，直接改存下来的数")}
      {head(b.stepw, b.big, "定一个步长，只记是几步")}
      {head(b.big, b.div, `这里用 8 位，步长 = 最大绝对值 ÷ ${levels(8)}`)}
      {head(b.div, b.use, "权重 ÷ 步长，再四舍五入")}
      {head(b.use, b.off, "用的时候：整数 × 步长")}
      {head(b.off, b.tiny, "读回来，最多偏半个步长")}
      {head(b.tiny, b.b8, "步长越小，误差上限越小")}
      {head(b.b8, b.bits2, "正负刻度对称，留一种编码不用")}
      {head(b.bits2, b.rough, "位数减半，档数远不止减半")}
      {head(b.rough, b.table, "实际偏多少，看离最近的刻度有多远")}
      {head(b.table, b.wide, "一张表里有一个特别大的数")}
      {head(b.wide, b.way, "步长被撑大，小数挤到零附近", WARN)}
      {head(b.way, b.cost, "每一行单独定一个步长", OK)}
      {head(b.cost, b.group, "代价：多存几个步长")}
      {head(b.group, b.drag, "多大一组共用步长，可以调")}
      {head(b.drag, b.five, "下面动手")}
      {head(b.five, b.size, "再盲看五份诗")}
      {head(b.size, timing.duration + 1, "交卷以后看两列数")}
    </>
  )
}

function Weights({ t, b }: StageProps) {
  if (t > b.stepw) return null
  const out = 1 - enter(t, b.stepw - 0.45, 0.45)
  return (
    <>
      {SAMPLE.map((v, i) => (
        <T key={i} x={14 + (i % 4) * 11} y={21 + Math.floor(i / 4) * 8} size={3} o={enter(t, b.w + i * 0.12, 0.3) * out} color={HI}>
          {v.toFixed(4)}
        </T>
      ))}
      <T x={34} y={40} size={2.3} color={MUTED} o={enter(t, b.w + 1, 0.4) * out}>
        其中 8 个
      </T>
      <T x={76} y={21} size={6} weight={600} o={during(t, b.n33, b.seven - 0.2)}>
        33 万个
      </T>
      <T x={76} y={30} size={3.4} o={during(t, b.b32, b.seven - 0.2)}>
        × 4 字节
      </T>
      <T x={76} y={38} size={4.4} weight={600} color={HI} o={during(t, b.mb, b.seven - 0.2)}>
        ≈ 1.3 MB
      </T>
      <T x={76} y={22} size={5} weight={600} o={enter(t, b.seven, 0.35) * out}>
        70 亿个
      </T>
      <T x={76} y={32} size={5} weight={600} color={WARN} o={enter(t, b.n28, 0.35) * out}>
        28 GB
      </T>
      <T x={50} y={48} size={3.4} weight={600} o={enter(t, b.fewer, 0.35) * out}>
        32 位 → 8 位、4 位……
      </T>
    </>
  )
}

function Rounding({ t, b }: StageProps) {
  if (t < b.stepw - 0.2 || t > b.b8) return null
  const o = enter(t, b.stepw, 0.4) * (1 - enter(t, b.b8 - 0.45, 0.45))
  const n = FILM_NUMBERS
  // the zoom between two ticks: the weight sits at its place between code−1 and code
  const lo = n.code - 1
  const at = (k: number) => 30 + (k - lo) * 40
  const snap = enter(t, b.rnd, 0.6)
  return (
    <>
      <Line y={17} bits={8} o={o} />
      <Dots y={17} values={SAMPLE} bits={8} move={0} o={o} />
      <T x={50} y={22.5} size={2.3} color={MUTED} o={o}>
        这里用 8 位，取 −{levels(8)} 到 {levels(8)}
      </T>
      <Svg>
        <line x1={20} x2={80} y1={35} y2={35} stroke={MUTED} strokeWidth={0.2} opacity={o} />
        <line x1={at(lo)} x2={at(lo)} y1={32} y2={38} stroke={MUTED} strokeWidth={0.3} opacity={o} />
        <line x1={at(n.code)} x2={at(n.code)} y1={32} y2={38} stroke={MUTED} strokeWidth={0.3} opacity={o} />
        <circle cx={at(lerp(n.ratio, n.code, snap))} cy={35} r={1.3} fill={HI} opacity={o} />
      </Svg>
      <T x={at(lo)} y={41} size={2.6} o={o}>
        {lo}
      </T>
      <T x={at(n.code)} y={41} size={2.6} o={o}>
        {n.code}
      </T>
      <T x={at(n.ratio)} y={29} size={2.8} color={HI} o={o * during(t, b.div, b.rnd + 0.5)}>
        {n.w} ÷ 步长 = {n.ratio.toFixed(1)}
      </T>
      <T x={at(n.code)} y={29} size={2.8} color={OK} o={o * enter(t, b.rnd + 0.5, 0.3)}>
        存 {n.code}
      </T>
      <T x={50} y={48} size={3.2} weight={600} o={o * enter(t, b.mul, 0.35)}>
        读回：{n.code} × {n.step.toFixed(6)} = {n.back.toFixed(4)}
      </T>
      <T x={50} y={53} size={2.6} color={MUTED} o={o * enter(t, b.half, 0.35)}>
        偏差 ≤ 步长的一半；整数 8 位，原来 32 位
      </T>
    </>
  )
}

function Coarse({ t, b }: StageProps) {
  if (t < b.b8 - 0.2 || t > b.table) return null
  const out = 1 - enter(t, b.table - 0.45, 0.45)
  const rows = [
    { bits: 8, at: b.n255, y: 19 },
    { bits: 4, at: b.n15, y: 33 },
    { bits: 2, at: b.three, y: 47 },
  ]
  return (
    <>
      {rows.map((r) => (
        <div key={r.bits}>
          <Line y={r.y} bits={r.bits} o={enter(t, r.at - 0.4, 0.4) * out} />
          <Dots y={r.y} values={SAMPLE} bits={r.bits} move={enter(t, r.at + 0.4, 1.2)} o={enter(t, r.at - 0.4, 0.4) * out} color={r.bits === 2 ? WARN : HI} />
          <T x={50} y={r.y - 4.4} size={2.8} weight={600} o={enter(t, r.at - 0.3, 0.35) * out}>
            {r.bits} 位有 {2 ** r.bits} 种编码，这里用 {usedCodes(r.bits)} 个整数（−{levels(r.bits)} 到 {levels(r.bits)}）
          </T>
        </div>
      ))}
    </>
  )
}

/** A made-up row: one large value among small ones. */
const OUT = [1, 0.05, -0.04, 0.03, -0.06, 0.045, -0.02, 0.01]

function Outlier({ t, b }: StageProps) {
  if (t < b.table - 0.2 || t > b.drag) return null
  const o = enter(t, b.table, 0.4) * (1 - enter(t, b.drag - 0.45, 0.45))
  const per = enter(t, b.way, 0.5) * o
  return (
    <>
      <T x={90} y={53} size={2.2} color={MUTED} o={o}>
        示意
      </T>
      <Line y={22} bits={4} max={1} o={o} />
      <Dots y={22} values={OUT} bits={4} max={1} move={enter(t, b.wide, 1.3)} o={o} color={WARN} />
      <T x={84} y={17} size={2.4} color={WARN} o={enter(t, b.huge, 0.3) * o}>
        特别大
      </T>
      <T x={50} y={28} size={2.6} color={MUTED} o={enter(t, b.zero, 0.35) * o}>
        4 位刻度：七个小数全舍成了 0
      </T>
      <Line y={40} bits={4} max={0.06} o={per} />
      <Dots y={40} values={OUT.slice(1)} bits={4} max={0.06} move={enter(t, b.row + 0.5, 1)} o={per} color={OK} />
      <T x={50} y={46} size={2.6} color={MUTED} o={per}>
        小数这一组单独定步长（刻度范围放大了看）
      </T>
      <T x={50} y={52} size={2.8} o={enter(t, b.more, 0.35) * o}>
        每组多存一个步长
      </T>
    </>
  )
}

function Last({ t, b }: StageProps) {
  if (t < b.drag - 0.3) return null
  return (
    <>
      <T x={50} y={20} size={3.6} weight={600} o={enter(t, b.drag - 0.2, 0.4)}>
        {ROUND_TITLE}
      </T>
      <Term x={50} y={31} word={BLIND_TITLE} size={3.6} o={enter(t, b.five - 0.2, 0.4)} scale={lerp(1.1, 1, spring(t, b.five))} />
      <T x={36} y={45} size={3.4} color={HI} weight={600} o={enter(t, b.size - 0.1, 0.4)}>
        估算大小
      </T>
      <T x={64} y={45} size={3.4} color={OK} weight={600} o={enter(t, b.loss - 0.1, 0.4)}>
        损失
      </T>
    </>
  )
}

function Stage(props: StageProps) {
  return (
    <>
      <Weights {...props} />
      <Rounding {...props} />
      <Coarse {...props} />
      <Outlier {...props} />
      <Last {...props} />
      <Words {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "量化",
  audio,
  timing,
  poster: timing.beats.three + 1.6,
  Stage,
  chapters: CHAPTERS,
}

export default function QuantizationFilm() {
  return <LessonFilm film={film} />
}
