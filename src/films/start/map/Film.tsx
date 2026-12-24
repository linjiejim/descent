import * as React from "react"
import { ScalarMLP, rng } from "@/engine"
import { trace } from "@/lab/colors"
import { type LessonRef } from "@/curriculum/curriculum"
import { ALL_BACK_LABEL, LAB_TITLE } from "@/widgets/start/CourseMapLab"
import { CHECK_TITLE } from "@/widgets/start/MathCheck"
import { MATH_CHECK, lessonOf } from "@/widgets/start/math-check"
import { LESSONS, MAP, MY_MODEL_ON_MAP, SHAPE, START_CHAPTER, mapChapter, stageMark, stageName, upstream } from "@/widgets/start/map"
import { DEMO_LR, STARTS, XS, YS, advance, lossAt, startRun } from "@/widgets/fit/descent"
import { fLoss } from "@/widgets/fit/format"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 全课地图, about 3 min 41 s (draft timing), six chapters. One map carries the film: the course itself, read from the
 * catalogue (@/widgets/start/map, the same map the experiment draws), one dot per lesson, grouped into chapters and
 * stages, laid out as a road in three rows. It never leaves the stage: it shrinks into a strip along the bottom while
 * chapters 2–5 tell the stages above it (the stage being told lights up on the strip), and comes back as the
 * experiment's map on the closing card.
 *
 * 1 全课的地图
 *   the road draws itself, dot by dot, from 序章 to 前沿; tags at the line's lesson (一条直线) and Agent's chapter →
 *   120 节 · 25 章 · 8 个阶段 land one by one top right (the dots pulse, the chapters' outlines come in, the numerals
 *   一…八 pop over their stages) → the map dims under one lesson card: 10 分钟 (most of the 120, counted from the catalogue), 片子 → 实验 → 小测 →
 *   the card goes, the rule comes in under the map → 注意力 is picked; arrows go back to the four chapters it uses,
 *   one per stage, all of them earlier on the road.
 * 2 先学会「学」               carried by the map, which folds down into a strip along the bottom (every dot glides)
 *   一 · 机器怎么学: the fit lesson's twelve points and the line at start A, two knobs w and b → the errors, 损失 with
 *   its real value → the knobs turn and the line walks the lr 0.1 run, the loss falling (梯度下降, Term) → the knobs
 *   and the loss slide into a loop, 算损失 → 求梯度 → 拧旋钮 → the line fades; 1.2 and 1.3 as two cards → 二 · 神经网络:
 *   a 2-8-8-1 network replaces the cards, its 105 knobs counted by the engine → 反向传播 (Term) under 求梯度, the
 *   network's edges sweep from output to input.
 * 3 从文字到大模型             carried by the strip (三 lights) and the loop, which moves aside
 *   三 · Transformer: 床前看月光 in five boxes, split into tokens, each dropping a column of numbers (示意) → arcs
 *   into 光 from the earlier boxes, 注意力 (Term) → blocks of 注意力 and 小网络 stack up: Transformer (Term) →
 *   四 · 炼成大模型: the boxes join into a line with a 「？」 where the next character goes: 预训练 (Term) → the loop
 *   comes back (那个循环) → the line grows one character at a time (示意: the poem's own) → two panels, 只会续写 and
 *   助手, joined by 指令微调 · 人的偏好 · 强化学习.
 * 4 后四个阶段                 carried by the strip (五…八 light in turn)
 *   three cards on the left (五, 六, 八, each with its chapter titles from the catalogue) and a big panel for 七:
 *   模型, then 上下文 and 检索 feeding it, then the loop to 工具 and back, then the dashed frame: Agent.
 * 5 我的模型：六站             carried by the strip: six of its dots get a ring and rise as six labels on stems
 *   the six stops by name → the loop above them, the same one, while the labels light one by one → the first four
 *   stages bracketed on the strip → the first ring turns from dashed to solid.
 * 6 接下来动手做什么           carried by the map: the strip unfolds into the experiment's map on the left
 *   the experiment by its title on the page, 注意力 picked as it opens; on the right the self-test, its eight
 *   lessons by their titles in the catalogue.
 *
 * Every number on screen is computed: the map's counts from the catalogue, the line and its loss from the fit
 * lesson's data and engine, the 105 from the engine's network; film.test.ts checks them against the narration, and
 * checks that the narration never says where Agent's chapter leads back to (the prediction before the experiment).
 * Times come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours ──────────────────────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const USE_C = trace.data
const MINE_C = trace.weights
const LOSS_C = trace.loss
const PARAM_C = trace.weights
const GRAD_C = trace.fourth
const DATA_C = trace.data
const GOOD_C = trace.good

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
/** 0 → 1 over `dur` from `at`, eased; a cut in reduced motion. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut(clamp01((t - at) / dur)))
/** Shown from `a` until `z`, fading in and out. */
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const fx = (v: number) => v.toFixed(2)

// ── the map: three layouts of the same 120 dots ─────────────────────────────
interface Spot {
  x: number
  y: number
  r: number
}

const STAGE_GROUPS: string[][] = [
  ["prologue", "prereq", "learn", "nn"],
  ["transformer-stage", "llm"],
  ["beyond-language", "understand", "apply", "frontier-stage"],
]
const ROW_Y = [16, 30, 44]

/** Offsets along a run of lessons: one unit a lesson, more between chapters and between stages. */
function offsets(ls: LessonRef[], chapterGap: number, stageGap: number): number[] {
  const out: number[] = []
  ls.forEach((l, i) => {
    if (i === 0) return out.push(0)
    const prev = ls[i - 1]
    const gap = prev.stage.id !== l.stage.id ? stageGap : prev.chapter.id !== l.chapter.id ? chapterGap : 0
    out.push(out[i - 1] + 1 + gap)
  })
  return out
}

/** The road: three rows, the middle one running right to left, so the line turns at the ends like a road. */
const FULL: Spot[] = (() => {
  const spots: Spot[] = new Array(LESSONS.length)
  STAGE_GROUPS.forEach((group, row) => {
    const ls = LESSONS.filter((l) => group.includes(l.stage.id))
    const off = offsets(ls, 0.9, 2.6)
    const s = Math.min(2, 88 / off[off.length - 1])
    ls.forEach((l, i) => {
      spots[l.index] = { x: row === 1 ? 94 - off[i] * s : 6 + off[i] * s, y: ROW_Y[row], r: 0.55 }
    })
  })
  return spots
})()

/** The strip along the bottom: every lesson in one row, in course order. */
const STRIP_Y = 51
const STRIP: Spot[] = (() => {
  const off = offsets(LESSONS, 0.5, 1.6)
  const s = 92 / off[off.length - 1]
  return LESSONS.map((_, i) => ({ x: 4 + off[i] * s, y: STRIP_Y, r: 0.28 }))
})()

/** The closing card's map: the road, wide while it is the only item, then small on the left. */
const MID: Spot[] = FULL.map((p) => ({ x: 8 + (p.x - 6) * 0.85, y: 20 + (p.y - 16) * 0.6, r: 0.45 }))
const SMALL_K = 0.4545
const SMALL: Spot[] = FULL.map((p) => ({ x: 6 + (p.x - 6) * SMALL_K, y: 20 + (p.y - 16) * SMALL_K, r: 0.3 }))

const mix = (a: Spot, c: Spot, p: number): Spot => ({ x: lerp(a.x, c.x, p), y: lerp(a.y, c.y, p), r: lerp(a.r, c.r, p) })

/** Where every dot is at `t`: the road, folding into the strip for chapters 2–5, unfolding into the small map. */
function spots(t: number, b: Beats, still: boolean): { at: Spot[]; fold: number; unfold: number } {
  const fold = move(t, b.one - 0.9, 1.5, still)
  const unfold = move(t, b.todo - 0.5, 1.5, still)
  const shrink = move(t, b.selfTest - 0.9, 0.8, still)
  const at = LESSONS.map((_, i) => (shrink > 0 ? mix(MID[i], SMALL[i], shrink) : unfold > 0 ? mix(STRIP[i], MID[i], unfold) : mix(FULL[i], STRIP[i], fold)))
  return { at, fold, unfold }
}

const lessonsOf = (chapterId: string) => LESSONS.filter((l) => l.chapter.id === chapterId)
const stageLessons = (stageId: string) => LESSONS.filter((l) => l.stage.id === stageId)
const centre = (ls: LessonRef[], at: Spot[]) => {
  const xs = ls.map((l) => at[l.index].x)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: at[ls[0].index].y, x0: Math.min(...xs), x1: Math.max(...xs) }
}

