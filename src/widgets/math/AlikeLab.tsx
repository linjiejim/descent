import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { ControlField, Lab, LabControls, LabNote, LabStage, Segmented, SliderField, Source } from "@/lab"
import { DOT_C, JIA_C, PROJ_C, YI_C } from "./DotLab"
import { deg, f2 } from "./format"
import { Grid, LineThrough, TipLabel, VecArrow, planeOf, type PlaneFrame } from "./plane"
import { CANDIDATES, TARGET, TARGET_VEC, TIE, TWO_LEN, TWO_OFF, polar, ranking, withTwo, type Measure, type Scored } from "./vectors"

/*
 * 「谁和目标最像」: a target and four candidates, ranked by dot product or by cosine similarity. The reader stretches
 * and turns No. 2. By dot product the ranking follows each candidate's projection on the target (its length × the
 * cosine), so a long candidate that points further off can beat one pointing the same way; by cosine similarity the
 * lengths are divided out, and stretching No. 2 never moves it. In cosine mode the picture shows each candidate cut
 * to length 1 (on the unit circle), whose projection is its cosine.
 */

export const LAB_TITLE = "谁和目标最像"
export const MEASURE_LABEL: Record<Measure, string> = { dot: "按点积排", cos: "按余弦相似度排" }
const START = CANDIDATES.find((c) => c.id === 2)!
const OTHER_C = "var(--muted-foreground)"

/** Wide enough for No. 2 at its longest, turned anywhere from the target's direction to the opposite one. */
const FRAME: PlaneFrame = { x: [-3.6, 3.6], y: [-1.4, 3.7], unit: 44, pad: 6 }

const name = (s: Scored) => `${s.c.id} 号`

/** The plain-words reading of a ranking. Exported for the tests. */
export function note(rows: Scored[], by: Measure): string {
  const top = rows[0]
  const one = rows.findIndex((r) => r.c.id === 1)
  const two = rows.findIndex((r) => r.c.id === 2)
  const r2 = rows[two]
  const tiedTop = rows.length > 1 && Math.abs(rows[1][by] - top[by]) <= TIE
  if (by === "dot") {
    if (tiedTop) return `${name(top)}和${name(rows[1])}的点积一样大（${f2(top.dot)}），并列第一：两个投影一样长。`
    if (top.c.id === 2)
      return `按点积，2 号排第一：它和目标差 ${deg(r2.angle)}，可它长 ${f2(r2.c.len)}，在目标方向上的投影是 ${f2(r2.proj)}，比 1 号的 ${f2(rows[one].proj)} 还长。方向和目标一样的 1 号排第 ${one + 1}。`
    if (r2.dot < 0) return `2 号和目标差 ${deg(r2.angle)}，超过了 90°：投影落在反方向，点积是负的（${f2(r2.dot)}），拉得越长越靠后。`
    return `按点积，${name(top)}排第一，2 号排第 ${two + 1}：它在目标方向上的投影是 ${f2(r2.proj)}。目标是同一个，点积的名次就是各个投影从大到小的顺序。`
  }
  if (tiedTop) return `${name(top)}和${name(rows[1])}方向相同，余弦相似度都是 ${f2(top.cos)}，并列第一：长度不算。`
  return `按余弦相似度，${name(top)}排第一（${f2(top.cos)}）。2 号的余弦相似度是 ${f2(r2.cos)}，排第 ${two + 1}：拖它的长度，这个数不会变，只有转它的方向才会变。`
}

function Picture({ rows, by }: { rows: Scored[]; by: Measure }) {
  const p = planeOf(FRAME)
  const byId = (id: number) => rows.find((r) => r.c.id === id)!
  const u = TARGET_VEC.map((x) => x / TARGET.len)
  // where each candidate's mark sits on the target's line: its projection (dot) or its cosine (cos, on the unit circle)
  const mark = (s: Scored) => (by === "dot" ? s.proj : s.cos)
  const unit = (s: Scored) => polar(1, TARGET.deg + s.c.off)
  return (
    <svg viewBox={`0 0 ${p.W} ${p.H}`} className="block h-auto w-full" role="img" aria-label={`目标和四个候选，${MEASURE_LABEL[by]}：${rows.map(name).join("、")}`}>
      <Grid f={FRAME} p={p} />
      <LineThrough f={FRAME} p={p} v={TARGET_VEC} stroke={JIA_C} strokeWidth={1} strokeDasharray="4 4" opacity={0.45} />
      {by === "cos" && <circle cx={p.sx(0)} cy={p.sy(0)} r={FRAME.unit} fill="none" stroke="var(--muted-foreground)" strokeWidth={1} strokeDasharray="3 3" />}
      {/* each candidate's drop onto the target's line: from its tip (dot) or from its point on the unit circle (cos) */}
      {rows.map((s) => {
        const from = by === "dot" ? s.v : unit(s)
        const m = mark(s)
        return (
          <g key={s.c.id}>
            <line x1={p.sx(from[0])} y1={p.sy(from[1])} x2={p.sx(u[0] * m)} y2={p.sy(u[1] * m)} stroke={PROJ_C} strokeWidth={1} strokeDasharray="2 3" opacity={0.8} />
            {by === "cos" && <circle cx={p.sx(from[0])} cy={p.sy(from[1])} r={3} fill={s.c.id === 2 ? YI_C : OTHER_C} />}
          </g>
        )
      })}
      <VecArrow p={p} v={TARGET_VEC} color={JIA_C} width={4} head={12} opacity={0.55} />
      {[1, 3, 4, 2].map((id) => {
        const s = byId(id)
        return <VecArrow key={id} p={p} v={s.v} color={id === 2 ? YI_C : OTHER_C} width={id === 2 ? 2.5 : 1.75} head={id === 2 ? 10 : 8} />
      })}
      {rows.map((s) => {
        const m = mark(s)
        return <circle key={s.c.id} cx={p.sx(u[0] * m)} cy={p.sy(u[1] * m)} r={4} fill={s.c.id === 2 ? YI_C : OTHER_C} stroke={PROJ_C} strokeWidth={1.5} />
      })}
      <TipLabel p={p} v={TARGET_VEC} color={JIA_C} dist={10} side={16}>
        目标
      </TipLabel>
      {[1, 2, 3, 4].map((id) => {
        const s = byId(id)
        return (
          <TipLabel key={id} p={p} v={s.v} color={id === 2 ? YI_C : OTHER_C} side={Math.abs(s.c.off) < 12 ? -14 : 0} dist={Math.abs(s.c.off) < 12 ? 4 : 14}>
            {id}
          </TipLabel>
        )
      })}
    </svg>
  )
}

