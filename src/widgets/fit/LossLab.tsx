import * as React from "react"
import { Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace, type Goal } from "@/lab"
import { BEST, N, XS, YS } from "./descent"
import { f3, fLoss } from "./format"
import { isolines, sampleGrid } from "./isolines"
import { BEST_ABS, B_RANGE, LOSS_GOALS, METHODS, METHOD_ORDER, MIN_ABS, MIN_SQUARE, START, W_RANGE, X_MEAN, Y_MEAN, errorsAt, judgeKnobs, meanAbsError, meanError, meanSqError, type Method } from "./loss"
import { DATA_FRAME, DataPlot, LEVELS, MAP_FRAME, clampPx, clippedPath, contourPath, mapBox, scales, type Rect } from "./plots"

/*
 * 「拧两个旋钮，找谷底」: the knobs w and b set a line through the twelve points; its twelve errors are drawn on the
 * data (signed, absolute, or as squares) and turned into one number three ways. Right, the map of that number over
 * (w, b): the squared error's ellipses (the same map as 梯度下降), the absolute error's polygons, or the plain mean's
 * parallel lines with no bottom at all. The goals are judged here, in one place, from (w, b).
 */

export const CHALLENGE_ID = "fit/loss:knobs"

/** Each method's colour, on the data and on the map. */
export const METHOD_COLOR: Record<Method, string> = { signed: "var(--muted-foreground)", abs: trace.second, square: trace.loss }
/** Signed errors: the line above the point (positive) or below it (negative). */
export const SIGN_COLOR = { pos: trace.fourth, neg: trace.third } as const

// ---------- the maps ----------

/** Contour levels of the mean absolute error, as the gap above its lowest value. */
export const ABS_LEVELS = [0.02, 0.05, 0.1, 0.2, 0.4, 0.8, 1.6, 3.2, 6.4]
/** The plain mean's lines: every whole number from −9 to 9 crosses the map. */
export const SIGNED_LEVELS = Array.from({ length: 19 }, (_, k) => k - 9)

let absPaths: string[] | null = null
/** The mean absolute error's contours on the map, computed once (a 98 × 112 grid, a few milliseconds). */
export function absContourPaths(): string[] {
  if (absPaths) return absPaths
  const f = MAP_FRAME
  const { sx, sy } = scales(f)
  const box = mapBox()
  const g = sampleGrid((w, b) => meanAbsError(w, b), f.x, f.y, 98, 112)
  absPaths = ABS_LEVELS.map((gap) =>
    isolines(g, MIN_ABS + gap)
      .map((line) => clippedPath(line.map(([w, b]) => [sx(w), sy(b)] as const), box))
      .join(""),
  )
  return absPaths
}

/** The line in (w, b) where the plain mean of the errors is `c`: w·x̄ + b − ȳ = c. */
export function signedLine(c: number): [[number, number], [number, number]] {
  const [w0, w1] = MAP_FRAME.x
  return [
    [w0, c + Y_MEAN - w0 * X_MEAN],
    [w1, c + Y_MEAN - w1 * X_MEAN],
  ]
}

function signedPath(c: number) {
  const { sx, sy } = scales(MAP_FRAME)
  const [[a, b], [p, q]] = signedLine(c)
  return clippedPath(
    [
      [sx(a), sy(b)],
      [sx(p), sy(q)],
    ],
    mapBox(),
  )
}

