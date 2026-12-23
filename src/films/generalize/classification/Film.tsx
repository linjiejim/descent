import * as React from "react"
import { trace } from "@/lab/colors"
import { BEST, XS, YS } from "@/widgets/fit/descent"
import { LN3, N, POINTS, TRAIN, biasSweep, demoIndex, lossOf, model, readPoint, readSet, softmax, train, worstIndex, type Model } from "@/widgets/generalize/classification"
import { ACC_C, CLASS_COLORS, LOSS_C, WRONG_C } from "@/widgets/generalize/classification-format"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 从数字到类别, 4 min 12 s (draft timing, no voice yet), six chapters. The lesson's sixty points and its trained
 * classifier carry the film. The plane sits big in the middle, then left; while one point's numbers are worked out
 * (chapters 2 and 3) it shrinks to the left edge and the right two thirds become that point's rows, bars and curve.
 *
 * 1 从数字到类别
 *   the twelve points and the best line of 损失 / 梯度下降, a prediction read off the line (一个数) → carried by the
 *   plot, which slides left: two kinds of question (垃圾邮件？猫还是狗？), 分类 (Term) → carried by the twelve points,
 *   which fly into the plane and take a class's colour and shape while the other 48 fade in (60 个点, three classes,
 *   the legend under the plane) → the plane slides left: a number line 0, 1, 2 with A, B, C on it → struck out
 *   (knock); the numbering is changed (A and B trade places on the line): who is near whom changes, the points do not
 *   → the example point is ringed and the plane shrinks to the edge; three rows on the right, three knobs each (the
 *   first row's knobs named: 横, 纵, 偏置), then each row's score as a signed bar labelled 原始分数: 分数 (Term) → the
 *   highest one, 判成 B 类.
 * 2 softmax：分数变概率          carried by the three score bars, which stay
 *   the negative bars and an arrow past the end (没有上限) → what a probability has to be (the bars stay, marked
 *   原始分数, under the title 目标) → softmax (Term): each bar
 *   becomes e to its score (all positive, the high one far longer) → carried by those bars, which slide end to end into
 *   one stacked bar, the length of 1 → its three numbers land under it (0.78, 0.15, 0.07) → +10 on every score: a
 *   second stacked bar, the same (gone when the ratio line starts) → a two-class example, scores 1 and 0: 2.7 times →
 *   B's score climbs by 2, its part of the bar grows.
 * 3 交叉熵：给概率打分            carried by the stacked bar, which moves up; below it the curve −ln p
 *   交叉熵 (Term) → B's part of the bar is picked out → the curve draws in, B's 0.78 → 0.25 worked on the right, three
 *   dots (1 → 0, 0.5 → 0.69, 0.1 → 2.3), an arrow up at 0 → the worst point is ringed on the plane, its bar replaces
 *   the example's, its dot on the curve (0.055 → 2.9, knock) → those retire as the next line starts; a third each:
 *   1.1, a dashed line → the curve gives way to sixty bars and their mean.
 * 4 为什么不直接用准确率          carried by the plane, which grows back, now with its regions and its wrong points ringed
 *   准确率 (Term), 53/60 → class C's bias turns a little (−1 … 1 round the trained value): the C region's edges creep;
 *   right, right answers against that knob (stairs) and the loss (smooth), a cursor on both; the count holds, then
 *   steps (the point that changes side flashes) → the flat stretch the cursor now stands on is marked 梯度 = 0 (knock),
 *   and the mark goes as the smooth line starts → the knob moves off the bottom and a slope is drawn on the smooth
 *   curve → the knob goes back; the right half becomes the training run, the plane labelled 训练结束后的分区.
 * 5 这个概率能信几分             carried by the example point: its bar and a question; then the plane fades, a scheme (示意)
 *   an input like none of the three → the classifier → a bar that still adds up to 1 → ten answers said at 0.9, checked:
 *   校准 (Term).
 * 6 接下来动手做什么             the closing card (fade): the two experiments by their titles on the page, with what to
 *   do and what to watch, left; the plane small on the right with the example point and its three probabilities,
 *   which give way to experiment 2's slider (the curve itself and the ×3 result stay off screen: the prediction).
 *
 * Every number on screen comes from @/widgets/generalize/classification, the lesson's own data and the classifier the
 * experiments use; film.test.ts checks the ones the narration says. The film never shows the far corner or scales all
 * the scores at once: those are the two predictions. Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the lesson's experiment colours ─────────────────────────────────
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const LINE_C = trace.weights
const DATA_C = trace.data
const CC = CLASS_COLORS
const CLASS_NAMES = ["A", "B", "C"]

// ── the model and the numbers: all computed ──────────────────────────────────
const M = model()
const RUN = train()
const DEMO_I = demoIndex(M)
const DEMO = POINTS[DEMO_I]
const DEMO_R = readPoint(M, DEMO.x, DEMO.y)
const WORST_I = worstIndex(M)
const WORST = POINTS[WORST_I]
const WORST_R = readPoint(M, WORST.x, WORST.y)
const SET = readSet(M)
/** Class C's bias from 1 below to 1 above its trained value, 801 settings. */
const SWEEP = biasSweep(M, 801, 1)
const SHIFT = 10
const SHIFTED = DEMO_R.scores.map((s) => s + SHIFT)
/** B's score climbing by this much in chapter 2 (拉得越开). */
const CLIMB = 2
const r2 = (v: number) => v.toFixed(2)
const r1 = (v: number) => v.toFixed(1)
const minus = (s: string) => s.replace("-", "−")
const shiftC = (d: number): Model => ({ W: M.W, b: M.b.map((v, k) => (k === 2 ? v + d : v)) })

/** The stretch of the sweep round the trained knob where the count of right answers holds, going down, and the next step. */
function plateau() {
  const at0 = SWEEP.findIndex((s) => Math.abs(s.d) < 1e-9)
  let i = at0
  while (i > 0 && SWEEP[i - 1].correct === SWEEP[at0].correct) i--
  const before = readSet(shiftC(SWEEP[i].d)).wrong
  const after = readSet(shiftC(SWEEP[i - 1].d)).wrong
  // SWEEP[i] is the last setting on the plateau, SWEEP[i − 1] the first past the step
  return { flatTo: SWEEP[i].d, jumpTo: SWEEP[i - 1].d, from: SWEEP[at0].correct, after: SWEEP[i - 1].correct, switched: before.findIndex((w, j) => w !== after[j]) }
}
const PLATEAU = plateau()
/** The stretch the cursor stands on once it has stepped past the jump: from the first setting past it, going down, while the count holds. */
const PLATEAU_AFTER = (() => {
  let i = SWEEP.findIndex((s) => Math.abs(s.d - PLATEAU.jumpTo) < 1e-9)
  const top = i
  while (i > 0 && SWEEP[i - 1].correct === SWEEP[top].correct) i--
  return { from: SWEEP[top].d, to: SWEEP[i].d, correct: SWEEP[top].correct }
})()

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  n: N,
  demo: { index: DEMO_I, label: DEMO.label, probs: DEMO_R.probs.map(r2), scores: DEMO_R.scores.map(r2) },
  shifted: softmax(SHIFTED).map(r2),
  ratio: (() => {
    const p = softmax([1, 0])
    return r1(p[0] / p[1])
  })(),
  climb: softmax(DEMO_R.scores.map((s, k) => (k === 1 ? s + CLIMB : s)))[1],
  curve: { p1: String(Math.abs(Math.round(-Math.log(1)))), p05: r2(-Math.log(0.5)), p01: r1(-Math.log(0.1)), third: r1(LN3) },
  exLoss: { p: r2(DEMO_R.probs[1]), loss: r2(lossOf(DEMO_R.scores, DEMO.label)) },
  worst: { index: WORST_I, label: WORST.label, pick: WORST_R.pick, p: WORST_R.probs[WORST.label].toFixed(3), loss: r1(lossOf(WORST_R.scores, WORST.label)) },
  run: { steps: TRAIN.steps, from: r2(RUN.loss[0]), to: r2(RUN.loss[RUN.loss.length - 1]), correct: RUN.correct[RUN.correct.length - 1] },
  mean: r2(SET.loss),
  plateau: PLATEAU,
  sweep: SWEEP,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

// ── the plane: where it sits, and how its points land on the stage ───────────
interface Place {
  cx: number
  cy: number
  /** stage units per unit of the plane */
  s: number
}
/** The plane is centred a little below 0, where the clouds are; it shows ±3.6 round that. */
const YC = -0.3
const HALF = 3.6
const BIG: Place = { cx: 50, cy: 28.5, s: 5.8 }
const LEFT: Place = { cx: 24.5, cy: 30, s: 5.3 }
const SIDE: Place = { cx: 17, cy: 30, s: 3.6 }
const MINI: Place = { cx: 77, cy: 30, s: 4.2 }
const lerpPlace = (a: Place, c: Place, p: number): Place => ({ cx: lerp(a.cx, c.cx, p), cy: lerp(a.cy, c.cy, p), s: lerp(a.s, c.s, p) })
const PX = (P: Place, x: number) => P.cx + x * P.s
const PY = (P: Place, y: number) => P.cy - (y - YC) * P.s

function placeAt(t: number, b: Beats, still: boolean): Place {
  let P = lerpPlace(BIG, LEFT, move(t, b.codes - 0.3, 1.2, still))
  P = lerpPlace(P, SIDE, move(t, b.score - 0.4, 1.2, still))
  P = lerpPlace(P, LEFT, move(t, b.acc - 0.3, 1.2, still))
  P = lerpPlace(P, MINI, move(t, b.todo1 + 0.2, 1.4, still))
  return P
}
/** The plane's own opacity: in at 60 个点, out once chapter 5 turns to its scheme, back small for the closing card. */
const planeO = (t: number, b: Beats) => Math.max(during(t, b.toy - 0.6, b.sumone, 0.6, 0.6), enter(t, b.todo1 + 0.4, 0.6))

/** The classes' regions: the plane's square cut by the two half-planes where class k's score beats each other one. */
function regions(m: Model): [number, number][][] {
  const square: [number, number][] = [
    [-HALF, YC - HALF],
    [HALF, YC - HALF],
    [HALF, YC + HALF],
    [-HALF, YC + HALF],
  ]
  return [0, 1, 2].map((k) => {
    let poly = square
    for (const j of [0, 1, 2]) {
      if (j === k) continue
      const a = m.W[k][0] - m.W[j][0]
      const c = m.W[k][1] - m.W[j][1]
      const d = m.b[k] - m.b[j]
      poly = clipHalf(poly, (x, y) => a * x + c * y + d)
    }
    return poly
  })
}
/** Sutherland–Hodgman against one half-plane f ≥ 0. */
function clipHalf(poly: [number, number][], f: (x: number, y: number) => number): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const fp = f(p[0], p[1])
    const fq = f(q[0], q[1])
    if (fp >= 0) out.push(p)
    if (fp >= 0 !== fq >= 0) {
      const u = fp / (fp - fq)
      out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u])
    }
  }
  return out
}

