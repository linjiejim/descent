import * as React from "react"
import { trace } from "@/lab/colors"
import { GOAL_LOSS, HE_STD, RECORDS, RECORD_IDS, STEPS, WIDTH, checkup, layerFactor, type Settings } from "@/widgets/training/deep-nets"
import { RECORD_RUNS } from "@/widgets/training/deep-nets-runs"
import { fRatio } from "@/widgets/training/deep-view"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 深了为什么难训, six chapters. Every bar and curve on screen is the lesson's own:
 * the per-layer sizes are deep-nets.ts's checkup() of a real network, the curves are the three records' recorded losses.
 * The only things that are not measured are the arithmetic of chapter 1 (every layer × 0.9, × 1.1: just a product),
 * the layer boxes and the sketch of the unit row in chapter 4 (marked as sketches), and the in-between frames of
 * a bar chart that glides from one real checkup to another (both ends are measured).
 *
 * 1 越深越难训        a row of layer boxes with a forward arrow over it and a backward one under it, a "× a" riding on
 *   each arrow (输出的大小 / 梯度往回传) → the boxes are carried into bars: two panels of 21 bars, 0.9^k shrinking and
 *   1.1^k growing, drawn left to right as the narration says 连乘 → 0.12 and 6.7 land on the last bars.
 * 2 梯度消失和爆炸     carried by the bars: a 20-layer net's real gradient sizes, drawn from the last layer back to the first
 *   as the arrow runs (std 0.1: smaller each step back, 梯度消失), then the same bars glide to std 0.5 (bigger each step
 *   back, 梯度爆炸).
 * 3 初始化：管开头     carried by the bar chart, which now shows the output sizes: std glides 0.1 → 0.5 → 0.25 and the bars
 *   follow (a real checkup at each displayed std); the formula and 0.25 come in over it; the bars dim at 没有这个保证.
 * 4 归一化：管全程     the chart gives way to three boxes (加权求和 → 归一化 → ReLU), the 归一化 box lights up; the row of 32
 *   units under it is 一个点；then the chart returns: std 0.5 plain (growing) glides into std 0.5 normalized (near 1);
 *   the chart fades into two cards (the old explanation, the 2018 study) and the 层归一化 line.
 * 5 残差连接：改结构    the boxes of one layer (输入 → 改动 → +), the skip path drawn over them, the gradient's way back
 *   under them; then 152 层 and the hypothesis, the three ticks of the degradation problem, and 首尾比值不极端 ≠ 训得动.
 * 6 接下来动手         the two experiments as a card; the three records' real loss curves draw themselves in a row.
 *
 * Times come only from beats (b.*). film.test.ts checks the numbers the narration says against the model.
 */

const CHAPTERS = chaptersOf(script, timing)

const MUTED = "var(--muted-foreground)"
const FG = "var(--foreground)"
const OUT_C = trace.data // sizes of the layers' outputs
const GRAD_C = trace.fourth // gradients
const BAD_C = trace.error
const GOOD_C = trace.good
const WARN_C = trace.loss
const NORM_C = trace.second
const RES_C = trace.weights

// ── the numbers: computed, nothing typed in ──────────────────────────────────
const plain = (depth: number, std: number): Settings => ({ depth, std, norm: false, residual: false })
/** The 20-layer plain networks of chapters 2–3 (std 0.1 and 0.5 are the two ends, the He value the middle). */
export const FILM_SETTINGS = { small: plain(20, 0.1), big: plain(20, 0.5), he: plain(20, HE_STD), bigNorm: { ...plain(20, 0.5), norm: true } }
const CK = {
  small: checkup(FILM_SETTINGS.small),
  big: checkup(FILM_SETTINGS.big),
  he: checkup(FILM_SETTINGS.he),
  bigNorm: checkup(FILM_SETTINGS.bigNorm),
}
const LAYERS = 20
/** A real checkup of the 20-layer plain net at a std (to the slider's 0.01), cached: the bars that glide between two stds are measured at every std the screen shows. */
const plainCache = new Map<number, ReturnType<typeof checkup>>()
const plainCk = (std: number) => {
  let c = plainCache.get(std)
  if (!c) plainCache.set(std, (c = checkup(plain(LAYERS, std))))
  return c
}
/** Progress 0 → 1 over [at, at + dur]; with reduced motion (still) it just steps at `at`. */
const mkGlide = (still?: boolean) => (still ? (t: number, at: number, _dur?: number) => (t >= at ? 1 : 0) : glideP)
const mkPulse = (still?: boolean) => (still ? (_t: number, _at: number, _d?: number) => 0 : pulse)
/** The arithmetic of chapter 1: 21 bars, 0.9^k and 1.1^k. */
const POW = (a: number) => Array.from({ length: LAYERS + 1 }, (_, k) => a ** k)
const DOWN = POW(0.9)
const UP = POW(1.1)

export const FILM_NUMBERS = {
  down: DOWN[LAYERS],
  up: UP[LAYERS],
  heStd: HE_STD,
  width: WIDTH,
  /** the gradient at layer 1 against the last layer, small and big std; outputs of the big std without and with normalization */
  gradSmall: CK.small.gradRel[0],
  gradBig: CK.big.gradRel[0],
  outHe: CK.he.outRel[LAYERS - 1],
  outBig: CK.big.outRel[LAYERS - 1],
  outBigNorm: CK.bigNorm.outRel[LAYERS - 1],
  factorSmall: layerFactor(0.1),
  factorBig: layerFactor(0.5),
}

