/*
 * A 28 × 28 image drawn as a handful of SVG paths: every pixel is a square, squares of the same grey level share one
 * path. Values are clamped to 0…1 (a picture put back together from a few components can stray a little outside);
 * the darkest LEVELS step is full ink, a pixel under half a step is left out. Used by the experiment and the film,
 * which draw the same images the same way.
 */
export const LEVELS = 8

export interface InkPath {
  /** 1 … LEVELS: how dark. */
  level: number
  d: string
}

const f = (v: number) => (Math.round(v * 100) / 100).toString()

export function inkPaths(pixels: ArrayLike<number>, x0: number, y0: number, cell: number, size = 28): InkPath[] {
  const ds: string[] = new Array(LEVELS + 1).fill("")
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) {
      const v = Math.min(1, Math.max(0, pixels[r * size + c]))
      const level = Math.round(v * LEVELS)
      if (level <= 0) continue
      ds[level] += `M${f(x0 + c * cell)} ${f(y0 + r * cell)}h${f(cell)}v${f(cell)}h${f(-cell)}z`
    }
  return ds.map((d, level) => ({ level, d })).filter((p) => p.d)
}
