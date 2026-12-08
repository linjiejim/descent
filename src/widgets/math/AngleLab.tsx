import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { ANGLE_SEED, BAND, BINS, BIN_DEG, COS_MARK, DIMS, DIRECTIONS, PAIRS, angleSample, angleShare, cosAbove, f3, pct, typicalCos, type AngleSample } from "./highdim"

/*
 * 「随机方向的夹角」: DIRECTIONS random directions in d dimensions (every number standard normal), the angle of every
 * pair among them as a histogram, 5° a bar. The reader steps d from 2 to 1000 and watches the bars pile up round 90°;
 * the readouts put the sample beside the exact share (the angle's density ∝ sin^(d−2) θ) and the cosine's typical
 * size beside 1/√d. 「换一批」 draws another set of directions, so a bar that looks odd can be told from chance.
 */

export const LAB_TITLE = "随机方向的夹角"
export const BAR_C = trace.data
export const BAND_C = trace.fourth
export const DIM_DEFAULT = 0 // index into DIMS: 2

const W = 560
const H = 230
const PAD = { l: 44, r: 22, t: 14, b: 36 }
const PW = W - PAD.l - PAD.r
const PH = H - PAD.t - PAD.b

/** The y axis's top: the smallest of these that clears the tallest bar (sample or formula). Exported for the tests. */
export function yTop(s: AngleSample): number {
  const tallest = Math.max(...s.bins.map((n) => n / PAIRS), ...exactBins(s.d))
  return [0.05, 0.1, 0.2, 0.3, 0.4, 0.6].find((v) => v >= tallest) ?? 0.6
}

/** The formula's share in each bar's 5°. */
export const exactBins = (d: number) => Array.from({ length: BINS }, (_, i) => angleShare(d, i * BIN_DEG, (i + 1) * BIN_DEG))

/** The plain-words reading. Exported for the tests. */
export function note(s: AngleSample): string {
  const d = s.d
  if (d === 2)
    return `2 维：柱子差不多一样高，一样宽的每一段角度机会一样（柱子的小起伏是抽样的偶然）。夹角在 ${BAND[0]}°–${BAND[1]}° 之间的只占 ${pct(s.inBand)}。`
  if (d < 100)
    return `${d} 维：柱子往 90° 挤了，${pct(s.inBand)} 落在 ${BAND[0]}°–${BAND[1]}° 之间。余弦的典型大小 ${f3(s.typical)}，1/√${d} = ${f3(typicalCos(d))}。`
  return `${d} 维：几乎全挤在 90° 附近，${pct(s.inBand)} 落在 ${BAND[0]}°–${BAND[1]}° 之间；${PAIRS} 对里余弦超过 ${COS_MARK} 的有 ${s.above} 对。随机取的两个方向，绝大多数都几乎正交。`
}

function Histogram({ s }: { s: AngleSample }) {
  const top = yTop(s)
  const x = (deg: number) => PAD.l + (deg / 180) * PW
  const y = (share: number) => PAD.t + PH - (share / top) * PH
  const exact = exactBins(s.d)
  const ticks = [0, top / 2, top]
  const steps = exact.map((v, i) => `${i ? "L" : "M"}${x(i * BIN_DEG).toFixed(1)} ${y(v).toFixed(1)}L${x((i + 1) * BIN_DEG).toFixed(1)} ${y(v).toFixed(1)}`).join("")
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${s.d} 维里 ${PAIRS} 对随机方向的夹角分布：${pct(s.inBand)} 在 ${BAND[0]}° 到 ${BAND[1]}° 之间`}>
      <rect x={x(BAND[0])} y={PAD.t} width={x(BAND[1]) - x(BAND[0])} height={PH} fill={BAND_C} opacity={0.14} />
      {ticks.map((v) => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} />
          <text x={PAD.l - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--faint-foreground)" className="tabular">
            {pct(v).replace(".0%", "%")}
          </text>
        </g>
      ))}
      {s.bins.map((n, i) => {
        const v = n / PAIRS
        return v > 0 ? <rect key={i} x={x(i * BIN_DEG) + 0.75} y={y(v)} width={x(BIN_DEG) - x(0) - 1.5} height={y(0) - y(v)} fill={BAR_C} opacity={0.85} /> : null
      })}
      <path d={steps} fill="none" stroke="var(--foreground)" strokeWidth={1.25} strokeDasharray="4 3" opacity={0.7} />
      {[0, 45, 90, 135, 180].map((deg) => (
        <text key={deg} x={x(deg)} y={H - PAD.b + 16} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
          {deg}°
        </text>
      ))}
      <text x={x(90)} y={H - 4} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
        两个方向的夹角
      </text>
    </svg>
  )
}

export function AngleLab() {
  const [i, setI] = React.useState(DIM_DEFAULT)
  const [seed, setSeed] = React.useState(ANGLE_SEED)
  const d = DIMS[i]
  const s = angleSample(d, seed)
  return (
    <Lab
      title={LAB_TITLE}
      hint="把维度从 2 拖到 1000，看柱子往 90° 挤；盯住「余弦的典型大小」和 1/√d 对不对得上。"
      onReset={() => {
        setI(DIM_DEFAULT)
        setSeed(ANGLE_SEED)
      }}
      actions={
        <Source
          kind="live"
          detail={`每次随机取 ${DIRECTIONS} 个方向：每个方向是 d 个数，每个数从标准正态分布抽（课程引擎的 rng，种子 ${ANGLE_SEED}，「换一批」种子加 1）。两两算余弦、换成夹角，一共 ${PAIRS} 对，都在你的浏览器里当场算。虚线是按公式算的：二维里每一段一样宽的角度机会一样；d 维里随机两个方向的夹角，密度和 sin 的 d − 2 次方成正比。`}
        />
      }
    >
      <LabStage>
        <Histogram s={s} />
        <p className="mt-1 text-caption text-muted-foreground">
          柱子：这一批 {PAIRS} 对里，夹角落在每 {BIN_DEG}° 区间里的比例，越高，这段角度越常见。虚线：按公式。浅色带：{BAND[0]}°–{BAND[1]}°。「余弦的典型大小」：每个余弦平方、取平均、再开根号。
        </p>
      </LabStage>
      <LabReadouts>
        <Readout label={`夹角在 ${BAND[0]}°–${BAND[1]}° 之间`} value={pct(s.inBand)} color={BAND_C} sub={`按公式 ${pct(angleShare(d, BAND[0], BAND[1]))}`} />
        <Readout label="余弦的典型大小" value={f3(s.typical)} color={BAR_C} sub={`1/√${d} = ${f3(typicalCos(d))}`} />
        <Readout label={`余弦超过 ${COS_MARK} 的`} value={`${s.above} / ${PAIRS} 对`} sub={`按公式 ${pct(cosAbove(d, COS_MARK))}`} />
      </LabReadouts>
      <LabControls columns={2}>
        <SliderField label="维度 d" value={i} onChange={(v) => setI(Math.round(v))} min={0} max={DIMS.length - 1} step={1} format={(v) => String(DIMS[Math.round(v)])} color={BAR_C} />
        <ControlField label="随机方向">
          <Button size="sm" variant="secondary" onClick={() => setSeed((x) => x + 1)}>
            换一批
          </Button>
        </ControlField>
      </LabControls>
      <LabNote tone={d >= 100 ? "good" : "neutral"}>{note(s)}</LabNote>
    </Lab>
  )
}
