import * as React from "react"
import { trace } from "@/lab/colors"
import { LessonFilm } from "../../LessonFilm"
import {
  ChapterMark,
  M,
  Svg,
  T,
  Term,
  V,
  World,
  camera,
  chaptersOf,
  clamp01,
  easeInOut,
  enter,
  lerp,
  project,
  pulse,
  span,
  spring,
  type LessonFilmDef,
  type StageProps,
  type Vec3,
  type View3,
} from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"
import {
  ASKER,
  DK,
  EDIT_DIGIT,
  HEAD,
  HIST,
  INIT,
  KEY_MOVE,
  PRODUCTS,
  RUN,
  RUN_EDIT,
  STAT,
  TARGET,
  TIED_KEY,
  TIED_W,
  TOKENS,
  TRAINED,
  VALUE_MOVE,
  X_ASK,
  Z,
  dimSamples,
  fmt,
  pct,
  percent,
} from "./numbers"

const CHAPTERS = chaptersOf(script, timing)

/*
 * 查询、键、值, 4 min 4 s, six chapters. Every number on screen is the lesson's trained model (THREE, 208 parameters)
 * run on the lesson's first row 甲3 乙7 丙1 丁5 问乙, or one of the lesson's own statistics (numbers.ts; film.test.ts
 * holds both to the model). Chapter 5's curves are drawn on the spot from seeded random vectors under the paper's
 * assumption, which the picture states. All times are beats.
 *
 * 1 要解决的问题: five cards in a row; the question card lights up; an empty answer slot under it; a dashed arc from
 *   问乙 reaches over to 乙7; 「找到」 lands at the 乙 end, 「拿走」 at the question end while a 7 travels back along the
 *   arc into the slot. The row lifts and 「注意力」 and the three coloured names come up beneath it.
 *   → the question card carries the cut: it glides to the left and becomes the header of chapter 2's vector.
 * 2 查询、键、值: the card unfolds into its six numbers; W^Q appears as a table of real numbers; times the vector it
 *   gives q (three real numbers). The table shrinks into a coloured block, two more blocks (W^K, W^V) join it, and k
 *   and v come out; each name lands with its plain-words gloss as it is said. 「训练出来的」: the blocks flip back to
 *   their real initial values (the training script's own draws), then forward to the trained ones.
 *   → the question's q and k carry the cut: q glides up to become the header row of chapter 3, k drops into the
 *   question's row of the key column.
 * 3 打分、权重、加权平均: q above the five keys, column over column. One pair in slow motion (乙7): q and k fly out,
 *   multiply term by term, add up to the score, and the score flies back into 乙's row while the other four land at
 *   once. ÷ √3, softmax: weight bars grow; 「注意力权重」; the 98% statistic with its basis. Keys turn into values, the
 *   weights slide left, the bars feed a fan into the output vector; ≈ 乙's value; the layer after reads 7.
 *   → the rows fall away and the label 「加权平均」 stays, gliding into the sentence 「算的其实是 加权平均」, then into
 *   the last box of the pipeline that is named 「注意力头」.
 * 4 为什么键和值要分开 (chapter cut, a fade): 乙7 with its key and value; they split apart; their jobs. 乙7 → 乙4: the
 *   key's arrow in 3D barely moves (0.36), the value's swings (10.36). The two matrices slide together into one; key
 *   and value merge into one vector (the tied model's real numbers); the accuracy panel: 100% vs 54.8%, other seeds
 *   56.8%–70.4%; the vector grows a cell (the wider run's real sizes: keys and values 3 → 4, input 6 → 8) and the
 *   third bar, that one retraining, fills to 100%. The card and the numbers beside it are always the same entry.
 * 5 为什么除以 √dₖ (fade): 「打分 ÷ √dₖ」; dₖ is the key's count of numbers, shown on 乙's real key. The formula moves up;
 *   three distributions of q·k (d_k = 4, 32, 256) widen one under the other; beside them softmax over eight keys, one
 *   bar taking nearly everything at 256. The paper's guess, attributed. Divided by √d_k, the three curves shrink to one
 *   width (the axis zooms in to show it) and the bars even out. The formula grows into 缩放点积注意力's full line.
 * 6 别读过头，再动手 (fade): 乙's 0.99 bar with 「≠ 模型依据了它」, 「= 加权平均里的系数」, 「有争论」. The bar becomes the thick
 *   line of the clean one-head picture: 「只有一个注意力头、只学一件事」. → the camera pans right onto four cards, one per
 *   experiment below, each lighting up as it is named.
 */

const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const FG = "var(--foreground)"
const BG = "var(--background)"
const SUNK = "var(--muted)"
// the step-through's colours: q blue, k purple, v green, score orange, weight amber, output teal, prediction pink
const QC = trace.data
const KC = trace.weights
const VC = trace.good
const SC = trace.loss
const WC = trace.fourth
const OC = trace.second
const PC = trace.third
const BAD = trace.error

type Ctx = StageProps & {
  /** 0 → 1 eased, from `at` over `dur`; a cut when motion is reduced */
  mv: (at: number, dur?: number) => number
}

// ── pieces ───────────────────────────────────────────────────────────────────

type Pt = [number, number]

function Box({ x, y, w, h, o = 1, stroke = MUTED, sw = 0.25, fill = BG, dash, rx = 1 }: { x: number; y: number; w: number; h: number; o?: number; stroke?: string; sw?: number; fill?: string; dash?: string; rx?: number }) {
  if (o <= 0.001) return null
  return (
    <Svg>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={rx} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} opacity={o} />
    </Svg>
  )
}

function Card({ x, y, w, h, label, o = 1, hl = 0, size = 4 }: { x: number; y: number; w: number; h: number; label: React.ReactNode; o?: number; hl?: number; size?: number }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={h} o={o} stroke={hl > 0.5 ? FG : MUTED} sw={0.25 + 0.2 * hl} fill={hl > 0.5 ? SUNK : BG} />
      <T x={x} y={y} size={size} weight={500} o={o}>
        {label}
      </T>
    </>
  )
}

/** A vector: each number placed on its own (so it can glide), in square brackets. */
function Vec({ v, pos, color, o = 1, size = 2.4, bracket = true, weight, scale }: { v: number[]; pos: (i: number) => Pt; color?: string; o?: number; size?: number; bracket?: boolean; weight?: 400 | 500 | 600; scale?: number }) {
  if (o <= 0.001) return null
  const pts = v.map((_, i) => pos(i))
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const x0 = Math.min(...xs) - size * 1.55
  const x1 = Math.max(...xs) + size * 1.55
  const y0 = Math.min(...ys) - size * 0.75
  const y1 = Math.max(...ys) + size * 0.75
  const k = 0.7
  return (
    <>
      {bracket && (
        <Svg>
          <path d={`M${x0 + k} ${y0}H${x0}V${y1}H${x0 + k}M${x1 - k} ${y0}H${x1}V${y1}H${x1 - k}`} stroke={color ?? MUTED} strokeWidth={0.22} opacity={o * 0.8} />
        </Svg>
      )}
      {v.map((x, i) => (
        <T key={i} x={pts[i][0]} y={pts[i][1]} size={size} color={color} o={o} weight={weight} scale={scale} className="tabular">
          {fmt(x)}
        </T>
      ))}
    </>
  )
}

/** A matrix as coloured cells: the stronger the colour, the larger the number; negative numbers in grey. */
function cellFill(v: number, color: string) {
  return { fill: v >= 0 ? color : MUTED, opacity: 0.12 + 0.88 * Math.min(1, Math.abs(v) / 1.6) }
}

function Arrow({ x1, y1, x2, y2, o = 1, color = MUTED, sw = 0.25 }: { x1: number; y1: number; x2: number; y2: number; o?: number; color?: string; sw?: number }) {
  if (o <= 0.001) return null
  const a = Math.atan2(y2 - y1, x2 - x1)
  const h = 1
  const p1 = `${x2 - h * Math.cos(a - 0.45)} ${y2 - h * Math.sin(a - 0.45)}`
  const p2 = `${x2 - h * Math.cos(a + 0.45)} ${y2 - h * Math.sin(a + 0.45)}`
  return (
    <Svg>
      <path d={`M${x1} ${y1}L${x2} ${y2}M${p1}L${x2} ${y2}L${p2}`} stroke={color} strokeWidth={sw} opacity={o} />
    </Svg>
  )
}

