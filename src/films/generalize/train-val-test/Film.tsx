import { trace } from "@/lab/colors"
import { ALARM_GOAL, ALARM_VAL, ALL_GOOD, countsAt, ratesOf, valProbs, alarmModel } from "@/widgets/generalize/tvt-alarm"
import { FRESH, RADII, REPORT, ROWS, SPLITS, coinFlipPick, logits, scores, trainModel, truth, type Model } from "@/widgets/generalize/tvt"
import { pct0 } from "@/widgets/generalize/tvt-format"
import { KIND_COLORS, SEEN_COLOR } from "@/widgets/generalize/tvt-plots"
import { BAD_COLOR, GOOD_COLOR, ALARM_COLOR, LAB_TITLE as ALARM_TITLE } from "@/widgets/generalize/AlarmLab"
import { LAB_TITLE as LEAK_TITLE, SEEN_SWITCH, SPLIT_LABELS, TEST_BUTTON } from "@/widgets/generalize/LeakLab"
import { LessonFilm } from "../../LessonFilm"
import { ChapterMark, Svg, T, Term, chaptersOf, clamp01, easeInOut, enter, lerp, pulse, spring, type LessonFilmDef, type StageProps } from "../../kit"
import audio from "./audio.mp3"
import script from "./film.json"
import timing from "./timing.json"

/*
 * 怎么算学会了, 4 min 4 s (draft timing, no voice yet), five chapters. The lesson's own data carries the film: the
 * 450 rows (150 samples measured three times) on the plane, the report's classifier (rows shuffled, radius 0.07)
 * behind them; then the same rows as a table cut into three parts; the parts of the second experiment; the plane
 * again for the leak.
 *
 * 1 训练集上的分数不算数
 *   the training rows of the report fade in on the plane, the report card on the right: 训练集 100% → 学会了吗 →
 *   不一定: the classifier's regions draw in behind the dots, islands round single dots → 噪声: rings on training rows
 *   whose kind is the less likely one where they sit, each inside its own island → 没见过的数据: new samples drop in,
 *   the ones the classifier gets wrong are crossed.
 * 2 训练集、验证集、测试集      carried by the dots, which fly off the plane into a table, three rows a sample
 *   分成三份: the table splits 18 : 6 : 6 columns (the report's shuffle) → 训练集 (Term) under the first block →
 *   the blocks glide up into a strip; two knobs, 学习率 and 有多灵活, 超参数 (Term) → 验证集 (Term): seven small maps,
 *   the report's seven classifiers, each with its validation bar (no numbers), the best one framed → 测试集 (Term):
 *   the third block gets a lock, 只用一次 → 挑选本身会抬高: an arrow on the best bar → the maps go, a hundred bars of
 *   classifiers on coin-flip labels (the dashed line is 50%), the best one lit: 67% → beside it, its test bar: 48%.
 * 3 准确率会骗人              a cut (new chapter): the second experiment's 2000 validation parts, 5% defective
 *   次品 5% → 全判合格: the plane tinted, 准确率 95% (Term), 一个次品都没抓到: the red dots pulse → 召回率, 精确率
 *   (Terms) as two fractions in words → the alarm line at 0.5 with its region (概率, 阈值) → 阈值放低: the line slides
 *   down, two bars (recall up, precision down, no numbers: the experiment's goal asks for them) → 哪种错更贵.
 * 4 数据泄漏                  a cut: the plane again, the report's training rows and validation rows
 *   数据泄漏 (Term) → one sample, magnified in an inset (its three rows a few thousandths apart) → tags 训练 训练
 *   验证 (the report's shuffle) → the classifier's island round the two training rows covers the validation row:
 *   白送 → the report is named, its numbers are left to the page (the prediction is about them) → three more ways to
 *   leak, one after another → a web page with a test question in it, then taken into the training data: 数据污染 (Term).
 * 5 接下来动手做什么          carried by the plane: bubbles round every training row, the radius shrinking to the
 *   report's, the islands back → the closing card (fade): the two experiments by their titles on the page, their
 *   steps, what to watch.
 *
 * Every number on screen comes from @/widgets/generalize (the experiments' own data and models); film.test.ts checks
 * the ones the narration says. Times come only from beats (b.*). Models are trained the first time a frame needs
 * them (the page's experiment usually has them cached by then).
 */

const CHAPTERS = chaptersOf(script, timing)

// ── colours: the experiments' ────────────────────────────────────────────────
const FG = "var(--foreground)"
const MUTED = "var(--muted-foreground)"
const FAINT = "var(--faint-foreground)"
const K0 = KIND_COLORS[0]
const K1 = KIND_COLORS[1]
const VAL_C = trace.second // the validation set, as in the experiment's curve
const TEST_C = trace.third
const TRAIN_C = trace.weights
const WRONG = trace.error

const during = (t: number, a: number, z: number, fin = 0.45, fout = 0.4) => Math.min(enter(t, a, fin), 1 - enter(t, z, fout))
const move = (t: number, at: number, dur: number, still: boolean) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut((t - at) / dur))
const fx = (v: number) => v.toFixed(2)

// ── the numbers: computed from the experiments' data, lazily ────────────────
const report = () => trainModel(REPORT.mode, REPORT.radius)
const reportScores = () => scores(report())
const COIN = coinFlipPick()
const split = SPLITS[REPORT.mode]
const trainSet = new Set(split.train)
const valSet = new Set(split.val)

/** Training rows whose kind is the less likely one where they sit: what a memorising model learns as if it were rule. */
const NOISY = split.train.filter((i) => (truth(ROWS[i].x[0], ROWS[i].x[1]) > 0.5 ? 1 : 0) !== ROWS[i].y)
/** The new samples chapter 1 drops in. */
const FRESH_SHOWN = FRESH.slice(0, 140)

/**
 * The sample chapter 4 magnifies: two rows in training, one in validation (the report's shuffle), a kind that is the
 * less likely one where it sits, nearest the middle of the plane.
 */
export const TRIPLE = (() => {
  const byItem = new Map<number, number[]>()
  ROWS.forEach((r, i) => byItem.set(r.item, [...(byItem.get(r.item) ?? []), i]))
  const ok = [...byItem.values()].filter((rows) => {
    const inTrain = rows.filter((i) => trainSet.has(i)).length
    const inVal = rows.filter((i) => valSet.has(i)).length
    const r = ROWS[rows[0]]
    return inTrain === 2 && inVal === 1 && (truth(r.x[0], r.x[1]) > 0.5 ? 1 : 0) !== r.y
  })
  ok.sort((a, b) => Math.hypot(...ROWS[a[0]].x) - Math.hypot(...ROWS[b[0]].x))
  const rows = ok[0]
  return { rows, train: rows.filter((i) => trainSet.has(i)), val: rows.find((i) => valSet.has(i))! }
})()

