import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, ControlField, Lab, LabControls, LabNote, LabStage, SliderField, Source, trace } from "@/lab"
import { num, term, vec } from "./format"
import { COL_RANGE, COL_STEP, E1, E2, FRAME_HALF, F_POINTS, LAB1_PICK, LAB1_START, TRANSFORMS, byColumns, byRows, column, fromColumns, kindOf, moveAll, snap, type Mat, type TransformId, type Vec } from "./matrices"
import { headPath, planeOf, type PlaneFrame } from "./plane"
import { StrokesOf, TransformedGrid, UnitCell } from "./matrix-plane"

/*
 * 「拖两列，看平面怎么变」: a 2×2 matrix, set by dragging where its two columns point (the images of (1, 0) and
 * (0, 1)), by four sliders, or by a button. The plane's grid and a batch of five points (an F, each point one column
 * of a 2×5 matrix) move with it, all in one matrix product. For one point, picked in the table or on the picture, the
 * product is worked out the two ways the lesson teaches: each row dotted with the point (the engine's matVec), and
 * the point's two numbers times the two columns, added. They agree everywhere; the tests walk the whole grid.
 */

export const LAB_TITLE = "拖两列，看平面怎么变"
/** The two workings, as the page names them (the film says the same words). */
export const WORK_LABELS = { rows: "逐行点积", cols: "按列相加" }

/** Colours: the first column (and (1, 0)), the second column (and (0, 1)), the F, the picked point. */
export const C1 = trace.data
export const C2 = trace.second
export const F_C = trace.weights
export const PICK_C = trace.third

export const FRAME: PlaneFrame = { x: [-FRAME_HALF, FRAME_HALF], y: [-FRAME_HALF, FRAME_HALF], unit: 24, pad: 6 }
const PRESETS: TransformId[] = ["identity", "stretch", "rotate", "shear", "flip", "squash"]
const POINT_NAMES = ["①", "②", "③", "④", "⑤"]

const deg0 = (r: number) => `${Math.round((r * 180) / Math.PI)}°`

/** The plain-words state. Exported for the tests. */
export function note(W: Mat): { tone: "neutral" | "good" | "warn"; text: string } {
  const k = kindOf(W)
  const c1 = column(W, 0)
  const c2 = column(W, 1)
  switch (k) {
    case "identity":
      return { tone: "neutral", text: "两列就是 (1, 0) 和 (0, 1)：每个点都留在原地。" }
    case "zero":
      return { tone: "warn", text: "两列都是 (0, 0)：每个点都落到原点。" }
    case "squash":
      return { tone: "warn", text: `两列 ${vec(c1)}、${vec(c2)} 在同一条过原点的直线上（有一列是 (0, 0) 也算）：整个平面被压成这条线。不同的点会落到同一处，从结果没法还原。` }
    case "flip":
      return { tone: "neutral", text: "F 的朝向反了：从第一列转到第二列，原来是逆时针，现在是顺时针（按转不到半圈的那个方向算）。边长和夹角也可能变。" }
    case "stretch":
      return { tone: "neutral", text: `只沿两个坐标轴伸缩：横着 × ${num(W[0][0])}，竖着 × ${num(W[1][1])}。方格变成长方形，线还是横平竖直。` }
    case "rotate": {
      const len = Math.hypot(c1[0], c1[1])
      const ang = Math.atan2(c1[1], c1[0])
      const how = Math.abs(Math.abs(ang) - Math.PI) < 1e-9 ? "转了 180°" : ang > 0 ? `逆时针转了 ${deg0(ang)}` : `顺时针转了 ${deg0(-ang)}`
      const turn = `两列一样长、互相垂直：F ${how}`
      return { tone: "neutral", text: Math.abs(len - 1) < 1e-9 ? `${turn}，形状和大小都没变。` : `${turn}，形状没变，每条边的长度变成原来的 ${len.toFixed(2)} 倍。` }
    }
    default:
      return { tone: "neutral", text: "方格变成了平行四边形，F 跟着变形。网格线还是直的，原点还在原点。" }
  }
}

