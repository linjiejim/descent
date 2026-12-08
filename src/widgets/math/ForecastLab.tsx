import * as React from "react"
import { Cloud, CloudRain, Sun, type LucideIcon } from "lucide-react"
import { Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, useWidth, type Goal } from "@/lab"
import {
  DAYS,
  FLOOR,
  GOALS,
  RECORD,
  RECORD_DAYS,
  RECORD_SHARE,
  UNIFORM_SCORE,
  WEATHERS,
  WEATHER_LABEL,
  WEIGHTS_START,
  WEIGHT_RANGE,
  bits,
  fBits,
  fBitsUnit,
  fGap,
  fPct,
  fScore,
  judge,
  normalize,
  type Dist,
  type Weather,
} from "./entropy"

/*
 * 「给预报打分」: a forecast is one probability for each weather, said every day of a 20-day record (12 sunny, 5
 * cloudy, 3 rainy). The reader sets it with three weights (0–20 份 each; probability = weight ÷ their sum, so the
 * sliders don't pull on one another). Each day is scored by the information of the weather that came, under the
 * forecast: one column per day, its height in bits. The cross-entropy is their average, the horizontal line. The
 * floor is the record's own entropy (the forecast equal to its shares); the dashed line above it is every weather a
 * third. The goals are judged here, in one place (entropy.ts judge), from those same numbers.
 */

export const LAB_TITLE = "给预报打分"
export const CHALLENGE_ID = "math/logs-entropy:forecast"

export const WEATHER_C: Record<Weather, string> = { sun: trace.fourth, cloud: trace.second, rain: trace.data }
export const WEATHER_ICON: Record<Weather, LucideIcon> = { sun: Sun, cloud: Cloud, rain: CloudRain }
export const SCORE_C = "var(--foreground)"
export const FLOOR_C = trace.good
const UNIFORM_C = "var(--muted-foreground)"

/** The goals as the page states them. Exported for the film and the tests. */
export const GOAL_TEXT = {
  beat: `比三种各 1/3 好：交叉熵低于各 1/3 的分数（约 ${fBits(GOALS.beat)} 比特）`,
  near: `贴着下限：交叉熵低于 ${GOALS.near} 比特（这份记录的熵约 ${fBits(FLOOR)} 比特）`,
  sure: `多给晴，分数反而变高：晴给得比记录里的 ${fPct(GOALS.sureAbove)} 还多，多云和雨都留一点，交叉熵却高于各 1/3 的分数`,
}

const names = (ws: Weather[]) => ws.map((w) => WEATHER_LABEL[w]).join("和")

/** The plain-words state. Exported for the tests. */
export function note(w: number[]): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const q = normalize(w)
  if (!q) return { tone: "warn", text: "三种都是 0 份，还不算一个预报：至少给一种天气一点份数。" }
  const zero = WEATHERS.filter((_, i) => q[i] === 0)
  if (zero.length) {
    const days = zero.reduce((s, x) => s + RECORD[x], 0)
    return {
      tone: "bad",
      text: `你给${names(zero)}的概率是 0，可记录里有 ${days} 天是${names(zero)}：那 ${days} 天的信息量是无穷大，20 天的平均也是无穷大。`,
    }
  }
  const { score } = judge(w)
  const above = score - FLOOR
  if (above < 1e-9) return { tone: "good", text: `交叉熵 ${fBits(score)} 比特，正好是这份记录的熵：你给的概率就是记录里的比例（${WEATHERS.map((x) => RECORD[x]).join(" : ")}）。在这份记录上，哪种预报都不会更低。` }
  // the weathers whose days are the most surprising (ties together): the highest columns
  const each = WEATHERS.map((_, i) => bits(q[i]))
  const top = Math.max(...each)
  const worst = WEATHERS.filter((_, i) => each[i] > top - 1e-9)
  const worstDays = worst.reduce((s, x) => s + RECORD[x], 0)
  const diffU = score - UNIFORM_SCORE
  if (Math.abs(diffU) < 1e-9) return { tone: "neutral", text: `三种各 1/3：不管哪天是什么天气，信息量都是 ${fBits(UNIFORM_SCORE)} 比特，20 天平均也是。` }
  if (diffU > 0)
    return {
      tone: "warn",
      text: `比三种各 1/3 还高 ${fGap(diffU)} 比特：${names(worst)}的 ${worstDays} 天分数最高，每天 ${fBits(top)} 比特。`,
    }
  if (score < GOALS.near) return { tone: "good", text: `离下限只差 ${fGap(above)} 比特：你给的概率已经很接近记录里的比例。` }
  return {
    tone: "neutral",
    text: `比三种各 1/3 低 ${fGap(-diffU)} 比特，离下限还差 ${fGap(above)}。最高的柱子是${names(worst)}，每天 ${fBits(top)} 比特。`,
  }
}