/** For the tests: what the picture shows next to what the narration says. */
export function filmNumbers() {
  const s = reportScores()
  const tripleZ = logits(
    report(),
    TRIPLE.rows.map((i) => ROWS[i].x),
  )
  return {
    reportRadius: REPORT.radius,
    reportTrain: s.train,
    reportVal: s.val,
    reportFresh: s.fresh,
    coin: { n: COIN.valAcc.length, best: COIN.bestVal, test: COIN.bestTest },
    parts: { n: ALARM_VAL.length, bad: ALARM_VAL.filter((p) => p.y).length, allGood: ratesOf(ALL_GOOD).accuracy },
    triple: { rows: TRIPLE.rows, kinds: TRIPLE.rows.map((i) => ROWS[i].y), predicted: Array.from(tripleZ, (z) => (z > 0 ? 1 : 0)) },
    noisy: NOISY.length,
    noisyRight: (() => {
      const z = logits(
        report(),
        NOISY.map((i) => ROWS[i].x),
      )
      return NOISY.filter((i, k) => (z[k] > 0 ? 1 : 0) === ROWS[i].y).length
    })(),
    blocks: { train: split.train.length, val: split.val.length, test: split.test.length },
  }
}

// ── the plane ────────────────────────────────────────────────────────────────
interface View {
  cx: number
  cy: number
  /** stage units per data unit */
  k: number
}
const LO = -1.1
const HI = 1.1
const at = (v: View, x: number, y: number): [number, number] => [v.cx + x * v.k, v.cy - y * v.k]
const PLANE_L: View = { cx: 28, cy: 29.5, k: 21 / 1.1 }

const regionCache = new Map<string, [string, string]>()
/** Where a model says each kind, as two paths of cells in data units (y up), over a square round (x0, y0). */
function regions(m: Model, x0 = 0, y0 = 0, half = 1.1, cells = 44): [string, string] {
  const key = `${m.mode}:${m.radius}:${x0}:${y0}:${half}:${cells}`
  const hit = regionCache.get(key)
  if (hit) return hit
  const step = (2 * half) / cells
  const pts: [number, number][] = []
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([x0 - half + (i + 0.5) * step, y0 - half + (j + 0.5) * step])
  const z = logits(m, pts)
  const d: [string, string] = ["", ""]
  const w = step * 1.04
  pts.forEach(([x, y], n) => {
    d[z[n] > 0 ? 1 : 0] += `M${(x - step / 2).toFixed(4)} ${(y - step / 2).toFixed(4)}h${w.toFixed(4)}v${w.toFixed(4)}h${(-w).toFixed(4)}z`
  })
  regionCache.set(key, d)
  return d
}

function Regions({ v, m, o, x0, y0, half, cells }: { v: View; m: Model; o: number; x0?: number; y0?: number; half?: number; cells?: number }) {
  if (o <= 0.002) return null
  const [d0, d1] = regions(m, x0, y0, half, cells)
  return (
    <g transform={`translate(${fx(v.cx)} ${fx(v.cy)}) scale(${v.k.toFixed(4)} ${(-v.k).toFixed(4)})`} opacity={o} stroke="none">
      <path d={d0} fill={K0} opacity={0.17} />
      <path d={d1} fill={K1} opacity={0.22} />
    </g>
  )
}

function Frame({ v, o }: { v: View; o: number }) {
  const [x0, y0] = at(v, LO, HI)
  const s = (HI - LO) * v.k
  return <rect x={x0} y={y0} width={s} height={s} fill="none" stroke="var(--border)" strokeWidth={0.2} opacity={o} />
}

function Dots({ v, rows, o, r = 0.55 }: { v: View; rows: number[]; o: number; r?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o} stroke="none">
      {rows.map((i) => {
        const [x, y] = at(v, ROWS[i].x[0], ROWS[i].x[1])
        return <circle key={i} cx={fx(x)} cy={fx(y)} r={r} fill={KIND_COLORS[ROWS[i].y]} />
      })}
    </g>
  )
}

function Rings({ v, rows, o, r = 0.8 }: { v: View; rows: number[]; o: number; r?: number }) {
  if (o <= 0.002) return null
  return (
    <g opacity={o}>
      {rows.map((i) => {
        const [x, y] = at(v, ROWS[i].x[0], ROWS[i].x[1])
        return <circle key={i} cx={fx(x)} cy={fx(y)} r={r} fill="var(--background)" stroke={KIND_COLORS[ROWS[i].y]} strokeWidth={0.32} />
      })}
    </g>
  )
}

function Lock({ x, y, s = 1, o = 1, color = FG }: { x: number; y: number; s?: number; o?: number; color?: string }) {
  return (
    <g opacity={o} transform={`translate(${fx(x)} ${fx(y)}) scale(${s})`} stroke={color} strokeWidth={0.45} fill="none">
      <rect x={-1.6} y={-0.4} width={3.2} height={2.6} rx={0.3} fill="var(--background)" />
      <path d="M-1 -0.4 V-1.4 A1 1 0 0 1 1 -1.4 V-0.4" />
    </g>
  )
}

function Knob({ x, y, r, a, o = 1, color }: { x: number; y: number; r: number; a: number; o?: number; color: string }) {
  return (
    <g opacity={o}>
      <circle cx={x} cy={y} r={r} fill="var(--background)" stroke={color} strokeWidth={0.45} />
      <line x1={x} y1={y} x2={x + r * 0.8 * Math.sin(a)} y2={y - r * 0.8 * Math.cos(a)} stroke={color} strokeWidth={0.5} strokeLinecap="round" />
    </g>
  )
}

// ── the stage ────────────────────────────────────────────────────────────────
function Stage({ t, b, still }: StageProps) {
  return (
    <>
      <ChapterOne t={t} b={b} still={still} />
      <ChapterTwo t={t} b={b} still={still} />
      <ChapterThree t={t} b={b} still={still} />
      <ChapterFour t={t} b={b} still={still} />
      <ChapterFive t={t} b={b} still={still} />
      <ChapterMark t={t} chapters={CHAPTERS} />
    </>
  )
}