// ── drawing helpers ──────────────────────────────────────────────────────────
const fx = (v: number) => v.toFixed(2)
/** Shown from a to z, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const log10 = (v: number) => (Number.isFinite(v) && v > 0 ? Math.log10(v) : v > 0 ? 6 : -6)
const mixLog = (a: number, b: number, p: number) => 10 ** lerp(log10(a), log10(b), p)
const mixAll = (a: number[], b: number[], p: number) => a.map((v, i) => mixLog(v, b[i], p))
const glideP = (t: number, at: number, dur: number) => easeInOut(clamp01((t - at) / dur))

function Arrow({ x1, y1, x2, y2, color = FG, o = 1, width = 0.45, p = 1, dashed }: { x1: number; y1: number; x2: number; y2: number; color?: string; o?: number; width?: number; p?: number; dashed?: boolean }) {
  if (o <= 0.002 || p <= 0.002) return null
  const ex = lerp(x1, x2, p)
  const ey = lerp(y1, y2, p)
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const h = 1.5
  return (
    <g opacity={o} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(ex)} ${fx(ey)}`} strokeDasharray={dashed ? "1.2 1" : undefined} />
      {p > 0.98 && <path d={`M${fx(ex - ux * h - uy * h * 0.55)} ${fx(ey - uy * h + ux * h * 0.55)}L${fx(ex)} ${fx(ey)}L${fx(ex - ux * h + uy * h * 0.55)} ${fx(ey - uy * h - ux * h * 0.55)}`} />}
    </g>
  )
}

function Box({ x, y, w, h, color = FG, o = 1, fill = "none", width = 0.4 }: { x: number; y: number; w: number; h: number; color?: string; o?: number; fill?: string; width?: number }) {
  if (o <= 0.002) return null
  return <rect x={fx(x - w / 2)} y={fx(y - h / 2)} width={w} height={h} rx={1.2} fill={fill} stroke={color} strokeWidth={width} opacity={o} />
}

/**
 * Bars for per-layer sizes on a log axis, 10^-6 … 10^6 → ±hMax, up for bigger than 1 and down for smaller, off the
 * reference line at yRef. `p` reveals the bars one after another, from the left or from the right.
 */
function LogBarsG({ values, x0, x1, yRef, hMax, color, o = 1, p = 1, from = "left" }: { values: number[]; x0: number; x1: number; yRef: number; hMax: number; color: string; o?: number; p?: number; from?: "left" | "right" }) {
  if (o <= 0.002) return null
  const n = values.length
  const step = (x1 - x0) / n
  return (
    <g opacity={o}>
      {values.map((v, i) => {
        const r = from === "left" ? i : n - 1 - i
        const shown = clamp01(p * (n + 2) - r)
        if (shown <= 0.01) return null
        const h = (Math.max(-6, Math.min(6, log10(v))) / 6) * hMax * shown
        const up = h >= 0
        const hh = Math.max(0.25, Math.abs(h))
        const clipped = !Number.isFinite(v) || Math.abs(log10(v)) > 6
        const bx = x0 + i * step + step * 0.15
        const tipY = up ? yRef - hh : yRef + hh
        return (
          <g key={i}>
            <rect x={fx(bx)} y={fx(up ? yRef - hh : yRef)} width={fx(step * 0.7)} height={fx(hh)} fill={color} opacity={0.5 + 0.5 * shown} />
            {clipped && shown > 0.9 && <path d={`M${fx(bx - 0.1)} ${fx(tipY)}h${fx(step * 0.7 + 0.2)}l${fx(-step * 0.35 - 0.1)} ${up ? -1.1 : 1.1}z`} fill={BAD_C} />}
          </g>
        )
      })}
    </g>
  )
}

function LogBars(props: Parameters<typeof LogBarsG>[0]) {
  return (
    <Svg>
      <LogBarsG {...props} />
    </Svg>
  )
}

/** The reference line "1" the log bars hang from. */
function RefLine({ x0, x1, yRef, o = 1, label = "1" }: { x0: number; x1: number; yRef: number; o?: number; label?: string }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <path d={`M${x0} ${yRef}H${x1}`} stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.8 0.8" opacity={o} />
      </Svg>
      <T x={x0 - 0.8} y={yRef} size={2.4} anchor="end" color={MUTED} o={o}>
        {label}
      </T>
    </>
  )
}

const CH_X0 = 10
const CH_X1 = 92
const CH_Y = 31
const CH_H = 13