/** A class mark on the stage: A circle, B square, C triangle. */
function Mark({ x, y, k, r = 0.75, o = 1 }: { x: number; y: number; k: number; r?: number; o?: number }) {
  if (o <= 0.002) return null
  const common = { fill: CC[k], stroke: "var(--background)", strokeWidth: r * 0.22, opacity: o }
  if (k === 0) return <circle cx={x} cy={y} r={r} {...common} />
  if (k === 1) return <rect x={x - r * 0.88} y={y - r * 0.88} width={r * 1.76} height={r * 1.76} {...common} />
  const h = r * 1.25
  return <path d={`M${fx(x)} ${fx(y - h)}L${fx(x + h * 0.95)} ${fx(y + h * 0.65)}L${fx(x - h * 0.95)} ${fx(y + h * 0.65)}Z`} {...common} />
}

// ── 1: the fit plot of the line lessons ──────────────────────────────────────
const FIT = { x0: 22, x1: 78, y0: 47, y1: 8, xmax: 3.2, ymax: 5.6 }
const fitX = (x: number) => FIT.x0 + (x / FIT.xmax) * (FIT.x1 - FIT.x0)
const fitY = (y: number) => FIT.y0 - (y / FIT.ymax) * (FIT.y0 - FIT.y1)
const FIT_AT = 2
/** Which of the sixty each of the twelve flies to: every fifth, so all three classes get some. */
const LANDING = Array.from({ length: XS.length }, (_, i) => i * 5)

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  const P = placeAt(t, b, still)
  return (
    <>
      <FitPlot t={t} b={b} still={still} />
      <Plane t={t} b={b} still={still} P={P} />
      <ChapterOne t={t} b={b} still={still} P={P} />
      <ScoreBars t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} P={P} />
      <ChapterFour t={t} b={b} still={still} P={P} />
      <ChapterFive t={t} b={b} still={still} P={P} />
      <ChapterSix t={t} b={b} still={still} P={P} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

interface SceneProps extends StageProps {
  P: Place
}

function FitPlot({ t, b, still }: StageProps) {
  if (t > b.toy + 1.6) return null
  const slide = move(t, b.kinds - 0.2, 1.2, still)
  // the plot slides left and shrinks while the questions come in
  const k = lerp(1, 0.62, slide)
  const ox = lerp(0, -14, slide)
  const at = (x: number, y: number) => [50 + (fitX(x) - 50) * k + ox, 28 + (fitY(y) - 28) * k] as const
  const fly = (i: number) => move(t, b.toy - 0.3 + i * 0.04, 1.1, still)
  const lineO = 1 - enter(t, b.toy - 0.4, 0.5)
  const [lx0, ly0] = at(0, BEST.b)
  const [lx1, ly1] = at(FIT.xmax, BEST.b + BEST.w * FIT.xmax)
  const yhat = BEST.b + BEST.w * FIT_AT
  const [tx, ty] = at(FIT_AT, yhat)
  const [bx, by] = at(FIT_AT, 0)
  const [ax0, ay0] = at(0, 0)
  const [ax1] = at(FIT.xmax, 0)
  const [, ayTop] = at(0, FIT.ymax)
  const predO = during(t, b.pred - 0.2, b.kinds, 0.4, 0.4) * lineO
  return (
    <>
      <Svg>
        <path d={`M${fx(ax0)} ${fx(ayTop)}V${fx(ay0)}H${fx(ax1)}`} stroke={FAINT} strokeWidth={0.2} fill="none" opacity={lineO} />
        <path d={`M${fx(lx0)} ${fx(ly0)}L${fx(lx1)} ${fx(ly1)}`} stroke={LINE_C} strokeWidth={0.45} opacity={lineO * enter(t, b.line - 0.3, 0.6)} />
        <path d={`M${fx(bx)} ${fx(by)}V${fx(ty)}`} stroke={LINE_C} strokeWidth={0.25} strokeDasharray="0.8 0.6" opacity={predO} />
        <circle cx={tx} cy={ty} r={0.9} fill="var(--background)" stroke={LINE_C} strokeWidth={0.3} opacity={predO} />
        {XS.map((x, i) => {
          const [sx, sy] = at(x, YS[i])
          const p = fly(i)
          const dest = POINTS[LANDING[i]]
          const ex = PX(BIG, dest.x)
          const ey = PY(BIG, dest.y)
          if (p > 0.001) return <Mark key={i} x={lerp(sx, ex, p)} y={lerp(sy, ey, p)} k={dest.label} r={lerp(0.7, 0.8, p)} o={1 - enter(t, b.toy + 1.1, 0.3)} />
          return <circle key={i} cx={sx} cy={sy} r={0.7} fill={DATA_C} />
        })}
      </Svg>
      <T x={tx - 1.8} y={ty - 2.6} size={2.8} anchor="end" color={LINE_C} weight={600} o={predO} className="tabular">
        预测值 {yhat.toFixed(2)}
      </T>
      <T x={50} y={52.5} size={3} weight={600} o={during(t, b.oneNum - 0.2, b.kinds, 0.4, 0.4) * lineO}>
        输出：一个数
      </T>
    </>
  )
}

