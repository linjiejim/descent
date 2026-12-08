import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { fLoss } from "./format"
import { DATA, DATA_KEYS, FRAME, K_RANGE, START_RANGE, BLOB_N, BLOB_STD, MOON_N, MOON_NOISE, boundaries, bestOfStarts, run, type DataKey, type KRun, type KState, type Pt } from "./kmeans"

/*
 * 「k-means 一步步分组」: the reader picks the data (three blobs or two moons), k and a start, and walks the run step
 * by step: the start (k data points as centres, nobody grouped yet), then 分组 and 挪中心 in turn until a 分组 step
 * moves nobody. The picture colours each point by its group, draws the straight boundaries between the centres'
 * regions, a thin line from every point to its centre (the terms the loss adds up), and on a 挪中心 step where each
 * centre came from. Changing the data, k or the start jumps to the end of the new run; the step slider walks back.
 *
 * Every number is computed by kmeans.ts in the browser, on every change: the run, its loss, and the same k from all
 * ten starts (「十个起点里最低」).
 */

export const LAB_TITLE = "k-means 一步步分组"
export const DATA_LABEL: Record<DataKey, string> = { blobs: DATA.blobs.label, moons: DATA.moons.label }
export const DEFAULTS = { data: "blobs" as DataKey, k: 3, start: 1 }

/** One colour per group, the experiment's and the film's. */
export const GROUP_C = [trace.data, trace.loss, trace.second, trace.third, trace.fourth, trace.weights]
export const UNGROUPED_C = "var(--muted-foreground)"

export const PHASE_LABEL: Record<KState["phase"], string> = { start: "起点", assign: "分组", move: "挪中心" }

/** The step slider's text: 「0 · 起点」, 「3 · 分组（第 2 轮）」. */
export function stepLabel(s: KState, i: number): string {
  return s.phase === "start" ? `${i} · 起点` : `${i} · ${PHASE_LABEL[s.phase]}（第 ${s.round} 轮）`
}

/** The plain-words state. Exported for the tests. */
export function note(data: DataKey, r: KRun, step: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const s = r.states[step]
  const last = step === r.states.length - 1
  const { best } = bestOfStarts(data, r.k)
  if (s.phase === "start")
    return { tone: "neutral", text: `起点：从数据里随机挑了 ${r.k} 个点当中心，还没有分组。往后拖一步，看每个点去找最近的中心。` }
  if (s.phase === "move") {
    const before = r.states[step - 1].loss!
    return { tone: "neutral", text: `挪中心：每个中心挪到自己这一组的平均位置。分组没变，损失从 ${fLoss(before)} 降到 ${fLoss(s.loss!)}。` }
  }
  if (!last) {
    const prev = r.states[step - 1]
    const change = prev.phase === "start" ? `每个点都找了离自己最近的中心` : `中心挪过以后，有 ${s.moved} 个点离别的中心更近，换了组`
    return { tone: "neutral", text: `分组：${change}。损失 ${fLoss(s.loss!)}。` }
  }
  const stuck = r.final > best.final + 1e-6
  const head = `停了：再分一次，没有一个点换组。损失 ${fLoss(r.final)}。`
  if (r.k === 1) return { tone: "neutral", text: `${head}只有一个中心，它停在所有点的平均位置。` }
  if (stuck)
    return { tone: "warn", text: `${head}同样的 k，十个起点里最低的是 ${fLoss(best.final)}（起点 ${best.start}）：这个起点停在了更高的地方，两步都改不动它了。` }
  if (data === "moons") return { tone: "neutral", text: `${head}这是十个起点里最低的。看分界：每一条都是直的。` }
  return { tone: "good", text: `${head}这是十个起点里最低的。` }
}

// ── the picture ──────────────────────────────────────────────────────────────
const W = 320
const PAD = 8
const sc = (v: number) => PAD + ((v - FRAME.min) / (FRAME.max - FRAME.min)) * (W - 2 * PAD)
const sy = (v: number) => W - sc(v)

function Cross({ p, color, r = 7 }: { p: Pt; color: string; r?: number }) {
  const x = sc(p[0])
  const y = sy(p[1])
  return (
    <g>
      <circle cx={x} cy={y} r={r + 2.5} fill="var(--background)" stroke={color} strokeWidth={2} />
      <path d={`M${x - r * 0.6} ${y - r * 0.6}L${x + r * 0.6} ${y + r * 0.6}M${x - r * 0.6} ${y + r * 0.6}L${x + r * 0.6} ${y - r * 0.6}`} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  )
}