// ── the chart: one column per day ──────────────────────────────────────────
/** The bits axis stops here; a taller column (a weather given 1/41 at the least, 5.36 bits) is cut, its value on top. */
export const Y_MAX = 4.5

/**
 * The chart's layout for a width in CSS px: drawn 1 unit = 1 px, so its 12 px text stays 12 px on a phone. The
 * labels of the horizontal lines take the right edge.
 */
function layout(W: number) {
  const PL = 30
  const PR = W < 420 ? 82 : 110
  const PT = 22
  const H = Math.round(Math.min(300, Math.max(230, W * 0.5)))
  const PB = H - 50
  const slot = (W - PL - PR) / RECORD_DAYS
  const yOf = (b: number) => PB - (Math.min(b, Y_MAX) / Y_MAX) * (PB - PT)
  return { W, H, PL, PR, PT, PB, slot, yOf, icon: Math.min(14, slot - 1.5) }
}

/** Labels on the right edge for the horizontal lines, pushed apart so they never overlap. */
function placeLabels(items: { y: number; text: string; color: string }[], bottom: number) {
  const sorted = [...items].sort((a, b) => a.y - b.y)
  const gap = 14
  for (let i = 1; i < sorted.length; i++) sorted[i] = { ...sorted[i], y: Math.max(sorted[i].y, sorted[i - 1].y + gap) }
  for (let i = sorted.length - 1; i >= 0; i--) if (sorted[i].y > bottom + 4) sorted[i] = { ...sorted[i], y: bottom + 4 - (sorted.length - 1 - i) * gap }
  return sorted
}

