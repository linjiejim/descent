import type * as React from "react"

/*
 * A little 3D for the film stage: points in a world with z up, seen through a view that turns (yaw) and tilts
 * (pitch), drawn as plain SVG. Everything stays a pure function of the film clock: move the view with `glide`
 * or `lerpView`, and the surface turns.
 *
 * pitch = π/2 looks straight down, so a surface seen in 3D can tilt until it is the lesson's contour map: the
 * same picture the experiments below the film use.
 */

export type Vec3 = [number, number, number]

export interface View3 {
  /** Turn around the vertical axis, in radians. */
  yaw: number
  /** Tilt: 0 looks from the side, π/2 straight down. */
  pitch: number
  /** Stage units per world unit. */
  scale: number
  /** Where the world's origin lands on the stage. */
  cx: number
  cy: number
  /** Perspective: the eye's distance in world units. Leave out for a parallel view. */
  dist?: number
}

/** World point → stage x, y and depth (larger is farther from the eye). */
export function project(v: View3, [x, y, z]: Vec3): Vec3 {
  const cy = Math.cos(v.yaw)
  const sy = Math.sin(v.yaw)
  const xr = x * cy - y * sy
  const yr = x * sy + y * cy
  const cp = Math.cos(v.pitch)
  const sp = Math.sin(v.pitch)
  const up = z * cp + yr * sp
  const depth = yr * cp - z * sp
  const k = v.dist ? v.dist / (v.dist + depth) : 1
  return [v.cx + xr * v.scale * k, v.cy - up * v.scale * k, depth]
}

export const lerpView = (a: View3, b: View3, p: number): View3 => ({
  yaw: a.yaw + (b.yaw - a.yaw) * p,
  pitch: a.pitch + (b.pitch - a.pitch) * p,
  scale: a.scale + (b.scale - a.scale) * p,
  cx: a.cx + (b.cx - a.cx) * p,
  cy: a.cy + (b.cy - a.cy) * p,
  dist: a.dist !== undefined && b.dist !== undefined ? a.dist + (b.dist - a.dist) * p : (b.dist ?? a.dist),
})

/** An SVG path through world points. */
export function path3(v: View3, pts: Vec3[]): string {
  return pts
    .map((p, i) => {
      const [x, y] = project(v, p)
      return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join("")
}

/**
 * The grid lines of a surface z = f(x, y): `nx` lines along y and `ny` along x, each a polyline of `samples`
 * points. `map` turns the model's (x, y, z) into world units (centre it, squash a tall loss).
 */
export function gridLines(f: (x: number, y: number) => number, xr: [number, number], yr: [number, number], nx: number, ny: number, map: (p: Vec3) => Vec3 = (p) => p, samples = 28): Vec3[][] {
  const lines: Vec3[][] = []
  const at = (r: [number, number], i: number, n: number) => r[0] + ((r[1] - r[0]) * i) / n
  for (let i = 0; i <= nx; i++) {
    const x = at(xr, i, nx)
    lines.push(Array.from({ length: samples + 1 }, (_, j) => map([x, at(yr, j, samples), f(x, at(yr, j, samples))])))
  }
  for (let j = 0; j <= ny; j++) {
    const y = at(yr, j, ny)
    lines.push(Array.from({ length: samples + 1 }, (_, i) => map([at(xr, i, samples), y, f(at(xr, i, samples), y)])))
  }
  return lines
}

/**
 * Polylines in the world, drawn inside <Svg>. Lines farther from the eye are fainter (`fade` 0–1: how much), so a
 * wireframe reads as a shape and not as a tangle. `clip` drops the part of each line where it returns false
 * (a surface cut at a height, a region still in fog).
 */
export function Wire({
  view,
  lines,
  o = 1,
  fade = 0.6,
  clip,
  ...rest
}: {
  view: View3
  lines: Vec3[][]
  o?: number
  fade?: number
  clip?: (p: Vec3) => boolean
} & Omit<React.SVGProps<SVGPathElement>, "d" | "clip">) {
  if (o <= 0.001 || !lines.length) return null
  const drawn = lines.map((line) => {
    const pts = line.map((p) => ({ s: project(view, p), on: clip ? clip(p) : true }))
    let d = ""
    let pen = false
    let depth = 0
    let n = 0
    for (const { s, on } of pts) {
      if (!on) {
        pen = false
        continue
      }
      d += `${pen ? "L" : "M"}${s[0].toFixed(2)} ${s[1].toFixed(2)}`
      pen = true
      depth += s[2]
      n++
    }
    return { d, depth: n ? depth / n : 0 }
  })
  const depths = drawn.filter((l) => l.d).map((l) => l.depth)
  const near = Math.min(...depths)
  const far = Math.max(...depths)
  return (
    <g opacity={o}>
      {drawn.map((l, i) => (l.d ? <path key={i} d={l.d} opacity={1 - fade * (far > near ? (l.depth - near) / (far - near) : 0)} {...rest} /> : null))}
    </g>
  )
}
