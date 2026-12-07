import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { deg, f2, num, term, vec } from "./format"
import { AngleArc, Grid, LineThrough, TipLabel, VecArrow, bisector, planeOf, type PlaneFrame } from "./plane"
import { JIA, YI_RANGE, YI_START, YI_STEP, angleBetween, dot, geometricDot, length, products, projection, projectionPoint, signOf, snap, type Vec } from "./vectors"

/*
 * 「拖动乙，看点积」: 甲 is fixed at (3, 1); the reader moves 乙 (drag its tip, or the two sliders, on a 0.5 grid).
 * The dot product is worked out twice, side by side: position by position (the engine's dot), and as 甲's length ×
 * 乙's projection on 甲, the projection read off the two arrows' directions (vectors.ts geometricDot). The picture
 * draws that projection, so its sign and the dot product's sign can be watched turning over together.
 */

export const LAB_TITLE = "拖动乙，看点积"

/** Colours: 甲 and the target of the second experiment share one, 乙 and No. 2 another. */
export const JIA_C = trace.data
export const YI_C = trace.second
export const PROJ_C = trace.fourth
export const DOT_C = trace.third

const FRAME: PlaneFrame = { x: [-4.4, 4.4], y: [-4.4, 4.4], unit: 38, pad: 6 }

/** The two ways of getting the number, as the page writes them. Exported for the tests. */
export function workings(yi: Vec) {
  const prod = products(JIA, yi)
  const d = dot(JIA, yi)
  const proj = projection(JIA, yi) ?? 0
  return {
    byParts: `${JIA.map((a, i) => `${term(a)} × ${term(yi[i])}`).join(" + ")} = ${prod.map(term).join(" + ")} = ${num(d)}`,
    dot: d,
    lenJia: length(JIA),
    proj,
    geo: geometricDot(JIA, yi),
    /** 甲's length × the projection, as shown: three decimals each. */
    byGeometry: `${length(JIA).toFixed(3)} × ${fixedSigned(proj)}`,
  }
}

/** Three decimals with a real minus, in brackets when negative: 1.581, (−1.581). */
const fixedSigned = (v: number) => (Math.abs(v) < 5e-4 ? "0.000" : v < 0 ? `(${v.toFixed(3).replace("-", "−")})` : v.toFixed(3))

/** The plain-words state. Exported for the tests. */
export function note(yi: Vec): { tone: "neutral" | "good" | "warn"; text: string } {
  const d = dot(JIA, yi)
  const ang = angleBetween(JIA, yi)
  if (ang === null) return { tone: "warn", text: "乙是 (0, 0)：长度是 0，没有方向，也就谈不上夹角。每个乘积都是 0，点积是 0。" }
  const s = signOf(d)
  if (s === "zero") return { tone: "good", text: `夹角正好 90°：乙和甲垂直，投影缩成原点上的一个点，点积是 0。` }
  if (s === "negative")
    return { tone: "neutral", text: `夹角 ${deg(ang)}，大于 90°：投影落在甲的反方向，点积是负的（${num(d)}）。` }
  if (Math.round(ang) === 0) return { tone: "neutral", text: `乙和甲方向相同：投影就是乙本身，点积等于两个长度相乘（${num(d)}）。` }
  return { tone: "neutral", text: `夹角 ${deg(ang)}，小于 90°：投影朝着甲的方向，点积是正的（${num(d)}）。` }
}