const bez = (a: Pt, c: Pt, z: Pt, s: number): Pt => [(1 - s) ** 2 * a[0] + 2 * (1 - s) * s * c[0] + s * s * z[0], (1 - s) ** 2 * a[1] + 2 * (1 - s) * s * c[1] + s * s * z[1]]
const lerpPt = (a: Pt, z: Pt, p: number): Pt => [lerp(a[0], z[0], p), lerp(a[1], z[1], p)]
const fade = (t: number, out: number) => 1 - enter(t, out, 0.5)

// ── chapter 1: the problem ───────────────────────────────────────────────────

const C1 = { y: 26, w: 13, h: 9 }
const c1x = (j: number) => 17 + j * 16.5
const ARC_FROM: Pt = [c1x(TARGET), C1.y - C1.h / 2]
const ARC_TO: Pt = [c1x(ASKER), C1.y - C1.h / 2]
const ARC_CTRL: Pt = [(ARC_FROM[0] + ARC_TO[0]) / 2, -1.5]
const SLOT: Pt = [c1x(ASKER), 36.5]
const LIFT = -8
/** where the question card sits when chapter 1 hands it over */
const C1_ASK: Pt = [c1x(ASKER), C1.y + LIFT]

function ChapterOne({ t, b, mv, still }: Ctx) {
  if (t > b.vec + 1) return null
  const out = fade(t, b.vec)
  const up = LIFT * mv(b.three - 0.1, 0.9)
  const ask = enter(t, b.question, 0.3) // the question card lit
  // the dashed arc: drawn from the question over to 乙7
  const reach = easeInOut((t - b.goGet) / 0.9)
  const arcPts = reach > 0 ? Array.from({ length: 41 }, (_, i) => bez(ARC_TO, ARC_CTRL, ARC_FROM, (i / 40) * reach)) : []
  const arcD = arcPts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${(p[1] + up).toFixed(2)}`).join("")
  // the 7, carried back: along the arc, then round the card into the slot
  // with reduced motion the 7 doesn't travel: it appears in the slot when it would have landed
  const fly = still ? (t >= b.take + 1.3 ? 1 : 0) : clamp01((t - b.take - 0.15) / 1.15)
  const flyE = easeInOut(fly)
  const seven: Pt = flyE < 0.7 ? bez(ARC_FROM, ARC_CTRL, ARC_TO, flyE / 0.7) : bez(ARC_TO, [ARC_TO[0] + 14, 27], SLOT, (flyE - 0.7) / 0.3)
  const landed = fly >= 1
  const slotO = enter(t, b.here - 0.1)
  const asks = 1 - enter(t, b.vec, 0.01) // the question card is chapter 2's from b.vec on
  return (
    <>
      {TOKENS.map((tok, j) => {
        if (j === ASKER) return null
        const hl = j === TARGET ? Math.max(pulse(t, b.find - 0.1, 1.2), enter(t, b.find, 0.3) * (1 - enter(t, b.three, 0.5))) : 0
        return <Card key={j} x={c1x(j)} y={C1.y + up} w={C1.w} h={C1.h} label={tok} o={enter(t, b.row + 0.12 * j, 0.4) * out} hl={hl} />
      })}
      {asks > 0 && <Card x={c1x(ASKER)} y={C1.y + up} w={C1.w} h={C1.h} label={TOKENS[ASKER]} o={enter(t, b.row + 0.12 * ASKER, 0.4)} hl={ask} />}
      {/* names with a digit */}
      <Svg>
        <path d={`M${c1x(0) - C1.w / 2} 32 v1 H${c1x(ASKER - 1) + C1.w / 2} v-1`} stroke={FAINT} strokeWidth={0.25} opacity={span(t, b.items, b.goGet, 0.4, 0.5)} />
      </Svg>
      <T x={(c1x(0) + c1x(ASKER - 1)) / 2} y={36} size={2.6} color={MUTED} o={span(t, b.items, b.goGet, 0.4, 0.5)}>
        名字带一个数字
      </T>
      {/* the answer slot under the question */}
      <Box x={SLOT[0]} y={SLOT[1] + up} w={C1.w} h={6} o={slotO * out} dash="0.8 0.6" />
      <T x={SLOT[0]} y={SLOT[1] + up} size={3.6} color={MUTED} o={slotO * (landed ? 0 : 1) * out}>
        ？
      </T>
      <T x={SLOT[0]} y={43} size={2.4} color={MUTED} o={span(t, b.here, b.notHere - 0.2, 0.4, 0.3)}>
        在这里给出答案
      </T>
      <T x={SLOT[0]} y={43} size={2.4} color={MUTED} o={span(t, b.notHere, b.take + 0.6, 0.3, 0.4)}>
        答案不在这个位置上
      </T>
      {/* find, then take */}
      {arcD && (
        <Svg>
          <path d={arcD} stroke={FG} strokeWidth={0.3} strokeDasharray="1 0.8" opacity={out * (1 - 0.5 * enter(t, b.three, 0.6))} />
        </Svg>
      )}
      <T x={ARC_FROM[0] - 4.5} y={16.5 + up} size={3.2} weight={600} o={enter(t, b.find) * out} dy={(1 - spring(t, b.find)) * -1.5}>
        找到
      </T>
      <T x={ARC_TO[0] + 5.5} y={16.5 + up} size={3.2} weight={600} o={enter(t, b.take) * out} dy={(1 - spring(t, b.take)) * -1.5}>
        拿走
      </T>
      <T x={seven[0]} y={seven[1]} size={4} weight={600} o={fly > 0 && !landed ? 1 : 0}>
        {RUN.pred}
      </T>
      <T x={SLOT[0]} y={SLOT[1] + up} size={4} weight={600} o={landed ? out : 0} scale={lerp(1.3, 1, spring(t, b.take + 1.3))}>
        {RUN.pred}
      </T>
      {/* attention, and its three parts */}
      <Term x={50} y={38} size={5} word="注意力" gloss="先找到，再拿走" o={enter(t, b.attn + 0.1) * out} />
      <Term x={37} y={49} size={3.6} word="查询" color={QC} o={enter(t, b.qWord) * out} scale={lerp(1.2, 1, spring(t, b.qWord))} />
      <Term x={50} y={49} size={3.6} word="键" color={KC} o={enter(t, b.kWord) * out} scale={lerp(1.2, 1, spring(t, b.kWord))} />
      <Term x={63} y={49} size={3.6} word="值" color={VC} o={enter(t, b.vWord) * out} scale={lerp(1.2, 1, spring(t, b.vWord))} />
    </>
  )
}

// ── chapter 2: query, key, value ─────────────────────────────────────────────

const XCOL = (i: number): Pt => [12, 18 + 4 * i]
const CARD2: Pt = [12, 11.5]
const TAB = (r: number, c: number): Pt => [26 + 7.6 * c, 24 + 4 * r]
const BLOCK_TOP = [11.1, 24.1, 37.1]
const BLOCK_Y = [15, 28, 41]
const CELL = { w: 3, h: 2.6, x0: 28 }
const BLK = (m: number, r: number, c: number): Pt => [CELL.x0 + CELL.w * (c + 0.5), BLOCK_TOP[m] + CELL.h * (r + 0.5)]
const RES = (m: number, i: number): Pt => [57.5 + 7.8 * i, BLOCK_Y[m]]
const RES_FIRST = (i: number): Pt => [74.8 + 7.8 * i, 28]
const TERM_X = 86
const MATS = [
  { now: TRAINED.Wq, init: INIT.Wq, color: QC },
  { now: TRAINED.Wk, init: INIT.Wk, color: KC },
  { now: TRAINED.Wv, init: INIT.Wv, color: VC },
]
const QKV = [HEAD.q[ASKER], HEAD.k[ASKER], HEAD.v[ASKER]]
const NAMES3 = [
  { word: "查询", gloss: "我在找什么", name: "qName", means: "qMeans" },
  { word: "键", gloss: "我是什么", name: "kName", means: "kMeans" },
  { word: "值", gloss: "交出去什么", name: "vName", means: "vMeans" },
] as const

function ChapterTwo({ t, b, mv }: Ctx) {
  if (t < b.vec || t > b.dot + 1.2) return null
  const out = fade(t, b.dot)
  const g = mv(b.vec, 0.9) // the card glides over
  const cardAt = lerpPt(C1_ASK, CARD2, g)
  const morph = mv(b.times3, 0.9) // the table becomes a block
  const before = enter(t, b.learned + 0.6, 0.4) * (1 - enter(t, b.trained + 0.6, 0.4))
  const resO = 1 - 0.7 * before
  const flipped = (c: number) => t >= b.learned + 0.6 + 0.07 * c && t < b.trained + 0.1 + 0.09 * c
  const colorOf = [QC, KC, VC]
  return (
    <>
      <Card x={cardAt[0]} y={cardAt[1]} w={lerp(C1.w, 10, g)} h={lerp(C1.h, 6, g)} label={TOKENS[ASKER]} size={lerp(4, 3, g)} o={out} />
      {/* the card's vector */}
      {X_ASK.map((x, i) => {
        const p = mv(b.vector + 0.06 * i, 0.6)
        const at = lerpPt(CARD2, XCOL(i), p)
        return (
          <T key={i} x={at[0]} y={at[1]} size={2.4} o={enter(t, b.vector + 0.06 * i + 0.35, 0.25) * out} className="tabular">
            {fmt(x)}
          </T>
        )
      })}
      <Svg>
        <path d="M9 16.2H8.3V39.8H9M15 16.2H15.7V39.8H15" stroke={MUTED} strokeWidth={0.22} opacity={enter(t, b.vector + 0.6) * out} />
      </Svg>
      <T x={12} y={43} size={2.6} weight={600} o={enter(t, b.vector) * out}>
        向量
      </T>
      <T x={12} y={46.6} size={2.4} color={MUTED} o={enter(t, b.numbers) * out}>
        一串数字
      </T>
      {/* W^Q as a table of numbers, then as a block; then all three */}
      <T x={45} y={18.5} size={2.6} color={MUTED} o={span(t, b.matrix, b.times3, 0.4, 0.4)}>
        矩阵：一张数字表
      </T>
      <Svg>
        <path d="M23 21.8H22.3V34.2H23M67.3 21.8H68V34.2H67.3" stroke={QC} strokeWidth={0.22} opacity={enter(t, b.matrix, 0.4) * (1 - clamp01(morph * 3))} />
      </Svg>
      <Arrow x1={16.6} y1={28} x2={21.6} y2={28} o={span(t, b.matrix + 0.3, b.times3, 0.4, 0.3)} />
      <Arrow x1={68.6} y1={28} x2={70.8} y2={28} color={QC} o={span(t, b.becomes, b.times3, 0.3, 0.3)} />
      <Svg>
        {MATS.map((m, k) =>
          m.now.map((row, r) =>
            row.map((v, c) => {
              const oBlock = k === 0 ? clamp01((morph - 0.3) / 0.5) : enter(t, b.times3 + 0.5 + 0.15 * k, 0.4)
              if (oBlock <= 0.001) return null
              const at = k === 0 ? lerpPt(TAB(r, c), BLK(0, r, c), morph) : BLK(k, r, c)
              const w = k === 0 ? lerp(6.4, CELL.w, morph) : CELL.w
              const h = k === 0 ? lerp(3.4, CELL.h, morph) : CELL.h
              const value = flipped(c) ? m.init[r][c] : v
              const f = cellFill(value, m.color)
              const flash = pulse(t, b.learned + 0.6 + 0.07 * c, 0.3) + pulse(t, b.trained + 0.1 + 0.09 * c, 0.3)
              return <rect key={`${k}${r}${c}`} x={at[0] - w / 2 + 0.12} y={at[1] - h / 2 + 0.12} width={w - 0.24} height={h - 0.24 - flash * 0.6} rx={0.25} fill={f.fill} opacity={f.opacity * oBlock * out} stroke="none" />
            }),
          ),
        )}
        {[0, 1, 2].map((k) => (
          <path key={k} d={`M16.6 28L${CELL.x0 - 0.6} ${BLOCK_Y[k]}`} stroke={FAINT} strokeWidth={0.22} opacity={enter(t, b.times3 + 0.4 + 0.15 * k, 0.4) * out} />
        ))}
      </Svg>
      {TRAINED.Wq.map((row, r) =>
        row.map((v, c) => {
          const at = lerpPt(TAB(r, c), BLK(0, r, c), morph)
          return (
            <T key={`${r}${c}`} x={at[0]} y={at[1]} size={2.4} color={QC} o={enter(t, b.matrix + 0.02 * (r * 6 + c), 0.3) * (1 - clamp01(morph * 2.5))} className="tabular">
              {fmt(v)}
            </T>
          )
        }),
      )}
      {[0, 1, 2].map((k) => (
        <Arrow key={k} x1={CELL.x0 + 6 * CELL.w + 0.6} y1={BLOCK_Y[k]} x2={53.2} y2={BLOCK_Y[k]} color={colorOf[k]} o={enter(t, k === 0 ? b.times3 + 0.8 : b.new3, 0.4) * out} />
      ))}
      {/* q first comes out of the table; then q, k, v out of the blocks */}
      <Vec v={QKV[0]} pos={(i) => lerpPt(RES_FIRST(i), RES(0, i), morph)} color={QC} o={enter(t, b.becomes + 0.3, 0.4) * resO * (t < b.dot ? 1 : 0)} scale={1 + 0.15 * pulse(t, b.qName, 0.8)} />
      <Vec v={QKV[1]} pos={(i) => RES(1, i)} color={KC} o={enter(t, b.new3 + 0.1, 0.4) * resO * (t < b.dot ? 1 : 0)} scale={1 + 0.15 * pulse(t, b.kName, 0.8)} />
      <Vec v={QKV[2]} pos={(i) => RES(2, i)} color={VC} o={enter(t, b.new3 + 0.25, 0.4) * resO * out} scale={1 + 0.15 * pulse(t, b.vName, 0.8)} />
      {NAMES3.map((n, k) => (
        <React.Fragment key={n.word}>
          <Term x={TERM_X} y={BLOCK_Y[k] - 2} size={3.6} word={n.word} color={colorOf[k]} o={enter(t, b[n.name]) * out} scale={lerp(1.25, 1, spring(t, b[n.name]))} />
          <T x={TERM_X} y={BLOCK_Y[k] + 2.2} size={2.4} color={MUTED} o={enter(t, b[n.means]) * out}>
            {n.gloss}
          </T>
        </React.Fragment>
      ))}
      {/* trained, not designed: the real initial values, then the trained ones */}
      <T x={38} y={48} size={2.4} color={MUTED} o={span(t, b.learned + 0.6, b.trained, 0.3, 0.3)}>
        训练之前：随机的初始值
      </T>
      <T x={38} y={48} size={2.4} weight={500} o={enter(t, b.trained + 0.3) * out}>
        训练 <span className="tabular">{STAT.steps}</span> 步之后
      </T>
    </>
  )
}

// ── chapter 3: scores, weights, the weighted average ─────────────────────────

const RY = (j: number) => 15 + 7 * j
const KX = (i: number) => 28 + 7.8 * i
const QY = 7.6
const SX = 55.5
const BAR0 = 63
const BARW = 19
const VALX = 84.5
const OUTX = 92.5
const OUTY = (i: number) => 25.5 + 3.5 * i
const DX = (i: number) => 66 + 10 * i
const SUM = HEAD.dots[TARGET]
const PIPE = ["乘三个矩阵", "点积，打分", "÷ √dₖ，softmax", "加权平均"]
const PIPE_X = (k: number) => 13 + 23.5 * k

function ChapterThree({ t, b, mv }: Ctx) {
  if (t < b.dot || t > b.why3 + 0.6) return null
  const carryIn = mv(b.dot, 1.0)
  const rowsOut = 1 - enter(t, b.avg + 0.1, 0.6)
  const end = fade(t, b.why3 - 0.45)
  const mixing = mv(b.average + 0.2, 0.6) // keys become values
  const scaled = mv(b.divide + 0.2, 0.8)
  const slide = mv(b.average + 0.4, 0.7) // the weights move into the score column
  const yiHl = Math.max(pulse(t, b.higher, 1.0), pulse(t, b.onYi, 1.2))
  const panel = span(t, b.dotWord, b.score - 0.2, 0.4, 0.4)
  const fly = mv(b.dotWord + 0.2, 0.8)
  const totalFly = mv(b.score - 0.3, 0.6)
  const o = rowsOut
  return (
    <>
      {/* the query above the keys */}
      <Vec v={HEAD.q[ASKER]} pos={(i) => lerpPt(RES(0, i), [KX(i), QY], carryIn)} color={QC} o={o * (1 - enter(t, b.average, 0.5))} />
      <T x={21.5} y={QY} size={2.4} anchor="end" color={QC} o={enter(t, b.dot + 0.8) * o * (1 - enter(t, b.average, 0.5))}>
        查询（问乙）
      </T>
      <T x={KX(1)} y={QY} size={2.4} color={VC} o={enter(t, b.average + 0.3) * o}>
        各位置的值
      </T>
      {/* rows: token, key (later value) */}
      <Svg>
        <rect x={16} y={RY(TARGET) - 3} width={33.5} height={6} rx={0.8} fill={SUNK} stroke="none" opacity={o * Math.max(panel, 0.8 * yiHl)} />
        <path d={`M23.4 9.8V${RY(ASKER)}`} stroke={FAINT} strokeWidth={0.22} opacity={span(t, b.compare, b.dotWord + 0.2, 0.3, 0.4) * o} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - clamp01((t - b.compare) / 1.0)} />
      </Svg>
      {TOKENS.map((tok, j) => (
        <T key={j} x={21.5} y={RY(j)} size={2.6} anchor="end" weight={j === TARGET ? 600 : 400} color={j === TARGET ? FG : MUTED} o={enter(t, b.dot + 0.5 + 0.06 * j) * o}>
          {tok}
        </T>
      ))}
      {HEAD.k.map((k, j) => {
        const sweep = pulse(t, b.compare + 0.2 * j, 0.6)
        const pos = (i: number): Pt => (j === ASKER ? lerpPt(RES(1, i), [KX(i), RY(j)], carryIn) : [KX(i), RY(j)])
        const kO = j === ASKER ? 1 : enter(t, b.dot + 0.7 + 0.1 * j)
        return (
          <React.Fragment key={j}>
            <Vec v={k} pos={pos} color={KC} o={kO * o * (1 - mixing)} scale={1 + 0.12 * sweep} />
            <Vec v={HEAD.v[j]} pos={pos} color={VC} o={o * mixing} weight={j === TARGET ? 600 : 400} scale={1 + 0.12 * (j === TARGET ? pulse(t, b.carry, 1.0) : 0)} />
          </React.Fragment>
        )
      })}
      {/* one dot product, slowly: 问乙's query with 乙7's key */}
      <Term x={DX(1)} y={QY} size={3.2} word="点积" color={SC} o={span(t, b.dotWord, b.score - 0.2, 0.3, 0.4)} />
      <Vec v={HEAD.q[ASKER]} pos={(i) => lerpPt([KX(i), QY], [DX(i), 13], fly)} color={QC} bracket={false} o={panel * clamp01((fly - 0.25) / 0.2)} />
      <Vec v={HEAD.k[TARGET]} pos={(i) => lerpPt([KX(i), RY(TARGET)], [DX(i), 18.5], fly)} color={KC} bracket={false} o={panel * clamp01((fly - 0.25) / 0.2)} />
      <T x={59.5} y={18.5} size={2.6} color={MUTED} o={panel * enter(t, b.dotWord + 0.8)}>
        ×
      </T>
      <Svg>
        <path d="M60.5 21.3H91.5" stroke={MUTED} strokeWidth={0.22} opacity={panel * enter(t, b.multiply - 0.1)} />
      </Svg>
      {PRODUCTS.map((p, i) => (
        <T key={i} x={DX(i)} y={24.6} size={2.6} color={SC} o={panel * enter(t, b.multiply + 0.15 * i)} className="tabular">
          {fmt(p)}
        </T>
      ))}
      {[0, 1].map((i) => (
        <T key={i} x={DX(i) + 5} y={24.6} size={2.6} color={MUTED} o={panel * enter(t, b.sum - 0.2)}>
          +
        </T>
      ))}
      <T x={lerp(DX(1), SX, totalFly)} y={lerp(30.6, RY(TARGET), totalFly)} size={lerp(3.4, 2.6, totalFly)} weight={600} color={SC} o={enter(t, b.sum) * (t < b.score + 0.3 ? 1 : 0)} className="tabular">
        {totalFly < 0.5 ? "= " : ""}
        {fmt(SUM)}
      </T>
      {/* the scores, then ÷ √3 */}
      <T x={SX} y={QY} size={2.4} color={SC} o={enter(t, b.score) * o * (1 - enter(t, b.average, 0.4))}>
        打分{" "}
        <span style={{ opacity: enter(t, b.divide) }}>
          <M>÷ √{DK}</M>
        </span>
      </T>
      {HEAD.dots.map((d, j) => {
        const shown = j === TARGET ? t >= b.score + 0.3 : true
        return (
          <T key={j} x={SX} y={RY(j)} size={2.6} color={SC} weight={j === TARGET ? 600 : 400} o={(shown ? 1 : 0) * enter(t, b.score + 0.1 + 0.05 * j, 0.3) * o * (1 - enter(t, b.average, 0.4))} scale={1 + 0.2 * (j === TARGET ? pulse(t, b.higher, 1.0) : 0)} className="tabular">
            {fmt(lerp(d, HEAD.scores[j], scaled))}
          </T>
        )
      })}
      {/* softmax: the weights */}
      <T x={BAR0 + BARW / 2} y={QY} size={2.4} color={MUTED} o={span(t, b.softmax, b.weightWord, 0.4, 0.3) * o}>
        softmax
      </T>
      <Term x={BAR0 + BARW / 2} y={QY} size={3} word="注意力权重" color={WC} o={enter(t, b.weightWord) * o * (1 - enter(t, b.average, 0.4))} />
      <Svg>
        {HEAD.weights.map((w, j) => {
          const grow = spring(t, b.weights + 0.06 * j)
          return (
            <g key={j} opacity={o}>
              <rect x={BAR0} y={RY(j) - 1.2} width={BARW} height={2.4} rx={0.6} fill={SUNK} stroke="none" opacity={enter(t, b.softmax)} />
              {grow > 0 && <rect x={BAR0} y={RY(j) - 1.2} width={Math.max(0.3, BARW * w * grow)} height={2.4} rx={0.6} fill={WC} stroke="none" />}
              {/* into the output: one line per position, as thick as its weight */}
              <path
                d={`M${BAR0 + BARW + 0.5} ${RY(j)}L${OUTX - 4.2} ${OUTY(1)}`}
                stroke={OC}
                strokeWidth={0.1 + 1.6 * w}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - mv(b.average + 0.6 + 0.05 * j, 0.6)}
                opacity={(0.3 + 0.7 * w) * (t >= b.average + 0.6 ? 1 : 0)}
              />
            </g>
          )
        })}
        <path d={`M${VALX - 0.5} 46.2H${VALX + 5.5}`} stroke={MUTED} strokeWidth={0.22} opacity={span(t, b.sumOne, b.average, 0.3, 0.4) * o} />
      </Svg>
      {HEAD.weights.map((w, j) => (
        <T key={j} x={lerp(VALX, SX - 3, slide)} y={RY(j)} size={2.6} anchor="start" color={j === TARGET ? FG : MUTED} weight={j === TARGET ? 600 : 400} o={enter(t, b.weights + 0.4 + 0.05 * j) * o} scale={1 + 0.2 * (j === TARGET ? pulse(t, b.higher, 1.0) : 0)} className="tabular">
          {w > 0 && w < 0.005 ? "<0.01" : fmt(w)}
        </T>
      ))}
      <T x={VALX + 2.5} y={48.8} size={2.4} color={MUTED} o={span(t, b.sumOne, b.average, 0.3, 0.4) * o}>
        加起来 = <M>1</M>
      </T>
      {/* the statistic, with what it is measured on */}
      <T x={6} y={51} size={2.4} anchor="start" color={MUTED} o={span(t, b.unseen, b.average, 0.4, 0.4) * o}>
        <span className="tabular">{STAT.tests}</span> 行没见过的题目上，对的条目平均拿到
      </T>
      <T x={55} y={50.8} size={3.6} anchor="start" weight={600} color={WC} o={span(t, b.ninety8, b.average, 0.3, 0.4) * o} scale={lerp(1.3, 1, spring(t, b.ninety8))} className="tabular">
        {pct(STAT.weightOnTarget)}
      </T>
      {/* the weighted average and what the next layer reads in it */}
      <T x={OUTX} y={21.4} size={2.4} color={OC} o={enter(t, b.average + 1.1) * o}>
        输出
      </T>
      <Vec v={HEAD.out} pos={(i) => [OUTX, OUTY(i)]} color={OC} o={enter(t, b.average + 1.2) * o} weight={500} />
      <T x={OUTX} y={37.6} size={2.4} color={MUTED} o={enter(t, b.carry + 0.3) * o}>
        ≈ 乙的值
      </T>
      <Box x={OUTX} y={42.6} w={10.6} h={3.8} o={enter(t, b.readout) * o} rx={0.6} />
      <T x={OUTX} y={42.6} size={2.4} o={enter(t, b.readout) * o}>
        后面一层
      </T>
      <Arrow x1={OUTX} y1={44.7} x2={OUTX} y2={46.3} o={enter(t, b.readout + 0.6) * o} />
      <T x={OUTX} y={49.4} size={4.6} weight={600} color={PC} o={enter(t, b.seven - 0.1, 0.3) * o} scale={lerp(1.4, 1, spring(t, b.seven - 0.1))}>
        {RUN.pred}
      </T>
      {/* 「加权平均」: a label on the fan, then the sentence, then the last box of the head */}
      <T
        x={t < b.head ? lerp(85.5, 58.6, mv(b.really - 0.2, 0.8)) : lerp(58.6, PIPE_X(3), mv(b.head + 0.2, 0.9))}
        y={t < b.head ? lerp(11.6, 35, mv(b.really - 0.2, 0.8)) : lerp(35, 30, mv(b.head + 0.2, 0.9))}
        size={t < b.head ? lerp(2.6, 4, mv(b.really - 0.2, 0.8)) : lerp(4, 2.6, mv(b.head + 0.2, 0.9))}
        weight={600}
        color={OC}
        o={enter(t, b.average + 0.2) * end}
      >
        加权平均
      </T>
      <T x={50} y={19} size={5} weight={600} o={span(t, b.avg + 0.4, b.head, 0.5, 0.4)}>
        注意力
      </T>
      <T x={50} y={27} size={3.2} color={MUTED} o={span(t, b.sounds, b.head, 0.4, 0.4)}>
        听着像「关注」
      </T>
      <T x={48.5} y={35} size={3.4} anchor="end" o={span(t, b.really - 0.4, b.head, 0.4, 0.4)}>
        算的其实是
      </T>
      {/* one attention head: the whole set */}
      {PIPE.map((label, k) => (
        <React.Fragment key={k}>
          <Box x={PIPE_X(k)} y={30} w={20.5} h={6.4} o={enter(t, b.head + 0.2 + 0.45 * k) * end} stroke={k === 3 ? OC : MUTED} fill="none" />
          {k < 3 && (
            <T x={PIPE_X(k)} y={30} size={2.4} o={enter(t, b.head + 0.2 + 0.45 * k) * end}>
              {label}
            </T>
          )}
          {k > 0 && <Arrow x1={PIPE_X(k - 1) + 10.4} y1={30} x2={PIPE_X(k) - 10.4} y2={30} o={enter(t, b.head + 0.45 * k) * end} />}
        </React.Fragment>
      ))}
      <Svg>
        <path d="M3 35.6v1.4H93.5v-1.4M48.25 37v1.4" stroke={MUTED} strokeWidth={0.25} opacity={enter(t, b.wholeSet) * end} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - mv(b.wholeSet, 0.8)} />
      </Svg>
      <Term x={48.25} y={43.5} size={4.4} word="注意力头" o={enter(t, b.headWord) * end} scale={lerp(1.2, 1, spring(t, b.headWord))} />
    </>
  )
}

// ── chapter 4: why keys and values are kept apart ────────────────────────────

const K7 = HEAD.k[TARGET]
const K4 = RUN_EDIT.head.k[TARGET]
const V7 = HEAD.v[TARGET]
const V4 = RUN_EDIT.head.v[TARGET]
const C4: Pt = [8, 28]
const C4X = (i: number) => 25 + 7.8 * i
const view3 = (cx: number, yaw: number): View3 => ({ yaw, pitch: 0.38, scale: 1.85, cx, cy: 29.5 })
const SPACE_X = [59, 84]
const AXES: Vec3[][] = [
  [
    [-5.5, 0, 0],
    [5.5, 0, 0],
  ],
  [
    [0, -5.5, 0],
    [0, 5.5, 0],
  ],
  [
    [0, 0, -5.5],
    [0, 0, 5.5],
  ],
]
const ACC = { x: 67, w: 21 }

function Space({ cx, yaw, old, now, color, o, moved, hl = 0 }: { cx: number; yaw: number; old: number[]; now: number[]; color: string; o: number; moved: number; hl?: number }) {
  if (o <= 0.001) return null
  const v = view3(cx, yaw)
  const pt = (p: number[]) => project(v, [p[0], p[1], p[2]])
  const origin = project(v, [0, 0, 0])
  const a = pt(old)
  const z = pt(now)
  return (
    <Svg>
      <g opacity={o}>
        {AXES.map((ax, i) => {
          const p0 = project(v, ax[0])
          const p1 = project(v, ax[1])
          return <path key={i} d={`M${p0[0]} ${p0[1]}L${p1[0]} ${p1[1]}`} stroke={FAINT} strokeWidth={0.15} />
        })}
        {moved > 0.01 && <path d={`M${origin[0]} ${origin[1]}L${a[0]} ${a[1]}`} stroke={color} strokeWidth={0.5} strokeDasharray="0.8 0.7" opacity={0.55} />}
        <path d={`M${origin[0]} ${origin[1]}L${z[0]} ${z[1]}`} stroke={color} strokeWidth={0.75 + 0.4 * hl} />
        <circle cx={z[0]} cy={z[1]} r={1 + 0.3 * hl} fill={color} stroke="none" />
      </g>
    </Svg>
  )
}

function ChapterFour({ t, b, mv, still }: Ctx) {
  if (t < b.why3 - 0.2 || t > b.scale + 0.6) return null
  const inO = enter(t, b.why3, 0.5)
  const out = fade(t, b.scale - 0.45)
  const o = inO * out
  const split = mv(b.split - 0.2, 0.8)
  const partB = mv(b.tied, 0.8) // rows slide right, the matrices come in
  const merge = mv(b.share, 1.0)
  const both = mv(b.both - 0.1, 0.9)
  const ky = lerp(lerp(24.5, 17, split), 28, both)
  const vy = lerp(lerp(31.5, 39, split), 28, both)
  const shiftX = 14 * partB
  // the card and the numbers beside it change together, at the same frame: 乙4 from the edit until the tied
  // model comes in (which is shown on 乙7). The arrows swing over the next second.
  const edited = t >= b.edit && t < b.tied
  const digit = edited ? EDIT_DIGIT : RUN.pred
  const kNow = edited ? K4 : K7
  const vNow = edited ? V4 : V7
  const swing = mv(b.edit + 0.15, 0.9)
  const kArrow = K7.map((x, i) => lerp(x, K4[i], swing))
  const vArrow = V7.map((x, i) => lerp(x, V4[i], swing))
  const yaw = still ? 0.6 : 0.6 + 0.05 * (t - b.shift)
  const spaces = span(t, b.shift + 0.3, b.tied, 0.5, 0.5) * o
  const jobsO = (at: number) => span(t, at, b.shift + 0.2, 0.4, 0.4) * o
  const blocksO = enter(t, b.tied + 0.8, 0.5) * o
  const blockTop = (k: number) => lerp(k === 0 ? 14 : 36, 25, merge)
  const widen = mv(b.wider, 0.9)
  const acc = (row: number) => enter(t, row === 0 ? b.sameWidth + 0.6 : row === 1 ? b.half - 0.6 : b.retrain - 0.2, 0.4) * o
  const fill = [spring(t, b.sameWidth + 0.8), spring(t, b.half), spring(t, b.canLearn)]
  const accVal = [STAT.threeAccuracy, STAT.tiedAccuracy, STAT.wideTiedAccuracy]
  const accLabel = ["三套矩阵分开", `键值共用（种子 ${STAT.trainingSeed}）`, "键值共用，加长后再训练一次"]
  const tiedRowO = both > 0.5 ? 1 : 0
  return (
    <>
      <T x={96} y={7.6} size={2.4} anchor="end" color={MUTED} o={enter(t, b.why3 + 0.3) * out}>
        这个任务、这个小模型里
      </T>
      {/* 乙7 (later 乙4) */}
      <Box x={C4[0]} y={C4[1]} w={10} h={8} o={o} stroke={pulse(t, b.edit, 0.8) > 0.2 ? FG : MUTED} />
      <T x={C4[0]} y={C4[1]} size={3.6} weight={500} o={o}>
        乙<span className="tabular">{digit}</span>
      </T>
      {/* the matrices, from tied on */}
      <Svg>
        {[0, 1].map((k) => {
          const W = k === 0 ? TRAINED.Wk : TRAINED.Wv
          const color = k === 0 ? KC : VC
          return W.map((row, r) =>
            row.map((v, c) => {
              // merged: columns alternate between the two colours, the numbers are the tied model's one matrix
              const mergedColor = c % 2 === 0 ? KC : VC
              const f = merge > 0.95 ? cellFill(TIED_W[r][c], mergedColor) : cellFill(v, color)
              if (merge > 0.95 && k === 1) return null
              return <rect key={`${k}${r}${c}`} x={17 + 2 * c + 0.1} y={blockTop(k) + 2 * r + 0.1} width={1.8} height={1.8} rx={0.2} fill={f.fill} opacity={f.opacity * blocksO} stroke="none" />
            }),
          )
        })}
        <path d={`M${C4[0] + 5} 28L16.4 ${lerp(17, 28, merge)}M${C4[0] + 5} 28L16.4 ${lerp(39, 28, merge)}`} stroke={FAINT} strokeWidth={0.22} opacity={blocksO} />
        {[0, 1].map((k) => (
          <path key={k} d={`M${17 + 12 + 0.6} ${k === 0 ? lerp(17, 28, merge) : lerp(39, 28, merge)}L${C4X(0) + shiftX - 4.6} ${k === 0 ? ky : vy}`} stroke={FAINT} strokeWidth={0.22} opacity={blocksO * (k === 0 && both > 0.5 ? 1 : 0)} />
        ))}
        <path d={`M${C4[0] + 5} 28L${C4X(0) - 8.9} ${ky}M${C4[0] + 5} 28L${C4X(0) - 8.9} ${vy}`} stroke={FAINT} strokeWidth={0.22} opacity={o * (1 - partB)} />
      </Svg>
      <T x={23} y={22.5} size={2.4} color={MUTED} o={enter(t, b.share + 0.6) * o}>
        共用一套矩阵
      </T>
      {/* key and value of 乙: labels and numbers */}
      <T x={C4X(0) + shiftX - 7} y={ky} size={2.8} weight={600} color={KC} o={o * (1 - both)}>
        键
      </T>
      <T x={C4X(0) + shiftX - 7} y={vy} size={2.8} weight={600} color={VC} o={o * (1 - both)}>
        值
      </T>
      <Vec v={kNow} pos={(i) => [C4X(i) + shiftX, ky]} color={KC} o={o * (1 - tiedRowO)} />
      <Vec v={vNow} pos={(i) => [C4X(i) + shiftX, vy]} color={VC} o={o * (1 - tiedRowO)} />
      <Vec v={TIED_KEY} pos={(i) => [C4X(i) + shiftX, 28]} color={KC} o={o * tiedRowO} weight={500} />
      {/* the fourth number, when the vectors are made longer: a shape, not the wide model's numbers */}
      <Box x={C4X(3) + shiftX} y={28} w={6.4} h={3.4} o={widen * o} dash="0.6 0.5" rx={0.5} />
      <T x={C4X(1) + shiftX} y={23.4} size={2.4} color={MUTED} o={enter(t, b.both + 0.4) * o}>
        键 = 值<span style={{ opacity: enter(t, b.sameWidth) * (1 - widen) }}>，还是 {DK} 个数</span>
      </T>
      <T x={C4X(1) + shiftX} y={32.6} size={2.4} weight={500} o={enter(t, b.both + 0.4) * o}>
        同时带名字和数字
      </T>
      <T x={C4X(1) + shiftX + 2} y={37} size={2.4} color={MUTED} o={widen * o} className="tabular">
        键和值：{DK} → {STAT.wideDk} 个数
      </T>
      <T x={C4X(1) + shiftX + 2} y={40.6} size={2.4} color={MUTED} o={widen * o} className="tabular">
        输入：{STAT.dModel} → {STAT.wideDModel} 个数
      </T>
      {/* the jobs */}
      <T x={21.3} y={21.6} size={2.4} anchor="start" color={MUTED} o={jobsO(b.keyJob)}>
        给别人找的
      </T>
      <T x={35} y={21.6} size={2.4} anchor="start" weight={600} color={KC} o={jobsO(b.keyName)}>
        带上名字
      </T>
      <T x={21.3} y={43.6} size={2.4} anchor="start" color={MUTED} o={jobsO(b.valJob)}>
        给别人拿的
      </T>
      <T x={35} y={43.6} size={2.4} anchor="start" weight={600} color={VC} o={jobsO(b.valDigit)}>
        带上数字
      </T>
      {/* 乙7 → 乙4: where its key and value go */}
      <Space cx={SPACE_X[0]} yaw={yaw} old={K7} now={kArrow} color={KC} o={spaces} moved={swing} hl={pulse(t, b.keyStill, 1.2)} />
      <Space cx={SPACE_X[1]} yaw={yaw} old={V7} now={vArrow} color={VC} o={spaces} moved={swing} hl={pulse(t, b.valMoves, 1.2)} />
      <T x={SPACE_X[0]} y={11.4} size={2.6} color={KC} weight={600} o={spaces}>
        乙的键
      </T>
      <T x={SPACE_X[1]} y={11.4} size={2.6} color={VC} weight={600} o={spaces}>
        乙的值
      </T>
      <T x={SPACE_X[0]} y={49.5} size={2.6} o={enter(t, b.keyStill + 0.4) * spaces} className="tabular">
        几乎不动：{fmt(KEY_MOVE)}
      </T>
      <T x={SPACE_X[1]} y={49.5} size={2.6} weight={600} o={enter(t, b.valMoves + 0.4) * spaces} className="tabular">
        变了很多：{fmt(VALUE_MOVE)}
      </T>
      {/* accuracy on unseen rows */}
      <T x={ACC.x + 14} y={11.6} size={2.4} color={MUTED} o={acc(0)}>
        没见过的题目上的正确率
      </T>
      <T x={ACC.x + 14} y={15} size={2.4} color={MUTED} o={acc(0)} className="tabular">
        （{STAT.tests} 行）
      </T>
      <Svg>
        {[0, 1, 2].map((row) => (
          <g key={row} opacity={acc(row)}>
            <rect x={ACC.x} y={23.7 + 10.5 * row - 1.1} width={ACC.w} height={2.2} rx={0.5} fill={SUNK} stroke="none" />
            {fill[row] > 0 && <rect x={ACC.x} y={23.7 + 10.5 * row - 1.1} width={Math.max(0.3, ACC.w * accVal[row] * fill[row])} height={2.2} rx={0.5} fill={row === 1 ? BAD : FG} stroke="none" />}
          </g>
        ))}
      </Svg>
      {[0, 1, 2].map((row) => (
        <React.Fragment key={row}>
          <T x={ACC.x} y={20.3 + 10.5 * row} size={2.4} anchor="start" color={MUTED} o={acc(row)}>
            {accLabel[row]}
          </T>
          <T x={ACC.x + ACC.w + 1.4} y={23.7 + 10.5 * row} size={2.6} anchor="start" weight={600} color={row === 1 ? BAD : FG} o={acc(row) * enter(t, (row === 0 ? b.sameWidth + 0.8 : row === 1 ? b.half : b.canLearn) + 0.3)} className="tabular">
            {percent(accVal[row])}
          </T>
        </React.Fragment>
      ))}
      <T x={ACC.x} y={27.6 + 10.5} size={2.4} anchor="start" color={MUTED} o={enter(t, b.half + 0.8) * o} className="tabular">
        另{STAT.otherSeedCount === 5 ? "五" : STAT.otherSeedCount}个种子 {percent(STAT.tiedOtherSeeds.min)}–{percent(STAT.tiedOtherSeeds.max)}
      </T>
      <T x={ACC.x} y={48.4} size={2.4} anchor="start" color={MUTED} o={enter(t, b.canLearn + 0.6) * o} className="tabular">
        只训练了这一次（种子 {STAT.trainingSeed}）
      </T>
      {/* in this small model, apart is enough */}
      <T x={4} y={49.5} size={2.6} anchor="start" color={MUTED} o={enter(t, b.onSmall) * o}>
        这个小模型上：<span style={{ color: FG, fontWeight: 600, opacity: enter(t, b.enough - 0.6) }}>键和值分开，向量不用加长就够用</span>
      </T>
    </>
  )
}

// ── chapter 5: why divide by √d_k ────────────────────────────────────────────

const RIDGE = { x: 33, base: [26, 36, 46], h: 7.5, half: 23 }
const SOFT = { x0: 64, step: 3.2, w: 2.2, h: 8 }

function ChapterFive({ t, b, mv }: Ctx) {
  if (t < b.scale - 0.2 || t > b.caveat + 0.6) return null
  const inO = enter(t, b.scale, 0.5)
  const out = fade(t, b.caveat - 0.45)
  const o = inO * out
  const up = mv(b.spread - 0.2, 0.9) // the formula moves to the corner
  const shrink = mv(b.divNow + 0.2, 1.0)
  const zoom = mv(b.fixed - 0.6, 0.9)
  const plots = 1 - enter(t, b.sdpa, 0.5)
  const S = t >= b.spread - 1 ? dimSamples() : null
  const unit = lerp(RIDGE.half / (Z * Math.sqrt(256) * 0.75), RIDGE.half / (Z * 1.1), zoom) // stage units per unit of q·k
  const ticksWide = [-20, 0, 20]
  const ticksNarrow = [-2, 0, 2]
  const soft = mv(b.divNow + 0.6, 0.8)
  const fx = lerp(50, 17, up)
  const fy = lerp(21, 9, up)
  const fs = lerp(5, 3, up)
  const toFull = mv(b.sdpa, 0.9)
  return (
    <>
      {/* the formula */}
      <T x={lerp(fx, 50, toFull)} y={lerp(fy, 31, toFull)} size={lerp(fs, 3.6, toFull)} o={o * (1 - toFull)} scale={1 + 0.15 * pulse(t, b.divNow, 0.8)}>
        打分 <M>÷</M>{" "}
        <span style={{ opacity: 1 - enter(t, b.root - 0.3, 0.3) }}>
          <M>?</M>
        </span>
        <span style={{ opacity: enter(t, b.root - 0.2, 0.3), marginLeft: "-0.6em", color: SC }}>
          <M>√</M>
          <V>d</V>
          <sub>
            <V>k</V>
          </sub>
        </span>
      </T>
      <T x={50} y={27.5} size={2.6} color={MUTED} o={span(t, b.root, b.spread - 0.2, 0.4, 0.4)}>
        键的维度开根号
      </T>
      {/* d_k on 乙7's real key */}
      <Vec v={K7} pos={(i) => [42.2 + 7.8 * i, 36]} color={KC} o={span(t, b.dimMeans - 0.2, b.spread - 0.2, 0.4, 0.4)} />
      <Svg>
        <path d="M39 39.4v1H61v-1M50 40.4v1" stroke={MUTED} strokeWidth={0.22} opacity={span(t, b.dimMeans + 0.3, b.spread - 0.2, 0.4, 0.4)} />
      </Svg>
      <T x={50} y={44} size={2.6} o={span(t, b.dimMeans + 0.4, b.spread - 0.2, 0.4, 0.4)}>
        键里有 <span className="tabular">{DK}</span> 个数：<V>d</V>
        <sub>
          <V>k</V>
        </sub>{" "}
        = <M>{DK}</M>
      </T>
      {/* the paper's explanation, under its assumption */}
      <T x={4} y={15} size={2.4} anchor="start" color={MUTED} o={enter(t, b.explain) * o * plots}>
        论文的解释（Vaswani 等，2017）
      </T>
      <T x={4} y={51.6} size={2.4} anchor="start" color={MUTED} o={enter(t, b.random) * o * plots}>
        假设：<M>q</M>、<M>k</M> 里的数随机，各自独立、均值 <M>0</M>、方差 <M>1</M>（随机采样 <span className="tabular">{HIST.pairs}</span> 对）
      </T>
      {S &&
        S.map((d, r) => {
          const appear = enter(t, r === 0 ? b.bigger : r === 1 ? b.bigger + 0.8 : b.wider2, 0.5) * o * plots
          if (appear <= 0.001) return null
          const f = lerp(Math.sqrt(d.dk), 1, shrink) // q·k = z·√d_k; divided, z itself
          const n = d.shape.length
          const xOf = (k: number) => RIDGE.x + (-Z + ((k + 0.5) * 2 * Z) / n) * f * unit
          const base = RIDGE.base[r]
          const pts = d.shape.map((s, k) => `${Math.max(RIDGE.x - RIDGE.half - 4, Math.min(RIDGE.x + RIDGE.half + 4, xOf(k))).toFixed(2)} ${(base - RIDGE.h * s).toFixed(2)}`)
          const left = Math.max(RIDGE.x - RIDGE.half - 4, xOf(-0.5))
          const right = Math.min(RIDGE.x + RIDGE.half + 4, xOf(n - 0.5))
          return (
            <Svg key={d.dk}>
              <g opacity={appear}>
                <path d={`M${RIDGE.x - RIDGE.half - 1} ${base}H${RIDGE.x + RIDGE.half + 1}`} stroke={FAINT} strokeWidth={0.18} />
                <path d={`M${left.toFixed(2)} ${base}L${pts.join("L")}L${right.toFixed(2)} ${base}Z`} fill={SC} fillOpacity={0.25} stroke={SC} strokeWidth={0.25} />
              </g>
            </Svg>
          )
        })}
      {S &&
        S.map((d, r) => (
          <T key={d.dk} x={4} y={RIDGE.base[r] - 4.2} size={2.4} anchor="start" color={MUTED} o={enter(t, r === 0 ? b.bigger : r === 1 ? b.bigger + 0.8 : b.wider2, 0.5) * o * plots} className="tabular">
            <V>d</V>
            <sub>
              <V>k</V>
            </sub>{" "}
            = {d.dk}
          </T>
        ))}
      {ticksWide.map((v) => (
        <T key={`w${v}`} x={RIDGE.x + v * unit} y={48.4} size={2.4} color={FAINT} o={enter(t, b.bigger) * (1 - zoom) * o * plots * (Math.abs(v * unit) <= RIDGE.half + 2 ? 1 : 0)} className="tabular">
          {v === 0 ? "0" : String(v).replace("-", "−")}
        </T>
      ))}
      {ticksNarrow.map((v) => (
        <T key={`n${v}`} x={RIDGE.x + v * unit} y={48.4} size={2.4} color={FAINT} o={zoom * o * plots} className="tabular">
          {v === 0 ? "0" : String(v).replace("-", "−")}
        </T>
      ))}
      <T x={4} y={48.4} size={2.4} anchor="start" color={MUTED} o={enter(t, b.bigger) * o * plots}>
        <M>q·k</M>
        <span style={{ opacity: shrink }}>
          {" "}
          <M>÷ √</M>
          <V>d</V>
          <sub>
            <V>k</V>
          </sub>
        </span>
      </T>
      {/* softmax over eight random keys: one bar takes nearly all of it, until the scores are divided */}
      <T x={96.5} y={15} size={2.4} anchor="end" color={MUTED} o={enter(t, b.apart - 0.3) * o * plots}>
        softmax 后的 <span className="tabular">{HIST.keys}</span> 个权重：
        <span style={{ color: FG, fontWeight: 500 }}>{t < b.divNow + 0.6 ? "不缩放" : "除以 √dₖ 之后"}</span>
      </T>
      {S &&
        S.map((d, r) => {
          const appear = enter(t, b.apart + 0.15 * r, 0.4) * o * plots
          if (appear <= 0.001) return null
          const w = d.raw.map((x, i) => lerp(x, d.scaled[i], soft))
          const top = Math.max(...w)
          const hot = r === 2 ? pulse(t, b.onlyOne, 1.2) : 0
          return (
            <React.Fragment key={d.dk}>
              <Svg>
                <g opacity={appear}>
                  <path d={`M${SOFT.x0 - 0.8} ${RIDGE.base[r]}H${SOFT.x0 + 8 * SOFT.step}`} stroke={FAINT} strokeWidth={0.18} />
                  {w.map((x, i) => (
                    <rect key={i} x={SOFT.x0 + i * SOFT.step} y={RIDGE.base[r] - Math.max(0.15, SOFT.h * x)} width={SOFT.w} height={Math.max(0.15, SOFT.h * x)} rx={0.3} fill={WC} stroke={x === top && hot > 0.05 ? FG : "none"} strokeWidth={0.3} />
                  ))}
                </g>
              </Svg>
              <T x={96.5} y={RIDGE.base[r] - 1.2} size={2.6} anchor="end" weight={r === 2 ? 600 : 400} o={appear} scale={1 + 0.2 * hot} className="tabular">
                {fmt(top)}
              </T>
            </React.Fragment>
          )
        })}
      {/* the paper's guess, said to be one */}
      <T x={80} y={7.4} size={2.4} weight={600} o={span(t, b.guess, b.divNow + 0.4, 0.4, 0.4) * o * plots}>
        论文的猜测（Vaswani 等，2017）
      </T>
      <T x={80} y={10.9} size={2.4} color={MUTED} o={span(t, b.tiny, b.divNow + 0.4, 0.4, 0.4) * o * plots}>
        维度大又不缩放时，梯度会变得极小
      </T>
      {/* scaled dot-product attention */}
      <Term x={50} y={20} size={4.4} word="缩放点积注意力" o={enter(t, b.sdpaWord) * o} scale={lerp(1.15, 1, spring(t, b.sdpaWord))} />
      <T x={50} y={31} size={3.6} o={enter(t, b.sdpa + 0.4, 0.6) * o}>
        <M>softmax</M>
        <M>(</M>
        <Frac2 top={<><V>Q</V><V>K</V><sup><M>⊤</M></sup></>} bottom={<><M>√</M><V>d</V><sub><V>k</V></sub></>} />
        <M>)</M>
        <V>V</V>
      </T>
      <T x={50} y={40} size={2.4} color={MUTED} o={enter(t, b.sdpaWord + 0.3) * o}>
        Vaswani 等，2017，Attention Is All You Need
      </T>
    </>
  )
}

/** A small stacked fraction for the formula. */
function Frac2({ top, bottom }: { top: React.ReactNode; bottom: React.ReactNode }) {
  return (
    <span className="mx-[0.15em] inline-flex flex-col items-center align-middle" style={{ fontSize: "0.8em", gap: "0.12em" }}>
      <span>{top}</span>
      <span className="h-[0.06em] w-full min-w-[1.6em] rounded-full bg-current" />
      <span>{bottom}</span>
    </span>
  )
}

// ── chapter 6: don't over-read it, then try it ───────────────────────────────

const LABS = [
  { title: "一次注意力是怎么算的", sub: "换一换提问，看哪些数会变", at: "stepThrough" },
  { title: "把分工拆坏", sub: "看权重和答案怎么变", at: "breakIt" },
  { title: "少给一两套矩阵，从头训练", sub: "看还能不能学会", at: "fewer" },
  { title: "维度越大，点积的波动越大", sub: "拖动维度，看不缩放会怎样", at: "dims" },
] as const
const LAB_AT = (i: number): Pt => [100 + (i % 2 === 0 ? 28 : 72), i < 2 ? 21 : 38.5]
const DIAG = { tx: 9, ty: (j: number) => 14 + 7 * j, q: [38, 24.5] as Pt }
const W_YI = HEAD.weights[TARGET]
/** part 1: the one weight, large and centred */
const P1 = { x0: 22, w: 46, y: 20 }

function ChapterSix({ t, b, mv, still }: Ctx) {
  if (t < b.caveat - 0.2) return null
  const inO = enter(t, b.caveat, 0.5)
  const toy = mv(b.toy, 1.0) // the bar becomes the diagram's line
  const statements = 1 - enter(t, b.toy, 0.5)
  const cam = camera(t, [{ t: 0, x: 50, y: 28.125, zoom: 1 }, { t: b.lab1 - 0.2, x: 150, y: 28.125, zoom: 1, dur: 1.1 }], still)
  // the bar: from (6, 21) to its length, then the line from 问乙 to 乙7
  const barA: Pt = lerpPt([P1.x0, P1.y], [DIAG.q[0] - 3.4, DIAG.q[1]], toy)
  const barZ: Pt = lerpPt([P1.x0 + P1.w * W_YI, P1.y], [DIAG.tx + 5.5, DIAG.ty(TARGET)], toy)
  const entries = TOKENS.slice(0, ASKER)
  const here = 1 - enter(t, b.lab1 + 0.9, 0.3) // parts 1 and 2, gone once the camera has panned away
  return (
    <>
      <World cam={cam}>
        {/* part 1: one weight, and what it is not */}
        <T x={P1.x0} y={13} size={3} anchor="start" color={MUTED} o={inO * statements}>
          乙7 的注意力权重
        </T>
        <Svg>
          <rect x={P1.x0} y={P1.y - 2} width={P1.w} height={4} rx={1} fill={SUNK} stroke="none" opacity={inO * statements} />
          <path d={`M${barA[0]} ${barA[1]}L${barZ[0]} ${barZ[1]}`} stroke={WC} strokeWidth={lerp(4, 0.15 + 2.2 * W_YI, toy)} strokeLinecap={toy > 0.5 ? "round" : "butt"} opacity={inO * enter(t, b.caveat + 0.3) * here} />
        </Svg>
        <T x={P1.x0 + P1.w + 2} y={P1.y} size={4.6} anchor="start" weight={600} color={WC} o={inO * statements} scale={1 + 0.15 * pulse(t, b.high, 0.8)} className="tabular">
          {fmt(W_YI)}
        </T>
        <T x={50} y={32} size={4.6} weight={600} o={enter(t, b.notReason) * statements} scale={lerp(1.15, 1, spring(t, b.notReason))}>
          <span style={{ color: BAD }}>≠</span> 模型依据了它
        </T>
        <T x={50} y={40} size={3.6} o={enter(t, b.coef) * statements}>
          = 加权平均里的系数
        </T>
        <T x={50} y={47.5} size={3} color={MUTED} o={enter(t, b.debate) * statements}>
          能不能当作解释：研究者有争论
        </T>
        {/* part 2: the clean picture of one head */}
        <Svg>
          {entries.map((_, j) =>
            j === TARGET ? null : (
              <path key={j} d={`M${DIAG.q[0] - 3.4} ${DIAG.q[1]}L${DIAG.tx + 5.5} ${DIAG.ty(j)}`} stroke={WC} strokeWidth={0.15 + 2.2 * HEAD.weights[j]} opacity={enter(t, b.toy + 0.6) * (0.35 + 0.65 * HEAD.weights[j])} />
            ),
          )}
        </Svg>
        {entries.map((tok, j) => (
          <T key={j} x={DIAG.tx} y={DIAG.ty(j)} size={2.6} anchor="start" weight={j === TARGET ? 600 : 400} color={j === TARGET ? FG : MUTED} o={enter(t, b.toy + 0.4 + 0.06 * j) * here}>
            {tok}
          </T>
        ))}
        <T x={DIAG.q[0]} y={DIAG.q[1]} size={2.6} anchor="start" weight={600} o={enter(t, b.toy + 0.4) * here}>
          {TOKENS[ASKER]}
        </T>
        <T x={DIAG.q[0] + 2.8} y={29.4} size={2.4} color={MUTED} o={enter(t, b.toy + 0.8) * here}>
          权重
        </T>
        <T x={52} y={19} size={3} anchor="start" weight={600} o={enter(t, b.oneHead) * here}>
          只有一个注意力头、只学一件事
        </T>
        <T x={52} y={26} size={2.6} anchor="start" color={MUTED} o={enter(t, b.clean) * here}>
          所以图才这么干净
        </T>
        <T x={52} y={34} size={2.6} anchor="start" weight={600} color={BAD} o={enter(t, b.dont) * here}>
          别拿这张图推断真实语言模型里的头
        </T>
        {/* part 3: the four experiments below */}
        {LABS.map((lab, i) => {
          const [x, y] = LAB_AT(i)
          const appear = enter(t, b.labs + 0.15 * i, 0.4)
          const on = enter(t, b[lab.at] - 0.1, 0.3)
          return (
            <React.Fragment key={lab.title}>
              <Box x={x} y={y} w={40} h={13.5} o={appear} stroke={on > 0.5 ? FG : MUTED} sw={0.25 + 0.15 * on} fill={on > 0.5 ? SUNK : BG} />
              <T x={x - 18.4} y={y - 2.6} size={2.4} anchor="start" color={MUTED} o={appear} className="tabular">
                {i + 1}
              </T>
              <T x={x + 1} y={y - 2.4} size={2.6} weight={600} o={appear} scale={1 + 0.06 * pulse(t, b[lab.at], 0.8)}>
                {lab.title}
              </T>
              <T x={x} y={y + 2.8} size={2.4} color={MUTED} o={appear * on}>
                {lab.sub}
              </T>
            </React.Fragment>
          )
        })}
        <T x={150} y={51} size={2.4} color={MUTED} o={enter(t, b.dims + 1.6)} dy={still ? 0 : Math.sin(t * 3) * 0.3}>
          往下，动手试试
        </T>
      </World>
    </>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────

function Stage(props: StageProps) {
  const { t, still } = props
  const ctx: Ctx = { ...props, mv: (at, dur = 0.9) => (still ? (t >= at ? 1 : 0) : easeInOut((t - at) / dur)) }
  return (
    <>
      <ChapterOne {...ctx} />
      <ChapterTwo {...ctx} />
      <ChapterThree {...ctx} />
      <ChapterFour {...ctx} />
      <ChapterFive {...ctx} />
      <ChapterSix {...ctx} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

export const film: LessonFilmDef = {
  title: "查询、键、值",
  audio,
  timing,
  // the question reaching every entry, the weights just grown: the lesson in one frame
  poster: timing.beats.weights + 1.4,
  Stage,
  chapters: CHAPTERS,
}

export default function QkvFilm() {
  return <LessonFilm film={film} />
}