function Plane({ t, b, still, P }: SceneProps) {
  const o = planeO(t, b)
  if (o <= 0.002) return null
  // the regions: from chapter 4 (class C's bias turning) on
  const d = knobAt(t, b, still)
  const regO = Math.max(during(t, b.acc - 0.2, b.sumone, 0.6, 0.6), enter(t, b.todo1 + 0.6, 0.6))
  const m = shiftC(d)
  const polys = regO > 0.002 ? regions(m) : []
  const others = enter(t, b.toy + 0.6, 0.8)
  const ringWrong = during(t, b.share - 0.2, b.trust, 0.4, 0.5)
  const wrongNow = regO > 0.002 ? readSet(m).wrong : SET.wrong
  const r = P.s * 0.14
  const x0 = PX(P, -HALF)
  const y0 = PY(P, YC + HALF)
  const size = 2 * HALF * P.s
  const legend = during(t, b.three - 0.2, b.score - 0.4)
  const flip = pulse(t, b.jump + 0.2, 1.2)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={x0} y={y0} width={size} height={size} fill="none" stroke="var(--border)" strokeWidth={0.2} />
          {polys.map((poly, k) =>
            poly.length > 2 ? (
              <path key={k} d={`M${poly.map(([x, y]) => `${fx(PX(P, x))} ${fx(PY(P, y))}`).join("L")}Z`} fill={CC[k]} fillOpacity={0.16 * regO} stroke={FG} strokeOpacity={0.35 * regO} strokeWidth={0.18} />
            ) : null,
          )}
        </g>
        {POINTS.map((p, i) => {
          const flown = LANDING.includes(i) && t < b.toy + 1.4
          const po = o * (flown ? enter(t, b.toy + 1.1, 0.3) : others)
          return (
            <g key={i}>
              {wrongNow[i] && <circle cx={PX(P, p.x)} cy={PY(P, p.y)} r={r * 1.8} fill="none" stroke={WRONG_C} strokeWidth={0.22} opacity={po * ringWrong} />}
              <Mark x={PX(P, p.x)} y={PY(P, p.y)} k={p.label} r={r} o={po} />
            </g>
          )
        })}
        {PLATEAU.switched >= 0 && <circle cx={PX(P, POINTS[PLATEAU.switched].x)} cy={PY(P, POINTS[PLATEAU.switched].y)} r={r * 2.4 + flip * 1.2} fill="none" stroke={FG} strokeWidth={0.35} opacity={o * flip} />}
        {CLASS_NAMES.map((_, k) => (
          <Mark key={k} x={P.cx - 13 + k * 10} y={y0 + size + 2.6} k={k} r={0.9} o={legend} />
        ))}
      </Svg>
      {CLASS_NAMES.map((name, k) => (
        <T key={k} x={P.cx - 11.2 + k * 10} y={y0 + size + 2.6} size={2.8} anchor="start" weight={600} color={CC[k]} o={legend}>
          {name} 类
        </T>
      ))}
    </>
  )
}

function ChapterOne({ t, b, still, P }: SceneProps) {
  if (t > b.need + 1) return null
  const questions = [
    { at: b.mail, q: "这封邮件", a: "是不是垃圾邮件？" },
    { at: b.cat, q: "这张图", a: "是猫还是狗？" },
  ]
  // the number line, right
  const NL = { x0: 61, x1: 89, y: 27 }
  const nlO = during(t, b.nums - 0.3, b.score - 0.4)
  const strike = move(t, b.notFit - 0.1, 0.4, still)
  const namesOnly = enter(t, b.justName, 0.4)
  // the numbering changed: A and B trade places on the line, the numbers come back
  const renum = during(t, b.between - 0.2, b.score - 0.4)
  const swap = move(t, b.between + 0.1, 0.9, still)
  const posOf = (k: number) => (k === 0 ? swap : k === 1 ? 1 - swap : 2)
  const numO = Math.max(1 - namesOnly, enter(t, b.between, 0.4))
  const ring = during(t, b.score - 0.2, b.need + 0.6)
  const pulseR = pulse(t, b.score + 1, 0.8)
  return (
    <>
      {questions.map((c, i) => (
        <React.Fragment key={i}>
          <T x={75} y={16 + i * 11} size={2.8} color={MUTED} o={during(t, c.at - 0.2, b.toy - 0.2)}>
            {c.q}
          </T>
          <T x={75} y={20.5 + i * 11} size={3.2} weight={600} o={during(t, c.at - 0.2, b.toy - 0.2)}>
            {c.a}
          </T>
        </React.Fragment>
      ))}
      <Term x={75} y={43} word="分类" gloss="从几个类别里选一个" o={during(t, b.clsWord - 0.1, b.toy - 0.2)} scale={lerp(1.15, 1, spring(t, b.clsWord))} />
      <T x={86} y={28.5} size={3.2} weight={600} o={during(t, b.sixty - 0.2, b.codes - 0.4)} className="tabular">
        {N} 个点
      </T>
      <T x={86} y={33} size={2.8} o={during(t, b.three - 0.2, b.codes - 0.4)}>
        分成三类
      </T>
      {/* 0, 1, 2 on a line, struck out */}
      <Svg>
        <path d={`M${NL.x0 - 3} ${NL.y}H${NL.x1 + 3}`} stroke={MUTED} strokeWidth={0.25} opacity={nlO * numO} />
        {[0, 1, 2].map((k) => (
          <path key={k} d={`M${NL.x0 + k * 14} ${NL.y - 1}V${NL.y + 1}`} stroke={MUTED} strokeWidth={0.25} opacity={nlO * numO} />
        ))}
        {[0, 1, 2].map((k) => (
          <Mark key={k} x={NL.x0 + posOf(k) * 14} y={NL.y - 5} k={k} r={1.4} o={nlO * enter(t, b.nums + k * 0.35, 0.3)} />
        ))}
        <path d={`M${NL.x0 - 4} ${NL.y + 5}L${NL.x1 + 4} ${NL.y - 9}`} stroke={WRONG_C} strokeWidth={0.5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - strike} opacity={nlO * (1 - namesOnly) * (strike > 0 ? 1 : 0)} />
        <circle cx={PX(P, DEMO.x)} cy={PY(P, DEMO.y)} r={1.4 + pulseR * 0.8} fill="none" stroke={FG} strokeWidth={0.35} opacity={ring} />
      </Svg>
      {[0, 1, 2].map((k) => (
        <React.Fragment key={k}>
          <T x={NL.x0 + k * 14} y={NL.y + 3.6} size={3.2} o={nlO * enter(t, b.nums + k * 0.35, 0.3) * numO} className="tabular">
            {k}
          </T>
          <T x={NL.x0 + posOf(k) * 14} y={NL.y - 9} size={3} weight={600} color={CC[k]} o={nlO * enter(t, b.nums + k * 0.35, 0.3)}>
            {CLASS_NAMES[k]}
          </T>
        </React.Fragment>
      ))}
      <T x={75} y={11} size={3} weight={600} o={during(t, b.fitNum - 0.2, b.notFit)}>
        编号当成数，拿直线去拟合？
      </T>
      <T x={75} y={11} size={3} weight={600} color={WRONG_C} o={during(t, b.notFit, b.score - 0.5)}>
        不合适：A、B、C 没有高低
      </T>
      <T x={75} y={39} size={2.8} o={renum}>
        换个编号：B 为 0，A 为 1
      </T>
      <T x={75} y={43.5} size={2.8} o={renum}>
        点没变，哪两类近、哪两类远变了
      </T>
    </>
  )
}

// ── 1–2: the example point's three rows, right ───────────────────────────────
/** Rows: label, three knobs, then a signed bar from the axis. */
const ROW = { y0: 18, gap: 10, label: 39, knob0: 44, knobGap: 4.5, axis: 67, k: 10, h: 4 }
const rowY = (k: number) => ROW.y0 + k * ROW.gap
/** e to each score, drawn from x0. */
const EXP = { x0: 53, k: 8 }
/** The stacked bar of chapter 2: length 50 stands for 1. */
const STACK = { x0: 40, len: 50, h: 5.5, y: 45 }

