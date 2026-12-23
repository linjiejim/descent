import { trace } from "@/lab/colors"
import { BUDGET, big, cost, coreMacs, crossover, gb, matrixCells, mlpMacs, neededScores } from "@/widgets/attention/attention-cost"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Draw, Svg, T, Term, chaptersOf, enter, lerp, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 注意力的代价, five chapters. All numbers come from the lesson's formulas (attention-cost.ts).
 * 1 一张打分表: the 12-token line's 12 × 12 grid appears; 「翻一倍」 the grid grows to 24 × 24 (the old one stays as
 *   its top-left quarter); 「约一半」 the cells above the diagonal fade (causal mask).
 *   → the triangle carries over: it is chapter 2's triangle.
 * 2 逐个生成: the triangle fills row by row, the newest row orange; 「平方涨」 the area is labelled n(n+1)/2.
 *   → the grid slides left and shrinks away as two curves take its place.
 * 3 大头: log-log curves of one layer, width 768: scoring-and-mixing (slope 2) and MLP (slope 1) draw themselves;
 *   the crossing is marked at 「六千个」.
 * 4 显存: bars in GB for 131072 tokens: whole score matrix (275 GB) against the 24 GB budget; 「分块」 the bar
 *   collapses; the multiply-add number under it does not move.
 * 5 动手: the sliders' names, the two budget bars, the timing experiment.
 */

const MUTED = "var(--muted-foreground)"
const FG = "var(--foreground)"
const SUNK = "var(--muted)"
const KEPT = trace.data
const NEW = trace.loss
const MLP = trace.weights

const TOKENS = [..."床前看月光，疑是地上霜。床前看月光，疑是地上霜。"]
const EXAMPLE = { T: 131072, L: 12, C: 768, h: 8, B: 1, chunked: false }
const COST = cost(EXAMPLE)
const CHUNKED = cost({ ...EXAMPLE, chunked: true })

type P = StageProps

/** Chapters 1 and 2 share one grid: 24 × 24 cells of side S, its top-left at (X0, Y0). */
const S = 1.75
const X0 = 29
const Y0 = 10

