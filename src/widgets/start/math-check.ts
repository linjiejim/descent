import { dot, matVec, rng } from "@/engine"
import { JIA, YI_START } from "@/widgets/math/vectors"
import { mapChapter } from "./map"

/*
 * The maths self-test of start/map: one question per lesson of 数学补给, in its order, each on the one idea that
 * lesson answers (docs/OUTLINE.md, 预备). A wrong pick shows why it is wrong and links to the lesson. Every number
 * in a question is computed here: the vectors question uses math/vectors' own 甲 and 乙, the others the engine or
 * plain arithmetic, and map.test.tsx checks each answer against the computation.
 */

export interface MathQuestion {
  /** The math lesson it stands for. */
  slug: string
  question: string
  options: string[]
  answer: number
  /** Why each wrong option is wrong; "" for the right one. */
  hints: string[]
  /** Why the right one is right, with the working. */
  explain: string
}

/** Up to two decimals, no trailing zeros, a real minus. */
const n = (v: number) => {
  const r = Math.round(v * 100) / 100
  return (Object.is(r, -0) ? 0 : r).toString().replace("-", "−")
}
const vec = (v: number[]) => `(${v.map(n).join(", ")})`

// ── 1 vectors: math/vectors' own 甲 (3, 1) and 乙 (1, 2) ──────────────────────
const V_DOT = dot(JIA, YI_START)
const V_PRODUCTS = JIA.map((a, i) => a * YI_START[i])
const V_ALL = [...JIA, ...YI_START].reduce((s, x) => s + x, 0)

// ── 2 matrices: a 2 × 2 matrix times a vector, row by row ─────────────────────
export const M_MAT = [
  [1, 2],
  [0, 1],
]
export const M_VEC = [1, 1]
const M_OUT = matVec(M_MAT, M_VEC)
/** Columns taken for rows: the transposed matrix times the vector. */
const M_SWAPPED = matVec(
  M_MAT[0].map((_, j) => M_MAT.map((row) => row[j])),
  M_VEC,
)
const M_ONE = M_OUT.reduce((s, x) => s + x, 0)

// ── 3 derivatives: f(x) = x² at x = 3 ─────────────────────────────────────────
export const D_X = 3
const D_SLOPE = 2 * D_X
const f = (x: number) => x * x
/** One small step each way: which side is lower. */
export const D_STEP = 0.1
export const D_LEFT = f(D_X - D_STEP)
export const D_RIGHT = f(D_X + D_STEP)

// ── 4 chain rule: y = (2x + 1)² at x = 1 ──────────────────────────────────────
export const C_X = 1
const C_INNER = 2 * C_X + 1
const C_OUTER = 2 * C_INNER // dy/du at u = 2x + 1
const C_INNER_SLOPE = 2 // du/dx
const C_SLOPE = C_OUTER * C_INNER_SLOPE

// ── 5 probability: three outcomes, two given ─────────────────────────────────
export const P_GIVEN = [0.5, 0.3]
const P_REST = 1 - P_GIVEN[0] - P_GIVEN[1]

// ── 6 logs: information in bits, −log₂ p ─────────────────────────────────────
export const L_P0 = 1 / 2
export const L_P1 = 1 / 8
const L_BITS0 = -Math.log2(L_P0)
const L_BITS1 = -Math.log2(L_P1)
const L_LINEAR = L_BITS0 * (L_P0 / L_P1)

// ── 7 statistics: the standard error of a mean goes as 1/√n ──────────────────
export const S_N0 = 100
export const S_N1 = 400
const S_RATIO = Math.sqrt(S_N0 / S_N1)

// ── 8 high dimensions: angles between random ±1 vectors ──────────────────────
export const H_DIM = 300
export const H_PAIRS = 1000
export const H_SEED = 20261208
export const H_BAND = 10 // degrees either side of 90°
/** Angles, in degrees, between H_PAIRS pairs of random vectors whose every number is +1 or −1. */
export const H_ANGLES = (() => {
  const r = rng(H_SEED)
  const sign = () => (r.next() < 0.5 ? -1 : 1)
  return Array.from({ length: H_PAIRS }, () => {
    const a = Array.from({ length: H_DIM }, sign)
    const b = Array.from({ length: H_DIM }, sign)
    // both have length √H_DIM, so the cosine is the dot product over H_DIM
    return (Math.acos(dot(a, b) / H_DIM) * 180) / Math.PI
  })
})()
export const H_SHARE = H_ANGLES.filter((a) => Math.abs(a - 90) <= H_BAND).length / H_PAIRS
const H_MIN = Math.min(...H_ANGLES)
const H_MAX = Math.max(...H_ANGLES)

