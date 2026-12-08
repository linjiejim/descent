import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { CLUSTERS, CLUSTER_SPREAD, DIMS, DIST_SEED, POINTS, distanceSample, f1, f2, pct, type DistanceSample, type Layout } from "./highdim"

/*
 * 「最近和最远」: POINTS random points in d dimensions and a query point, each point drawn at its distance from the
 * query divided by the farthest one (so the farthest sits at 1). Randomly scattered, the dots slide right and bunch
 * as d grows: the nearest is hardly nearer than the farthest. In clumps (CLUSTERS of them, the query in one), the
 * query's own clump stays well to the left of the rest, though inside it the dots bunch just the same.
 */

export const LAB_TITLE = "最近和最远"
export const LAYOUT_LABEL: Record<Layout, string> = { random: "随机撒", clusters: `成团（${CLUSTERS} 团）` }
export const DOT_C = "var(--muted-foreground)"
export const SAME_C = trace.second
export const NEAR_C = trace.fourth
const DIM_DEFAULT = 0

const W = 560
const H = 170
const PAD = { l: 16, r: 16, t: 24, b: 40 }
const PW = W - PAD.l - PAD.r
const PH = H - PAD.t - PAD.b

/** A fixed jitter per point, 0…1, so a dot keeps its height while it slides. */
export const jitter = (k: number) => {
  const x = Math.sin((k + 1) * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

/** Share of the farthest distance that each group sits within (clusters): the query's clump's farthest, the rest's nearest. */
export function groups(s: DistanceSample) {
  let sameMax = 0
  let sameMin = Infinity
  let otherMin = Infinity
  s.dist.forEach((x, k) => {
    if (s.same[k]) {
      sameMax = Math.max(sameMax, x)
      sameMin = Math.min(sameMin, x)
    } else otherMin = Math.min(otherMin, x)
  })
  return { sameMax: sameMax / s.farthest, otherMin: otherMin / s.farthest, sameRatio: sameMax / sameMin }
}

/** The plain-words reading. Exported for the tests. */
export function note(s: DistanceSample): { tone: "neutral" | "warn" | "good"; text: string } {
  if (s.layout === "clusters") {
    const g = groups(s)
    const where = `查询点那一团最远的约占最远距离的 ${pct(g.sameMax)}，别的团最近的约占 ${pct(g.otherMin)}`
    if (g.sameMax < g.otherMin)
      return {
        tone: "good",
        text: `${s.d} 维，成团：${where}，两边的距离分开了。${g.sameRatio < 1.5 ? "可团里谁最近，照样挤在一起分不太开。" : `团里最远的是最近的 ${f1(g.sameRatio)} 倍，团里还分得开。`}`,
      }
    return { tone: "neutral", text: `${s.d} 维，成团：${where}，两组到查询点的距离有重叠，查询点那一团（彩色）和别的点混着。往高拖一拖。` }
  }
  if (s.ratio < 1.5)
    return { tone: "warn", text: `${s.d} 维，随机撒：距离全挤在一起，最远的只是最近的 ${f1(s.ratio)} 倍。最近的邻居，比别的点近不了多少。` }
  return { tone: "neutral", text: `${s.d} 维，随机撒：有近有远，最远的是最近的 ${f1(s.ratio)} 倍。` }
}

function Strip({ s }: { s: DistanceSample }) {
  const x = (share: number) => PAD.l + share * PW
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const far = s.dist.findIndex((v) => v === s.farthest)
  const dotAt = (k: number) => ({ cx: x(s.dist[k] / s.farthest), cy: PAD.t + 6 + jitter(k) * (PH - 12) })
  const near = dotAt(s.nearestAt)
  const farP = dotAt(far)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${s.d} 维，${LAYOUT_LABEL[s.layout]}：${POINTS} 个点到查询点的距离，最远的是最近的 ${f1(s.ratio)} 倍`}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={PAD.t} y2={PAD.t + PH} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} />
          <text x={x(v)} y={PAD.t + PH + 16} textAnchor={v === 0 ? "start" : v === 1 ? "end" : "middle"} fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {v === 0 ? "0：查询点" : String(v)}
          </text>
        </g>
      ))}
      {Array.from(s.dist, (_, k) => {
        const p = dotAt(k)
        return <circle key={k} cx={p.cx} cy={p.cy} r={3} fill={s.same[k] ? SAME_C : DOT_C} opacity={s.same[k] ? 0.9 : 0.55} />
      })}
      {/* the query itself, at distance 0 */}
      <path d={`M${x(0)} ${PAD.t + PH / 2 - 6}l6 6l-6 6l-6 -6Z`} fill="var(--foreground)" />
      <circle cx={near.cx} cy={near.cy} r={6} fill="none" stroke={NEAR_C} strokeWidth={2} />
      <circle cx={farP.cx} cy={farP.cy} r={6} fill="none" stroke="var(--foreground)" strokeWidth={1.5} />
      <text x={near.cx} y={PAD.t - 8} textAnchor="middle" fontSize={12} fill={NEAR_C}>
        最近
      </text>
      <text x={Math.min(farP.cx, W - PAD.r - 12)} y={PAD.t - 8} textAnchor="middle" fontSize={12} fill="var(--foreground)">
        最远
      </text>
      <text x={W / 2} y={H - 4} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
        到查询点的距离（最远的记为 1）
      </text>
    </svg>
  )
}

export function DistanceLab() {
  const [i, setI] = React.useState(DIM_DEFAULT)
  const [layout, setLayout] = React.useState<Layout>("random")
  const [seed, setSeed] = React.useState(DIST_SEED)
  const d = DIMS[i]
  const s = distanceSample(d, layout, seed)
  const n = note(s)
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖维度，看点怎么挤到右边；再切到「成团」，看查询点那一团怎么和别的分开。"
      onReset={() => {
        setI(DIM_DEFAULT)
        setLayout("random")
        setSeed(DIST_SEED)
      }}
      actions={
        <Source
          kind="live"
          detail={`${POINTS} 个点和一个查询点，都在你的浏览器里当场抽、当场算距离（课程引擎的 rng，种子 ${DIST_SEED}，「换一批」种子加 1）。随机撒：每个数从标准正态分布抽。成团：${CLUSTERS} 个团中心，每个数从标准正态分布抽；每个点 = 它那一团的中心 + ${CLUSTER_SPREAD} × 标准正态，查询点是第一团里的又一个点。这些点是人造的，不代表任何真实数据。`}
        />
      }
    >
      <LabStage>
        <Strip s={s} />
        <p className="mt-1 text-caption text-muted-foreground">
          每个圆点是一个点，横着放在它到查询点的距离上，最远的当作 1（下面三项读数是原始距离）；上下错开只是为了看清。圈出来的是最近和最远的两个。{layout === "clusters" ? "彩色：和查询点同一团的。" : ""}
        </p>
      </LabStage>
      <LabReadouts>
        <Readout label="最近的距离" value={f2(s.nearest)} color={NEAR_C} />
        <Readout label="最远的距离" value={f2(s.farthest)} />
        <Readout label="最远 ÷ 最近" value={`${f1(s.ratio)} 倍`} />
      </LabReadouts>
      <LabControls columns={2}>
        <SliderField label="维度 d" value={i} onChange={(v) => setI(Math.round(v))} min={0} max={DIMS.length - 1} step={1} format={(v) => String(DIMS[Math.round(v)])} color={trace.data} />
        <ControlField label="点怎么撒">
          <Segmented aria-label="点怎么撒" size="sm" value={layout} onValueChange={(v) => setLayout(v as Layout)} options={(["random", "clusters"] as const).map((m) => ({ value: m, label: LAYOUT_LABEL[m] }))} />
        </ControlField>
        <ControlField label="随机的点">
          <Button size="sm" variant="secondary" onClick={() => setSeed((x) => x + 1)}>
            换一批
          </Button>
        </ControlField>
      </LabControls>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