/** The stage the narration is on in chapters 2–4, for the strip. */
function stageNow(t: number, b: Beats): string | null {
  const keys: [number, string][] = [
    [b.one, "learn"],
    [b.nn, "nn"],
    [b.three, "transformer-stage"],
    [b.four, "llm"],
    [b.five, "beyond-language"],
    [b.six, "understand"],
    [b.seven, "apply"],
    [b.eight, "frontier-stage"],
  ]
  if (t < b.one - 0.3 || t >= b.mine - 0.3) return null
  let now: string | null = null
  for (const [at, id] of keys) if (t >= at - 0.3) now = id
  return now
}

// ── the numbers: all computed ────────────────────────────────────────────────
const NET_SIZES = [2, 8, 8, 1]
/** The knobs of the engine's small network: 2 inputs, two layers of 8, 1 output. */
const NET_PARAMS = new ScalarMLP(NET_SIZES, rng(1)).parameters().length
const A = STARTS.A
const RUN = advance(startRun(A.w, A.b), DEMO_LR, 120).points
const ATTN_USES = upstream(START_CHAPTER, false)
/** What 「顺着往回找」 adds to 注意力's four: the chapters those four use, and so on back. */
const ATTN_BACK = upstream(START_CHAPTER, true).filter((id) => !ATTN_USES.includes(id))
const ATTN_USE_STAGES = ATTN_USES.map((id) => mapChapter(id).stage.id)
const POEM = "床前看月光"
const POEM_MORE = "，疑是地上霜"
/** A column of numbers under each character: seeded shades, to say 「一串数字」 without claiming any value (示意). */
const CELLS = (() => {
  const r = rng(20261208)
  return Array.from(POEM, () => Array.from({ length: 5 }, () => r.uniform(0.15, 0.95)))
})()

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  lessons: SHAPE.lessons,
  chapters: SHAPE.chapters,
  stages: SHAPE.stages,
  tenMinutes: SHAPE.tenMinutes,
  attentionUses: ATTN_USES,
  attentionUseStages: ATTN_USE_STAGES,
  attentionBack: ATTN_BACK,
  netParams: NET_PARAMS,
  lossStart: fLoss(RUN[0].loss),
  lossEnd: fLoss(RUN[RUN.length - 1].loss),
  poem: POEM + POEM_MORE,
  myModel: MY_MODEL_ON_MAP.map((s) => ({ title: s.title, stage: s.chapter.stage.id })),
  mathTitles: MATH_CHECK.map((q) => lessonOf(q.slug).lesson.title),
}