/** The map's frame, ticks and axis names, the same as 梯度下降's loss map. */
function MapAxes() {
  const f = MAP_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  return (
    <>
      <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" stroke="var(--border)" />
      {[-2, -1, 0, 1, 2, 3, 4, 5].map((w) => (
        <text key={w} x={sx(w)} y={f.H - 10} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {w}
        </text>
      ))}
      {[-3, -2, -1, 0, 1, 2, 3, 4].map((b) => (
        <text key={b} x={left - 5} y={sy(b) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {b}
        </text>
      ))}
      <text x={right - 4} y={bottom - 6} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        w
      </text>
      <text x={left + 5} y={top + 14} fontSize={12} fill="var(--muted-foreground)">
        b
      </text>
    </>
  )
}

function Cross({ w, b }: { w: number; b: number }) {
  const { sx, sy } = scales(MAP_FRAME)
  const cx = sx(w)
  const cy = sy(b)
  return <path d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx - 5} ${cy + 5}L${cx + 5} ${cy - 5}`} stroke="var(--foreground)" strokeWidth={1.5} />
}

/** The map of one way of scoring the line, over (w, b). */
export function LandscapeMap({ method, label, children }: { method: Method; label: string; children?: React.ReactNode }) {
  const f = MAP_FRAME
  const { sx, left, top, right, bottom } = scales(f)
  const clip = React.useId()
  const color = METHOD_COLOR[method]
  // where the zero line leaves the map at the top: its label sits just inside
  const zeroTopW = (Y_MEAN - f.y[1]) / X_MEAN
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <MapAxes />
      <g clipPath={`url(#${clip})`}>
        {method === "square" && LEVELS.map((e) => <path key={e} d={contourPath(e)} fill="none" stroke={color} strokeOpacity={0.45} />)}
        {method === "abs" && absContourPaths().map((d, k) => <path key={k} d={d} fill="none" stroke={color} strokeOpacity={0.55} />)}
        {method === "signed" &&
          SIGNED_LEVELS.map((c) => <path key={c} d={signedPath(c)} fill="none" stroke={c === 0 ? "var(--foreground)" : color} strokeOpacity={c === 0 ? 0.9 : 0.35} strokeWidth={c === 0 ? 2 : 1} />)}
        {method === "square" && <Cross w={BEST.w} b={BEST.b} />}
        {method === "abs" && <Cross w={BEST_ABS.w} b={BEST_ABS.b} />}
        {children}
      </g>
      {method === "signed" && (
        <>
          <text x={Math.min(right - 4, sx(zeroTopW) + 6)} y={top + 14} fontSize={12} fill="var(--foreground)">
            0
          </text>
          <text x={left + 6} y={bottom - 8} fontSize={12} fill="var(--muted-foreground)">
            越往左下越负
          </text>
        </>
      )}
    </svg>
  )
}

// ---------- the data with its errors ----------

/** A rectangle cut to `r`, or null when nothing is left. */
function cutRect(x0: number, y0: number, x1: number, y1: number, r: Rect) {
  const a = Math.max(Math.min(x0, x1), r.left)
  const b = Math.min(Math.max(x0, x1), r.right)
  const c = Math.max(Math.min(y0, y1), r.top)
  const d = Math.min(Math.max(y0, y1), r.bottom)
  return b - a > 0.2 && d - c > 0.2 ? { x: a, y: c, width: b - a, height: d - c } : null
}

function Errors({ w, b, method }: { w: number; b: number; method: Method }) {
  const { sx, sy, left, right, top, bottom } = scales(DATA_FRAME)
  const box = { left, right, top, bottom }
  const errs = errorsAt(w, b)
  return (
    <>
      {method === "square" &&
        XS.map((x, i) => {
          // the square on the error: one side is the error itself, so its area grows with the error squared
          const px = sx(x)
          const y0 = clampPx(sy(YS[i]))
          const y1 = clampPx(sy(YS[i] + errs[i]))
          const r = cutRect(px, y0, px + Math.abs(y1 - y0), y1, box)
          return r ? <rect key={`s${i}`} {...r} fill={trace.loss} fillOpacity={0.1} stroke={trace.loss} strokeOpacity={0.6} strokeWidth={1} /> : null
        })}
      {XS.map((x, i) => {
        const color = method === "signed" ? (errs[i] > 0 ? SIGN_COLOR.pos : SIGN_COLOR.neg) : METHOD_COLOR[method]
        return <path key={`e${i}`} d={clippedPath([[sx(x), sy(YS[i])], [sx(x), sy(YS[i] + errs[i])]], box)} stroke={color} strokeWidth={method === "abs" ? 2.5 : 1.75} />
      })}
    </>
  )
}