export function KMeansPicture({ data, r, step }: { data: DataKey; r: KRun; step: number }) {
  const s = r.states[step]
  const pts = DATA[data].points
  const prev = s.phase === "move" ? r.states[step - 1].centres : null
  const edges = s.groups ? boundaries(s.centres) : []
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className="block h-auto w-full" role="img" aria-label={`${DATA_LABEL[data]}，k = ${r.k}，${stepLabel(s, step)}，损失 ${s.loss === null ? "未分组" : fLoss(s.loss)}`}>
      <rect x={PAD} y={PAD} width={W - 2 * PAD} height={W - 2 * PAD} fill="none" stroke="var(--border)" />
      {edges.map((e) => (
        <line key={`${e.a}-${e.b}`} x1={sc(e.seg[0][0])} y1={sy(e.seg[0][1])} x2={sc(e.seg[1][0])} y2={sy(e.seg[1][1])} stroke="var(--muted-foreground)" strokeWidth={1.25} strokeDasharray="5 4" opacity={s.phase === "move" ? 0.3 : 1} />
      ))}
      {s.groups &&
        pts.map((p, i) => {
          const c = s.centres[s.groups![i]]
          return <line key={`l${i}`} x1={sc(p[0])} y1={sy(p[1])} x2={sc(c[0])} y2={sy(c[1])} stroke={GROUP_C[s.groups![i]]} strokeWidth={0.75} opacity={0.35} />
        })}
      {pts.map((p, i) => (
        <circle key={i} cx={sc(p[0])} cy={sy(p[1])} r={3.4} fill={s.groups ? GROUP_C[s.groups[i]] : UNGROUPED_C} opacity={s.groups ? 0.9 : 0.55} />
      ))}
      {prev &&
        prev.map((c, j) => {
          const n = s.centres[j]
          if (Math.hypot(n[0] - c[0], n[1] - c[1]) < 0.02) return null
          return (
            <g key={`p${j}`}>
              <circle cx={sc(c[0])} cy={sy(c[1])} r={6} fill="none" stroke={GROUP_C[j]} strokeWidth={1.5} strokeDasharray="2 2" />
              <line x1={sc(c[0])} y1={sy(c[1])} x2={sc(n[0])} y2={sy(n[1])} stroke={GROUP_C[j]} strokeWidth={1.5} strokeDasharray="3 3" />
            </g>
          )
        })}
      {s.centres.map((c, j) => (
        <Cross key={`c${j}`} p={c} color={GROUP_C[j]} />
      ))}
    </svg>
  )
}

export function KMeansLab() {
  const [data, setData] = React.useState<DataKey>(DEFAULTS.data)
  const [k, setK] = React.useState(DEFAULTS.k)
  const [start, setStart] = React.useState(DEFAULTS.start)
  const r = run(data, k, start)
  const lastStep = r.states.length - 1
  const [step, setStep] = React.useState(lastStep)
  const shown = Math.min(step, lastStep)
  const s = r.states[shown]
  const { best } = bestOfStarts(data, k)
  const n = note(data, r, shown)

  // a new run opens at its end: where it stopped
  const endOf = (d: DataKey, kk: number, st: number) => run(d, kk, st).states.length - 1
  const pick = (d: DataKey, kk: number, st: number) => {
    setData(d)
    setK(kk)
    setStart(st)
    setStep(endOf(d, kk, st))
  }

  return (
    <Lab
      title={LAB_TITLE}
      hint="先把「走到第几步」拖回 0，一步一步往后拖，看分组和挪中心轮流做；再换起点、换 k、换数据，看它停在哪。"
      onReset={() => pick(DEFAULTS.data, DEFAULTS.k, DEFAULTS.start)}
      actions={
        <Source
          kind="live"
          detail={`点是程序按固定的随机种子生成的：「三团」是三个圆形的正态分布，各 ${BLOB_N} 个点（标准差 ${BLOB_STD}）；「两条月牙」是课程引擎的 moons：两段互相咬着的半圆，${MOON_N} 个点，加上标准差 ${MOON_NOISE} 的正态噪声（再整体放大，铺满方框）。起点 n 用种子 n 从数据里抽 k 个点当中心。分组、挪中心、损失，以及同一个 k 的十个起点，都在你的浏览器里当场算。`}
        />
      }
    >
      <LabStage>
        <div className="mx-auto w-full max-w-[26rem]">
          <KMeansPicture data={data} r={r} step={shown} />
          <p className="mt-1 text-caption text-muted-foreground">
            叉是聚类中心，点的颜色是它所在的组；虚线是相邻两个中心之间的分界，细线连着每个点和它的中心。
            {s.phase === "move" ? "挪中心这一步：点的颜色还是上一次分组的，分界淡了，下一步分组才按新中心重分。" : ""}
          </p>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="数据" className="col-span-full">
          <Segmented aria-label="数据" size="sm" value={data} onValueChange={(v) => pick(v as DataKey, k, start)} options={DATA_KEYS.map((d) => ({ value: d, label: DATA_LABEL[d] }))} />
        </ControlField>
        <SliderField label="k（分几组）" value={k} onChange={(v) => pick(data, Math.round(v), start)} min={K_RANGE.min} max={K_RANGE.max} step={1} format={(v) => String(Math.round(v))} />
        <SliderField label="起点" value={start} onChange={(v) => pick(data, k, Math.round(v))} min={START_RANGE.min} max={START_RANGE.max} step={1} format={(v) => `第 ${Math.round(v)} 个`} />
        <div className="col-span-full">
          <SliderField label="走到第几步" value={shown} onChange={(v) => setStep(Math.round(v))} min={0} max={lastStep} step={1} format={(v) => stepLabel(r.states[Math.min(lastStep, Math.max(0, Math.round(v)))], Math.round(v))} />
        </div>
      </LabControls>
      <LabReadouts>
        <Readout label="损失（距离平方和）" value={s.loss === null ? "—" : fLoss(s.loss)} color={trace.loss} />
        <Readout label="这一次停在" value={fLoss(r.final)} sub={`共 ${r.rounds} 轮`} />
        <Readout label={`k = ${k}，十个起点里最低`} value={fLoss(best.final)} sub={`起点 ${best.start}`} color={trace.good} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}