function Picture({ yi, onDrag }: { yi: Vec; onDrag: (v: Vec) => void }) {
  const p = planeOf(FRAME)
  const svg = React.useRef<SVGSVGElement>(null)
  const dragging = React.useRef(false)
  const foot = projectionPoint(JIA, yi)
  const ang = angleBetween(JIA, yi)
  const mid = bisector(JIA, yi)
  const yiZero = length(yi) === 0

  const at = (e: React.PointerEvent) => {
    const el = svg.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const ux = ((e.clientX - box.left) / box.width) * p.W
    const uy = ((e.clientY - box.top) / box.height) * p.H
    onDrag([snap(p.wx(ux)), snap(p.wy(uy))])
  }

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${p.W} ${p.H}`}
      className="block h-auto w-full select-none"
      role="img"
      aria-label={`甲 ${vec(JIA)}，乙 ${vec(yi)}，点积 ${num(dot(JIA, yi))}`}
      onPointerMove={(e) => dragging.current && at(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <Grid f={FRAME} p={p} />
      <LineThrough f={FRAME} p={p} v={JIA} stroke={JIA_C} strokeWidth={1} strokeDasharray="4 4" opacity={0.45} />
      {/* the projection: from the origin along 甲's line to the foot of the perpendicular */}
      {!yiZero && (
        <>
          <line x1={p.sx(yi[0])} y1={p.sy(yi[1])} x2={p.sx(foot[0])} y2={p.sy(foot[1])} stroke={PROJ_C} strokeWidth={1.25} strokeDasharray="3 3" />
          <line x1={p.sx(0)} y1={p.sy(0)} x2={p.sx(foot[0])} y2={p.sy(foot[1])} stroke={PROJ_C} strokeWidth={6} strokeLinecap="round" opacity={0.55} />
        </>
      )}
      {ang !== null && ang > 0.5 && (
        <>
          <AngleArc p={p} a={JIA} b={yi} r={26} stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <text x={p.sx(0) + mid[0] * 42} y={p.sy(0) - mid[1] * 42 + 4} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {deg(ang)}
          </text>
        </>
      )}
      <VecArrow p={p} v={JIA} color={JIA_C} />
      <VecArrow p={p} v={yi} color={YI_C} />
      <TipLabel p={p} v={JIA} color={JIA_C}>
        甲
      </TipLabel>
      {!yiZero && (
        <TipLabel p={p} v={yi} color={YI_C} dist={26} side={angleBetween(JIA, yi)! < 12 ? 14 : 0}>
          乙
        </TipLabel>
      )}
      {/* the handle: a wide target on 乙's tip */}
      <circle
        cx={p.sx(yi[0])}
        cy={p.sy(yi[1])}
        r={16}
        fill={YI_C}
        fillOpacity={0.12}
        stroke={YI_C}
        strokeOpacity={0.5}
        style={{ cursor: "grab", touchAction: "none" }}
        aria-hidden
        onPointerDown={(e) => {
          dragging.current = true
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
          at(e)
        }}
        onPointerMove={(e) => dragging.current && at(e)}
        onPointerUp={() => (dragging.current = false)}
      />
    </svg>
  )
}

function Workings({ yi }: { yi: Vec }) {
  const w = workings(yi)
  return (
    <div className="flex min-w-0 flex-col gap-3 text-small">
      <div className="tabular">
        <span style={{ color: JIA_C }} className="font-medium">
          甲 {vec(JIA)}
        </span>
        <span className="text-muted-foreground"> · </span>
        <span style={{ color: YI_C }} className="font-medium">
          乙 {vec(yi)}
        </span>
      </div>
      <div>
        <p className="m-0 text-caption text-muted-foreground">算法一：对应相乘，再相加</p>
        <p className="tabular m-0 mt-0.5 break-words">{w.byParts}</p>
      </div>
      <div>
        <p className="m-0 text-caption text-muted-foreground">算法二：甲的长度 × 投影</p>
        <p className="tabular m-0 mt-0.5">
          {w.byGeometry} ≈ <span style={{ color: DOT_C }}>{f2(w.geo)}</span>
        </p>
      </div>
    </div>
  )
}

export function DotLab() {
  const [yi, setYi] = React.useState<Vec>(YI_START)
  const d = dot(JIA, yi)
  const ang = angleBetween(JIA, yi)
  const n = note(yi)
  const set = (i: 0 | 1) => (v: number) => setYi((cur) => (i === 0 ? [snap(v), cur[1]] : [cur[0], snap(v)]))
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖乙的箭头尖，或者用下面两个滑条。盯住两样：点积什么时候变成 0、什么时候变负；两种算法的得数是不是始终一样。"
      onReset={() => setYi(YI_START)}
      actions={
        <Source
          kind="live"
          detail={`甲固定为 ${vec(JIA)}，乙由你来定（每个数从 −${YI_RANGE} 到 ${YI_RANGE}，一格 ${YI_STEP}）。点积、长度、夹角和投影都在你的浏览器里当场算：算法一用的 dot 函数，就是课程引擎里讲解用的单头注意力所用的那一个；算法二的投影由两个箭头的方向和乙的长度算出，不经过点积。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[34rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <Picture yi={yi} onDrag={setYi} />
              <figcaption className="mt-1 text-caption text-muted-foreground">虚线是甲所在的直线；粗的那一段是乙在甲方向上的投影</figcaption>
            </figure>
            <Workings yi={yi} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="乙的第 1 个数（横）" value={yi[0]} onChange={set(0)} min={-YI_RANGE} max={YI_RANGE} step={YI_STEP} format={num} color={YI_C} />
        <SliderField label="乙的第 2 个数（竖）" value={yi[1]} onChange={set(1)} min={-YI_RANGE} max={YI_RANGE} step={YI_STEP} format={num} color={YI_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="点积" value={num(d)} color={DOT_C} />
        <Readout label="夹角" value={ang === null ? "—" : deg(ang)} />
        <Readout label="甲的长度" value={f2(length(JIA))} color={JIA_C} />
        <Readout label="乙的长度" value={f2(length(yi))} color={YI_C} />
        <Readout label="投影" value={f2(projection(JIA, yi) ?? 0)} color={PROJ_C} sub="为负时：落在甲的反方向" />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
