import { rng } from "@/engine"

/*
 * 「循环网络」的计算，全在这一个文件里：实验、课文里引用的数、片子画的数，都从这里的函数来。
 *
 * 一个最简单的循环网络（没有训练过，权重是随机的），读 40 个字，每读一个字更新一次状态：
 *   h_t = tanh( W h_{t-1} + U x_t )          h_0 = 0
 * x_t 是这个字的向量（8 个数），h_t 是读完第 t 个字之后的状态（16 个数）。
 * W = g × Q，Q 是随机的正交矩阵：它对任何向量都恰好放大 g 倍（只转方向，长度统一乘 g）。g 是实验里唯一的旋钮。
 * 这样 W 的「大小」就是 g 一个数，不会因为随机抽到的矩阵不同而变。推导和上限见 docs/facts/representations/rnn.md。
 *
 * 实验量两个，都用「隔了 d 步」（d = t − 1）当横轴，都除以 d = 0 的值（所以起点恒为 1）：
 *   痕迹 kept[d]：把第一个字换成别的字，读到第 d + 1 个字时，状态和原来差多少（8 个替换字取平均）。
 *   回传 grad[d]：往 h_1 的随机方向推一下，h_{d+1} 平均动多少倍（∂h_{d+1}/∂h_1 的 Frobenius 范数 ÷ √16）。
 * 回传是训练时误差往回传的那条路上，每一步乘的那个矩阵连乘出来的大小（雅可比矩阵的连乘）。
 */

/** 40 个字：李白《静夜思》和孟浩然《春晓》，《全唐诗》的版本（public/data/corpus/tang-wujue.json）。 */
export const POEMS = [
  { author: "李白", title: "静夜思", text: "床前看月光，疑是地上霜。举头望山月，低头思故乡。" },
  { author: "孟浩然", title: "春晓", text: "春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。" },
]
/** 一个字一个元素，不含标点。 */
export const CHARS: string[] = POEMS.flatMap((p) => [...p.text].filter((c) => /[一-鿿]/.test(c)))
export const SEQ_LEN = CHARS.length

export const N_HIDDEN = 16
export const N_EMBED = 8
export const SEED = 20261208
/** 输入矩阵 U 的大小：字的向量进来的这一份有多强（弱，状态才不会一开始就被 tanh 压扁）。 */
export const INPUT_GAIN = 0.25
/** 同一套权重：W（16×16）和 U（16×8）。读多少个字都是这些，一个数不多。 */
export const PARAMS = N_HIDDEN * N_HIDDEN + N_HIDDEN * N_EMBED

/** 旋钮 g 的范围、起点。起点不是预测题问的 g（PREDICT_G），免得没押就先在读数里看到答案。 */
export const G_RANGE = { min: 0.2, max: 2, step: 0.01 }
export const G_DEFAULT = 0.9
/** 预测题问的 g。 */
export const PREDICT_G = 1
/** 「隔 10 步」「隔 30 步」：读数和目标里用的两个距离。 */
export const NEAR = 10
export const FAR = 30

type Mat = number[][]
type Vec = number[]

const matVec = (A: Mat, x: Vec): Vec => A.map((row) => row.reduce((s, a, j) => s + a * x[j], 0))

/** n×n 的随机正交矩阵：高斯矩阵做 Gram–Schmidt。 */
function orthogonal(n: number, r: ReturnType<typeof rng>): Mat {
  const rows: Vec[] = []
  while (rows.length < n) {
    let v = Array.from({ length: n }, () => r.normal())
    for (const q of rows) {
      const d = v.reduce((s, a, i) => s + a * q[i], 0)
      v = v.map((a, i) => a - d * q[i])
    }
    const len = Math.hypot(...v)
    if (len > 1e-6) rows.push(v.map((a) => a / len))
  }
  return rows
}

/** 固定的随机部分：正交矩阵 Q、输入矩阵 U、每个字的向量。只依赖种子。 */
const FIXED = (() => {
  const r = rng(SEED)
  const Q = orthogonal(N_HIDDEN, r)
  const U: Mat = Array.from({ length: N_HIDDEN }, () => Array.from({ length: N_EMBED }, () => r.normal(0, INPUT_GAIN / Math.sqrt(N_EMBED))))
  const vocab = [...new Set(CHARS)]
  const emb = new Map(vocab.map((c) => [c, Array.from({ length: N_EMBED }, () => r.normal())] as const))
  return { Q, U, emb, vocab }
})()
export const VOCAB = FIXED.vocab
/** 一个字的向量（8 个数，随机，固定）。 */
export const wordVector = (c: string): number[] => FIXED.emb.get(c)!