// ── chapter 1 ────────────────────────────────────────────────────────────────
function ChapterOne({ t, b, still }: StageProps) {
  const gl = mkGlide(still)
  const pl = mkPulse(still)
  const boxes = Array.from({ length: 7 }, (_, i) => 14 + i * 12)
  const a = during(t, 0.3, b.nine - 0.35, 0.5, 0.5)
  const fwd = gl(t, b.forward - 0.2, 1.4)
  const back = gl(t, b.backward - 0.2, 1.4)
  const panel = during(t, b.nine - 0.45, b.vanish - 0.5, 0.5, 0.5)
  const pDown = gl(t, b.nine - 0.3, b.tenth - b.nine + 0.4)
  const pUp = gl(t, b.eleven - 0.3, b.seven - b.eleven + 0.6)
  const U = 3.9
  const yBase = 44
  const barsX = (x0: number, vals: number[], p: number, color: string) => (
    <>
      {vals.map((v, i) => {
        const shown = clamp01(p * (vals.length + 2) - i)
        if (shown <= 0.01) return null
        const h = v * U * shown
        return <rect key={i} x={fx(x0 + i * 1.95 + 0.25)} y={fx(yBase - h)} width={1.45} height={fx(h)} fill={color} opacity={0.5 + 0.5 * shown} />
      })}
    </>
  )
  return (
    <>
      <Svg>
        <g opacity={a}>
          {boxes.map((x, i) => (
            <rect key={i} x={fx(x - 4.5)} y={22} width={9} height={11} rx={1.2} fill="none" stroke={FG} strokeWidth={0.4} opacity={enter(t, 0.5 + i * 0.12, 0.4)} />
          ))}
        </g>
        <g opacity={a}>
          <Arrow x1={10} y1={17.5} x2={92} y2={17.5} color={OUT_C} p={fwd} />
          <Arrow x1={92} y1={38} x2={10} y2={38} color={GRAD_C} p={back} />
        </g>
        <g opacity={panel}>
          <path d={`M6 ${yBase}H47M53 ${yBase}H94`} stroke={MUTED} strokeWidth={0.25} />
          {barsX(6, DOWN, pDown, OUT_C)}
          {barsX(53, UP, pUp, GRAD_C)}
        </g>
      </Svg>
      <T x={10} y={9.5} size={2.8} anchor="start" weight={600} color={OUT_C} o={a * enter(t, b.forward, 0.4)}>
        往前算：每一层的输出
      </T>
      <T x={10} y={46} size={2.8} anchor="start" weight={600} color={GRAD_C} o={a * enter(t, b.backward, 0.4)}>
        往回传：梯度
      </T>
      {[28, 56, 80].map((x, i) => (
        <T key={i} x={x} y={14.2} size={3} weight={600} color={OUT_C} o={a * enter(t, b.times1 + i * 0.25, 0.4)} anchor="middle">
          大致 × 一个数
        </T>
      ))}
      {[80, 54, 28].map((x, i) => (
        <T key={i} x={x} y={41.2} size={3} weight={600} color={GRAD_C} o={a * enter(t, b.times2 + i * 0.25, 0.4)} anchor="middle">
          大致 × 一个数
        </T>
      ))}
      <T x={50} y={52} size={2.4} color={MUTED} o={a * enter(t, b.outSize, 0.4)}>
        每个方框是一层
      </T>
      {/* the product: two panels of bars */}
      <T x={26} y={9.5} size={3.2} weight={600} color={OUT_C} o={panel * enter(t, b.nine - 0.2, 0.4)}>
        算术：每层乘 0.9
      </T>
      <T x={73} y={9.5} size={3.2} weight={600} color={GRAD_C} o={panel * enter(t, b.eleven - 0.2, 0.4)}>
        算术：每层乘 1.1
      </T>
      <T x={26} y={47.6} size={2.4} color={MUTED} o={panel * enter(t, b.chain, 0.4)}>
        起点 = 1，连乘 20 次
      </T>
      <T x={73} y={47.6} size={2.4} color={MUTED} o={panel * enter(t, b.chain, 0.4)}>
        起点 = 1，连乘 20 次
      </T>
      <T x={26} y={yBase - DOWN[LAYERS] * U - 4} size={3.6} weight={600} color={OUT_C} o={panel * enter(t, b.tenth, 0.4)} scale={1 + 0.15 * pl(t, b.tenth, 0.8)}>
        {DOWN[LAYERS].toFixed(2)}
      </T>
      <T x={73} y={yBase - UP[LAYERS] * U - 3.5} size={3.6} weight={600} color={GRAD_C} o={panel * enter(t, b.seven, 0.4)} scale={1 + 0.15 * pl(t, b.seven, 0.8)}>
        {UP[LAYERS].toFixed(1)}
      </T>
      <T x={50} y={52.2} size={2.4} color={MUTED} o={panel * enter(t, b.nine, 0.4)}>
        算术示例：每层乘同一个数，没有训练
      </T>
    </>
  )
}