// ── 1 训练集上的分数不算数 ────────────────────────────────────────────────────
function ChapterOne({ t, b }: StageProps) {
  if (t > b.three + 3) return null
  const v = PLANE_L
  const gone = 1 - enter(t, b.three + 0.1, 0.5)
  const shown = enter(t, 0.3, 0.8)
  const regionsO = enter(t, b.notSure + 0.3, 1.2) * gone
  const freshO = enter(t, b.unseen - 0.1, 0.5) * (1 - enter(t, b.three - 0.4, 0.5))
  const m = report()
  const z = regionsO > 0.002 || freshO > 0.002 ? logits(
    m,
    FRESH_SHOWN.map((f) => f.x),
  ) : null
  const s = reportScores()
  return (
    <>
      <Svg>
        <Frame v={v} o={shown * gone} />
        <Regions v={v} m={m} o={regionsO} />
        <Dots v={v} rows={split.train} o={shown * gone} />
        {/* the noise: rows of the less likely kind where they sit, which the classifier still gets right */}
        <g opacity={enter(t, b.noise - 0.1, 0.4) * (1 - enter(t, b.exam, 0.4))}>
          {NOISY.map((i) => {
            const [x, y] = at(v, ROWS[i].x[0], ROWS[i].x[1])
            return <circle key={i} cx={fx(x)} cy={fx(y)} r={1.5} fill="none" stroke={MUTED} strokeWidth={0.3} />
          })}
        </g>
        {/* the new samples, the wrong ones crossed */}
        {z && (
          <g>
            {FRESH_SHOWN.map((f, n) => {
              const [x, y] = at(v, f.x[0], f.x[1])
              const land = enter(t, b.unseen + (n % 14) * 0.06, 0.3) * freshO
              const wrong = (z[n] > 0 ? 1 : 0) !== f.y
              return (
                <g key={n} opacity={land}>
                  <rect x={fx(x - 0.55)} y={fx(y - 0.55)} width={1.1} height={1.1} fill="var(--background)" stroke={KIND_COLORS[f.y]} strokeWidth={0.3} transform={`rotate(45 ${fx(x)} ${fx(y)})`} />
                  {wrong && <path d={`M${fx(x - 0.9)} ${fx(y - 0.9)}L${fx(x + 0.9)} ${fx(y + 0.9)}M${fx(x - 0.9)} ${fx(y + 0.9)}L${fx(x + 0.9)} ${fx(y - 0.9)}`} stroke={WRONG} strokeWidth={0.35} opacity={enter(t, b.unseen + 1.2, 0.4)} />}
                </g>
              )
            })}
          </g>
        )}
      </Svg>
      {/* the report card */}
      <T x={60} y={13} size={2.6} anchor="start" color={MUTED} o={enter(t, 0.6, 0.5) * gone}>
        交来的分类器
      </T>
      <T x={60} y={19.5} size={3} anchor="start" o={enter(t, b.trainAll - 0.2, 0.4) * gone}>
        训练数据上 <span className="tabular" style={{ fontWeight: 600, fontSize: "1.5em", color: TRAIN_C }}>{pct0(s.train)}</span>
      </T>
      <T x={60} y={27} size={3} anchor="start" weight={600} o={during(t, b.learned - 0.1, b.notSure)}>
        这算学会了吗？
      </T>
      <T x={60} y={27} size={2.8} anchor="start" o={during(t, b.memorize - 0.2, b.unseen - 0.2)}>
        灵活的模型能把训练数据<span style={{ fontWeight: 600 }}>背下来</span>
      </T>
      <T x={60} y={32.5} size={2.6} anchor="start" color={MUTED} o={during(t, b.noise - 0.1, b.unseen - 0.2)}>
        连少见类别也背了：
      </T>
      <T x={60} y={36.5} size={2.6} anchor="start" color={MUTED} o={during(t, b.noise - 0.1, b.unseen - 0.2)}>
        圈出的点在那一带
      </T>
      <T x={60} y={40.5} size={2.6} anchor="start" color={MUTED} o={during(t, b.noise - 0.1, b.unseen - 0.2)}>
        本来少见，照样判对
      </T>
      <T x={60} y={44} size={2.4} anchor="start" color={MUTED} o={enter(t, 1.2, 0.5) * gone}>
        一个点是一条记录，颜色是真实类别
      </T>
      <T x={60} y={48} size={2.4} anchor="start" color={MUTED} o={enter(t, b.notSure + 0.3, 0.5) * gone}>
        背景的颜色是分类器的判断
      </T>
      <T x={60} y={27} size={2.8} anchor="start" weight={600} o={enter(t, b.unseen - 0.1, 0.4) * (1 - enter(t, b.three - 0.4, 0.4))}>
        拿没见过的数据去考
      </T>
      <T x={60} y={32.5} size={2.6} anchor="start" color={MUTED} o={enter(t, b.unseen + 1.2, 0.4) * (1 - enter(t, b.three - 0.4, 0.4))}>
        空心菱形：另抽的模拟新样本
      </T>
      <T x={60} y={36.5} size={2.6} anchor="start" color={MUTED} o={enter(t, b.unseen + 1.2, 0.4) * (1 - enter(t, b.three - 0.4, 0.4))}>
        <span style={{ color: WRONG }}>叉</span>：分错的
      </T>
    </>
  )
}

// ── 2 训练集、验证集、测试集 ──────────────────────────────────────────────────
const CELL = 1.9
const GRID_ROWS = 15
const GAP = 4.5
/** Where row i sits in the table: unsplit (column-major, three rows a sample one above another) and split. */
const TABLE = (() => {
  const cols = Math.ceil(ROWS.length / GRID_ROWS)
  const x0 = 50 - (cols * CELL) / 2
  const y0 = 13
  const whole = ROWS.map((_, i) => [x0 + (Math.floor(i / GRID_ROWS) + 0.5) * CELL, y0 + ((i % GRID_ROWS) + 0.5) * CELL] as [number, number])
  const parts = [split.train, split.val, split.test]
  const widths = parts.map((p) => Math.ceil(p.length / GRID_ROWS) * CELL)
  const total = widths.reduce((a, c) => a + c, 0) + 2 * GAP
  const starts = [50 - total / 2, 50 - total / 2 + widths[0] + GAP, 50 - total / 2 + widths[0] + widths[1] + 2 * GAP]
  const cut: [number, number][] = new Array(ROWS.length)
  const part: number[] = new Array(ROWS.length)
  parts.forEach((p, k) =>
    p.forEach((i, n) => {
      cut[i] = [starts[k] + (Math.floor(n / GRID_ROWS) + 0.5) * CELL, y0 + ((n % GRID_ROWS) + 0.5) * CELL]
      part[i] = k
    }),
  )
  const blocks = parts.map((_, k) => ({ x0: starts[k], x1: starts[k] + widths[k], mid: starts[k] + widths[k] / 2 }))
  return { whole, cut, part, blocks, y0, y1: y0 + GRID_ROWS * CELL }
})()
/** The strip the table becomes: each part scaled about its own middle and moved to its own place at the top. */
const STRIP = { k: 0.5, y0: 6, centers: [33, 55, 69] }
function strip(x: number, y: number, part: number, p: number): [number, number] {
  const bx = TABLE.blocks[part].mid
  return [lerp(x, STRIP.centers[part] + (x - bx) * STRIP.k, p), lerp(y, STRIP.y0 + (y - TABLE.y0) * STRIP.k, p)]
}
const STRIP_BOTTOM = STRIP.y0 + (TABLE.y1 - TABLE.y0) * STRIP.k

/** The report's seven classifiers (rows shuffled), for 「各训练一个模型，比一比」: small maps and validation bars. */
const MAP_HALF = 4.6
const MAPS = RADII.map((r, i) => ({ r, x: 16 + i * 12, y: 31.5 }))
const BAR = { base: 48, h: 11, lo: 0.8 }
const barH = (acc: number) => (clamp01((acc - BAR.lo) / (1 - BAR.lo)) * BAR.h)

/** A hundred classifiers on coin-flip labels: the field of bars, and the panel the best one moves to. */
const COIN_BAR = { base: 48, h: 26, x0: 8, step: 0.6 }
const coinX = (i: number) => COIN_BAR.x0 + i * COIN_BAR.step
const coinY = (a: number) => COIN_BAR.base - a * COIN_BAR.h
const PANEL = { val: 76, test: 90, w: 3.4 }