function DayChart({ q }: { q: Dist | null }) {
  const [ref, width] = useWidth<HTMLDivElement>(600)
  const g = layout(Math.max(300, Math.round(width)))
  const { W, H, PL, PR, PT, PB, slot, yOf } = g
  const narrow = W < 420
  const score = q ? judge(q).score : NaN
  const lines = [
    { y: yOf(FLOOR), text: `下限 ${fBits(FLOOR)}`, color: FLOOR_C },
    { y: yOf(UNIFORM_SCORE), text: `${narrow ? "各 1/3" : "各 1/3："}${narrow ? " " : ""}${fBits(UNIFORM_SCORE)}`, color: UNIFORM_C },
  ]
  const finite = Number.isFinite(score)
  const scoreLabel = { y: finite ? yOf(score) : PT + 4, text: finite ? `${narrow ? "" : "交叉熵 "}${fScore(score)}` : q ? (narrow ? "∞" : "交叉熵：无穷大") : "—", color: SCORE_C }
  const labels = placeLabels([...lines, scoreLabel], PB)
  const groupStart = (i: number) => DAYS.indexOf(i)
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={!q ? "还没有预报：三种天气的份数不能全是 0" : `20 天每天的信息量，平均（交叉熵）${finite ? `${fScore(score)} 比特` : "无穷大：有一种天气的概率是 0，它那几天的柱子顶到图的上沿，画不出平均线"}`}>
        {/* the bits axis */}
        {[0, 1, 2, 3, 4].map((v) => (
          <g key={v}>
            <line x1={PL} x2={W - PR} y1={yOf(v)} y2={yOf(v)} stroke="var(--border)" strokeWidth={v === 0 ? 1 : 0.6} />
            <text x={PL - 6} y={yOf(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)" className="tabular">
              {v}
            </text>
          </g>
        ))}
        <text x={4} y={PT - 10} fontSize={12} fill="var(--muted-foreground)">
          比特
        </text>
        {/* one column per day */}
        {DAYS.map((wi, d) => {
          const b = q ? bits(q[wi]) : 0
          const x = PL + d * slot + slot * 0.14
          const w = slot * 0.72
          const color = WEATHER_C[WEATHERS[wi]]
          const inf = b === Infinity
          const cut = b > Y_MAX
          // a cut column: its value (or ∞) above it, the first of its weather only, so a group reads once
          const first = d === 0 || DAYS[d - 1] !== wi
          return (
            <g key={d}>
              {q && <rect x={x} y={yOf(b)} width={w} height={Math.max(0, PB - yOf(b))} fill={color} opacity={inf ? 0.35 : 0.75} rx={1.5} />}
              {cut && first && (
                <text x={x} y={PT - 8} fontSize={12} fontWeight={600} fill={inf ? trace.error : color} className="tabular">
                  {inf ? "∞" : `↑ ${fBits(b)}`}
                </text>
              )}
            </g>
          )
        })}
        {/* the floor, every weather a third, and the average */}
        {lines.map((l) => (
          <line key={l.text} x1={PL} x2={W - PR + 4} y1={l.y} y2={l.y} stroke={l.color} strokeWidth={1.25} strokeDasharray="5 4" />
        ))}
        {finite && <line x1={PL} x2={W - PR + 4} y1={yOf(score)} y2={yOf(score)} stroke={SCORE_C} strokeWidth={2} />}
        {labels.map((l) => (
          <text key={l.text} x={W - PR + 8} y={l.y + 4} fontSize={12} fontWeight={l.color === SCORE_C ? 600 : 400} fill={l.color} className="tabular">
            {l.text}
          </text>
        ))}
        {/* the record under the columns: one icon a day, the count under each group */}
        {DAYS.map((wi, d) => {
          const Icon = WEATHER_ICON[WEATHERS[wi]]
          return <Icon key={d} x={PL + d * slot + (slot - g.icon) / 2} y={PB + 6} width={g.icon} height={g.icon} color={WEATHER_C[WEATHERS[wi]]} aria-hidden />
        })}
        {WEATHERS.map((w, i) => {
          const a = groupStart(i)
          const mid = PL + (a + RECORD[w] / 2) * slot
          return (
            <text key={w} x={mid} y={PB + 40} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
              {narrow && w !== "sun" ? `${RECORD[w]} 天` : `${WEATHER_LABEL[w]} ${RECORD[w]} 天`}
            </text>
          )
        })}
      </svg>
    </div>
  )
}

/** The average written out, using ≈ when any displayed value was rounded. Exported for the tests. */
export function workings(q: Dist): string {
  const parts = WEATHERS.map((w, i) => `${RECORD[w]} × ${fBits(bits(q[i]))}`)
  const score = judge(q).score
  if (!Number.isFinite(score)) return `(${parts.join(" + ")}) ÷ ${RECORD_DAYS} = 无穷大`
  // each figure is rounded to three decimals: say ≈ unless every figure is exact as shown
  const exact = WEATHERS.every((_, i) => Math.abs(bits(q[i]) - Number(fBits(bits(q[i])))) < 1e-9) && Math.abs(score - Number(fBits(score))) < 1e-9
  const eq = exact ? "=" : "≈"
  return `(${parts.join(" + ")}) ÷ ${RECORD_DAYS} ${eq} ${fScore(score)} 比特`
}

