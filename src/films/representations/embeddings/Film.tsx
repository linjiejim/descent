import * as React from "react"
import { trace } from "@/lab/colors"
import { EMBED_NUMBERS as N } from "@/widgets/representations/numbers"
import { LAB_TITLE as NEAR_TITLE, WHEN_LABEL } from "@/widgets/representations/NearLab"
import { LAB_TITLE as PLUS_TITLE, METHOD_LABEL } from "@/widgets/representations/PlusLab"
import { f2 } from "@/widgets/representations/format"
import { GRID_CHARS, SNAPSHOT_EPOCHS, gridCos, gridIndex, gridVectors } from "@/widgets/representations/filmdata"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Scene, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 把意思变成坐标, about 3 min 45 s (draft timing), six chapters. The film's characters and numbers are the lesson's
 * own: the 64-number vectors of 春 山 酒 三 before and after training, a 16 × 16 table of cosine similarities at five
 * points in training (all from the training run's stored vectors, src/widgets/representations/filmdata.ts), the
 * run's loss after every epoch and the corpus counts (numbers.ts). The only thing drawn by hand is the sketch of
 * 乙 − 甲 + 丙 in chapter 5, and it says so on screen.
 *
 * 1 字怎么变成数    four cards (春 山 酒 三) under 「一个字，怎么写成一串数字？」; question marks where the numbers
 *   should be (手写不行: 3048 characters, bottom line) → the slots fill with the run's random starting numbers (随机数)
 *   → the slots roll over to the trained numbers at 「大量的诗」 (carry: the numbers change in place; only the two
 *   ends are the run's, the line in between is a sketch, and a note on screen says so) → 「字向量」 (Term) → a bracket
 *   names 64 of them → one line: a character has one row of numbers, wherever it stands (同一串数).
 * 2 身边的字         the cards fade, the line 床前看月光 comes in cell by cell; 看 lights up (中间的看字), the two
 *   cells each side are outlined (各看两格, 床和前, 月和光), 「上下文窗口」 (Term); four arcs from 看 to the four
 *   others, each ends in a chip (看和床…); the chips glide together into 「172 万多对」 (carry: chips become the count).
 * 3 猜身边的字       fade. 春 → its vector (the centre set) → a row of 48 equal bars (the 3048 scores of the other
 *   set, all zero at the start of this run, so every probability is 1/3048); the bar for 风 (春's commonest
 *   neighbour) is the answer; 损失 is how little probability it got; −ln(1/3048) = 8.02 (before any update); then an
 *   arrow runs back to the vector, whose numbers move a little (春's epoch-0 numbers to its epoch-1 numbers). The
 *   bars then become the loss chart (carry: the picture turns into the curve's axes): the first batch's loss, then
 *   ten epoch averages (of the batches' mean losses), 6.30 at the end, the zero line far below. Last:
 *   春 and 秋 with their ten commonest neighbours each; the six they share light up (身边出现的字差不多).
 * 4 谁和谁近         fade. Two arrows from one point: same direction 1, a right angle 0, opposite −1. Then the 16 × 16
 *   cosine table (a colour legend beside it), 训练前 blank; at 训练一轮 it turns to four blocks, and at 训练到十轮
 *   the cells between groups fade (the snapshots 2, 5, 10 follow); while the number on the right goes −0.06 → 0.62
 *   the table shows the same two moments (训练前, then 训练 10 轮) and the 春–秋 cell flashes; the number gives way
 *   to three lists of nearest characters.
 * 5 向量加减         fade. The sketch (a 2-D picture with an origin, marked 示意 all the way): vectors 甲, 乙, 丙 from the
 *   origin, all the same length (a dashed arc marks 「缩到一样长」); the shift 甲 → 乙 is the same-length arrow that glides over to 丙 and lands on the new point
 *   (乙 − 甲 + 丙); six other dots; the one whose direction from the origin is closest to it (the one the cosine
 *   picks, although another dot is nearer in plain distance) is 丁; the labels turn into the paper's example
 *   (男人 国王 女人 女王); the sketch gives way to 「304 道题」 (written in advance).
 * 6 接下来动手做什么 fade. The two experiments by their titles on the page (both appear at 「两个实验」), and what to
 *   watch in each.
 *
 * Times come only from beats (b.*); film.test.ts checks the numbers the narration says against the data drawn.
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const DATA_C = trace.data
const NEAR_C = trace.fourth
const VEC_C = trace.weights
const LOSS_C = trace.loss
const GOOD_C = trace.good
const SECOND_C = trace.second

type Beats = StageProps["b"]
interface Scene extends StageProps {
  /** The chapter's own opacity: 1 while it is on. */
  o: number
}

const chap = (t: number, a: number, z: number) => Math.min(enter(t, a, 0.5), 1 - enter(t, z - 0.3, 0.4))
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const fx = (v: number) => v.toFixed(2)

// ── the data the film draws ──────────────────────────────────────────────────
/** The four cards of chapter 1 and the character whose training chapter 3 follows. */
export const CARD_CHARS = ["春", "山", "酒", "三"] as const
export const CARD_DIMS = 4
const S_FIRST = 0
const S_ONE = SNAPSHOT_EPOCHS.indexOf(1)
const S_LAST = SNAPSHOT_EPOCHS.indexOf(10)
const UNIFORM = 1 / N.vocab

/** The numbers in a card's slots at time t: random at epoch 0, rolling over to the trained ones. */
export function slotValues(ch: string, mix: number): string[] {
  const a = gridVectors(S_FIRST)[gridIndex(ch)]
  const z = gridVectors(S_LAST)[gridIndex(ch)]
  return a.slice(0, CARD_DIMS).map((x, i) => f2(lerp(x, z[i], mix)))
}

/** The loss chart: the first step's loss, then the average of each of the ten epochs. */
export const LOSS_POINTS: readonly number[] = [N.firstLoss, ...N.epochLosses]

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  vocab: N.vocab,
  dim: N.dim,
  window: N.window,
  poems: N.poems,
  pairs: N.pairs,
  uniform: UNIFORM,
  startLoss: f2(-Math.log(UNIFORM)),
  firstLoss: f2(N.firstLoss),
  lastLoss: f2(N.lastLoss),
  springAutumn: { before: f2(gridCos(S_FIRST)[gridIndex("春")][gridIndex("秋")]), after: f2(gridCos(S_LAST)[gridIndex("春")][gridIndex("秋")]) },
  questions: N.questions,
  sharedContext: (() => {
    const a = (N.contexts["春"] as readonly (readonly [string, number])[]).map(([c]) => c)
    const b = (N.contexts["秋"] as readonly (readonly [string, number])[]).map(([c]) => c)
    return a.filter((c) => b.includes(c))
  })(),
}

// ── small parts ──────────────────────────────────────────────────────────────
/** A character in a rounded box, centred on (x, y). */
function Cell({ x, y, w = 12.5, h = 12.5, ch, size = 8, o = 1, color = FG, fill, stroke, strokeW = 0.22 }: { x: number; y: number; w?: number; h?: number; ch: string; size?: number; o?: number; color?: string; fill?: string; stroke?: string; strokeW?: number }) {
  if (o <= 0.002) return null
  return (
    <>
      <Svg>
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.2} fill={fill ?? "var(--background)"} stroke={stroke ?? "var(--border)"} strokeWidth={strokeW} opacity={o} />
      </Svg>
      <T x={x} y={y} size={size} weight={600} color={color} o={o}>
        {ch}
      </T>
    </>
  )
}

function Seg({ a, b, p = 1, ...rest }: { a: readonly [number, number]; b: readonly [number, number]; p?: number } & React.SVGProps<SVGPathElement>) {
  if (p <= 0.001) return null
  const q = clamp01(p)
  return <path d={`M${fx(a[0])} ${fx(a[1])}L${fx(a[0] + (b[0] - a[0]) * q)} ${fx(a[1] + (b[1] - a[1]) * q)}`} fill="none" {...rest} />
}

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${fx(x2)} ${fx(y2)}L${fx(bx - uy * h * 0.45)} ${fx(by + ux * h * 0.45)}L${fx(bx + uy * h * 0.45)} ${fx(by - ux * h * 0.45)}Z`
}

/** An arrow from (x1, y1) to (x2, y2), drawn up to `p` of its length. */
function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.5, h = 1.6, p = 1, dash }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number; p?: number; dash?: string }) {
  if (o <= 0.002 || p <= 0.001) return null
  const ex = x1 + (x2 - x1) * clamp01(p)
  const ey = y1 + (y2 - y1) * clamp01(p)
  const len = Math.hypot(ex - x1, ey - y1)
  if (len < 0.2) return null
  const hh = Math.min(h, len * 0.6)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${fx(x1)} ${fx(y1)}L${fx(x1 + (ex - x1) * k)} ${fx(y1 + (ey - y1) * k)}`} stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dash} fill="none" />
      <path d={head(x1, y1, ex, ey, hh)} fill={color} />
    </g>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  const at = (a: number, z: number) => chap(t, a, z)
  const s = (c: number, z: number): Scene => ({ t, b, still, o: at(c, z) })
  return (
    <>
      <ChapterOne {...s(b.hook, b.ctx)} />
      <ChapterTwo {...s(b.ctx, b.task)} />
      <ChapterThree {...s(b.task, b.cos)} />
      <ChapterFour {...s(b.cos, b.paper)} />
      <ChapterFive {...s(b.paper, b.todo1)} />
      <ChapterSix {...s(b.todo1, Infinity)} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 字怎么变成数 ───────────────────────────────────────────────────────────
const CARD_X = [17, 35, 53, 71]
const CARD_Y = 27.5
const SLOT_Y = [39, 42.6, 46.2, 49.8]

function ChapterOne({ t, b, still, o }: Scene) {
  if (o <= 0.002) return null
  const a = enter(t, b.hook + 0.2, 0.6) * (1 - enter(t, b.oneChar - 0.3, 0.4))
  const q = enter(t, b.oneChar - 0.2, 0.5)
  const unknown = enter(t, b.handNo, 0.4) * (1 - enter(t, b.rand - 0.2, 0.4))
  const filled = enter(t, b.rand, 0.5)
  const mix = move(t, b.poems, 1.4, still)
  // the line above the cards: the count, then the poems, then the name
  const count = span(t, b.count - 0.2, b.idea + 0.8, 0.4, 0.4)
  const poems = span(t, b.poems - 0.2, b.termWord + 0.1, 0.4, 0.3)
  const same = enter(t, b.sameVec - 0.6, 0.5)
  const term = enter(t, b.termWord, 0.4) * (1 - same)
  const brace = enter(t, b.sixtyFour - 0.5, 0.5)
  const note = enter(t, b.rand + 0.3, 0.5) * (1 - enter(t, b.termWord - 0.2, 0.4))
  return (
    <Scene o={o}>
      <T x={50} y={9} size={3.4} weight={600} o={a}>
        两个东西，各写成一串数字，再比余弦相似度
      </T>
      <T x={26} y={28} size={8} weight={600} color={DATA_C} o={a * enter(t, b.hook + 1.0, 0.6)} className="tabular">
        (3, 1)
      </T>
      <T x={50} y={28} size={8} weight={600} color={SECOND_C} o={a * enter(t, b.hook + 2.4, 0.6)} className="tabular">
        (1, 2)
      </T>
      <T x={77} y={28} size={6} weight={600} color={VEC_C} o={a * enter(t, b.cosPrev, 0.6)} className="tabular">
        0.71
      </T>
      <T x={77} y={35} size={2.8} color={MUTED} o={a * enter(t, b.cosPrev, 0.6)}>
        余弦相似度
      </T>
      <T x={50} y={9} size={3.4} weight={600} o={q}>
        一个字，怎么写成一串数字？
      </T>
      <T x={50} y={15} size={3} color={MUTED} o={count} className="tabular">
        这批五言诗里，至少出现 10 次的字：{N.vocab} 个
      </T>
      <T x={50} y={15} size={3} color={MUTED} o={poems}>
        用大量的诗，一点点改这些数
      </T>
      <Term x={50} y={14} word="字向量" gloss="用一串数表示一个字，也叫字嵌入" size={3.8} o={term} color={VEC_C} />
      <T x={50} y={15} size={3} color={MUTED} o={same}>
        查训好的字表：同一个字换一句诗，还是同一串数
      </T>
      <T x={50} y={18.8} size={2.4} color={FAINT} o={note}>
        只画每个字的前 4 个数（已缩到长度 1）；中间的变化是示意
      </T>
      {CARD_CHARS.map((ch, i) => {
        const o1 = enter(t, b.oneChar + 0.1 + i * 0.18, 0.5) * 1
        const x = CARD_X[i]
        const nums = slotValues(ch, mix)
        return (
          <React.Fragment key={ch}>
            <Cell x={x} y={CARD_Y} w={14} h={14} size={9.5} ch={ch} o={o1} color={FG} stroke={mix > 0.5 ? VEC_C : "var(--border)"} />
            {SLOT_Y.map((y, k) => (
              <React.Fragment key={k}>
                <Svg>
                  <rect x={x - 6.2} y={y - 1.6} width={12.4} height={3.2} rx={0.6} fill="var(--background)" stroke="var(--border)" strokeWidth={0.18} opacity={o1 * Math.max(unknown, filled)} />
                </Svg>
                <T x={x} y={y} size={2.5} color={MUTED} o={o1 * unknown}>
                  ？
                </T>
                <T x={x} y={y} size={2.5} color={mix > 0.5 ? VEC_C : MUTED} weight={mix > 0.5 ? 600 : 400} o={o1 * filled} className="tabular">
                  {nums[k]}
                </T>
              </React.Fragment>
            ))}
            <T x={x} y={52.6} size={2.4} color={FAINT} o={o1 * filled}>
              ⋮
            </T>
          </React.Fragment>
        )
      })}
      <Svg>
        <path d={`M${fx(CARD_X[3] + 8.4)} ${fx(SLOT_Y[0] - 2)}L${fx(CARD_X[3] + 10)} ${fx(SLOT_Y[0] - 2)}L${fx(CARD_X[3] + 10)} ${fx(SLOT_Y[3] + 2)}L${fx(CARD_X[3] + 8.4)} ${fx(SLOT_Y[3] + 2)}`} fill="none" stroke={VEC_C} strokeWidth={0.25} opacity={brace} />
      </Svg>
      <T x={CARD_X[3] + 11.4} y={43.4} size={3} weight={600} anchor="start" color={VEC_C} o={brace} className="tabular">
        {N.dim} 个数
      </T>
    </Scene>
  )
}

// ── 2 身边的字 ───────────────────────────────────────────────────────────────
const LINE = Array.from("床前看月光")
const LX = [22, 36, 50, 64, 78]
const LY = 24
const CENTRE = 2

function ChapterTwo({ t, b, still, o }: Scene) {
  if (o <= 0.002) return null
  const asked = enter(t, b.ctx + 0.2, 0.5)
  const rowO = (i: number) => enter(t, b.line + 0.5 + i * 0.35, 0.4)
  const centre = enter(t, b.centre, 0.4)
  const each = enter(t, b.twoEach, 0.5)
  const bef = enter(t, b.before - 0.1, 0.4)
  const aft = enter(t, b.after - 0.1, 0.4)
  const term = enter(t, b.window, 0.5)
  // the four pairs: arcs from 看 under the row to chips, one at each name
  const PAIR = [0, 1, 3, 4] as const
  const pairAt = [b.pair1, b.pair2, b.pair3, b.pair4]
  const gather = move(t, b.pairsAll - 0.3, 1.0, still)
  const row = 1 - enter(t, b.poemsAll - 0.2, 0.5)
  const count = spring(t, b.pairsAll, { freq: 3.2, damp: 0.5 })
  const CHIP_Y = 45
  return (
    <Scene o={o}>
      <T x={50} y={9.4} size={3.4} weight={600} o={asked * (1 - term)}>
        用每个字身边的字来改
      </T>
      <Term x={50} y={9.4} word="上下文窗口" gloss="句内前后各数两格，只和入表的字配对" size={4} o={term * row} color={DATA_C} />
      <T x={50} y={14.6} size={3} color={MUTED} o={enter(t, b.line + 0.3, 0.5) * (1 - term)}>
        《静夜思》第一句（这份语料里的字）
      </T>
      {LINE.map((ch, i) => {
        const inWin = i !== CENTRE
        const lit = i === CENTRE ? centre : i < CENTRE ? bef : aft
        const col = i === CENTRE ? DATA_C : lit > 0.5 ? NEAR_C : FG
        return <Cell key={i} x={LX[i]} y={LY} w={13} h={13} size={8.6} ch={ch} o={rowO(i) * row} color={col} stroke={i === CENTRE && centre > 0.5 ? DATA_C : inWin && lit > 0.5 ? NEAR_C : "var(--border)"} strokeW={lit > 0.5 ? 0.45 : 0.22} />
      })}
      {/* 各看两格: the reach on each side of 看 */}
      <Svg>
        <g opacity={each * row}>
          <Seg a={[LX[CENTRE] - 3.2, 34.4]} b={[LX[0] - 6, 34.4]} stroke={NEAR_C} strokeWidth={0.3} />
          <Seg a={[LX[CENTRE] + 3.2, 34.4]} b={[LX[4] + 6, 34.4]} stroke={NEAR_C} strokeWidth={0.3} />
          <path d={`M${fx(LX[0] - 6)} 33.4L${fx(LX[0] - 6)} 35.4M${fx(LX[4] + 6)} 33.4L${fx(LX[4] + 6)} 35.4`} stroke={NEAR_C} strokeWidth={0.3} />
        </g>
        {PAIR.map((i, k) => {
          const p = move(t, pairAt[k] - 0.1, 0.5, still)
          const x2 = LX[i]
          const mid = (LX[CENTRE] + x2) / 2
          return <path key={i} d={`M${fx(LX[CENTRE])} 30.8Q${fx(mid)} 41 ${fx(x2)} ${CHIP_Y - 3}`} fill="none" stroke={DATA_C} strokeWidth={0.3} strokeDasharray="0.9 0.7" opacity={clamp01(p) * row} />
        })}
      </Svg>
      <T x={(LX[0] + LX[1]) / 2 - 3} y={38} size={2.6} color={NEAR_C} o={each * row * bef}>
        前面两格
      </T>
      <T x={(LX[3] + LX[4]) / 2 + 3} y={38} size={2.6} color={NEAR_C} o={each * row * aft}>
        后面两格
      </T>
      <T x={50} y={51.4} size={3} color={MUTED} o={enter(t, b.four, 0.4) * row} className="tabular">
        4 个配对
      </T>
      {/* the four chips glide together into the count */}
      {PAIR.map((i, k) => {
        const x = lerp(LX[i], 50, gather)
        const y = lerp(CHIP_Y, 28, gather)
        const op = enter(t, pairAt[k], 0.4) * (1 - clamp01(gather * 1.4))
        return (
          <React.Fragment key={i}>
            <Cell x={x} y={y} w={11.5} h={6.4} size={3.2} ch={`看→${LINE[i]}`} o={op} color={FG} stroke={DATA_C} strokeW={0.3} />
          </React.Fragment>
        )
      })}
      <T x={50} y={17} size={3.4} color={MUTED} o={enter(t, b.poemsAll, 0.5)} className="tabular">
        把 {N.poems} 首诗都看一遍
      </T>
      <T x={50} y={31} size={10} weight={600} color={DATA_C} o={enter(t, b.pairsAll, 0.3)} scale={0.8 + 0.2 * count} className="tabular">
        {Math.floor(N.pairs / 1e4)} 万多对
      </T>
      <T x={50} y={42.5} size={3} color={MUTED} o={enter(t, b.pairsAll + 0.6, 0.5)}>
        每一对：一个字，和同一句里身边的一个字
      </T>
    </Scene>
  )
}

// ── 3 猜身边的字 ─────────────────────────────────────────────────────────────
const BARS = 48
const BAR_X0 = 58
const BAR_DX = 0.79
const BAR_Y = 34
const TARGET_BAR = 17
/** The loss chart's frame. */
const CH = { x0: 17, x1: 86, y0: 46, y1: 11, max: 9 }
const lx = (i: number) => lerp(CH.x0, CH.x1, i / 10)
const ly = (v: number) => lerp(CH.y0, CH.y1, v / CH.max)

function ChapterThree({ t, b, still, o }: Scene) {
  if (o <= 0.002) return null
  // the diagram: 春 → its vector → 48 bars; gone when the chart takes over
  const diag = (1 - enter(t, b.end - 0.2, 0.5)) * 1
  const task = enter(t, b.task + 0.2, 0.5)
  const vec = enter(t, b.twoSets - 0.1, 0.5)
  const bars = enter(t, b.eachScore - 0.3, 0.7)
  const init = 1 - enter(t, b.nudge - 0.4, 0.4)
  const probs = enter(t, b.flat, 0.5) * init
  const answer = enter(t, b.ans, 0.5)
  const hit = pulse(t, b.lossWord, 1.3)
  const lossO = enter(t, b.lossWord - 0.3, 0.5)
  const back = move(t, b.nudge - 0.4, 0.8, still)
  const nudge = move(t, b.nudge, 1.2, still)
  const nums = (() => {
    const a = gridVectors(S_FIRST)[gridIndex("春")]
    const z = gridVectors(S_ONE)[gridIndex("春")]
    return a.slice(0, 3).map((x, i) => f2(lerp(x, z[i], nudge)))
  })()
  const start = enter(t, b.start8 - 0.3, 0.5) * init
  // the chart
  const chart = enter(t, b.end - 0.1, 0.6)
  const drawn = move(t, b.end + 0.2, Math.max(0.8, b.sixThree - b.end), false)
  const zero = enter(t, b.notZero - 0.1, 0.5)
  const gone = 1 - enter(t, b.why - 0.3, 0.5)
  const path = LOSS_POINTS.map((v, i) => `${i ? "L" : "M"}${fx(lx(i))} ${fx(ly(v))}`).join("")
  const shown = Math.min(10, drawn * 10)
  // the last chapter-3 picture: 春 and 秋 and what stands beside them
  const why = enter(t, b.why, 0.5)
  const share = enter(t, b.similar, 0.5)
  const ctxA = N.contexts["春"] as readonly (readonly [string, number])[]
  const ctxB = N.contexts["秋"] as readonly (readonly [string, number])[]
  const sharedSet = new Set(FILM_NUMBERS.sharedContext)
  return (
    <Scene o={o}>
      <Scene o={diag}>
        <Term x={50} y={9} word="skip-gram" gloss="给一个字，猜它身边的字" size={3.8} o={enter(t, b.skip, 0.4)} color={DATA_C} />
        <Cell x={12} y={25} w={15} h={15} size={10} ch="春" o={task} color={DATA_C} stroke={DATA_C} strokeW={0.3} />
        {/* its vector */}
        <Svg>
          <rect x={24} y={18.5} width={28} height={13} rx={1} fill="var(--background)" stroke={VEC_C} strokeWidth={0.3} opacity={vec} />
          <Arrow x1={19.8} y1={25} x2={23.6} y2={25} color={FG} o={vec} width={0.4} h={1.4} />
          <Arrow x1={52.4} y1={25} x2={57.2} y2={25} color={FG} o={bars * init} width={0.4} h={1.4} />
          {/* the 48 bars: every character's score, all equal at the start of this run */}
          {Array.from({ length: BARS }, (_, i) => {
            const p = clamp01((bars * (BARS + 4) - i) / 4)
            const on = i === TARGET_BAR
            return <rect key={i} x={BAR_X0 + i * BAR_DX} y={BAR_Y - 12 * p} width={0.6} height={12 * p} fill={on ? LOSS_C : FAINT} opacity={init * (on ? 0.5 + 0.5 * Math.max(probs, hit) : 0.8)} />
          })}
          <Arrow x1={BAR_X0 + TARGET_BAR * BAR_DX + 0.3} y1={BAR_Y - 17} x2={BAR_X0 + TARGET_BAR * BAR_DX + 0.3} y2={BAR_Y - 13.6} color={LOSS_C} o={answer * init} width={0.35} h={1.2} />
          <Arrow x1={22} y1={40} x2={22} y2={33.4} color={LOSS_C} o={back} p={back} width={0.45} h={1.5} />
        </Svg>
        <T x={38} y={21.8} size={2.4} color={VEC_C} o={vec}>
          中心字那套，画前 3 个
        </T>
        <T x={38} y={30} size={2.4} color={LOSS_C} o={enter(t, b.nudge - 0.3, 0.4)}>
          训练前 → 训练一轮后
        </T>
        <T x={38} y={27.4} size={2.8} weight={600} color={VEC_C} o={vec} className="tabular">
          {nums.join("  ")} …
        </T>
        <T x={74} y={38.2} size={2.4} color={MUTED} o={bars * init}>
          另一套数，每个字出一个分数（画 48 根）
        </T>
        <T x={74} y={42.4} size={2.8} color={MUTED} o={probs} className="tabular">
          开始：分数都是 0，概率都是 1/{N.vocab}
        </T>
        {/* the target bar: 风, the character that stands next to 春 most often */}
        <T x={BAR_X0 + TARGET_BAR * BAR_DX + 0.3} y={BAR_Y - 19.6} size={3.8} weight={600} color={LOSS_C} o={answer * init}>
          答案：风
        </T>
        {/* 损失: how little it gave the right one, and the way back to the vector */}
        <T x={22} y={44.4} size={4.6} weight={600} color={LOSS_C} o={lossO} scale={1 + 0.1 * hit}>
          损失
        </T>
        <T x={22} y={50} size={2.5} color={MUTED} o={lossO}>
          分给风的概率越低，损失越大
        </T>
        <T x={25} y={36.4} size={2.5} anchor="start" color={LOSS_C} o={back}>
          Adam：改这些数
        </T>
        <T x={77} y={49.6} size={3.8} weight={600} color={LOSS_C} o={start} className="tabular">
          −ln(1/{N.vocab}) ≈ {FILM_NUMBERS.startLoss}
        </T>
      </Scene>
      {/* the loss chart */}
      <Scene o={chart * gone}>
        <Svg>
          <path d={`M${CH.x0} ${CH.y1 - 2}L${CH.x0} ${CH.y0}L${CH.x1 + 2} ${CH.y0}`} fill="none" stroke={MUTED} strokeWidth={0.25} />
          <path d={`M${CH.x0} ${fx(ly(8))}L${CH.x1} ${fx(ly(8))}`} stroke="var(--border)" strokeWidth={0.18} strokeDasharray="0.8 0.8" />
          <path d={path} fill="none" stroke={LOSS_C} strokeWidth={0.7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - drawn} />
          {LOSS_POINTS.map((v, i) => (i <= shown ? <circle key={i} cx={lx(i)} cy={ly(v)} r={i === 0 ? 0.9 : 0.7} fill={i === 0 ? "var(--background)" : LOSS_C} stroke={LOSS_C} strokeWidth={0.3} /> : null))}
          <path d={`M${CH.x0 - 0.8} ${fx(ly(0))}L${CH.x1} ${fx(ly(0))}`} stroke={GOOD_C} strokeWidth={0.4} opacity={zero} />
        </Svg>
        {[0, 5, 10].map((i) => (
          <T key={i} x={lx(i)} y={49.4} size={2.4} color={MUTED} className="tabular">
            {i === 0 ? "训练前第一批" : `第 ${i} 轮`}
          </T>
        ))}
        <T x={CH.x0 - 1.6} y={ly(0)} size={2.4} anchor="end" color={MUTED} className="tabular">
          0
        </T>
        <T x={CH.x0 - 1.6} y={ly(8)} size={2.4} anchor="end" color={MUTED} className="tabular">
          8
        </T>
        <T x={lx(0) + 2} y={ly(N.firstLoss) - 3.2} size={3.2} anchor="start" weight={600} color={LOSS_C} o={enter(t, b.end + 0.2, 0.4)} className="tabular">
          {FILM_NUMBERS.firstLoss}
        </T>
        <T x={lx(10) - 2} y={ly(N.lastLoss) - 3.6} size={3.4} anchor="end" weight={600} color={LOSS_C} o={enter(t, b.sixThree, 0.3)} scale={0.9 + 0.1 * spring(t, b.sixThree)} className="tabular">
          {FILM_NUMBERS.lastLoss}
        </T>
        <T x={lx(5)} y={ly(0) - 3.4} size={3.4} weight={600} color={GOOD_C} o={zero}>
          没有降到 0
        </T>
        <T x={50} y={8.6} size={2.8} color={MUTED} o={chart} className="film-halo">
          起点：训练前第一批；其后：每轮训练中各批损失的平均
        </T>
      </Scene>
      {/* 春 and 秋: the characters beside them */}
      <Scene o={why}>
        {([["春", ctxA, 19], ["秋", ctxB, 35]] as const).map(([ch, ctx, y]) => (
          <React.Fragment key={ch}>
            <Cell x={11} y={y} w={11} h={11} size={7.4} ch={ch} color={DATA_C} stroke={DATA_C} strokeW={0.3} />
            {ctx.map(([c, n], i) => {
              const both = sharedSet.has(c)
              return (
                <React.Fragment key={c}>
                  <T x={24 + i * 7.4} y={y - 1.2} size={4.4} weight={600} color={both && share > 0.5 ? NEAR_C : FG} o={enter(t, b.why + 0.5 + i * 0.1, 0.4)}>
                    {c}
                  </T>
                  <T x={24 + i * 7.4} y={y + 3.6} size={2.4} color={FAINT} o={enter(t, b.why + 0.5 + i * 0.1, 0.4)} className="tabular">
                    {n}
                  </T>
                </React.Fragment>
              )
            })}
          </React.Fragment>
        ))}
        <T x={50} y={9.4} size={3} color={MUTED} o={why}>
          身边最常出现的十个字，和出现的次数
        </T>
        <T x={50} y={47} size={3.4} weight={600} color={NEAR_C} o={share} className="tabular">
          两行里有 {FILM_NUMBERS.sharedContext.length} 个字一样
        </T>
        <T x={50} y={51.4} size={2.6} color={MUTED} o={enter(t, b.closeVec - 0.3, 0.5)}>
          这次训练后，春和秋的向量也相近
        </T>
      </Scene>
    </Scene>
  )
}

// ── 4 谁和谁近 ───────────────────────────────────────────────────────────────
const HM = { x0: 14, y0: 10.2, cell: 2.7 }
const hx = (i: number) => HM.x0 + (i + 0.5) * HM.cell
const hy = (i: number) => HM.y0 + (i + 0.5) * HM.cell

/** The snapshot the table shows at t, and how far it is into the next (for a short cross-fade). */
export function snapshotAt(t: number, b: Beats): { from: number; to: number; k: number } {
  if (t >= b.springAutumn) {
    const snapshot = t < b.toVal ? S_FIRST : S_LAST
    return { from: snapshot, to: snapshot, k: 0 }
  }
  const keys: [number, number][] = [
    [-Infinity, S_FIRST],
    [b.r1 - 0.2, S_ONE],
    [b.r10 - 1.0, SNAPSHOT_EPOCHS.indexOf(2)],
    [b.r10 + 0.2, SNAPSHOT_EPOCHS.indexOf(5)],
    [b.r10 + 1.4, S_LAST],
    ]
  let from = keys[0][1]
  let to = keys[0][1]
  let k = 0
  for (let i = 1; i < keys.length; i++) {
    if (t >= keys[i][0]) {
      from = keys[i - 1][1]
      to = keys[i][1]
      k = clamp01((t - keys[i][0]) / 0.6)
      if (k >= 1) {
        from = to
        k = 0
      }
    }
  }
  return { from, to, k }
}

function ChapterFour({ t, b, still, o }: Scene) {
  if (o <= 0.002) return null
  const grid = enter(t, b.grid, 0.6)
  const { from, to, k } = snapshotAt(t, b)
  const kk = still ? (k > 0.5 ? 1 : 0) : easeInOut(k)
  const cosAt = (i: number, j: number) => lerp(gridCos(from)[i][j], gridCos(to)[i][j], kk)
  const epoch = kk > 0.5 ? to : from
  const label = SNAPSHOT_EPOCHS[epoch] === 0 ? "训练前" : `训练 ${SNAPSHOT_EPOCHS[epoch]} 轮`
  const si = gridIndex("春")
  const ai = gridIndex("秋")
  const flash = pulse(t, b.springAutumn, 1.4)
  const pair = enter(t, b.springAutumn, 0.5) * (1 - enter(t, b.lists - 0.3, 0.4))
  const numNow = t < b.toVal ? FILM_NUMBERS.springAutumn.before : FILM_NUMBERS.springAutumn.after
  const lists = enter(t, b.lists - 0.1, 0.5)
  const L = [
    { ch: "春", at: b.nearSpring, named: ["秋", "梅", "莺"] },
    { ch: "山", at: b.nearMountain, named: ["峰", "岳", "林"] },
    { ch: "酒", at: b.nearWine, named: ["酿", "醉", "樽"] },
  ]
  return (
    <Scene o={o}>
      <T x={50} y={22} size={3.8} weight={600} o={enter(t, b.cos, 0.5) * (1 - grid)}>
        用余弦相似度比两个向量的方向
      </T>
      <T x={50} y={30} size={4} weight={600} color={VEC_C} o={enter(t, b.cosUse, 0.5) * (1 - grid)}>
        点积 ÷（两个长度相乘），只看方向
      </T>
      {/* 两根箭头: the three readings of a cosine, two arrows from one point each */}
      {(
        [
          { x: 24, a: [30, 42], at: b.sameDir, label: "同向：接近 1" },
          { x: 50, a: [20, 110], at: b.rightAng, label: "直角：0" },
          { x: 76, a: [30, 210], at: b.minusOne, label: "反向：−1" },
        ] as const
      ).map(({ x, a, at, label }) => {
        const op = enter(t, at - 0.3, 0.5) * (1 - grid)
        const tip = (deg: number): [number, number] => [x + 9 * Math.cos((deg * Math.PI) / 180), 47 - 9 * Math.sin((deg * Math.PI) / 180)]
        return (
          <React.Fragment key={label}>
            <Svg>
              <Arrow x1={x} y1={47} x2={tip(a[0])[0]} y2={tip(a[0])[1]} color={DATA_C} o={op} width={0.5} h={1.8} />
              <Arrow x1={x} y1={47} x2={tip(a[1])[0]} y2={tip(a[1])[1]} color={SECOND_C} o={op} width={0.5} h={1.8} />
            </Svg>
            <T x={x} y={35.4} size={3.4} weight={600} o={op} className="tabular film-halo">
              {label}
            </T>
          </React.Fragment>
        )
      })}
      <T x={50} y={53} size={2.4} color={FAINT} o={enter(t, b.arrowW, 0.5) * (1 - grid)}>
        两个向量都不能是零向量
      </T>
      {/* the 16 × 16 table */}
      <Svg>
        {GRID_CHARS.map((_, i) =>
          GRID_CHARS.map((__, j) => {
            const v = i === j ? 0 : cosAt(i, j)
            const a = i === j ? 0.25 : clamp01(v / 0.85)
            const hot = (i === si && j === ai) || (i === ai && j === si)
            return <rect key={`${i}-${j}`} x={HM.x0 + j * HM.cell} y={HM.y0 + i * HM.cell} width={HM.cell - 0.12} height={HM.cell - 0.12} fill={i === j ? FAINT : VEC_C} opacity={grid} fillOpacity={i === j ? 0.35 : a} stroke={hot ? NEAR_C : "none"} strokeOpacity={hot ? flash : 0} strokeWidth={hot ? 0.4 * (0.3 + flash) : 0} />
          }),
        )}
        <rect x={HM.x0 - 0.1} y={HM.y0 - 0.1} width={16 * HM.cell + 0.1} height={16 * HM.cell + 0.1} fill="none" stroke="var(--border)" strokeWidth={0.2} opacity={grid} />
        {[1, 2, 3].map((g) => (
          <path key={g} d={`M${fx(HM.x0 + g * 4 * HM.cell - 0.06)} ${HM.y0}L${fx(HM.x0 + g * 4 * HM.cell - 0.06)} ${fx(HM.y0 + 16 * HM.cell)}M${HM.x0} ${fx(HM.y0 + g * 4 * HM.cell - 0.06)}L${fx(HM.x0 + 16 * HM.cell)} ${fx(HM.y0 + g * 4 * HM.cell - 0.06)}`} stroke={MUTED} strokeWidth={0.2} opacity={grid * 0.7} />
        ))}
      </Svg>
      {GRID_CHARS.map((c, i) => (
        <React.Fragment key={c}>
          <T x={HM.x0 - 1.4} y={hy(i)} size={2.4} anchor="end" color={i === si || i === ai ? NEAR_C : MUTED} weight={i === si || i === ai ? 600 : 400} o={grid}>
            {c}
          </T>
          <T x={hx(i)} y={HM.y0 - 1.5} size={2.4} color={i === si || i === ai ? NEAR_C : MUTED} weight={i === si || i === ai ? 600 : 400} o={grid}>
            {c}
          </T>
        </React.Fragment>
      ))}
      <T x={81} y={9.4} size={3.6} weight={600} o={grid * (1 - lists)}>
        {label}
      </T>
      <T x={81} y={14} size={2.4} color={MUTED} o={grid * (1 - lists)}>
        颜色越浓，余弦相似度越大
      </T>
      <T x={81} y={17.4} size={2.4} color={FAINT} o={grid * (1 - lists)}>
        （≤ 0 留白，灰色是同一个字）
      </T>
      {/* the colour key: 0 or less is blank, 0.85 or more is full; the diagonal (the same character) is grey */}
      {[0, 0.2, 0.4, 0.6, 0.85].map((v, i) => (
        <Svg key={v}>
          <rect x={72.4 + i * 3.4} y={48} width={3} height={2.2} fill={VEC_C} opacity={grid * (1 - lists) * clamp01(v / 0.85)} stroke="var(--border)" strokeWidth={0.12} />
        </Svg>
      ))}
      <T x={72.4} y={52.2} size={2.4} anchor="start" color={MUTED} o={grid * (1 - lists)} className="tabular">
        ≤ 0
      </T>
      <T x={89.6} y={52.2} size={2.4} anchor="end" color={MUTED} o={grid * (1 - lists)} className="tabular">
        ≥ 0.85
      </T>
      {/* 春 and 秋 */}
      <T x={81} y={26} size={6} weight={600} o={pair}>
        春 · 秋
      </T>
      <T x={81} y={38.5} size={8} weight={600} color={t < b.toVal ? MUTED : VEC_C} o={pair} scale={t < b.toVal ? 1 : 0.85 + 0.15 * spring(t, b.toVal)} className="tabular">
        {numNow}
      </T>
      <T x={81} y={46} size={2.6} color={MUTED} o={pair}>
        {t < b.toVal ? "训练前的余弦相似度" : "训练 10 轮之后"}
      </T>
      {/* the nearest characters */}
      {L.map((row, r) => {
        const y = 20 + r * 11.2
        const ro = lists * enter(t, row.at - 0.1, 0.5)
        const hits = (N.neighbours[row.ch as "春"].after as readonly (readonly [string, number])[]).slice(0, 5)
        return (
          <React.Fragment key={row.ch}>
            <T x={62.4} y={y} size={6.4} weight={600} color={DATA_C} o={ro}>
              {row.ch}
            </T>
            <T x={67} y={y} size={3.4} color={MUTED} o={ro}>
              →
            </T>
            {hits.map(([c, v], i) => {
              const named = row.named.includes(c)
              return (
                <React.Fragment key={c}>
                  <T x={72.6 + i * 6.1} y={y - 1} size={4} weight={named ? 600 : 400} color={named ? NEAR_C : FG} o={ro}>
                    {c}
                  </T>
                  <T x={72.6 + i * 6.1} y={y + 3.4} size={2.4} color={FAINT} o={ro} className="tabular">
                    {f2(v)}
                  </T>
                </React.Fragment>
              )
            })}
          </React.Fragment>
        )
      })}
      <T x={79} y={51.6} size={2.4} color={MUTED} o={lists}>
        最近的五个字，和余弦相似度
      </T>
    </Scene>
  )
}

// ── 5 向量加减 ───────────────────────────────────────────────────────────────
/** The sketch has an origin: every point is a vector from it, and the answer is picked by its direction from there. */
export const ORIGIN: readonly [number, number] = [4, 54]
/** 甲, 乙, 丙 sit on one arc around the origin: the sketch draws them already scaled to the same length. */
export const UNIT_R = 46
export const P = { jia: [47.2, 38.3], yi: [27, 14.2], bing: [49.9, 51.6] } as const
export const DING: readonly [number, number] = [P.bing[0] + P.yi[0] - P.jia[0], P.bing[1] + P.yi[1] - P.jia[1]]
/** The answer's dot: nearly the direction of 乙 − 甲 + 丙, shorter. */
export const ANSWER_DOT: readonly [number, number] = [19.3, 38.2]
/** A dot that stands nearer to 乙 − 甲 + 丙 in a straight line than the answer does, but points a different way. */
export const DECOY_DOT: readonly [number, number] = [35.2, 36]
/** Five more dots, placed by hand. */
export const OTHERS: readonly (readonly [number, number])[] = [
  [14, 18],
  [20, 12],
  [84, 46],
  [38, 48],
  [14, 40],
]
const EXAMPLE = { jia: "男人", yi: "国王", bing: "女人", ding: "女王" } as const

/** Cosine of the angle between two points seen from the sketch's origin (the sketch is for the film's 余弦最大 test). */
export function sketchCos(a: readonly [number, number], b: readonly [number, number]): number {
  const [ax, ay] = [a[0] - ORIGIN[0], a[1] - ORIGIN[1]]
  const [bx, by] = [b[0] - ORIGIN[0], b[1] - ORIGIN[1]]
  return (ax * bx + ay * by) / Math.hypot(ax, ay) / Math.hypot(bx, by)
}

function ChapterFive({ t, b, still, o }: Scene) {
  if (o <= 0.002) return null
  const steps = [enter(t, b.paperW, 0.5), enter(t, b.plusMinus, 0.5), enter(t, b.analogy, 0.5)]
  const sketch = enter(t, b.paperW, 0.6) * (1 - enter(t, b.n304 - 0.4, 0.5))
  const ex = enter(t, b.king - 0.4, 0.5)
  const first = move(t, b.jiaYi, 0.8, false)
  const second = move(t, b.bingDing, 0.8, false)
  const shift = enter(t, b.shiftW - 0.2, 0.4)
  const q = enter(t, b.findDing, 0.4) * (1 - enter(t, b.calc + 0.4, 0.4))
  // 乙 − 甲 + 丙: the shift 甲 → 乙 carried over to 丙
  const glide = move(t, b.carry, 1.4, still)
  const arrowFrom = [lerp(P.jia[0], P.bing[0], glide), lerp(P.jia[1], P.bing[1], glide)] as const
  const arrowTo = [lerp(P.yi[0], DING[0], glide), lerp(P.yi[1], DING[1], glide)] as const
  const dot = enter(t, b.calc, 0.4)
  const others = Math.max(enter(t, b.nearestChar - 0.3, 0.6), 0.55 * enter(t, b.paperW + 0.6, 0.8))
  const near = pulse(t, b.nearestChar + 0.2, 1.0)
  const pick = enter(t, b.asDing - 0.2, 0.4)
  const label = (k: "jia" | "yi" | "bing" | "ding", plain: string) => (ex > 0.5 ? EXAMPLE[k] : plain)
  const big = (c: string) => (c.length > 1 ? 3.6 : 4.8)
  const tag = (x: number, y: number, plain: string, k: "jia" | "yi" | "bing" | "ding", color: string, o1: number) => (
    <T x={x} y={y} size={big(label(k, plain))} weight={600} color={color} o={o1} className="film-halo">
      {label(k, plain)}
    </T>
  )
  const cnt = enter(t, b.n304 - 0.2, 0.5)
  const [ox, oy] = ORIGIN
  return (
    <Scene o={o}>
      <T x={50} y={9} size={3.2} weight={600} o={Math.max(...steps) * (1 - enter(t, b.jiaYi - 0.3, 0.4))}>
        {steps[0] > 0.1 && "词向量的论文"}
        {steps[1] > 0.1 && "  →  向量的加减"}
        {steps[2] > 0.1 && "  →  类比题"}
      </T>
      <Term x={50} y={9.6} word="类比题" gloss="甲对乙，就像丙对丁" size={3.8} o={enter(t, b.jiaYi - 0.3, 0.5) * (1 - enter(t, b.ours - 0.2, 0.4))} color={DATA_C} />
      <Scene o={sketch}>
        <Svg>
          <path d={`M ${ox + UNIT_R} ${oy} A ${UNIT_R} ${UNIT_R} 0 0 0 ${ox + UNIT_R * Math.cos(1.4)} ${oy - UNIT_R * Math.sin(1.4)}`} fill="none" stroke={FAINT} strokeWidth={0.25} strokeDasharray="0.8 0.8" opacity={enter(t, b.unit, 0.5)} />
          {/* the points as vectors from the origin */}
          <Arrow x1={ox} y1={oy} x2={P.jia[0]} y2={P.jia[1]} color={DATA_C} o={0.5 * first} width={0.3} h={1.2} />
          <Arrow x1={ox} y1={oy} x2={P.yi[0]} y2={P.yi[1]} color={SECOND_C} o={0.5 * first} width={0.3} h={1.2} />
          <Arrow x1={ox} y1={oy} x2={P.bing[0]} y2={P.bing[1]} color={VEC_C} o={0.5 * second} width={0.3} h={1.2} />
          {/* the shift 甲 → 乙, and its copy at 丙 */}
          <Arrow x1={P.jia[0]} y1={P.jia[1]} x2={P.yi[0]} y2={P.yi[1]} color={NEAR_C} p={first} width={0.65} h={2.2} o={1 - glide} />
          <Arrow x1={arrowFrom[0]} y1={arrowFrom[1]} x2={arrowTo[0]} y2={arrowTo[1]} color={NEAR_C} width={0.65} h={2.2} o={glide > 0 ? 1 : 0} />
          {/* the question: 丙 → ？ */}
          <Arrow x1={P.bing[0]} y1={P.bing[1]} x2={DING[0]} y2={DING[1]} color={MUTED} p={second} o={q * 0.8} width={0.4} h={1.6} dash="1 0.8" />
          {/* the candidates, and the directions the cosine compares */}
          <Arrow x1={ox} y1={oy} x2={DING[0]} y2={DING[1]} color={NEAR_C} o={0.6 * dot * others} width={0.3} h={1.2} dash="1 0.8" />
          <Arrow x1={ox} y1={oy} x2={ANSWER_DOT[0]} y2={ANSWER_DOT[1]} color={GOOD_C} o={0.8 * pick} width={0.35} h={1.2} />
          <Arrow x1={ox} y1={oy} x2={DECOY_DOT[0]} y2={DECOY_DOT[1]} color={FAINT} o={0.6 * pick} width={0.25} h={1} dash="0.8 0.8" />
          {[...OTHERS, DECOY_DOT].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={0.9} fill={FAINT} opacity={others} />
          ))}
          <circle cx={ANSWER_DOT[0]} cy={ANSWER_DOT[1]} r={1.2 + 0.8 * near} fill={GOOD_C} opacity={others} />
          <circle cx={DING[0]} cy={DING[1]} r={0.9} fill={NEAR_C} opacity={dot} />
          <circle cx={P.jia[0]} cy={P.jia[1]} r={1.2} fill={DATA_C} opacity={first} />
          <circle cx={P.yi[0]} cy={P.yi[1]} r={1.2} fill={SECOND_C} opacity={first} />
          <circle cx={P.bing[0]} cy={P.bing[1]} r={1.2} fill={VEC_C} opacity={second} />
          <circle cx={ox} cy={oy} r={0.7} fill={MUTED} opacity={first} />
        </Svg>
        <T x={ox - 0.5} y={oy - 3.4} size={2.4} color={FAINT} o={first}>
          原点
        </T>
        {tag(P.jia[0] - 4.4, P.jia[1] + 1.6, "甲", "jia", DATA_C, first)}
        {tag(P.yi[0] - 4.4, P.yi[1] - 1.6, "乙", "yi", SECOND_C, first)}
        {tag(P.bing[0] + 4.6, P.bing[1] + 1.2, "丙", "bing", VEC_C, second)}
        <T x={DING[0] + 3.4} y={DING[1] - 3} size={4.8} weight={600} color={MUTED} o={q + dot * (1 - pick)}>
          ？
        </T>
        <T x={ANSWER_DOT[0] - 4.2} y={ANSWER_DOT[1] + 0.4} size={big(label("ding", "丁"))} weight={600} color={GOOD_C} o={pick} scale={1 + 0.1 * near} className="film-halo">
          {label("ding", "丁")}
        </T>
        <T x={(P.jia[0] + P.yi[0]) / 2 + 3.6} y={(P.jia[1] + P.yi[1]) / 2 + 4.4} size={2.8} color={NEAR_C} o={first * (1 - shift) * (1 - glide)} className="film-halo">
          甲对乙
        </T>
        <T x={(P.jia[0] + P.yi[0]) / 2 + 4.6} y={(P.jia[1] + P.yi[1]) / 2 + 4.4} size={2.8} color={NEAR_C} o={shift * (1 - glide)} className="film-halo">
          一段位移
        </T>
        <T x={ox + UNIT_R * Math.cos(0.45) + 8} y={oy - UNIT_R * Math.sin(0.45)} size={2.4} color={FAINT} o={enter(t, b.unit, 0.5)}>
          缩到一样长
        </T>
        <T x={84} y={14.6} size={2.8} color={NEAR_C} o={enter(t, b.calc, 0.4)}>
          乙，减甲，加丙
        </T>
        <T x={78} y={9.6} size={2.8} color={MUTED} o={enter(t, b.nearestChar - 0.3, 0.6)}>
          其余的字里，余弦最大的那个
        </T>
        <T x={82} y={52.4} size={2.6} color={MUTED} o={enter(t, b.nearestChar + 0.4, 0.6)}>
          余弦最大，就是夹角最小
        </T>
        <T x={97} y={4.5} size={2.4} anchor="end" color={MUTED} o={enter(t, b.paperW + 0.6, 0.5)}>
          示意：二维草图，不是真实向量
        </T>
      </Scene>
      <T x={50} y={26} size={11} weight={600} color={DATA_C} o={cnt} scale={0.8 + 0.2 * spring(t, b.n304, { freq: 3.2, damp: 0.5 })} className="tabular">
        {N.questions} 道题
      </T>
      <T x={50} y={37} size={3.4} color={MUTED} o={cnt}>
        用脚本里列出的字对配成
      </T>
      <T x={50} y={43} size={3.4} weight={600} o={enter(t, b.tryIt - 0.2, 0.5)}>
        在这份唐诗字向量上，拿它们试一试
      </T>
    </Scene>
  )
}