function ChapterTwo({ t, b, still }: StageProps) {
  if (t < b.three - 0.5 || t > b.rare + 0.5) return null
  const out = 1 - enter(t, b.rare - 0.6, 0.5)
  const fly = move(t, b.three + 0.1, 1.6, still)
  const cut = move(t, b.split, 1.2, still)
  const lift = move(t, b.byHand - 0.4, 1.2, still)
  const tableO = 1 - enter(t, b.extreme - 0.2, 0.4)
  const v = PLANE_L
  const termAt = [b.trainSet, b.valSet, b.testSet]
  const mapsO = enter(t, b.each - 0.2, 0.5) * (1 - enter(t, b.extreme - 0.2, 0.4))
  const bars = move(t, b.compare - 0.1, 1, still)
  const sweep = mapsO > 0.002 ? RADII.map((r) => scores(trainModel(REPORT.mode, r)).val) : null
  const best = sweep ? sweep.reduce((bi, v2, i) => (v2 > sweep[bi] || (v2 === sweep[bi] && i > bi) ? i : bi), 0) : -1
  const coinO = enter(t, b.extreme + 0.4, 0.5) * out
  const coinBars = move(t, b.hundred - 0.1, 1.4, still)
  const pick = move(t, b.pickTop, 1, still)
  const testBar = move(t, b.onTest, 0.9, still)
  const lockO = enter(t, b.lock - 0.1, 0.4)
  return (
    <>
      <Svg>
        {/* the rows: from the plane into the table, the table cut in three, then lifted into a strip */}
        <g opacity={tableO} stroke="none">
          {ROWS.map((r, i) => {
            const [px, py] = at(v, r.x[0], r.x[1])
            const [wx, wy] = TABLE.whole[i]
            const [sx, sy] = TABLE.cut[i]
            const k = TABLE.part[i]
            const [x, y] = strip(lerp(lerp(px, wx, fly), sx, cut), lerp(lerp(py, wy, fly), sy, cut), k, lift)
            // before the flight only the training rows were on the plane
            const shown = k === 0 ? 1 : enter(t, b.three + 0.1, 0.6)
            const dim = k === 2 ? 1 - 0.55 * lockO : 1
            return <circle key={i} cx={fx(x)} cy={fx(y)} r={lerp(0.55, 0.72, fly) * lerp(1, STRIP.k * 1.3, lift)} fill={KIND_COLORS[r.y]} opacity={shown * dim} />
          })}
        </g>
        <g opacity={tableO}>
          {TABLE.blocks.map((bx, k) => {
            const [x0, y0] = strip(bx.x0 - 0.5, TABLE.y0 - 0.5, k, lift)
            const [x1, y1] = strip(bx.x1 + 0.5, TABLE.y1 + 0.5, k, lift)
            const hl = k === 1 ? pulse(t, b.compare, 1.4) : k === 0 ? pulse(t, b.params, 1.2) : 0
            return <rect key={k} x={fx(x0)} y={fx(y0)} width={fx(x1 - x0)} height={fx(y1 - y0)} rx={0.6} stroke={[TRAIN_C, VAL_C, TEST_C][k]} strokeWidth={0.3 + 0.3 * hl} opacity={enter(t, b.split + 0.6, 0.4)} />
          })}
          <Lock x={STRIP.centers[2]} y={(STRIP.y0 + STRIP_BOTTOM) / 2} s={1.3 * spring(t, b.lock - 0.1)} o={lockO} color={TEST_C} />
        </g>
        {/* two knobs: settings a person chooses */}
        <g opacity={during(t, b.byHand - 0.1, b.each - 0.3)}>
          <Knob x={28} y={31} r={5} a={-0.9 + 0.6 * clamp01((t - b.lr) / 1.2)} color={TRAIN_C} />
          <Knob x={48} y={31} r={5} a={0.7 - 1.2 * clamp01((t - b.flex) / 1.2)} color={TRAIN_C} />
        </g>
        {/* seven classifiers, the report's, with their validation bars */}
        {sweep && (
          <g opacity={mapsO}>
            <line x1={9} y1={BAR.base} x2={91} y2={BAR.base} stroke="var(--border)" strokeWidth={0.25} opacity={bars} />
            <line x1={9} y1={BAR.base - BAR.h} x2={91} y2={BAR.base - BAR.h} stroke={FAINT} strokeWidth={0.2} strokeDasharray="0.8 0.6" opacity={bars} />
            {MAPS.map((mp, i) => {
              const m = trainModel(REPORT.mode, mp.r)
              const vv: View = { cx: mp.x, cy: mp.y, k: MAP_HALF / 1.1 }
              const h = barH(sweep[i]) * bars
              const win = i === best ? enter(t, b.pickBest - 0.1, 0.4) : 0
              return (
                <g key={i} opacity={enter(t, b.each - 0.2 + i * 0.12, 0.4)}>
                  <Regions v={vv} m={m} o={1} cells={22} />
                  <Frame v={vv} o={1} />
                  <rect x={fx(mp.x - 1.7)} y={fx(BAR.base - h)} width={3.4} height={fx(Math.max(0, h))} fill={VAL_C} stroke="none" opacity={0.85} />
                  <rect x={fx(mp.x - MAP_HALF - 0.9)} y={fx(mp.y - MAP_HALF - 0.9)} width={fx(2 * MAP_HALF + 1.8)} height={fx(BAR.base + 1 - (mp.y - MAP_HALF - 0.9))} rx={0.8} stroke={VAL_C} strokeWidth={0.45} opacity={win} />
                </g>
              )
            })}
            {best >= 0 && (
              <path d={`M${fx(MAPS[best].x + 3.2)} ${fx(BAR.base - barH(sweep[best]) + 5)}v-5m-1.1 1.5l1.1 -1.5l1.1 1.5`} stroke={WRONG} strokeWidth={0.45} opacity={enter(t, b.raise - 0.2, 0.4)} />
            )}
          </g>
        )}
        {/* a hundred classifiers on coin-flip labels; the best moves to the panel, its test bar beside it */}
        <g opacity={coinO}>
          <line x1={COIN_BAR.x0 - 1} y1={coinY(0.5)} x2={95} y2={coinY(0.5)} stroke={MUTED} strokeWidth={0.25} strokeDasharray="1 0.8" />
          <line x1={COIN_BAR.x0 - 1} y1={COIN_BAR.base} x2={95} y2={COIN_BAR.base} stroke="var(--border)" strokeWidth={0.25} />
          <g stroke="none">
            {COIN.valAcc.map((a, i) => (
              <rect key={i} x={fx(coinX(i) - 0.22)} y={fx(coinY(a * coinBars))} width={0.44} height={fx(a * COIN_BAR.h * coinBars)} fill={VAL_C} opacity={i === COIN.best ? lerp(0.6, 1, enter(t, b.pickTop - 0.2, 0.3)) : lerp(0.6, 0.3, enter(t, b.pickTop, 0.4))} />
            ))}
            {pick > 0.001 && (
              <rect x={fx(lerp(coinX(COIN.best) - 0.22, PANEL.val - PANEL.w / 2, pick))} y={fx(coinY(COIN.bestVal))} width={fx(lerp(0.44, PANEL.w, pick))} height={fx(COIN.bestVal * COIN_BAR.h)} fill={VAL_C} />
            )}
            <rect x={PANEL.test - PANEL.w / 2} y={fx(coinY(COIN.bestTest * testBar))} width={PANEL.w} height={fx(COIN.bestTest * COIN_BAR.h * testBar)} fill={TEST_C} opacity={enter(t, b.onTest - 0.1, 0.3)} />
          </g>
        </g>
      </Svg>
      {/* the parts' names, under the table, then under the strip */}
      {TABLE.blocks.map((bx, k) => {
        const [x, y] = strip(bx.mid, TABLE.y1 + 3.6, k, lift)
        return (
          <T key={k} x={x} y={y + lift * 1.4} size={lerp(3.4, 2.6, lift)} weight={600} color={[TRAIN_C, VAL_C, TEST_C][k]} o={enter(t, termAt[k] - 0.1, 0.4) * tableO}>
            {(["训练集", "验证集", "测试集"] as const)[k]}
          </T>
        )
      })}
      <T x={TABLE.blocks[0].mid} y={TABLE.y1 + 8} size={2.6} color={MUTED} o={during(t, b.params - 0.1, b.byHand - 0.4)}>
        在它上面学参数
      </T>
      <T x={50} y={TABLE.y1 + 8} size={2.4} color={MUTED} o={during(t, b.split + 0.6, b.trainSet - 0.1)} className="tabular">
        {split.train.length} 行 : {split.val.length} 行 : {split.test.length} 行
      </T>
      <T x={28} y={40} size={2.6} o={during(t, b.lr - 0.1, b.each - 0.3)}>
        学习率
      </T>
      <T x={48} y={40} size={2.6} o={during(t, b.flex - 0.1, b.each - 0.3)}>
        有多灵活
      </T>
      <T x={38} y={46} size={2.4} color={MUTED} o={during(t, b.byHand, b.each - 0.3)}>
        在训练外面选
      </T>
      <Term x={75} y={31} word="超参数" gloss="不是训练学出来的设置" o={during(t, b.hyperWord - 0.1, b.each - 0.3)} />
      <T x={8.5} y={BAR.base} size={2.4} anchor="end" color={MUTED} o={mapsO * bars} className="tabular">
        80%
      </T>
      <T x={8.5} y={BAR.base - BAR.h} size={2.4} anchor="end" color={MUTED} o={mapsO * bars} className="tabular">
        100%
      </T>
      <T x={50} y={51.5} size={2.4} color={MUTED} o={during(t, b.compare, b.raise - 0.3) * mapsO}>
        这份报告按行分，七个模型的验证准确率；0.04 与 0.07 并列，取半径大的
      </T>
      <T x={50} y={51.5} size={2.6} weight={600} color={WRONG} o={enter(t, b.raise - 0.1, 0.4) * mapsO}>
        挑中的分数往往偏高：这是挑选的偏差，和副本是两件事
      </T>
      <T x={STRIP.centers[2] + 4.5} y={(STRIP.y0 + STRIP_BOTTOM) / 2} size={2.4} anchor="start" color={TEST_C} o={during(t, b.once - 0.1, b.extreme - 0.2)}>
        锁起来，最后只用一次
      </T>
      <T x={50} y={11} size={3} weight={600} o={during(t, b.extreme + 0.1, b.rare - 0.6)}>
        类别全靠抛硬币：没有规律可学
      </T>
      <T x={50} y={51.5} size={2.4} color={MUTED} o={coinO * enter(t, b.hundred, 0.4) * (1 - enter(t, b.pickTop, 0.4))} className="tabular">
        {COIN.valAcc.length} 个随手造的分类器，每根柱子是它在验证集上的成绩；虚线是瞎猜的 50%
      </T>
      <T x={50} y={51.5} size={2.4} color={MUTED} o={coinO * enter(t, b.pickTop + 0.2, 0.4)}>
        左：{COIN.valAcc.length} 个候选的验证成绩；右：入选的那个，在验证集和测试集上
      </T>
      <T x={(PANEL.val + PANEL.test) / 2} y={19} size={2.6} color={MUTED} o={coinO * enter(t, b.pickTop, 0.4)}>
        入选的那个
      </T>
      <T x={PANEL.val} y={coinY(COIN.bestVal) - 2.6} size={3.2} weight={600} color={VAL_C} o={coinO * enter(t, b.best67 - 0.1, 0.3)} scale={spring(t, b.best67 - 0.1)}>
        验证 {pct0(COIN.bestVal)}
      </T>
      <T x={PANEL.test} y={coinY(COIN.bestTest) - 2.6} size={3.2} weight={600} color={TEST_C} o={coinO * enter(t, b.d48 - 0.1, 0.3)} scale={spring(t, b.d48 - 0.1)}>
        测试 {pct0(COIN.bestTest)}
      </T>
    </>
  )
}

