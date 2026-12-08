/*
 * 「什么时候不需要深度学习」: four problems, each with a dataset made here from a fixed seed, and the method classes a
 * reader can pick for it. Every candidate is trained on the training rows and scored on held-out rows it never saw:
 *   写规则        the rule the data was made from, when there is one (only the shipping fee)
 *   线性模型      the engine's Linear, trained with AdamW (mse for a number, bceWithLogits for yes / no)
 *   树模型集成    gradient-boosted trees (which-gbdt.ts)
 *   神经网络      the engine's MLP, two hidden layers of 32, ReLU, AdamW, minibatches
 * Inputs are standardised with the training rows' mean and spread (the trees don't need it, and get the raw ones).
 * Everything is a pure function of the seeds below; the lab runs the same generators the tests do.
 */
import { AdamW, Linear, MLP, bceWithLogits, mse, noGrad, rng, tensor, type Rng } from "@/engine"
import { boost, boostSteps, boostedPredict, BOOST_DEFAULTS, type Boosted, type Task } from "./which-gbdt"

export type MethodId = "rule" | "linear" | "trees" | "net"
export type CaseId = "fee" | "renew" | "sales" | "wave"

export const METHODS: Record<MethodId, { label: string; short: string }> = {
  rule: { label: "写规则", short: "规则" },
  linear: { label: "线性模型", short: "线性" },
  trees: { label: "树模型集成", short: "树集成" },
  net: { label: "神经网络", short: "神经网络" },
}
export const METHOD_ORDER: MethodId[] = ["rule", "linear", "trees", "net"]

export interface Dataset {
  task: Task
  columns: string[]
  xTrain: number[][]
  yTrain: number[]
  xTest: number[][]
  yTest: number[]
}

/** What one case is, and the one condition the reader can change on it. */
export interface CaseDef {
  id: CaseId
  title: string
  /** the problem as it reaches you */
  brief: string
  /** what the score is: 平均错多少 (lower is better) or 准确率 (higher is better) */
  metric: "mae" | "accuracy"
  unit: string
  /** methods that apply (写规则 only where a rule exists) */
  methods: MethodId[]
  /** the condition switch: its label, and what the switch changes */
  variant: { label: string; on: string; off: string }
}

// ── the rule: a shipping fee table ───────────────────────────────────────────
/** 首重 (up to 1 kg) and 续重 (each further kg or part of one), yuan, by zone. */
export const FEE_TABLE = [
  { zone: "同城", first: 8, extra: 2 },
  { zone: "省内", first: 10, extra: 3 },
  { zone: "邻省", first: 12, extra: 5 },
  { zone: "远途", first: 15, extra: 8 },
] as const
/** 续重 after the price change the variant applies: one yuan more per kg everywhere. */
export const FEE_RISE = 1