/** The numbers the questions quote, for the tests and the text. */
export const CHECK_NUMBERS = {
  vDot: V_DOT,
  vProducts: V_PRODUCTS,
  vAll: V_ALL,
  mOut: M_OUT,
  mSwapped: M_SWAPPED,
  mOne: M_ONE,
  dSlope: D_SLOPE,
  cSlope: C_SLOPE,
  cOuter: C_OUTER,
  pRest: P_REST,
  lBits0: L_BITS0,
  lBits1: L_BITS1,
  lLinear: L_LINEAR,
  sRatio: S_RATIO,
  hShare: H_SHARE,
  hMin: H_MIN,
  hMax: H_MAX,
}

const pct = (v: number) => `${Math.round(v * 100)}%`
const deg = (v: number) => `${Math.round(v)}°`

/** Moves a question's right option (written first) to position `at`, its hint with it, so the answers don't all sit first. */
function place(q: MathQuestion, at: number): MathQuestion {
  const order = q.options.map((_, i) => i).filter((i) => i !== q.answer)
  order.splice(at, 0, q.answer)
  return { ...q, options: order.map((i) => q.options[i]), hints: order.map((i) => q.hints[i]), answer: at }
}

/** Where each question's right answer sits, in order. */
const ANSWER_AT = [1, 0, 2, 1, 0, 2, 1, 2]