function Grid({ t, b, still }: P) {
  if (t > b.other + 0.8) return null
  const out = 1 - enter(t, b.other - 0.2, 0.6)
  const appear = enter(t, b.pairs - 0.3, 0.6)
  const grown = enter(t, b.twice, still ? 0.01 : 1.2)
  const masked = enter(t, b.half - 0.2, 0.5)
  // chapter 2: rows 13…24 arrive one by one
  const gen = t >= b.one
  const rows = gen ? Math.min(24, 6 + Math.floor(Math.max(0, t - b.one) / ((b.square - b.one) / 18))) : 24
  const big12 = lerp(2, 1, grown)
  const cells = []
  for (let r = 0; r < 24; r++)
    for (let c = 0; c < 24; c++) {
      const old = r < 12 && c < 12
      const o = old ? appear : grown
      if (o <= 0.001) continue
      const lower = c <= r
      const newest = gen && r === rows - 1
      const shown = gen ? lower && r < rows : true
      const fill = !shown ? SUNK : newest ? NEW : KEPT
      const dim = !gen && !lower ? lerp(0.55, 0.1, masked) : gen && !shown ? 0.6 : newest ? 1 : 0.55
      cells.push(<rect key={`${r}-${c}`} x={X0 + c * S * big12 + 0.12} y={Y0 + r * S * big12 + 0.12} width={S * big12 - 0.24} height={S * big12 - 0.24} rx={0.25} fill={fill} opacity={o * dim * out} />)
    }
  const n = grown > 0.5 ? 24 : 12
  return (
    <>
      <Svg>{cells}</Svg>
      {TOKENS.slice(0, n).map((ch, i) => (
        <T key={i} x={X0 - 1.4} y={Y0 + (i + 0.5) * S * big12} size={n === 12 ? 2.4 : 1.5} color={MUTED} o={appear * out}>
          {ch}
        </T>
      ))}
      <T x={14} y={20} size={2.6} color={MUTED} o={span(t, b.pairs, b.one, 0.4, 0.4) * out}>
        行：查询
      </T>
      <T x={14} y={24} size={2.6} color={MUTED} o={span(t, b.pairs, b.one, 0.4, 0.4) * out}>
        列：键
      </T>
      <T x={14} y={32} size={3} weight={600} o={span(t, b.mac, b.one, 0.3, 0.4) * out}>
        乘加
      </T>
      <T x={14} y={36} size={2.4} color={MUTED} o={span(t, b.mac, b.one, 0.3, 0.4) * out}>
        乘一次、加一次
      </T>
      <T x={14} y={44} size={2.6} o={span(t, b.each, b.one, 0.3, 0.4) * out}>
        每层每头一张
      </T>
      <Term x={86} y={18} word="打分矩阵" gloss="长度 × 长度" size={3.6} o={span(t, b.matrix, b.one, 0.3, 0.4) * out} />
      <T x={86} y={31} size={3} o={span(t, b.n12, b.twice, 0.3, 0.3) * out}>
        12 个 token
      </T>
      <T x={86} y={36} size={4.4} weight={600} o={span(t, b.c144, b.twice, 0.3, 0.3) * out}>
        {matrixCells(12)} 格
      </T>
      <T x={86} y={31} size={3} o={span(t, b.twice + 0.2, b.half - 0.4, 0.3, 0.3) * out}>
        24 个 token
      </T>
      <T x={86} y={36} size={4.4} weight={600} o={span(t, b.c576, b.half - 0.4, 0.3, 0.3) * out}>
        {matrixCells(24)} 格
      </T>
      <T x={86} y={42} size={3.4} color={NEW} o={span(t, b.four, b.half - 0.4, 0.3, 0.3) * out} scale={lerp(1.25, 1, spring(t, b.four))}>
        是 144 的 4 倍
      </T>
      <T x={86} y={32} size={3} o={span(t, b.half, b.one, 0.4, 0.4) * out}>
        要算的约一半
      </T>
      <T x={86} y={38} size={3.4} weight={600} o={span(t, b.still, b.one, 0.3, 0.4) * out}>
        仍是平方
      </T>
      {/* chapter 2 */}
      <Term x={86} y={17} word="KV 缓存" gloss="存下键和值" size={3.6} o={enter(t, b.cache) * out} />
      <T x={86} y={29} size={3} o={enter(t, b.onerow) * out}>
        这一步：{rows} 格
      </T>
      <T x={86} y={35} size={3} o={enter(t, b.longrow) * out}>
        累计：{neededScores(rows)} 格
      </T>
      <T x={86} y={43} size={3.2} weight={600} o={enter(t, b.square) * out}>
        累计随长度平方涨
      </T>
    </>
  )
}

// chapter 3: one layer, width 768, both axes logarithmic
const C = 768
const AT = crossover(C)
const PX = (T_: number) => 18 + ((Math.log2(T_) - 9) / (17 - 9)) * 58
const PY = (m: number) => 48 - ((Math.log10(m) - 8) / (13.5 - 8)) * 36
const path = (f: (T_: number) => number) => Array.from({ length: 33 }, (_, i) => 2 ** (9 + i * 0.25)).map((x, i) => `${i ? "L" : "M"}${PX(x).toFixed(2)} ${PY(f(x)).toFixed(2)}`).join("")

