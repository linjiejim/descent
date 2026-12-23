import * as React from "react"
import { trace } from "@/lab/colors"
import { CHARS, FAR, N_EMBED, N_HIDDEN, PARAMS, SEQ_LEN, analyze, fRemain, netAt, read, step, wordVector, type Analysis } from "@/widgets/representations/rnn"
import { fTick } from "@/widgets/representations/RnnMemoryLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 循环网络, about 3 min 30 s (draft timing), six chapters. One small network carries the film: the lesson's own
 * (src/widgets/representations/rnn.ts): 16 units, 8 numbers per character, an orthogonal recurrent matrix scaled by g,
 * reading 《静夜思》 and 《春晓》. Every state, every curve and every number on screen comes from that file.
 *
 * 1 一边读一边记      the poem's twenty characters in a row; the reader's head walks along them and under each
 *   character a column of 16 coloured cells appears (the real state at g = 1) → the earlier columns light up (记着) →
 *   隐状态 (Term), 16 numbers, bracketed → the same 16 whatever the length.
 * 2 循环：同一套权重     carried by two columns of the strip, which glide off the strip and become 旧的状态 (看) and,
 *   later, 新的状态 (月): the cell is drawn out of the real numbers: 旧 × W, 这个字 × U, add, tanh → 新 (step() from
 *   rnn.ts, checked in film.test.ts) → 256 + 128 = 384, the same for 5 or 40 characters → the new state loops back
 *   over the top to the old one: 循环网络 (Term).
 * 3 沿时间展开          a chapter change (fade): the cell is copied from left to right, 床 前 看 月 … 少 → 沿时间展开
 *   (Term), 40 layers, all with the same W and U (the copies are tied together) → 误差 starts at the right end and an
 *   arrow runs back along the row to the left.
 * (Revision: chapter 3's first copy is the chapter-2 cell kept on screen; chapter 4's arrow starts at the 31st character
 *  and runs left; the g shown on the circle changes before the narration names it and goes back to 0.9 for 痕迹; the
 *  swapped character's change runs right in the trace's colour; chapter 6 draws the lab's two charts side by side.)
 * 4 梯度消失和爆炸      carried by that arrow, which stays while the row of copies turns into the 40-column state
 *   strip (the real one, for the g on screen): 第一个字 and 隔 30 步 are marked → each step back is × W (then × the slope of the squash) → g: a circle of
 *   16 arrows grown by the same factor in every direction (dashed: g = 1) → 0.9: the circle shrinks, the curve of
 *   回传 for g = 0.9 draws on the log chart and 隔 30 步 reads 0.12% → 梯度消失 (Term) → 1.5: the circle grows, the strip
 *   changes, the curve for g = 1.5 climbs, 隔 39 步 reads 3.24 倍 → 梯度爆炸 (Term) → 痕迹 (the first character swapped) for
 *   g = 0.9, dashed → 没训练过的小网络.
 * 5 补救：门和裁剪       the chart gives way to two panels: 门 (bars of the g = 0.9 signal shrinking on the usual path,
 *   the gates at each end, then — when the narration names the weight-1 path — bars of the same height inside an original LSTM cell: 示意) → LSTM (1997 paper) → 梯度裁剪: a gradient over the threshold
 *   cut back to it (示意), 只对付爆炸.
 * 6 接下来动手做什么     a chapter change (fade): the experiment's title, the two poems, 先押, the two curves (痕迹,
 *   回传信号; g = 0.9), the three goals, then 40 characters → 16 numbers and 下一节.
 *
 * Every number comes from @/widgets/representations/rnn; film.test.ts checks the ones the narration says. Times
 * come only from beats (b.*).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiment's ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const POS = trace.data
const NEG = trace.loss
const WEIGHT = trace.weights
const BACK = trace.fourth
const KEPT = trace.data

// ── the model: everything below is computed ─────────────────────────────────
const G_READ = 1
const A_READ = analyze(G_READ)
// The g the film names pass none of the lab's first two goals (vanish needs g <= 0.81, explode needs g >= 1.55).
const G_SMALL = 0.9
const G_BIG = 1.5
const A_SMALL = analyze(G_SMALL)
const A_BIG = analyze(G_BIG)
/** The last of the 40 characters: the far end of the chart. */
const END = SEQ_LEN - 1
const POEM1 = CHARS.slice(0, 20)
/** The one step chapter 2 draws: reading 月 (the fourth character) after 看. */
const DEMO_T = 3
const NET_READ = netAt(G_READ)
const OLD = A_READ.states[DEMO_T - 1]
const NEW = step(NET_READ, OLD, CHARS[DEMO_T])

/** For the tests: what the picture shows next to what the narration says. */
export const FILM_NUMBERS = {
  hidden: N_HIDDEN,
  params: PARAMS,
  paramsW: N_HIDDEN * N_HIDDEN,
  paramsU: N_HIDDEN * N_EMBED,
  len: SEQ_LEN,
  small: { g: G_SMALL, far: fRemain(A_SMALL.grad[FAR]), farValue: A_SMALL.grad[FAR] },
  big: { g: G_BIG, far: fRemain(A_BIG.grad[END]), farValue: A_BIG.grad[END] },
  demo: { char: CHARS[DEMO_T], old: OLD, now: NEW, shown: A_READ.states[DEMO_T] },
  strip: A_READ.states.slice(0, 20),
  trace09: A_SMALL.kept,
}

// ── time helpers ─────────────────────────────────────────────────────────────
type Beats = StageProps["b"]
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const f = (v: number) => v.toFixed(2)

// ── small drawing parts ──────────────────────────────────────────────────────
function cell(v: number) {
  return { fill: v >= 0 ? POS : NEG, op: Math.sqrt(Math.min(1, Math.abs(v))) }
}

/** A column of cells for one state (16 numbers) or one word vector (8): x, y are the top left. */
function Col({ x, y, w, h, values, o = 1 }: { x: number; y: number; w: number; h: number; values: number[]; o?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {values.map((v, i) => {
        const c = cell(v)
        return <rect key={i} x={x} y={y + i * h} width={w} height={h} fill={c.fill} fillOpacity={c.op} />
      })}
      <rect x={x} y={y} width={w} height={h * values.length} fill="none" stroke="var(--border)" strokeWidth={0.12} />
    </g>
  )
}

/** A row of cells, for the 8-number vector of a character. */
function Row({ x, y, w, h, values, o = 1 }: { x: number; y: number; w: number; h: number; values: number[]; o?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {values.map((v, i) => {
        const c = cell(v)
        return <rect key={i} x={x + i * w} y={y} width={w} height={h} fill={c.fill} fillOpacity={c.op} />
      })}
      <rect x={x} y={y} width={w * values.length} height={h} fill="none" stroke="var(--border)" strokeWidth={0.12} />
    </g>
  )
}

function head(x1: number, y1: number, x2: number, y2: number, h: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return `M${f(x2)} ${f(y2)}L${f(bx - uy * h * 0.45)} ${f(by + ux * h * 0.45)}L${f(bx + uy * h * 0.45)} ${f(by - ux * h * 0.45)}Z`
}