// ── 3 准确率会骗人 ────────────────────────────────────────────────────────────
const PV = { x0: 5, y0: 7.5, s: 44, lo: -3.6, hi: 5.2 }
const pvx = (v: number) => PV.x0 + ((v - PV.lo) / (PV.hi - PV.lo)) * PV.s
const pvy = (v: number) => PV.y0 + PV.s - ((v - PV.lo) / (PV.hi - PV.lo)) * PV.s

/** The alarm region at threshold `th`, clipped to the plot, as a stage path. */
function alarmPath(th: number): string {
  const m = alarmModel()
  const c = Math.log(th / (1 - th)) - m.b
  const corners: [number, number][] = [
    [PV.lo, PV.lo],
    [PV.hi, PV.lo],
    [PV.hi, PV.hi],
    [PV.lo, PV.hi],
  ]
  const f = ([x, y]: [number, number]) => m.w[0] * x + m.w[1] * y - c
  const pts: [number, number][] = []
  for (let i = 0; i < 4; i++) {
    const a = corners[i]
    const e = corners[(i + 1) % 4]
    if (f(a) >= 0) pts.push(a)
    if (f(a) >= 0 !== f(e) >= 0) {
      const u = f(a) / (f(a) - f(e))
      pts.push([a[0] + u * (e[0] - a[0]), a[1] + u * (e[1] - a[1])])
    }
  }
  return pts.length ? `M${pts.map(([x, y]) => `${fx(pvx(x))} ${fx(pvy(y))}`).join("L")}Z` : ""
}

const GOOD_D = ALARM_VAL.map((p) => (p.y ? "" : `M${fx(pvx(p.x[0]))} ${fx(pvy(p.x[1]))}h0.01`)).join("")
const BAD_PTS = ALARM_VAL.filter((p) => p.y)
const START_T = 0.5
const LOW_T = 0.06