function Table({ rows, by }: { rows: Scored[]; by: Measure }) {
  const hot = (m: Measure) => cn("px-1.5 py-1 text-right", m === by ? "font-medium text-foreground" : "text-muted-foreground")
  return (
    <table className="tabular w-full border-collapse text-small" aria-label={MEASURE_LABEL[by]}>
      <thead>
        <tr className="text-caption text-faint-foreground">
          <th className="px-1.5 py-1 text-left font-normal">名次</th>
          <th className="px-1.5 py-1 text-left font-normal">候选</th>
          <th className="px-1.5 py-1 text-right font-normal">长度</th>
          <th className="px-1.5 py-1 text-right font-normal">夹角</th>
          <th className="px-1.5 py-1 text-right font-normal">点积</th>
          <th className="px-1.5 py-1 text-right font-normal">余弦</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s, i) => (
          <tr key={s.c.id} className={cn("border-t", i === 0 && "bg-muted")}>
            <td className="px-1.5 py-1 text-muted-foreground">{i + 1}</td>
            <td className="px-1.5 py-1 font-medium" style={{ color: s.c.id === 2 ? YI_C : undefined }}>
              {s.c.id} 号
            </td>
            <td className="px-1.5 py-1 text-right text-muted-foreground">{f2(s.c.len)}</td>
            <td className="px-1.5 py-1 text-right text-muted-foreground">{deg(s.angle)}</td>
            <td className={hot("dot")} style={by === "dot" ? { color: DOT_C } : undefined}>
              {f2(s.dot)}
            </td>
            <td className={hot("cos")} style={by === "cos" ? { color: DOT_C } : undefined}>
              {f2(s.cos)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function AlikeLab() {
  const [by, setBy] = React.useState<Measure>("dot")
  const [len, setLen] = React.useState(START.len)
  const [off, setOff] = React.useState(START.off)
  const rows = ranking(withTwo(len, off), by)
  return (
    <Lab
      title={LAB_TITLE}
      hint="切换排名的算法，再拖 2 号的长度和方向。盯住 1 号和 2 号谁排在前面。"
      onReset={() => {
        setBy("dot")
        setLen(START.len)
        setOff(START.off)
      }}
      actions={
        <Source
          kind="live"
          detail={`目标长 ${TARGET.len}；四个候选是写在组件里的固定向量（1 号和目标同向、长 1，3 号偏 −40°、长 1.6，4 号偏 120°、长 2），2 号由你来拉长、转动。它们不代表任何真实数据，只用来比两种算法。点积、余弦相似度和排名都在你的浏览器里当场算。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[34rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <Picture rows={rows} by={by} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {by === "dot" ? "直线上的圆点：每个候选在目标方向上的投影，在目标这一侧越远，点积越大" : "每个候选缩成长度 1（虚线圆上），再投到目标方向上：落点就是余弦相似度"}
              </figcaption>
            </figure>
            <Table rows={rows} by={by} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="排名" className="col-span-full">
          <Segmented aria-label="排名的算法" size="sm" value={by} onValueChange={(v) => setBy(v as Measure)} options={(["dot", "cos"] as const).map((m) => ({ value: m, label: MEASURE_LABEL[m] }))} />
        </ControlField>
        <SliderField label="2 号的长度" value={len} onChange={(v) => setLen(Math.round(v * 10) / 10)} min={TWO_LEN.min} max={TWO_LEN.max} step={TWO_LEN.step} format={f2} color={YI_C} />
        <SliderField label="2 号和目标的夹角" value={off} onChange={(v) => setOff(Math.round(v))} min={TWO_OFF.min} max={TWO_OFF.max} step={TWO_OFF.step} format={deg} color={YI_C} />
      </LabControls>
      <LabNote>{note(rows, by)}</LabNote>
    </Lab>
  )
}