export interface Net {
  g: number
  W: Mat
}
/** 循环权重放大 g 倍的网络。 */
export const netAt = (g: number): Net => ({ g, W: FIXED.Q.map((row) => row.map((q) => q * g)) })
/** 单位正交矩阵 Q（测试用：它对每个向量保长）。 */
export const Q_MATRIX: Mat = FIXED.Q

/** 一个字进来的那一份：U x。 */
const drive = (c: string): Vec => matVec(FIXED.U, FIXED.emb.get(c)!)

/** 读进一个字：h = tanh(W h_prev + U x)。 */
export function step(net: Net, hPrev: Vec, c: string): Vec {
  const a = matVec(net.W, hPrev)
  const u = drive(c)
  return a.map((v, i) => Math.tanh(v + u[i]))
}

/** 读 chars，返回 h_1 … h_T（h_0 全是 0）。 */
export function read(net: Net, chars: string[]): Vec[] {
  const out: Vec[] = []
  let h: Vec = new Array(N_HIDDEN).fill(0)
  for (const c of chars) {
    h = step(net, h, c)
    out.push(h)
  }
  return out
}

const norm = (v: Vec) => Math.hypot(...v)

/** 把第一个字换成 alt，读完每一步状态差多少（欧氏距离）。 */
export function firstCharDiff(net: Net, alt: string, chars: string[] = CHARS): number[] {
  const a = read(net, chars)
  const b = read(net, [alt, ...chars.slice(1)])
  return a.map((h, t) => norm(h.map((x, i) => x - b[t][i])))
}

/** 拿来换第一个字的字：词表里除第一个字以外，每隔 5 个取一个，8 个。 */
export const ALTS: string[] = FIXED.vocab.filter((c) => c !== CHARS[0]).filter((_, i) => i % 5 === 0)

export interface Analysis {
  g: number
  /** h_1 … h_T，每个 16 个数 */
  states: Vec[]
  /** kept[d]：隔 d 步，第一个字的痕迹相对 d = 0 的比值；kept[0] = 1 */
  kept: number[]
  /** grad[d]：隔 d 步，回传信号的大小（雅可比连乘的 Frobenius 范数 ÷ √16）；grad[0] = 1 */
  grad: number[]
  /** g^d：g ≤ 1 时回传信号不会超过它 */
  bound: number[]
}

const cache = new Map<number, Analysis>()

/** 读一遍，算痕迹和回传。每次约 4 ms（16 个单元、40 个字、8 个替换字）。 */
export function analyze(g: number): Analysis {
  const key = Math.round(g * 1000)
  const hit = cache.get(key)
  if (hit) return hit
  const net = netAt(g)
  const states = read(net, CHARS)
  const diffs = ALTS.map((alt) => firstCharDiff(net, alt))
  const mean = (t: number) => diffs.reduce((s, d) => s + d[t], 0) / diffs.length
  const first = mean(0)
  const kept = Array.from({ length: SEQ_LEN }, (_, t) => mean(t) / first)
  // P = ∂h_{d+1}/∂h_1 = J_{d+1} … J_2，J_t = diag(1 − h_t²) W
  let P: Mat = Array.from({ length: N_HIDDEN }, (_, i) => Array.from({ length: N_HIDDEN }, (_, j) => (i === j ? 1 : 0)))
  const grad = [1]
  for (let t = 1; t < SEQ_LEN; t++) {
    const slope = states[t].map((h) => 1 - h * h)
    P = net.W.map((row, i) => P[0].map((_, j) => slope[i] * row.reduce((s, w, k) => s + w * P[k][j], 0)))
    grad.push(Math.sqrt(P.reduce((s, row) => s + row.reduce((a, v) => a + v * v, 0), 0) / N_HIDDEN))
  }
  const bound = Array.from({ length: SEQ_LEN }, (_, d) => Math.pow(g, d))
  const out = { g, states, kept, grad, bound }
  cache.set(key, out)
  return out
}

/** 每一步平均乘几：隔 d 步的回传信号的几何平均，grad[d]^(1/d)。 */
export const perStep = (a: Analysis, d = FAR) => Math.pow(a.grad[d], 1 / d)

// ── 画图和读数 ───────────────────────────────────────────────────────────────

/** 图的纵轴（对数）下限、上限；比下限小的画在下限上。 */
export const CURVE_Y = { min: 1e-6, max: 1000 }
export const floorY = (v: number) => (Number.isFinite(v) ? Math.max(v, CURVE_Y.min / 10) : CURVE_Y.max * 10)
/** [隔几步, 值] 的点列。 */
export const curve = (vals: number[]) => vals.map((v, d) => [d, floorY(v)] as const)