function ChapterThree({ t, b, still }: StageProps) {
  if (t < b.rare - 0.6 || t > b.leak + 0.5) return null
  const o = enter(t, b.rare - 0.1, 0.6) * (1 - enter(t, b.leak - 0.5, 0.5))
  const tint = during(t, b.allOk - 0.1, b.recall)
  const lineO = enter(t, b.threshold - 0.2, 0.5)
  const slide = move(t, b.lower, 2.4, still)
  // the threshold slides on a log scale from 0.5 down
  const th = Math.exp(lerp(Math.log(START_T), Math.log(LOW_T), slide))
  const r = ratesOf(countsAt(th))
  const barsO = enter(t, b.lower - 0.2, 0.4)
  const pBad = valProbs()
  const allGood = ratesOf(ALL_GOOD)
  return (
    <>
      <Svg>
        <g opacity={o}>
          <rect x={PV.x0} y={PV.y0} width={PV.s} height={PV.s} fill="none" stroke="var(--border)" strokeWidth={0.2} />
          <rect x={PV.x0} y={PV.y0} width={PV.s} height={PV.s} fill={GOOD_COLOR} opacity={0.1 * tint} />
          {lineO > 0.002 && <path d={alarmPath(th)} fill={ALARM_COLOR} fillOpacity={0.16} stroke={ALARM_COLOR} strokeWidth={0.35} opacity={lineO} />}
          <path d={GOOD_D} stroke={GOOD_COLOR} strokeWidth={0.75} strokeLinecap="round" opacity={0.4} />
          {BAD_PTS.map((p, i) => {
            const flash = Math.max(pulse(t, b.none + (i % 10) * 0.05, 0.9), pulse(t, b.few + (i % 10) * 0.05, 0.9))
            const caught = lineO > 0.5 && pBad[ALARM_VAL.indexOf(p)] >= th
            return <circle key={i} cx={fx(pvx(p.x[0]))} cy={fx(pvy(p.x[1]))} r={0.42 + 0.5 * flash} fill={BAD_COLOR} stroke={caught ? FG : "none"} strokeWidth={0.18} />
          })}
        </g>
        {/* recall and precision as bars while the threshold slides (no numbers: the experiment's goal asks for them) */}
        <g opacity={barsO * o}>
          {[
            { v: r.recall, c: BAD_COLOR, y: 37 },
            { v: r.precision ?? 0, c: ALARM_COLOR, y: 44 },
          ].map((bar, i) => (
            <g key={i}>
              <rect x={66} y={bar.y - 1.6} width={28} height={3.2} fill="var(--muted)" />
              <rect x={66} y={bar.y - 1.6} width={fx(28 * bar.v)} height={3.2} fill={bar.c} />
            </g>
          ))}
        </g>
      </Svg>
      <T x={55} y={9} size={3} anchor="start" className="tabular" o={o * enter(t, b.parts - 0.1, 0.4) * (1 - enter(t, b.recall - 0.3, 0.4))}>
        {ALARM_VAL.length} 个零件
      </T>
      <T x={55} y={13.5} size={3} anchor="start" className="tabular" o={o * enter(t, b.five - 0.1, 0.4) * (1 - enter(t, b.recall - 0.3, 0.4))}>
        <span style={{ color: BAD_COLOR, fontWeight: 600 }}>{ALARM_VAL.filter((p) => p.y).length} 个次品，只占 {pct0(ALARM_VAL.filter((p) => p.y).length / ALARM_VAL.length)}</span>
      </T>
      <T x={55} y={24} size={3} anchor="start" weight={600} color={BAD_COLOR} o={o * during(t, b.recall + 0.2, b.recallWord - 0.2)}>
        这回的任务：抓次品
      </T>
      <T x={55} y={19} size={2.8} anchor="start" o={o * during(t, b.allOk - 0.1, b.recall - 0.3)}>
        全判成<span style={{ color: GOOD_COLOR, fontWeight: 600 }}>合格</span>
      </T>
      <Term x={55} y={27} anchor="start" word={t >= b.acc95 - 0.1 ? `准确率 ${pct0(allGood.accuracy)}` : "准确率"} gloss="判对的占全部的多少" o={o * during(t, b.accWord - 0.1, b.recall - 0.3)} />
      <T x={55} y={38} size={3} anchor="start" weight={600} color={BAD_COLOR} o={o * during(t, b.none - 0.1, b.recall - 0.3)}>
        一个次品都没抓到
      </T>
      <Term x={55} y={13} anchor="start" size={3.6} word="召回率" color={BAD_COLOR} gloss="被抓出的 ÷ 全部真次品" o={o * enter(t, b.recallWord - 0.1, 0.4) * (1 - enter(t, b.prob - 0.3, 0.4))} />
      <Term x={55} y={24} anchor="start" size={3.6} word="精确率" color={ALARM_COLOR} gloss="真次品 ÷ 所有报警的" o={o * enter(t, b.precWord - 0.1, 0.4) * (1 - enter(t, b.prob - 0.3, 0.4))} />
      <T x={55} y={13} size={2.8} anchor="start" o={o * enter(t, b.prob - 0.1, 0.4)}>
        是次品的概率 ≥ 报警门槛，就报警
      </T>
      <T x={55} y={19} size={2.8} anchor="start" className="tabular" o={o * enter(t, b.threshold, 0.4)}>
        门槛叫<span style={{ color: ALARM_COLOR, fontWeight: 600 }}>阈值</span>：{th.toFixed(2)}
      </T>
      <T x={55} y={26.5} size={2.6} anchor="start" color={MUTED} o={o * enter(t, b.alarm, 0.4)}>
        <span style={{ color: ALARM_COLOR }}>黄色区域</span>里的零件报警
      </T>
      <T x={64.5} y={37} size={2.6} anchor="end" color={BAD_COLOR} o={o * barsO}>
        召回率
      </T>
      <T x={64.5} y={44} size={2.6} anchor="end" color={ALARM_COLOR} o={o * barsO}>
        精确率
      </T>
      <T x={66} y={40.5} size={2.4} anchor="start" color={MUTED} o={o * enter(t, b.lower + 1.8, 0.4)}>
        只演示报警变多的代价
      </T>
      <T x={55} y={50} size={2.4} anchor="start" weight={600} o={o * enter(t, b.cost - 0.1, 0.4)}>
        漏掉更贵看召回率；要报警可信看精确率
      </T>
      <T x={55} y={45} size={2.2} anchor="start" color={MUTED} o={o * during(t, b.parts, b.lower - 0.3)}>
        <span style={{ color: BAD_COLOR }}>红点</span>是次品，<span style={{ color: GOOD_COLOR }}>蓝点</span>是合格品
      </T>
    </>
  )
}

// ── 4 数据泄漏 ───────────────────────────────────────────────────────────────
/** The inset: the sample's neighbourhood, magnified. */
const ZOOM = (() => {
  const xs = TRIPLE.rows.map((i) => ROWS[i].x)
  const x0 = xs.reduce((a, p) => a + p[0], 0) / 3
  const y0 = xs.reduce((a, p) => a + p[1], 0) / 3
  // magnified so the three rows sit about half way to the rim
  const spread = Math.max(...xs.map((p) => Math.hypot(p[0] - x0, p[1] - y0)))
  return { x0, y0, half: spread * 2.2, cx: 76, cy: 29, r: 12 }
})()
const zoomAt = (x: number, y: number): [number, number] => [ZOOM.cx + ((x - ZOOM.x0) / ZOOM.half) * ZOOM.r * 0.85, ZOOM.cy - ((y - ZOOM.y0) / ZOOM.half) * ZOOM.r * 0.85]