// ---------- the trail of (w, b) on the map ----------

function Trail({ trail }: { trail: [number, number][] }) {
  const { sx, sy } = scales(MAP_FRAME)
  const box = mapBox()
  const pts = trail.map(([w, b]) => [sx(w), sy(b)] as const)
  const [x, y] = pts[pts.length - 1]
  return (
    <>
      {pts.length > 1 && <path d={clippedPath(pts, box)} fill="none" stroke={trace.weights} strokeOpacity={0.55} strokeWidth={1.25} strokeLinejoin="round" />}
      <circle cx={x} cy={y} r={4.5} fill={trace.weights} stroke="var(--background)" strokeWidth={1} />
    </>
  )
}

// ---------- what to say ----------

/** The plain-words state under the experiment. Exported for the tests. */
export function noteFor(method: Method, w: number, b: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const sq = meanSqError(w, b)
  if (method === "signed") {
    const m = meanError(w, b)
    if (Math.abs(m) < LOSS_GOALS.zero)
      return { tone: "warn", text: `误差直接平均是 ${f3(m)}：正的和负的抵消了。这条线的均方误差却是 ${fLoss(sq)}。地形图上粗线上的每一处，误差平均都是 0。` }
    return {
      tone: "neutral",
      text: `误差直接平均是 ${f3(m)}。${m < 0 ? "负数：负的误差压过了正的。" : "正数：正的误差压过了负的。"}这张图没有谷底：等高线是一排平行的直线，往左下拧，这个数一直变小，小于 0 也不停。`,
    }
  }
  if (method === "abs") {
    const a = meanAbsError(w, b)
    const gap = a - MIN_ABS
    if (gap < 0.005) return { tone: "good", text: `到谷底了：平均绝对误差 ${fLoss(a)}，最低是 ${fLoss(MIN_ABS)}。这张图的等高线是折线，谷底是一个尖角。` }
    return { tone: "neutral", text: `平均绝对误差 ${fLoss(a)}，最低是 ${fLoss(MIN_ABS)}（叉）。等高线是折线：每个误差的绝对值都是折的，加起来也是折的。` }
  }
  const gap = sq - MIN_SQUARE
  if (gap < LOSS_GOALS.bottom - MIN_SQUARE) return { tone: "good", text: `到谷底了：均方误差 ${fLoss(sq)}，最低是 ${fLoss(MIN_SQUARE)}。这 ${N} 个点不在一条直线上，最好的直线也有误差。` }
  return { tone: "neutral", text: `均方误差 ${fLoss(sq)}，最低是 ${fLoss(MIN_SQUARE)}（叉）。山谷是斜的：拧过 w 以后，b 最好的位置也跟着变。` }
}

// ---------- the experiment ----------

const METHOD_OPTIONS = METHOD_ORDER.map((m) => ({ value: m, label: METHODS[m].label }))