/** An arrow drawn up to `p` of its length. */
function Arrow({ x1, y1, x2, y2, color, o = 1, width = 0.4, h = 1.4, p = 1, dashed = false }: { x1: number; y1: number; x2: number; y2: number; color: string; o?: number; width?: number; h?: number; p?: number; dashed?: boolean }) {
  if (o <= 0.002 || p <= 0.001) return null
  const q = clamp01(p)
  const ex = x1 + (x2 - x1) * q
  const ey = y1 + (y2 - y1) * q
  const len = Math.hypot(ex - x1, ey - y1)
  if (len < 0.3) return null
  const hh = Math.min(h, len * 0.6)
  const k = Math.max(0, (len - hh * 0.8) / len)
  return (
    <g opacity={o}>
      <path d={`M${f(x1)} ${f(y1)}L${f(x1 + (ex - x1) * k)} ${f(y1 + (ey - y1) * k)}`} stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={dashed ? "1 0.8" : undefined} />
      <path d={head(x1, y1, ex, ey, hh)} fill={color} />
    </g>
  )
}

/** A rounded box. */
function Box({ x, y, w, h, color, o = 1, fill = "var(--background)", width = 0.28 }: { x: number; y: number; w: number; h: number; color: string; o?: number; fill?: string; width?: number }) {
  if (o <= 0.002) return null
  return <rect x={x} y={y} width={w} height={h} rx={0.9} fill={fill} stroke={color} strokeWidth={width} opacity={o} />
}

// ── layout: chapter 1 and 2 ─────────────────────────────────────────────────
const P_X0 = 14
const P_CW = 3.6
const charX = (i: number) => P_X0 + P_CW * i + P_CW / 2
const STRIP_Y = 23
const ROW_H = 1.1
// the cell of chapter 2
const OLD_X = 8
const OLD_Y = 17
const OLD_W = 3
const NEW_X = 70.5
const NEW_Y = 26

/** How many of the poem's 20 characters have been read: 0 … 20, walking from 「一个字一个字」. */
const readN = (t: number, b: Beats) => clamp01((t - (b.oneByOne - 0.2)) / 4.2) * 20