function ChapterFour({ t, b }: StageProps) {
  if (t < b.leak - 0.6 || t > b.bumps + 1) return null
  const v = PLANE_L
  const o = enter(t, b.leak - 0.2, 0.6)
  const planeOut = 1 - enter(t, b.todo1 - 0.3, 0.5)
  const insetO = during(t, b.sample - 0.2, b.rep - 0.2)
  const tags = enter(t, b.byRow, 0.5)
  const islandO = enter(t, b.ifMemo - 0.2, 0.6)
  const giftO = enter(t, b.gift - 0.1, 0.4)
  const m = report()
  const [ax, ay] = at(v, ZOOM.x0, ZOOM.y0)
  const ways = [
    { at: b.prep, text: "用验证、测试数据算均值" },
    { at: b.after, text: "用了事后才有的特征" },
    { at: b.time, text: "预测未来：用未来数据训练" },
  ]
  const waysO = 1 - enter(t, b.web - 0.4, 0.4)
  const webO = during(t, b.web - 0.2, b.bumps - 0.2)
  const regionsO = enter(t, b.rep - 0.2, 0.6) * (1 - enter(t, b.bumps - 0.2, 0.4))
  const ch = Math.min(o, 1 - enter(t, b.bumps + 0.4, 0.5))
  return (
    <>
      <Svg>
        <g opacity={ch * planeOut}>
          <Frame v={v} o={1} />
          <Regions v={v} m={m} o={regionsO} />
          <Dots v={v} rows={split.train} o={1} />
          <Rings v={v} rows={split.val} o={1} />
          {/* where the inset looks */}
          <circle cx={fx(ax)} cy={fx(ay)} r={1.6} fill="none" stroke={FG} strokeWidth={0.3} opacity={insetO} />
          <line x1={fx(ax + 1.6)} y1={fx(ay)} x2={ZOOM.cx - ZOOM.r} y2={ZOOM.cy} stroke={FG} strokeWidth={0.2} strokeDasharray="0.8 0.6" opacity={insetO} />
        </g>
        {/* the inset */}
        <g opacity={insetO * ch}>
          <circle cx={ZOOM.cx} cy={ZOOM.cy} r={ZOOM.r} fill="var(--background)" stroke={FG} strokeWidth={0.3} />
          <clipPath id="tvt-zoom">
            <circle cx={ZOOM.cx} cy={ZOOM.cy} r={ZOOM.r - 0.2} />
          </clipPath>
          <g clipPath="url(#tvt-zoom)">
            <g opacity={islandO}>
              <Regions v={{ cx: ZOOM.cx - (ZOOM.x0 / ZOOM.half) * ZOOM.r * 0.85, cy: ZOOM.cy + (ZOOM.y0 / ZOOM.half) * ZOOM.r * 0.85, k: (ZOOM.r * 0.85) / ZOOM.half }} m={m} o={1} x0={ZOOM.x0} y0={ZOOM.y0} half={ZOOM.half * 1.3} cells={40} />
            </g>
          </g>
          {TRIPLE.rows.map((i, n) => {
            const [x, y] = zoomAt(ROWS[i].x[0], ROWS[i].x[1])
            const isVal = i === TRIPLE.val
            const c = KIND_COLORS[ROWS[i].y]
            return (
              <g key={i} opacity={enter(t, b.threeRows - 0.2 + n * 0.25, 0.3)}>
                {isVal && tags > 0.5 ? (
                  <circle cx={fx(x)} cy={fx(y)} r={1.3} fill="var(--background)" stroke={c} strokeWidth={0.5} />
                ) : (
                  <circle cx={fx(x)} cy={fx(y)} r={1.1} fill={c} />
                )}
                {isVal && <circle cx={fx(x)} cy={fx(y)} r={2.5} fill="none" stroke={SEEN_COLOR} strokeWidth={0.35} opacity={pulse(t, b.oneVal, 1.2) + giftO} />}
              </g>
            )
          })}
        </g>
      </Svg>
      <Term x={76} y={12} word="数据泄漏" gloss="用上了预测时拿不到的信息" o={during(t, b.leakWord - 0.1, b.sample - 0.3) * ch} />
      <T x={76} y={13} size={2.6} color={MUTED} o={insetO * ch}>
        同一个样本测了三次（放大看）
      </T>
      {TRIPLE.rows.map((i) => {
        const [x, y] = zoomAt(ROWS[i].x[0], ROWS[i].x[1])
        // each tag pushed outward from the middle of the three, so the tags never sit on each other
        const dx = x - ZOOM.cx
        const dy = y - ZOOM.cy
        const d = Math.hypot(dx, dy) || 1
        const isVal = i === TRIPLE.val
        return (
          <T key={i} x={x + (dx / d) * 4.6} y={y + (dy / d) * 3.4} size={2.4} weight={600} color={isVal ? VAL_C : TRAIN_C} o={tags * insetO * ch}>
            {isVal ? "验证" : "训练"}
          </T>
        )
      })}
      <T x={76} y={45.5} size={2.6} o={insetO * ch * enter(t, b.inTrain - 0.2, 0.4) * (1 - enter(t, b.ifMemo - 0.2, 0.3))}>
        这个样本：另外两行在训练集里
      </T>
      <T x={76} y={45.5} size={2.8} weight={600} color={SEEN_COLOR} o={insetO * ch * giftO}>
        背下了它们，这一题白送
      </T>
      <T x={60} y={14} size={2.6} anchor="start" color={MUTED} o={ch * during(t, b.rep - 0.1, b.prep - 0.3)}>
        那份报告：按行随机分
      </T>
      <T x={60} y={20} size={2.8} anchor="start" o={ch * during(t, b.rep + 1.5, b.prep - 0.3)}>
        分数是真是假，留给实验去查
      </T>
      {ways.map((w, i) => (
        <T key={i} x={60} y={16 + i * 7} size={2.8} anchor="start" o={enter(t, w.at - 0.15, 0.3) * waysO * ch} dy={(1 - spring(t, w.at - 0.15)) * 1.5}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
            {i + 1}
          </span>
          {w.text}
        </T>
      ))}
      {/* a web page with a test question in it */}
      <Svg>
        <g opacity={webO * ch}>
          <rect x={60} y={11} width={34} height={22} rx={1} fill="var(--background)" stroke={MUTED} strokeWidth={0.3} />
          <line x1={60} y1={14} x2={94} y2={14} stroke={MUTED} strokeWidth={0.25} />
          {[0, 1, 2, 3, 4].map((k) => (
            <line key={k} x1={62.5} y1={17.5 + k * 3} x2={k === 2 ? 80 : 91} y2={17.5 + k * 3} stroke={k === 2 ? SEEN_COLOR : FAINT} strokeWidth={k === 2 ? 0.9 : 0.6} strokeLinecap="round" opacity={k === 2 ? enter(t, b.mixed - 0.1, 0.4) : 1} />
          ))}
        </g>
      </Svg>
      <T x={77} y={9} size={2.4} color={MUTED} o={webO * ch}>
        网上的一页：有测试题
      </T>
      <T x={82} y={23.5} size={2.4} anchor="start" weight={600} color={SEEN_COLOR} o={webO * ch * enter(t, b.mixed, 0.4)}>
        测试题
      </T>
      <T x={77} y={36} size={2.4} color={SEEN_COLOR} o={webO * ch * enter(t, b.mixed, 0.4)}>
        被收进训练数据，才算污染
      </T>
      <Term x={77} y={42} word="数据污染" gloss="测试题被收进了训练数据" o={webO * ch * enter(t, b.contam - 0.1, 0.4)} />
    </>
  )
}