export function LossLab() {
  const [w, setW] = React.useState<number>(START.w)
  const [b, setB] = React.useState<number>(START.b)
  const [method, setMethod] = React.useState<Method>("square")
  const [trail, setTrail] = React.useState<[number, number][]>([[START.w, START.b]])

  const turn = (nw: number, nb: number) => {
    setW(nw)
    setB(nb)
    setTrail((t) => (t.length >= 600 ? [...t.slice(-599), [nw, nb]] : [...t, [nw, nb]]))
  }
  const reset = () => {
    setW(START.w)
    setB(START.b)
    setMethod("square")
    setTrail([[START.w, START.b]])
  }

  const j = judgeKnobs(w, b)
  const abs = meanAbsError(w, b)
  const n = noteFor(method, w, b)

  const goals: Goal[] = [
    {
      id: "rough",
      text: `把均方误差拧到 ${fLoss(LOSS_GOALS.rough)} 以下`,
      met: j.rough,
      status: `现在 ${fLoss(j.sq)}`,
      hint: "先拧 w，让直线和点一样往右上斜；再拧 b，把整条线上下挪到点中间。",
    },
    {
      id: "bottom",
      text: `拧到谷底：均方误差低于 ${fLoss(LOSS_GOALS.bottom)}（最低是 ${fLoss(MIN_SQUARE)}）`,
      met: j.bottom,
      status: `现在 ${fLoss(j.sq)}`,
      hint: "山谷是斜的：只拧一个旋钮，很快就停在谷壁上。两个旋钮轮流拧，每次一点点，看地形图上的紫色圆点往叉那里挪。",
    },
    {
      id: "zero",
      text: `换成「${METHODS.signed.label}」，找一条往下斜（w 小于 0）的直线，让误差直接平均落在 ±${LOSS_GOALS.zero} 以内`,
      met: j.zero,
      status: `现在 w ${f3(w)}，误差直接平均 ${f3(j.signed)}，均方误差 ${fLoss(j.sq)}`,
      hint: "地形图上那条粗线，线上每一处的误差平均都是 0。先把 w 拧到 0 以下，再拧 b，让紫色圆点落到粗线上。",
    },
  ]

  return (
    <Lab
      title="拧两个旋钮，找谷底"
      hint="拧 w 和 b，看直线、每个点的误差和地形图上的紫色圆点一起动。换一种合成方法，看地形变成什么样。"
      onReset={reset}
      actions={<Source kind="live" detail={`三种合成方法都由你的浏览器按公式当场算：${N} 个误差，直接平均、取绝对值再平均、平方再平均。数据是用固定随机种子生成的 ${N} 个点（下一节梯度下降也用这一组）；等高线由同一组数据算出。`} />}
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <DataPlot label={`数据点和直线 ŷ = ${f3(w)}x + ${f3(b)}，以及每个点的误差`} lines={[{ w, b, color: trace.weights }]}>
                <Errors w={w} b={b} method={method} />
              </DataPlot>
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {method === "square"
                  ? "竖线是每个点的误差，正方形的面积是误差的平方"
                  : method === "abs"
                    ? "竖线是每个点的误差，长度就是它的绝对值"
                    : "竖线是每个点的误差：琥珀色是正的（线比点高），粉色是负的（线比点低）"}
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <LandscapeMap method={method} label={`${METHODS[method].name}的等高线，现在在 (${f3(w)}, ${f3(b)})`}>
                <Trail trail={trail} />
              </LandscapeMap>
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {method === "signed" ? "误差直接平均的等高线：粗线上处处是 0，没有谷底" : `${METHODS[method].name}的等高线（叉是谷底）；紫色圆点是你现在的位置，紫线是你拧过的路`}
              </figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="w（斜率）" value={w} onChange={(v) => turn(v, b)} min={W_RANGE.min} max={W_RANGE.max} step={W_RANGE.step} format={f3} color={trace.weights} />
        <SliderField label="b（截距）" value={b} onChange={(v) => turn(w, v)} min={B_RANGE.min} max={B_RANGE.max} step={B_RANGE.step} format={f3} color={trace.weights} />
        <ControlField label="把误差合成一个数" className="col-span-full">
          <Segmented aria-label="把误差合成一个数" size="sm" value={method} onValueChange={setMethod} options={METHOD_OPTIONS} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="误差直接平均" value={f3(j.signed)} color={METHOD_COLOR.signed} />
        <Readout label="平均绝对误差" value={fLoss(abs)} color={METHOD_COLOR.abs} />
        <Readout label="均方误差" value={fLoss(j.sq)} color={METHOD_COLOR.square} />
        <Readout label="w" value={f3(w)} color={trace.weights} />
        <Readout label="b" value={f3(b)} color={trace.weights} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