function Knob({ x, y, r, a }: { x: number; y: number; r: number; a: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={FG} strokeWidth={0.18} />
      <path d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * r * 0.8)} ${fx(y - Math.cos(a) * r * 0.8)}`} stroke={LINE_C} strokeWidth={0.25} />
    </>
  )
}

/** A stacked bar of three probabilities; `hi` picks one part out; letters and numbers under each wide enough part. */
function Stack({ x0, y, len, h, probs, o, hi, hiO = 1, letters = 0, numbers = [0, 0, 0], digits = 2 }: { x0: number; y: number; len: number; h: number; probs: number[]; o: number; hi?: number; hiO?: number; letters?: number; numbers?: number[]; digits?: number }) {
  if (o <= 0.002) return null
  let x = x0
  const parts = probs.map((p, k) => {
    const w = p * len
    const part = { k, x, w }
    x += w
    return part
  })
  return (
    <>
      <Svg>
        <g opacity={o}>
          {parts.map(({ k, x: px, w }) => (
            <rect key={k} x={px} y={y - h / 2} width={Math.max(0, w)} height={h} fill={CC[k]} opacity={hi === undefined || hi === k ? 0.9 : lerp(0.9, 0.25, hiO)} />
          ))}
          <rect x={x0} y={y - h / 2} width={len} height={h} fill="none" stroke={FG} strokeWidth={0.15} />
          {hi !== undefined && <rect x={parts[hi].x - 0.3} y={y - h / 2 - 0.5} width={Math.max(0.6, parts[hi].w + 0.6)} height={h + 1} fill="none" stroke={FG} strokeWidth={0.4} opacity={hiO} />}
        </g>
      </Svg>
      {parts.map(({ k, x: px, w }) =>
        w > 2.4 ? (
          <T key={`l${k}`} x={px + w / 2} y={y - h / 2 - 2} size={2.8} weight={600} color={CC[k]} o={o * letters}>
            {CLASS_NAMES[k]}
          </T>
        ) : null,
      )}
      {parts.map(({ k, x: px, w }) => (
        <T key={`n${k}`} x={px + w / 2} y={y + h / 2 + 2.4} size={k === 1 ? 3.4 : 3} weight={600} color={CC[k]} o={o * numbers[k]} className="tabular">
          {probs[k].toFixed(digits)}
        </T>
      ))}
    </>
  )
}

function ScoreBars({ t, b, still }: StageProps) {
  if (t < b.score - 1 || t > b.loss + 1) return null
  const rowsO = during(t, b.score - 0.1, b.divide + 1.4)
  const knobsO = during(t, b.knobs - 0.2, b.need)
  const barIn = move(t, b.scoreWord - 0.1, 0.8, still)
  const toExp = move(t, b.step1, 1.2, still)
  const exps = DEMO_R.scores.map((s) => Math.exp(s))
  const sum = exps.reduce((a, v) => a + v, 0)
  const join = move(t, b.divide - 0.2, 1.4, still)
  const negFlash = pulse(t, b.negative, 1)
  const rows = DEMO_R.scores.map((s, k) => {
    const sx0 = ROW.axis + Math.min(0, s) * ROW.k * barIn
    const sw = Math.abs(s) * ROW.k * barIn
    const before = exps.slice(0, k).reduce((a, v) => a + v, 0)
    const jx0 = STACK.x0 + (before / sum) * STACK.len
    const jw = (exps[k] / sum) * STACK.len
    return {
      k,
      s,
      x0: lerp(lerp(sx0, EXP.x0, toExp), jx0, join),
      w: lerp(lerp(sw, exps[k] * EXP.k, toExp), jw, join),
      y: lerp(rowY(k), STACK.y, join),
      h: lerp(ROW.h, STACK.h, join),
    }
  })
  const valueO = (k: number) => rowsO * (1 - toExp) * enter(t, b.scoreWord + 0.2 + k * 0.15, 0.4)
  const expLabelO = during(t, b.step1 + 0.9, b.divide - 0.3)
  const stackO = enter(t, b.divide + 1.1, 0.3) * (t < b.loss - 0.25 ? 1 : 0)
  // B climbs, then settles back before chapter 3 picks the bar up
  const climb = move(t, b.apart, 1.6, still) * (1 - move(t, b.loss - 1.1, 0.8, still))
  const probsNow = softmax(DEMO_R.scores.map((s, k) => (k === 1 ? s + CLIMB * climb : s)))
  const numbersO = [b.pA, b.pB, b.pC].map((at) => during(t, at - 0.1, b.apart - 0.3))
  const capO = (a: number, z: number) => during(t, a, z)
  return (
    <>
      <Svg>
        <path d={`M${ROW.axis} ${rowY(0) - 3.5}V${rowY(2) + 3.5}`} stroke={MUTED} strokeWidth={0.2} opacity={rowsO * (1 - toExp) * barIn} />
        {/* 没有上限: an arrow past the longest bar's number */}
        <g opacity={during(t, b.noCap - 0.1, b.want)}>
          <path d={`M${ROW.axis + DEMO_R.scores[1] * ROW.k + 8} ${rowY(1)}H${ROW.axis + DEMO_R.scores[1] * ROW.k + 16}`} stroke={MUTED} strokeWidth={0.35} strokeDasharray="0.8 0.6" />
          <path d={`M${ROW.axis + DEMO_R.scores[1] * ROW.k + 17.5} ${rowY(1)}l-1.6 -0.9v1.8Z`} fill={MUTED} />
        </g>
        {t < b.divide + 1.5 &&
          rows.map(({ k, s, x0, w, y, h }) => (
            <rect key={k} x={x0} y={y - h / 2} width={Math.max(0, w)} height={h} fill={CC[k]} opacity={rowsO * (s < 0 ? 0.8 + 0.2 * negFlash : 0.9)} stroke={s < 0 ? FG : "none"} strokeWidth={0.3 * negFlash} />
          ))}
        {DEMO_R.scores.map((_, k) => (
          <g key={k} opacity={knobsO}>
            {[0, 1, 2].map((j) => (
              <Knob key={j} x={ROW.knob0 + j * ROW.knobGap} y={rowY(k)} r={1.2} a={-1.6 + (k * 3 + j) * 0.4} />
            ))}
          </g>
        ))}
        {DEMO_R.scores.map((_, k) => (
          <Mark key={k} x={ROW.label - 1.8} y={rowY(k)} k={k} r={1.1} o={rowsO * (1 - join)} />
        ))}
      </Svg>
      {DEMO_R.scores.map((_, k) => (
        <T key={k} x={ROW.label} y={rowY(k)} size={3.2} anchor="start" weight={600} color={CC[k]} o={rowsO * (1 - join)}>
          {CLASS_NAMES[k]}
        </T>
      ))}
      {rows.map(({ k, s }) => (
        <T key={k} x={ROW.axis + Math.max(0, s) * ROW.k + 1.4} y={rowY(k)} size={3} anchor="start" o={valueO(k)} className="tabular">
          {minus(r2(s))}
        </T>
      ))}
      {rows.map(({ k }) => (
        <T key={k} x={EXP.x0 + exps[k] * EXP.k + 1.4} y={rowY(k)} size={3} anchor="start" o={expLabelO} className="tabular">
          {exps[k].toFixed(2)}
        </T>
      ))}
      {[
        { at: b.mulXY, text: "横", j: 0, bold: false },
        { at: b.mulXY + 0.6, text: "纵", j: 1, bold: false },
        { at: b.biasWord - 0.2, text: "偏置", j: 2, bold: true },
      ].map(({ at, text, j, bold }) => (
        <T key={j} x={ROW.knob0 + j * ROW.knobGap} y={rowY(0) - 3.6} size={2.6} weight={bold ? 600 : 400} color={bold ? FG : MUTED} o={during(t, at, b.need - 0.2)}>
          {text}
        </T>
      ))}
      <T x={ROW.knob0 + 2 * ROW.knobGap} y={rowY(0) + 3.4} size={2.4} color={MUTED} o={during(t, b.biasWord - 0.2, b.need - 0.2)}>
        固定加上
      </T>
      <T x={ROW.axis} y={44.5} size={2.6} anchor="middle" color={MUTED} o={during(t, b.need - 0.3, b.step1 - 0.2)}>
        上面的条：原始分数
      </T>
      <Term x={67} y={7} word="分数" gloss="每一类一个，也叫 logit" o={during(t, b.scoreWord - 0.1, b.need - 0.2)} scale={lerp(1.15, 1, spring(t, b.scoreWord))} />
      <T x={67} y={52.5} size={3} weight={600} color={CC[1]} o={capO(b.judge - 0.2, b.need - 0.2)}>
        B 的分数最高 → 判成 B 类
      </T>
      <T x={67} y={52.5} size={3} o={capO(b.negative - 0.1, b.want - 0.2)}>
        可以是负的，也没有上限：还不是概率
      </T>
      <T x={67} y={7} size={3} weight={600} o={capO(b.probWord - 0.2, b.softWord - 0.2)}>
        目标：得到 0 到 1 之间的概率
      </T>
      <T x={67} y={11.5} size={3} weight={600} o={capO(b.sumOne - 0.2, b.softWord - 0.2)}>
        三个概率加起来 = 1
      </T>
      <Term x={67} y={7} word="softmax" gloss="把分数变成概率" o={during(t, b.softWord - 0.1, b.loss - 0.3)} scale={lerp(1.15, 1, spring(t, b.softWord))} />
      <T x={67} y={52.5} size={3} o={capO(b.step1 - 0.1, b.divide - 0.3)}>
        ① 取指数：e 的分数次方（e ≈ 2.718）
      </T>
      <T x={67} y={33} size={3} o={capO(b.divide - 0.2, b.pB - 0.3)} className="tabular">
        ② 各除以三个的总和 {sum.toFixed(2)}
      </T>
      <Stack x0={STACK.x0} y={STACK.y} len={STACK.len} h={STACK.h} probs={probsNow} o={stackO} letters={during(t, b.normOne - 0.2, b.loss + 0.6)} numbers={numbersO} />
      <T x={STACK.x0 + STACK.len + 1.4} y={STACK.y} size={3.2} anchor="start" weight={600} o={capO(b.normOne - 0.2, b.gapOnly - 0.3)}>
        = 1
      </T>
      {/* +10 on every score: the same bar */}
      <T x={67} y={16} size={3} o={capO(b.plusTen - 0.4, b.ratio - 0.1)} className="tabular">
        分数 {DEMO_R.scores.map((s) => minus(r2(s))).join("  ")}
      </T>
      <T x={67} y={21} size={3} weight={600} o={capO(b.plusTen - 0.1, b.ratio - 0.1)} className="tabular">
        都加 10：{SHIFTED.map((s) => r2(s)).join("  ")}
      </T>
      <Stack x0={STACK.x0} y={28} len={STACK.len} h={4.5} probs={softmax(SHIFTED)} o={capO(b.plusTen + 0.5, b.ratio - 0.1)} />
      <T x={67} y={34.5} size={3} weight={600} color={ACC_C} o={capO(b.same - 0.1, b.ratio - 0.1)}>
        概率一点不变
      </T>
      <TwoApart t={t} b={b} />
      <T x={67} y={35} size={3} o={capO(b.apart - 0.2, b.loss - 0.3)} className="tabular">
        B 的分数 {r2(DEMO_R.scores[1])} → {r2(DEMO_R.scores[1] + CLIMB * climb)}，B 分到 {r2(probsNow[1])}
      </T>
    </>
  )
}

function TwoApart({ t, b }: { t: number; b: Beats }) {
  const o = during(t, b.ratio + 0.2, b.apart - 0.3)
  if (o <= 0.002) return null
  const p = softmax([1, 0])
  const L = 36
  return (
    <>
      <T x={67} y={15.5} size={3} weight={600} o={o} className="tabular">
        只有两类的例子：分数 1 和 0
      </T>
      <Svg>
        <rect x={46} y={18.5} width={p[0] * L} height={3.6} fill={FG} opacity={0.75 * o} />
        <rect x={46} y={23.5} width={p[1] * L} height={3.6} fill={MUTED} opacity={0.75 * o} />
      </Svg>
      <T x={46 + p[0] * L + 1.4} y={20.3} size={3} anchor="start" o={o} className="tabular">
        {r2(p[0])}
      </T>
      <T x={46 + p[1] * L + 1.4} y={25.3} size={3} anchor="start" o={o} className="tabular">
        {r2(p[1])}
      </T>
      <T x={67} y={31} size={3.4} weight={600} o={during(t, b.x27 - 0.1, b.apart - 0.3)} className="tabular">
        {r2(p[0])} ÷ {r2(p[1])} ≈ {FILM_NUMBERS.ratio} 倍
      </T>
    </>
  )
}

// ── 3 交叉熵 ─────────────────────────────────────────────────────────────────
/** The curve −ln p: p from 0 to 1 across, loss 0 to 4.6 up. */
const CURVE = { x0: 44, x1: 90, y0: 49.5, y1: 28, lmax: 4.6 }
const cx = (p: number) => CURVE.x0 + p * (CURVE.x1 - CURVE.x0)
const cy = (l: number) => CURVE.y0 - (Math.min(l, CURVE.lmax) / CURVE.lmax) * (CURVE.y0 - CURVE.y1)
const CURVE_D = (() => {
  let d = ""
  for (let i = 0; i <= 160; i++) {
    const p = 0.01 + (0.99 * i) / 160
    d += `${i ? "L" : "M"}${fx(cx(p))} ${fx(cy(-Math.log(p)))}`
  }
  return d
})()
const BARS = { x0: 38, x1: 94, y: 48, k: 6.5 }

function ChapterThree({ t, b, still, P }: SceneProps) {
  if (t < b.loss - 0.5 || t > b.acc + 0.6) return null
  const curveO = during(t, b.ln - 0.2, b.mean - 0.2)
  const draw = move(t, b.p1 - 0.3, 1.4, still)
  const up = move(t, b.loss - 0.1, 1, still)
  const stackY = lerp(STACK.y, 17, up)
  const swap = enter(t, b.tri, 0.5)
  // the third line: the bar becomes a third each, the worst point's marks retire as that line starts
  const thirdIn = enter(t, b.third + 0.1, 0.5)
  const dip = (v: number) => (v > 0 && v < 1 ? Math.abs(v - 0.5) * 2 : 1)
  const isThird = thirdIn > 0.5
  const probs = isThird ? [1 / 3, 1 / 3, 1 / 3] : swap > 0.5 ? WORST_R.probs : DEMO_R.probs
  const hi = isThird ? undefined : swap > 0.5 ? WORST.label : DEMO.label
  const barO = (t >= b.loss - 0.25 ? 1 : 0) * (1 - enter(t, b.mean - 0.2, 0.4)) * dip(swap) * dip(thirdIn)
  const dots = [
    { at: b.p1, p: 1, text: `分到 1 → ${FILM_NUMBERS.curve.p1}`, dx: 0.6, dy: -4.6, anchor: "end" as const },
    { at: b.p05, p: 0.5, text: `0.5 → ${FILM_NUMBERS.curve.p05}`, dx: 1.2, dy: -6.2, anchor: "start" as const },
    { at: b.p01, p: 0.1, text: `0.1 → ${FILM_NUMBERS.curve.p01}`, dx: 1.6, dy: -1.6, anchor: "start" as const },
  ]
  const early = 1 - enter(t, b.tri - 0.2, 0.4)
  const wl = lossOf(WORST_R.scores, WORST.label)
  const thirdO = during(t, b.third + 0.3, b.mean - 0.2)
  const barsO = during(t, b.mean + 0.3, b.acc + 0.2)
  const grow = move(t, b.mean + 0.4, 1.2, still)
  const bw = (BARS.x1 - BARS.x0) / N
  const ringW = during(t, b.tri - 0.2, b.third - 0.1)
  const right = (a: number, z: number) => during(t, a, z)
  return (
    <>
      <Term x={67} y={7} word="交叉熵" gloss="每个点只有一个正确类时：−ln（正确类的概率）" o={during(t, b.ceWord - 0.1, b.acc - 0.3)} scale={lerp(1.15, 1, spring(t, b.ceWord))} />
      <Stack x0={STACK.x0} y={stackY} len={STACK.len} h={STACK.h} probs={probs} o={barO} hi={hi} hiO={enter(t, b.onlyRight - 0.2, 0.4)} numbers={[0, 1, 2].map((k) => (isThird ? enter(t, b.third + 0.4, 0.3) : k === hi ? enter(t, b.onlyRight - 0.1, 0.4) : 0))} digits={isThird ? 2 : swap > 0.5 ? 3 : 2} />
      <T x={STACK.x0 + STACK.len + 1.2} y={stackY} size={2.8} anchor="start" weight={600} color={CC[hi ?? 0]} o={hi === undefined ? 0 : barO * enter(t, b.onlyRight - 0.1, 0.4)}>
        正确
      </T>
      <Svg>
        <g opacity={curveO}>
          <path d={`M${CURVE.x0} ${CURVE.y1 - 1}V${CURVE.y0}H${CURVE.x1 + 1}`} stroke={FAINT} strokeWidth={0.2} fill="none" />
          <path d={CURVE_D} stroke={LOSS_C} strokeWidth={0.5} fill="none" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
          <g opacity={enter(t, b.unbounded - 0.2, 0.4) * early}>
            <path d={`M${cx(0.012)} ${CURVE.y1 + 1.5}V${CURVE.y1 - 2.5}`} stroke={LOSS_C} strokeWidth={0.35} />
            <path d={`M${cx(0.012)} ${CURVE.y1 - 3.8}l-0.9 1.5h1.8Z`} fill={LOSS_C} />
          </g>
        </g>
        {dots.map((d, i) => (
          <circle key={i} cx={cx(d.p)} cy={cy(-Math.log(d.p))} r={0.8 + 0.4 * pulse(t, d.at, 0.8)} fill={LOSS_C} opacity={curveO * enter(t, d.at - 0.1, 0.3)} />
        ))}
        <circle cx={cx(WORST_R.probs[WORST.label])} cy={cy(wl)} r={1 + 0.5 * pulse(t, b.l29, 0.8)} fill={WRONG_C} opacity={curveO * enter(t, b.l29 - 0.1, 0.3) * (1 - enter(t, b.third - 0.1, 0.3))} />
        <path d={`M${CURVE.x0} ${cy(LN3)}H${CURVE.x1}`} stroke={MUTED} strokeWidth={0.22} strokeDasharray="0.8 0.6" opacity={thirdO} />
        <circle cx={cx(1 / 3)} cy={cy(LN3)} r={0.9} fill={MUTED} opacity={thirdO} />
        <circle cx={PX(P, WORST.x)} cy={PY(P, WORST.y)} r={1.6 + 0.6 * pulse(t, b.tri, 0.8)} fill="none" stroke={WRONG_C} strokeWidth={0.4} opacity={ringW} />
        <g opacity={barsO}>
          <path d={`M${BARS.x0} ${BARS.y}H${BARS.x1}`} stroke={FAINT} strokeWidth={0.2} />
          {SET.losses.map((l, i) => (
            <rect key={i} x={BARS.x0 + i * bw + bw * 0.15} y={BARS.y - l * BARS.k * grow} width={bw * 0.7} height={l * BARS.k * grow} fill={SET.wrong[i] ? WRONG_C : LOSS_C} opacity={0.85} />
          ))}
          <path d={`M${BARS.x0} ${BARS.y - SET.loss * BARS.k}H${BARS.x1}`} stroke={FG} strokeWidth={0.3} strokeDasharray="0.8 0.6" opacity={enter(t, b.avg + 0.6, 0.4)} />
        </g>
      </Svg>
      <T x={CURVE.x0 + 4} y={CURVE.y1 - 1.4} size={3} anchor="start" weight={600} color={LOSS_C} o={curveO}>
        损失 = −ln p
      </T>
      <T x={cx(0)} y={CURVE.y0 + 2.6} size={2.6} color={FAINT} o={curveO} className="tabular">
        0
      </T>
      <T x={cx(1)} y={CURVE.y0 + 2.6} size={2.6} color={FAINT} o={curveO} className="tabular">
        1
      </T>
      <T x={(CURVE.x0 + CURVE.x1) / 2} y={CURVE.y0 + 2.6} size={2.6} color={FAINT} o={curveO}>
        p：正确那一类分到的概率
      </T>
      {dots.map((d, i) => (
        <T key={i} x={cx(d.p) + d.dx} y={cy(-Math.log(d.p)) + d.dy} size={3} anchor={d.anchor} weight={600} o={curveO * enter(t, d.at - 0.1, 0.3) * early} className="tabular">
          {d.text}
        </T>
      ))}
      <T x={cx(0.03) + 1.4} y={CURVE.y1 + 2.4} size={3} anchor="start" weight={600} color={LOSS_C} o={curveO * enter(t, b.unbounded - 0.1, 0.4) * early}>
        没有上限
      </T>
      <T x={91} y={31} size={3} anchor="end" o={right(b.only - 0.2, b.low - 0.2)} className="tabular">
        C 类只分到 {FILM_NUMBERS.worst.p}
      </T>
      <T x={91} y={31} size={3} anchor="end" weight={600} o={right(b.exLoss - 0.3, b.unbounded - 0.4)} className="tabular">
        B 类 {FILM_NUMBERS.exLoss.p} → 损失 {FILM_NUMBERS.exLoss.loss}
      </T>
      <T x={cx(WORST_R.probs[WORST.label]) + 1.8} y={cy(wl)} size={3.4} anchor="start" weight={600} color={WRONG_C} o={curveO * enter(t, b.l29 - 0.1, 0.3) * (1 - enter(t, b.third - 0.1, 0.3))} className="tabular">
        损失 {FILM_NUMBERS.worst.loss}
      </T>
      <T x={91} y={31} size={3.2} anchor="end" weight={600} color={WRONG_C} o={right(b.low - 0.1, b.third - 0.1)}>
        给正确类的概率越低，损失越大
      </T>
      <T x={cx(1 / 3) + 1.6} y={cy(LN3) - 2.2} size={3} anchor="start" weight={600} o={thirdO} className="tabular">
        各给三分之一：交叉熵 ≈ {FILM_NUMBERS.curve.third}
      </T>
      <T x={91} y={31} size={3} anchor="end" o={right(b.worse - 0.2, b.mean - 0.2)}>
        比这还高，就比三类平均分还差
      </T>
      <T x={66} y={20} size={3} weight={600} o={barsO} className="tabular">
        {N} 个点，一个点一个损失
      </T>
      <T x={66} y={24.5} size={2.6} color={MUTED} o={barsO}>
        红色是判错的点
      </T>
      <T x={66} y={52.5} size={3} weight={600} o={barsO * enter(t, b.avg + 0.6, 0.4)} className="tabular">
        虚线是平均 {FILM_NUMBERS.mean}：训练要压低的那个数
      </T>
    </>
  )
}

// ── 4 准确率 ─────────────────────────────────────────────────────────────────
/** Where the turned knob's slope is drawn: off the bottom, so there is a slope to see. */
const SLOPE_AT = -0.7
/** Class C's bias, moved from its trained value, as chapter 4 turns it. */
function knobAt(t: number, b: Beats, still: boolean): number {
  const { flatTo, jumpTo } = PLATEAU
  let d = lerp(0, flatTo + 0.02, move(t, b.turn - 0.2, 2.6, still))
  d = lerp(d, jumpTo - 0.02, move(t, b.jump - 0.3, 0.6, still))
  d = lerp(d, SLOPE_AT, move(t, b.smoothWord - 0.3, 1.2, still))
  d = lerp(d, 0, move(t, b.run - 0.3, 1.2, still))
  return d
}

const SW = { x0: 52, x1: 94, accTop: 13, accBot: 26, ceTop: 36.5, ceBot: 48 }
const swX = (d: number) => SW.x0 + ((d + 1) / 2) * (SW.x1 - SW.x0)
const ACC_LO = Math.min(...SWEEP.map((s) => s.correct)) - 0.5
const ACC_HI = Math.max(...SWEEP.map((s) => s.correct)) + 0.5
const CE_LO = Math.min(...SWEEP.map((s) => s.loss))
const CE_HI = Math.max(...SWEEP.map((s) => s.loss))
const accY = (c: number) => SW.accBot - ((c - ACC_LO) / (ACC_HI - ACC_LO)) * (SW.accBot - SW.accTop)
const ceY = (l: number) => SW.ceBot - ((l - CE_LO) / (CE_HI - CE_LO)) * (SW.ceBot - SW.ceTop)
const ACC_D = SWEEP.map((s, i) => {
  const x = swX(s.d)
  const y = accY(s.correct)
  if (i === 0) return `M${fx(x)} ${fx(y)}`
  const prev = SWEEP[i - 1]
  return prev.correct === s.correct ? `L${fx(x)} ${fx(y)}` : `L${fx(x)} ${fx(accY(prev.correct))}L${fx(x)} ${fx(y)}`
}).join("")
const CE_D = SWEEP.map((s, i) => `${i ? "L" : "M"}${fx(swX(s.d))} ${fx(ceY(s.loss))}`).join("")

/** The training run, against log(step + 1). */
const TR = { x0: 52, x1: 94, ceTop: 13, ceBot: 26, accTop: 34, accBot: 47 }
const trX = (s: number) => TR.x0 + (Math.log10(s + 1) / Math.log10(TRAIN.steps + 1)) * (TR.x1 - TR.x0)
const trCeY = (l: number) => TR.ceBot - (l / 1.2) * (TR.ceBot - TR.ceTop)
const trAccY = (c: number) => TR.accBot - (c / N) * (TR.accBot - TR.accTop)

function ChapterFour({ t, b, still }: SceneProps) {
  if (t < b.acc - 0.5 || t > b.trust + 0.6) return null
  const d = knobAt(t, b, still)
  const now = readSet(shiftC(d))
  const sweepO = during(t, b.turn - 0.4, b.run - 0.2)
  const accHi = pulse(t, b.stairWord, 1.4)
  const ceHi = pulse(t, b.smoothWord, 1.4)
  const runO = during(t, b.run - 0.1, b.trust - 0.1)
  const shown = clamp01((t - (b.run + 0.2)) / 3)
  const upto = Math.round(shown * TRAIN.steps)
  const ceRun = RUN.loss
    .slice(0, upto + 1)
    .map((l, s) => `${s ? "L" : "M"}${fx(trX(s))} ${fx(trCeY(l))}`)
    .join("")
  const accRun = RUN.correct
    .slice(0, upto + 1)
    .map((c, s) => `${s ? "L" : "M"}${fx(trX(s))} ${fx(trAccY(c))}`)
    .join("")
  // the slope on the smooth curve, at the cursor
  const i = Math.max(1, Math.min(SWEEP.length - 2, Math.round(((d + 1) / 2) * (SWEEP.length - 1))))
  const slope = (ceY(SWEEP[i + 1].loss) - ceY(SWEEP[i - 1].loss)) / (swX(SWEEP[i + 1].d) - swX(SWEEP[i - 1].d))
  const tan = during(t, b.slope - 0.3, b.run - 0.3)
  const flatMark = during(t, b.flatZero - 0.2, b.smooth - 0.1)
  const plateauY = accY(PLATEAU_AFTER.correct)
  return (
    <>
      <Term x={73} y={7} word="准确率" gloss="分对的点占多少" o={during(t, b.accWord - 0.1, b.turn - 0.4)} scale={lerp(1.15, 1, spring(t, b.accWord))} />
      <T x={73} y={20} size={3.6} weight={600} color={ACC_C} o={during(t, b.share - 0.1, b.turn - 0.4)} className="tabular">
        分对 {SET.correct}/{N}
      </T>
      <T x={73} y={25} size={2.8} color={MUTED} o={during(t, b.share + 0.2, b.turn - 0.4)}>
        红圈是判错的点
      </T>
      <Svg>
        <g opacity={sweepO}>
          <path d={ACC_D} stroke={ACC_C} strokeWidth={0.45 + 0.35 * accHi} fill="none" />
          <path d={CE_D} stroke={LOSS_C} strokeWidth={0.45 + 0.35 * ceHi} fill="none" />
          <path d={`M${swX(d)} ${SW.accTop - 1}V${SW.ceBot + 1}`} stroke={FG} strokeWidth={0.2} strokeDasharray="0.6 0.5" />
          <circle cx={swX(d)} cy={accY(now.correct)} r={0.9} fill={ACC_C} />
          <circle cx={swX(d)} cy={ceY(now.loss)} r={0.9} fill={LOSS_C} />
          <path d={`M${swX(d) - 7} ${ceY(now.loss) - slope * 7}L${swX(d) + 7} ${ceY(now.loss) + slope * 7}`} stroke={FG} strokeWidth={0.35} opacity={tan} />
          <path d={`M${swX(PLATEAU_AFTER.to)} ${plateauY + 1.6}H${swX(PLATEAU_AFTER.from)}`} stroke={FG} strokeWidth={0.35} opacity={flatMark} />
        </g>
        <g opacity={runO}>
          <path d={`M${TR.x0} ${TR.ceTop - 1}V${TR.ceBot}H${TR.x1}M${TR.x0} ${TR.accTop - 1}V${TR.accBot}H${TR.x1}`} stroke={FAINT} strokeWidth={0.2} fill="none" />
          <path d={ceRun} stroke={LOSS_C} strokeWidth={0.5} fill="none" />
          <path d={accRun} stroke={ACC_C} strokeWidth={0.5} fill="none" />
        </g>
      </Svg>
      <T x={SW.x0} y={SW.accTop - 3} size={3} anchor="start" weight={600} color={ACC_C} o={sweepO} className="tabular film-halo">
        分对的点：{now.correct}/{N}
      </T>
      <T x={SW.x0} y={SW.ceTop - 3} size={3} anchor="start" weight={600} color={LOSS_C} o={sweepO} className="tabular film-halo">
        交叉熵：{now.loss.toFixed(3)}
      </T>
      <T x={(SW.x0 + SW.x1) / 2} y={SW.ceBot + 3} size={2.6} color={MUTED} o={sweepO}>
        横轴：C 类的一个旋钮（偏置）拧了多少
      </T>
      <T x={swX(PLATEAU_AFTER.to) + 1.2} y={SW.accBot + 3} size={2.8} anchor="start" weight={600} o={flatMark}>
        平的：梯度 = 0
      </T>
      <T x={24.5} y={52.5} size={2.8} o={during(t, b.turn - 0.2, b.run - 0.3)}>
        C 类的一个旋钮在拧，分界跟着挪
      </T>
      <T x={24.5} y={52.5} size={2.8} o={during(t, b.run - 0.1, b.trust - 0.1)}>
        左图：训练结束后的分区
      </T>
      <T x={TR.x0} y={TR.ceTop - 3} size={3} anchor="start" weight={600} color={LOSS_C} o={runO} className="tabular">
        交叉熵 {FILM_NUMBERS.run.from}
        <span style={{ opacity: enter(t, b.to - 0.1, 0.4) }}> → {FILM_NUMBERS.run.to}</span>
      </T>
      <T x={TR.x0} y={TR.accTop - 3} size={3} anchor="start" weight={600} color={ACC_C} o={runO} className="tabular">
        分对的点 {RUN.correct[0]}/{N}
        <span style={{ opacity: enter(t, b.got - 0.1, 0.4) }}>
          {" "}
          → {FILM_NUMBERS.run.correct}/{N}
        </span>
      </T>
      <T x={(TR.x0 + TR.x1) / 2} y={TR.accBot + 3.2} size={2.6} color={MUTED} o={runO} className="tabular">
        训练的第几步（0 到 {TRAIN.steps}，对数刻度）
      </T>
    </>
  )
}

// ── 5 这个概率能信几分 ───────────────────────────────────────────────────────
function ChapterFive({ t, b, still, P }: SceneProps) {
  if (t < b.trust - 0.5 || t > b.todo1 + 0.6) return null
  const ask = during(t, b.trust - 0.1, b.sumone)
  const o = during(t, b.trust - 0.1, b.todo1 - 0.1)
  const scheme = during(t, b.sumone - 0.1, b.todo1 - 0.1)
  const box = during(t, b.sumone + 0.6, b.todo1 - 0.1)
  const arrow = move(t, b.unlike - 0.2, 0.6, still)
  const cards = during(t, b.ninety - 0.2, b.todo1 - 0.1)
  const SCHEME = [0.5, 0.3, 0.2]
  return (
    <>
      <T x={50} y={8} size={3.4} weight={600} o={o}>
        这个概率能不能当真？
      </T>
      {/* carried by the example point: its bar, the question */}
      <Svg>
        <circle cx={PX(P, DEMO.x)} cy={PY(P, DEMO.y)} r={1.6} fill="none" stroke={FG} strokeWidth={0.35} opacity={ask} />
      </Svg>
      <Stack x0={52} y={28} len={40} h={5} probs={DEMO_R.probs} o={ask} letters={1} numbers={[1, 1, 1]} />
      <T x={95} y={14} size={2.6} anchor="end" color={MUTED} o={scheme}>
        示意
      </T>
      {/* 1: an input like none of the three still gets a bar that adds up to 1 */}
      <T x={6} y={16} size={3} anchor="start" weight={600} o={scheme}>
        ① 这个模型只设 A、B、C 三类：概率加起来总是 1
      </T>
      <Svg>
        <rect x={10} y={21} width={12} height={8} rx={1} fill="none" stroke={MUTED} strokeWidth={0.3} strokeDasharray="0.8 0.6" opacity={box} />
        <path d={`M23 25H${lerp(23, 36, arrow)}`} stroke={FG} strokeWidth={0.3} opacity={box} />
        <rect x={37} y={21.5} width={15} height={7} rx={1} fill="none" stroke={FG} strokeWidth={0.3} opacity={box * arrow} />
        <path d={`M53 25H${lerp(53, 59, arrow)}`} stroke={FG} strokeWidth={0.3} opacity={box * arrow} />
      </Svg>
      <T x={16} y={25} size={3.6} weight={600} color={MUTED} o={box}>
        ？
      </T>
      <T x={16} y={32} size={2.6} color={MUTED} o={box}>
        不像三类里的任何一类
      </T>
      <T x={44.5} y={25} size={3} o={box * arrow}>
        分类器
      </T>
      <Stack x0={60} y={25} len={32} h={4.5} probs={SCHEME} o={box * enter(t, b.within - 0.3, 0.4)} letters={1} />
      <T x={76} y={32} size={3} weight={600} o={box * enter(t, b.within, 0.4)}>
        还是只能在 A、B、C 里分
      </T>
      {/* 2: ten answers said at 0.9, checked on data the model was not trained on */}
      <T x={6} y={38} size={3} anchor="start" weight={600} o={cards}>
        ② 选中的类拿 0.9，真对了九成吗？
      </T>
      <Svg>
        {Array.from({ length: 10 }, (_, i) => {
          const x = 7 + i * 6.2
          const checked = enter(t, b.measure - 0.2 + i * 0.12, 0.25)
          return (
            <g key={i} opacity={cards}>
              <rect x={x} y={41.5} width={5.2} height={5.2} rx={0.6} fill="none" stroke={MUTED} strokeWidth={0.25} />
              {i !== 6 ? (
                <path d={`M${x + 1.1} ${44.2}l1.3 1.3l2.2 -2.7`} stroke={ACC_C} strokeWidth={0.5} fill="none" opacity={checked} />
              ) : (
                <path d={`M${x + 1.4} ${42.9}l2.4 2.4m0 -2.4l-2.4 2.4`} stroke={WRONG_C} strokeWidth={0.5} opacity={checked} />
              )}
            </g>
          )
        })}
      </Svg>
      {Array.from({ length: 10 }, (_, i) => (
        <T key={i} x={9.6 + i * 6.2} y={49.3} size={2.6} color={MUTED} o={cards} className="tabular">
          0.9
        </T>
      ))}
      <T x={6} y={53} size={2.8} anchor="start" color={MUTED} o={during(t, b.unseen - 0.2, b.todo1 - 0.1)}>
        用没参与训练的数据去量
      </T>
      <T x={71} y={37.5} size={2.8} anchor="start" o={during(t, b.measure + 1.2, b.todo1 - 0.1)}>
        这个档：
      </T>
      <T x={71} y={41.5} size={3} anchor="start" weight={600} o={during(t, b.measure + 1.2, b.todo1 - 0.1)} className="tabular">
        10 个里对 9 个
      </T>
      <T x={71} y={44.8} size={2.4} anchor="start" color={MUTED} o={during(t, b.calWord + 0.8, b.todo1 - 0.1)}>
        每档都查，样本要够
      </T>
      <Term x={82} y={48.5} word="校准" gloss="概率和正确率对得上" o={during(t, b.calWord - 0.1, b.todo1 - 0.1)} scale={lerp(1.15, 1, spring(t, b.calWord))} size={3.6} />
    </>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterSix({ t, b, P }: SceneProps) {
  if (t < b.todo1 - 0.3) return null
  const card = enter(t, b.todo1 + 0.2, 0.6)
  const probeO = enter(t, b.drag, 0.5) * (1 - enter(t, b.todo2 - 0.3, 0.4))
  // experiment 2: a slider at ×1 (log scale 0.1 to 10), no curve and no ×3: those are the prediction
  const sliderO = enter(t, b.lab2, 0.5)
  const SL = { x0: 62, x1: 92, y: 49.5 }
  const slX = (v: number) => SL.x0 + ((Math.log10(v) + 1) / 2) * (SL.x1 - SL.x0)
  return (
    <>
      <T x={5} y={11} size={3.2} anchor="start" weight={600} o={card * enter(t, b.todo1 + 0.4, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        一个点：分数、概率、损失
      </T>
      <T x={9} y={16.5} size={2.8} anchor="start" o={card * enter(t, b.drag - 0.1, 0.4)}>
        拖动一个点，看三个概率怎么变
      </T>
      <T x={9} y={21} size={2.8} anchor="start" o={card * enter(t, b.pick - 0.1, 0.4)}>
        点数据点带出它的类，空处的类是假设的
      </T>
      <T x={9} y={26} size={2.8} anchor="start" weight={600} o={card * enter(t, b.farther - 0.2, 0.4)}>
        盯住：往不同方向拖远，最大的概率
      </T>
      <T x={5} y={35} size={3.2} anchor="start" weight={600} o={card * enter(t, b.lab2 - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        把分数都放大或缩小
      </T>
      <T x={9} y={40.5} size={2.8} anchor="start" o={card * enter(t, b.times - 0.1, 0.4)}>
        所有分数乘上同一个正数
      </T>
      <T x={9} y={45.5} size={2.8} anchor="start" weight={600} o={card * enter(t, b.watchAcc - 0.2, 0.4)}>
        盯住：<span style={{ color: ACC_C }}>准确率</span>
        <span style={{ opacity: enter(t, b.lowest - 0.2, 0.4) }}>
          ，<span style={{ color: LOSS_C }}>交叉熵曲线的最低点</span>
        </span>
      </T>
      <Svg>
        <circle cx={PX(P, DEMO.x)} cy={PY(P, DEMO.y)} r={1.3} fill="var(--background)" stroke={FG} strokeWidth={0.35} opacity={probeO} />
        <circle cx={PX(P, DEMO.x)} cy={PY(P, DEMO.y)} r={0.35} fill={FG} opacity={probeO} />
      </Svg>
      <Stack x0={62} y={51.5} len={30} h={2.8} probs={DEMO_R.probs} o={probeO} />
      <Svg>
        <path d={`M${SL.x0} ${SL.y}H${SL.x1}`} stroke={MUTED} strokeWidth={0.3} opacity={sliderO} />
        {[0.1, 1, 10].map((v) => (
          <path key={v} d={`M${fx(slX(v))} ${SL.y - 0.9}V${SL.y + 0.9}`} stroke={MUTED} strokeWidth={0.25} opacity={sliderO} />
        ))}
        <circle cx={slX(1)} cy={SL.y} r={1.3} fill={LOSS_C} stroke="var(--background)" strokeWidth={0.3} opacity={sliderO} />
      </Svg>
      {[0.1, 1, 10].map((v) => (
        <T key={v} x={slX(v)} y={SL.y + 3.4} size={2.4} color={MUTED} o={sliderO} className="tabular">
          × {v}
        </T>
      ))}
      <T x={58} y={SL.y} size={2.6} color={MUTED} o={sliderO}>
        乘以
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "从数字到类别",
  audio,
  timing,
  // the plane at the edge, the example point's three probabilities as one bar with its numbers landed
  poster: timing.beats.pC + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function ClassificationFilm() {
  return <LessonFilm film={film} />
}