// ═════════════════════════════════════════════════════════════════════════════
function ChapterOne({ t, b, still }: StageProps) {
  const o = 1 - enter(t, b.step - 0.1, 0.5) // chapter two takes over; two columns are carried (below)
  if (o <= 0.002) return null
  const n = readN(t, b)
  const shown = clamp01(enter(t, b.poem, 0.6))
  const glideCols = move(t, b.step - 0.4, 1.1, still)
  return (
    <>
      <Svg>
        <g opacity={o}>
          {/* the strip: one column per character read, the real state at g = 1 */}
          {POEM1.map((_, i) => {
            const col = clamp01((n - i) * 3)
            const carried = i === DEMO_T - 1 // 看: becomes the old state in chapter two
            if (carried) return null
            return <Col key={i} x={charX(i) - P_CW / 2 + 0.1} y={STRIP_Y + 1.2 * (1 - col)} w={P_CW - 0.2} h={ROW_H} values={A_READ.states[i]} o={col} />
          })}
        </g>
        {/* the column carried over to chapter two */}
        <Col
          x={lerp(charX(DEMO_T - 1) - P_CW / 2 + 0.1, OLD_X, glideCols)}
          y={lerp(STRIP_Y, OLD_Y, glideCols)}
          w={lerp(P_CW - 0.2, OLD_W, glideCols)}
          h={ROW_H}
          values={A_READ.states[DEMO_T - 1]}
          o={clamp01((n - (DEMO_T - 1)) * 3)}
        />
        {/* the reading head */}
        {n > 0 && n < 20.05 && <rect x={charX(Math.min(19, Math.floor(n))) - P_CW / 2} y={19.6} width={P_CW} height={0.45} fill={FG} opacity={o * shown} />}
        {/* 记着: the columns read so far, outlined; 有个地方: the whole strip */}
        <rect x={P_X0 - 0.3} y={STRIP_Y - 0.4} width={P_CW * 5 + 0.6} height={ROW_H * N_HIDDEN + 0.8} fill="none" stroke={FG} strokeWidth={0.28} rx={0.6} opacity={o * pulse(t, b.remember, 2.2)} />
        <rect x={P_X0 - 0.6} y={STRIP_Y - 0.7} width={P_CW * 20 + 1.2} height={ROW_H * N_HIDDEN + 1.4} fill="none" stroke={MUTED} strokeWidth={0.2} strokeDasharray="0.9 0.7" rx={0.8} opacity={o * enter(t, b.place, 0.6)} />
        {/* 隐状态: one column, the last one read (16 numbers) */}
        <rect x={charX(19) - P_CW / 2 - 0.1} y={STRIP_Y - 0.4} width={P_CW + 0.2} height={ROW_H * N_HIDDEN + 0.8} fill="none" stroke={WEIGHT} strokeWidth={0.4} rx={0.4} opacity={o * enter(t, b.stateWord, 0.4)} />
        {/* the bracket of 16 numbers */}
        <g opacity={o * enter(t, b.sixteen, 0.5)} stroke={FG} strokeWidth={0.3} fill="none">
          <path d={`M${P_X0 + P_CW * 20 + 2} ${STRIP_Y}h1.2v${ROW_H * N_HIDDEN}h-1.2`} />
        </g>
      </Svg>
      {POEM1.map((c, i) => {
        const read = clamp01((n - i) * 3)
        return (
          <T key={i} x={charX(i)} y={16.8} size={3.4} weight={read > 0.5 ? 600 : 400} color={FG} o={o * shown * (0.35 + 0.65 * read)}>
            {c}
          </T>
        )
      })}
      <T x={P_X0} y={10.8} size={2.6} anchor="start" color={MUTED} o={o * enter(t, b.poem, 0.6)}>
        李白《静夜思》（语料里的异文字句）
      </T>
      <T x={charX(2) - 0.4} y={45} size={2.6} color={FG} o={o * during(t, b.remember, b.place, 0.4, 0.3)}>
        前面读过的
      </T>
      <T x={34} y={43.8} size={2.6} color={MUTED} o={o * enter(t, b.place, 0.5)}>
        前面各步的记录，一列一步
      </T>
      <Term x={79} y={43.8} word="隐状态" gloss="当前这一列：一串数字" size={3.4} color={WEIGHT} o={o * enter(t, b.stateWord, 0.4)} scale={lerp(1.15, 1, spring(t, b.stateWord))} />
      <T x={P_X0 + P_CW * 20 + 4.2} y={STRIP_Y + (ROW_H * N_HIDDEN) / 2} size={2.6} anchor="start" weight={600} color={FG} o={o * enter(t, b.sixteen, 0.5)}>
        16 个数
      </T>
      <T x={50} y={50.5} size={2.8} weight={600} color={FG} o={o * enter(t, b.fixedSize - 0.8, 0.5)} className="tabular">
        <span style={{ opacity: 0.55 + 0.45 * pulse(t, b.fixedSize, 1.6) }}>在这个网络里，不管句子多长：还是这 16 个数，大小不变</span>
      </T>
      <T x={charX(19) + 1.8} y={10.8} size={2.4} anchor="end" color={MUTED} o={o * enter(t, b.update, 0.4)}>
        每读一个字，更新一次
      </T>
    </>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
const BX = { w0: 21, w1: 34, wy0: 17.5, wy1: 28.5, u0: 21, u1: 34, uy0: 38.5, uy1: 49.5 }
const SUM = { x: 44.5, y: 32.2, r: 2.4 }
const TANH = { x0: 50, x1: 62, y0: 28.4, y1: 36 }

function ChapterTwo({ t, b, still }: StageProps) {
  const o = enter(t, b.step - 0.5, 0.2) * (1 - enter(t, b.unroll - 0.3, 0.45))
  if (o <= 0.002) return null
  const wy = (BX.wy0 + BX.wy1) / 2
  const uy = (BX.uy0 + BX.uy1) / 2
  const midY = SUM.y
  // each piece arrives with the word that names it
  const eOld = enter(t, b.step + 0.2, 0.4)
  const eW = enter(t, b.old + 0.4, 0.5)
  const eWord = enter(t, b.wordVec - 0.2, 0.5)
  const eAdd = enter(t, b.add - 0.2, 0.5)
  const eSquash = enter(t, b.squash - 0.2, 0.5)
  const eNew = enter(t, b.newState, 0.5)
  const loopP = move(t, b.feedBack - 0.3, 1.6, still)
  return (
    <>
      <Svg>
        <g opacity={o}>
          {/* old state (the column carried from chapter one), W */}
          <Col x={OLD_X} y={OLD_Y} w={OLD_W} h={ROW_H} values={OLD} o={eOld} />
          <Arrow x1={OLD_X + OLD_W + 1.2} y1={wy} x2={BX.w0 - 0.4} y2={wy} color={FG} o={eW} />
          <Box x={BX.w0} y={BX.wy0} w={BX.w1 - BX.w0} h={BX.wy1 - BX.wy0} color={WEIGHT} o={eW} />
          {/* the character's vector, U */}
          <Row x={OLD_X - 2} y={uy - 1.1} w={1.5} h={2.2} values={wordVector(CHARS[DEMO_T])} o={eWord} />
          <Arrow x1={OLD_X + 11.4} y1={uy} x2={BX.u0 - 0.4} y2={uy} color={FG} o={eWord} />
          <Box x={BX.u0} y={BX.uy0} w={BX.u1 - BX.u0} h={BX.uy1 - BX.uy0} color={WEIGHT} o={eWord} />
          {/* the sum, the squash, the new state */}
          <path d={`M${BX.w1} ${wy}H${SUM.x}V${SUM.y - SUM.r}`} stroke={FG} strokeWidth={0.3} fill="none" opacity={eAdd} />
          <path d={`M${BX.u1} ${uy}H${SUM.x}V${SUM.y + SUM.r}`} stroke={FG} strokeWidth={0.3} fill="none" opacity={eAdd} />
          <circle cx={SUM.x} cy={SUM.y} r={SUM.r} fill="var(--background)" stroke={FG} strokeWidth={0.3} opacity={eAdd} />
          <Arrow x1={SUM.x + SUM.r + 0.2} y1={midY} x2={TANH.x0 - 0.4} y2={midY} color={FG} o={eSquash} />
          <Box x={TANH.x0} y={TANH.y0} w={TANH.x1 - TANH.x0} h={TANH.y1 - TANH.y0} color={FG} o={eSquash} />
          <Arrow x1={TANH.x1 + 0.3} y1={midY} x2={NEW_X - 1.2} y2={midY} color={FG} o={eNew} />
          <Col x={NEW_X} y={NEW_Y - 0.6 + 0} w={OLD_W} h={ROW_H} values={NEW} o={eNew * (0.4 + 0.6 * spring(t, b.newState))} />
          {/* the loop back to the old state */}
          <path
            d={`M${NEW_X + OLD_W / 2} ${NEW_Y - 1.4}V10.4H${OLD_X + OLD_W / 2}V${OLD_Y - 1.2}`}
            stroke={FG}
            strokeWidth={0.4}
            fill="none"
            strokeDasharray="1.2 0.9"
            opacity={loopP > 0.001 ? 1 : 0}
            pathLength={1}
            style={{ strokeDashoffset: 0 }}
          />
          {loopP > 0.001 && loopP < 0.999 && (
            <circle
              cx={loopP < 0.25 ? NEW_X + OLD_W / 2 : loopP < 0.75 ? lerp(NEW_X + OLD_W / 2, OLD_X + OLD_W / 2, (loopP - 0.25) / 0.5) : OLD_X + OLD_W / 2}
              cy={loopP < 0.25 ? lerp(NEW_Y - 1.4, 10.4, loopP / 0.25) : loopP < 0.75 ? 10.4 : lerp(10.4, OLD_Y - 1.2, (loopP - 0.75) / 0.25)}
              r={0.9}
              fill={FG}
            />
          )}
        </g>
      </Svg>
      {/* labels */}
      <T x={OLD_X + OLD_W / 2} y={OLD_Y + ROW_H * N_HIDDEN + 2.2} size={2.6} weight={600} o={o * eOld}>
        旧的状态
      </T>
      <T x={(BX.w0 + BX.w1) / 2} y={wy - 1.3} size={3.4} weight={600} color={WEIGHT} font="math" o={o * eW}>
        W
      </T>
      <T x={(BX.w0 + BX.w1) / 2} y={BX.wy0 - 1.7} size={2.4} color={MUTED} o={o * eW} className="tabular">
        {FILM_NUMBERS.hidden} 行 × {FILM_NUMBERS.hidden} 列
      </T>
      <T x={OLD_X + 4.5} y={uy - 3.7} size={3.4} weight={600} o={o * eWord}>
        {CHARS[DEMO_T]}
      </T>
      <T x={OLD_X + 4.5} y={uy + 3.6} size={2.4} color={MUTED} o={o * eWord}>
        字的向量
      </T>
      <T x={(BX.u0 + BX.u1) / 2} y={uy - 1.3} size={3.4} weight={600} color={WEIGHT} font="math" o={o * eWord}>
        U
      </T>
      <T x={(BX.u0 + BX.u1) / 2} y={BX.uy0 - 1.7} size={2.4} color={MUTED} o={o * eWord} className="tabular">
        {FILM_NUMBERS.hidden} 行 × {N_EMBED} 列
      </T>
      <T x={SUM.x} y={SUM.y} size={3} weight={600} o={o * eAdd}>
        +
      </T>
      <T x={SUM.x - 3.6} y={SUM.y} size={2.4} anchor="end" color={MUTED} o={o * eAdd}>
        按格加起来
      </T>
      <T x={(TANH.x0 + TANH.x1) / 2} y={midY} size={2.8} weight={600} o={o * eSquash}>
        tanh
      </T>
      <T x={(TANH.x0 + TANH.x1) / 2} y={TANH.y1 + 2.4} size={2.4} color={MUTED} o={o * eSquash}>
        压进 −1 到 1 之间
      </T>
      <T x={NEW_X + OLD_W / 2} y={NEW_Y + ROW_H * N_HIDDEN + 1.6} size={2.6} weight={600} o={o * eNew}>
        新的状态
      </T>
      <T x={50} y={8.2} size={2.4} color={MUTED} o={o * loopP}>
        送回给自己，当作下一步的旧状态
      </T>
      {/* the same set: 256 + 128 = 384, for 5 or 40 characters */}
      <T x={90} y={19} size={2.6} anchor="middle" color={FG} o={o * enter(t, b.five - 0.1, 0.4)}>
        读 5 个字
      </T>
      <T x={90} y={23} size={2.8} weight={600} color={WEIGHT} o={o * enter(t, b.five + 0.3, 0.4)} className="tabular">
        {FILM_NUMBERS.params} 个数
      </T>
      <T x={90} y={30.5} size={2.6} anchor="middle" color={FG} o={o * enter(t, b.forty - 0.1, 0.4)}>
        读 40 个字
      </T>
      <T x={90} y={34.5} size={2.8} weight={600} color={WEIGHT} o={o * enter(t, b.forty + 0.3, 0.4)} className="tabular">
        {FILM_NUMBERS.params} 个数
      </T>
      <T x={50} y={52} size={3.2} weight={600} color={WEIGHT} o={o * enter(t, b.sameSet - 0.1, 0.4)} scale={lerp(1, 1.06, pulse(t, b.n384, 0.9))} className="tabular">
        {FILM_NUMBERS.paramsW} + {FILM_NUMBERS.paramsU} = {FILM_NUMBERS.params} 个数，每一步都是这些
      </T>
      <Term x={54} y={17.4} word="循环网络" gloss="状态送回给自己" size={3.8} o={o * enter(t, b.loopWord, 0.4)} scale={lerp(1.15, 1, spring(t, b.loopWord))} />
    </>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// chapter three: the cell, copied along the poem
const COPY_X = [13, 29, 45, 61]
const LAST_X = 88
const ELLIPSIS_X = 74.5
const COPY_W = 11
const COPY_Y0 = 19.5
const COPY_Y1 = 29.5
const TOK = [CHARS[0], CHARS[1], CHARS[2], CHARS[3]]

function ChapterThree({ t, b }: StageProps) {
  const o = enter(t, b.unroll - 0.5, 0.4) * (1 - enter(t, b.ask - 0.2, 0.6))
  if (o <= 0.002) return null
  const spreadAt = [b.unroll - 0.4, b.spread + 0.5, b.spread + 0.9, b.spread + 1.3]
  const lastAt = b.spread + 2.1
  const tied = enter(t, b.allSame - 0.2, 0.6)
  const errP = clamp01((t - b.errorStart) / (b.backWord - b.errorStart + 0.6))
  const xs = [...COPY_X, LAST_X]
  const starts = [...spreadAt, lastAt]
  const toks = [...TOK, CHARS[SEQ_LEN - 1]]
  const stateIdx = [0, 1, 2, 3, SEQ_LEN - 1]
  return (
    <>
      <Svg>
        <g opacity={o}>
          {xs.map((x, k) => {
            const e = enter(t, starts[k], 0.45)
            const lift = 1.6 * (1 - spring(t, starts[k]))
            return (
              <g key={k} transform={`translate(0 ${lift})`}>
                <Box x={x - COPY_W / 2} y={COPY_Y0} w={COPY_W} h={COPY_Y1 - COPY_Y0} color={lerpColor(tied)} o={e} />
                <Arrow x1={x} y1={COPY_Y1 + 5.2} x2={x} y2={COPY_Y1 + 0.3} color={FG} o={e} h={1.1} width={0.3} />
                {/* the state this step leaves, on its right */}
                <Col x={x + COPY_W / 2 + 1.6} y={COPY_Y0 - 3.6} w={2.1} h={0.9} values={A_READ.states[stateIdx[k]]} o={e * 0.95} />
                {k < xs.length - 1 && (
                  <Arrow x1={x + COPY_W / 2 + 0.2} y1={(COPY_Y0 + COPY_Y1) / 2} x2={(k === 3 ? ELLIPSIS_X - 3 : xs[k + 1] - COPY_W / 2 - 0.3)} y2={(COPY_Y0 + COPY_Y1) / 2} color={FG} o={enter(t, starts[k] + 0.3, 0.4)} h={1.1} width={0.3} />
                )}
              </g>
            )
          })}
          <Arrow x1={ELLIPSIS_X + 3} y1={(COPY_Y0 + COPY_Y1) / 2} x2={LAST_X - COPY_W / 2 - 0.3} y2={(COPY_Y0 + COPY_Y1) / 2} color={FG} o={enter(t, lastAt, 0.4)} h={1.1} width={0.3} />
          {/* the same W and U in every copy: the boxes are tied */}
          <g opacity={tied} stroke={WEIGHT} strokeWidth={0.3} fill="none" strokeDasharray="0.8 0.8">
            <path d={`M${COPY_X[0]} ${COPY_Y1 + 1.3}V${COPY_Y1 + 3}H${LAST_X}V${COPY_Y1 + 1.3}`} />
          </g>
          {/* 40 layers: a brace over the row */}
          <path d={`M${COPY_X[0] - COPY_W / 2} 16.4V15.4H${LAST_X + COPY_W / 2}V16.4`} stroke={FG} strokeWidth={0.3} fill="none" opacity={enter(t, b.layers - 0.3, 0.5)} />
          {/* the error runs back along the row */}
          <Arrow x1={LAST_X + 4} y1={COPY_Y1 + 17} x2={COPY_X[0] - 4} y2={COPY_Y1 + 17} color={BACK} width={0.6} h={1.8} p={easeInOut(errP)} o={enter(t, b.errorStart - 0.2, 0.3)} />
        </g>
      </Svg>
      {xs.map((x, k) => (
        <React.Fragment key={k}>
          <T x={x} y={COPY_Y1 + 7.4} size={3.4} weight={600} o={o * enter(t, starts[k], 0.45)}>
            {toks[k]}
          </T>
          <T x={x} y={(COPY_Y0 + COPY_Y1) / 2} size={2.6} weight={600} color={WEIGHT} o={o * enter(t, starts[k], 0.45)}>
            W U
          </T>
        </React.Fragment>
      ))}
      <T x={ELLIPSIS_X} y={(COPY_Y0 + COPY_Y1) / 2} size={4} color={MUTED} o={o * enter(t, b.spread + 1.7, 0.4)}>
        ……
      </T>
      <T x={13} y={COPY_Y1 + 11.2} size={2.4} color={MUTED} o={o * enter(t, b.spread + 0.5, 0.4)}>
        第 1 个字
      </T>
      <T x={LAST_X} y={COPY_Y1 + 11.2} size={2.4} color={MUTED} o={o * enter(t, lastAt, 0.4)}>
        第 {SEQ_LEN} 个字
      </T>
      <Term x={50} y={6} word="沿时间展开" gloss="每一步摊成一层" size={3.8} o={o * enter(t, b.unrollWord, 0.4)} scale={lerp(1.15, 1, spring(t, b.unrollWord))} />
      <T x={50} y={13} size={3.2} weight={600} color={FG} o={o * enter(t, b.layers, 0.4)} className="tabular">
        {SEQ_LEN} 层
      </T>
      <T x={50} y={COPY_Y1 + 13.6} size={2.6} weight={600} color={WEIGHT} o={o * tied}>
        每份（每个字）的权重都相同
      </T>
      <T x={LAST_X + 4} y={COPY_Y1 + 15.6} size={2.6} weight={600} color={BACK} anchor="end" o={o * enter(t, b.errorStart, 0.4)}>
        只看末步的损失
      </T>
      <T x={50} y={COPY_Y1 + 20.2} size={2.6} color={BACK} o={o * enter(t, b.backWord - 0.4, 0.4)}>
        一步一步往回传
      </T>
    </>
  )
}

/** The box colour: grey, tying to the weights' colour when the narration says the layers share them. */
function lerpColor(tie: number) {
  return tie > 0.5 ? WEIGHT : FG
}

// ═════════════════════════════════════════════════════════════════════════════
// chapter four: the strip, the circle, the chart
const STRIP4 = { x0: 10, cw: 2, y0: 8.4, rh: 0.5 }
const CH = { x0: 42, x1: 93, y0: 28.5, y1: 43 }
const LOG = { lo: -6, hi: 3 }
const colX = (d: number) => STRIP4.x0 + STRIP4.cw * d
const chX = (d: number) => CH.x0 + (d / (SEQ_LEN - 1)) * (CH.x1 - CH.x0)
const chY = (v: number) => {
  const k = clamp01((Math.log10(Math.max(v, 1e-12)) - LOG.lo) / (LOG.hi - LOG.lo))
  return CH.y1 - k * (CH.y1 - CH.y0)
}
const CIRCLE = { cx: 19, cy: 38.5, R: 4.2 }

/** A polyline of vals[0..dMax] on the chart, the last segment cut where dMax falls. */
function curveD(vals: number[], dMax: number) {
  const pts: string[] = []
  const last = Math.min(vals.length - 1, Math.floor(dMax))
  for (let d = 0; d <= last; d++) pts.push(`${d === 0 ? "M" : "L"}${f(chX(d))} ${f(chY(vals[d]))}`)
  if (last < vals.length - 1 && dMax > last) {
    const k = dMax - last
    const v = vals[last] * Math.pow(vals[last + 1] / vals[last], k)
    pts.push(`L${f(chX(dMax))} ${f(chY(v))}`)
  }
  return pts.join("")
}

function StripFor({ a, o }: { a: Analysis; o: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {a.states.map((h, i) => h.map((v, r) => {
        const c = cell(v)
        return <rect key={`${i}-${r}`} x={colX(i)} y={STRIP4.y0 + r * STRIP4.rh} width={STRIP4.cw} height={STRIP4.rh} fill={c.fill} fillOpacity={c.op} />
      }))}
    </g>
  )
}

function ChapterFour({ t, b, still }: StageProps) {
  const o = enter(t, b.ask - 0.3, 0.7) * (1 - enter(t, b.gate - 0.2, 0.5))
  if (o <= 0.002) return null
  // Change the circle and the state strip together, before drawing the next curve.
  const toSmall = move(t, b.gSmall - 1.3, 0.9, still)
  const toBig = move(t, b.gBig - 1.3, 1.0, still)
  const backTo06 = move(t, b.swap - 0.9, 0.9, still)
  const g = lerp(lerp(lerp(1, G_SMALL, toSmall), G_BIG, toBig), G_SMALL, backTo06)
  const stripSmall = Math.max(toSmall * (1 - toBig), backTo06)
  const stripBig = toBig * (1 - backTo06)
  const stripBase = 1 - toSmall
  // the curve for g = 0.9 reaches d = 30 at 「隔三十步」 and the end a few seconds later; the one for g = 1.5 reaches 39 at 「三倍多」
  const dSmall = lerp(0, FAR, clamp01((t - b.gSmall) / (b.farSmall - b.gSmall))) + lerp(0, END - FAR, clamp01((t - b.pct) / 2.2))
  const dBig = lerp(0, END, clamp01((t - b.gBig) / (b.bigFar - b.gBig + 0.3)))
  const smallO = enter(t, b.gSmall, 0.4) * (1 - 0.65 * enter(t, b.gBig, 0.5) * (1 - backTo06))
  const bigO = enter(t, b.gBig, 0.4) * (1 - 0.7 * enter(t, b.swap, 0.5))
  const kept = enter(t, b.swap, 0.4)
  const dKept = clamp01((t - b.swap) / 3.2) * (SEQ_LEN - 1)
  const chartO = enter(t, b.gdef - 0.2, 0.6)
  const arrowGlide = move(t, b.ask - 0.3, 1.0, still)
  const arrowY = lerp(COPY_Y1 + 17, 22.8, arrowGlide)
  const firstX = colX(0) + STRIP4.cw / 2
  const farX = colX(FAR) + STRIP4.cw / 2
  const arrowX1 = lerp(LAST_X + 4, farX, arrowGlide)
  // 「换字往后」: the first character's change runs forward, to the right, in the trace's colour
  const fwdO = enter(t, b.swap - 0.2, 0.5)
  const fwdP = easeInOut(clamp01((t - b.swap) / 2.6))
  const arrowX2 = lerp(COPY_X[0] - 4, firstX, arrowGlide)
  const eMult = enter(t, b.mult, 0.5)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <StripFor a={A_READ} o={enter(t, b.ask - 0.2, 0.7) * stripBase} />
          <StripFor a={A_SMALL} o={stripSmall} />
          <StripFor a={A_BIG} o={stripBig} />
          <rect x={STRIP4.x0} y={STRIP4.y0} width={STRIP4.cw * SEQ_LEN} height={STRIP4.rh * N_HIDDEN} fill="none" stroke="var(--border)" strokeWidth={0.15} />
          {/* the first character and 30 steps on: ticks under the strip */}
          <path d={`M${firstX} 17.2V18.4M${farX} 17.2V18.4`} stroke={FG} strokeWidth={0.3} opacity={enter(t, b.firstChar, 0.4)} />
          {/* the signal on its way back: the error's arrow, carried here from chapter three */}
          <Arrow x1={arrowX1} y1={arrowY} x2={arrowX2} y2={arrowY} color={BACK} width={0.6} h={1.8} o={1 - fwdO} />
          <Arrow x1={firstX} y1={arrowY} x2={farX} y2={arrowY} color={KEPT} width={0.6} h={1.8} p={fwdP} o={fwdO} />
        </g>
        {/* the chart */}
        <g opacity={o * chartO}>
          {[-6, -4, -2, 0, 2].map((e) => (
            <path key={e} d={`M${CH.x0} ${f(chY(Math.pow(10, e)))}H${CH.x1}`} stroke={e === 0 ? FAINT : "var(--border)"} strokeWidth={e === 0 ? 0.22 : 0.14} strokeDasharray={e === 0 ? "0.8 0.8" : undefined} />
          ))}
          <path d={`M${CH.x0} ${CH.y0}V${CH.y1}H${CH.x1}`} stroke={MUTED} strokeWidth={0.2} fill="none" />
          {[0, 10, 20, 30, 39].map((d) => (
            <path key={d} d={`M${f(chX(d))} ${CH.y1}v0.8`} stroke={MUTED} strokeWidth={0.2} />
          ))}
          <path d={curveD(A_SMALL.grad, dSmall)} stroke={BACK} strokeWidth={0.55} fill="none" strokeLinejoin="round" opacity={smallO} />
          <path d={curveD(A_BIG.grad, dBig)} stroke={BACK} strokeWidth={0.55} fill="none" strokeLinejoin="round" opacity={bigO} />
          <path d={curveD(A_SMALL.kept, dKept)} stroke={KEPT} strokeWidth={0.5} fill="none" strokeDasharray="1.2 0.8" strokeLinejoin="round" opacity={kept} />
          {/* 隔三十步: a point on the g = 0.9 curve; 三倍多: the end of the g = 1.5 curve (隔 39 步) */}
          <circle cx={chX(FAR)} cy={chY(A_SMALL.grad[FAR])} r={0.9 + 0.5 * pulse(t, b.pct, 1.2)} fill={BACK} opacity={enter(t, b.farSmall + 0.6, 0.3) * smallO} />
          <circle cx={chX(END)} cy={chY(A_BIG.grad[END])} r={0.9 + 0.5 * pulse(t, b.bigFar, 1.2)} fill={BACK} opacity={enter(t, b.bigFar - 0.1, 0.3) * bigO} />
        </g>
        {/* g: a circle grown by the same factor in every direction (dashed: g = 1) */}
        <g opacity={o * enter(t, b.gdef - 0.3, 0.6)}>
          <circle cx={CIRCLE.cx} cy={CIRCLE.cy} r={CIRCLE.R} fill="none" stroke={MUTED} strokeWidth={0.22} strokeDasharray="0.9 0.7" />
          <circle cx={CIRCLE.cx} cy={CIRCLE.cy} r={CIRCLE.R * g} fill="none" stroke={WEIGHT} strokeWidth={0.45} />
          {Array.from({ length: 12 }, (_, k) => {
            const a = (k / 12) * Math.PI * 2
            return <path key={k} d={`M${f(CIRCLE.cx + CIRCLE.R * Math.cos(a))} ${f(CIRCLE.cy + CIRCLE.R * Math.sin(a))}L${f(CIRCLE.cx + CIRCLE.R * g * Math.cos(a))} ${f(CIRCLE.cy + CIRCLE.R * g * Math.sin(a))}`} stroke={WEIGHT} strokeWidth={0.25} />
          })}
        </g>
      </Svg>
      <T x={colX(0)} y={20} size={2.4} anchor="start" color={FG} o={o * enter(t, b.firstChar, 0.4)}>
        第一个字
      </T>
      <T x={colX(FAR)} y={20} size={2.4} anchor="start" color={FG} o={o * enter(t, b.thirty - 0.2, 0.4)}>
        隔 30 步
      </T>
      <T x={50} y={25.2} size={2.6} weight={600} color={BACK} o={o * (enter(t, b.mult, 0.4) * (1 - enter(t, b.thirty - 0.1, 0.3)))}>
        往回传，每走一步，乘一次这一步的变化率
      </T>
      <T x={50} y={25.2} size={2.6} weight={600} color={BACK} o={o * enter(t, b.thirty - 0.1, 0.4) * (1 - enter(t, b.sigWord - 1.2, 0.4))} className="tabular">
        隔 30 步 = 连乘 30 个变化率
      </T>
      <T x={63} y={25.2} size={2.4} weight={600} color={BACK} o={o * enter(t, b.sigWord - 1.2, 0.4)}>
        变化率 = 先乘 W，再逐格乘斜率；连乘的倍数叫回传信号
      </T>
      <T x={25} y={25.2} size={2.6} weight={600} color={FG} o={o * enter(t, b.remain, 0.4) * (1 - eMult)}>
        还剩多少？
      </T>
      {/* the circle's words */}
      <T x={CIRCLE.cx} y={47.6} size={2.6} weight={600} color={WEIGHT} o={o * enter(t, b.gName - 0.4, 0.4)} className="tabular" font="text">
        g = {f(g)}
      </T>
      <T x={CIRCLE.cx} y={27.4} size={2.4} color={MUTED} o={o * enter(t, b.sameFactor - 0.4, 0.4) * (1 - enter(t, b.small, 0.4))}>
        W 把各方向的长度乘 g
      </T>
      <T x={CIRCLE.cx} y={27.4} size={2.4} color={MUTED} o={o * enter(t, b.small, 0.4) * (1 - enter(t, b.big, 0.4))}>
        只看 W，各方向都缩小
      </T>
      <T x={CIRCLE.cx} y={27.4} size={2.4} color={MUTED} o={o * enter(t, b.big, 0.4) * (1 - backTo06)}>
        只看 W，各方向都放大
      </T>
      <T x={CIRCLE.cx} y={27.4} size={2.4} color={MUTED} o={o * backTo06}>
        只看 W，各方向都缩小
      </T>
      <T x={7} y={52.4} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.untrained - 0.2, 0.5)}>
        没训练过的小网络
      </T>
      {/* the chart's axes */}
      {[-6, -4, -2, 0, 2].map((e) => (
        <T key={e} x={CH.x0 - 1} y={chY(Math.pow(10, e))} size={2.4} anchor="end" color={FAINT} o={o * chartO} className="tabular">
          {fTick(Math.pow(10, e))}
        </T>
      ))}
      {[0, 10, 20, 30, 39].map((d) => (
        <T key={d} x={chX(d)} y={CH.y1 + 3} size={2.4} color={FAINT} o={o * chartO} className="tabular">
          {d}
        </T>
      ))}
      <T x={(CH.x0 + CH.x1) / 2} y={CH.y1 + 6.4} size={2.4} color={MUTED} o={o * chartO}>
        隔了几步（灰色虚线：1 倍，和起点一样）
      </T>
      <T x={(CH.x0 + CH.x1) / 2} y={CH.y1 + 9.6} size={2.4} color={FAINT} o={o * chartO}>
        低于 10⁻⁶ 或高于 10³ 的值，画在图的底边或顶边
      </T>
      {/* the readings */}
      <T x={chX(FAR) + 1.4} y={chY(A_SMALL.grad[FAR]) - 2.6} size={3} weight={600} color={BACK} anchor="start" o={o * enter(t, b.pct, 0.4) * smallO * (1 - kept)} className="tabular">
        {fRemain(A_SMALL.grad[FAR])}
      </T>
      <T x={chX(END) - 1.4} y={chY(A_BIG.grad[END]) - 3.2} size={3} weight={600} color={BACK} anchor="end" o={o * during(t, b.bigFar, b.swap - 0.4, 0.4, 0.4)} className="tabular">
        {fRemain(A_BIG.grad[END])}
      </T>
      <T x={chX(FAR) + 1.4} y={chY(A_SMALL.grad[FAR]) + 2.8} size={2.4} color={MUTED} anchor="start" o={o * enter(t, b.farSmall, 0.4) * smallO * (1 - kept)}>
        隔 30 步
      </T>
      <T x={chX(12)} y={chY(10 ** -2.6)} size={2.4} color={BACK} weight={600} anchor="start" o={o * enter(t, b.small, 0.4) * smallO} className="film-halo">
        g = 0.9
      </T>
      <T x={chX(2)} y={chY(10 ** 0.9)} size={2.4} color={BACK} weight={600} anchor="start" o={o * enter(t, b.gBig, 0.4) * bigO} className="film-halo">
        g = 1.5
      </T>
      <T x={chX(2)} y={chY(10 ** -4.0)} size={2.4} anchor="start" color={KEPT} weight={600} o={o * kept} className="film-halo">
        痕迹（g = 0.9）
      </T>
      <T x={chX(2)} y={chY(10 ** -4.0) + 2.8} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.diff, 0.4)} className="film-halo">
        第一个字换掉后，状态的差别
      </T>
      <T x={chX(33)} y={chY(10 ** -1.4)} size={2.8} weight={600} color={FG} o={o * enter(t, b.gone, 0.4)} className="film-halo">
        隔得远，看不出来
      </T>
      <Term x={chX(17)} y={chY(10 ** -4.4)} word="梯度消失" size={3.6} color={FG} o={o * during(t, b.vanishWord, b.big + 0.2, 0.4, 0.4)} scale={lerp(1.15, 1, spring(t, b.vanishWord))} />
      <Term x={chX(17)} y={chY(10 ** -4.4)} word="梯度爆炸" size={3.6} color={FG} o={o * during(t, b.explodeWord, b.swap - 0.3, 0.4, 0.4)} scale={lerp(1.15, 1, spring(t, b.explodeWord))} />
    </>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// chapter five: gates, clipping
function Bars({ x0, y1, vals, w, h, color, o, dx }: { x0: number; y1: number; vals: number[]; w: number; h: number; color: string; o: number; dx: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {vals.map((v, i) => (
        <rect key={i} x={x0 + i * dx} y={y1 - Math.max(0.15, v * h)} width={w} height={Math.max(0.15, v * h)} fill={color} />
      ))}
    </g>
  )
}

function ChapterFive({ t, b }: StageProps) {
  const o = enter(t, b.gate - 0.2, 0.6) * (1 - enter(t, b.lab - 0.3, 0.5))
  if (o <= 0.002) return null
  const usual = [0, 1, 2, 3, 4, 5, 6].map((d) => A_SMALL.grad[d])
  const viaGate = usual.map(() => 1)
  const eUsual = enter(t, b.gate + 0.2, 0.5)
  const eGate = enter(t, b.constant - 0.6, 0.6) // the equal bars: only once the narration names the weight-1 path
  const eGateCircles = enter(t, b.openClose - 0.6, 0.6)
  const eClip = enter(t, b.clip + 0.3, 0.6)
  const cut = easeInOut((t - (b.clipWord - 1.6)) / 1.0)
  const THR_Y = 31
  const BAR_BASE = 48
  return (
    <>
      <Svg>
        <g opacity={o}>
          {/* the usual path: the signal times the same factor at every step */}
          <Bars x0={8} y1={27} vals={usual} w={3.6} h={7.5} color={BACK} o={eUsual} dx={5.6} />
          <path d="M7 27.3H46" stroke={MUTED} strokeWidth={0.2} opacity={eUsual} />
          {/* the path through a gate: the same height all the way */}
          <Bars x0={8} y1={40} vals={viaGate} w={3.6} h={7.5} color={BACK} o={eGate} dx={5.6} />
          <path d="M7 40.3H46" stroke={MUTED} strokeWidth={0.2} opacity={eGate} />
          <g opacity={eGateCircles}>
            {[4.6, 48.6].map((gx) => (
              <g key={gx}>
                <circle cx={gx} cy={36.5} r={1.5} fill="var(--background)" stroke={WEIGHT} strokeWidth={0.35} />
                <path d={`M${gx} 34.6v-2.2`} stroke={WEIGHT} strokeWidth={0.35} />
              </g>
            ))}
          </g>
          {/* clipping: a gradient over the threshold, cut back to it */}
          <g opacity={eClip}>
            <path d={`M56 ${THR_Y}H94`} stroke={MUTED} strokeWidth={0.3} strokeDasharray="1.1 0.8" />
            <rect x={60} y={BAR_BASE - 24} width={4} height={24} fill={BACK} opacity={0.35 * (1 - cut)} />
            <rect x={60} y={BAR_BASE - lerp(24, BAR_BASE - THR_Y, cut)} width={4} height={lerp(24, BAR_BASE - THR_Y, cut)} fill={BACK} />
            <rect x={70} y={BAR_BASE - 8} width={4} height={8} fill={BACK} />
            <rect x={80} y={BAR_BASE - 3} width={4} height={3} fill={BACK} />
            <rect x={90} y={BAR_BASE - 0.8} width={4} height={0.8} fill={BACK} />
            <path d={`M56 ${BAR_BASE}H96`} stroke={MUTED} strokeWidth={0.2} />
          </g>
        </g>
      </Svg>
      <Term x={25} y={9.4} word="门" gloss="用乘法做的开关" size={4.2} o={o * enter(t, b.gateWord, 0.4)} scale={lerp(1.15, 1, spring(t, b.gateWord))} />
      <T x={8} y={30.4} size={2.4} anchor="start" color={MUTED} o={o * eUsual}>
        普通的一步一步：g = 0.9 时的回传信号
      </T>
      <T x={8} y={43.6} size={2.4} anchor="start" color={MUTED} o={o * eGate}>
        单元内权重为 1 的通路，两端是门（示意）
      </T>
      <T x={8} y={48.6} size={2.8} anchor="start" weight={600} color={WEIGHT} o={o * enter(t, b.lstmWord - 0.2, 0.5)} className="tabular">
        长短期记忆（LSTM）· 1997
      </T>
      <T x={8} y={52} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.lstmWord, 0.5)}>
        Hochreiter 和 Schmidhuber
      </T>
      <Term x={75} y={9.4} word="梯度裁剪" gloss="超过阈值，就缩回阈值" size={4.2} o={o * enter(t, b.clipWord, 0.4)} scale={lerp(1.15, 1, spring(t, b.clipWord))} />
      <T x={95} y={29} size={2.4} anchor="end" color={MUTED} o={o * eClip}>
        阈值
      </T>
      <T x={75} y={52.6} size={2.4} color={MUTED} o={o * eClip}>
        示意：四次算出的梯度大小
      </T>
      <T x={75} y={20.5} size={2.8} weight={600} color={FG} o={o * enter(t, b.onlyExplode, 0.4)}>
        只对付爆炸，不管消失
      </T>
    </>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// chapter six: what to do next
const PANEL_Y = { y0: 15, y1: 35 }
const PANELS = [
  { x0: 55, x1: 73, label: "痕迹", color: KEPT },
  { x0: 78, x1: 96, label: "回传信号", color: BACK },
]
const pdX = (p: { x0: number; x1: number }, d: number) => p.x0 + (d / (SEQ_LEN - 1)) * (p.x1 - p.x0)
const pdY = (v: number) => {
  const k = clamp01((Math.log10(Math.max(v, 1e-12)) - LOG.lo) / (LOG.hi - LOG.lo))
  return PANEL_Y.y1 - k * (PANEL_Y.y1 - PANEL_Y.y0)
}
function panelCurve(p: { x0: number; x1: number }, vals: number[]) {
  return vals.map((v, d) => `${d === 0 ? "M" : "L"}${f(pdX(p, d))} ${f(pdY(v))}`).join("")
}

function ChapterSix({ t, b }: StageProps) {
  const o = enter(t, b.lab - 0.2, 0.6)
  if (o <= 0.002) return null
  const fin = enter(t, b.fixedNums - 0.6, 0.6)
  const finalState = enter(t, b.fixedNums, 0.5)
  const GOAL_Y = 36.8
  return (
    <>
      <Svg>
        <g opacity={o * (1 - fin)}>
          {PANELS.map((p, i) => (
            <g key={p.label} opacity={enter(t, b.watch - 0.3, 0.5)}>
              <path d={`M${p.x0} ${PANEL_Y.y0}V${PANEL_Y.y1}H${p.x1}`} stroke={MUTED} strokeWidth={0.2} fill="none" />
              {[-4, -2, 0, 2].map((e) => (
                <path key={e} d={`M${p.x0} ${f(pdY(Math.pow(10, e)))}H${p.x1}`} stroke={e === 0 ? FAINT : "var(--border)"} strokeWidth={e === 0 ? 0.22 : 0.14} strokeDasharray={e === 0 ? "0.8 0.8" : undefined} />
              ))}
              <path d={panelCurve(p, i === 0 ? A_SMALL.kept : A_SMALL.grad)} stroke={p.color} strokeWidth={0.5} fill="none" opacity={enter(t, i === 0 ? b.traceWord : b.backSignal, 0.4)} />
            </g>
          ))}
        </g>
        {/* 40 characters → 16 numbers */}
        <g opacity={o * fin}>
          {Array.from({ length: SEQ_LEN }, (_, i) => (
            <rect key={i} x={58 + (i % 20) * 1.75} y={15.5 + Math.floor(i / 20) * 2.6} width={1.5} height={2.2} fill={FG} opacity={0.5} />
          ))}
          <Arrow x1={75} y1={22} x2={75} y2={26.4} color={FG} width={0.4} h={1.3} o={finalState} />
          <Col x={73.5} y={27} w={3} h={0.9} values={A_READ.states[SEQ_LEN - 1]} o={finalState} />
        </g>
      </Svg>
      <T x={5} y={9} size={2.8} anchor="start" weight={600} o={o * enter(t, b.lab - 0.1, 0.4)}>
        实验：读 {SEQ_LEN} 个字，第一个字还剩多少
      </T>
      {[0, 1].map((row) =>
        CHARS.slice(row * 20, row * 20 + 20).map((c, i) => (
          <T key={`${row}-${i}`} x={6.2 + i * 2.35} y={15.4 + row * 3.8} size={2.4} weight={row === 0 && i === 0 ? 600 : 400} o={o * enter(t, b.labNet, 0.5)}>
            {c}
          </T>
        )),
      )}
      <T x={5} y={25.2} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.dragG, 0.4)}>
        没训练过的小网络；你拖放大倍数 g
      </T>
      <T x={5} y={30.8} size={2.8} anchor="start" weight={600} color={FG} o={o * enter(t, b.guess - 0.1, 0.4)}>
        先押一个结果，再动手
      </T>
      <T x={5} y={GOAL_Y - 0.2} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.g1 - 0.6, 0.4)}>
        三关：
      </T>
      {["让回传信号消失", "让回传信号爆炸", "留住信号：痕迹和回传，两个读数都进区间"].map((g, i) => (
        <T key={g} x={5} y={GOAL_Y + 4.4 + i * 4.6} size={2.8} anchor="start" weight={600} color={FG} o={o * enter(t, [b.g1, b.g2b, b.g3][i] - 0.1, 0.4)}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
            {i + 1}
          </span>
          {g}
        </T>
      ))}
      {PANELS.map((p, i) => (
        <React.Fragment key={p.label}>
          <T x={p.x0} y={PANEL_Y.y0 - 3} size={2.6} anchor="start" color={p.color} weight={600} o={o * enter(t, i === 0 ? b.traceWord : b.backSignal, 0.4) * (1 - fin)}>
            {p.label}
          </T>
          <T x={p.x1} y={pdY(1) - 1.6} size={2.4} anchor="end" color={FAINT} o={o * enter(t, b.watch, 0.4) * (1 - fin)}>
            1 倍
          </T>
        </React.Fragment>
      ))}
      <T x={76} y={PANEL_Y.y1 + 3.4} size={2.4} color={MUTED} o={o * enter(t, b.watch, 0.4) * (1 - fin)}>
        隔了几步（g = 0.9）
      </T>
      <T x={79} y={36} size={2.6} weight={600} color={FG} o={o * finalState} anchor="start">
        {SEQ_LEN} 个字
      </T>
      <T x={79} y={39.6} size={2.6} weight={600} color={FG} o={o * finalState} anchor="start">
        还是这 {N_HIDDEN} 个数
      </T>
      <T x={80} y={48.4} size={2.6} weight={600} color={WEIGHT} o={o * enter(t, b.nextLesson - 0.2, 0.5)}>
        下一节：一个固定大小的向量
      </T>
      <T x={80} y={51.6} size={2.6} weight={600} color={WEIGHT} o={o * enter(t, b.nextLesson - 0.2, 0.5)}>
        装得下一句话吗
      </T>
    </>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
function Stage({ t, b, still }: StageProps) {
  const s = { t, b, still }
  return (
    <>
      <ChapterOne {...s} />
      <ChapterTwo {...s} />
      <ChapterThree {...s} />
      <ChapterFour {...s} />
      <ChapterFive {...s} />
      <ChapterSix {...s} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "循环网络",
  audio,
  timing,
  // the cell copied along the poem, with the error's arrow running back
  poster: timing.beats.backWord + 0.4,
  Stage,
  chapters: CHAPTERS,
}

export default function RnnFilm() {
  return <LessonFilm film={film} />
}

// kept for the tests: reading the first 20 characters at g = 1 gives the strip chapter one draws
export const READ_FIRST_20 = read(NET_READ, POEM1)