function Curves({ t, b }: P) {
  if (t < b.other - 0.1 || t > b.mem + 0.6) return null
  const o = Math.min(enter(t, b.other, 0.6), 1 - enter(t, b.mem - 0.1, 0.5))
  const mlp = Math.max(0, Math.min(1, (t - b.mlp) / 1.4))
  const core = Math.max(0, Math.min(1, (t - b.short) / 1.6))
  return (
    <>
      <Svg>
        <path d="M18 12V48H76" stroke={MUTED} strokeWidth={0.22} fill="none" opacity={o} />
        <g opacity={o} fill="none" strokeWidth={0.55}>
          <Draw d={path((x) => mlpMacs(x, C))} p={mlp} stroke={MLP} />
          <Draw d={path((x) => coreMacs(x, C))} p={core} stroke={NEW} />
        </g>
        <path d={`M${PX(AT)} 14V48`} stroke={FG} strokeWidth={0.22} strokeDasharray="1 0.8" opacity={o * enter(t, b.point)} />
        <circle cx={PX(AT)} cy={PY(mlpMacs(AT, C))} r={0.9 * spring(t, b.point)} fill={FG} opacity={o * enter(t, b.point, 0.1)} />
      </Svg>
      <T x={47} y={52} size={2.4} color={MUTED} o={o}>
        长度（token，对数）
      </T>
      <T x={19} y={10} size={2.4} color={MUTED} anchor="start" o={o}>
        一层的乘加次数（对数），宽 768
      </T>
      <Term x={88} y={22} word="MLP" gloss="逐位置计算" size={3.6} color={MLP} o={o * enter(t, b.mlp)} />
      <T x={88} y={31} size={2.6} color={MLP} o={o * enter(t, b.linear)}>
        直线涨
      </T>
      <T x={88} y={38} size={2.6} color={NEW} o={o * enter(t, b.short)}>
        打分和加权平均
      </T>
      <T x={88} y={42} size={2.6} color={NEW} o={o * enter(t, b.short)}>
        平方涨
      </T>
      <T x={PX(AT) + 2} y={44} size={3.2} weight={600} anchor="start" o={o * enter(t, b.point)}>
        约 {Math.round((AT + 1) / 1000) * 1000} 个 token
      </T>
    </>
  )
}

// chapter 4: memory of the score matrix against the budget, in GB
const FULL = 64
const gbW = (bytes: number) => (bytes / COST.scoreBytes) * FULL

function Memory({ t, b }: P) {
  if (t < b.mem - 0.1 || t > b.lab + 0.6) return null
  const o = Math.min(enter(t, b.mem, 0.5), 1 - enter(t, b.lab - 0.1, 0.5))
  const grow = enter(t, b.book, 1.2)
  const chunk = enter(t, b.block, 0.9)
  const w = gbW(COST.scoreBytes) * grow * (1 - chunk)
  const x = 18
  return (
    <>
      <T x={x} y={13} size={2.8} anchor="start" o={o}>
        12 层、宽 768、8 个头，读 131072 个 token
      </T>
      <T x={x} y={17.5} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.how - 0.6)}>
        每个数 2 字节；打分矩阵只算一层的
      </T>
      <Svg>
        <rect x={x} y={22} width={Math.max(0.01, w)} height={6} rx={0.6} fill={NEW} stroke="none" opacity={w > 0.1 ? o : 0} />
        <path d={`M${x + gbW(BUDGET.bytes)} 20V40`} stroke={FG} strokeWidth={0.25} strokeDasharray="1 0.8" opacity={o * enter(t, b.g275)} />
        <rect x={x} y={32} width={gbW(COST.kvBytes) * grow} height={6} rx={0.6} fill={KEPT} stroke="none" opacity={grow > 0.02 ? o : 0} />
      </Svg>
      <T x={x - 1.5} y={25} size={2.4} anchor="end" o={o}>
        打分矩阵
      </T>
      <T x={x - 1.5} y={35} size={2.4} anchor="end" o={o}>
        KV 缓存
      </T>
      <T x={x + FULL + 1.5} y={25} size={3.4} weight={600} anchor="start" o={o * enter(t, b.g275) * (1 - chunk)}>
        {gb(COST.scoreBytes)}
      </T>
      <T x={x + gbW(BUDGET.bytes) + 2} y={25} size={3} anchor="start" o={o * chunk}>
        分块算：几乎不占
      </T>
      <T x={x + gbW(BUDGET.bytes) + 2} y={35} size={3} anchor="start" o={o * enter(t, b.kvbar)}>
        {gb(COST.kvBytes)}
      </T>
      <T x={x + gbW(BUDGET.bytes)} y={42} size={2.4} o={o * enter(t, b.g275)}>
        预算 {gb(BUDGET.bytes)}
      </T>
      <Term x={82} y={34} word="FlashAttention" gloss="分块计算注意力" size={3} o={o * enter(t, b.name)} />
      <T x={50} y={48} size={3.4} weight={600} o={o * enter(t, b.save)}>
        读一遍的乘加：{big(COST.macs)}次 → {big(CHUNKED.macs)}次
      </T>
      <T x={50} y={52.6} size={2.6} color={MUTED} o={o * enter(t, b.nochange)}>
        省显存和读写，计算量的阶不变
      </T>
    </>
  )
}