export function ForecastLab() {
  const [w, setW] = React.useState<number[]>([...WEIGHTS_START])
  const j = judge(w)
  const q = j.q
  const n = note(w)
  const reset = () => setW([...WEIGHTS_START])
  const setOne = (i: number) => (v: number) => setW((cur) => cur.map((x, k) => (k === i ? Math.round(v) : x)))
  const scoreText = !q ? "—" : fScore(j.score)

  const goals: Goal[] = [
    {
      id: "beat",
      text: GOAL_TEXT.beat,
      met: j.beat,
      status: q ? `现在 ${scoreText}` : "还没有预报",
      hint: "三种各 1/3 时，晴天、多云、雨天都一样意外。记录里晴天最多：给晴多一点份数试试。",
    },
    {
      id: "near",
      text: GOAL_TEXT.near,
      met: j.near,
      status: q ? `现在 ${scoreText}，比下限多 ${Number.isFinite(j.score) ? fGap(j.score - FLOOR) : "无穷大"}` : "还没有预报",
      hint: "份数不用加起来等于 20。记录里每种天气各有几天，就照着给几份试试。",
    },
    {
      id: "sure",
      text: GOAL_TEXT.sure,
      met: j.sure,
      status: !q ? "还没有预报" : `晴 ${fPct(q[0])}，现在 ${scoreText}`,
      hint: "把晴的份数拖到最大，多云和雨各留 1 份。看多云和雨那几根柱子有多高。",
    },
  ]

  return (
    <Lab
      title={LAB_TITLE}
      hint="给三种天气分份数（不能全填 0），概率 = 份数 ÷ 三种的份数之和。盯住每天那根柱子有多高，和那条平均线。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`20 天的记录（${WEATHERS.map((x) => `${WEATHER_LABEL[x]} ${RECORD[x]} 天`).join("、")}）是为这个实验编的，不是哪座城市的真实天气。每天的信息量、20 天的平均（交叉熵）和下限（按记录里的比例算的熵）都在你的浏览器里当场算。`}
        />
      }
    >
      <LabStage>
        <figure className="m-0 min-w-0">
          <DayChart q={q} />
          <figcaption className="mt-1 text-caption text-muted-foreground">
            {!q ? "至少给一种天气一点份数，图上才会出现每天的柱子。" : "柱子按天气分组，每根是那一天的信息量。"}
            {q && (Number.isFinite(j.score) ? "横着的实线是 20 天的平均，也就是交叉熵。" : "概率为 0 的天气，柱子顶到上沿，右侧用无穷大标出交叉熵。")}
          </figcaption>
        </figure>
        {q && (
          <p className="tabular m-0 mt-3 text-small break-words">
            <span className="text-muted-foreground">交叉熵 = </span>
            {workings(q)}
          </p>
        )}
      </LabStage>
      <LabControls columns={3}>
        {WEATHERS.map((x, i) => (
          <SliderField
            key={x}
            label={`${WEATHER_LABEL[x]}的份数`}
            value={w[i]}
            onChange={setOne(i)}
            min={WEIGHT_RANGE.min}
            max={WEIGHT_RANGE.max}
            step={WEIGHT_RANGE.step}
            format={(v) => `${v} 份 · ${q ? (Math.abs(q[i] - 1 / 3) < 1e-9 ? "1/3" : fPct(q[i])) : "—"}`}
            color={WEATHER_C[x]}
          />
        ))}
      </LabControls>
      <LabReadouts>
        <Readout label="交叉熵" value={q ? (Number.isFinite(j.score) ? `${fScore(j.score)} 比特` : fBitsUnit(j.score)) : "—"} color={SCORE_C} sub="20 天的平均" />
        <Readout label="下限" value={`${fBits(FLOOR)} 比特`} color={FLOOR_C} sub="记录的熵" />
        {WEATHERS.map((x, i) => (
          <Readout key={x} label={`${WEATHER_LABEL[x]}天的信息量`} value={q ? fBitsUnit(bits(q[i])) : "—"} color={WEATHER_C[x]} sub={`记录里 ${fPct(RECORD_SHARE[i])}`} />
        ))}
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
