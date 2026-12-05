import * as React from "react"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Scene, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, leave, lerp, pulse, span, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import { REC, ROWS } from "./data"
import script from "./film.json"
import timing from "./timing.json"

const CHAPTERS = chaptersOf(script, timing)

/*
 * Agent 是循环里的模型, 3 min 41 s, six chapters. Two-dimensional, one desk that turns into a ring.
 *
 * The drawing rule is the replay's (src/lab/Replay.tsx): what the model output is drawn solid with a fill, what the
 * program did is dashed. The program itself is a dashed frame. Every quotation, tool name, argument, result and
 * token count on screen comes from the recordings via data.ts (checked in film.test.ts); the two hand-drawn pictures
 * (the earlier rounds left out of an input; the context ceiling) are labelled 示意.
 *
 * 1 模型只会输出文字 — the question in a bubble on the left; the model (solid box) appears and answers with the
 *   real no-tools answer, three lines under it; the order data sits on the right, a dashed line to it is cut
 *   (读不到) → "只有输出文字" → the answer clears for "Agent 能查订单、改文件、跑测试" → a ghost of a bigger model
 *   grows around the model and shrinks back (不用换) → a dashed frame grows out of the model's edges until it
 *   holds the model and the order data: 程序.
 *   Carried by: the model box, which never moves; the program frame grows out of it.
 * 2 工具定义和工具调用 — the question bubble shrinks into a row and the rows of the request slide in above it
 *   (system prompt, three tool definitions; the first opens: 叫什么 / 做什么用 / 要填什么), under the header
 *   "程序发给模型的请求"; Term 工具定义 → a dot carries the request into the model; a card grows out of the model's
 *   bottom edge: the real first tool call (get_order, order_id, DD-20481), solid → Term 工具调用 → the model box says
 *   不执行任何东西 → the program takes the card (a dashed outline), a dashed line runs to the order data, it
 *   pulses → the card flies into the column as a solid row, the result travels back along the program's floor and
 *   lands as a dashed row with the real "coupon_code":"MAN300-40".
 *   Carried by: the question bubble becoming a row; the card becoming a row; the result chip.
 * 3 循环：Agent 的骨架 — the same desk: a call counter (第 n 次调用) ticks 2, 3, 4 with a dot into the model each
 *   time; card 2 (get_coupon, MAN300-40) goes to the order data and back; card 3 (calculate, the real expression)
 *   is labelled 模型写的, a dashed box under it 程序算的 116.622222; call 4 answers: 应退 116.62 元 (held) →
 *   the column folds into a 对话 node, the order data into an 执行工具 node, the model into the top node, and the
 *   dashed arcs between them draw one by one with the narration (调用模型 → 执行工具 → 放回结果 → 再调用模型) while a
 *   dot runs round; 循环, then Term Agent at the centre → the ring slides left and the common saying appears on the
 *   right, with its source in small type.
 *   Carried by: the desk morphing into the ring (every element glides to its node); the ring sliding over.
 * 4 停止条件 — the ring slides back; 什么时候停？; Term 停止条件 → two exits grow from the ring: a solid one from
 *   the model (不再要工具 / 给出回答) and a dashed one from the program (程序叫停 / 最多调用几次) → 最多 2 次调用:
 *   a counter, a dot runs round twice, the second call's card (get_coupon, MAN300-40) appears in the middle and
 *   greys out: 没有执行; the program's exit lights → 任务停在半路.
 *   Carried by: the ring, which stays put through the whole chapter.
 * 5 输入一轮比一轮长 — the ring dissolves; the model node glides right and grows; the 对话 node becomes a block
 *   of input in front of it (这一次输入里的内容); ghost blocks of earlier rounds outside it, 用不上 (示意) → the
 *   ghosts go, the block slides left as call 1 and the real calls stack up: each block is the one before plus two new
 *   parts (模型上一次的输出, solid; 新的工具结果, dashed), heights to scale → the numbers 512, 673, 787, 864 land on
 *   the beats → 一轮比一轮长 → the cached part of each block gets a hatch (来自缓存) → a faint ceiling line (示意).
 *   Carried by: the model box gliding over; the 对话 node becoming the first block.
 * 6 回放时看什么 — the blocks fall back, a mini replay frame scales in: the lesson's title, the three run buttons,
 *   the timeline rows (solid = 模型输出, dashed = 程序) stepping in → solid rows lit, then dashed rows → the buttons
 *   switch: 没有工具 (two rows, the end note), 最多 2 次调用 (six rows, the last one never run) → 同一个模型，同一个
 *   问题 → 造成不同的，是外面的程序：给不给工具，什么时候叫停.
 *   Carried by: a camera-like scale-in of the replay frame; the run buttons switching the rows in place.
 *
 * Every time comes from a beat (b.<name>, plus or minus a fraction of a second): the narration can move.
 */

// ── colours: the replay's rule, plus the course's meanings ──────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FILL = "var(--muted)"
const BG = "var(--background)"
const DATA = trace.data
const BAD = trace.error
const GOOD = trace.good
const DASH = "0.9 0.6"
const MONO = "font-mono"

type B = Record<string, number>
interface Rect {
  x: number
  y: number
  w: number
  h: number
}
const lerpR = (a: Rect, b: Rect, p: number): Rect => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) })
const cx = (r: Rect) => r.x + r.w / 2
const cy = (r: Rect) => r.y + r.h / 2

/** 0 → 1 eased over `dur` from `at`; reduced motion cuts. */
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at ? 1 : 0) : easeInOut((t - at) / dur))