/** 还剩多少：不到 0.01% 就说不到；1 以上说几倍（两位小数，免得读数和闯关的门槛对不上）。 */
export function fRemain(v: number): string {
  if (!Number.isFinite(v)) return "发散"
  if (v < 1e-4) return "不到 0.01%"
  if (v < 1) {
    const p = v * 100
    if (p >= 99.5) return "99.9%"
    return `${p >= 10 ? Math.round(p) : p >= 9.95 ? p.toFixed(2) : p >= 0.995 ? p.toFixed(1) : p.toFixed(2)}%`
  }
  if (v < 10) return `${v.toFixed(2)} 倍`
  return `${Math.round(v)} 倍`
}
/** 每一步乘几。 */
export const fFactor = (v: number) => v.toFixed(2)
export const fG = (g: number) => g.toFixed(2)

// ── 闯关 ─────────────────────────────────────────────────────────────────────

export const GOALS = {
  /** 回传信号隔 30 步不到这个值：消失 */
  vanish: 1e-4,
  /** 回传信号隔 30 步比起点大这么多倍：爆炸 */
  explode: 2,
  /** 隔 30 步，痕迹和回传信号都落在 [lo, hi] 里：既没消失也没爆炸 */
  hold: { lo: 0.1, hi: 1 },
}

export function judge(a: Analysis) {
  const gr = a.grad[FAR]
  const ke = a.kept[FAR]
  return {
    vanish: gr < GOALS.vanish,
    explode: gr >= GOALS.explode,
    hold: gr >= GOALS.hold.lo && gr <= GOALS.hold.hi && ke >= GOALS.hold.lo && ke <= GOALS.hold.hi,
  }
}

/** 第三关的 g 的范围：在滑条的格点上扫出来的第一个和最后一个（也是连续的一段，测试守着）。 */
export const HOLD_WINDOW = (() => {
  const gs: number[] = []
  for (let g = G_RANGE.min; g <= G_RANGE.max + 1e-9; g += G_RANGE.step) gs.push(Math.round(g * 100) / 100)
  const ok = gs.filter((g) => judge(analyze(g)).hold)
  return { lo: ok[0], hi: ok[ok.length - 1], count: ok.length }
})()
/** 第二关开始成立的最小 g（滑条格点上）。 */
export const EXPLODE_FROM = (() => {
  for (let g = G_RANGE.min; g <= G_RANGE.max + 1e-9; g += G_RANGE.step) if (judge(analyze(Math.round(g * 100) / 100)).explode) return Math.round(g * 100) / 100
  return null
})()
/** 第一关成立的最大 g。 */
export const VANISH_UPTO = (() => {
  let best: number | null = null
  for (let g = G_RANGE.min; g <= G_RANGE.max + 1e-9; g += G_RANGE.step) {
    const r = Math.round(g * 100) / 100
    if (judge(analyze(r)).vanish) best = r
  }
  return best
})()

/** 实验下面那句话：现在是哪一种情况。只报实测的读数，不下「能不能学」的结论。 */
export function note(a: Analysis): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const gr = a.grad[FAR]
  const ke = a.kept[FAR]
  const g = fG(a.g)
  const j = judge(a)
  if (j.explode)
    return {
      tone: "bad",
      text: `g = ${g}：隔 ${FAR} 步，回传信号是起点的 ${fRemain(gr)}，到了闯关的 ${GOALS.explode} 倍门槛。如果真在训练时出现这样的放大，值得检查；这里没有训练。换字之后，状态差是 ${fRemain(ke)}：换字确实改变了状态，这里只量差别大小，能不能据此认出第一个字，要另做检验。`,
    }
  if (gr > 1)
    return {
      tone: "warn",
      text: `g = ${g}：隔 ${FAR} 步，回传信号是起点的 ${fRemain(gr)}，略高于起点，还没到 ${GOALS.explode} 倍的闯关门槛。逐步看，曲线有升有降。`,
    }
  if (j.hold)
    return { tone: "good", text: `g = ${g}：隔 ${FAR} 步，痕迹还剩 ${fRemain(ke)}，回传信号还剩 ${fRemain(gr)}，两项都在 ${GOALS.hold.lo * 100}% 到 ${GOALS.hold.hi * 100}% 的目标区间里。` }
  if (gr < GOALS.hold.lo)
    return {
      tone: "warn",
      text: `g = ${g}：隔 ${FAR} 步，回传信号只剩 ${fRemain(gr)}，痕迹只剩 ${fRemain(ke)}。每一步平均乘 ${fFactor(perStep(a))}。回传信号这么小，远处的梯度就很难让模型学到相隔这么远的联系。`,
    }
  return { tone: "neutral", text: `g = ${g}：隔 ${FAR} 步，痕迹还剩 ${fRemain(ke)}，回传信号还剩 ${fRemain(gr)}。` }
}
