import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source } from "@/lab"
import { clippedPath } from "@/widgets/fit/plots"
import { DATA_RECIPE, FRAMES, GRID_X, GRID_Y, PLANE_RANGE, PLANE_START, dataset, lift, liftFit, liftPredict, planeCircle, type Frame, type Plane } from "./boundary"
import { BOUNDARY_COLOR, BoundaryPlot, CLASS_COLOR, ClassLegend, Mark, PLOT, WRONG_COLOR, plotScales, regionPaths } from "./BoundaryPlot"
import { f2, pct } from "./boundary-format"

/*
 * 「把点抬起来」: the ring's 200 points, each lifted to the height x₁² + x₂² (its squared distance from the centre),
 * and a flat plane, height = c + k·x₁, that the reader raises and tilts. Below the plane counts as the inner disc.
 * Left, from above: where the plane cuts is always a circle, (x₁ − k/2)² + x₂² = c + k²/4. Right, from the side
 * (x₁ across, the height up): the plane is a straight line. Nothing is trained: the reader is the one setting the
 * model's two numbers.
 */

export const LAB_TITLE = "把点抬起来"

/** The side view: x₁ across as in the top view, the height up. */
export const SIDE_FRAME: Frame = { x: FRAMES.circles.x, y: [-0.08, 1.72] }

const fmt = (v: number) => f2(v)

/** The plain-words state. Exported for the tests. */
export function liftNote(p: Plane): { tone: "neutral" | "good" | "warn"; text: string } {
  const fit = liftFit(p)
  const circle = planeCircle(p)
  const { labels } = dataset("circles")
  const innerOut = fit.wrong.filter((i) => labels[i] === 1).length
  const outerIn = fit.wrong.filter((i) => labels[i] === 0).length
  const tilt = circle && Math.abs(p.k) > 1e-9 ? `隔板斜了：圆心挪到了 (${fmt(p.k / 2)}, 0)，半径也变了（不斜时是 ${fmt(Math.sqrt(p.c))}，现在是 ${fmt(circle.r)}）。` : ""
  if (!circle) {
    const touch = Math.abs(p.c + (p.k * p.k) / 4) < 1e-9
    const why = touch ? "隔板只在原点碰到碗底，切不出圆" : "隔板整个在碗底下面，没有切到"
    return { tone: "warn", text: `${why}，没有一个点在它下面：${fit.n} 个点全判成外环，只分对 ${fit.right} 个。` }
  }
  if (fit.right === fit.n) return { tone: "good", text: `${fit.n} 个点全分对。侧视图里，隔板从内圈和外环之间穿过；俯视图里，切出来的圆把内圈整个围在里面。${tilt}` }
  const parts: string[] = []
  if (innerOut) parts.push(`内圈有 ${innerOut} 个点抬得比隔板高，落在圆外，被判成外环`)
  if (outerIn) parts.push(`外环有 ${outerIn} 个点比隔板低，落在圆里，被判成内圈`)
  return { tone: "neutral", text: `分对 ${fit.right} 个（${pct(fit.accuracy)}）。${parts.join("；")}。${tilt}` }
}

/** The plane's prediction on a grid over a frame, for the shading. */
function cellsOver(fr: Frame, predictAt: (a: number, b: number) => number) {
  const cells = new Uint8Array(GRID_X * GRID_Y)
  const dx = (fr.x[1] - fr.x[0]) / GRID_X
  const dy = (fr.y[1] - fr.y[0]) / GRID_Y
  for (let j = 0; j < GRID_Y; j++) for (let i = 0; i < GRID_X; i++) cells[j * GRID_X + i] = predictAt(fr.x[0] + (i + 0.5) * dx, fr.y[0] + (j + 0.5) * dy)
  return cells
}

function circlePath(p: Plane): string {
  const c = planeCircle(p)
  if (!c) return ""
  const { sx, sy, box } = plotScales(FRAMES.circles)
  const pts = Array.from({ length: 161 }, (_, i) => {
    const a = (i / 160) * 2 * Math.PI
    return [sx(c.cx + c.r * Math.cos(a)), sy(c.cy + c.r * Math.sin(a))] as const
  })
  return clippedPath(pts, box)
}