/** The two workings for one point, as the page writes them. Exported for the tests. */
export function workings(W: Mat, p: Vec) {
  const rows = byRows(W, p)
  const cols = byColumns(W, p)
  return {
    rows,
    cols,
    byRows: W.map((row, i) => `${vec(row)} · ${vec(p)} = ${row.map((w, j) => `${term(w)} × ${term(p[j])}`).join(" + ")} = ${num(rows[i])}`),
    byColumns: `${term(p[0])} × ${vec(column(W, 0))} + ${term(p[1])} × ${vec(column(W, 1))} = ${vec(cols)}`,
  }
}

function Picture({ W, pick, onPick, onDrag }: { W: Mat; pick: number; onPick: (i: number) => void; onDrag: (which: 0 | 1, v: Vec) => void }) {
  const p = planeOf(FRAME)
  const svg = React.useRef<SVGSVGElement>(null)
  const dragging = React.useRef<0 | 1 | null>(null)
  /** Where the press landed relative to the handle's centre, in SVG units: the column stays put until the pointer moves. */
  const grabOffset = React.useRef({ x: 0, y: 0 })
  const clip = React.useId()
  const moved = moveAll(W, F_POINTS)
  const cols = [column(W, 0), column(W, 1)]

  const toSvg = (e: React.PointerEvent) => {
    const el = svg.current
    if (!el) return null
    const box = el.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * p.W, y: ((e.clientY - box.top) / box.height) * p.H }
  }
  const at = (e: React.PointerEvent) => {
    const u = toSvg(e)
    if (!u || dragging.current === null) return
    onDrag(dragging.current, [snap(p.wx(u.x - grabOffset.current.x)), snap(p.wy(u.y - grabOffset.current.y))])
  }
  const grab = (which: 0 | 1) => (e: React.PointerEvent) => {
    dragging.current = which
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    const u = toSvg(e)
    const c = cols[which]
    grabOffset.current = u ? { x: u.x - p.sx(c[0]), y: u.y - p.sy(c[1]) } : { x: 0, y: 0 }
  }
  const drop = () => (dragging.current = null)

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${p.W} ${p.H}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={`矩阵的两列 ${vec(cols[0])}、${vec(cols[1])}；F 的五个点变成 ${moved.map((v) => vec(v)).join("、")}`}
      onPointerMove={at}
      onPointerUp={drop}
      onPointerCancel={drop}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={FRAME.pad} y={FRAME.pad} width={p.W - 2 * FRAME.pad} height={p.H - 2 * FRAME.pad} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {/* the plane before: faint whole-number grid and the F, dashed */}
        <TransformedGrid frame={FRAME} plane={p} W={fromColumns([E1, E2])} reach={8} stroke="var(--border)" strokeWidth={0.75} />
        <StrokesOf plane={p} pts={F_POINTS} stroke="var(--faint-foreground)" strokeWidth={2} strokeDasharray="4 3" />
        {/* after: the same grid lines moved by W, and the F */}
        <TransformedGrid frame={FRAME} plane={p} W={W} reach={8} stroke={F_C} strokeWidth={0.9} opacity={0.35} />
        <UnitCell plane={p} W={W} fill={F_C} />
        <StrokesOf plane={p} pts={moved} stroke={F_C} strokeWidth={4} />
        {moved.map((v, i) => (
          <circle
            key={i}
            cx={p.sx(v[0])}
            cy={p.sy(v[1])}
            r={i === pick ? 6 : 4}
            fill={i === pick ? PICK_C : F_C}
            stroke="var(--background)"
            strokeWidth={1.5}
            style={{ cursor: "pointer" }}
            onClick={() => onPick(i)}
          />
        ))}
        {/* the two columns: where (1, 0) and (0, 1) land */}
        {cols.map((c, i) => {
          const x1 = p.sx(c[0])
          const y1 = p.sy(c[1])
          const x0 = p.sx(0)
          const y0 = p.sy(0)
          const len = Math.hypot(x1 - x0, y1 - y0)
          const color = i === 0 ? C1 : C2
          if (len < 1) return <circle key={i} cx={x0} cy={y0} r={4} fill={color} />
          const h = Math.min(10, len * 0.6)
          const k = Math.max(0, (len - h * 0.8) / len)
          return (
            <g key={i}>
              <line x1={x0} y1={y0} x2={x0 + (x1 - x0) * k} y2={y0 + (y1 - y0) * k} stroke={color} strokeWidth={3} strokeLinecap="round" />
              <path d={headPath(x0, y0, x1, y1, h)} fill={color} />
            </g>
          )
        })}
      </g>
      {/* labels and handles stay unclipped so a column at the edge can still be grabbed */}
      {cols.map((c, i) => {
        const color = i === 0 ? C1 : C2
        const n = Math.hypot(c[0], c[1])
        const ux = n === 0 ? (i === 0 ? 1 : 0) : c[0] / n
        const uy = n === 0 ? (i === 0 ? 0 : 1) : c[1] / n
        // two columns that land together: their names step apart sideways, and the second handle is the small one on top
        const together = Math.hypot(cols[0][0] - cols[1][0], cols[0][1] - cols[1][1]) < 0.75
        const side = together ? (i === 0 ? -1 : 1) * 22 : 0
        return (
          <g key={i}>
            <text x={p.sx(c[0]) + ux * 24 - uy * side} y={p.sy(c[1]) - uy * 24 + 4 - ux * side} textAnchor="middle" fontSize={12} fontWeight={600} fill={color} stroke="var(--background)" strokeWidth={3} paintOrder="stroke">
              {i === 0 ? "第一列" : "第二列"}
            </text>
            <circle
              cx={p.sx(c[0])}
              cy={p.sy(c[1])}
              r={together && i === 1 ? 8 : 15}
              fill={color}
              fillOpacity={0.12}
              stroke={color}
              strokeOpacity={0.5}
              style={{ cursor: "grab", touchAction: "none" }}
              aria-hidden
              onPointerDown={grab(i as 0 | 1)}
            />
          </g>
        )
      })}
    </svg>
  )
}

