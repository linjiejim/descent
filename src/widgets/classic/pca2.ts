import { rng } from "@/engine"
import type { Pt } from "./kmeans"

/*
 * PCA on the plane, for the film's picture of the idea: one cloud of points spread out along a slant, a line through
 * its middle turned round, every point dropped onto the line. The variance of where the points land (their shadows'
 * spread) depends on the angle; PCA's first component is the angle where it is largest, and there the squared
 * distances from the points to the line (what one number per point leaves out) are smallest: for every angle the
 * two add up to the same total (Pythagoras, point by point).
 *
 * The cloud is drawn from a seeded normal distribution (CLOUD_*): a made-up example, computed, not typed in.
 */

export const CLOUD_N = 60
export const CLOUD_SEED = 1208
/** The spread the cloud is drawn with: standard deviations along and across, and the slant (degrees). */
export const CLOUD_SHAPE = { along: 1.6, across: 0.42, deg: 28 } as const

const round3 = (v: number) => Math.round(v * 1000) / 1000

export const CLOUD: Pt[] = (() => {
  const r = rng(CLOUD_SEED)
  const a = (CLOUD_SHAPE.deg * Math.PI) / 180
  return Array.from({ length: CLOUD_N }, () => {
    const u = r.normal(0, CLOUD_SHAPE.along)
    const v = r.normal(0, CLOUD_SHAPE.across)
    return [round3(u * Math.cos(a) - v * Math.sin(a)), round3(u * Math.sin(a) + v * Math.cos(a))] as Pt
  })
})()

export function meanOf(points: Pt[]): Pt {
  const n = points.length
  return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n]
}

/** The covariance matrix (divided by n, as PCA's definition does): [[sxx, sxy], [sxy, syy]]. */
export function covariance(points: Pt[]) {
  const [mx, my] = meanOf(points)
  const n = points.length
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (const [x, y] of points) {
    sxx += (x - mx) ** 2
    sxy += (x - mx) * (y - my)
    syy += (y - my) ** 2
  }
  return { sxx: sxx / n, sxy: sxy / n, syy: syy / n }
}

/** A unit direction at `deg` degrees from the x axis. */
export const dir = (deg: number): Pt => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]

/** Where a point lands on the line through the mean at `deg`: its signed distance along the line from the mean. */
export function shadow(p: Pt, mean: Pt, deg: number): number {
  const [ux, uy] = dir(deg)
  return (p[0] - mean[0]) * ux + (p[1] - mean[1]) * uy
}

/** The variance of the shadows on the line at `deg` (mean of the squares: the shadows average 0). */
export function spreadAlong(points: Pt[], deg: number): number {
  const m = meanOf(points)
  return points.reduce((s, p) => s + shadow(p, m, deg) ** 2, 0) / points.length
}

/** The mean squared distance from the points to that line: what the shadow leaves out. */
export function lostAcross(points: Pt[], deg: number): number {
  return spreadAlong(points, deg + 90)
}

/** Both components of a 2 × 2 covariance, in closed form: the angles (degrees, in (−90, 90]) and the variances. */
export function pca2(points: Pt[]) {
  const { sxx, sxy, syy } = covariance(points)
  const tr = sxx + syy
  const det = sxx * syy - sxy * sxy
  const disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det))
  const l1 = tr / 2 + disc
  const l2 = tr / 2 - disc
  // the first eigenvector's angle: tan 2θ = 2 sxy / (sxx − syy)
  let deg = (0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI
  if (deg <= -90) deg += 180
  if (deg > 90) deg -= 180
  return { deg, l1, l2, total: tr, share: l1 / tr }
}

export const CLOUD_PCA = pca2(CLOUD)

/** The cloud with its first coordinate multiplied by `f` (a feature measured in a unit `f` times smaller). */
export const stretched = (points: Pt[], f: number): Pt[] => points.map(([x, y]) => [x * f, y] as Pt)

/** The two made-up classes of the film's warning: which side of the first component's line each point is on. */
export const CLOUD_SIDE: number[] = (() => {
  const m = meanOf(CLOUD)
  return CLOUD.map((p) => (shadow(p, m, CLOUD_PCA.deg + 90) >= 0 ? 1 : 0))
})()

/**
 * The film's warning, made up on purpose: the cloud's points pushed CLASS_GAP apart across the first component, one
 * class on each side, so the two classes differ along the narrow direction only.
 */
export const CLASS_GAP = 0.35
export const TWO_CLASSES: Pt[] = (() => {
  const [nx, ny] = dir(CLOUD_PCA.deg + 90)
  return CLOUD.map((p, i) => {
    const s = CLOUD_SIDE[i] ? 1 : -1
    return [round3(p[0] + s * CLASS_GAP * nx), round3(p[1] + s * CLASS_GAP * ny)] as Pt
  })
})()
export const TWO_CLASSES_PCA = pca2(TWO_CLASSES)
