import * as React from "react"
import { trace } from "@/lab/colors"
import {
  FEE_RISE,
  FEE_TABLE,
  SALES_COLUMNS,
  SIZES,
  TEST_ROWS,
  WAVE_LEN,
  feeRule,
  firstTree,
  netParams,
  roughness,
  waveTrainParts,
  type CaseId,
} from "@/widgets/classic/which-model"
import { fErr, fPct } from "@/widgets/classic/which-format"
import { dataset, now, warm } from "@/widgets/classic/which-runner"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, World, camera, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 什么时候不需要深度学习, 3 min 43 s (draft timing), six chapters. The four cases of the lesson's 诊断台 carry the film:
 * four cards on a table, each card's picture drawn from the lab's own data and models. The camera pushes into one
 * card per chapter and pulls back out between them; the closing chapter lays the four cards out again.
 *
 * 1 深度学习不是默认答案      the four cards (运费 staircase, 续订 table, 销量 scatter, 波形), one by one → 「深度学习？」
 *   over all four → the camera pulls back so the cards sit left; a layered network draws itself on the right (神经网络,
 *   a Term) → 看图 · 听声音 → the network gives way to 「不是默认答案」 → the four questions, each lighting its card.
 * 2 能写出规则，就不用学      carried by the camera pushing into the 运费 card: the price table's staircase (省内), the
 *   300 orders sitting on it → the lab's network trained on them draws its curve → the gap to the staircase shades
 *   red, 1.14 元 on 1000 new orders → the table changes: the staircase rises, the curve stays, the gap grows, 4.12 元 →
 *   the rule's column of the table updates → the conclusion.
 * 3 表格数据：先试树模型      carried by the camera: out, across, into the 续订 card. The table, its 登录天数 column
 *   lights (表格数据, a Term) → that column's name slides up into the root of a tree: <10 天 28%, ≥10 天 82% → the
 *   first boosted tree's second cuts and their rates → the tree shrinks among copies (树模型集成) → it moves left
 *   beside a network, the 2022 benchmark → the renewal rate against 登录天数, a step, a smooth curve (示意) over it →
 *   the 2025 note, 结论还在变.
 * 4 数据很少：先用简单的      carried by the camera into the 销量 card: 20 days sit on the axis by what they sold →
 *   1281 knobs · 20 days → they rise to the network's predictions, onto the diagonal (1.26 杯) → 500 unseen days
 *   scatter round it (19.24 杯) → 过拟合 → the right side becomes the linear model's formula (基线, a Term).
 * 5 原始数据：神经网络的长项  carried by the camera into the 波形 card: the faulty waveform; the slow sway drawn
 *   under it and the hum below → one sample under a ring → the squared steps between neighbours as bars, summed (特征
 *   工程, a Term) → the waveform slides left into a network's inputs → the 2012 bars, 26.2% and 15.3% → a trained
 *   network handed on to your data (微调).
 * 6 接下来动手做什么          carried by the camera pulling back to the cards on the left; each lights as it is named;
 *   the right side lists what to do and what to watch.
 *
 * Every number on screen comes from @/widgets/classic (the lab's data, rule, trees and network) or from the sources in
 * docs/facts/classic/which-model.md (2022, 45, 1 万, 2025, 15.3%, 26.2%); film.test.ts checks the ones the
 * narration says. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the lab's ───────────────────────────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BORDER = "var(--border)"
const RULE_C = trace.good
const LINEAR_C = trace.second
const TREES_C = trace.fourth
const NET_C = trace.weights
const DATA_C = trace.data
const ERR_C = trace.error

// ── the cards ────────────────────────────────────────────────────────────────
const CW = 40
const CH = 22.5
/** a card is the stage at this scale: pictures are drawn in stage units and shrunk into their card */
const S = CW / 100
const CARD: Record<CaseId, { x: number; y: number; n: number; title: string }> = {
  fee: { x: 8, y: 7.5, n: 1, title: "算运费" },
  renew: { x: 52, y: 7.5, n: 2, title: "猜续订" },
  sales: { x: 8, y: 32, n: 3, title: "估销量" },
  wave: { x: 52, y: 32, n: 4, title: "听故障" },
}
const IDS: CaseId[] = ["fee", "renew", "sales", "wave"]

type Cam = { x: number; y: number; zoom: number }
const OVER: Cam = { x: 50, y: 28.125, zoom: 1 }
/** the cards on the left half, the right half free for words */
const LEFT: Cam = { x: 8 + 47 / 0.524, y: 31 - 1.875 / 0.524, zoom: 0.524 }
const ON = (id: CaseId): Cam => ({ x: CARD[id].x + CW / 2, y: CARD[id].y + CH / 2, zoom: 1 / S })
const toScreen = (c: Cam, x: number, y: number) => [(x - c.x) * c.zoom + 50, (y - c.y) * c.zoom + 28.125] as const

type Beats = StageProps["b"]
function cam(t: number, b: Beats, still: boolean): Cam {
  return camera(
    t,
    [
      { t: 0, ...OVER },
      { t: b.dl - 0.1, ...LEFT, dur: 1.3 },
      { t: b.fee - 0.4, ...ON("fee"), dur: 1.3 },
      { t: b.table - 0.5, ...OVER, dur: 0.75 },
      { t: b.table + 0.3, ...ON("renew"), dur: 0.95 },
      { t: b.few - 0.5, ...OVER, dur: 0.75 },
      { t: b.few + 0.3, ...ON("sales"), dur: 0.95 },
      { t: b.wave - 0.5, ...OVER, dur: 0.75 },
      { t: b.wave + 0.3, ...ON("wave"), dur: 0.95 },
      { t: b.todo1 - 0.4, ...LEFT, dur: 1.3 },
    ],
    still,
  )
}

// ── time helpers ─────────────────────────────────────────────────────────────
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

/** How far the camera is inside a card's chapter: words are only drawn while it is (they live outside the World). */
function inside(t: number, b: Beats, id: CaseId) {
  const span: Record<CaseId, [number, number]> = {
    fee: [b.fee + 0.8, b.table - 0.5],
    renew: [b.table + 1.1, b.few - 0.5],
    sales: [b.few + 1.1, b.wave - 0.5],
    wave: [b.wave + 1.1, b.todo1 - 0.1],
  }
  const [a, z] = span[id]
  return during(t, a, z, 0.4, 0.3)
}

// ── the numbers: the lab's data and models ───────────────────────────────────
const FEE_ZONE = 1 // 省内
const FEE_MAXW = 10
const FEE_ORDERS = (() => {
  const ds = dataset("fee", false)
  return ds.xTrain.map((x, i) => ({ w: x[0], zone: x.slice(1).indexOf(1), fee: ds.yTrain[i] })).filter((o) => o.zone === FEE_ZONE && o.w <= FEE_MAXW)
})()
const zoneRow = (w: number) => [w, ...FEE_TABLE.map((_, k) => (k === FEE_ZONE ? 1 : 0))]
const FEE_WS = Array.from({ length: 200 }, (_, i) => 0.05 + (i * (FEE_MAXW - 0.05)) / 199)

let feeCurveMemo: number[] | null = null
/** The lab's network's fee for a 省内 parcel, across the plot (trained on first use, or warmed in the background). */
function feeCurve(): number[] {
  if (!feeCurveMemo) feeCurveMemo = now("fee", false, "net").predict(FEE_WS.map(zoneRow))
  return feeCurveMemo
}

const RENEW = (() => {
  const ds = dataset("renew", false)
  const col = (name: string) => ds.columns.indexOf(name)
  const logins = col("上月登录天数")
  const rate = (rows: number[]) => rows.reduce((a, i) => a + ds.yTrain[i], 0) / rows.length
  const all = ds.yTrain.map((_, i) => i)
  const tree = firstTree(ds)
  // the first tree's root and its two cuts, with each group's renewal rate in the data
  const groups = (node: number, rows: number[]) => {
    const n = tree[node]
    const L = rows.filter((i) => ds.xTrain[i][n.col] < n.thr)
    const R = rows.filter((i) => ds.xTrain[i][n.col] >= n.thr)
    return { col: ds.columns[n.col], thr: n.thr, L, R }
  }
  const root = groups(0, all)
  const left = groups(tree[0].left, root.L)
  const right = groups(tree[0].right, root.R)
  const byLogins = Array.from({ length: 31 }, (_, L) => rate(all.filter((i) => ds.xTrain[i][logins] === L)))
  return { ds, rate, root, left, right, byLogins, rows: ds.xTrain.slice(0, 6).map((x, i) => ({ x, y: ds.yTrain[i] })) }
})()

let salesMemo: { train: [number, number][]; test: [number, number][]; trainErr: number; testErr: number } | null = null
function salesFit() {
  if (!salesMemo) {
    const r = now("sales", false, "net")
    const ds = dataset("sales", false)
    const pt = r.predict(ds.xTrain)
    const ps = r.predict(ds.xTest)
    salesMemo = { train: ds.yTrain.map((y, i) => [y, pt[i]]), test: ds.yTest.map((y, i) => [y, ps[i]]), trainErr: r.train, testErr: r.test }
  }
  return salesMemo
}
const SALES_DAYS = dataset("sales", false).yTrain

const WAVE_ROW = dataset("wave", false).yTrain.indexOf(1)
const WAVE = waveTrainParts(WAVE_ROW)
const WAVE_CALM = dataset("wave", false).xTrain[dataset("wave", false).yTrain.indexOf(0)]

// the film draws these; warm them up in the background so playing never waits on a training
if (typeof window !== "undefined" && import.meta.env.MODE !== "test")
  warm([
    ["fee", false, "net"],
    ["fee", true, "net"],
    ["sales", false, "net"],
  ])

/** For the tests (it trains the two networks, so it is a function, not a constant). */
export function filmNumbers() {
  const fee = now("fee", false, "net")
  const feeNew = now("fee", true, "net")
  const sales = salesFit()
  return {
    feeOrders: SIZES.fee[0],
    feeTest: TEST_ROWS.fee,
    feeErr: fErr(fee.test),
    feeErrNew: fErr(feeNew.test),
    renewLow: fPct(RENEW.rate(RENEW.root.L)),
    renewHigh: fPct(RENEW.rate(RENEW.root.R)),
    renewRoot: { col: RENEW.root.col, thr: RENEW.root.thr },
    // the first tree's groups (training rows): root's two sides, then each side's two sides
    renewGroups: {
      root: [RENEW.root.L.length, RENEW.root.R.length],
      left: [RENEW.left.L.length, RENEW.left.R.length],
      right: [RENEW.right.L.length, RENEW.right.R.length],
    },
    // every point of the 销量 scatter must sit inside the axes
    salesExtent: Math.max(...sales.train.flat(), ...sales.test.flat()),
    salesDays: SIZES.sales[0],
    salesUnseen: TEST_ROWS.sales,
    knobs: netParams(SALES_COLUMNS.length),
    salesTrainErr: fErr(sales.trainErr),
    salesTestErr: fErr(sales.testErr),
    waveLen: WAVE_LEN,
    waveFaulty: WAVE.faulty,
    roughFaulty: roughness(WAVE.total).toFixed(1),
    roughCalm: roughness(WAVE_CALM).toFixed(1),
    netSaysFaulty: now("wave", false, "net").predict([WAVE.total])[0] >= 0.5,
  }
}

// ── small parts ──────────────────────────────────────────────────────────────
function Dot({ x, y, r = 0.7, color, o = 1 }: { x: number; y: number; r?: number; color: string; o?: number }) {
  if (o <= 0.002) return null
  return <circle cx={x} cy={y} r={r} fill={color} stroke="var(--background)" strokeWidth={0.15} opacity={o} />
}

function Arrow({ x1, y1, x2, y2, color = MUTED, o = 1, width = 0.35 }: { x1: number; y1: number; x2: number; y2: number; color?: string; o?: number; width?: number }) {
  if (o <= 0.002) return null
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const h = 1.3
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(bx)} ${fx(by)}`} stroke={color} strokeWidth={width} />
      <path d={`M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`} fill={color} stroke={color} strokeWidth={0.1} />
    </g>
  )
}

/** A layered network: columns of nodes, every node joined to the next column. `p` draws it left to right. */
function Net({ x, y, w, h, layers, p = 1, o = 1, color = NET_C }: { x: number; y: number; w: number; h: number; layers: number[]; p?: number; o?: number; color?: string }) {
  if (o <= 0.002) return null
  const cols = layers.map((n, i) => Array.from({ length: n }, (_, j) => [x + (w * i) / (layers.length - 1), y + (n === 1 ? h / 2 : (h * j) / (n - 1))] as const))
  const shown = p * (layers.length - 1)
  return (
    <g opacity={o}>
      {cols.slice(1).map((col, i) => {
        const k = clamp01(shown - i)
        if (k <= 0) return null
        return (
          <g key={i} opacity={k * 0.55}>
            {cols[i].flatMap(([ax, ay], a) => col.map(([bx, by], c) => <path key={`${a}-${c}`} d={`M${fx(ax)} ${fx(ay)}L${fx(bx)} ${fx(by)}`} stroke={color} strokeWidth={0.12} />))}
          </g>
        )
      })}
      {cols.map((col, i) => col.map(([cx, cy], j) => <circle key={`${i}-${j}`} cx={cx} cy={cy} r={0.9} fill="var(--background)" stroke={color} strokeWidth={0.3} opacity={clamp01(shown - i + 1)} />))}
    </g>
  )
}

// ── 运费: the picture ─────────────────────────────────────────────────────────
const FP = { x0: 14, x1: 60, y0: 48, perKg: 4.6, perYuan: 0.72 }
const fpx = (w: number) => FP.x0 + FP.perKg * w
const fpy = (fee: number) => FP.y0 - FP.perYuan * fee
/** The 省内 staircase with 续重 raised by `rise` (0 → 1 slides it to the new table). */
function stairs(rise: number) {
  let d = ""
  for (let k = 0; k < FEE_MAXW; k++) {
    const f = feeRule(k + 0.5, FEE_ZONE) + (k > 0 ? k * FEE_RISE * rise : 0)
    d += `${k ? "L" : "M"}${fx(fpx(k))} ${fx(fpy(f))}L${fx(fpx(k + 1))} ${fx(fpy(f))}`
  }
  return d
}
const stairAt = (w: number, rise: number) => feeRule(w, FEE_ZONE) + Math.max(0, Math.ceil(w - 1e-9) - 1) * FEE_RISE * rise

function FeePicture({ t, b, still }: StageProps) {
  const rise = t >= b.newTable ? 1 : 0
  const curveP = move(t, b.trainNet + 0.3, 1.6, still)
  const gap = enter(t, b.err114 - 0.2, 0.6)
  const dim = 1 - 0.65 * enter(t, b.writeIt, 0.6) * (1 - enter(t, b.table - 0.6, 0.3))
  const ordersPulse = pulse(t, b.orders, 1.2)
  let shade = ""
  if (gap > 0.002) {
    const c = feeCurve()
    const top = FEE_WS.map((w, i) => `${i ? "L" : "M"}${fx(fpx(w))} ${fx(fpy(c[i]))}`).join("")
    const back = [...FEE_WS].reverse().map((w) => `L${fx(fpx(w))} ${fx(fpy(stairAt(w, rise)))}`).join("")
    shade = top + back + "Z"
  }
  const curveD = curveP > 0.002 ? feeCurve().map((v, i) => `${i ? "L" : "M"}${fx(fpx(FEE_WS[i]))} ${fx(fpy(v))}`).join("") : ""
  return (
    <g opacity={dim}>
      <path d={`M${FP.x0} ${fpy(50)}V${FP.y0}H${FP.x1 + 1}`} stroke={MUTED} strokeWidth={0.3} />
      {shade && <path d={shade} fill={ERR_C} opacity={0.28 * gap} stroke="none" />}
      <path d={stairs(rise)} stroke={RULE_C} strokeWidth={0.55} />
      {FEE_ORDERS.map((o, i) => (
        <Dot key={i} x={fpx(o.w)} y={fpy(o.fee)} r={0.75 + 0.35 * ordersPulse} color={DATA_C} o={1 - 0.5 * rise} />
      ))}
      {curveD && <path d={curveD} stroke={NET_C} strokeWidth={0.5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - curveP} />}
    </g>
  )
}

function FeeWords({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const table = o * (1 - enter(t, b.writeIt - 0.3, 0.4))
  const changed = t >= b.newTable
  const num1 = o * during(t, b.err114, b.newTable + 0.1)
  const num2 = o * during(t, b.err412, b.writeIt - 0.3)
  const end = o * enter(t, b.writeIt - 0.1, 0.5)
  return (
    <>
      {[0, 10, 20, 30, 40, 50].map((v) => (
        <T key={v} x={FP.x0 - 1.2} y={fpy(v)} size={2.4} anchor="end" color={FAINT} o={o * (v ? 1 : 0)} className="tabular">
          {v}
        </T>
      ))}
      {[0, 2, 4, 6, 8, 10].map((w) => (
        <T key={w} x={fpx(w)} y={FP.y0 + 2.2} size={2.4} color={FAINT} o={o} className="tabular">
          {w}
        </T>
      ))}
      <T x={FP.x1 + 2.5} y={FP.y0 + 2.2} size={2.4} anchor="start" color={MUTED} o={o}>
        公斤
      </T>
      <T x={FP.x0 + 1} y={fpy(53)} size={2.4} anchor="start" color={MUTED} o={o}>
        运费（元）· 省内
      </T>
      <T x={fpx(8.6)} y={fpy(feeRule(9.5, FEE_ZONE)) - 4.5} size={2.6} weight={600} color={RULE_C} o={o * enter(t, b.priceTable, 0.4) * (1 - enter(t, b.newTable, 0.3))}>
        按价目表
      </T>
      <T x={FP.x0 + 2} y={fpy(42)} size={2.6} anchor="start" weight={600} color={DATA_C} o={o * during(t, b.orders, b.trainNet + 0.4)}>
        {SIZES.fee[0]} 条历史订单
      </T>
      <T x={fpx(2.6)} y={fpy(4)} size={2.4} anchor="start" color={MUTED} o={o * during(t, b.orders, b.writeIt - 0.3)}>
        蓝点：省内 10 公斤内的 {FEE_ORDERS.length} 条历史订单
      </T>
      <T x={FP.x0 + 2} y={fpy(42)} size={2.6} anchor="start" weight={600} color={NET_C} o={o * during(t, b.trainNet + 0.6, b.writeIt - 0.3)}>
        神经网络学出来的
      </T>
      {/* the price table, right */}
      <T x={67} y={12} size={2.6} anchor="start" weight={600} o={table * enter(t, b.priceTable, 0.4)}>
        价目表（元）
      </T>
      {["区域", "首重", "续重"].map((h, j) => (
        <T key={h} x={[67, 82, 92][j]} y={16} size={2.4} anchor={j ? "end" : "start"} color={MUTED} o={table * enter(t, b.priceTable, 0.4)}>
          {h}
        </T>
      ))}
      {FEE_TABLE.map((z, i) => (
        <React.Fragment key={z.zone}>
          <T x={67} y={19.6 + i * 3.4} size={2.4} anchor="start" weight={i === FEE_ZONE ? 600 : 400} o={table * enter(t, b.priceTable + 0.1 * i, 0.4)}>
            {z.zone}
          </T>
          <T x={82} y={19.6 + i * 3.4} size={2.4} anchor="end" o={table * enter(t, b.priceTable + 0.1 * i, 0.4)} className="tabular">
            {z.first}
          </T>
          <T x={92} y={19.6 + i * 3.4} size={2.4} anchor="end" color={changed ? RULE_C : undefined} weight={changed ? 600 : 400} o={table * enter(t, b.priceTable + 0.1 * i, 0.4)} className="tabular">
            {changed ? z.extra + FEE_RISE : z.extra}
          </T>
        </React.Fragment>
      ))}
      <T x={67} y={8.4} size={2.4} anchor="start" color={RULE_C} o={changed ? table : 0}>
        续重每公斤涨 1 元
      </T>
      {/* the error on new orders */}
      <T x={67} y={35.2} size={2.4} anchor="start" color={MUTED} o={num1}>
        神经网络在各区域的
      </T>
      <T x={67} y={38} size={2.4} anchor="start" color={MUTED} o={num1} className="tabular">
        {TEST_ROWS.fee} 条新订单上
      </T>
      <T x={67} y={42.4} size={3.4} anchor="start" weight={600} color={ERR_C} o={num1} className="tabular">
        平均差 {fErr(now("fee", false, "net").test)} 元
      </T>
      <T x={67} y={35.2} size={2.4} anchor="start" color={MUTED} o={num2}>
        同一批 {TEST_ROWS.fee} 条
      </T>
      <T x={67} y={38} size={2.4} anchor="start" color={MUTED} o={num2} className="tabular">
        各区域订单按新价算
      </T>
      <T x={67} y={42.4} size={3.4} anchor="start" weight={600} color={ERR_C} o={num2} className="tabular">
        平均差 {fErr(now("fee", true, "net").test)} 元
      </T>
      <T x={67} y={47.6} size={2.4} anchor="start" color={RULE_C} o={o * during(t, b.fixTable, b.writeIt - 0.3)}>
        规则：跟着改表，一分不差
      </T>
      {/* the conclusion */}
      <T x={67} y={20} size={2.8} anchor="start" weight={600} color={RULE_C} o={end}>
        有明文规定
      </T>
      <T x={67} y={24.5} size={2.6} anchor="start" o={end}>
        → 按规定算
      </T>
      <T x={67} y={32} size={2.8} anchor="start" weight={600} color={NET_C} o={end * enter(t, b.messy, 0.4)}>
        估算，规则难维护
      </T>
      <T x={67} y={36} size={2.4} anchor="start" color={MUTED} o={end * enter(t, b.messy + 0.4, 0.4)}>
        又有可用的数据
      </T>
      <T x={67} y={40.4} size={2.6} anchor="start" o={end * enter(t, b.ml, 0.4)}>
        → 比一比学出来的模型
      </T>
    </>
  )
}

// ── 续订: the picture ─────────────────────────────────────────────────────────
const TABLE_COLS = [
  { name: "用了几个月", short: "月数" },
  { name: "月费", short: "月费" },
  { name: "上月登录天数", short: "登录天数" },
  { name: "近三月投诉次数", short: "投诉" },
  { name: "自动续费", short: "自动续费" },
  { name: "年龄", short: "年龄" },
  { name: "…", short: "…" },
  { name: "续了吗", short: "续了吗" },
]
const TC = { x0: 6, w: 11, y0: 13, rowH: 4.6 }
const colX = (i: number) => TC.x0 + TC.w * (i + 0.5)
const LOGIN_COL = 2
// the tree: root, two cuts, four leaves
const NODE = { root: [50, 15], l: [27, 27.5], r: [73, 27.5], ll: [15, 41], lr: [39, 41], rl: [61, 41], rr: [85, 41] } as const

function RenewPicture({ t, b, still }: StageProps) {
  const tableOut = move(t, b.step - 0.3, 0.8, still)
  const tree = enter(t, b.step + 0.5, 0.5) * (1 - enter(t, b.bench - 0.4, 0.5))
  const second = enter(t, b.cut, 0.6)
  const shrink = move(t, b.many - 0.1, 1.1, still)
  const hl = (beat: number) => enter(t, beat - 0.1, 0.4) * (1 - tableOut)
  const plot = enter(t, b.smooth - 0.4, 0.6)
  return (
    <>
      {/* the table */}
      <g opacity={1 - tableOut}>
        <rect x={TC.x0} y={TC.y0 - 2.2} width={TC.w * TABLE_COLS.length} height={4.4} fill={MUTED} opacity={0.22} stroke="none" />
        <rect x={colX(1) - TC.w / 2} y={TC.y0 - 2.2} width={TC.w} height={4.4 + TC.rowH * RENEW.rows.length} fill={DATA_C} opacity={0.16 * hl(b.fee2)} stroke="none" />
        <rect x={colX(LOGIN_COL) - TC.w / 2} y={TC.y0 - 2.2} width={TC.w} height={4.4 + TC.rowH * RENEW.rows.length} fill={DATA_C} opacity={0.2 * hl(b.logins)} stroke="none" />
        {RENEW.rows.map((_, i) => (
          <path key={i} d={`M${TC.x0} ${fx(TC.y0 + 2.2 + TC.rowH * (i + 1))}H${TC.x0 + TC.w * TABLE_COLS.length}`} stroke={MUTED} strokeWidth={0.2} opacity={0.5} />
        ))}
        {TABLE_COLS.slice(1).map((_, i) => (
          <path key={i} d={`M${fx(TC.x0 + TC.w * (i + 1))} ${TC.y0 - 2.2}V${fx(TC.y0 + 2.2 + TC.rowH * RENEW.rows.length)}`} stroke={MUTED} strokeWidth={0.2} opacity={0.5} />
        ))}
        {/* while the camera is out, short strokes stand in for the cells' words */}
        {RENEW.rows.map((row, i) =>
          TABLE_COLS.map((c, j) => (
            <path key={`${i}-${j}`} d={`M${fx(colX(j) - 2.5)} ${fx(TC.y0 + 2.2 + TC.rowH * (i + 0.5))}h5`} stroke={c.name === "续了吗" ? (row.y ? RULE_C : ERR_C) : MUTED} strokeWidth={1.1} opacity={1 - inside(t, b, "renew")} />
          )),
        )}
      </g>
      {/* the tree */}
      <g opacity={tree * (1 - 0.6 * shrink)} transform={`translate(${fx(lerp(0, 6, shrink))} ${fx(lerp(0, 12, shrink))}) scale(${fx(lerp(1, 0.5, shrink))})`}>
        {(
          [
            ["root", "l", 1],
            ["root", "r", 1],
            ["l", "ll", second],
            ["l", "lr", second],
            ["r", "rl", second],
            ["r", "rr", second],
          ] as const
        ).map(([a, c, k]) => (
          <path key={c} d={`M${NODE[a][0]} ${NODE[a][1] + 2.4}L${NODE[c][0]} ${NODE[c][1] - 2.4}`} stroke={TREES_C} strokeWidth={0.35} opacity={k} />
        ))}
      </g>
      {/* a new member walks down the first tree */}
      {(() => {
        const w = during(t, b.walk - 0.2, b.many - 0.2, 0.3, 0.3) * tree
        if (w <= 0.002) return null
        const k = move(t, b.walk, 1.6, still)
        const [a, c, d] = [NODE.root, NODE.l, NODE.ll]
        const leg = k < 0.5 ? k * 2 : (k - 0.5) * 2
        // along the edges only, so the dot never sits on a node's words
        const from = k < 0.5 ? ([a[0], a[1] + 2.4] as const) : ([c[0], c[1] + 2.4] as const)
        const to = k < 0.5 ? ([c[0], c[1] - 2.4] as const) : ([d[0], d[1] - 2.4] as const)
        return (
          <g opacity={w}>
            <path d={`M${a[0]} ${a[1] + 2.4}L${c[0]} ${c[1] - 2.4}L${c[0]} ${c[1] + 2.4}L${d[0]} ${d[1] - 2.4}`} stroke={FG} strokeWidth={0.55} opacity={0.55} />
            <Dot x={lerp(from[0], to[0], leg)} y={lerp(from[1], to[1], leg) + (k < 0.5 ? 0 : 0)} r={1.1} color={FG} />
          </g>
        )
      })()}
      {/* copies: many trees */}
      {[0, 1, 2].map((i) => {
        const k = enter(t, b.many + 0.3 + i * 0.25, 0.4) * (1 - enter(t, b.smooth - 0.6, 0.5))
        if (k <= 0.002) return null
        const ox = 66 + i * 11
        return (
          <g key={i} opacity={k} stroke={TREES_C} strokeWidth={0.3}>
            <path d={`M${ox} ${18}L${ox - 4} ${24}M${ox} ${18}L${ox + 4} ${24}M${ox - 4} ${24}L${ox - 6} ${30}M${ox - 4} ${24}L${ox - 2} ${30}M${ox + 4} ${24}L${ox + 2} ${30}M${ox + 4} ${24}L${ox + 6} ${30}`} />
            <circle cx={ox} cy={18} r={0.8} fill={TREES_C} />
          </g>
        )
      })}
      {/* the step against 登录天数, and a smooth curve over it (示意) */}
      {plot > 0.002 && <RenewPlot t={t} b={b} o={plot} />}
    </>
  )
}

const RP = { x0: 54, x1: 94, y0: 44, y1: 16 }
const rpx = (L: number) => RP.x0 + ((RP.x1 - RP.x0) * L) / 30
const rpy = (r: number) => RP.y0 - (RP.y0 - RP.y1) * r
function RenewPlot({ t, b, o }: { t: number; b: Beats; o: number }) {
  const smoothO = enter(t, b.smooth, 0.6)
  const d = RENEW.byLogins.map((r, L) => `${L ? "L" : "M"}${fx(rpx(L))} ${fx(rpy(r))}`).join("")
  // a logistic curve through the two plateaus: only to show what "smooth" looks like (示意)
  const lo = RENEW.rate(RENEW.root.L)
  const hi = RENEW.rate(RENEW.root.R)
  const sm = Array.from({ length: 61 }, (_, i) => {
    const L = i / 2
    return `${i ? "L" : "M"}${fx(rpx(L))} ${fx(rpy(lo + (hi - lo) / (1 + Math.exp(-(L - 10) / 3.2))))}`
  }).join("")
  return (
    <g opacity={o}>
      <path d={`M${RP.x0} ${RP.y1 - 1}V${RP.y0}H${RP.x1 + 1}`} stroke={MUTED} strokeWidth={0.3} />
      <path d={d} stroke={DATA_C} strokeWidth={0.55} />
      {RENEW.byLogins.map((r, L) => (
        <Dot key={L} x={rpx(L)} y={rpy(r)} r={0.55} color={DATA_C} />
      ))}
      <path d={sm} stroke={NET_C} strokeWidth={0.45} strokeDasharray="1 0.8" opacity={smoothO} />
    </g>
  )
}

/** A cut as a question whose 「是」 is the left branch (the rows below the threshold). */
const nodeText = (col: string, thr: number) => {
  const v = Math.ceil(thr)
  if (col === "上月登录天数") return `上月登录不到 ${v} 天？`
  if (col === "月费") return `月费不到 ${[29, 49, 79, 99, 129].find((f) => f > thr)} 元？`
  if (col === "近三月投诉次数") return `近三月投诉不到 ${v} 次？`
  return `${col}不到 ${v}？`
}

function RenewWords({ t, b, still, o }: { t: number; b: Beats; still: boolean; o: number }) {
  if (o <= 0.002) return null
  const tableOut = move(t, b.step - 0.3, 0.8, still)
  const tableO = o * (1 - tableOut)
  const ds = RENEW.ds
  const cell = (c: string, i: number) => {
    const row = RENEW.rows[i]
    if (c === "续了吗") return row.y ? "续了" : "没续"
    if (c === "…") return "…"
    const v = row.x[ds.columns.indexOf(c)]
    return c === "自动续费" ? (v ? "是" : "否") : String(v)
  }
  // the 登录天数 header slides up to become the tree's root
  const rise = move(t, b.step - 0.3, 0.9, still)
  const treeO = o * enter(t, b.step + 0.5, 0.5) * (1 - enter(t, b.bench - 0.4, 0.5))
  const shrink = move(t, b.many - 0.1, 1.1, still)
  const at = (p: readonly [number, number]) => [lerp(p[0], 6 + p[0] * 0.5, shrink), lerp(p[1], 12 + p[1] * 0.5, shrink)] as const
  const sz = (s: number) => Math.max(2.4, s * lerp(1, 0.86, shrink))
  const second = enter(t, b.cut, 0.6) * (1 - enter(t, b.many - 0.2, 0.4))
  const rootT = nodeText(RENEW.root.col, RENEW.root.thr)
  const [rx, ry] = at(NODE.root)
  const benchO = o * enter(t, b.y2022 - 0.2, 0.5)
  const changeO = o * enter(t, b.y2025 - 0.2, 0.5)
  return (
    <>
      <T x={6} y={7.2} size={2.4} anchor="start" color={MUTED} o={tableO}>
        {SIZES.renew[0]} 个老会员，每人 12 项资料，另有续订结果（这里只画了几项）
      </T>
      {TABLE_COLS.map((c, j) => (
        <T key={c.name} x={colX(j)} y={TC.y0} size={2.6} weight={600} color={j === LOGIN_COL ? FG : MUTED} o={j === LOGIN_COL ? o * (1 - rise) : tableO}>
          {c.short}
        </T>
      ))}
      {RENEW.rows.map((_, i) =>
        TABLE_COLS.map((c, j) => (
          <T key={`${i}-${j}`} x={colX(j)} y={TC.y0 + 2.2 + TC.rowH * (i + 0.5)} size={2.6} weight={c.name === "续了吗" ? 600 : 400} color={c.name === "续了吗" ? (RENEW.rows[i].y ? RULE_C : ERR_C) : undefined} o={tableO} className="tabular">
            {cell(c.name, i)}
          </T>
        )),
      )}
      <Term x={50} y={47.5} word="表格数据" gloss="每行一个对象，每列一个有含义的量" o={tableO * enter(t, b.tabular - 0.1, 0.4)} size={4} />
      {/* the root: the header, on its way up */}
      <T x={lerp(colX(LOGIN_COL), rx, rise)} y={lerp(TC.y0, ry, rise)} size={sz(lerp(2.4, 2.8, rise))} weight={600} color={TREES_C} o={o * rise * (1 - enter(t, b.bench - 0.4, 0.5))}>
        {rise < 0.6 ? "登录天数" : rootT}
      </T>
      {/* the two halves */}
      {(
        [
          ["l", RENEW.root.L, b.r28, "是"],
          ["r", RENEW.root.R, b.r82, "否"],
        ] as const
      ).map(([k, rows, beat, yes]) => {
        const [x, y] = at(NODE[k])
        const n = treeO * enter(t, beat - 0.3, 0.4)
        const asLeaf = 1 - enter(t, b.cut, 0.4)
        const cut = k === "l" ? RENEW.left : RENEW.right
        return (
          <React.Fragment key={k}>
            <T x={lerp(NODE.root[0], NODE[k][0], 0.5) + (k === "l" ? -3 : 3)} y={lerp(NODE.root[1], NODE[k][1], 0.5) - 0.5} size={2.4} color={MUTED} o={n * (1 - shrink)}>
              {yes}
            </T>
            <T x={x} y={y} size={3.4} weight={600} o={n * asLeaf} className="tabular">
              续订 {fPct(RENEW.rate(rows))}
            </T>
            <T x={x} y={y + 3.6} size={2.4} color={MUTED} o={n * asLeaf} className="tabular">
              {rows.length} 人
            </T>
            <T x={x} y={y} size={2.6} weight={600} color={TREES_C} o={treeO * enter(t, b.cut, 0.4) * (1 - enter(t, b.many - 0.2, 0.4))} className="film-halo">
              {nodeText(cut.col, cut.thr)}
            </T>
            {(["是", "否"] as const).map((w, m) => (
              <T key={w} x={lerp(NODE[k][0], NODE[(k + (m ? "r" : "l")) as keyof typeof NODE][0], 0.5) + (m ? 2.6 : -2.6)} y={lerp(NODE[k][1], NODE[(k + "l") as keyof typeof NODE][1], 0.5) - 0.2} size={2.4} color={MUTED} o={treeO * second}>
                {w}
              </T>
            ))}
            {(
              [
                [k + "l", cut.L],
                [k + "r", cut.R],
              ] as const
            ).map(([leaf, lrows]) => {
              const [lx, ly] = at(NODE[leaf as keyof typeof NODE])
              return (
                <T key={leaf} x={lx} y={ly} size={2.6} weight={600} o={treeO * second} className="tabular">
                  {fPct(RENEW.rate(lrows))}
                </T>
              )
            })}
          </React.Fragment>
        )
      })}
      <T x={50} y={50} size={2.4} color={MUTED} o={treeO * second}>
        每一格：训练数据里这一组续订的比例
      </T>
      <Term x={77} y={40} word="树模型集成" gloss="很多棵树合起来" color={TREES_C} o={o * enter(t, b.ensemble - 0.1, 0.4) * (1 - enter(t, b.bench - 0.4, 0.5))} size={4} />
      <T x={77} y={13} size={2.4} color={MUTED} o={o * enter(t, b.many + 0.9, 0.4) * (1 - enter(t, b.bench - 0.4, 0.5))}>
        实验里用 150 棵
      </T>
      <T x={77} y={40} size={3} weight={600} color={TREES_C} o={o * enter(t, b.lead - 0.2, 0.4) * (1 - enter(t, b.smooth - 0.6, 0.5))}>
        整体领先
      </T>
      {/* the 2022 benchmark */}
      <T x={6} y={13} size={2.6} anchor="start" weight={600} o={benchO}>
        2022 年 · 一项基准研究
      </T>
      <T x={6} y={18} size={2.6} anchor="start" o={o * enter(t, b.n45 - 0.1, 0.4)} className="tabular">
        45 个表格数据集
      </T>
      <T x={6} y={22.5} size={2.6} anchor="start" o={o * enter(t, b.rows1w - 0.1, 0.4)} className="tabular">
        训练数据最多 1 万行
      </T>
      <T x={6} y={28} size={3.2} anchor="start" weight={600} o={o * enter(t, b.lead - 0.2, 0.4)}>
        <span style={{ color: TREES_C }}>树模型集成</span> 整体领先 <span style={{ color: NET_C }}>神经网络</span>
      </T>
      <T x={6} y={32.4} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.lead + 0.3, 0.4)}>
        指这项研究试的几种模型
      </T>
      {/* why: a step, and a smooth curve over it */}
      <T x={RP.x0} y={RP.y1 - 2.6} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.smooth - 0.4, 0.6)}>
        续订比例 · 本课合成数据
      </T>
      <T x={(RP.x0 + RP.x1) / 2} y={RP.y0 + 5.4} size={2.4} color={MUTED} o={o * enter(t, b.smooth - 0.4, 0.6)}>
        上月登录天数
      </T>
      {[0, 10, 20, 30].map((L) => (
        <T key={L} x={rpx(L)} y={RP.y0 + 2.4} size={2.4} color={FAINT} o={o * enter(t, b.smooth - 0.4, 0.6)} className="tabular">
          {L}
        </T>
      ))}
      <T x={RP.x1} y={rpy(0.42)} size={2.4} anchor="end" weight={600} color={NET_C} o={o * enter(t, b.smooth, 0.5)}>
        平滑曲线（示意）
      </T>
      <T x={RP.x1} y={rpy(0.08)} size={2.4} anchor="end" weight={600} color={DATA_C} o={o * enter(t, b.notSmooth - 0.1, 0.5)}>
        本课合成数据：到 10 天跳上去
      </T>
      {/* 2025 */}
      <T x={6} y={37} size={2.6} anchor="start" weight={600} o={changeO}>
        2025 年 · 另一篇论文
      </T>
      <T x={6} y={41.5} size={2.6} anchor="start" o={o * enter(t, b.pre - 0.1, 0.4)}>
        预先训好的神经网络（TabPFN）
      </T>
      <T x={6} y={46} size={2.6} anchor="start" o={o * enter(t, b.beat - 0.1, 0.4)}>
        1 万行、500 列内领先所测树模型
      </T>
      <T x={6} y={51.4} size={3.2} anchor="start" weight={600} color={ERR_C} o={o * enter(t, b.moving - 0.1, 0.4)}>
        结论还在变
      </T>
    </>
  )
}

// ── 销量: the picture ─────────────────────────────────────────────────────────
/** the axes reach 220: the 500 unseen days sell up to 207 and the network predicts up to 206 (the film test checks) */
export const SP = { x0: 13, y0: 43, k: 33 / 220, max: 220 }
const spx = (v: number) => SP.x0 + SP.k * Math.max(0, Math.min(SP.max, v))
const spy = (v: number) => SP.y0 - SP.k * Math.max(0, Math.min(SP.max, v))

function SalesPicture({ t, b }: StageProps) {
  const riseAt = b.trained
  const prediction = enter(t, riseAt, 0.4)
  const unseen = enter(t, b.unseen - 0.1, 0.7)
  const dim = 1 - 0.6 * enter(t, b.linear - 0.3, 0.6) * (1 - enter(t, b.wave - 0.6, 0.3))
  const train = t > riseAt - 0.5 ? salesFit().train : null
  const test = unseen > 0.002 ? salesFit().test : null
  return (
    <g opacity={dim}>
      <path d={`M${SP.x0} ${SP.y0}H${spx(SP.max)}`} stroke={MUTED} strokeWidth={0.3} />
      <path d={`M${SP.x0} ${spy(SP.max)}V${SP.y0}`} stroke={MUTED} strokeWidth={0.3} opacity={prediction} />
      <path d={`M${spx(0)} ${spy(0)}L${spx(SP.max)} ${spy(SP.max)}`} stroke={MUTED} strokeWidth={0.3} strokeDasharray="0.8 0.8" opacity={prediction} />
      {test?.map(([a, p], i) => <Dot key={`u${i}`} x={spx(a)} y={spy(p)} r={0.42} color={ERR_C} o={unseen * 0.75} />)}
      {SALES_DAYS.map((a, i) => {
        const k = train ? spring(t, riseAt + 0.04 * i) : 0
        const p = train ? train[i][1] : 0
        return <Dot key={i} x={spx(a)} y={lerp(SP.y0, spy(p), k)} r={0.8} color={NET_C} />
      })}
    </g>
  )
}

function SalesWords({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const fit = t > b.trained - 0.5 ? salesFit() : null
  const right = o * (1 - enter(t, b.linear - 0.3, 0.4))
  const base = o * enter(t, b.linear - 0.1, 0.5)
  const prediction = o * enter(t, b.trained, 0.4)
  return (
    <>
      {[0, 100, 200].map((v) => (
        <React.Fragment key={v}>
          <T x={spx(v)} y={SP.y0 + 2.2} size={2.4} color={FAINT} o={o} className="tabular">
            {v}
          </T>
          <T x={SP.x0 - 1.2} y={spy(v)} size={2.4} anchor="end" color={FAINT} o={v ? prediction : 0} className="tabular">
            {v}
          </T>
        </React.Fragment>
      ))}
      <T x={spx(SP.max / 2)} y={SP.y0 + 5.6} size={2.4} color={MUTED} o={o}>
        实际卖了几杯
      </T>
      <T x={SP.x0 + 1} y={spy(SP.max) - 0.6} size={2.4} anchor="start" color={MUTED} o={o * (1 - enter(t, b.trained - 0.4, 0.4)) * enter(t, b.days20 - 0.2, 0.4)}>
        每个点是训练的一天
      </T>
      <T x={SP.x0 + 1} y={spy(SP.max) - 0.6} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.trained - 0.1, 0.4)} className="film-halo">
        神经网络预测几杯
      </T>
      <T x={54} y={spy(SP.max) - 0.6} size={2.4} anchor="end" color={MUTED} o={prediction} className="film-halo">
        虚线：预测 = 实际
      </T>
      <T x={SP.x0} y={52} size={2.4} anchor="start" weight={600} color={NET_C} o={prediction}>
        ● 训练的 {SIZES.sales[0]} 天
      </T>
      <T x={54} y={52} size={2.4} anchor="end" weight={600} color={ERR_C} o={o * enter(t, b.unseen, 0.4)}>
        ● 没见过的 {TEST_ROWS.sales} 天
      </T>
      <T x={58} y={13} size={2.6} anchor="start" weight={600} o={right * enter(t, b.days20 - 0.2, 0.4)} className="tabular">
        {SIZES.sales[0]} 天数据
      </T>
      <T x={58} y={17.5} size={2.6} anchor="start" weight={600} color={NET_C} o={right * enter(t, b.knobs - 0.1, 0.4)} className="tabular">
        {netParams(SALES_COLUMNS.length)} 个旋钮
      </T>
      <T x={58} y={25} size={2.4} anchor="start" color={MUTED} o={right * enter(t, b.trained, 0.4)} className="tabular">
        训练过的 {SIZES.sales[0]} 天
      </T>
      <T x={58} y={29.2} size={3.2} anchor="start" weight={600} color={NET_C} o={right * enter(t, b.err126 - 0.1, 0.4)} className="tabular">
        平均差 {fit ? fErr(fit.trainErr) : ""} 杯
      </T>
      <T x={58} y={36} size={2.4} anchor="start" color={MUTED} o={right * enter(t, b.unseen, 0.4)} className="tabular">
        没见过的 {TEST_ROWS.sales} 天
      </T>
      <T x={58} y={40.2} size={3.2} anchor="start" weight={600} color={ERR_C} o={right * enter(t, b.err1924 - 0.1, 0.4)} className="tabular">
        平均差 {fit ? fErr(fit.testErr) : ""} 杯
      </T>
      <T x={58} y={46.5} size={3} anchor="start" weight={600} o={right * enter(t, b.overfit - 0.1, 0.4)}>
        过拟合
      </T>
      {/* the baseline */}
      <Term x={58} y={14} anchor="start" word="基线" gloss="先拿简单的模型定一个对照的成绩" o={base * enter(t, b.baseline - 0.1, 0.4)} size={4.2} />
      <T x={58} y={26} size={2.6} anchor="start" weight={600} color={LINEAR_C} o={base}>
        线性模型
      </T>
      <T x={58} y={30.6} size={2.6} anchor="start" o={base * enter(t, b.coef - 0.1, 0.4)}>
        预测 = <span style={{ color: LINEAR_C }}>w₁</span>·气温 + <span style={{ color: LINEAR_C }}>w₂</span>·周末 + …
      </T>
      <T x={65} y={35} size={2.6} anchor="start" o={base * enter(t, b.const - 0.1, 0.4)}>
        + <span style={{ color: LINEAR_C }}>w₅</span>·减价 + <span style={{ color: LINEAR_C }}>b</span>
      </T>
      <T x={58} y={38.6} size={2.4} anchor="start" color={MUTED} o={base * enter(t, b.coef + 0.4, 0.4)} className="tabular">
        {SALES_COLUMNS.length} 个系数 w + 1 个起始量 b
      </T>
      <T x={58} y={42} size={2.4} anchor="start" color={MUTED} o={base * enter(t, b.coef + 0.4, 0.4)} className="tabular">
        = {SALES_COLUMNS.length + 1} 个旋钮
      </T>
      <T x={58} y={46} size={2.6} anchor="start" o={base * enter(t, b.more - 0.1, 0.4)}>
        用留出成绩比较候选
      </T>
    </>
  )
}

// ── 波形: the picture ─────────────────────────────────────────────────────────
const WP = { x0: 8, x1: 92, y: 24, k: 5 }
function waveXY(i: number, v: number, slide: number) {
  const x0 = lerp(WP.x0, 5, slide)
  const x1 = lerp(WP.x1, 47, slide)
  return [x0 + ((x1 - x0) * i) / (WAVE_LEN - 1), WP.y - WP.k * lerp(1, 0.75, slide) * v] as const
}
const ONE = 31
const NET_LAYERS = [6, 7, 7, 1]
const NET_BOX = { x: 62, y: 14, w: 24, h: 20 }

function WavePicture({ t, b, still }: StageProps) {
  const slide = move(t, b.raw - 0.4, 1.2, still) * (1 - move(t, b.todo1 + 0.1, 0.3, still))
  // gone for the 2012 bars and the fine-tuning, back on the card when the camera pulls out
  const waveO = 1 - enter(t, b.y2012 - 0.4, 0.5) * (1 - enter(t, b.todo1 + 0.1, 0.4))
  const parts = during(t, b.hum - 0.2, b.before)
  const bars = during(t, b.diff - 0.3, b.raw - 0.3)
  const dots = pulse(t, b.samples, 1.4)
  const path = WAVE.total.map((v, i) => {
    const [x, y] = waveXY(i, v, slide)
    return `${i ? "L" : "M"}${fx(x)} ${fx(y)}`
  })
  const sway = WAVE.sway.map((v, i) => {
    const [x, y] = waveXY(i, v, slide)
    return `${i ? "L" : "M"}${fx(x)} ${fx(y)}`
  })
  // the hum alone, at the waveform's own scale
  const hum = WAVE.hum.map((v, i) => `${i ? "L" : "M"}${fx(WP.x0 + ((WP.x1 - WP.x0) * i) / (WAVE_LEN - 1))} ${fx(44 - WP.k * v)}`)
  const [ox, oy] = waveXY(ONE, WAVE.total[ONE], slide)
  const netP = move(t, b.learnF - 0.6, 1.2, still)
  const netO = enter(t, b.raw + 0.6, 0.5) * (1 - enter(t, b.y2012 - 0.4, 0.5))
  return (
    <>
      <g opacity={waveO}>
        <path d={`M${WP.x0} ${WP.y}H${WP.x1}`} stroke={BORDER} strokeWidth={0.2} opacity={1 - slide} />
        <path d={sway.join("")} stroke={MUTED} strokeWidth={0.4} strokeDasharray="1 0.8" opacity={parts} />
        <path d={path.join("")} stroke={ERR_C} strokeWidth={0.45} />
        {WAVE.total.map((v, i) => {
          const [x, y] = waveXY(i, v, slide)
          return <circle key={i} cx={x} cy={y} r={0.35 + 0.35 * dots} fill={ERR_C} opacity={0.4 + 0.6 * dots} stroke="none" />
        })}
        <path d={hum.join("")} stroke={ERR_C} strokeWidth={0.4} opacity={parts} />
        <circle cx={ox} cy={oy} r={2.4} stroke={FG} strokeWidth={0.3} opacity={during(t, b.onePoint - 0.2, b.before)} />
        {/* the hand-made feature: each step to the next sample, squared */}
        <g opacity={bars}>
          {WAVE.total.slice(1).map((v, i) => {
            const d2 = (v - WAVE.total[i]) ** 2
            const x = WP.x0 + ((WP.x1 - WP.x0) * (i + 0.5)) / (WAVE_LEN - 1)
            const grow = enter(t, b.diff + 0.02 * i, 0.3)
            return <path key={i} d={`M${fx(x)} 46V${fx(46 - 3.2 * d2 * grow)}`} stroke={TREES_C} strokeWidth={0.7} />
          })}
          <path d={`M${WP.x0} 46H${WP.x1}`} stroke={MUTED} strokeWidth={0.2} />
        </g>
        {/* into a network */}
        <g opacity={netO}>
          {/* every one of the 64 samples goes in: the whole waveform funnels into the input column */}
          {(() => {
            const [ex, ey] = waveXY(WAVE_LEN - 1, 0, slide)
            return <path d={`M${fx(ex)} ${fx(ey - 5)}L${NET_BOX.x} ${NET_BOX.y}V${NET_BOX.y + NET_BOX.h}L${fx(ex)} ${fx(ey + 5)}Z`} fill={NET_C} opacity={0.14 * netP} stroke={NET_C} strokeWidth={0.15} />
          })()}
          <Net x={NET_BOX.x} y={NET_BOX.y} w={NET_BOX.w} h={NET_BOX.h} layers={NET_LAYERS} p={netP} />
        </g>
      </g>
      <WaveBars t={t} b={b} />
      <FineTune t={t} b={b} />
    </>
  )
}

/** ILSVRC-2012, top-5 test error: the winning deep network and the second-best entry (Krizhevsky et al. 2012). */
export const IMAGENET = { year: 2012, net: 15.3, second: 26.2 }
const IB = { x0: 30, y1: 25, y2: 35, k: 1.9 }
/** five candidate classes for one picture, none of them the true one (示意) */
const CANDIDATES = ["桥", "船", "塔", "钟楼", "风车"]
function WaveBars({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.y2012 - 0.2, 0.5) * (1 - enter(t, b.fewData - 0.4, 0.5))
  if (o <= 0.002) return null
  const g1 = enter(t, b.dnn - 0.1, 0.9)
  const g2 = enter(t, b.second - 0.1, 0.9)
  const tiles = 1 - enter(t, b.dnn - 0.2, 0.4)
  return (
    <g opacity={o}>
      {/* one picture and its five candidate classes (示意), until the results come */}
      <g opacity={enter(t, b.y2012 + 0.1, 0.5) * tiles}>
        <rect x={31} y={21} width={13} height={10} rx={0.5} stroke={MUTED} strokeWidth={0.3} fill="none" />
        <path d="M36 29L36.7 25H38.3L39 29Z M35.8 24.6L37.5 22.5L39.2 24.6Z" fill={MUTED} stroke="none" />
        <path d="M35.6 24H33.4M39.4 24H41.6M32.5 29.3H42.5" stroke={MUTED} strokeWidth={0.35} />
      </g>
      {CANDIDATES.map((_, i) => (
        <rect key={i} x={50} y={20.4 + i * 3.8} width={15} height={3.2} rx={0.5} stroke={MUTED} strokeWidth={0.25} fill="none" opacity={enter(t, b.top5 + 0.12 * i, 0.4) * tiles} />
      ))}
      <path d={`M${IB.x0} 20V40`} stroke={MUTED} strokeWidth={0.3} opacity={1 - tiles} />
      <rect x={IB.x0} y={IB.y2 - 2.2} width={IB.k * IMAGENET.second * g2} height={4.4} fill={MUTED} opacity={0.55} stroke="none" />
      <rect x={IB.x0} y={IB.y1 - 2.2} width={IB.k * IMAGENET.net * g1} height={4.4} fill={NET_C} stroke="none" />
    </g>
  )
}

function FineTune({ t, b }: { t: number; b: Beats }) {
  const o = enter(t, b.fewData - 0.2, 0.5) * (1 - enter(t, b.todo1 - 0.15, 0.3))
  if (o <= 0.002) return null
  const own = enter(t, b.own - 0.2, 0.5)
  return (
    <g opacity={o}>
      <Net x={12} y={18} w={22} h={18} layers={[6, 7, 7, 3]} />
      <Arrow x1={40} y1={27} x2={58} y2={27} o={own} color={FG} />
      <Net x={64} y={18} w={22} h={18} layers={[6, 7, 7, 3]} o={own} color={TREES_C} />
    </g>
  )
}

function WaveWords({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const waveO = o * (1 - enter(t, b.y2012 - 0.4, 0.5))
  const parts = o * during(t, b.hum - 0.2, b.before)
  const featO = o * during(t, b.diff - 0.3, b.raw - 0.3)
  const netO = o * enter(t, b.raw + 0.6, 0.5) * (1 - enter(t, b.y2012 - 0.4, 0.5))
  const barsO = o * enter(t, b.y2012 - 0.2, 0.5) * (1 - enter(t, b.fewData - 0.4, 0.5))
  const ftO = o * enter(t, b.fewData - 0.2, 0.5)
  const [ox, oy] = waveXY(ONE, WAVE.total[ONE], 0)
  return (
    <>
      <T x={WP.x0} y={9.5} size={2.4} anchor="start" color={MUTED} o={waveO * (1 - enter(t, b.design - 0.3, 0.4))}>
        一段有故障的合成波形 · {WAVE_LEN} 个采样点，纵向是振动幅度
      </T>
      <T x={WP.x1} y={15} size={2.4} anchor="end" color={MUTED} o={parts}>
        虚线：慢慢的晃动（正常的部分）
      </T>
      <T x={WP.x0} y={38.5} size={2.4} anchor="start" weight={600} color={ERR_C} o={parts}>
        故障：叠上去的快速抖动（高频），单独画出来是这样
      </T>
      <T x={ox} y={oy + 4.4} size={2.6} weight={600} o={o * during(t, b.onePoint - 0.1, b.before)} className="tabular">
        单点（{WAVE.total[ONE].toFixed(2)}）加一道门槛：接近瞎猜
      </T>
      <T x={WP.x1} y={9.5} size={2.6} anchor="end" weight={600} o={o * during(t, b.design - 0.1, b.fe - 0.3)}>
        一种做法：人来设计特征
      </T>
      <T x={WP.x0} y={50} size={2.4} anchor="start" color={TREES_C} o={featO * enter(t, b.diff - 0.2, 0.4)}>
        相邻两点的差，各自平方
      </T>
      <T x={WP.x1} y={50} size={2.6} anchor="end" weight={600} o={featO * enter(t, b.simple - 0.6, 0.4)} className="tabular">
        加起来：这一段 {roughness(WAVE.total).toFixed(1)}，正常的一段 {roughness(WAVE_CALM).toFixed(1)}
      </T>
      <Term x={50} y={10.5} word="特征工程" gloss="人来设计，从原始数据里算出有用的量，再交给模型" o={featO * enter(t, b.fe - 0.1, 0.4)} size={4} />
      <T x={NET_BOX.x + NET_BOX.w / 2} y={NET_BOX.y + NET_BOX.h + 5} size={2.6} weight={600} color={NET_C} o={netO * enter(t, b.learnF - 0.3, 0.4)}>
        神经网络从原始数据里学出特征
      </T>
      <T x={NET_BOX.x + NET_BOX.w / 2} y={NET_BOX.y - 2.4} size={2.4} color={MUTED} o={netO * enter(t, b.raw + 1, 0.4)}>
        输入全部 {WAVE_LEN} 个点（节点数为示意）
      </T>
      <T x={NET_BOX.x + NET_BOX.w + 3} y={NET_BOX.y + NET_BOX.h / 2} size={2.6} anchor="start" weight={600} o={netO * enter(t, b.learnF + 0.4, 0.4)}>
        有故障
      </T>
      <T x={NET_BOX.x + NET_BOX.w + 3} y={NET_BOX.y + NET_BOX.h / 2 + 3.4} size={2.4} anchor="start" color={MUTED} o={netO * enter(t, b.learnF + 0.4, 0.4)}>
        对这一段
      </T>
      {/* 2012 */}
      <T x={IB.x0} y={13} size={2.6} anchor="start" weight={600} o={barsO}>
        {IMAGENET.year} 年 · 一场图像识别比赛
      </T>
      <T x={IB.x0} y={17} size={2.4} anchor="start" color={MUTED} o={barsO * enter(t, b.top5 - 0.1, 0.4)}>
        正确类别不在五个候选里的图片占比（越低越好）
      </T>
      <T x={31} y={34} size={2.4} anchor="start" color={MUTED} o={barsO * enter(t, b.y2012 + 0.1, 0.4) * (1 - enter(t, b.dnn - 0.2, 0.4))}>
        这张图：灯塔
      </T>
      {CANDIDATES.map((c, i) => (
        <T key={c} x={51} y={22 + i * 3.8} size={2.4} anchor="start" o={barsO * enter(t, b.top5 + 0.12 * i, 0.4) * (1 - enter(t, b.dnn - 0.2, 0.4))}>
          {c}
        </T>
      ))}
      <T x={51} y={41.2} size={2.4} anchor="start" color={ERR_C} o={barsO * enter(t, b.top5 + 0.8, 0.4) * (1 - enter(t, b.dnn - 0.2, 0.4))}>
        候选里没有灯塔：算错（示意）
      </T>
      <T x={IB.x0 - 1.5} y={IB.y1} size={2.6} anchor="end" weight={600} color={NET_C} o={barsO * enter(t, b.dnn - 0.1, 0.4)}>
        七个网络集成
      </T>
      <T x={IB.x0 - 1.5} y={IB.y2} size={2.6} anchor="end" color={MUTED} o={barsO * enter(t, b.second - 0.1, 0.4)}>
        第二名
      </T>
      <T x={IB.x0 + IB.k * IMAGENET.net + 1.5} y={IB.y1} size={3.2} anchor="start" weight={600} o={barsO * enter(t, b.e153 - 0.1, 0.4)} className="tabular">
        {IMAGENET.net}%
      </T>
      <T x={IB.x0 + IB.k * IMAGENET.second + 1.5} y={IB.y2} size={3.2} anchor="start" weight={600} o={barsO * enter(t, b.e262 - 0.1, 0.4)} className="tabular">
        {IMAGENET.second}%
      </T>
      {/* fine-tuning */}
      <T x={23} y={41} size={2.6} weight={600} o={ftO * enter(t, b.pretrained - 0.1, 0.4)}>
        在相关数据上训好的网络
      </T>
      <T x={49} y={23.5} size={2.4} o={ftO * enter(t, b.own - 0.1, 0.4)}>
        用自己的数据接着训
      </T>
      <T x={75} y={41} size={3} weight={600} color={TREES_C} o={ftO * enter(t, b.ft - 0.1, 0.4)}>
        微调
      </T>
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
const PICTURES: Record<CaseId, (p: StageProps) => React.ReactNode> = {
  fee: (p) => <FeePicture {...p} />,
  renew: (p) => <RenewPicture {...p} />,
  sales: (p) => <SalesPicture {...p} />,
  wave: (p) => <WavePicture {...p} />,
}

function Stage({ t, b, still }: StageProps) {
  const c = cam(t, b, still)
  const appear = (id: CaseId) => enter(t, b.question + 0.15 + 0.35 * (CARD[id].n - 1), 0.5)
  // 1 · each question lights its cards
  const lit: Record<CaseId, number> = {
    fee: Math.max(pulse(t, b.q1, 1.2), pulse(t, b.c1, 1.2)),
    renew: Math.max(pulse(t, b.q2, 1.2), pulse(t, b.c2, 1.2)),
    sales: Math.max(pulse(t, b.q3, 1.2), pulse(t, b.c3, 1.2)),
    wave: Math.max(pulse(t, b.q2b, 1.2), pulse(t, b.c4, 1.2)),
  }
  for (const id of IDS) lit[id] = Math.max(lit[id], pulse(t, b.q4, 1.4))
  const dim = 1 - 0.55 * during(t, b.dlWord, b.notDefault + 0.4)
  return (
    <>
      <World cam={c}>
        <Svg>
          {IDS.map((id) => {
            const k = CARD[id]
            const o = appear(id)
            if (o <= 0.002) return null
            return (
              <g key={id} opacity={o * dim}>
                <rect x={k.x} y={k.y} width={CW} height={CH} rx={0.8} fill="var(--background)" stroke={lit[id] > 0.01 ? FG : BORDER} strokeWidth={0.25 + 0.3 * lit[id]} />
                <g transform={`translate(${k.x} ${k.y}) scale(${S})`}>{PICTURES[id]({ t, b, still })}</g>
              </g>
            )
          })}
        </Svg>
      </World>
      <CardTitles t={t} b={b} c={c} />
      <ChapterOne t={t} b={b} still={still} />
      <FeeWords t={t} b={b} o={inside(t, b, "fee")} />
      <RenewWords t={t} b={b} still={still} o={inside(t, b, "renew")} />
      <SalesWords t={t} b={b} o={inside(t, b, "sales")} />
      <WaveWords t={t} b={b} o={inside(t, b, "wave")} />
      <ChapterSix t={t} b={b} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

/** The cards' names, readable whenever the camera is not inside a card. */
function CardTitles({ t, b, c }: { t: number; b: Beats; c: Cam }) {
  const out = (c.zoom < 1.2 ? 1 : 0) * (1 - during(t, b.dlWord - 0.2, b.dl + 0.6, 0.3, 0.4))
  return (
    <>
      {IDS.map((id) => {
        const k = CARD[id]
        const [x, y] = toScreen(c, k.x + 1.6, k.y + 2)
        const onStage = x > 1 && x + 14 < 99 && y > 5 && y < 54 ? 1 : 0
        return (
          <T key={id} x={x} y={y} size={c.zoom > 0.8 ? 2.8 : 2.4} anchor="start" weight={600} o={out * onStage * enter(t, b.question + 0.15 + 0.35 * (k.n - 1), 0.5)}>
            <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
              {k.n}
            </span>
            {k.title}
          </T>
        )
      })}
    </>
  )
}

// ── 1 深度学习不是默认答案 ────────────────────────────────────────────────────
const QUESTIONS = [
  { beat: "q1", text: "有没有现成的规则" },
  { beat: "q2", text: "各列含义不同，还是逐时刻的值" },
  { beat: "q3", text: "数据有多少" },
  { beat: "q4", text: "在没见过的数据上比一比" },
] as const

function ChapterOne({ t, b, still }: StageProps) {
  if (t > b.fee + 1) return null
  const pill = during(t, b.dlWord - 0.1, b.notDefault + 0.3)
  // the pill sits over the middle of the four cards, then moves to the right half as the camera pulls back
  const toRight = move(t, b.dl - 0.1, 1.3, still)
  const px = lerp(50, 74, toRight)
  const py = lerp(30.5, 11, toRight)
  const netO = during(t, b.nn - 0.2, b.notDefault)
  const netP = move(t, b.layers - 0.3, 1.6, still)
  const notO = during(t, b.notDefault - 0.1, b.q1 - 0.2)
  const listO = during(t, b.q1 - 0.3, b.fee - 0.4)
  return (
    <>
      <Svg>
        {pill > 0.002 && <rect x={px - 9} y={py - 3} width={18} height={6} rx={3} fill="var(--background)" stroke={NET_C} strokeWidth={0.35} opacity={pill * (1 - toRight)} />}
        {IDS.map((id) => {
          const k = CARD[id]
          const tx = k.x + CW / 2
          const ty = k.y + CH / 2
          const a = during(t, b.dlWord + 0.1 + 0.1 * k.n, b.dl - 0.2)
          const len = Math.hypot(tx - 50, ty - 30.5)
          return <Arrow key={id} x1={50 + ((tx - 50) * 4) / len} y1={30.5 + ((ty - 30.5) * 4) / len} x2={50 + ((tx - 50) * 12) / len} y2={30.5 + ((ty - 30.5) * 12) / len} color={NET_C} o={a} />
        })}
        <Net x={60} y={18} w={28} h={18} layers={[5, 6, 6, 6, 1]} p={netP} o={netO} />
      </Svg>
      <T x={px} y={py} size={lerp(3.4, 3, toRight)} weight={600} color={NET_C} o={pill}>
        深度学习？
      </T>
      <Term x={74} y={42.5} word="深度神经网络" gloss="每层把上一层的结果变换后交给下一层" color={NET_C} o={netO * enter(t, b.nn, 0.4)} size={3.8} />
      <T x={95} y={14.5} size={2.4} anchor="end" color={MUTED} o={netO * enter(t, b.layers + 0.6, 0.4)}>
        神经网络：课程里有专门一章细讲
      </T>
      <T x={74} y={51} size={2.6} o={netO * enter(t, b.see - 0.1, 0.4)}>
        看图、听声音：刷新了以前的最好成绩
      </T>
      <T x={74} y={22} size={3.6} weight={600} o={notO}>
        不是默认答案
      </T>
      <T x={74} y={30} size={2.8} o={notO * enter(t, b.which - 0.1, 0.4)}>
        先试哪一类方法？
      </T>
      <T x={74} y={35} size={2.8} color={MUTED} o={notO * enter(t, b.shape - 0.1, 0.4)}>
        看问题长什么样
      </T>
      {QUESTIONS.map((q, i) => (
        <T key={q.beat} x={53} y={18 + i * 6.4} size={2.8} anchor="start" weight={i === 3 ? 600 : 400} o={listO * enter(t, b[q.beat] - 0.1, 0.4)}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
            {i + 1}
          </span>
          {q.text}
        </T>
      ))}
    </>
  )
}

// ── 6 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterSix({ t, b }: { t: number; b: Beats }) {
  if (t < b.todo1 - 0.5) return null
  const o = enter(t, b.todo1 + 0.3, 0.5)
  return (
    <>
      <T x={53} y={12} size={3.2} anchor="start" weight={600} o={o * enter(t, b.desk - 0.1, 0.4)}>
        诊断台：四个案子
      </T>
      <T x={53} y={20} size={2.8} anchor="start" weight={600} o={o * enter(t, b.diagnose - 0.1, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        默认条件下，押哪类留出成绩最好
      </T>
      <T x={53} y={26} size={2.8} anchor="start" weight={600} o={o * enter(t, b.check - 0.1, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        点「检验」：现场算各方法的成绩
      </T>
      <T x={56.4} y={30.4} size={2.6} anchor="start" color={MUTED} o={o * enter(t, b.heldout - 0.1, 0.4)}>
        在留出数据上比
      </T>
      <T x={53} y={39} size={2.8} anchor="start" weight={600} o={o * enter(t, b.watch - 0.1, 0.4)}>
        盯住两样
      </T>
      <T x={53} y={43.6} size={2.6} anchor="start" o={o * enter(t, b.watch + 0.3, 0.4)}>
        留出成绩和训练成绩差多少
      </T>
      <T x={56.4} y={47.6} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.notTrain - 0.1, 0.4)}>
        落差大时，检查是否过拟合
      </T>
      <T x={53} y={51.6} size={2.6} anchor="start" o={o * enter(t, b.change1 - 0.1, 0.4)}>
        改一个条件之后，名次变不变
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "什么时候不需要深度学习",
  audio,
  timing,
  // the four cards on the left, the four questions on the right
  poster: timing.beats.q4 + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function WhichModelFilm() {
  return <LessonFilm film={film} />
}