// ── chapter 2 ────────────────────────────────────────────────────────────────
function ChapterTwo({ t, b, still }: StageProps) {
  const gl = mkGlide(still)
  const show = during(t, b.vanish - 0.2, b.init - 0.1, 0.5, 0.4)
  const draw = gl(t, b.tiny - 0.2, 2.6)
  const toBig = gl(t, b.moreOne - 0.2, 1.4)
  // the bars are a real checkup at the std on screen (0.1 → 0.5, to the slider's 0.01)
  const std = Number(lerp(0.1, 0.5, toBig).toFixed(2))
  const vals = plainCk(std).gradRel
  const atEnd = toBig < 0.02 || toBig > 0.98
  const footer = t < b.init ? show * enter(t, b.tiny, 0.4) : 0
  return (
    <>
      <RefLine x0={CH_X0} x1={CH_X1} yRef={CH_Y} o={show} />
      <Svg>
        <Arrow x1={70} y1={CH_Y + CH_H + 3.6} x2={24} y2={CH_Y + CH_H + 3.6} color={GRAD_C} o={show} p={draw} />
      </Svg>
      <LogBars values={vals} x0={CH_X0} x1={CH_X1} yRef={CH_Y} hMax={CH_H} color={GRAD_C} o={show} p={draw} from="right" />
      <T x={CH_X0} y={CH_Y + CH_H + 3.6} size={2.4} anchor="start" color={MUTED} o={show}>
        第 1 层
      </T>
      <T x={CH_X1} y={CH_Y + CH_H + 3.6} size={2.4} anchor="end" color={MUTED} o={show}>
        第 {LAYERS} 层
      </T>
      
      <T x={50} y={50.2} size={2.4} color={MUTED} o={footer}>
        体检实测：{LAYERS} 个隐藏层的普通网络，标准差 {std.toFixed(2)}；对数刻度，最后一层 = 1
      </T>
      <T x={50} y={52.9} size={2.4} color={MUTED} o={footer}>
        {atEnd ? "红色三角：超出刻度，画到边上" : "标准差在变，每一刻都是现算的体检"}
      </T>
      {/* 梯度消失 */}
      <T x={CH_X0} y={15.5} size={3} anchor="start" weight={600} color={GRAD_C} o={show * enter(t, b.tiny + 1.4, 0.4) * (1 - toBig)}>
        第 1 层：{fRatio(vals[0])}
      </T>
      <Term x={50} y={9.5} word="梯度消失" gloss="梯度很小，前面几层几乎不动" o={show * enter(t, b.vanishWord, 0.4) * (1 - enter(t, b.moreOne - 0.3, 0.4))} color={BAD_C} />
      <T x={CH_X1} y={17.8} size={2.8} anchor="end" color={MUTED} o={show * enter(t, b.lessOne, 0.4) * (1 - enter(t, b.moreOne - 0.3, 0.4))}>
        这次体检：第 1 层比最后一层小
      </T>
      {/* 梯度爆炸 */}
      <T x={CH_X0} y={15.5} size={3} anchor="start" weight={600} color={GRAD_C} o={show * enter(t, b.huge, 0.4) * toBig}>
        第 1 层：{fRatio(vals[0])}
      </T>
      <Term x={50} y={9.5} word="梯度爆炸" gloss="梯度很大，一步可能冲很远" o={show * enter(t, b.explodeWord, 0.4)} color={BAD_C} />
      <T x={CH_X1} y={17.8} size={2.8} anchor="end" color={MUTED} o={show * enter(t, b.moreOne, 0.4)}>
        这次体检：第 1 层比最后一层大
      </T>
    </>
  )
}

// ── chapter 3 ────────────────────────────────────────────────────────────────
function ChapterThree({ t, b, still }: StageProps) {
  const gl = mkGlide(still)
  const show = during(t, b.init - 0.2, b.norm - 0.5, 0.4, 0.5)
  // the chart of output sizes, which the std walks: 0.1 → 0.5 (the proportion), then to the He value
  const toBig = gl(t, b.stdWord - 0.1, 3.0)
  const toHe = gl(t, b.formula - 0.2, 1.8)
  const std = Number(lerp(lerp(0.1, 0.5, toBig), HE_STD, toHe).toFixed(2))
  // a real checkup at the std on screen
  const outs = plainCk(std).outRel
  const moving = (toBig > 0.02 && toBig < 0.98) || (toHe > 0.02 && toHe < 0.98) ? 1 : 0
  const dim = 1 - 0.65 * enter(t, b.noGuarantee, 0.6)
  const draw = enter(t, b.init - 0.1, 0.6)
  return (
    <>
      <RefLine x0={CH_X0} x1={CH_X1} yRef={CH_Y} o={show * draw} />
      <LogBars values={outs} x0={CH_X0} x1={CH_X1} yRef={CH_Y} hMax={CH_H} color={OUT_C} o={show * draw * dim} />
      <T x={CH_X0} y={CH_Y + CH_H + 3.6} size={2.4} anchor="start" color={MUTED} o={show * draw}>
        第 1 层
      </T>
      <T x={CH_X1} y={CH_Y + CH_H + 3.6} size={2.4} anchor="end" color={MUTED} o={show * draw}>
        第 {LAYERS} 层
      </T>
      <T x={50} y={50.2} size={2.4} color={MUTED} o={t < b.init ? 0 : show * draw}>
        实测：{LAYERS} 个隐藏层，标准差 {std.toFixed(2)}；输出大小，第 1 层 = 1，对数刻度
      </T>
      <T x={50} y={52.9} size={2.4} color={MUTED} o={show * draw * moving}>
        标准差在变，每一刻都是现算的体检
      </T>
      {/* the std and what each layer multiplies by */}
      <T x={8} y={9} size={3} anchor="start" weight={600} o={show * enter(t, b.stdWord, 0.4) * (1 - enter(t, b.zeroCenter - 0.3, 0.4))}>
        标准差 <span className="tabular" style={{ color: RES_C }}>{std.toFixed(2)}</span>
      </T>
      <T x={8} y={14} size={2.8} anchor="start" color={MUTED} o={show * enter(t, b.prop, 0.4) * (1 - enter(t, b.zeroCenter - 0.3, 0.4))} className="tabular">
        理论上每层约乘 {fRatio(layerFactor(std))}
      </T>
      {/* the formula */}
      <T x={8} y={9} size={3.2} anchor="start" weight={600} o={show * enter(t, b.formula, 0.4) * (1 - enter(t, b.units - 0.2, 0.4))}>
        标准差 = √（2 ÷ 输入个数）
      </T>
      <T x={8} y={9} size={3.2} anchor="start" weight={600} o={show * enter(t, b.units, 0.4)}>
        隐藏层每层 {WIDTH} 个单元：√（2 ÷ {WIDTH}）= <span style={{ color: RES_C }}>{HE_STD}</span>
      </T>
      <T x={8} y={14.2} size={2.6} anchor="start" color={MUTED} o={show * enter(t, b.zeroCenter, 0.4) * (1 - enter(t, b.onlyStartB - 0.2, 0.4))}>
        前提：权重独立、零中心，偏置为 0{enter(t, b.relu, 0.3) > 0.5 ? "，用 ReLU" : ""}
      </T>
      <T x={8} y={14.2} size={2.6} anchor="start" weight={600} color={WARN_C} o={show * enter(t, b.onlyStartB, 0.4)}>
        只管训练一开始，是估算{enter(t, b.noGuarantee, 0.4) > 0.5 ? "：权重变了，没有这个保证" : ""}
      </T>
      <Term x={92} y={9.5} word="He 初始化" gloss="何恺明等人，2015" o={show * enter(t, b.heWord, 0.4)} anchor="end" size={3.6} />
      <Term x={92} y={9.5} word="初始化" gloss="训练前先给权重取值" o={show * enter(t, b.initWord, 0.4) * (1 - enter(t, b.heWord - 0.6, 0.3))} anchor="end" size={3.6} />
    </>
  )
}