// ── 5 接下来动手做什么 ────────────────────────────────────────────────────────
function ChapterFive({ t, b, still }: StageProps) {
  if (t < b.bumps - 0.6) return null
  const mini: View = { cx: 77, cy: 29, k: 17 / 1.1 }
  const toCard = move(t, b.todo1 - 0.3, 1.4, still)
  const v: View = { cx: lerp(PLANE_L.cx, mini.cx, toCard), cy: lerp(PLANE_L.cy, mini.cy, toCard), k: lerp(PLANE_L.k, mini.k, toCard) }
  const o = enter(t, b.bumps - 0.2, 0.6)
  const textO = o * (1 - enter(t, b.todo1 - 0.4, 0.4))
  const shrink = move(t, b.small, 1.6, still)
  // two real steps of the experiment's slider, not a continuous squeeze: 0.35 → 0.2 → 0.12 → 0.07
  const steps4 = [0.35, 0.2, 0.12, 0.07]
  const r = steps4[Math.min(3, Math.floor(shrink * 4))]
  const alarmO = enter(t, b.alarmLab - 0.3, 0.5)
  const m = trainModel(REPORT.mode, r)
  const islands = enter(t, b.hug, 0.6)
  const bubbles = 1 - enter(t, b.todo1 - 0.3, 0.6)
  const bubbleRows = TRIPLE.train
  const card = enter(t, b.todo1 - 0.1, 0.6)
  const steps = [
    { at: b.find, text: `打开「${SEEN_SWITCH}」，找出泄漏` },
    { at: b.fix, text: `改成「${SPLIT_LABELS.item}」` },
    { at: b.pick, text: "只看验证集挑半径" },
    { at: b.once2, text: `点「${TEST_BUTTON}」` },
    { at: b.save, text: "存为我的模型" },
  ]
  return (
    <>
      <Svg>
        <g opacity={alarmO}>
          <g transform="translate(58.25 10.4) scale(0.75)">
            <rect x={PV.x0} y={PV.y0} width={PV.s} height={PV.s} fill="none" stroke="var(--border)" strokeWidth={0.25} />
            <path d={alarmPath(0.1)} fill={ALARM_COLOR} fillOpacity={0.16} stroke={ALARM_COLOR} strokeWidth={0.4} />
            <path d={GOOD_D} stroke={GOOD_COLOR} strokeWidth={0.9} strokeLinecap="round" opacity={0.4} />
            {BAD_PTS.map((p, i) => (
              <circle key={i} cx={fx(pvx(p.x[0]))} cy={fx(pvy(p.x[1]))} r={0.5} fill={BAD_COLOR} />
            ))}
          </g>
        </g>
        <g opacity={o * (1 - alarmO)}>
          <Frame v={v} o={1} />
          <Regions v={v} m={m} o={islands} />
          <clipPath id="tvt-plane">
            <rect x={v.cx + LO * v.k} y={v.cy - HI * v.k} width={(HI - LO) * v.k} height={(HI - LO) * v.k} />
          </clipPath>
          <g clipPath="url(#tvt-plane)" fill="none" strokeWidth={0.14} opacity={bubbles}>
            {bubbleRows.map((i) => {
              const [x, y] = at(v, ROWS[i].x[0], ROWS[i].x[1])
              return <circle key={i} cx={fx(x)} cy={fx(y)} r={fx(r * v.k)} strokeWidth={0.3} stroke={KIND_COLORS[ROWS[i].y]} strokeOpacity={0.9} />
            })}
          </g>
          <Dots v={v} rows={split.train} o={1} r={lerp(0.55, 0.42, toCard)} />
          <Rings v={v} rows={split.val} o={card} r={0.6} />
        </g>
      </Svg>
      <T x={58} y={12} size={2.8} anchor="start" color={MUTED} o={textO * enter(t, b.bumps, 0.4)}>
        下面实验里的分类器
      </T>
      <T x={58} y={18} size={2.8} anchor="start" o={textO * enter(t, b.bump - 0.1, 0.4)}>
        每个训练点上一个<span style={{ fontWeight: 600 }}>鼓包</span>
      </T>
      <T x={58} y={24} size={2.8} anchor="start" className="tabular" o={textO * enter(t, b.radius - 0.1, 0.4)}>
        半径 <span style={{ color: VAL_C, fontWeight: 600 }}>{r.toFixed(2)}</span>
      </T>
      <T x={58} y={27.6} size={2.2} anchor="start" color={MUTED} o={textO * enter(t, b.radius - 0.1, 0.4)}>
        圆：一个鼓包的影响范围
      </T>
      <T x={58} y={31} size={2.8} anchor="start" o={textO * enter(t, b.small - 0.1, 0.4)}>
        半径小的话，
      </T>
      <T x={58} y={35.5} size={2.8} anchor="start" o={textO * enter(t, b.hug - 0.1, 0.4)}>
        在这批数据上更容易贴着点背
      </T>
      {/* the closing card */}
      <T x={5} y={10} size={2.8} anchor="start" weight={600} o={card * enter(t, b.diag - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          1
        </span>
        {LEAK_TITLE}
      </T>
      {steps.map((s, i) => (
        <T key={i} x={8.6} y={15.6 + i * 4.6} size={2.6} anchor="start" o={card * enter(t, s.at - 0.15, 0.4)}>
          <span className="tabular" style={{ color: MUTED, marginRight: "0.5em" }}>
            {i + 1}.
          </span>
          {s.text}
        </T>
      ))}
      <T x={5} y={43} size={2.8} anchor="start" weight={600} o={card * enter(t, b.alarmLab - 0.2, 0.4)}>
        <span className="tabular" style={{ color: MUTED, marginRight: "0.6em" }}>
          2
        </span>
        {ALARM_TITLE}
      </T>
      <T x={8.6} y={48.6} size={2.6} anchor="start" o={card * enter(t, b.watch - 0.2, 0.4)}>
        拖动阈值：<span style={{ color: BAD_COLOR, fontWeight: 600 }}>召回率</span> ≥ {pct0(ALARM_GOAL.recall)}
      </T>
      <T x={8.6} y={52.6} size={2.6} anchor="start" o={card * enter(t, b.p30 - 0.2, 0.4)}>
        <span style={{ color: ALARM_COLOR, fontWeight: 600 }}>精确率</span> ≥ {pct0(ALARM_GOAL.precision)}，别只看准确率
      </T>
      <T x={77} y={50.5} size={2.4} color={MUTED} o={card * (1 - alarmO)}>
        报告里的分类器：半径 {REPORT.radius}
      </T>
      <T x={77} y={50.5} size={2.4} color={MUTED} o={alarmO}>
        验证集的零件，黄色是报警区
      </T>
    </>
  )
}

export const film: LessonFilmDef = {
  title: "怎么算学会了",
  audio,
  timing,
  // the magnified sample: two rows in training, one in validation, the answer given away
  poster: timing.beats.gift + 1,
  Stage,
  chapters: CHAPTERS,
}

export default function TrainValTestFilm() {
  return <LessonFilm film={film} />
}

