import * as React from "react"
import { F_STROKES, byRows, column, type Mat, type Vec } from "./matrices"
import type { Plane, PlaneFrame } from "./plane"

/*
 * Pieces for drawing what a 2×2 matrix does to the plane, on math/vectors' plane (plane.tsx): the whole-number grid
 * lines moved by the matrix, a batch of points joined into strokes, and the unit square's image. A straight line goes
 * to a straight line (or a point), so moving a segment's two ends and joining them draws the moved segment exactly.
 */

const f = (v: number) => v.toFixed(2)

/** The whole-number grid lines x = k and y = k for |k| ≤ reach, each moved by W; clip it to the frame outside. */
export function TransformedGrid({ frame, plane, W, reach, ...rest }: { frame: PlaneFrame; plane: Plane; W: Mat; reach: number } & React.SVGProps<SVGPathElement>) {
  const d: string[] = []
  const lo = Math.floor(Math.min(frame.x[0], frame.y[0])) - reach
  const hi = Math.ceil(Math.max(frame.x[1], frame.y[1])) + reach
  const seg = (a: Vec, b: Vec) => {
    const A = byRows(W, a)
    const B = byRows(W, b)
    d.push(`M${f(plane.sx(A[0]))} ${f(plane.sy(A[1]))}L${f(plane.sx(B[0]))} ${f(plane.sy(B[1]))}`)
  }
  for (let k = -reach; k <= reach; k++) {
    seg([k, lo], [k, hi])
    seg([lo, k], [hi, k])
  }
  return <path d={d.join("")} fill="none" {...rest} />
}

/** The F (or any batch): its points joined stroke by stroke, given the points already moved. */
export function StrokesOf({ plane, pts, strokes = F_STROKES, ...rest }: { plane: Plane; pts: Vec[]; strokes?: number[][] } & React.SVGProps<SVGPathElement>) {
  const d = strokes.map((s) => s.map((i, k) => `${k ? "L" : "M"}${f(plane.sx(pts[i][0]))} ${f(plane.sy(pts[i][1]))}`).join("")).join("")
  return <path d={d} fill="none" strokeLinecap="round" strokeLinejoin="round" {...rest} />
}

/** The unit square's image: the parallelogram on the matrix's two columns. */
export function UnitCell({ plane, W, fill, opacity = 0.12 }: { plane: Plane; W: Mat; fill: string; opacity?: number }) {
  const c1 = column(W, 0)
  const c2 = column(W, 1)
  const pts = [[0, 0], c1, [c1[0] + c2[0], c1[1] + c2[1]], c2]
  return <path d={`${pts.map((v, i) => `${i ? "L" : "M"}${f(plane.sx(v[0]))} ${f(plane.sy(v[1]))}`).join("")}Z`} fill={fill} opacity={opacity} />
}