// ── small pieces ─────────────────────────────────────────────────────────────
/** An arrowhead at (x2, y2) pointing away from (x1, y1). */
function head(x1: number, y1: number, x2: number, y2: number, h = 1.3) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** A curved arrow from (x1, y1) to (x2, y2), bulging by `bend`, drawn up to `p`. */
function Curve({ x1, y1, x2, y2, bend, color, o = 1, p = 1, width = 0.35 }: { x1: number; y1: number; x2: number; y2: number; bend: number; color: string; o?: number; p?: number; width?: number }) {
  if (o <= 0.002 || p <= 0.002) return null
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const cx = mx + (-(y2 - y1) / len) * bend
  const cy = my + ((x2 - x1) / len) * bend
  const at = (u: number) => [(1 - u) ** 2 * x1 + 2 * (1 - u) * u * cx + u * u * x2, (1 - u) ** 2 * y1 + 2 * (1 - u) * u * cy + u * u * y2]
  const n = 24
  const pts = Array.from({ length: n + 1 }, (_, i) => at((i / n) * p))
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${fx(x)} ${fx(y)}`).join("")
  const [ex, ey] = pts[n]
  const [px, py] = pts[n - 1]
  return (
    <g opacity={o}>
      <path d={d} stroke={color} strokeWidth={width} fill="none" />
      {p > 0.98 && <path d={head(px, py, ex, ey)} fill={color} />}
    </g>
  )
}

function Box({ x, y, w, h, o = 1, color = FG, dashed, fill = "var(--background)", width = 0.25 }: { x: number; y: number; w: number; h: number; o?: number; color?: string; dashed?: boolean; fill?: string; width?: number }) {
  if (o <= 0.002) return null
  return <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1} fill={fill} stroke={color} strokeWidth={width} strokeDasharray={dashed ? "0.9 0.7" : undefined} opacity={o} />
}

/** A knob: a dial with a pointer, `a` radians clockwise from straight up. */
function Knob({ x, y, r, a, o = 1 }: { x: number; y: number; r: number; a: number; o?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={FG} strokeWidth={0.2} />
      <path d={`M${fx(x)} ${fx(y)}L${fx(x + Math.sin(a) * r * 0.78)} ${fx(y - Math.cos(a) * r * 0.78)}`} stroke={PARAM_C} strokeWidth={0.4} />
    </g>
  )
}
const knobAngle = (v: number, lo: number, hi: number) => -2.36 + clamp01((v - lo) / (hi - lo)) * 4.72

// ── the map layer ────────────────────────────────────────────────────────────
function MapLayer({ t, b, still }: StageProps) {
  const { at, fold, unfold } = spots(t, b, still)
  // ch. 1: the road draws itself, dot by dot
  const drawn = still ? (t >= 1.2 ? 1 : 0) : clamp01((t - 0.6) / (b.walk + 0.8 - 0.6))
  const shown = Math.round(drawn * LESSONS.length)
  const each = during(t, b.ten - 0.3, b.rule - 0.2)
  const pickedOn = enter(t, b.attn - 0.1, 0.4) * (1 - enter(t, b.one - 0.9, 0.5))
  const usesOn = enter(t, b.fourCh - 0.1, 0.4) * (1 - enter(t, b.one - 0.9, 0.5))
  const preOn = during(t, b.pre, b.s8)
  const now = stageNow(t, b)
  // ch. 5: the first four stages lit on the strip
  const firstFour = during(t, b.first4, b.todo - 0.5)
  // ch. 6: the experiment's opening state on the small map
  const lab = enter(t, b.pick - 0.2, 0.5)
  // the switch 「顺着往回找」 is named: the chapters behind the four light up too, dashed as in the experiment
  const backOn = enter(t, b.back - 0.1, 0.5)
  const late = enter(t, b.mine - 0.4, 0.5) * (1 - unfold)

  const route = at.slice(0, Math.max(1, shown)).map((p, i) => `${i ? "L" : "M"}${fx(p.x)} ${fx(p.y)}`).join("")
  const capsules = enter(t, b.c25 - 0.1, 0.6)

  const tone = (l: LessonRef): { color: string; o: number } => {
    let color = FG
    let o = 1
    if (preOn > 0 && l.stage.id !== "prologue" && l.stage.id !== "prereq") o = lerp(1, 0.3, preOn)
    if (pickedOn > 0) {
      const uses = ATTN_USES.includes(l.chapter.id)
      if (uses) color = usesOn > 0.5 ? USE_C : FG
      if (l.chapter.id !== START_CHAPTER && !(uses && usesOn > 0.5)) o = lerp(1, 0.3, pickedOn)
    }
    if (now) {
      const order = mapChapter(l.chapter.id).order
      const here = l.stage.id === now
      const before = order < mapChapter(stageLessons(now)[0].chapter.id).order
      o = here ? 1 : before ? 0.45 : 0.22
    }
    if (late > 0) o = lerp(1, firstFour > 0.5 && ["learn", "nn", "transformer-stage", "llm"].includes(l.stage.id) ? 0.9 : 0.3, late)
    if (unfold > 0) {
      const uses = ATTN_USES.includes(l.chapter.id)
      const picked = l.chapter.id === START_CHAPTER
      const via = ATTN_BACK.includes(l.chapter.id) && backOn > 0.5
      color = (uses && lab > 0.5) || via ? USE_C : FG
      o = lerp(o, picked || uses || via ? 1 : 0.4, unfold)
    }
    return { color, o: o * (1 - 0.7 * each) }
  }

  // stage marks: over the road (ch. 1, 6 hidden) or over the strip (ch. 2–5)
  const marks = MAP.reduce<{ id: string; text: string; ls: LessonRef[] }[]>((acc, c) => {
    if (!acc.some((s) => s.id === c.stage.id)) acc.push({ id: c.stage.id, text: stageMark(c.stage), ls: stageLessons(c.stage.id) })
    return acc
  }, [])
  const marksOn = Math.max(enter(t, b.s8 - 0.1, 0.5) * (1 - fold), fold * (1 - unfold)) * (1 - 0.7 * each)

  return (
    <>
      <Svg>
        <path d={route} stroke={FAINT} strokeWidth={lerp(0.35, 0.18, fold)} fill="none" opacity={(1 - 0.7 * each) * (1 - 0.4 * unfold)} />
        {/* chapters: an outline round each group of dots */}
        {MAP.map((c) => {
          const ls = c.lessons
          const { x0, x1, y } = centre(ls, at)
          const r = at[ls[0].index].r
          const picked = c.chapter.id === START_CHAPTER && (pickedOn > 0.01 || unfold > 0.5)
          const uses = ATTN_USES.includes(c.chapter.id) && (usesOn > 0.5 || (unfold > 0.5 && lab > 0.5))
          const via = ATTN_BACK.includes(c.chapter.id) && unfold > 0.5 && backOn > 0.5
          const o = Math.max(capsules * (1 - fold), unfold) * (1 - 0.7 * each)
          if (o <= 0.002 || shown <= ls[0].index) return null
          return (
            <rect
              key={c.chapter.id}
              x={x0 - r - 0.55}
              y={y - r - 0.55}
              width={x1 - x0 + 2 * r + 1.1}
              height={2 * r + 1.1}
              rx={r + 0.55}
              fill={uses ? "color-mix(in oklab, var(--cat-blue) 14%, transparent)" : "none"}
              stroke={picked ? FG : uses || via ? USE_C : FAINT}
              strokeWidth={picked ? 0.35 : 0.18}
              strokeDasharray={via ? "0.7 0.5" : undefined}
              opacity={o}
            />
          )
        })}
        {LESSONS.map((l, i) => {
          if (i >= shown) return null
          const p = at[i]
          const { color, o } = tone(l)
          const beat = pulse(t, b.l120, 1.1) * (1 - fold)
          return <circle key={l.key} cx={fx(p.x)} cy={fx(p.y)} r={fx(p.r * (1 + 0.5 * beat))} fill={color} opacity={o} />
        })}
        {/* ch. 1: from 注意力 back to the four chapters it uses */}
        {ATTN_USES.map((id, k) => {
          const from = centre(lessonsOf(START_CHAPTER), at)
          const to = centre(lessonsOf(id), at)
          const p = move(t, b.fourCh + 0.15 * k, 0.9, still)
          const o = usesOn
          const same = to.y === from.y
          return <Curve key={id} x1={from.x} y1={from.y - 1.6} x2={to.x} y2={to.y + (same ? -1.6 : 1.6)} bend={same ? -3 : 5} color={USE_C} o={o} p={p} width={0.3} />
        })}
      </Svg>
      {marks.map((s) => {
        const c = centre(s.ls, at)
        const here = now === s.id
        const lift = fold > 0.5 ? 3.3 : 4.3
        const special = s.id === "prologue" || s.id === "prereq"
        // over the road the numerals pop at 八个阶段; 序章 and 数学 come in with 「序章和数学补给」
        // 注意力's example: the stages of the four chapters it uses stand out, the others step back
        const used = ATTN_USE_STAGES.includes(s.id)
        const o = (fold > 0.5 ? marksOn : special ? Math.max(preOn, marksOn) : marksOn) * (used ? 1 : 1 - 0.8 * usesOn)
        const s8 = spring(t, b.s8 + 0.08 * Math.max(0, marks.indexOf(s) - 2))
        const hot = here || (used && usesOn > 0.5)
        return (
          <T key={s.id} x={c.x} y={c.y - lift} size={hot ? 2.8 : 2.4} weight={hot ? 600 : 500} color={used && usesOn > 0.5 ? USE_C : here ? FG : MUTED} o={o} scale={fold > 0.5 || special ? 1 : 0.6 + 0.4 * clamp01(s8)}>
            {fold > 0.5 && special ? s.text.slice(0, 1) : s.text}
          </T>
        )
      })}
      {/* ch. 1: tags on the road */}
      <T x={FULL[lessonsOf("fit")[0].index].x + 1} y={FULL[lessonsOf("fit")[0].index].y + 3.6} size={2.4} color={PARAM_C} weight={600} o={during(t, b.lineW, b.l120)}>
        一条直线
      </T>
      <T x={centre(lessonsOf("agent"), FULL).x} y={ROW_Y[2] + 3.6} size={2.4} color={PARAM_C} weight={600} o={during(t, b.agentEnd, b.l120)}>
        Agent
      </T>
      {/* ch. 5: 前四个阶段 on the strip */}
      <FirstFour t={t} b={b} at={at} />
    </>
  )
}

function FirstFour({ t, b, at }: { t: number; b: Beats; at: Spot[] }) {
  const o = during(t, b.first4, b.todo - 0.6)
  if (o <= 0.002) return null
  const ls = LESSONS.filter((l) => ["learn", "nn", "transformer-stage", "llm"].includes(l.stage.id))
  const { x0, x1 } = centre(ls, at)
  const y = STRIP_Y - 5.6
  return (
    <>
      <Svg>
        <path d={`M${fx(x0)} ${fx(y + 1)}V${fx(y)}H${fx(x1)}V${fx(y + 1)}`} stroke={MINE_C} strokeWidth={0.3} fill="none" opacity={o} />
      </Svg>
      <T x={(x0 + x1) / 2} y={y - 2.4} size={2.6} weight={600} color={MINE_C} o={o}>
        前四个阶段
      </T>
    </>
  )
}

// ── 1 全课的地图 ──────────────────────────────────────────────────────────────
function ChapterOne({ t, b }: StageProps) {
  if (t > b.one + 0.5) return null
  const out = 1 - enter(t, b.one - 1, 0.5)
  const card = during(t, b.ten - 0.3, b.rule - 0.2)
  const counts = [
    { at: b.l120, text: `${SHAPE.lessons} 节` },
    { at: b.c25, text: `${SHAPE.chapters} 章` },
    { at: b.s8, text: `${SHAPE.stages} 个阶段` },
  ]
  const cardX = 50
  const steps = [
    { at: b.filmW, text: "片子" },
    { at: b.labW, text: "实验" },
    { at: b.quizW, text: "小测" },
  ]
  return (
    <>
      <T x={97} y={5.2} size={3} anchor="end" weight={600} o={out * (1 - 0.6 * card)}>
        {counts.map((c, i) => (
          <span key={i} className="tabular" style={{ opacity: enter(t, c.at - 0.1, 0.4) }}>
            {i > 0 && <span style={{ color: FAINT }}> · </span>}
            {c.text}
          </span>
        ))}
      </T>
      {/* one lesson, as a card over the dimmed map */}
      <Svg>
        <Box x={cardX} y={29} w={52} h={22} o={card} color={MUTED} width={0.3} />
      </Svg>
      <T x={cardX} y={22} size={3.2} weight={600} o={card}>
        一节课：大多数 <span className="tabular">10</span> 分钟左右
      </T>
      <T x={cardX} y={26.2} size={2.4} color={MUTED} o={card}>
        <span className="tabular">
          目录里 {SHAPE.lessons} 节有 {SHAPE.tenMinutes} 节标 10 分钟
        </span>
      </T>
      <Svg>
        {steps.slice(1).map((s, i) => (
          <path key={i} d={head(cardX - 12 + i * 16 + 4, 33.5, cardX - 12 + i * 16 + 4.8, 33.5, 1)} fill={MUTED} opacity={card * enter(t, s.at - 0.1, 0.3)} />
        ))}
      </Svg>
      {steps.map((s, i) => (
        <T key={i} x={cardX - 16 + i * 16} y={33.5} size={3} weight={600} color={[FG, DATA_C, GOOD_C][i]} o={card * enter(t, s.at - 0.1, 0.4)} dy={(1 - spring(t, s.at - 0.1)) * 1.5}>
          {s.text}
        </T>
      ))}
      {/* the rule, under the map */}
      <T x={50} y={52.2} size={3} weight={600} o={during(t, b.oneRule - 0.1, b.one - 1)}>
        一章<span style={{ color: USE_C }}>主要用到的章</span>，都<span style={{ opacity: enter(t, b.before - 0.1, 0.4) }}>排在它前面</span>
      </T>
      <AttentionTags t={t} b={b} />
    </>
  )
}

function AttentionTags({ t, b }: { t: number; b: Beats }) {
  const o = during(t, b.attn - 0.1, b.one - 1)
  if (o <= 0.002) return null
  const a = centre(lessonsOf(START_CHAPTER), FULL)
  return (
    <>
      <Term x={a.x} y={a.y + 4.4} word={mapChapter(START_CHAPTER).chapter.title} gloss={`直接用到 ${ATTN_USES.length} 章`} size={3} o={o} />
    </>
  )
}

// ── 2 先学会「学」 ───────────────────────────────────────────────────────────
const PLOT = { x0: 8, x1: 40, y0: 14, y1: 42, dx: [0, 3.2] as const, dy: [0, 5.6] as const }
const px = (x: number) => PLOT.x0 + ((x - PLOT.dx[0]) / (PLOT.dx[1] - PLOT.dx[0])) * (PLOT.x1 - PLOT.x0)
const py = (y: number) => PLOT.y1 - ((y - PLOT.dy[0]) / (PLOT.dy[1] - PLOT.dy[0])) * (PLOT.y1 - PLOT.y0)
/** The loop: 算损失 → 求梯度 → 拧旋钮, round a circle. */
const LOOP = { cx: 84, cy: 27, r: 8.5 }
const LOOP_NODES = [
  { text: "算损失", a: -Math.PI / 2, color: LOSS_C },
  { text: "求梯度", a: Math.PI / 6, color: GRAD_C },
  { text: "拧旋钮", a: (5 * Math.PI) / 6, color: PARAM_C },
]
const loopXY = (a: number, k = 1) => [LOOP.cx + Math.cos(a) * LOOP.r * k, LOOP.cy + Math.sin(a) * LOOP.r * k] as const
const KNOB_W = { x: 51, y: 20 }
const KNOB_B = { x: 60, y: 20 }
const LOSS_AT = { x: 55.5, y: 30 }

/** The loop, at (cx, cy) scaled by k: three nodes and the arcs between them, lit by `lit[i]`. */
function Loop({ o, lit, cx = LOOP.cx, cy = LOOP.cy, k = 1, spin = 0 }: { o: number; lit: number[]; cx?: number; cy?: number; k?: number; spin?: number }) {
  if (o <= 0.002) return null
  const r = LOOP.r * k
  const xy = (a: number, m = 1) => [cx + Math.cos(a) * r * m, cy + Math.sin(a) * r * m] as const
  return (
    <>
      <Svg>
        {LOOP_NODES.map((n, i) => {
          const a0 = n.a + 0.75
          const a1 = LOOP_NODES[(i + 1) % 3].a - 0.75 + (i === 2 ? 2 * Math.PI : 0)
          const steps = 16
          const d = Array.from({ length: steps + 1 }, (_, j) => {
            const [x, y] = xy(a0 + ((a1 - a0) * j) / steps)
            return `${j ? "L" : "M"}${fx(x)} ${fx(y)}`
          }).join("")
          const [ex, ey] = xy(a1)
          const [qx, qy] = xy(a1 - 0.08)
          const hot = 0.35 + 0.65 * clamp01(lit[(i + 1) % 3])
          return (
            <g key={i} opacity={o * hot}>
              <path d={d} stroke={MUTED} strokeWidth={0.3} fill="none" />
              <path d={head(qx, qy, ex, ey, 1.1)} fill={MUTED} />
            </g>
          )
        })}
        {spin > 0 && spin < 1 && (() => {
          // the dot runs on an inner ring, clear of the three words, and leaves when the lap is done
          const [x, y] = xy(-Math.PI / 2 + spin * 2 * Math.PI, 0.45)
          return (
            <>
              <circle cx={fx(cx)} cy={fx(cy)} r={fx(r * 0.45)} fill="none" stroke={FAINT} strokeWidth={0.15} opacity={o} />
              <circle cx={fx(x)} cy={fx(y)} r={0.7 * k} fill={FG} opacity={o} />
            </>
          )
        })()}
      </Svg>
      {LOOP_NODES.map((n, i) => {
        const [x, y] = xy(n.a, 1)
        const l = clamp01(lit[i])
        return (
          <T key={n.text} x={x} y={y} size={2.6 * Math.max(0.92, k)} weight={600} color={n.color} o={o * (0.35 + 0.65 * l)}>
            {n.text}
          </T>
        )
      })}
    </>
  )
}

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.one - 1 || t > b.three + 0.6) return null
  const out = 1 - enter(t, b.three - 0.6, 0.6)
  const title1 = during(t, b.one - 0.2, b.nn - 0.2)
  const title2 = during(t, b.nn - 0.2, b.three - 0.6)
  // the line: from A, walking the lr 0.1 run when the knobs turn
  const walk = move(t, b.turn, b.gd - b.turn + 0.8, still)
  const k = Math.min(RUN.length - 1, walk * (RUN.length - 1))
  const i0 = Math.floor(k)
  const i1 = Math.min(RUN.length - 1, i0 + 1)
  const w = lerp(RUN[i0].w, RUN[i1].w, k - i0)
  const bb = lerp(RUN[i0].b, RUN[i1].b, k - i0)
  const loss = lossAt(w, bb)
  const plotOn = during(t, b.one + 0.3, b.more - 0.2)
  const errs = during(t, b.lossW - 0.4, b.more - 0.2) * 0.9
  // the knobs and the loss slide into the loop
  const toLoop = move(t, b.c1 - 0.3, 1.1, still)
  const loopOn = enter(t, b.c1 - 0.3, 0.6) * out * (1 - enter(t, b.three - 0.6, 0.5))
  const lit = [enter(t, b.c1, 0.3), enter(t, b.c2, 0.3), enter(t, b.c3, 0.3)].map((x, i) => Math.max(x * (1 - 0.6 * enter(t, b.more, 0.6)), i === 1 ? pulse(t, b.allg, 1.4) : 0, pulse(t, b.same, 1.2)))
  const spin = t > b.again - 0.2 && t < b.more ? clamp01((t - (b.again - 0.2)) / 1.6) : 0
  const knobsO = enter(t, b.knobs - 0.2, 0.4) * (1 - toLoop)
  const [lx, ly] = loopXY(LOOP_NODES[2].a)
  const [sx, sy] = loopXY(LOOP_NODES[0].a)
  const lossX = lerp(LOSS_AT.x, sx, toLoop)
  const lossY = lerp(LOSS_AT.y, sy, toLoop)
  const lossO = enter(t, b.lossW - 0.2, 0.4) * (1 - toLoop)
  // the stage's other two chapters, as cards
  const cards = during(t, b.more - 0.1, b.nn - 0.3)
  const net = during(t, b.nn + 0.2, b.three - 0.6)

  return (
    <>
      <T x={6} y={9.6} size={3.2} anchor="start" weight={600} o={title1 * out}>
        {stageName(mapChapter("fit").stage)}
      </T>
      <T x={6} y={9.6} size={3.2} anchor="start" weight={600} o={title2 * out}>
        {stageName(mapChapter("neurons").stage)}
      </T>
      {/* the fit lesson's points and the line */}
      <Svg>
        <g opacity={plotOn * out}>
          <path d={`M${PLOT.x0} ${PLOT.y0 - 1}V${PLOT.y1}H${PLOT.x1 + 1}`} stroke={FAINT} strokeWidth={0.2} fill="none" />
          {XS.map((x, i) => (
            <line key={`e${i}`} x1={fx(px(x))} y1={fx(py(YS[i]))} x2={fx(px(x))} y2={fx(py(w * x + bb))} stroke={LOSS_C} strokeWidth={0.25} strokeDasharray="0.6 0.5" opacity={errs} />
          ))}
          <line x1={fx(px(0))} y1={fx(py(clampY(bb)))} x2={fx(px(3.2))} y2={fx(py(clampY(w * 3.2 + bb)))} stroke={PARAM_C} strokeWidth={0.45} />
          {XS.map((x, i) => (
            <circle key={i} cx={fx(px(x))} cy={fx(py(YS[i]))} r={0.75} fill={DATA_C} />
          ))}
        </g>
        <Knob x={lerp(KNOB_W.x, lx - 2, toLoop)} y={lerp(KNOB_W.y, ly + 3.4, toLoop)} r={lerp(3, 1.2, toLoop)} a={knobAngle(w, -1.5, 2)} o={knobsO * out} />
        <Knob x={lerp(KNOB_B.x, lx + 2, toLoop)} y={lerp(KNOB_B.y, ly + 3.4, toLoop)} r={lerp(3, 1.2, toLoop)} a={knobAngle(bb, 0, 4)} o={knobsO * out} />
      </Svg>
      <T x={KNOB_W.x} y={KNOB_W.y + 5} size={2.4} color={PARAM_C} weight={600} o={knobsO * out}>
        斜率
      </T>
      <T x={KNOB_B.x} y={KNOB_B.y + 5} size={2.4} color={PARAM_C} weight={600} o={knobsO * out}>
        高度
      </T>
      <T x={lossX} y={lossY} size={3} weight={600} color={LOSS_C} o={lossO * out}>
        损失 <span className="tabular">{fLoss(loss)}</span>
      </T>
      <Term x={57} y={37.5} word="梯度下降" gloss="按梯度的反方向，拧一小步" size={3.4} color={FG} o={during(t, b.gd - 0.1, b.more - 0.2)} />
      <Loop o={loopOn} lit={lit} spin={spin} />
      <T x={LOOP.cx - 1.5} y={LOOP.cy + LOOP.r + 9.1} size={2.4} color={MUTED} o={during(t, b.keep - 0.1, b.three - 0.6)}>
        这门课训练神经网络都用它
      </T>
      {/* 1.2 and 1.3 */}
      {(["generalize", "classic"] as const).map((id, i) => {
        const c = mapChapter(id)
        const at = [b.cls, b.nonn][i]
        const gloss = ["分类 · 过拟合", "不用神经网络的方法"][i]
        const o = cards * enter(t, at - 0.15, 0.4)
        return (
          <React.Fragment key={id}>
            <Svg>
              <Box x={34} y={21 + i * 14} w={56} h={11.5} o={o} color={MUTED} />
            </Svg>
            <T x={9.5} y={19 + i * 14} size={3.4} anchor="start" weight={600} o={o}>
              <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
                {c.number}
              </span>
              {c.chapter.title}
            </T>
            <T x={9.5} y={23.8 + i * 14} size={2.8} anchor="start" color={MUTED} o={o}>
              {gloss}
            </T>
          </React.Fragment>
        )
      })}
      {/* 2.x: a small network, its knobs counted */}
      <Network t={t} b={b} o={net * out} />
      <T x={59} y={21} size={5} weight={600} o={net * out * enter(t, b.n105 - 0.1, 0.3)} scale={0.85 + 0.15 * clamp01(spring(t, b.n105 - 0.1))}>
        <span className="tabular">{NET_PARAMS}</span>
      </T>
      <T x={59} y={25.8} size={2.8} weight={600} o={net * out * enter(t, b.n105 - 0.1, 0.4)}>
        个旋钮
      </T>
      <T x={59} y={30} size={2.4} color={MUTED} o={net * out * enter(t, b.many - 0.1, 0.4)}>
        引擎里的一个小网络
      </T>
      <T x={59} y={33.3} size={2.4} color={MUTED} o={net * out * enter(t, b.many - 0.1, 0.4)}>
        <span className="tabular">{NET_SIZES.join(" → ")}</span>
      </T>
      <Term x={59} y={38.4} word="反向传播" gloss="一次算出所有旋钮的梯度" size={3.2} color={GRAD_C} o={during(t, b.bpW - 0.1, b.three - 0.6)} />
    </>
  )
}
const clampY = (y: number) => Math.max(PLOT.dy[0] - 0.4, Math.min(PLOT.dy[1] + 0.4, y))

/** 2 → 8 → 8 → 1, drawn on the left; its edges sweep from the output back when 反向传播 is named. */
function Network({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const xs = [8, 20, 32, 44]
  const node = (layer: number, i: number) => {
    const n = NET_SIZES[layer]
    return { x: xs[layer], y: 27.5 + (i - (n - 1) / 2) * 3.7 }
  }
  const sweep = clamp01((t - b.allg + 0.2) / 1.4)
  const edges: React.ReactNode[] = []
  for (let l = 0; l < 3; l++)
    for (let i = 0; i < NET_SIZES[l]; i++)
      for (let j = 0; j < NET_SIZES[l + 1]; j++) {
        const a = node(l, i)
        const c = node(l + 1, j)
        // the sweep reaches layer gap l (2 is the output side) at (2 − l) / 3
        const hot = clamp01(1 - Math.abs(sweep * 3 - (2.5 - l)) * 1.2) * (sweep > 0 && sweep < 1 ? 1 : 0)
        edges.push(<line key={`${l}-${i}-${j}`} x1={a.x} y1={fx(a.y)} x2={c.x} y2={fx(c.y)} stroke={hot > 0.05 ? GRAD_C : FAINT} strokeWidth={0.12 + 0.18 * hot} opacity={0.6 + 0.4 * hot} />)
      }
  return (
    <Svg>
      <g opacity={o}>
        {edges}
        {NET_SIZES.flatMap((n, l) =>
          Array.from({ length: n }, (_, i) => {
            const p = node(l, i)
            return <circle key={`${l}-${i}`} cx={p.x} cy={fx(p.y)} r={0.9} fill="var(--background)" stroke={FG} strokeWidth={0.22} />
          }),
        )}
      </g>
    </Svg>
  )
}

// ── 3 从文字到大模型 ─────────────────────────────────────────────────────────
const CHAR_X = (i: number, split: number) => 12 + i * lerp(7.4, 9.2, split)
const CHAR_Y = 20.5

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.three - 0.8 || t > b.five + 0.6) return null
  const out = 1 - enter(t, b.five - 0.6, 0.6)
  const t3 = during(t, b.three - 0.2, b.four - 0.2)
  const t4 = during(t, b.four - 0.2, b.five - 0.6)
  const split = move(t, b.tok - 0.1, 0.8, still)
  const nums = during(t, b.nums - 0.1, b.four - 0.4)
  const arcs = during(t, b.pos - 0.1, b.four - 0.4)
  const stack = during(t, b.stack, b.four - 0.4)
  // ch. 4 of the story: the boxes close into one line with a 「？」 after them, then grow
  const line = during(t, b.four + 0.2, b.post - 0.3)
  const guess = enter(t, b.next - 0.2, 0.4)
  const filled = enter(t, b.next + 1.6, 0.4)
  const grown = t < b.oneTok ? 0 : Math.min(POEM_MORE.length, Math.floor(clamp01((t - b.oneTok) / (b.post - 0.6 - b.oneTok)) * (POEM_MORE.length + 0.999)))
  const loopBack = during(t, b.loopAgain - 0.6, b.afterTrain - 0.4)
  const loopSlide = 1 - move(t, b.loopAgain - 0.6, 0.9, still)
  const panels = during(t, b.post - 0.1, b.five - 0.6)
  return (
    <>
      <T x={6} y={9.6} size={3.2} anchor="start" weight={600} o={t3 * out}>
        {stageName(mapChapter("tokens").stage)}
      </T>
      <T x={6} y={9.6} size={3.2} anchor="start" weight={600} o={t4 * out}>
        {stageName(mapChapter("pretraining").stage)}
      </T>
      {/* tokens, their numbers, attention */}
      <Svg>
        {Array.from(POEM).map((_, i) => (
          <Box key={i} x={CHAR_X(i, split)} y={CHAR_Y} w={7} h={7} o={t3 * out * split} color={i === 4 && arcs > 0.5 ? FG : MUTED} width={i === 4 && arcs > 0.5 ? 0.4 : 0.25} />
        ))}
        {CELLS.map((col, i) =>
          col.map((v, j) => (
            <rect key={`${i}-${j}`} x={CHAR_X(i, split) - 1.6} y={26.2 + j * 3.3} width={3.2} height={2.9} rx={0.3} fill={DATA_C} opacity={nums * out * v * enter(t, b.nums + 0.05 * (i * 5 + j) - 0.1, 0.3)} />
          )),
        )}
        {[0, 1, 2, 3].map((i) => (
          <Curve key={i} x1={CHAR_X(i, 1)} y1={CHAR_Y - 3.9} x2={CHAR_X(4, 1) - 0.6} y2={CHAR_Y - 3.9} bend={-(3 + (4 - i) * 0.6)} color={USE_C} o={arcs * out} p={move(t, b.fetch - 0.4 + 0.12 * i, 0.8, still)} width={[0.14, 0.26, 0.18, 0.5][i]} />
        ))}
      </Svg>
      {Array.from(POEM).map((ch, i) => (
        <T key={i} x={CHAR_X(i, split)} y={CHAR_Y} size={4.2} weight={500} o={t3 * out * enter(t, b.three + 0.2, 0.4)}>
          {ch}
        </T>
      ))}
      <T x={53} y={36} size={2.4} anchor="start" color={MUTED} o={nums * out}>
        一串数字（示意）
      </T>
      <T x={12} y={44.6} size={2.4} anchor="start" color={MUTED} o={t3 * out * split}>
        token：切下来的一小片。这里一个字一片（示意）
      </T>
      <T x={53} y={41.5} size={2.4} anchor="start" color={MUTED} o={arcs * out}>
        示意：只画「光」看前文
      </T>
      <Term x={62} y={24} word="注意力" gloss="按权重合并信息" size={3.4} color={USE_C} o={during(t, b.attnW - 0.1, b.four - 0.4)} />
      <Stack t={t} b={b} o={stack * out} />
      {/* 预训练: 床前看月 ？ */}
      {Array.from(POEM + POEM_MORE).map((ch, i) => {
        const x = 14 + i * 5.4
        const isGuess = i === 4
        const shown = i < 4 || (isGuess && filled > 0) || (i > 4 && i - 5 < grown)
        const o = line * out * (i < 4 ? 1 : isGuess ? filled : 1)
        if (!shown) return null
        const fresh = i > 4 && i - 5 === grown - 1
        return (
          <T key={i} x={x} y={19} size={4.2} weight={isGuess || fresh ? 600 : 400} color={isGuess ? GOOD_C : fresh ? GOOD_C : FG} o={o}>
            {ch}
          </T>
        )
      })}
      <T x={14 + 4 * 5.4} y={19} size={4.2} weight={600} color={GOOD_C} o={line * out * guess * (1 - filled)} scale={1 + 0.2 * pulse(t, b.next, 1)}>
        ？
      </T>
      <T x={12} y={25} size={2.4} anchor="start" color={MUTED} o={line * out * enter(t, b.next - 0.1, 0.4) * (1 - filled)}>
        前面这几个字之后，下一个是什么？
      </T>
      <T x={12} y={25} size={2.4} anchor="start" color={GOOD_C} o={line * out * filled * (1 - enter(t, b.afterTrain - 0.4, 0.4))}>
        训练用的正确答案：原诗里的「光」
      </T>
      <T x={12} y={25} size={2.4} anchor="start" color={MUTED} o={line * out * enter(t, b.afterTrain, 0.4)}>
        生成时：一次一个，接上去，再出下一个（示意：接的是原诗）
      </T>
      <Term x={30} y={36} word="预训练" gloss="这门课用文字训练模型接下一个 token" size={3.6} o={during(t, b.preW - 0.1, b.afterTrain - 0.4)} />
      <Pages t={t} b={b} o={out * during(t, b.lots - 0.2, b.loopAgain - 0.6)} />
      <Loop o={loopBack * out} lit={[1, 1, 1].map(() => 0.6 + 0.4 * pulse(t, b.loopAgain, 1.4))} cx={LOOP.cx + 4 * loopSlide} />
      <Panels t={t} b={b} o={panels * out} />
    </>
  )
}

/** 「大量的文字」: a pile of pages, drawn, not data. */
function Pages({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const r = rng(4)
  const pages = Array.from({ length: 14 }, (_, i) => ({ x: 62 + (i % 7) * 4.6 + r.uniform(-0.6, 0.6), y: 16 + Math.floor(i / 7) * 13 + r.uniform(-0.8, 0.8), a: r.uniform(-6, 6) }))
  return (
    <Svg>
      {pages.map((p, i) => (
        <g key={i} transform={`rotate(${fx(p.a)} ${fx(p.x)} ${fx(p.y)})`} opacity={o * enter(t, b.lots - 0.2 + 0.05 * i, 0.3)}>
          <rect x={p.x - 2.6} y={p.y - 4.4} width={5.2} height={8.8} rx={0.4} fill="var(--background)" stroke={MUTED} strokeWidth={0.18} />
          {[0, 1, 2, 3, 4].map((k) => (
            <path key={k} d={`M${fx(p.x - 1.8)} ${fx(p.y - 2.8 + k * 1.4)}h${k === 4 ? 2 : 3.6}`} stroke={FAINT} strokeWidth={0.3} />
          ))}
        </g>
      ))}
    </Svg>
  )
}

/** 注意力 and 小网络, stacked: a Transformer. */
function Stack({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const blocks = [0, 1, 2, 3, 4, 5]
  const y = (i: number) => 38 - i * 4.6
  const firstBlock = b.tf + 0.35
  return (
    <>
      <Svg>
        {blocks.map((i) => (
          <Box key={i} x={84} y={y(i)} w={16} h={3.8} o={o * enter(t, firstBlock + i * 0.18, 0.3)} color={i % 2 ? MUTED : USE_C} fill={i % 2 ? "var(--background)" : "color-mix(in oklab, var(--cat-blue) 14%, transparent)"} />
        ))}
      </Svg>
      {blocks.map((i) => (
        <T key={i} x={84} y={y(i)} size={2.4} color={i % 2 ? FG : USE_C} o={o * enter(t, firstBlock + 0.1 + i * 0.18, 0.3)}>
          {i % 2 ? "小网络" : "注意力"}
        </T>
      ))}
      <Term x={84} y={10.2} word="Transformer" size={3.4} o={o * enter(t, b.tf - 0.1, 0.4)} />
      <T x={84} y={45.2} size={2.4} color={MUTED} o={o * enter(t, firstBlock, 0.3)}>
        小 GPT 的积木示意
      </T>
    </>
  )
}

/** 只会续写 → 助手, with what is between them. */
function Panels({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const right = enter(t, b.asst - 0.2, 0.5)
  const chips = [
    { at: b.sft, text: "指令微调" },
    { at: b.pref, text: "人的偏好" },
    { at: b.rlW, text: "强化学习" },
  ]
  return (
    <>
      <Svg>
        <Box x={25} y={36} w={38} h={14} o={o * enter(t, b.post + 0.2, 0.4)} color={MUTED} />
        <Box x={75} y={36} w={38} h={14} o={o * right} color={GOOD_C} />
        <path d={`M45 36H${fx(53.5)}`} stroke={MUTED} strokeWidth={0.3} opacity={o * enter(t, b.sft - 0.1, 0.4)} />
        <path d={head(45, 36, 55.6, 36, 1.2)} fill={MUTED} opacity={o * enter(t, b.sft - 0.1, 0.4)} />
      </Svg>
      <T x={8} y={31.2} size={2.6} anchor="start" weight={600} color={MUTED} o={o * enter(t, b.post + 0.2, 0.4)}>
        接着写
      </T>
      <T x={8} y={35.6} size={2.6} anchor="start" o={o * enter(t, b.post + 0.2, 0.4)}>
        床前看月光<span style={{ color: MUTED }}>，疑是地上霜。</span>
      </T>
      <T x={58} y={31.2} size={2.6} anchor="start" weight={600} color={GOOD_C} o={o * right}>
        按问题答
      </T>
      <T x={58} y={35.6} size={2.6} anchor="start" o={o * right}>
        问：「床前看月光」是谁写的？
      </T>
      <T x={58} y={39.6} size={2.6} anchor="start" color={MUTED} o={o * right}>
        答：李白的《静夜思》。
      </T>
      <T x={50} y={44.8} size={2.4} color={MUTED} o={o * enter(t, b.post + 0.2, 0.4)}>
        示意：两栏都是举的例子
      </T>
      {chips.map((c, i) => (
        <T key={c.text} x={50} y={17 + i * 4} size={3} weight={600} color={i === 2 ? USE_C : FG} o={o * enter(t, c.at - 0.1, 0.4)}>
          {c.text}
        </T>
      ))}
    </>
  )
}

// ── 4 后四个阶段 ─────────────────────────────────────────────────────────────
function ChapterFour({ t, b, still }: StageProps) {
  if (t < b.five - 0.8 || t > b.mine + 0.5) return null
  const out = 1 - enter(t, b.mine - 0.5, 0.5)
  // 五 and 六 are told as two big cards in the middle; when 七 comes they step aside into a column on the left,
  // where 八 joins them
  const aside = move(t, b.seven - 0.3, 1, still)
  const cards = [
    { id: "beyond-language", at: b.five + 0.2, big: 17.5, small: 12.5, line: "chapters" },
    { id: "understand", at: b.stage6, big: 33.5, small: 24.5, line: "chapters" },
    { id: "frontier-stage", at: b.stage8, big: 36.5, small: 36.5, line: "每一节标着日期，定期更新" },
  ]
  const now = stageNow(t, b)
  return (
    <>
      {cards.map((c, i) => {
        const stage = MAP.find((m) => m.stage.id === c.id)!.stage
        const o = out * enter(t, c.at - 0.2, 0.4)
        const here = now === c.id
        const text = c.line === "chapters" ? stage.chapters.map((ch) => ch.title).join(" · ") : c.line
        const k = i === 2 ? 1 : aside
        const left = lerp(17, 6, k)
        const y = lerp(c.big, c.small, k)
        const title = lerp(4.6, 2.8, k)
        const sub = lerp(3.4, 2.4, k)
        return (
          <React.Fragment key={c.id}>
            <Svg>
              <Box x={lerp(50, 21, k)} y={y + lerp(3.4, 2.2, k)} w={lerp(70, 34, k)} h={lerp(14.5, 9.5, k)} o={o} color={here ? FG : FAINT} width={here ? 0.35 : 0.2} />
            </Svg>
            <T x={left} y={y} size={title} anchor="start" weight={600} o={o * (here ? 1 : 0.6)}>
              {stageName(stage)}
            </T>
            <T x={left} y={y + lerp(6.6, 4.2, k)} size={sub} anchor="start" color={MUTED} o={o * (here ? 1 : 0.6)}>
              {text}
            </T>
          </React.Fragment>
        )
      })}
      <Seven t={t} b={b} o={out * enter(t, b.seven + 0.7, 0.4)} />
    </>
  )
}

function Seven({ t, b, o }: { t: number; b: Beats; o: number }) {
  if (o <= 0.002) return null
  const stage = MAP.find((m) => m.stage.id === "apply")!.stage
  const model = { x: 70, y: 31 }
  const tool = { x: 89, y: 31 }
  const ctx = enter(t, b.ctx - 0.1, 0.4)
  const ret = enter(t, b.ret - 0.1, 0.4)
  const loop = enter(t, b.loopW - 0.1, 0.4)
  const agent = enter(t, b.agentW - 0.1, 0.4)
  const titles = stage.chapters.map((c) => c.title)
  return (
    <>
      <T x={42} y={9.6} size={3.2} anchor="start" weight={600} o={o}>
        {stageName(stage)}
      </T>
      <T x={42} y={13.8} size={2.4} anchor="start" color={MUTED} o={o}>
        {titles.slice(0, 3).join(" · ")}
      </T>
      <T x={42} y={17.2} size={2.4} anchor="start" color={MUTED} o={o}>
        {titles.slice(3).join(" · ")}
      </T>
      <Svg>
        <Box x={model.x} y={model.y} w={11} h={6} o={o} color={FG} width={0.35} />
        <Box x={51} y={26} w={12} h={5} o={o * ctx} color={MUTED} />
        <Box x={51} y={37} w={12} h={5} o={o * ret} color={MUTED} />
        <path d={`M57 26.8L${fx(model.x - 5.5)} ${fx(model.y - 1.2)}`} stroke={MUTED} strokeWidth={0.3} opacity={o * ctx} />
        <path d={head(57, 26.8, model.x - 5.5, model.y - 1.2, 1)} fill={MUTED} opacity={o * ctx} />
        <path d="M51 34.5V29.2" stroke={MUTED} strokeWidth={0.3} opacity={o * ret} />
        <path d={head(51, 34.5, 51, 28.5, 1)} fill={MUTED} opacity={o * ret} />
        <Box x={tool.x} y={tool.y} w={11} h={6} o={o * loop} color={MUTED} />
        <rect x={63} y={20.5} width={33.5} height={21.5} rx={1.4} fill="none" stroke={PARAM_C} strokeWidth={0.35} strokeDasharray="1 0.8" opacity={o * agent} />
        <Curve x1={model.x + 2} y1={model.y - 3.2} x2={tool.x - 2} y2={tool.y - 3.2} bend={-3.2} color={MUTED} o={o * loop} p={move(t, b.loopW, 0.7, false)} />
        <Curve x1={tool.x - 2} y1={tool.y + 3.2} x2={model.x + 2} y2={model.y + 3.2} bend={-3.2} color={MUTED} o={o * loop} p={move(t, b.loopW + 0.5, 0.7, false)} />
      </Svg>
      <T x={model.x} y={model.y} size={2.8} weight={600} o={o}>
        模型
      </T>
      <T x={51} y={26} size={2.4} o={o * ctx}>
        上下文
      </T>
      <T x={51} y={37} size={2.4} o={o * ret}>
        检索
      </T>
      <T x={tool.x} y={tool.y} size={2.6} weight={600} o={o * loop}>
        工具
      </T>
      <T x={(model.x + tool.x) / 2} y={23.4} size={2.4} color={MUTED} o={o * loop}>
        工具调用
      </T>
      <T x={(model.x + tool.x) / 2} y={38.8} size={2.4} color={MUTED} o={o * loop}>
        程序执行，结果放回
      </T>
      <T x={95.5} y={44.2} size={2.8} anchor="end" weight={600} color={PARAM_C} o={o * agent} scale={0.9 + 0.1 * clamp01(spring(t, b.agentW - 0.1))}>
        Agent：让模型在循环里用工具的程序
      </T>
    </>
  )
}

// ── 5 我的模型：六站 ─────────────────────────────────────────────────────────
const MINE_X = (i: number) => 11 + i * 15.6
const MINE_Y = 31

function ChapterFive({ t, b, still }: StageProps) {
  if (t < b.mine - 0.8 || t > b.todo + 0.6) return null
  const out = 1 - enter(t, b.todo - 0.5, 0.5)
  const { at } = spots(t, b, still)
  const at6 = [b.s1, b.s2, b.s3, b.s4, b.s5, b.s6]
  const loop = during(t, b.swapF - 0.6, b.todo - 0.5)
  const glow = MY_MODEL_ON_MAP.map((_, i) => pulse(t, b.swapF + 0.35 * i, 0.9))
  const solid = enter(t, b.ring + 0.3, 0.4)
  const up = move(t, b.sixW - 0.4, 0.9, still)
  return (
    <>
      {/* 我的模型 comes in big in the middle, then steps up to the corner when its six stops come */}
      <Term x={lerp(50, 13, up)} y={lerp(24, 9.6, up)} word="我的模型" gloss={up < 0.5 ? "你每一站训练后存下的记录" : undefined} size={lerp(5.2, 3.4, up)} color={MINE_C} o={out * enter(t, b.mine + 0.1, 0.5)} />
      <T x={95} y={9.6} size={2.4} anchor="end" color={MUTED} o={out * enter(t, b.browser - 0.1, 0.4)}>
        计划中的保存点，存在浏览器里
      </T>
      <Svg>
        {MY_MODEL_ON_MAP.map((s, i) => {
          const p = at[s.ref.index]
          const o = out * enter(t, b.sixW - 0.1 + 0.08 * i, 0.4)
          const stem = move(t, b.sixW + 0.2 + 0.1 * i, 0.7, still)
          const dashed = !(i === 0 && solid > 0.5)
          return (
            <g key={s.id}>
              <circle cx={fx(p.x)} cy={fx(p.y)} r={1.05 + 0.4 * glow[i]} fill="none" stroke={MINE_C} strokeWidth={0.3} strokeDasharray={dashed ? "0.5 0.4" : undefined} opacity={o} />
              <path d={`M${fx(p.x)} ${fx(p.y - 1.2)}L${fx(lerp(p.x, MINE_X(i), stem))} ${fx(lerp(p.y - 1.2, MINE_Y + 3, stem))}`} stroke={MINE_C} strokeWidth={0.18} opacity={o * 0.7 * (1 - 0.8 * enter(t, b.first4 - 0.2, 0.4))} />
            </g>
          )
        })}
      </Svg>
      {MY_MODEL_ON_MAP.map((s, i) => {
        const o = out * enter(t, at6[i] - 0.1, 0.4)
        return (
          <React.Fragment key={s.id}>
            <T x={MINE_X(i)} y={MINE_Y - 3.6} size={2.4} color={MUTED} o={out * enter(t, b.sixW + 0.5 + 0.1 * i, 0.4)}>
              <span className="tabular">{s.n}</span>
            </T>
            <T x={MINE_X(i)} y={MINE_Y} size={2.6} weight={600} color={glow[i] > 0.2 ? MINE_C : FG} o={o} scale={1 + 0.12 * glow[i]}>
              {s.title}
            </T>
          </React.Fragment>
        )
      })}
      <Loop o={loop * out} lit={[1, 1, 1]} cx={50} cy={17.5} k={0.9} spin={clamp01((t - b.swapF + 0.3) / 2.4)} />
      <T x={61} y={17.5} size={2.4} anchor="start" color={MUTED} o={loop * out * enter(t, b.oneLoop - 0.1, 0.4)}>
        同一个循环
      </T>
      <T x={39} y={17.5} size={2.4} anchor="end" color={MUTED} o={loop * out * enter(t, b.swapF - 0.1, 0.4)}>
        换的是带旋钮的函数
      </T>
    </>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterSix({ t, b, still }: StageProps) {
  if (t < b.todo - 0.6) return null
  const card = enter(t, b.todo + 0.2, 0.5)
  const { at } = spots(t, b, still)
  const shrink = move(t, b.selfTest - 0.9, 0.8, still)
  return (
    <>
      <T x={5} y={10} size={2.8} anchor="start" weight={600} o={card * enter(t, b.pick - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LAB_TITLE}
      </T>
      <T x={8.4} y={14.2} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.back - 0.2, 0.4)}>
        打开<span style={{ color: USE_C }}>「{ALL_BACK_LABEL}」</span>，看它一路连到哪里
      </T>
      <T x={lerp(45, 26, shrink)} y={lerp(41.4, 37.8, shrink)} size={2.4} color={MUTED} o={card * enter(t, b.pick + 0.6, 0.4)}>
        实验打开时：点着「{mapChapter(START_CHAPTER).chapter.title}」
      </T>
      <T x={5} y={45.4} size={2.4} anchor="start" o={card * enter(t, b.watch1 - 0.2, 0.4)}>
        盯住：<span style={{ color: USE_C }}>亮起来的章</span>都在哪
      </T>
      <T x={8.4} y={49} size={2.4} anchor="start" o={card * enter(t, b.watch2 - 0.2, 0.4)}>
        <span style={{ color: MINE_C }}>带圈的六个小圆点</span>，各在哪一节
      </T>
      <Svg>
        {MY_MODEL_ON_MAP.map((s) => {
          const p = at[s.ref.index]
          return <circle key={s.id} cx={fx(p.x)} cy={fx(p.y)} r={lerp(1.05, 0.75, shrink)} fill="none" stroke={MINE_C} strokeWidth={0.22} strokeDasharray="0.4 0.3" opacity={card * enter(t, b.watch2 - 0.2, 0.4)} />
        })}
      </Svg>
      <T x={53} y={10} size={2.8} anchor="start" weight={600} o={card * enter(t, b.selfTest - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {CHECK_TITLE}：<span className="tabular">{MATH_CHECK.length}</span> 题，一题一节
      </T>
      <T x={56.4} y={14.2} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.wrong - 0.2, 0.4)}>
        第一次选错或不会的，补那一节
      </T>
      <T x={56.4} y={17} size={2.4} anchor="start" color={MUTED} o={card * enter(t, b.skip - 0.9, 0.4)}>
        答对又能解释的，可以先跳过
      </T>
      {FILM_NUMBERS.mathTitles.map((title, i) => (
        <T key={title} x={56.4} y={19.6 + i * 3.6} size={2.4} anchor="start" o={card * enter(t, b.selfTest + 0.1 * i, 0.4)}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
            {i + 1}
          </span>
          {title}
        </T>
      ))}
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <MapLayer t={t} b={b} still={still} />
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
  title: "全课地图",
  audio,
  timing,
  // the road with 注意力 picked and its four arrows back
  poster: timing.beats.egEach + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function CourseMapFilm() {
  return <LessonFilm film={film} />
}