/** From the side: every point at (x₁, x₁² + x₂²), the bowl's edge x₂ = 0, and the plane as a line. */
function SideView({ p, wrong }: { p: Plane; wrong: Set<number> }) {
  const fr = SIDE_FRAME
  const { sx, sy, box } = plotScales(fr)
  const { points, labels } = dataset("circles")
  const cells = React.useMemo(() => regionPaths(cellsOver(fr, (a, h) => (h < p.c + p.k * a ? 1 : 0)), PLOT.W, PLOT.H), [fr, p.c, p.k])
  const bowl = clippedPath(
    Array.from({ length: 81 }, (_, i) => {
      const a = fr.x[0] + ((fr.x[1] - fr.x[0]) * i) / 80
      return [sx(a), sy(a * a)] as const
    }),
    box,
  )
  const plane = clippedPath(
    [
      [sx(fr.x[0]), sy(p.c + p.k * fr.x[0])],
      [sx(fr.x[1]), sy(p.c + p.k * fr.x[1])],
    ],
    box,
  )
  return (
    <svg viewBox={`0 0 ${PLOT.W} ${PLOT.H}`} className="block h-auto w-full" role="img" aria-label={`侧视图：横轴是 x₁，竖轴是抬起的高度 x₁² + x₂²。隔板是一条直线，高度 = ${fmt(p.c)} + ${fmt(p.k)}·x₁`}>
      <rect x={0} y={0} width={PLOT.W} height={PLOT.H} fill="none" stroke="var(--border)" />
      <path d={cells[0]} fill={CLASS_COLOR[0]} fillOpacity={0.1} />
      <path d={cells[1]} fill={CLASS_COLOR[1]} fillOpacity={0.14} />
      <path d={bowl} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.25} strokeDasharray="4 4" />
      <text x={PLOT.W - 6} y={16} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        虚线：碗的剖面 x₂ = 0
      </text>
      <path d={plane} fill="none" stroke={BOUNDARY_COLOR} strokeWidth={2} />
      {points.map(([a, b], i) => (
        <Mark key={i} x={sx(a)} y={sy(lift(a, b))} cls={labels[i]} r={3.2} />
      ))}
      {points.map(([a, b], i) => (wrong.has(i) ? <circle key={`w${i}`} cx={sx(a)} cy={sy(lift(a, b))} r={6} fill="none" stroke={WRONG_COLOR} strokeWidth={1.5} /> : null))}
      <text x={6} y={16} fontSize={12} fill="var(--muted-foreground)">
        高度 x₁² + x₂²
      </text>
      <text x={PLOT.W - 6} y={PLOT.H - 8} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        x₁
      </text>
    </svg>
  )
}

export function LiftLab() {
  const [c, setC] = React.useState<number>(PLANE_START.c)
  const [k, setK] = React.useState<number>(PLANE_START.k)
  const p = { c, k }
  const fit = liftFit(p)
  const circle = planeCircle(p)
  const note = liftNote(p)
  const wrong = new Set(fit.wrong)
  const top = React.useMemo(() => cellsOver(FRAMES.circles, (a, b) => liftPredict({ c, k }, a, b)), [c, k])
  const reset = () => {
    setC(PLANE_START.c)
    setK(PLANE_START.k)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖「隔板的高度」（x₁ = 0 处的高度）和「隔板的倾斜」：侧视图里，隔板是一条直线；俯视图里，它切出来的边界怎么变？"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`你的浏览器当场算：每个点的高度是 x₁² + x₂²，比隔板低就判成内圈。没有训练，隔板的两个数由你定。数据是课程引擎的 circles 生成器用种子 ${DATA_RECIPE.seed} 生成的 200 个点（内圈、外环各 100 个），下一个实验的「圆环」也是这一份。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <BoundaryPlot data="circles" frame={FRAMES.circles} cells={top} boundary={circlePath(p)} wrong={fit.wrong} label={circle ? `俯视图：切出来的边界是圆心 (${fmt(circle.cx)}, 0)、半径 ${fmt(circle.r)} 的圆` : "俯视图：隔板没切到任何点"} />
              <figcaption className="mt-1 text-caption text-muted-foreground">俯视图（原来的平面）：实线是隔板切出来的边界。只画这个窗口里的部分，圆太大时会被裁掉</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <SideView p={p} wrong={wrong} />
              <figcaption className="mt-1 text-caption text-muted-foreground">侧视图：点抬到 x₁² + x₂² 的高度，实线是隔板；虚线是碗的中间剖面（x₂ = 0）。同样只画窗口里的部分</figcaption>
            </figure>
          </div>
          <p className="mt-2 text-caption text-muted-foreground">
            <ClassLegend data="circles" />
          </p>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="隔板的高度" value={c} onChange={setC} min={PLANE_RANGE.c.min} max={PLANE_RANGE.c.max} step={PLANE_RANGE.c.step} format={fmt} />
        <SliderField label="隔板的倾斜" value={k} onChange={setK} min={PLANE_RANGE.k.min} max={PLANE_RANGE.k.max} step={PLANE_RANGE.k.step} format={fmt} />
      </LabControls>
      <LabReadouts>
        <Readout label="分对" value={`${fit.right} / ${fit.n}`} color={fit.right === fit.n ? "var(--foreground)" : undefined} />
        <Readout label="俯视的边界" value={circle ? `圆心 (${fmt(circle.cx)}, 0)，半径 ${fmt(circle.r)}` : "没切到"} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