// ── chapter 4 ────────────────────────────────────────────────────────────────
function ChapterFour({ t, b, still }: StageProps) {
  const gl = mkGlide(still)
  const pipe = during(t, b.norm - 0.2, b.fixed - 0.3, 0.5, 0.5)
  const lit = enter(t, b.normWord, 0.4)
  const units = during(t, b.lnWord - 0.1, b.fixed - 0.3, 0.5, 0.5)
  const chart = during(t, b.fixed - 0.1, b.why - 0.3, 0.5, 0.5)
  const flat = gl(t, b.fixedSize - 1.2, 1.2)
  const between = flat > 0 && flat < 1
  const outs = mixAll(CK.big.outRel, CK.bigNorm.outRel, flat)
  const why1 = during(t, b.why - 0.1, b.firstView - 0.25, 0.5, 0.4)
  const cards = during(t, b.firstView - 0.3, b.res - 0.4, 0.5, 0.5)
  const dots = Array.from({ length: WIDTH }, (_, i) => 20 + i * (60 / (WIDTH - 1)))
  const boxX = [22, 50, 78]
  const names = ["加权求和", "归一化", "ReLU"]
  return (
    <>
      <Svg>
        <g opacity={pipe}>
          {boxX.map((x, i) => (
            <Box key={i} x={x} y={22} w={22} h={11} color={i === 1 ? NORM_C : FG} width={i === 1 ? 0.7 : 0.4} fill={i === 1 ? `color-mix(in srgb, ${NORM_C} ${Math.round(18 * lit)}%, transparent)` : "none"} />
          ))}
          <Arrow x1={33.5} y1={22} x2={38.5} y2={22} />
          <Arrow x1={61.5} y1={22} x2={66.5} y2={22} />
        </g>
        <g opacity={units}>
          {dots.map((x, i) => (
            <circle key={i} cx={fx(x)} cy={41} r={0.85} fill={NORM_C} />
          ))}
          <path d={`M20 44.5V46.2H80V44.5`} stroke={NORM_C} strokeWidth={0.4} fill="none" />
        </g>
      </Svg>
      {boxX.map((x, i) => (
        <T key={i} x={x} y={22} size={3.2} weight={600} color={i === 1 ? NORM_C : FG} o={pipe * enter(t, [b.sum, b.normWord, b.reluNorm][i] - 0.2, 0.4)}>
          {names[i]}
        </T>
      ))}
      <Term x={50} y={9.5} word="归一化" gloss="每层先减平均值，再按波动大小缩放" o={pipe * enter(t, b.normWord, 0.4) * (1 - enter(t, b.lnWord - 0.3, 0.3))} color={NORM_C} />
      <T x={50} y={31} size={3.2} weight={600} color={NORM_C} o={pipe * enter(t, b.pullBack, 0.4)}>
        减平均值，按波动缩放：方差接近 1
      </T>
      <Term x={50} y={9.5} word="层归一化" gloss="一个点、这一层的所有单元一起算（批归一化：一个单元、一批点）" o={pipe * enter(t, b.lnWord, 0.4)} color={NORM_C} />
      <T x={50} y={48.8} size={2.6} color={MUTED} o={units * enter(t, b.oneSample, 0.4)}>
        一个点在这一层的 {WIDTH} 个单元（示意）
      </T>
      {/* the same chart as chapter 3: std 0.5 plain, then normalized */}
      <RefLine x0={CH_X0} x1={CH_X1} yRef={CH_Y} o={chart} />
      <LogBars values={outs} x0={CH_X0} x1={CH_X1} yRef={CH_Y} hMax={CH_H} color={flat < 0.5 ? OUT_C : NORM_C} o={chart} />
      <T x={8} y={9} size={3} anchor="start" weight={600} o={chart * enter(t, b.anySize - 0.2, 0.4)}>
        隐藏层权重的标准差 <span className="tabular" style={{ color: RES_C }}>0.5</span>
      </T>
      <T x={8} y={14} size={2.8} anchor="start" color={MUTED} o={chart * enter(t, b.anySize - 0.2, 0.4)}>
        归一化：{between ? "从关到开" : flat === 0 ? "关" : "开"}
      </T>
      <T x={92} y={11} size={3.2} anchor="end" weight={600} color={NORM_C} o={chart * enter(t, b.fixedSize, 0.4)} className="tabular">
        第 {LAYERS} 层：{fRatio(CK.bigNorm.outRel[LAYERS - 1])}
      </T>
      <T x={50} y={50.2} size={2.4} color={MUTED} o={chart}>
        {between ? "两次体检之间的过渡（示意）" : "体检实测"}：{LAYERS} 个隐藏层的输出大小，第 1 层 = 1，对数刻度
      </T>
      {/* 为什么有效 */}
      <Svg>
        <g opacity={cards}>
          <Box x={26} y={26} w={42} h={27} color={MUTED} />
          <Box x={74} y={26} w={42} h={27} color={MUTED} />
        </g>
      </Svg>
      <T x={50} y={26} size={5} weight={600} o={why1}>
        为什么有效？说法不一
      </T>
      <T x={26} y={15.6} size={2.8} weight={600} color={OUT_C} o={cards * enter(t, b.firstView - 0.2, 0.4)}>
        原论文的解释（批归一化）
      </T>
      {["每层输入的分布", "训练时老在变，", "归一化压住这个变化"].map((s, i) => (
        <T key={i} x={26} y={21.5 + i * 3.8} size={2.6} o={cards * enter(t, b.oldView - 0.6 + i * 0.5, 0.4)}>
          {s}
        </T>
      ))}
      <T x={74} y={15.6} size={2.8} weight={600} color={GRAD_C} o={cards * enter(t, b.y2018 - 0.2, 0.4)}>
        2018 年的研究（批归一化）
      </T>
      {["对批归一化来说，", "输入分布稳不稳，", "关系不大；", "更像是损失的地形", "变平滑了"].map((s, i) => (
        <T key={i} x={74} y={21.5 + i * 3.8} size={2.6} o={cards * enter(t, b.y2018 + 0.6 + i * 0.7, 0.4)}>
          {s}
        </T>
      ))}
      <T x={50} y={44.5} size={3.2} weight={600} color={WARN_C} o={cards * enter(t, b.notSure - 0.3, 0.4)}>
        这两项研究还解释不了本课的层归一化
      </T>
      <T x={50} y={50} size={2.4} color={MUTED} o={cards * enter(t, b.disputed, 0.4)}>
        左：Ioffe 和 Szegedy，2015　右：Santurkar 等人，2018
      </T>
    </>
  )
}