/** A point `u` (0–1) of the way along a polyline. */
function along(pts: [number, number][], u: number): [number, number] {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
  let d = clamp01(u) * seg.reduce((s, x) => s + x, 0)
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, d / seg[i]) : 1
      return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]
    }
    d -= seg[i]
  }
  return pts[pts.length - 1]
}
const poly = (pts: [number, number][]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ")

/** What the model output: solid, with a fill. */
function ModelRect({ r, o = 1, sw = 0.3, rx = 0.8, stroke = FG }: { r: Rect; o?: number; sw?: number; rx?: number; stroke?: string }) {
  if (o <= 0.001) return null
  return <rect x={r.x} y={r.y} width={Math.max(0, r.w)} height={Math.max(0, r.h)} rx={rx} fill={FILL} stroke={stroke} strokeWidth={sw} opacity={o} />
}
/** What the program did: dashed, no fill. */
function ProgRect({ r, o = 1, sw = 0.25, rx = 0.8, stroke = FAINT, fill = "none" }: { r: Rect; o?: number; sw?: number; rx?: number; stroke?: string; fill?: string }) {
  if (o <= 0.001) return null
  return <rect x={r.x} y={r.y} width={Math.max(0, r.w)} height={Math.max(0, r.h)} rx={rx} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={DASH} opacity={o} />
}
/** A small arrowhead at (x, y) pointing along (dx, dy). */
function Head({ x, y, dx, dy, s = 1, color = FAINT, o = 1 }: { x: number; y: number; dx: number; dy: number; s?: number; color?: string; o?: number }) {
  if (o <= 0.001) return null
  const n = Math.hypot(dx, dy) || 1
  const ux = dx / n
  const uy = dy / n
  return <path d={`M${x - ux * s - uy * s * 0.6} ${y - uy * s + ux * s * 0.6} L${x} ${y} L${x - ux * s + uy * s * 0.6} ${y - uy * s - ux * s * 0.6}`} stroke={color} strokeWidth={0.28} opacity={o} />
}
const Dot = ({ p, o = 1, color = FG, r = 0.7 }: { p: [number, number]; o?: number; color?: string; r?: number }) => (o > 0.001 ? <circle cx={p[0]} cy={p[1]} r={r} fill={color} stroke="none" opacity={o} /> : null)

/** The order data the tools read: a little table, on the program's side. */
function OrderData({ r, o, lit = 0 }: { r: Rect; o: number; lit?: number }) {
  if (o <= 0.001) return null
  return (
    <g opacity={o}>
      <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={0.6} fill={BG} stroke={lit > 0.02 ? DATA : FAINT} strokeWidth={0.25 + 0.25 * lit} />
      <path d={`M${r.x} ${r.y + 3.6} H${r.x + r.w}`} stroke={FAINT} strokeWidth={0.2} />
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${r.x + 1.4} ${r.y + 5.6 + i * 1.8} H${r.x + r.w - 1.4 - (i % 2) * 2.5}`} stroke={FAINT} strokeWidth={0.32} />
      ))}
    </g>
  )
}

// ── geometry: the desk (chapters 1–3) ───────────────────────────────────────
const COL = { x: 3.5, w: 40 } // the rows of the request
const ENV: Rect = { x: 2, y: 9.4, w: 43, h: 0 } // the request's dashed outline (height follows the rows)
const ROW0 = 10.4
const GAP = 0.6
const MODEL: Rect = { x: 56, y: 16, w: 18, h: 8 }
const PROG: Rect = { x: 46, y: 8, w: 51, h: 42.5 }
const CARD: Rect = { x: 48, y: 24, w: 34, h: 10.4 }
const ORDER: Rect = { x: 83.5, y: 14.5, w: 11, h: 11 }
const ARROW_Y = 20

// ── geometry: the ring (chapters 3–4) ───────────────────────────────────────
const RING = { x: 60, y: 29, r: 14 }
const deg = (a: number) => (a * Math.PI) / 180
const onRing = (x0: number, a: number, r = RING.r): [number, number] => [x0 + r * Math.cos(deg(a)), RING.y + r * Math.sin(deg(a))]
const arcD = (x0: number, a0: number, a1: number) => {
  const [x1, y1] = onRing(x0, a0)
  const [x2, y2] = onRing(x0, a1)
  return `M${x1} ${y1} A${RING.r} ${RING.r} 0 0 1 ${x2} ${y2}`
}
/** The ring's three arcs, clockwise: 对话 → 模型, 模型 → 执行工具, 执行工具 → 对话. */
const ARCS: [number, number][] = [
  [170, 230],
  [-50, 10],
  [52, 128],
]
const modelNode = (x0: number): Rect => ({ x: x0 - 8, y: 11.5, w: 16, h: 7 })
const execNode = (x0: number): Rect => ({ x: x0 + 12.12 - 7, y: 32.8, w: 14, h: 6.4 })
const talkNode = (x0: number): Rect => ({ x: x0 - 12.12 - 7, y: 32.8, w: 14, h: 6.4 })

// ── the rows of the request (chapters 1–3) ──────────────────────────────────
interface Line {
  dy: number
  x: number
  node: React.ReactNode
  size?: number
  color?: string
  weight?: 400 | 500 | 600
  mono?: boolean
  anchor?: "start" | "end"
  o?: number
}
interface Row {
  key: string
  kind: "model" | "program"
  h: number
  /** 0 → 1 as the row makes room for itself. */
  grow: number
  o: number
  lines: Line[]
  lit?: number
}

const tag = (text: string, x = COL.x + 1.5, dy = 1.7): Line => ({ dy, x, node: text, size: 2.4, color: MUTED })
const shortTask = `${REC.task[0].slice(0, 15)}…`

function rowsAt(t: number, b: B, still: boolean): Row[] {
  const g = (at: number, dur = 0.5) => move(t, at, dur, still)
  const rows: Row[] = []
  const c1 = REC.calls[0]
  const c2 = REC.calls[1]
  const c3 = REC.calls[2]

  rows.push({ key: "sys", kind: "program", h: 3.4, grow: g(b.defs + 0.2), o: enter(t, b.defs + 0.4), lines: [tag("系统提示"), { dy: 1.7, x: 15.5, node: `${REC.system.slice(0, 9)}…`, size: 2.4 }] })

  const open = g(b.defName - 0.3, 0.5) * (1 - g(b.again + 0.1, 0.6))
  const fold = g(b.again + 0.1, 0.6)
  REC.tools.forEach((tool, i) => {
    const at = b.attach + 0.1 + i * 0.3
    const lines: Line[] = []
    if (i === 0) {
      lines.push(tag("工具定义"), { dy: 1.7, x: 15.5, node: tool.name, size: 2.4, mono: true, weight: 600, o: clamp01(1 - fold * 2) }, { dy: 1.7, x: 15.5, node: `共 ${REC.tools.length} 段`, size: 2.4, o: clamp01(fold * 2 - 1) })
      const label = (text: string, at2: number, dy: number): Line => ({ dy, x: COL.x + COL.w - 1.2, node: text, size: 2.4, weight: 500, anchor: "end", color: pulse(t, at2, 1.2) > 0.05 ? DATA : FG, o: enter(t, at2 - 0.1) * clamp01((open - 0.6) / 0.4) })
      lines.push(label("叫什么", b.defName, 1.7))
      lines.push({ dy: 5.0, x: COL.x + 1.5, node: `${tool.use}…`, size: 2.4, o: enter(t, b.defUse - 0.2) * clamp01((open - 0.6) / 0.4) }, label("做什么用", b.defUse, 5.0))
      lines.push(
        {
          dy: 8.2,
          x: COL.x + 1.5,
          node: (
            <>
              <span className={MONO}>{tool.param}</span>：{tool.paramUse}…
            </>
          ),
          size: 2.4,
          o: enter(t, b.defArgs - 0.2) * clamp01((open - 0.6) / 0.4),
        },
        label("要填什么", b.defArgs, 8.2),
      )
    } else lines.push(tag("工具定义"), { dy: 1.7, x: 15.5, node: tool.name, size: 2.4, mono: true })
    rows.push({ key: `def${i}`, kind: "program", h: i === 0 ? lerp(3.4, 10, open) : 3.4 * (1 - fold), grow: g(at), o: enter(t, at + 0.15) * (i === 0 ? 1 : clamp01(1 - fold * 2.5)), lines })
  })

  // the question: the chat bubble of chapter 1, a row from chapter 2 on
  const s = g(b.defs + 0.1, 0.7)
  rows.push({
    key: "q",
    kind: "program",
    h: lerp(9.4, 3.4, s),
    grow: 1,
    o: enter(t, b.ask - 0.1),
    lines: [
      { dy: 3.4, x: COL.x + 2, node: REC.task[0], size: 2.6, o: 1 - s },
      { dy: 6.8, x: COL.x + 2, node: REC.task[1], size: 2.6, o: 1 - s },
      { ...tag("问题"), o: s },
      { dy: 1.7, x: 11.5, node: shortTask, size: 2.4, o: s },
    ],
  })

  const out = (k: number, at: number, tool: string) =>
    rows.push({ key: `out${k}`, kind: "model", h: 3.4, grow: g(at), o: enter(t, at + 0.2), lines: [tag("模型输出"), { dy: 1.7, x: 15.5, node: <>调用 <span className={MONO}>{tool}</span></>, size: 2.4 }] })
  const res = (k: number, at: number, until: number, tool: string, text: React.ReactNode, mono: boolean) => {
    const opened = g(at - 0.1, 0.4) * (1 - g(until, 0.5))
    rows.push({
      key: `res${k}`,
      kind: "program",
      h: lerp(3.4, 6.4, opened),
      grow: g(at),
      o: enter(t, at + 0.2),
      lines: [tag("工具结果"), { dy: 1.7, x: 15.5, node: tool, size: 2.4, mono: true, color: MUTED }, { dy: 4.9, x: COL.x + 1.5, node: text, size: 2.4, mono, o: clamp01((opened - 0.6) / 0.4) }],
    })
  }
  // shown as recorded, never pointed at: where call 2's coupon code came from is the lesson's prediction
  out(1, b.result + 0.3, c1.tool)
  res(1, b.putBack - 0.9, b.tool2 + 0.6, c1.tool, c1.result, true)
  out(2, b.back2, c2.tool)
  res(2, b.back2 + 0.7, b.calculator, c2.tool, c2.result, false)
  out(3, b.fourth, c3.tool)
  res(3, b.fourth + 0.5, b.loop + 10, c3.tool, c3.result, true)
  return rows
}

/** Where each row sits now. */
function layout(rows: Row[]) {
  let y = ROW0
  const at: Record<string, Rect> = {}
  for (const r of rows) {
    const h = r.h * r.grow
    at[r.key] = { x: COL.x, y, w: COL.w, h }
    y += h + GAP * r.grow * clamp01(r.h / 1.5)
  }
  return { at, bottom: y - GAP }
}

// ── the card: one tool call the model output ────────────────────────────────
interface CardText {
  name: string
  arg: string
  value: string
  /** Annotations on the right of the first and third line. */
  right1?: { text: string; o: number }
  right3?: { text: string; o: number }
  valueO?: number
}
function Card({ r, o, c, grab = 0, grey = 0, tag = true }: { r: Rect; o: number; c: CardText; grab?: number; grey?: number; tag?: boolean }) {
  if (o <= 0.001) return null
  const k = clamp01(r.h / CARD.h)
  const tx = r.x + 2
  return (
    <>
      <Svg>
        <ModelRect r={r} o={o * (1 - 0.55 * grey)} />
        <ProgRect r={{ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }} o={grab * o} stroke={FG} sw={0.3} rx={1.2} />
      </Svg>
      <T x={tx} y={r.y + 2.4} size={2.6} anchor="start" weight={600} className={MONO} o={o * k * (1 - 0.7 * grey)}>
        {c.name}
      </T>
      <T x={tx} y={r.y + 5.6} size={2.4} anchor="start" color={MUTED} className={MONO} o={o * k * (1 - 0.8 * grey)}>
        {c.arg}
      </T>
      <T x={r.x + r.w - 2} y={r.y + 5.6} size={2.4} anchor="end" color={MUTED} o={tag ? o * k * (1 - grey) : 0}>
        模型输出
      </T>
      <T x={tx} y={r.y + 8.6} size={2.6} anchor="start" className={MONO} o={o * k * (c.valueO ?? 1) * (1 - 0.8 * grey)}>
        {c.value}
      </T>
      {c.right1 && (
        <T x={r.x + r.w - 2} y={r.y + 2.4} size={2.4} anchor="end" weight={500} color={DATA} o={o * c.right1.o}>
          {c.right1.text}
        </T>
      )}
      {c.right3 && (
        <T x={r.x + r.w - 2} y={r.y + 8.6} size={2.4} anchor="end" weight={500} color={DATA} o={o * c.right3.o}>
          {c.right3.text}
        </T>
      )}
    </>
  )
}

/** A card growing out of the model's bottom edge, then flying into its row of the column. */
function cardRect(t: number, from: number, flyAt: number, to: Rect | undefined, still: boolean): Rect {
  const grow = still ? (t >= from ? 1 : 0) : clamp01(spring(t, from, { freq: 1.6, damp: 0.7 }))
  const r = { ...CARD, h: CARD.h * grow }
  if (!to || t < flyAt) return r
  return lerpR(r, to, move(t, flyAt, 0.6, still))
}

// ── chapters 1–3: the desk ──────────────────────────────────────────────────
function Desk({ t, b, still }: StageProps) {
  const morph = move(t, b.loop - 0.75, 0.9, still) // the desk folds into the ring
  if (t > b.loop + 1.5) return null
  const keep = 1 - morph
  const rows = rowsAt(t, b, still)
  const { at, bottom } = layout(rows)
  const c1 = REC.calls[0]
  const c2 = REC.calls[1]
  const c3 = REC.calls[2]

  // calls: when the request goes into the model
  const calls = [b.call, b.second, b.third, b.fourth]
  const callNo = calls.filter((c) => t >= c - 0.05).length
  const env: Rect = { ...ENV, h: bottom - ENV.y + 1 }
  const envO = enter(t, b.defs + 0.3) * keep
  const envLit = Math.max(0, ...calls.map((c) => pulse(t, c - 0.1, 1.0)))
  const arrowO = enter(t, b.chat + 0.4) * keep

  // cards
  const card1 = cardRect(t, b.fixed, b.result, at.out1, still)
  const card2 = cardRect(t, b.tool2 - 0.1, b.back2 - 0.1, at.out2, still)
  const card3 = cardRect(t, b.calculator - 0.1, b.fourth - 0.1, at.out3, still)
  const answer = cardRect(t, b.noTool - 0.1, Infinity, undefined, still)
  const fly1 = move(t, b.result, 0.6, still)
  const fly2 = move(t, b.back2 - 0.1, 0.6, still)
  const fly3 = move(t, b.fourth - 0.1, 0.6, still)

  // the program runs a tool on the order data, and puts the result back
  const toOrder: [number, number][] = [
    [CARD.x + CARD.w + 0.6, CARD.y + 3],
    [ORDER.x - 0.4, cy(ORDER)],
  ]
  const back = (row: Rect | undefined): [number, number][] => [
    [cx(ORDER), ORDER.y + ORDER.h + 0.4],
    [cx(ORDER), 47.5],
    [47.5, 47.5],
    [COL.x + COL.w + 0.4, row ? row.y + 1.7 : 40],
  ]
  const run1 = b.runs + 0.2
  const run2 = b.exec2
  const ret1 = b.result + 0.6
  const ret2 = b.back2 + 0.1

  // the order data, out of the model's reach in chapter 1
  const orderLit = Math.max(pulse(t, run1 + 0.6, 1), pulse(t, run2 + 0.6, 1))
  const cut = span(t, b.db - 0.3, b.agent - 0.1)

  // texts under the card
  const term2 = span(t, b.callWord - 0.1, b.program - 0.2)
  const wrote = span(t, b.wrote - 0.1, b.program - 0.2)
  const byModel = span(t, b.byModel - 0.1, b.fourth - 0.3)
  const calc = span(t, b.byProg - 0.15, b.fourth + 0.2)
  const calcBox: Rect = { x: 48, y: 39.2, w: 34, h: 5 }
  const calcFly = move(t, b.fourth + 0.2, 0.5, still)
  const calcR = lerpR(calcBox, at.res3 ?? calcBox, calcFly)

  return (
    <Scene o={keep}>
      <Svg>
        {/* the request's outline and its rows */}
        <ProgRect r={env} o={envO} stroke={envLit > 0.05 ? FG : FAINT} sw={0.25 + 0.15 * envLit} rx={1} />
        {rows.map((r) => {
          const box = at[r.key]
          if (r.grow <= 0.001 || r.o <= 0.001) return null
          return r.kind === "model" ? <ModelRect key={r.key} r={box} o={r.o} sw={0.25} rx={0.5} /> : <ProgRect key={r.key} r={box} o={r.o} rx={0.5} />
        })}
        {/* the request goes into the model */}
        <g opacity={arrowO}>
          <path d={`M${COL.x + COL.w + 1.8} ${ARROW_Y} H${MODEL.x - 0.6}`} stroke={FAINT} strokeWidth={0.25} strokeDasharray={DASH} />
          <Head x={MODEL.x - 0.6} y={ARROW_Y} dx={1} dy={0} />
        </g>
        {!still &&
          [b.chat + 0.6, ...calls].map((c, i) => (
            <Dot key={i} p={[lerp(COL.x + COL.w + 1.8, MODEL.x - 0.8, easeInOut((t - c) / 0.7)), ARROW_Y]} o={span(t, c, c + 0.7, 0.1, 0.15) * keep} />
          ))}
        {/* the order data and the cut line of chapter 1 */}
        <OrderData r={ORDER} o={enter(t, b.db - 0.4) * keep} lit={orderLit} />
        <g opacity={cut}>
          <path d={`M${MODEL.x + MODEL.w + 0.6} ${ARROW_Y} H${ORDER.x - 4.6} M${ORDER.x - 2.6} ${ARROW_Y} H${ORDER.x - 0.6}`} stroke={FAINT} strokeWidth={0.25} strokeDasharray={DASH} />
          <path d={`M${ORDER.x - 4.4} ${ARROW_Y - 1.2} l2 2.4 M${ORDER.x - 2.4} ${ARROW_Y - 1.2} l-2 2.4`} stroke={BAD} strokeWidth={0.35} />
        </g>
        {/* running a tool: card → order data → back to the column */}
        {[
          { at: run1, back: ret1, row: at.res1, until: b.putBack },
          { at: run2, back: ret2, row: at.res2, until: b.back2 + 0.9 },
        ].map((r, i) => (
          <g key={i}>
            <Draw2 d={poly(toOrder)} p={move(t, r.at, 0.5, still)} o={span(t, r.at, r.back + 0.4) * keep} />
            {!still && <Dot p={along(toOrder, easeInOut((t - r.at - 0.1) / 0.5))} o={span(t, r.at + 0.1, r.at + 0.6, 0.1, 0.1) * keep} color={FAINT} />}
            <Draw2 d={poly(back(r.row))} p={move(t, r.back, 0.9, still)} o={span(t, r.back, r.until + 0.3) * keep} />
            {!still && <ProgChip p={along(back(r.row), easeInOut((t - r.back) / 0.9))} o={span(t, r.back, r.back + 0.9, 0.15, 0.15) * keep} />}
          </g>
        ))}
        {/* the program computes: the calculator's result */}
        <ProgRect r={calcR} o={calc * keep} stroke={FG} />
      </Svg>

      {/* request header and rows' text */}
      <T x={ENV.x} y={7.6} size={2.4} anchor="start" color={MUTED} o={envO}>
        程序发给模型的请求
      </T>
      <T x={COL.x} y={ROW0 - 1.9} size={2.4} anchor="start" color={MUTED} o={span(t, b.ask, b.defs + 0.1)}>
        问题
      </T>
      {rows.map((r) => {
        const box = at[r.key]
        if (r.grow <= 0.3 || r.o <= 0.001) return null
        return r.lines.map((l, i) => (
          <T key={`${r.key}${i}`} x={l.x} y={box.y + l.dy * (box.h / Math.max(r.h, 0.01))} size={l.size} anchor={l.anchor ?? "start"} color={l.color} weight={l.weight} className={l.mono ? MONO : undefined} o={r.o * (l.o ?? 1) * clamp01((r.grow - 0.3) / 0.7)}>
            {l.node}
          </T>
        ))
      })}

      {/* the counter */}
      <T x={PROG.x + PROG.w - 1.5} y={10.8} size={2.6} anchor="end" color={MUTED} o={enter(t, b.call) * keep} className="tabular">
        第{" "}
        <span style={{ color: FG, fontWeight: 600, display: "inline-block", transform: `scale(${1 + 0.35 * Math.max(0, ...calls.map((c) => pulse(t, c - 0.05, 0.5)))})` }}>{Math.max(1, callNo)}</span> 次调用
      </T>

      {/* chapter 1: the answer without tools */}
      <ChatAnswer t={t} b={b} still={still} />
      <T x={ORDER.x + ORDER.w / 2} y={ORDER.y + 1.85} size={2.4} weight={500} o={enter(t, b.db - 0.3) * keep}>
        订单
      </T>
      <T x={78.6} y={ARROW_Y - 3.6} size={2.4} weight={600} color={BAD} o={span(t, b.db, b.agent - 0.1)}>
        读不到
      </T>

      {/* chapter 2: the first tool call */}
      <Card
        r={card1}
        o={enter(t, b.fixed - 0.05, 0.2) * (1 - (fly1 > 0.85 ? (fly1 - 0.85) / 0.15 : 0))}
        grab={span(t, b.runs - 0.3, b.result, 0.3, 0.3) * (1 - fly1)}
        c={{
          name: c1.tool,
          arg: c1.arg,
          value: c1.value,
          right1: { text: "查订单的工具", o: span(t, b.want - 0.1, b.term) * (1 - fly1) },
          right3: { text: "订单号", o: span(t, b.orderNo - 0.1, b.term) * (1 - fly1) },
        }}
      />
      <Term x={65} y={40.4} word="工具定义" gloss="叫什么 · 做什么用 · 要填什么" o={span(t, b.defWord - 0.1, b.call - 0.2)} />
      <Term x={65} y={42.4} word="工具调用" gloss="按约定的格式输出一段文字" o={term2} />
      <T x={cx(CARD)} y={CARD.y + CARD.h + 3} size={2.4} weight={500} o={wrote}>
        只是写下：要用哪个工具，填什么
      </T>

      {/* chapter 3: the coupon, the calculator, the answer */}
      <Card r={card2} o={enter(t, b.tool2 - 0.15, 0.2) * (1 - (fly2 > 0.85 ? (fly2 - 0.85) / 0.15 : 0))} grab={span(t, b.exec2 - 0.3, b.back2, 0.3, 0.3) * (1 - fly2)} c={{ name: c2.tool, arg: c2.arg, value: c2.value }} />
      <Card
        r={card3}
        o={enter(t, b.calculator - 0.15, 0.2) * (1 - (fly3 > 0.85 ? (fly3 - 0.85) / 0.15 : 0))}
        c={{ name: c3.tool, arg: c3.arg, value: c3.value, valueO: enter(t, b.expr - 0.1), right3: { text: "", o: 0 } }}
      />
      <T x={cx(CARD)} y={CARD.y + CARD.h + 2.3} size={2.4} weight={600} o={byModel * (1 - fly3)}>
        算式是模型写的
      </T>
      <T x={calcR.x + 1.5} y={cy(calcR)} size={2.4} anchor="start" weight={600} o={calc * keep * (1 - calcFly)}>
        程序算的
      </T>
      <T x={calcR.x + calcR.w - 1.5} y={cy(calcR)} size={2.6} anchor="end" className={MONO} o={calc * keep * (1 - calcFly)}>
        {REC.calcResult}
      </T>
      <AnswerCard t={t} b={b} r={answer} o={enter(t, b.noTool - 0.15, 0.2) * keep} />
    </Scene>
  )
}

/** A dashed path that draws itself (Draw with the program's dash would fight the dash offset: draw a mask instead). */
function Draw2({ d, p, o }: { d: string; p: number; o: number }) {
  const id = React.useId()
  if (o <= 0.001 || p <= 0.001) return null
  return (
    <g opacity={o}>
      <mask id={id}>
        <path d={d} pathLength={1} stroke="white" strokeWidth={2} strokeDasharray="1 1" strokeDashoffset={1 - clamp01(p)} fill="none" />
      </mask>
      <path d={d} stroke={FAINT} strokeWidth={0.25} strokeDasharray={DASH} mask={`url(#${id})`} />
    </g>
  )
}
const ProgChip = ({ p, o }: { p: [number, number]; o: number }) => <ProgRect r={{ x: p[0] - 1.6, y: p[1] - 1.2, w: 3.2, h: 2.4 }} o={o} stroke={FG} fill={BG} rx={0.4} />

/** Chapter 1: what the model says with no tools — the real answer — then the Agent question and the ghost of a bigger model. */
function ChatAnswer({ t, b, still }: StageProps) {
  const grow = still ? (t >= b.cannot ? 1 : 0) : clamp01(spring(t, b.cannot, { freq: 1.6, damp: 0.7 }))
  const o = enter(t, b.cannot - 0.05, 0.2) * leave(t, b.agent - 0.2, 0.4)
  const box: Rect = { x: 50, y: 24, w: 30, h: 13.4 * grow }
  const ghost = span(t, b.better - 0.1, b.no + 0.5) * (1 - move(t, b.no, 0.6, still))
  const gs = lerp(1, 1.6, move(t, b.better - 0.1, 0.7, still) * (1 - move(t, b.no, 0.6, still)))
  return (
    <>
      <Svg>
        <ModelRect r={box} o={o} />
        {/* a model, so a solid outline like every model on this stage (dashed is what the program does) */}
        <ModelRect r={{ x: cx(MODEL) - (MODEL.w * gs) / 2, y: cy(MODEL) - (MODEL.h * gs) / 2, w: MODEL.w * gs, h: MODEL.h * gs }} o={ghost * 0.45} stroke={MUTED} sw={0.22} rx={1.2} />
      </Svg>
      <T x={box.x + 1.6} y={box.y + 2.2} size={2.4} anchor="start" color={MUTED} o={o * grow}>
        模型输出
      </T>
      {REC.noTools.answer.map((l, i) => (
        <T key={i} x={box.x + 1.6} y={box.y + 5.4 + i * 3.1} size={2.4} anchor="start" o={o * grow}>
          {l}
        </T>
      ))}
      <T x={cx(box)} y={box.y + 13.4 + 2.4} size={2.4} color={MUTED} o={o}>
        真实记录 · 没有工具
      </T>
      <T x={65} y={44.6} size={3} weight={600} o={span(t, b.textOnly - 0.1, b.agent - 0.2)}>
        只有输出文字
      </T>
      <T x={65} y={34} size={2.8} weight={500} o={span(t, b.agentWord - 0.1, b.no - 0.2)}>
        Agent 能查订单、改文件、跑测试
      </T>
      <T x={65} y={12.2} size={2.6} color={MUTED} o={ghost}>
        更厉害的模型？
      </T>
      <T x={65} y={31} size={3.2} weight={600} o={span(t, b.no - 0.05, b.unchanged - 0.2)}>
        不一定要换
      </T>
      <T x={65} y={31} size={3} weight={600} o={span(t, b.unchanged - 0.1, b.defs - 0.1)}>
        这节课：同一个模型
      </T>
    </>
  )
}

/** Chapter 3's last call: the model answers. */
function AnswerCard({ t, b, r, o }: { t: number; b: B; r: Rect; o: number }) {
  if (o <= 0.001) return null
  const k = clamp01(r.h / CARD.h)
  const land = t >= b.amount ? spring(t, b.amount) : 0
  return (
    <>
      <Svg>
        <ModelRect r={r} o={o} />
      </Svg>
      <T x={r.x + 2} y={r.y + 2.4} size={2.4} anchor="start" color={MUTED} o={o * k}>
        模型输出
      </T>
      <T x={r.x + 2} y={r.y + 6.6} size={3} anchor="start" o={o * k}>
        {REC.answer.lead.trim()}
        <span className="tabular" style={{ display: "inline-block", marginLeft: "0.3em", fontWeight: 600, fontSize: `${lerp(1, 1.3, land)}em`, transformOrigin: "left center" }}>
          {REC.answer.amount}
        </span>
      </T>
      <T x={cx(r)} y={CARD.y + CARD.h + 2.6} size={2.4} weight={600} o={o * span(t, b.noTool - 0.1, b.loop - 0.8)}>
        不再要工具
      </T>
    </>
  )
}

// ── the model box: one box from the first second to chapter 5 ───────────────
function ModelBox({ t, b, still }: StageProps) {
  const morph = move(t, b.loop - 0.75, 0.9, still)
  const toCh5 = move(t, b.once - 0.2, 1.0, still)
  const x0 = ringX(t, b, still)
  const ring = modelNode(x0)
  const big: Rect = { x: 74, y: 12, w: 20, h: 10 }
  const r = lerpR(lerpR(MODEL, ring, morph), big, toCh5)
  const o = enter(t, b.chat - 0.1, 0.4) * leave(t, b.real - 0.2, 0.5)
  if (o <= 0.001) return null
  const pop = t < b.chat + 1 ? lerp(0.85, 1, clamp01(spring(t, b.chat - 0.1))) : 1
  const lit = Math.max(pulse(t, b.textOnly - 0.1, 1.2), pulse(t, b.unchanged - 0.1, 1.2), pulse(t, b.lm - 0.1, 1.4), pulse(t, b.thisInput - 0.1, 1.4))
  const rr = { x: cx(r) - (r.w * pop) / 2, y: cy(r) - (r.h * pop) / 2, w: r.w * pop, h: r.h * pop }
  const never = span(t, b.never - 0.1, b.program - 0.2)
  return (
    <>
      <Svg>
        <ModelRect r={rr} o={o} sw={0.32 + 0.25 * lit} />
      </Svg>
      <T x={cx(rr)} y={cy(rr) - 1.6 * never} size={3.2} weight={600} o={o}>
        模型
      </T>
      <T x={cx(rr)} y={cy(rr) + 2} size={2.4} weight={600} color={BAD} o={o * never}>
        不执行任何东西
      </T>
    </>
  )
}

// ── the program frame: grows out of the model in chapter 1, wraps the ring in 3–4 ──
function ringX(t: number, b: B, still: boolean) {
  const left = move(t, b.saying - 0.3, 0.9, still) * (1 - move(t, b.stop - 0.2, 0.9, still))
  return lerp(RING.x, 30, left)
}
function ringFrame(x0: number, labels: number): Rect {
  const l = lerp(22, 29, labels)
  return { x: x0 - l, y: 7.6, w: l + 20.5, h: 43.4 }
}
function ProgramFrame({ t, b, still }: StageProps) {
  const grow = move(t, b.programWord - 0.1, 0.9, still)
  const morph = move(t, b.loop - 0.75, 0.9, still)
  const x0 = ringX(t, b, still)
  const labels = 1 - move(t, b.saying - 0.3, 0.6, still) * (1 - move(t, b.stop - 0.2, 0.6, still))
  const r = lerpR(lerpR(MODEL, PROG, grow), ringFrame(x0, labels), morph)
  const o = enter(t, b.programWord - 0.1, 0.3) * leave(t, b.once - 0.3, 0.5)
  if (o <= 0.001) return null
  const lit = Math.max(pulse(t, b.programWord, 1.2), pulse(t, b.byProgram - 0.1, 1.2), pulse(t, b.programStops - 0.1, 1.2))
  return (
    <>
      <Svg>
        <ProgRect r={r} o={o} stroke={lit > 0.05 ? FG : MUTED} sw={0.3 + 0.2 * lit} rx={1.4} />
      </Svg>
      <T x={r.x + 1.5} y={r.y + 2.8} size={2.6} anchor="start" weight={600} o={o * clamp01((grow - 0.6) / 0.4)}>
        程序
      </T>
    </>
  )
}

// ── chapters 3–4: the ring ──────────────────────────────────────────────────
function Ring({ t, b, still }: StageProps) {
  const morph = move(t, b.loop - 0.75, 0.9, still)
  const o = morph * leave(t, b.once - 0.3, 0.5)
  if (o <= 0.001) return null
  const x0 = ringX(t, b, still)
  const labelsO = 1 - move(t, b.saying - 0.3, 0.5, still)
  const ex = execNode(x0)
  const tk = talkNode(x0)
  const ch4 = t >= b.stop - 0.5

  // the four steps of the narration draw the arcs; afterwards a dot keeps running round in the background
  const steps = [b.l1, b.l2, b.l3, b.l4]
  const arcP = (i: number) => (ch4 ? 1 : move(t, steps[i] - 0.1, 0.8, still))
  const runner = (() => {
    if (still) return null
    const legs: { at: number; arc: number; dur: number }[] = [
      { at: b.l1, arc: 0, dur: 0.9 },
      { at: b.l2, arc: 1, dur: 0.9 },
      { at: b.l3, arc: 2, dur: 0.9 },
      { at: b.l4, arc: 0, dur: 0.9 },
    ]
    // the limited run: twice round, stopped at the second call's tool call
    const r0 = b.rerun + 0.05
    const leg = (b.asked - r0) / 4
    legs.push({ at: r0, arc: 0, dur: leg * 0.9 }, { at: r0 + leg, arc: 1, dur: leg * 0.9 }, { at: r0 + 2 * leg, arc: 2, dur: leg * 0.9 }, { at: r0 + 3 * leg, arc: 0, dur: leg * 0.9 })
    const now = legs.find((l) => t >= l.at && t <= l.at + l.dur)
    if (!now) return null
    const [a0, a1] = ARCS[now.arc]
    return onRing(x0, lerp(a0, a1, easeInOut((t - now.at) / now.dur)))
  })()
  const loopLit = Math.max(pulse(t, b.loopWord - 0.1, 1.2), pulse(t, b.inLoop - 0.1, 1.2))
  const feedLit = pulse(t, b.feedback - 0.1, 1.4)

  // chapter 4
  const exit1 = move(t, b.modelStops - 0.1, 0.7, still)
  const exit2 = move(t, b.programStops - 0.1, 0.7, still)
  const r0 = b.rerun + 0.05
  const leg = (b.asked - r0) / 4
  const limitO = span(t, b.two - 0.1, b.once - 0.3)
  const count = t < r0 + leg * 0.9 ? 0 : t < r0 + leg * 3.9 ? 1 : 2
  const halted = enter(t, b.halted - 0.05, 0.4)
  const limitCard: Rect = { x: x0 - 9.5, y: 21.4, w: 19, h: 10.4 }
  const cardO = enter(t, b.asked - 0.1, 0.25) * leave(t, b.once - 0.3, 0.5)
  const execLit = Math.max(pulse(t, b.l2, 1.2), pulse(t, r0 + leg * 1.6, 0.8))
  const miniO = span(t, b.l2, b.stop - 0.2) * labelsO
  const mini: [number, number] = [x0 + 13.6, 22.8]

  return (
    <Scene o={o}>
      <Svg>
        {ARCS.map(([a0, a1], i) => {
          const [x2, y2] = onRing(x0, a1)
          const d = deg(a1)
          const lit = Math.max(loopLit, i === 2 ? feedLit : 0)
          return (
            <g key={i} opacity={arcP(i) > 0.001 ? 1 : 0}>
              <Draw2 d={arcD(x0, a0, a1)} p={arcP(i)} o={1} />
              {lit > 0.05 && <path d={arcD(x0, a0, a1)} stroke={FG} strokeWidth={0.3} opacity={lit} />}
              <Head x={x2} y={y2} dx={-Math.sin(d)} dy={Math.cos(d)} o={clamp01((arcP(i) - 0.85) / 0.15)} color={lit > 0.05 ? FG : FAINT} />
            </g>
          )
        })}
        <ProgRect r={ex} o={1} stroke={execLit > 0.05 ? DATA : FAINT} sw={0.25 + 0.2 * execLit} fill={BG} />
        <ProgRect r={tk} o={1} stroke={feedLit > 0.05 ? FG : FAINT} fill={BG} />
        {runner && <Dot p={runner} />}
        <ModelRect r={{ x: mini[0] - 5.8, y: mini[1] - 2.2, w: 11.6, h: 4.4 }} o={miniO} sw={0.25} rx={0.5} />
        {/* exits */}
        <g opacity={exit1 > 0.001 ? 1 : 0}>
          <path d={`M${x0 + 8.4} 15 H${lerp(x0 + 8.4, 97, exit1)}`} stroke={GOOD} strokeWidth={0.35} />
          <Head x={lerp(x0 + 8.4, 97, exit1)} y={15} dx={1} dy={0} color={GOOD} />
        </g>
        <g opacity={exit2 > 0.001 ? 1 : 0}>
          <path d={`M${ex.x + ex.w + 0.4} 36 H${lerp(ex.x + ex.w + 0.4, 97, exit2)}`} stroke={BAD} strokeWidth={0.35 + 0.2 * halted * limitO} strokeDasharray={DASH} />
          <Head x={lerp(ex.x + ex.w + 0.4, 97, exit2)} y={36} dx={1} dy={0} color={BAD} />
        </g>
      </Svg>
      <T x={cx(ex)} y={cy(ex)} size={2.4} weight={500}>
        执行工具
      </T>
      <T x={cx(tk)} y={cy(tk)} size={2.4} weight={500}>
        对话
      </T>
      <T x={mini[0]} y={mini[1]} size={2.4} o={miniO}>
        工具调用
      </T>
      {/* the steps, as the narration names them */}
      <T x={x0 - 14.6} y={22} size={2.6} anchor="end" weight={500} o={labelsO * (ch4 ? 0 : enter(t, b.l1)) * (1 - enter(t, b.l4 - 0.1, 0.25))}>
        调用模型
      </T>
      <T x={x0 - 14.6} y={22} size={2.6} anchor="end" weight={500} o={labelsO * (ch4 ? 0 : enter(t, b.l4 - 0.1))}>
        再调用模型
      </T>
      <T x={x0} y={46.6} size={2.6} weight={500} o={labelsO * (ch4 ? 0 : enter(t, b.l3))}>
        放回结果
      </T>
      <T x={x0} y={26.2} size={3.4} weight={600} o={span(t, b.loopWord - 0.1, b.loopAgent - 0.3)}>
        循环
      </T>
      <Term x={x0} y={24.6} word="Agent" gloss="循环里的模型" o={span(t, b.loopAgent - 0.1, b.stop - 0.2)} />

      {/* chapter 4 */}
      <T x={x0} y={26.2} size={3.2} weight={600} o={span(t, b.when - 0.1, b.stopWord - 0.3)}>
        什么时候停？
      </T>
      <Term x={x0} y={24.6} word="停止条件" gloss="有两种情况" o={span(t, b.stopWord - 0.1, b.two - 0.3)} />
      <T x={89} y={11.6} size={2.4} weight={600} color={GOOD} o={enter(t, b.modelStops)}>
        不再要工具
      </T>
      <T x={89} y={18.4} size={2.4} color={MUTED} o={enter(t, b.modelStops + 0.6)}>
        通常是给出回答
      </T>
      <T x={89} y={32.6} size={2.4} weight={600} color={BAD} o={enter(t, b.programStops)}>
        程序叫停
      </T>
      <T x={89} y={39.4} size={2.4} color={MUTED} o={enter(t, b.maxCalls - 0.1)}>
        最多调用几次
      </T>
      <T x={ringFrame(x0, 1).x - 3} y={25.4} size={2.6} anchor="end" color={MUTED} o={limitO}>
        {REC.variants[2]}
      </T>
      <T x={ringFrame(x0, 1).x - 3} y={30.4} size={3.6} anchor="end" weight={600} color={count === 2 ? BAD : FG} o={limitO} className="tabular" scale={1 + 0.25 * Math.max(pulse(t, r0 + leg * 0.9, 0.5), pulse(t, r0 + leg * 3.9, 0.5))}>
        {count} / {REC.limit.calls}
      </T>
      <Card r={limitCard} o={cardO} grey={halted} tag={false} c={{ name: REC.limit.unrun.tool, arg: REC.limit.unrun.arg, value: REC.limit.unrun.value }} />
      <T x={x0} y={limitCard.y + 5.6} size={3} weight={600} color={BAD} o={halted * leave(t, b.once - 0.3, 0.5)}>
        没有执行
      </T>
      <T x={x0} y={47} size={3} weight={600} color={BAD} o={enter(t, b.halfway - 0.1) * leave(t, b.once - 0.3, 0.5)}>
        任务停在半路
      </T>
      <Saying t={t} b={b} still={still} />
    </Scene>
  )
}

/** Chapter 3's last line: the common saying, with where it comes from. */
function Saying({ t, b }: StageProps) {
  const o = span(t, b.common - 0.2, b.stop - 0.3)
  if (o <= 0.001) return null
  const lit = (at: number) => (t >= at - 0.1 ? FG : MUTED)
  return (
    <>
      <T x={56} y={13} size={2.4} anchor="start" color={MUTED} o={o}>
        一个常用的说法
      </T>
      <T x={56} y={18} size={2.8} anchor="start" weight={500} o={o}>
        Agent 通常就是
      </T>
      <T x={56} y={22.2} size={2.8} anchor="start" weight={500} color={lit(b.lm)} o={o * enter(t, b.lm - 0.3)}>
        一个语言模型，
      </T>
      <T x={56} y={26.4} size={2.8} anchor="start" weight={500} color={lit(b.inLoop)} o={o * enter(t, b.inLoop - 0.3)}>
        在循环里，
      </T>
      <T x={56} y={30.6} size={2.8} anchor="start" weight={500} color={lit(b.feedback)} o={o * enter(t, b.feedback - 0.5)}>
        根据环境给的反馈去用工具。
      </T>
      <T x={56} y={37} size={2.4} anchor="start" color={MUTED} o={o}>
        出处：Anthropic，2024，
      </T>
      <T x={56} y={40.2} size={2.4} anchor="start" color={MUTED} o={o}>
        Building effective agents
      </T>
    </>
  )
}

// ── chapter 5: each call sends the whole conversation again ─────────────────
const BASE = 50
const PER = 26 / 864 // stage units per token
const BX = [12, 25, 38, 51]
const BW = 9
/** Where the arrows meet the model box of chapter 5 (its bottom-left corner). */
const MX = 75.4
const MY = 22.4
const RCOL = 84

function Resend({ t, b, still }: StageProps) {
  const o = enter(t, b.once - 0.3, 0.6) * leave(t, b.real - 0.3, 0.5)
  if (o <= 0.001) return null
  const ins = REC.calls.map((c) => c.input)
  const real = move(t, b.record - 0.1, 0.8, still) // the schematic gives way to the recording
  const sketch = 1 - real
  // the 对话 node of the ring becomes the input block in front of the model
  const fromRing = move(t, b.once - 0.2, 1.0, still)
  const tk = talkNode(RING.x)
  const h1 = ins[0] * PER
  const blockNow: Rect = { x: BX[3] - BW / 2, y: BASE - h1, w: BW, h: h1 }
  const block0 = lerpR(tk, blockNow, fromRing)
  const block1 = lerpR(block0, { x: BX[0] - BW / 2, y: BASE - h1, w: BW, h: h1 }, real)
  const ghosts = span(t, b.earlier - 0.2, b.record + 0.3) * sketch
  const unusable = enter(t, b.unusable - 0.1)
  const builds = [b.record + 0.4, b.whole - 0.2, b.resendAll + 0.2, b.resendAll + 1.4]
  const nums = [b.t512, b.t673, b.t787, b.t864]
  const cacheO = enter(t, b.cacheWord - 0.1)
  const topY = (i: number) => BASE - ins[i] * PER
  const latest = builds.filter((x) => t >= x).length - 1
  const ceilO = enter(t, b.ceiling - 0.1)

  return (
    <Scene o={o}>
      <Svg>
        <defs>
          <pattern id="loop-cache-hatch" width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0 V1.2" stroke={DATA} strokeWidth={0.35} />
          </pattern>
        </defs>
        {/* the schematic: this input, and the earlier rounds left out of it */}
        <rect x={block1.x} y={block1.y} width={block1.w} height={block1.h} rx={0.5} fill={DATA} fillOpacity={0.35} stroke={DATA} strokeWidth={0.25} opacity={t < builds[0] + 0.1 ? 1 : 0} />
        {[0, 1].map((i) => (
          <ProgRect key={i} r={{ x: BX[i] - BW / 2, y: BASE - 10, w: BW, h: 10 }} o={ghosts} stroke={unusable > 0.5 ? BAD : FAINT} rx={0.5} />
        ))}
        <g opacity={span(t, b.once + 0.9, b.record + 0.1) * sketch}>
          <path d={`M${BX[3] + BW / 2 + 0.8} ${BASE - h1 / 2} L${MX} ${MY}`} stroke={FAINT} strokeWidth={0.25} strokeDasharray={DASH} />
          <Head x={MX} y={MY} dx={MX - BX[3] - BW / 2} dy={MY - BASE + h1 / 2} />
        </g>
        {/* the recording: each block is the one before plus two new parts */}
        {ins.map((v, i) => {
          const at = builds[i]
          const g = move(t, at, 0.6, still)
          if (g <= 0.001 || real < 0.99) return null
          const prev = i ? ins[i - 1] : 0
          const x = lerp(BX[Math.max(0, i - 1)], BX[i], i ? g : 1) - BW / 2
          const newH = (v - prev) * PER * (i ? g : 1)
          const out = i ? REC.calls[i - 1].output : 0
          const outH = out * PER * (i ? g : 1)
          const cached = REC.calls[i].cached * PER
          const lit = i === latest ? 1 : 0.55
          return (
            <g key={i}>
              {/* what was there before: the previous call's whole input */}
              <rect x={x} y={BASE - prev * PER} width={BW} height={prev * PER} rx={0.3} fill={DATA} fillOpacity={0.35} stroke="none" />
              {/* new: the model's last output (solid) and the new tool result (dashed) */}
              {i === 0 ? (
                <rect x={x} y={BASE - v * PER} width={BW} height={v * PER} rx={0.3} fill={DATA} fillOpacity={0.35} stroke="none" />
              ) : (
                <>
                  <rect x={x} y={BASE - prev * PER - newH} width={BW} height={Math.max(0, newH - outH)} fill={BG} stroke={DATA} strokeWidth={0.25} strokeDasharray={DASH} opacity={lit} />
                  <rect x={x} y={BASE - prev * PER - outH} width={BW} height={outH} fill={FILL} stroke={FG} strokeWidth={0.25} opacity={lit} />
                </>
              )}
              <rect x={x} y={BASE - cached} width={BW} height={cached} fill="url(#loop-cache-hatch)" stroke="none" opacity={cacheO} />
            </g>
          )
        })}
        {/* into the model, from the newest block */}
        {latest >= 0 && real > 0.99 && (
          <g>
            <path d={`M${BX[latest] + BW / 2 + 0.8} ${topY(latest) + 3} L${MX} ${MY}`} stroke={FAINT} strokeWidth={0.25} strokeDasharray={DASH} />
            <Head x={MX} y={MY} dx={MX - BX[latest] - BW / 2} dy={MY - topY(latest) - 3} />
            {!still && builds.map((x, i) => <Dot key={i} p={[lerp(BX[i] + BW / 2 + 0.8, MX, easeInOut((t - x - 0.6) / 0.6)), lerp(topY(i) + 3, MY, easeInOut((t - x - 0.6) / 0.6))]} o={span(t, x + 0.6, x + 1.2, 0.1, 0.1)} />)}
          </g>
        )}
        <rect x={RCOL - 9} y={35.4} width={2.2} height={2.4} fill={FILL} stroke={FG} strokeWidth={0.25} opacity={enter(t, b.plusNew - 1.6)} />
        <rect x={RCOL - 9} y={38.8} width={2.2} height={2.4} fill={BG} stroke={DATA} strokeWidth={0.25} strokeDasharray={DASH} opacity={enter(t, b.plusNew - 0.2)} />
        {/* the ceiling: hand-drawn, not to scale */}
        <path d={`M5 ${9} H60`} stroke={FAINT} strokeWidth={0.3} strokeDasharray="1.4 0.9" opacity={ceilO} />
      </Svg>

      {/* the schematic: the ring's 对话 node, label and all, becomes this call's input */}
      <T x={cx(block0)} y={cy(block0)} size={2.4} weight={500} o={t < b.once + 1.2 ? 1 - move(t, b.once + 0.2, 0.6, still) : 0}>
        对话
      </T>
      <T x={BX[3]} y={BASE - h1 - 2.6} size={2.4} weight={500} o={span(t, b.once + 0.5, b.record + 0.1) * sketch}>
        这一次输入里的内容
      </T>
      <T x={(BX[0] + BX[1]) / 2} y={BASE - 12.6} size={2.4} color={MUTED} o={ghosts}>
        前面几轮说过的话，
      </T>
      <T x={(BX[0] + BX[1]) / 2} y={BASE - 16} size={2.6} weight={600} color={BAD} o={ghosts * unusable}>
        没放进这一次输入，就用不上
      </T>
      <T x={3} y={52} size={2.4} anchor="start" color={MUTED} o={ghosts}>
        示意
      </T>
      <T x={RCOL} y={25.6} size={2.4} color={MUTED} o={span(t, b.thisInput - 0.1, b.record - 0.2)}>
        只能用上
      </T>
      <T x={RCOL} y={28.8} size={2.4} color={MUTED} o={span(t, b.thisInput - 0.1, b.record - 0.2)}>
        这一次输入里的内容
      </T>

      {/* the recording */}
      <T x={5} y={12.8} size={2.4} anchor="start" color={MUTED} o={enter(t, b.record + 0.2) * real}>
        这份记录：每次调用的输入 token（接口报的）
      </T>
      <T x={RCOL - 2.5} y={27} size={2.4} weight={600} o={enter(t, b.stateless - 0.1) * leave(t, b.tokens - 0.3, 0.4)}>
        这份记录的接口不替程序存对话
      </T>
      {ins.map((v, i) => (
        <React.Fragment key={i}>
          <T x={BX[i]} y={BASE + 1.9} size={2.4} color={MUTED} o={enter(t, builds[i]) * real} className="tabular">
            第 {i + 1} 次
          </T>
          <T x={BX[i]} y={topY(i) - 2.4} size={3} weight={600} color={DATA} o={enter(t, nums[i] - 0.1)} className="tabular" scale={t >= nums[i] - 0.1 ? lerp(1.35, 1, clamp01(spring(t, nums[i] - 0.1))) : 1}>
            {v}
          </T>
        </React.Fragment>
      ))}
      {/* what each round adds: the legend, in the right column */}
      <T x={RCOL - 9} y={33.2} size={2.4} anchor="start" color={MUTED} o={enter(t, b.plusNew - 1.8)}>
        每一次新加的：
      </T>
      <T x={RCOL - 6} y={36.6} size={2.4} anchor="start" o={enter(t, b.plusNew - 1.6)}>
        模型上一次的输出
      </T>
      <T x={RCOL - 6} y={40} size={2.4} anchor="start" o={enter(t, b.plusNew - 0.2)}>
        新的工具结果
      </T>
      {/* how the added part splits between the two is the replay's estimate, not a measurement: say so */}
      <T x={RCOL - 9} y={43.2} size={2.4} anchor="start" color={MUTED} o={enter(t, b.plusNew)}>
        两部分的分界是估算
      </T>
      <T x={RCOL} y={47.2} size={2.8} weight={600} o={enter(t, b.longer - 0.1)}>
        一轮比一轮长
      </T>
      <T x={RCOL} y={50.8} size={2.4} color={MUTED} o={enter(t, b.more - 0.2)}>
        每一轮要处理的输入越多
      </T>
      <T x={5} y={16.4} size={2.4} anchor="start" o={cacheO}>
        斜纹的部分来自缓存：便宜些
        <span style={{ opacity: enter(t, b.noFewer - 0.2) }}>，但 token 一个不少</span>
      </T>
      <T x={62} y={9} size={2.4} anchor="start" weight={600} o={ceilO}>
        上限
      </T>
      <T x={68} y={9} size={2.4} anchor="start" color={MUTED} o={ceilO}>
        示意，不按比例
      </T>
    </Scene>
  )
}

// ── chapter 6: what to watch in the replay ──────────────────────────────────
function MiniReplay({ t, b, still }: StageProps) {
  const o = enter(t, b.real - 0.1, 0.6)
  if (o <= 0.001) return null
  const z = still ? 1 : lerp(1.12, 1, easeInOut((t - b.real + 0.1) / 0.9))
  const v = t < b.variants + 0.1 ? 0 : t < b.capped - 0.1 ? 1 : 2
  const variant = (["tools", "none", "limit"] as const)[v]
  const switched = [0, b.variants + 0.1, b.capped - 0.1][v]
  const rows = ROWS[variant]
  const stepAt = (i: number) => (v === 0 ? b.realRecord + 0.3 + i * 0.4 : switched + 0.15 + i * 0.12)
  const solidLit = span(t, b.solid - 0.1, b.dashed - 0.2)
  const dashedLit = span(t, b.dashed - 0.1, b.variants - 0.2)
  const frame: Rect = { x: 6, y: 7.4, w: 88, h: 45 }
  const RX = 9
  const RW = 50
  const rowY = (i: number) => 25 + i * 3.8
  const btn = [
    { x: 9, w: 9.4 },
    { x: 20, w: 12 },
    { x: 33.6, w: 16.6 },
  ]
  const endNote = v === 1 ? "模型这次没要工具，循环到这里结束。" : v === 2 ? "模型最后要的工具调用，程序没有执行。" : ""
  const differ = Math.max(pulse(t, b.differ - 0.1, 1.4), pulse(t, b.giveTools - 0.1, 1.0), pulse(t, b.whenStop - 0.1, 1.0))
  return (
    <Scene o={o}>
      <div className="absolute inset-0" style={{ transform: `scale(${z})`, transformOrigin: "50% 50%" }}>
        <Svg>
          <rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={1.2} fill={BG} stroke={FAINT} strokeWidth={0.25} />
          <path d={`M${frame.x} 13.6 H${frame.x + frame.w}`} stroke="var(--border)" strokeWidth={0.2} />
          {btn.map((p, i) => (
            <rect key={i} x={p.x} y={15.2} width={p.w} height={3.8} rx={0.7} fill="none" stroke={i === v ? FG : FAINT} strokeWidth={i === v ? 0.32 : 0.2 + 0.2 * differ} />
          ))}
          <rect x={RX + RW - 11} y={20} width={11} height={3.6} rx={0.7} fill={FG} stroke="none" opacity={0.92} />
          {rows.map((r, i) => {
            const ro = enter(t, stepAt(i), 0.25)
            const lit = r.actor === "model" ? solidLit : dashedLit
            const dim = (solidLit + dashedLit > 0.05 ? 1 - 0.55 * (1 - lit) : 1) * (v === 2 && i === rows.length - 1 ? 0.6 : 1)
            const y = rowY(i)
            return r.actor === "model" ? (
              <g key={`${variant}${i}`} opacity={ro * dim}>
                <rect x={RX} y={y - 1.6} width={RW} height={3.2} fill={FILL} stroke="none" />
                <path d={`M${RX} ${y - 1.6} V${y + 1.6}`} stroke={FG} strokeWidth={0.45 + 0.2 * solidLit} />
              </g>
            ) : (
              <g key={`${variant}${i}`} opacity={ro * dim}>
                <path d={`M${RX} ${y - 1.6} V${y + 1.6}`} stroke={dashedLit > 0.05 ? FG : FAINT} strokeWidth={0.45} strokeDasharray="0.7 0.5" />
              </g>
            )
          })}
          {/* legend */}
          <path d="M61.6 26.4 V29.6" stroke={FG} strokeWidth={0.45} opacity={enter(t, b.solid - 0.1)} />
          <path d="M61.6 31.4 V34.6" stroke={FG} strokeWidth={0.45} strokeDasharray="0.7 0.5" opacity={enter(t, b.dashed - 0.1)} />
        </Svg>
        <T x={RX} y={10.6} size={2.6} anchor="start" weight={600}>
          查退款金额：一次真实的运行
        </T>
        <T x={frame.x + frame.w - 2.5} y={10.6} size={2.4} anchor="end" color={MUTED}>
          真实记录
        </T>
        {REC.variants.map((name, i) => (
          <T key={name} x={btn[i].x + btn[i].w / 2} y={17.1} size={2.4} weight={i === v ? 600 : 400} color={i === v ? FG : MUTED}>
            {name}
          </T>
        ))}
        <T x={RX} y={21.8} size={2.4} anchor="start" color={MUTED}>
          {REC.model}
        </T>
        <T x={RX + RW - 5.5} y={21.8} size={2.4} color={BG} weight={500} scale={1 + 0.08 * Math.max(0, ...rows.map((_, i) => (v === 0 ? pulse(t, stepAt(i) - 0.1, 0.25) : 0)))}>
          下一步
        </T>
        {rows.map((r, i) => {
          const ro = enter(t, stepAt(i), 0.25)
          const lit = r.actor === "model" ? solidLit : dashedLit
          const dim = (solidLit + dashedLit > 0.05 ? 1 - 0.55 * (1 - lit) : 1) * (v === 2 && i === rows.length - 1 ? 0.6 : 1)
          return (
            <React.Fragment key={`${variant}${i}`}>
              <T x={RX + 1.6} y={rowY(i)} size={2.4} anchor="start" color={MUTED} weight={r.actor === "model" ? 500 : 400} o={ro * dim}>
                {r.actor === "model" ? "模型输出" : "程序"}
              </T>
              <T x={RX + 12.5} y={rowY(i)} size={2.4} anchor="start" o={ro * dim}>
                {r.what}
              </T>
            </React.Fragment>
          )
        })}
        <T x={RX} y={rowY(rows.length) + 0.4} size={2.4} anchor="start" color={MUTED} o={endNote ? enter(t, stepAt(rows.length) + 0.1) : 0}>
          {endNote}
        </T>
        <T x={63.4} y={28} size={2.6} anchor="start" weight={solidLit > 0.05 ? 600 : 400} o={enter(t, b.solid - 0.1)}>
          实线的：模型输出的
        </T>
        <T x={63.4} y={33} size={2.6} anchor="start" weight={dashedLit > 0.05 ? 600 : 400} o={enter(t, b.dashed - 0.1)}>
          虚线的：程序做的
        </T>
        <T x={61.4} y={40.4} size={2.6} anchor="start" weight={600} o={enter(t, b.sameModel - 0.1)}>
          同一个模型，同一个问题
        </T>
        <T x={61.4} y={44.4} size={2.4} anchor="start" color={MUTED} o={enter(t, b.outside - 0.2)}>
          造成不同的，是外面的程序：
        </T>
        <T x={61.4} y={47.8} size={2.4} anchor="start" weight={500} o={enter(t, b.giveTools - 0.2)}>
          给不给工具，什么时候叫停
        </T>
      </div>
    </Scene>
  )
}

// ── the stage ───────────────────────────────────────────────────────────────
function Stage(props: StageProps) {
  return (
    <>
      <ProgramFrame {...props} />
      <Desk {...props} />
      <Ring {...props} />
      <ModelBox {...props} />
      <Resend {...props} />
      <MiniReplay {...props} />
      <ChapterMark t={props.t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "Agent 是循环里的模型",
  audio,
  timing,
  // the ring formed, the model at its top, a tool call on its way to the program, Agent at the centre
  poster: timing.beats.loopAgent + 0.9,
  Stage,
  chapters: CHAPTERS,
}

export default function LoopFilm() {
  return <LessonFilm film={film} />
}
