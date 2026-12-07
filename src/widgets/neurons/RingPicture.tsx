import { isolines, sampleGrid } from "@/widgets/fit/isolines"
import { trace } from "@/lab"
import { ringData, scoreDiffFn, type Affine, type Gate } from "./nonlinearity"

/*
 * The ring and a network's two regions, as the second experiment draws them (SVG px). The colours of the two classes
 * are the decision-boundary lesson's: the outer ring blue, the disc amber. The region tint is the class the network
 * picks at each cell; the boundary is where the two scores are equal (score difference 0), traced by marching squares.
 */

export const OUTER_C = trace.data
export const INNER_C = trace.fourth
export const WRONG_C = trace.error
export const LINE_C = trace.weights

/** The square the picture shows, in the data's units, and its size in px. */
export const RING_BOX = { lo: -1.4, hi: 1.4, px: 300, cells: 56 }

const sx = (x: number) => ((x - RING_BOX.lo) / (RING_BOX.hi - RING_BOX.lo)) * RING_BOX.px
const sy = (y: number) => ((RING_BOX.hi - y) / (RING_BOX.hi - RING_BOX.lo)) * RING_BOX.px
const r2 = (v: number) => v.toFixed(2)

/** The two regions as SVG paths: one rectangle per run of same-class cells in a row. [outer, inner] */
export function regionPaths(f: (x: number, y: number) => number, cells = RING_BOX.cells): [string, string] {
  const { lo, hi } = RING_BOX
  const step = (hi - lo) / cells
  const d = ["", ""]
  const row = new Uint8Array(cells)
  for (let j = 0; j < cells; j++) {
    const y = hi - (j + 0.5) * step
    for (let i = 0; i < cells; i++) row[i] = f(lo + (i + 0.5) * step, y) > 0 ? 1 : 0
    let i = 0
    while (i < cells) {
      const cls = row[i]
      let k = i + 1
      while (k < cells && row[k] === cls) k++
      const x0 = sx(lo + i * step)
      const x1 = sx(lo + k * step)
      const y0 = sy(hi - j * step)
      // a hair past the row's lower edge, so neighbouring rows leave no seam (one path: the overlap is not painted twice)
      const y1 = sy(hi - (j + 1) * step) + 0.8
      d[cls] += `M${r2(x0)} ${r2(y0)}H${r2(x1)}V${r2(y1)}H${r2(x0)}Z`
      i = k
    }
  }
  return [d[0], d[1]]
}

/** Where the score difference is 0, as SVG path data. */
export function boundaryPath(f: (x: number, y: number) => number, cells = RING_BOX.cells): string {
  const { lo, hi } = RING_BOX
  const g = sampleGrid(f, [lo, hi], [lo, hi], cells, cells)
  return isolines(g, 0)
    .filter((l) => l.length > 1)
    .map((l) => l.map(([x, y], i) => `${i ? "L" : "M"}${r2(sx(x))} ${r2(sy(y))}`).join(""))
    .join("")
}

/** The straight line w·x + c = 0 across the box, or null when it misses it. */
export function linePath(w: [number, number], c: number): string | null {
  const { lo, hi } = RING_BOX
  const pts: [number, number][] = []
  if (Math.abs(w[1]) > 1e-12)
    for (const x of [lo, hi]) {
      const y = -(c + w[0] * x) / w[1]
      if (y >= lo && y <= hi) pts.push([x, y])
    }
  if (Math.abs(w[0]) > 1e-12)
    for (const y of [lo, hi]) {
      const x = -(c + w[1] * y) / w[0]
      if (x >= lo && x <= hi) pts.push([x, y])
    }
  if (pts.length < 2) return null
  const [a, b] = [pts[0], pts.find((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > 1e-9) ?? pts[1]]
  return `M${r2(sx(a[0]))} ${r2(sy(a[1]))}L${r2(sx(b[0]))} ${r2(sy(b[1]))}`
}

/** `cells`: how finely the regions are sampled; the experiment draws coarser while it trains, so each frame stays cheap. */
export function RingPicture({ layers, gate, wrong, line, label, cells = RING_BOX.cells }: { layers: Affine[]; gate: Gate; wrong: Set<number>; line?: { w: [number, number]; c: number } | null; label: string; cells?: number }) {
  const f = scoreDiffFn(layers, gate)
  const [outer, inner] = regionPaths(f, cells)
  const edge = boundaryPath(f, cells)
  const merged = line ? linePath(line.w, line.c) : null
  const d = ringData()
  const { px } = RING_BOX
  return (
    <svg viewBox={`0 0 ${px} ${px}`} className="block h-auto w-full" role="img" aria-label={label}>
      <path d={outer} fill={OUTER_C} fillOpacity={0.1} stroke="none" />
      <path d={inner} fill={INNER_C} fillOpacity={0.16} stroke="none" />
      <line x1={sx(0)} y1={0} x2={sx(0)} y2={px} stroke="var(--border)" strokeWidth={1} />
      <line x1={0} y1={sy(0)} x2={px} y2={sy(0)} stroke="var(--border)" strokeWidth={1} />
      {d.points.map(([x, y], i) => (
        <circle key={i} cx={sx(x)} cy={sy(y)} r={3.4} fill={d.labels[i] ? INNER_C : OUTER_C} stroke={wrong.has(i) ? WRONG_C : "var(--background)"} strokeWidth={wrong.has(i) ? 1.6 : 0.8} />
      ))}
      {edge && <path d={edge} fill="none" stroke="var(--foreground)" strokeWidth={2} strokeLinejoin="round" />}
      {merged && <path d={merged} fill="none" stroke={LINE_C} strokeWidth={2} strokeDasharray="6 5" />}
    </svg>
  )
}