// ── chapter 5 ────────────────────────────────────────────────────────────────
function ChapterFive({ t, b, still }: StageProps) {
  const gl = mkGlide(still)
  const pl = mkPulse(still)
  const sketch = during(t, b.res - 0.2, b.y2015 - 0.4, 0.5, 0.5)
  const skip = gl(t, b.plus - 0.3, 1.2)
  const backP = gl(t, b.gradRoad - 0.2, 1.4)
  const hiIn = pl(t, b.inputPart, 1.0)
  const hiF = pl(t, b.delta, 1.0)
  const hiPlus = pl(t, b.plus, 1.0)
  const paper = during(t, b.y2015 - 0.2, b.bnToo - 0.4, 0.5, 0.5)
  const degrade = during(t, b.degrade - 0.1, b.notOnly - 0.3, 0.5, 0.5)
  const only = during(t, b.notOnly - 0.1, b.todo - 0.5, 0.5, 0.6)
  const Y = 35
  return (
    <>
      <Svg>
        <g opacity={sketch}>
          <Box x={12} y={Y} w={15} h={10} color={FG} width={0.4 + 0.5 * hiIn} />
          <Box x={43} y={Y} w={30} h={10} color={RES_C} width={0.4 + 0.5 * hiF} />
          <circle cx={70} cy={Y} r={3.2} fill="none" stroke={FG} strokeWidth={0.4 + 0.5 * hiPlus} />
          <Box x={88} y={Y} w={15} h={10} color={FG} />
          <Arrow x1={19.5} y1={Y} x2={28} y2={Y} />
          <Arrow x1={58} y1={Y} x2={66.8} y2={Y} />
          <Arrow x1={73.2} y1={Y} x2={80.5} y2={Y} />
          <path d={`M16 ${Y - 5}V${Y - 14}`} stroke={OUT_C} strokeWidth={0.5} fill="none" opacity={skip > 0 ? 1 : 0} />
          <Arrow x1={16} y1={Y - 14} x2={70} y2={Y - 14} color={OUT_C} width={0.5} p={skip} />
          <path d={`M70 ${Y - 14}V${Y - 3.6}`} stroke={OUT_C} strokeWidth={0.5} fill="none" opacity={skip > 0.98 ? 1 : 0} />
          <Arrow x1={70} y1={Y + 9} x2={16} y2={Y + 9} color={GRAD_C} width={0.5} p={backP} dashed />
          {/* the other term: back through the change, then added to the first at the input */}
          <path d={`M63 ${Y + 9}V${Y + 6.5}H58`} stroke={RES_C} strokeWidth={0.5} fill="none" opacity={backP > 0.3 ? 1 : 0} />
          <Arrow x1={58} y1={Y + 6.5} x2={28} y2={Y + 6.5} color={RES_C} width={0.5} p={backP} dashed />
          <path d={`M28 ${Y + 6.5}H22V${Y + 9}`} stroke={RES_C} strokeWidth={0.5} fill="none" opacity={backP > 0.98 ? 1 : 0} />
          <circle cx={19} cy={Y + 9} r={1.8} fill="var(--background)" stroke={FG} strokeWidth={0.4} opacity={backP > 0.98 ? 1 : 0} />
        </g>
      </Svg>
      <T x={12} y={Y} size={3} weight={600} o={sketch}>
        输入
      </T>
      <T x={43} y={Y} size={3} weight={600} color={RES_C} o={sketch * enter(t, b.res + 0.8, 0.4)}>
        这层算出的改动
      </T>
      <T x={70} y={Y + 0.2} size={4} weight={600} o={sketch * enter(t, b.plus - 0.2, 0.4)}>
        +
      </T>
      <T x={88} y={Y} size={3} weight={600} o={sketch}>
        输出
      </T>
      <Term x={50} y={9.5} word="残差连接" gloss="输出 = 输入 + 这层的改动" o={sketch * enter(t, b.resWord, 0.4)} color={RES_C} />
      <T x={43} y={Y - 17.4} size={2.8} weight={600} color={OUT_C} o={sketch * enter(t, b.directRoad, 0.4)}>
        不经过变换的直路（和改动在「+」处相加）
      </T>
      <T x={43} y={Y + 13.5} size={2.8} weight={600} color={GRAD_C} o={sketch * enter(t, b.gradRoad, 0.4)}>
        梯度分两路：一项绕过改动，一项经过改动，在输入处相加
      </T>
      <T x={50} y={53.6} size={2.4} color={MUTED} o={sketch * enter(t, b.resWord, 0.4)}>
        结构示意：本课网络里一层的计算（等宽，输入直接相加）
      </T>
      {/* the paper */}
      <T x={50} y={19} size={9} weight={600} color={RES_C} o={paper * enter(t, b.layers152, 0.4)} scale={1 + 0.1 * pl(t, b.layers152, 0.8)} className="tabular">
        152 层
      </T>
      <T x={50} y={27.4} size={2.8} color={MUTED} o={paper * enter(t, b.y2015, 0.4)}>
        何恺明等人，2015 年公开（CVPR 2016 发表）；图像网络
      </T>
      <T x={50} y={37} size={3.2} weight={600} color={WARN_C} o={paper * enter(t, b.hypo - 0.2, 0.4)}>
        为什么好训：论文的猜测
      </T>
      <T x={50} y={42.6} size={3} o={paper * enter(t, b.easier - 0.3, 0.4)}>
        当最合适的输出接近输入时，学改动更容易
      </T>
      {/* the degradation problem */}
      {[
        { at: b.bnToo, text: "不带残差的图像网络，加了批归一化", c: GOOD_C },
        { at: b.healthy, text: "反向梯度的大小也正常", c: GOOD_C },
        { at: b.worse, text: "18 层加到 34 层：训练图片分错的比例反而更高", c: BAD_C },
      ].map((r, i) => (
        <React.Fragment key={i}>
          <T x={16} y={16 + i * 8.5} size={3.2} weight={600} color={r.c} anchor="start" o={degrade * enter(t, r.at - 0.2, 0.4)}>
            {i < 2 ? "✓" : "✗"}
          </T>
          <T x={23} y={16 + i * 8.5} size={3.2} weight={i === 2 ? 600 : 400} anchor="start" o={degrade * enter(t, r.at - 0.2, 0.4)}>
            {r.text}
          </T>
        </React.Fragment>
      ))}
      <Term x={50} y={46} word="退化问题" gloss="论文里的叫法（ImageNet 图像网络）" o={degrade * enter(t, b.degradeWord, 0.4)} color={BAD_C} size={4} />
      <T x={50} y={52.2} size={2.4} color={MUTED} o={degrade * enter(t, b.bnToo, 0.4)}>
        来源：ResNet 论文的图像实验，不是本课的小网络
      </T>
      {/* 首尾比值不极端 ≠ 训得动 */}
      <T x={50} y={26} size={6.2} weight={600} o={only * enter(t, b.normalNot - 0.2, 0.4)}>
        首尾比值不极端
      </T>
      <T x={50} y={34.5} size={6.2} weight={600} color={BAD_C} o={only * enter(t, b.notEnough - 0.3, 0.4)}>
        ≠ 训得动
      </T>
      <T x={50} y={42} size={2.6} color={MUTED} o={only * enter(t, b.notOnly, 0.4)}>
        体检只看开训前的大小
      </T>
    </>
  )
}