const QUESTIONS: MathQuestion[] = [
  {
    slug: "vectors",
    question: `向量甲 = ${vec(JIA)}，乙 = ${vec(YI_START)}。它们的点积是多少？`,
    options: [n(V_DOT), vec(V_PRODUCTS), n(V_ALL)],
    answer: 0,
    hints: ["", `这是对应相乘的那一步，还差一步：把乘积加起来。点积是一个数，不是一个向量。`, `这是把四个数全加了起来。点积是同一个位置上的数先相乘，再把乘积相加。`],
    explain: `同一个位置上的数相乘，再加起来：${JIA.map((a, i) => `${n(a)} × ${n(YI_START[i])}`).join(" + ")} = ${n(V_DOT)}。`,
  },
  {
    slug: "matrices",
    question: `矩阵的第一行是 ${vec(M_MAT[0])}，第二行是 ${vec(M_MAT[1])}。用它乘向量 ${vec(M_VEC)}，得到什么？`,
    options: [vec(M_OUT), vec(M_SWAPPED), n(M_ONE)],
    answer: 0,
    hints: ["", `这是把矩阵的列当成了行来算。矩阵乘向量，是拿每一行和向量做点积。`, `矩阵乘向量得到的是一个新的向量，不是一个数：矩阵有几行，结果就有几个数。`],
    explain: `每一行和向量做一次点积，得到结果的一个数：第一行 ${n(M_MAT[0][0])} × ${n(M_VEC[0])} + ${n(M_MAT[0][1])} × ${n(M_VEC[1])} = ${n(M_OUT[0])}，第二行 ${n(M_MAT[1][0])} × ${n(M_VEC[0])} + ${n(M_MAT[1][1])} × ${n(M_VEC[1])} = ${n(M_OUT[1])}。`,
  },
  {
    slug: "derivatives",
    question: `f(x) = x²。在 x = ${n(D_X)} 这一点，导数是 ${n(D_SLOPE)}。要让 f 变小，x 该往哪边挪一小步？`,
    options: ["往小的方向挪", "往大的方向挪：导数是正的，就往正的方向走", "看不出来：导数只说明这里不是最低点"],
    answer: 0,
    hints: ["", `在这一点附近，导数是正的，说明 x 变大时 f 也变大。往大的方向挪，f 会变大：f(${n(D_X + D_STEP)}) = ${n(D_RIGHT)}，比 f(${n(D_X)}) = ${n(f(D_X))} 大。`, `在这一点附近，导数的正负说明了方向：正的，往小的方向挪一小步 f 就变小；负的，往大的方向挪。`],
    explain: `在 x = ${n(D_X)} 附近，导数是正的：x 变大，f 跟着变大。所以往反方向，也就是往小的方向挪一小步，f 变小：f(${n(D_X - D_STEP)}) = ${n(D_LEFT)}，比 ${n(f(D_X))} 小。`,
  },
  {
    slug: "chain-rule",
    question: `y = (2x + 1)²。在 x = ${n(C_X)} 这一点，x 变一点点，y 的变化率（也就是导数）是多少？`,
    options: [n(C_SLOPE), n(C_OUTER), n(C_INNER_SLOPE)],
    answer: 0,
    hints: ["", `这只是外面一层（平方）的变化率。里面的 2x + 1 也在变：x 变一点点，它变两倍那么多，还要再乘上 ${n(C_INNER_SLOPE)}。`, `这只是里面一层（2x + 1）的变化率。外面还套着一层平方，要再乘上平方这一层的变化率。`],
    explain: `函数套了两层，变化率一层层相乘（链式法则）：平方这一层在 2x + 1 = ${n(C_INNER)} 处的变化率是 ${n(C_OUTER)}，里面 2x + 1 的变化率是 ${n(C_INNER_SLOPE)}，相乘得 ${n(C_SLOPE)}。`,
  },
  {
    slug: "probability",
    question: `一个模型给下一个字只留了三种可能：「天」的概率 ${n(P_GIVEN[0])}，「地」的概率 ${n(P_GIVEN[1])}，「人」的概率是多少？`,
    options: [n(P_REST), "多少都行：概率只是打分，大小顺序对就行", "1：剩下的那一个一定会发生"],
    answer: 0,
    hints: ["", "所有可能的概率加起来要正好等于 1，否则就不是一个分布：「人」的概率由另外两个定下来了。", "「人」只是三种可能里的一种，另外两种也可能发生。加起来等于 1 的是三个概率的和。"],
    explain: `三种可能的概率加起来等于 1：1 − ${n(P_GIVEN[0])} − ${n(P_GIVEN[1])} = ${n(P_REST)}。`,
  },
  {
    slug: "logs-entropy",
    question: `信息量按「−log₂ 概率」算，单位是比特：猜中的概率是 1/2 时，信息量是 ${n(L_BITS0)} 比特。概率降到 1/8 时，信息量是多少？`,
    options: [`${n(L_BITS1)} 比特`, `${n(L_LINEAR)} 比特：概率变成四分之一，信息量就是四倍`, "1/8 比特"],
    answer: 0,
    hints: ["", `信息量是概率的负对数，不和概率成反比：1/8 是三个 1/2 连乘，信息量是三个 ${n(L_BITS0)} 相加。`, "概率越小，猜中越意外，信息量越大，不会比概率是 1/2 时还小。"],
    explain: `信息量 = −log₂ p。p = 1/8 时，−log₂(1/8) = ${n(L_BITS1)}：1/8 是三个 1/2 连乘，信息量就是三个 1 比特相加。`,
  },
  {
    slug: "statistics",
    question: `每次从一大批数据里随机抽 ${n(S_N0)} 个，算平均值。反复这么抽，平均值会上下波动，波动的大小叫标准误。改成每次抽 ${n(S_N1)} 个，标准误大约变成原来的多少？`,
    options: ["一半", `四分之一：样本数变成 ${n(S_N1 / S_N0)} 倍，标准误就变成 1/${n(S_N1 / S_N0)}`, "不变：标准误只看数据本身有多散"],
    answer: 0,
    hints: ["", `标准误随样本数的平方根变小，不是随样本数本身：样本数变成 ${n(S_N1 / S_N0)} 倍，标准误变成 1/√${n(S_N1 / S_N0)} = 1/${n(Math.sqrt(S_N1 / S_N0))}。`, "数据有多散决定了起点，样本越多，平均值越稳：标准误 = 数据的标准差 ÷ √样本数。"],
    explain: `标准误 = 数据的标准差 ÷ √样本数。样本数从 ${n(S_N0)} 变成 ${n(S_N1)}，标准误变成 √(${n(S_N0)}/${n(S_N1)}) = ${n(S_RATIO)}，也就是一半。`,
  },
  {
    slug: "high-dimensions",
    question: `随机取两个 ${n(H_DIM)} 维的向量，每个数独立地、各有一半机会取 +1 或 −1。它们的夹角通常是多少？`,
    options: ["接近 90°：几乎互相垂直", "什么角度都常见：0° 到 180° 差不多一样多", "接近 0°：维度越高，越容易方向一致"],
    answer: 0,
    hints: ["", `在纸上均匀地抽两个方向，各个角度区间一样常见；这里的 ${n(H_DIM)} 维向量不是这样，夹角大多靠近 90°。用种子 ${H_SEED} 抽 ${n(H_PAIRS)} 对，夹角最小 ${deg(H_MIN)}、最大 ${deg(H_MAX)}。`, `正好相反：每个位置上的乘积 +1 和 −1 大致一半一半，加起来互相抵消，点积接近 0，夹角接近 90°。`],
    explain: `每个位置的乘积随机是 +1 或 −1，加起来大多互相抵消，点积比两个长度的乘积小得多。用种子 ${H_SEED} 抽 ${n(H_PAIRS)} 对，${pct(H_SHARE)} 的夹角在 ${90 - H_BAND}° 到 ${90 + H_BAND}° 之间。`,
  },
]

export const MATH_CHECK: MathQuestion[] = QUESTIONS.map((q, i) => place(q, ANSWER_AT[i]))

/** The math lesson a question stands for, from the catalogue. */
export const lessonOf = (slug: string) => {
  const l = mapChapter("math").lessons.find((x) => x.lesson.slug === slug)
  if (!l) throw new Error(`math/${slug} is not in the curriculum`)
  return l
}