// ── 6 接下来动手做什么 ───────────────────────────────────────────────────────
function ChapterSix({ t, b, o }: Scene) {
  if (o <= 0.002) return null
  const L = 10
  const num = (n: number) => (
    <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
      {n}
    </span>
  )
  return (
    <Scene o={o}>
      <T x={L} y={10} size={4.6} anchor="start" weight={600} o={enter(t, b.todo1, 0.4)}>
        {num(1)}
        {NEAR_TITLE}
      </T>
      <T x={L + 5} y={17} size={3.4} anchor="start" color={MUTED} o={enter(t, b.toggle - 0.2, 0.4)}>
        选一个字，{WHEN_LABEL.before} ⇄ {WHEN_LABEL.after}
      </T>
      <T x={L + 5} y={23.5} size={3.4} anchor="start" o={enter(t, b.watch1 - 0.2, 0.4)}>
        盯住：最近的几个字，是不是同一类
      </T>
      <T x={L + 5} y={30} size={3.4} anchor="start" o={enter(t, b.cosVal - 0.2, 0.4)}>
        盯住：余弦相似度是多少
      </T>
      <T x={L} y={38} size={4.6} anchor="start" weight={600} o={0.5 * enter(t, b.todo1, 0.4) + 0.5 * enter(t, b.lab2 - 0.2, 0.4)}>
        {num(2)}
        {PLUS_TITLE}
      </T>
      <T x={L + 5} y={45} size={3.4} anchor="start" o={enter(t, b.firstRank - 0.2, 0.4)}>
        选一道题，看第一名是不是丁
      </T>
      <T x={L + 5} y={51} size={3.4} anchor="start" color={MUTED} o={enter(t, b.onlyBing - 0.2, 0.4)}>
        换成「{METHOD_LABEL.near}」，比一比
      </T>
    </Scene>
  )
}

export const film: LessonFilmDef = {
  title: "把意思变成坐标",
  audio,
  timing,
  // the 16 × 16 table, 春 and 秋 flashing
  poster: timing.beats.toVal + 0.8,
  Stage,
  chapters: CHAPTERS,
}

export default function EmbeddingsFilm() {
  return <LessonFilm film={film} />
}