const KNOBS = ["长度", "层数", "头数", "宽度", "批大小"]

function Labs({ t, b }: P) {
  if (t < b.lab - 0.1) return null
  const o = enter(t, b.lab, 0.5)
  const bars = enter(t, b.bars, 0.5)
  return (
    <>
      <T x={50} y={12} size={3.6} weight={600} o={o * enter(t, b.budget)}>
        预算：显存 {gb(BUDGET.bytes)}，乘加 {big(BUDGET.macs)}次
      </T>
      {KNOBS.map((k, i) => (
        <T key={k} x={18 + i * 16} y={21} size={3.2} o={enter(t, b.knobs + i * 0.3)}>
          {k}
        </T>
      ))}
      <Svg>
        <rect x={18} y={27} width={64} height={4} rx={0.6} fill={SUNK} opacity={o} />
        <rect x={18} y={27} width={(64 * CHUNKED.bytes * enter(t, b.abook, 1)) / BUDGET.bytes} height={4} rx={0.6} fill={NEW} opacity={o} />
        <rect x={18} y={34} width={64} height={4} rx={0.6} fill={SUNK} opacity={o} />
        <rect x={18} y={34} width={(64 * CHUNKED.macs * enter(t, b.abook, 1)) / BUDGET.macs} height={4} rx={0.6} fill={KEPT} opacity={o} />
      </Svg>
      <T x={16.5} y={29} size={2.4} anchor="end" o={o}>
        显存
      </T>
      <T x={16.5} y={36} size={2.4} anchor="end" o={o}>
        乘加
      </T>
      <T x={83.5} y={29} size={2.4} anchor="start" color={MUTED} o={enter(t, b.abook, 0.5)}>
        {gb(CHUNKED.bytes)}
      </T>
      <T x={83.5} y={36} size={2.4} anchor="start" color={MUTED} o={enter(t, b.abook, 0.5)}>
        {big(CHUNKED.macs)}
      </T>
      <T x={50} y={55 - 8.5} size={2.4} color={MUTED} o={bars}>
        条里画的是上一章那个模型，分块算
      </T>
      <T x={50} y={42.5} size={2.8} o={bars}>
        看哪一块最长
      </T>
      <T x={50} y={51.5} size={3.2} weight={600} o={enter(t, b.measure)}>
        再量一量：长度翻倍，慢几倍
      </T>
    </>
  )
}

export function Stage(p: P) {
  const { t, b } = p
  return (
    <>
      <ChapterMark t={t} chapters={CHAPTERS} />
      <T x={50} y={28} size={4.4} weight={600} o={1 - enter(t, b.pairs - 0.5, 0.4)}>
        读得越长，为什么越贵？
      </T>
      <Grid {...p} />
      <Curves {...p} />
      <Memory {...p} />
      <Labs {...p} />
    </>
  )
}

export const film: LessonFilmDef = { title: "注意力的代价", audio, timing, poster: timing.beats.c576 + 1.2, Stage, chapters: CHAPTERS }

export default function Film() {
  return <LessonFilm film={film} />
}