export function feeRule(weight: number, zone: number, rise = 0): number {
  const z = FEE_TABLE[zone]
  const extraKg = Math.max(0, Math.ceil(weight - 1e-9) - 1)
  return z.first + extraKg * (z.extra + rise)
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d

function feeRows(r: Rng, n: number, rise: number) {
  const x: number[][] = []
  const y: number[] = []
  for (let i = 0; i < n; i++) {
    // most parcels are light: a log-uniform weight between 0.1 and 20 kg
    const w = round(Math.exp(r.uniform(Math.log(0.1), Math.log(20))), 2)
    const zone = r.int(4)
    x.push([w, ...FEE_TABLE.map((_, k) => (k === zone ? 1 : 0))])
    y.push(feeRule(w, zone, rise))
  }
  return { x, y }
}

// ── tabular: will a subscriber renew ─────────────────────────────────────────
export const RENEW_COLUMNS = ["用了几个月", "月费", "上月登录天数", "近三月投诉次数", "自动续费", "年龄", "绑定设备数", "用过几张优惠券"]
/** columns with nothing to do with renewing, as a real export carries them */
export const RENEW_NOISE = ["用户编号尾数", "注册那天星期几", "头像编号", "推荐渠道编号"]

/** The hidden rule the labels come from: thresholds and one interaction, plus noise. */
function renewScore(c: number[]) {
  const [months, fee, logins, complaints, auto, , devices] = c
  return (
    2.2 * (logins >= 10 ? 1 : 0) +
    1.4 * auto -
    2.2 * (complaints >= 2 ? 1 : 0) +
    1.2 * (months >= 12 ? 1 : 0) -
    1.8 * (fee >= 99 && logins < 18 ? 1 : 0) +
    0.9 * (devices >= 3 ? 1 : 0) -
    2.2
  )
}

function renewRows(r: Rng, n: number, noiseCols: boolean) {
  const x: number[][] = []
  const y: number[] = []
  const fees = [29, 49, 79, 99, 129]
  for (let i = 0; i < n; i++) {
    const c = [
      1 + r.int(48),
      fees[r.int(fees.length)],
      r.int(31),
      Math.min(5, Math.floor(-Math.log(1 - r.next()) * 0.9)),
      r.next() < 0.45 ? 1 : 0,
      18 + r.int(53),
      1 + r.int(5),
      r.int(11),
    ]
    const noise = [r.int(100), 1 + r.int(7), r.int(10), r.int(12)]
    // logistic noise on the score: the same columns don't always give the same answer
    const u = r.next()
    const z = renewScore(c) + Math.log(u / (1 - u)) * 0.6
    x.push(noiseCols ? [...c, ...noise] : c)
    y.push(z > 0 ? 1 : 0)
  }
  return { x, y }
}

// ── a little data: cold drinks a small shop sells ────────────────────────────
export const SALES_COLUMNS = ["最高气温", "周末", "下雨", "附近有活动", "减价（%）"]
/** Cups a day on average: warmer sells more; rain cuts it, and cuts more on hot days; weekends, events and discounts add. */
export function salesTruth(c: number[]) {
  const [temp, weekend, rain, event, discount] = c
  return 30 + 5 * (temp - 15) - rain * (10 + 2.5 * (temp - 15)) + 18 * weekend + 15 * event + 0.8 * discount
}
export const SALES_NOISE = 12
function salesRows(r: Rng, n: number) {
  const x: number[][] = []
  const y: number[] = []
  for (let i = 0; i < n; i++) {
    const c = [15 + r.int(24), r.next() < 2 / 7 ? 1 : 0, r.next() < 0.3 ? 1 : 0, r.next() < 0.15 ? 1 : 0, [0, 10, 20][r.int(3)]]
    x.push(c)
    y.push(Math.max(0, Math.round(salesTruth(c) + r.normal(0, SALES_NOISE))))
  }
  return { x, y }
}

// ── a raw signal: a vibration waveform ───────────────────────────────────────
export const WAVE_LEN = 64
/**
 * One waveform and what it is made of: a slow sway, noise, and (a faulty machine) a faint high-pitched hum all the
 * way through. The film draws the parts; everything else uses the sum.
 */
export function waveParts(r: Rng, faulty: boolean) {
  const f = r.uniform(0.02, 0.06)
  const a = r.uniform(0.5, 1.5)
  const ph = r.uniform(0, 2 * Math.PI)
  const h = faulty ? { f: r.uniform(0.3, 0.4), a: r.uniform(0.25, 0.5), ph: r.uniform(0, 2 * Math.PI) } : null
  const sway: number[] = []
  const hum: number[] = []
  const total: number[] = []
  for (let t = 0; t < WAVE_LEN; t++) {
    sway.push(a * Math.sin(2 * Math.PI * f * t + ph))
    const noise = r.normal(0, 0.3)
    hum.push(h ? h.a * Math.sin(2 * Math.PI * h.f * t + h.ph) : 0)
    total.push(round(sway[t] + noise + hum[t], 3))
  }
  return { sway, hum, total }
}
export const waveform = (r: Rng, faulty: boolean): number[] => waveParts(r, faulty).total

/** The hand-made feature the variant swaps in: how much the signal jumps from one sample to the next. */
export function roughness(s: number[]): number {
  let e = 0
  for (let t = 1; t < s.length; t++) e += (s[t] - s[t - 1]) ** 2
  return e
}
function waveRows(r: Rng, n: number, feature: boolean) {
  const x: number[][] = []
  const y: number[] = []
  for (let i = 0; i < n; i++) {
    const faulty = r.next() < 0.5
    const s = waveform(r, faulty)
    x.push(feature ? [roughness(s)] : s)
    y.push(faulty ? 1 : 0)
  }
  return { x, y }
}

// ── the four cases ───────────────────────────────────────────────────────────
export const SIZES = { fee: [300, 1000], renew: [2000, 2000], sales: [20, 500], salesMore: [2000, 500], wave: [2000, 1000] } as const
/** Rows held out for scoring, the same with the switch on or off. */
export const TEST_ROWS: Record<CaseId, number> = { fee: SIZES.fee[1], renew: SIZES.renew[1], sales: SIZES.sales[1], wave: SIZES.wave[1] }

export const CASES: CaseDef[] = [
  {
    id: "fee",
    title: "算运费",
    brief: "按重量和寄送区域算快递费。公司有一张价目表，也存着 300 条按它算好的历史订单。",
    metric: "mae",
    unit: "元",
    methods: ["rule", "linear", "trees", "net"],
    variant: { label: "价目表改了：续重每公斤涨 1 元", on: "新价目表；模型不重训，按新价复测", off: "原来的价目表" },
  },
  {
    id: "renew",
    title: "猜续订",
    brief: "预测会员下个月续不续订。导出了 2000 个老会员的资料表，每人 12 列，标好了续没续。",
    metric: "accuracy",
    unit: "%",
    methods: ["linear", "trees", "net"],
    variant: { label: "去掉预先挑出的 4 列无关的列", on: "只留 8 列", off: "12 列都用" },
  },
  {
    id: "sales",
    title: "估销量",
    brief: "一家新开的小店想估明天卖几杯冷饮。只记了 20 天，每天 5 列：最高气温、是不是周末、下没下雨、附近有没有活动、减价多少。",
    metric: "mae",
    unit: "杯",
    methods: ["linear", "trees", "net"],
    variant: { label: "换用独立生成的 2000 天训练数据", on: "2000 天（独立生成）", off: "20 天" },
  },
  {
    id: "wave",
    title: "听故障",
    brief: "从振动传感器录下的一段波形（64 个采样点）判断机器有没有故障。有 2000 段标好的波形。",
    metric: "accuracy",
    unit: "%",
    methods: ["linear", "trees", "net"],
    variant: { label: "先人工算一个特征：相邻两点的差各自平方再加起来", on: "只用这一个特征", off: "64 个原始采样点" },
  },
]
export const caseById = (id: CaseId) => CASES.find((c) => c.id === id)!

/** The seeds: one per case and condition, so every reader gets the same rows. */
const SEED: Record<CaseId, number> = { fee: 101, renew: 202, sales: 303, wave: 404 }

/** `seed` is the case's own unless a test asks for another draw (to see whether a result holds on other rows). */
export function makeDataset(id: CaseId, variant: boolean, seed = SEED[id]): Dataset {
  const r = rng(seed)
  if (id === "fee") {
    // the variant is the same orders priced on the new table: the models were trained on the old one
    const train = feeRows(r, SIZES.fee[0], 0)
    const test = feeRows(r, SIZES.fee[1], variant ? FEE_RISE : 0)
    return { task: "regression", columns: ["重量", ...FEE_TABLE.map((z) => z.zone)], xTrain: train.x, yTrain: train.y, xTest: test.x, yTest: test.y }
  }
  if (id === "renew") {
    const train = renewRows(r, SIZES.renew[0], !variant)
    const test = renewRows(r, SIZES.renew[1], !variant)
    return { task: "classification", columns: variant ? RENEW_COLUMNS : [...RENEW_COLUMNS, ...RENEW_NOISE], xTrain: train.x, yTrain: train.y, xTest: test.x, yTest: test.y }
  }
  if (id === "sales") {
    const big = rng(seed + 1)
    const train = variant ? salesRows(big, SIZES.salesMore[0]) : salesRows(r, SIZES.sales[0])
    // the same held-out days either way
    const test = salesRows(rng(seed + 2), SIZES.sales[1])
    return { task: "regression", columns: SALES_COLUMNS, xTrain: train.x, yTrain: train.y, xTest: test.x, yTest: test.y }
  }
  const train = waveRows(r, SIZES.wave[0], variant)
  const test = waveRows(r, SIZES.wave[1], variant)
  return { task: "classification", columns: variant ? ["差值的平方和"] : Array.from({ length: WAVE_LEN }, (_, t) => `第 ${t + 1} 点`), xTrain: train.x, yTrain: train.y, xTest: test.x, yTest: test.y }
}

// ── training ─────────────────────────────────────────────────────────────────
interface Scaler {
  mean: number[]
  std: number[]
}
function scaler(X: number[][]): Scaler {
  const d = X[0].length
  const mean = Array.from({ length: d }, (_, c) => X.reduce((a, row) => a + row[c], 0) / X.length)
  const std = Array.from({ length: d }, (_, c) => Math.sqrt(X.reduce((a, row) => a + (row[c] - mean[c]) ** 2, 0) / X.length) || 1)
  return { mean, std }
}
const scale = (s: Scaler, X: number[][]) => X.map((row) => row.map((v, c) => (v - s.mean[c]) / s.std[c]))

export type Predictor = (X: number[][]) => number[]

export const NET = { hidden: 32, lr: 3e-3, weightDecay: 1e-4, batch: 32, steps: 2000 }
export const LINEAR = { lr: 0.05, steps: 600 }

/**
 * A model trained step by step: each `next()` does a slice of the work and reports how far along it is (0–1);
 * the last value is the predictor. The lab spreads these over frames; the tests run them straight through.
 */
export type Training = Generator<number, Predictor>

function* trainLinear(ds: Dataset, seed: number): Training {
  const s = scaler(ds.xTrain)
  const X = scale(s, ds.xTrain)
  const yS = ds.task === "regression" ? scaler(ds.yTrain.map((v) => [v])) : { mean: [0], std: [1] }
  const y = ds.yTrain.map((v) => (v - yS.mean[0]) / yS.std[0])
  const model = new Linear(X[0].length, 1, rng(seed))
  const opt = new AdamW(model.parameters(), { lr: LINEAR.lr, weightDecay: 0 })
  const x = tensor(X.flat(), [X.length, X[0].length])
  for (let step = 0; step < LINEAR.steps; step++) {
    const out = model.forward(x)
    const loss = ds.task === "regression" ? mse(out, y) : bceWithLogits(out, y)
    opt.zeroGrad()
    loss.backward()
    opt.step()
    if (step % 50 === 49) yield (step + 1) / LINEAR.steps
  }
  return (rows) =>
    noGrad(() => {
      const z = model.forward(tensor(scale(s, rows).flat(), [rows.length, rows[0].length])).data
      return Array.from(z, (v) => (ds.task === "regression" ? v * yS.std[0] + yS.mean[0] : 1 / (1 + Math.exp(-v))))
    })
}

function* trainNet(ds: Dataset, seed: number): Training {
  const r = rng(seed)
  const s = scaler(ds.xTrain)
  const X = scale(s, ds.xTrain)
  const yS = ds.task === "regression" ? scaler(ds.yTrain.map((v) => [v])) : { mean: [0], std: [1] }
  const y = ds.yTrain.map((v) => (v - yS.mean[0]) / yS.std[0])
  const d = X[0].length
  const net = new MLP([d, NET.hidden, NET.hidden, 1], r, "relu")
  const opt = new AdamW(net.parameters(), { lr: NET.lr, weightDecay: NET.weightDecay })
  const order = Array.from({ length: X.length }, (_, i) => i)
  let step = 0
  while (step < NET.steps) {
    r.shuffle(order)
    for (let k = 0; k < order.length && step < NET.steps; k += NET.batch, step++) {
      const idx = order.slice(k, k + NET.batch)
      const xb = tensor(idx.flatMap((i) => X[i]), [idx.length, d])
      const yb = idx.map((i) => y[i])
      const out = net.forward(xb)
      const loss = ds.task === "regression" ? mse(out, yb) : bceWithLogits(out, yb)
      opt.zeroGrad()
      loss.backward()
      opt.step()
      if (step % 100 === 99) yield (step + 1) / NET.steps
    }
  }
  return (rows) =>
    noGrad(() => {
      const z = net.forward(tensor(scale(s, rows).flat(), [rows.length, d])).data
      return Array.from(z, (v) => (ds.task === "regression" ? v * yS.std[0] + yS.mean[0] : 1 / (1 + Math.exp(-v))))
    })
}

function* trainTrees(ds: Dataset): Training {
  const it = boostSteps(ds.xTrain, ds.yTrain, ds.task, BOOST_DEFAULTS)
  let model: Boosted
  for (;;) {
    const r = it.next()
    if (r.done) {
      model = r.value
      break
    }
    if (r.value % 10 === 0) yield r.value / BOOST_DEFAULTS.rounds
  }
  return (rows) => rows.map((row) => boostedPredict(model, row))
}

function* ruleFor(id: CaseId, variant: boolean): Training {
  yield 1
  if (id !== "fee") throw new Error(`no rule for ${id}`)
  return (rows) => rows.map((row) => feeRule(row[0], row.slice(1).indexOf(1), variant ? FEE_RISE : 0))
}

export function training(id: CaseId, variant: boolean, method: MethodId, ds = makeDataset(id, variant), seed = SEED[id]): Training {
  if (method === "rule") return ruleFor(id, variant)
  if (method === "linear") return trainLinear(ds, seed + 10)
  if (method === "trees") return trainTrees(ds)
  return trainNet(ds, seed + 20)
}

/** The held-out score: mean absolute error (lower is better) or accuracy in % (higher is better). */
export function score(ds: Dataset, predict: Predictor, which: "test" | "train" = "test"): number {
  const X = which === "test" ? ds.xTest : ds.xTrain
  const Y = which === "test" ? ds.yTest : ds.yTrain
  const p = predict(X)
  if (ds.task === "regression") return p.reduce((a, v, i) => a + Math.abs(v - Y[i]), 0) / Y.length
  return (100 * p.reduce((a, v, i) => a + ((v >= 0.5 ? 1 : 0) === Y[i] ? 1 : 0), 0)) / Y.length
}

export interface MethodResult {
  method: MethodId
  test: number
  train: number
}

/** Train one method to the end and score it (what the lab does over several frames). */
export function runMethod(id: CaseId, variant: boolean, method: MethodId, ds = makeDataset(id, variant), seed?: number): MethodResult {
  const it = training(id, variant, method, ds, seed)
  let predict: Predictor
  for (;;) {
    const r = it.next()
    if (r.done) {
      predict = r.value
      break
    }
  }
  // the rule's "training" rows are the old table's orders; it has nothing to fit, so score it on the test rows only
  return { method, test: score(ds, predict, "test"), train: method === "rule" ? score(ds, predict, "test") : score(ds, predict, "train") }
}

/** Row `i` of 「听故障」's training rows (no switch), with the parts it is made of: the same draws as makeDataset. */
export function waveTrainParts(i: number) {
  const r = rng(SEED.wave)
  for (let k = 0; ; k++) {
    const faulty = r.next() < 0.5
    const parts = waveParts(r, faulty)
    if (k === i) return { faulty, ...parts }
  }
}

/** Parameters (旋钮) of the lab's network on a case with `inputs` columns. */
export const netParams = (inputs: number) => inputs * NET.hidden + NET.hidden + NET.hidden * NET.hidden + NET.hidden + NET.hidden + 1

/** The first tree the boosted trees grow on a dataset: the cuts the film draws. */
export function firstTree(ds: Dataset) {
  return boost(ds.xTrain, ds.yTrain, ds.task, { ...BOOST_DEFAULTS, rounds: 1 }).trees[0]
}

/** Which result is best for a case: lowest error, or highest accuracy. */
export function bestOf(def: CaseDef, results: MethodResult[]): MethodId {
  const sorted = [...results].sort((a, b) => (def.metric === "mae" ? a.test - b.test : b.test - a.test))
  return sorted[0].method
}