/** The batch: five points as columns, before and after. Click a column to pick its point. */
function Batch({ W, pick, onPick }: { W: Mat; pick: number; onPick: (i: number) => void }) {
  const moved = moveAll(W, F_POINTS)
  const cell = (i: number) => cn("px-1 py-0.5 text-right", i === pick && "bg-muted")
  return (
    <table className="tabular w-full border-collapse text-small" aria-label="F 的五个点：每个点占一列">
      <thead>
        <tr className="text-caption text-faint-foreground">
          <th className="px-1 py-0.5 text-left font-normal">点</th>
          {F_POINTS.map((_, i) => (
            <th key={i} className={cn(cell(i), "font-normal")}>
              <button type="button" className={cn("rounded px-1", i === pick ? "font-medium text-foreground" : "hover:text-foreground")} aria-pressed={i === pick} onClick={() => onPick(i)}>
                {POINT_NAMES[i]}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[0, 1].map((r) => (
          <tr key={`a${r}`} className={r === 0 ? "border-t" : undefined}>
            <td className="px-1 py-0.5 text-caption text-muted-foreground">{r === 0 ? "原来" : ""}</td>
            {F_POINTS.map((v, i) => (
              <td key={i} className={cn(cell(i), "text-muted-foreground")}>
                {num(v[r])}
              </td>
            ))}
          </tr>
        ))}
        {[0, 1].map((r) => (
          <tr key={`b${r}`} className={r === 0 ? "border-t" : undefined}>
            <td className="px-1 py-0.5 text-caption text-muted-foreground">{r === 0 ? "乘以后" : ""}</td>
            {moved.map((v, i) => (
              <td key={i} className={cell(i)} style={{ color: i === pick ? PICK_C : F_C }}>
                {num(v[r])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** A 2×2 matrix in brackets, its columns in their colours. */
export function MatrixView({ W, label }: { W: Mat; label?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      {label}
      <span className="tabular inline-grid grid-cols-2 gap-x-2 border-x px-1.5 py-0.5 text-small font-medium" style={{ borderColor: "var(--muted-foreground)" }}>
        {W.flatMap((row, i) =>
          row.map((v, j) => (
            <span key={`${i}${j}`} className="text-right" style={{ color: j === 0 ? C1 : C2 }}>
              {num(v)}
            </span>
          )),
        )}
      </span>
    </span>
  )
}

function Workings({ W, pick, onPick }: { W: Mat; pick: number; onPick: (i: number) => void }) {
  const pt = F_POINTS[pick]
  const w = workings(W, pt)
  return (
    <div className="flex min-w-0 flex-col gap-3 text-small">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <MatrixView W={W} label={<span className="text-caption text-muted-foreground">矩阵</span>} />
        <span className="tabular" style={{ color: PICK_C }}>
          点 {POINT_NAMES[pick]} {vec(pt)} → {vec(w.rows)}
        </span>
      </div>
      <div>
        <p className="m-0 text-caption text-muted-foreground">{WORK_LABELS.rows}：每一行和这个点做点积</p>
        {w.byRows.map((s, i) => (
          <p key={i} className="tabular m-0 mt-0.5 break-words">
            {s}
          </p>
        ))}
      </div>
      <div>
        <p className="m-0 text-caption text-muted-foreground">{WORK_LABELS.cols}：两个数分别乘两列，再相加</p>
        <p className="tabular m-0 mt-0.5 break-words">{w.byColumns}</p>
      </div>
      <Batch W={W} pick={pick} onPick={onPick} />
    </div>
  )
}

export function MatrixLab() {
  const [W, setW] = React.useState<Mat>(TRANSFORMS[LAB1_START].W)
  const [pick, setPick] = React.useState(LAB1_PICK)
  const n = note(W)
  const setCol = (which: 0 | 1, v: Vec) => setW((cur) => fromColumns(which === 0 ? [v, column(cur, 1)] : [column(cur, 0), v]))
  const setEntry = (i: 0 | 1, j: 0 | 1) => (v: number) => setW((cur) => cur.map((row, r) => row.map((x, c) => (r === i && c === j ? snap(v) : x))))
  const active = PRESETS.find((id) => TRANSFORMS[id].W.every((row, i) => row.every((v, j) => v === W[i][j])))
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖两列的箭头尖，或者用下面的按钮和滑条。看 (1, 0) 和 (0, 1) 落在哪。再点图上的落点或表头的 ①–⑤，对比两种算法的得数。点重合时，用表头选。"
      onReset={() => {
        setW(TRANSFORMS[LAB1_START].W)
        setPick(LAB1_PICK)
      }}
      actions={
        <Source
          kind="live"
          detail={`矩阵由你来定（每个数从 −${COL_RANGE} 到 ${COL_RANGE}，一格 ${COL_STEP}）。按钮的预设矩阵和 F 的五个固定坐标都取自 matrices.ts。所有乘法都在你的浏览器里当场算：逐行点积用的是课程引擎的 matVec（矩阵的每一行和向量做一次点积，引擎里讲解用的单头注意力也用它），按列相加是另写的，不经过点积。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-start gap-4 @[34rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <Picture W={W} pick={pick} onPick={setPick} onDrag={setCol} />
              <figcaption className="mt-1 text-caption text-muted-foreground">虚线是原来的 F，实线是乘以后的；淡色的线是原来的方格网变成的样子</figcaption>
            </figure>
            <Workings W={W} pick={pick} onPick={setPick} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="换一个矩阵" className="col-span-full">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((id) => (
              <Button key={id} type="button" size="sm" variant={active === id ? "primary" : "secondary"} aria-pressed={active === id} onClick={() => setW(TRANSFORMS[id].W)}>
                {TRANSFORMS[id].label}
              </Button>
            ))}
          </div>
        </ControlField>
        <SliderField label="第一列的第 1 个数（横）" value={W[0][0]} onChange={setEntry(0, 0)} min={-COL_RANGE} max={COL_RANGE} step={COL_STEP} format={num} color={C1} />
        <SliderField label="第二列的第 1 个数（横）" value={W[0][1]} onChange={setEntry(0, 1)} min={-COL_RANGE} max={COL_RANGE} step={COL_STEP} format={num} color={C2} />
        <SliderField label="第一列的第 2 个数（竖）" value={W[1][0]} onChange={setEntry(1, 0)} min={-COL_RANGE} max={COL_RANGE} step={COL_STEP} format={num} color={C1} />
        <SliderField label="第二列的第 2 个数（竖）" value={W[1][1]} onChange={setEntry(1, 1)} min={-COL_RANGE} max={COL_RANGE} step={COL_STEP} format={num} color={C2} />
      </LabControls>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}