// ── chapter 6 ────────────────────────────────────────────────────────────────
const CURVE = { y0: 1e-2, y1: 1e1 }
const curvePath = (losses: (number | null)[], x0: number, w: number, top: number, h: number) => {
  const pts: string[] = []
  losses.forEach((v, i) => {
    if (v === null || !Number.isFinite(v)) return
    const ly = clamp01((Math.log10(Math.max(CURVE.y0, v)) - Math.log10(CURVE.y0)) / (Math.log10(CURVE.y1) - Math.log10(CURVE.y0)))
    pts.push(`${pts.length ? "L" : "M"}${fx(x0 + (i / (STEPS - 1)) * w)} ${fx(top + h - ly * h)}`)
  })
  return pts.join("")
}

function ChapterSix({ t, b, still }: StageProps) {
  const show = enter(t, b.todo - 0.2, 0.6)
  const top = 28
  const h = 13
  const w = 28
  const xs = [5, 36, 67]
  const goalY = top + h - ((Math.log10(GOAL_LOSS) - Math.log10(CURVE.y0)) / (Math.log10(CURVE.y1) - Math.log10(CURVE.y0))) * h
  return (
    <>
      <T x={5} y={8} size={3.2} anchor="start" weight={600} o={show}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        开训前体检
      </T>
      <T x={9.2} y={12.4} size={2.6} anchor="start" color={MUTED} o={show * enter(t, b.oneWay, 0.4)}>
        训练之前：数据往前走一趟，梯度往回走一趟
      </T>
      <T x={9.2} y={16} size={2.6} anchor="start" color={OUT_C} o={show * enter(t, b.measure, 0.4)}>
        量每层输出和梯度的大小
      </T>
      <T x={5} y={21.2} size={3.2} anchor="start" weight={600} o={show * enter(t, b.rescue - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        救一份记录
      </T>
      <T x={9.2} y={25.2} size={2.6} anchor="start" color={MUTED} o={show * enter(t, b.oneOfThree - 0.2, 0.4)}>
        三项里改一项<span style={{ opacity: enter(t, b.goal - 0.1, 0.4) }}>；第 {STEPS} 步的损失低于 <span className="tabular">{GOAL_LOSS}</span></span>
      </T>
      <Svg>
        {RECORD_IDS.map((id, i) => {
          const p = still ? 1 : enter(t, b.three + i * 0.35, 0.8)
          return (
            <g key={id} opacity={enter(t, b.three + i * 0.35 - 0.1, 0.4)}>
              <path d={`M${xs[i]} ${top}V${top + h}H${xs[i] + w}`} stroke={MUTED} strokeWidth={0.25} fill="none" />
              <path d={`M${xs[i]} ${fx(goalY)}H${xs[i] + w}`} stroke={GOOD_C} strokeWidth={0.25} strokeDasharray="0.8 0.8" />
              <path d={curvePath(RECORD_RUNS[id].losses, xs[i], w, top, h)} stroke={id === "two" ? BAD_C : WARN_C} strokeWidth={0.55} fill="none" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} strokeLinejoin="round" />
            </g>
          )
        })}
      </Svg>
      {RECORD_IDS.map((id, i) => (
        <React.Fragment key={id}>
          <T x={xs[i] + w / 2} y={top + h + 3.4} size={2.8} weight={600} o={enter(t, b.three + i * 0.35, 0.4)}>
            {RECORDS[id].label}
          </T>
          <T x={xs[i] + w / 2} y={top + h + 7} size={2.4} color={MUTED} o={enter(t, b.three + i * 0.35 + 0.4, 0.4)}>
            {RECORDS[id].symptom}
          </T>
        </React.Fragment>
      ))}
      <T x={xs[1] + 3} y={top + 3.2} size={2.4} anchor="start" color={BAD_C} o={enter(t, b.three + 0.9, 0.4)}>
        第 2 步已是 {Number(RECORD_RUNS.two.losses[1]).toExponential(1).replace("e+", "e")}
      </T>
      <T x={xs[1] + 3} y={top + 6.4} size={2.4} anchor="start" color={BAD_C} o={enter(t, b.three + 0.9, 0.4)}>
        第 {RECORD_RUNS.two.losses.length} 步不是数
      </T>
      <T x={xs[2] + w} y={goalY - 1.6} size={2.4} anchor="end" color={GOOD_C} o={enter(t, b.goal, 0.4)}>
        虚线：目标 {GOAL_LOSS}
      </T>
      <T x={50} y={52.2} size={3} weight={600} o={enter(t, b.watchBars - 0.2, 0.4)}>
        盯住：<span style={{ color: OUT_C }}>体检里每层的大小</span>
        <span style={{ opacity: enter(t, b.watchCurve - 0.1, 0.4) }}>
          ，你这次的<span style={{ color: WARN_C }}>曲线</span>最后有没有停在 {GOAL_LOSS} 下方
        </span>
      </T>
    </>
  )
}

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
  title: "深了为什么难训",
  audio,
  timing,
  poster: timing.beats.vanishWord + 1.5,
  Stage,
  chapters: CHAPTERS,
}

export default function DeepNetsFilm() {
  return <LessonFilm film={film} />
}
