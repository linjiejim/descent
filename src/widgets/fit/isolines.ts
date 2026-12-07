/*
 * Contour lines of any f(x, y) on a rectangle, by marching squares: sample f on a grid, find where each cell's edges
 * cross the level (linear interpolation), and chain the pieces into polylines. Used for the mean absolute error's
 * map, whose contours are polygons with no formula as handy as the squared error's ellipses. Where f is linear
 * inside a cell (most cells, for a piecewise-linear loss) the interpolation is exact.
 */

export type Pt = [number, number]

export interface Grid {
  x: [number, number]
  y: [number, number]
  nx: number
  ny: number
  /** f at (i, j), i along x (0…nx), j along y (0…ny) */
  v: Float64Array
}

export function sampleGrid(f: (x: number, y: number) => number, x: [number, number], y: [number, number], nx: number, ny: number): Grid {
  const v = new Float64Array((nx + 1) * (ny + 1))
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f(x[0] + ((x[1] - x[0]) * i) / nx, y[0] + ((y[1] - y[0]) * j) / ny)
  return { x, y, nx, ny, v }
}

/** The polylines where f = level, in the grid's (x, y) units. */
export function isolines(g: Grid, level: number): Pt[][] {
  const { nx, ny, v } = g
  const at = (i: number, j: number) => v[j * (nx + 1) + i]
  const X = (i: number) => g.x[0] + ((g.x[1] - g.x[0]) * i) / nx
  const Y = (j: number) => g.y[0] + ((g.y[1] - g.y[0]) * j) / ny
  // a crossing on an edge, keyed so the cells on both sides of the edge name it the same way
  const pts = new Map<string, Pt>()
  const cross = (i0: number, j0: number, i1: number, j1: number): string => {
    const key = `${i0},${j0},${i1},${j1}`
    if (!pts.has(key)) {
      const a = at(i0, j0)
      const c = at(i1, j1)
      const s = a === c ? 0.5 : (level - a) / (c - a)
      pts.set(key, [X(i0) + (X(i1) - X(i0)) * s, Y(j0) + (Y(j1) - Y(j0)) * s])
    }
    return key
  }
  const segs: [string, string][] = []
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      // corners: 0 (i, j), 1 (i+1, j), 2 (i+1, j+1), 3 (i, j+1); a corner is "in" when f there is below the level
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      const inside = c.map((x) => x < level)
      const idx = (inside[0] ? 1 : 0) | (inside[1] ? 2 : 0) | (inside[2] ? 4 : 0) | (inside[3] ? 8 : 0)
      if (idx === 0 || idx === 15) continue
      const e = [cross(i, j, i + 1, j), cross(i + 1, j, i + 1, j + 1), cross(i, j + 1, i + 1, j + 1), cross(i, j, i, j + 1)] // bottom, right, top, left
      const E = (a: number, b: number) => segs.push([e[a], e[b]])
      switch (idx) {
        case 1:
        case 14:
          E(3, 0)
          break
        case 2:
        case 13:
          E(0, 1)
          break
        case 3:
        case 12:
          E(3, 1)
          break
        case 4:
        case 11:
          E(1, 2)
          break
        case 6:
        case 9:
          E(0, 2)
          break
        case 7:
        case 8:
          E(3, 2)
          break
        case 5:
        case 10: {
          // a saddle: decide by the cell's centre
          const centre = (c[0] + c[1] + c[2] + c[3]) / 4 < level
          if ((idx === 5) === centre) {
            E(3, 2)
            E(0, 1)
          } else {
            E(3, 0)
            E(1, 2)
          }
          break
        }
      }
    }
  // chain the segments into polylines
  const ends = new Map<string, number[]>()
  segs.forEach(([a, b], k) => {
    for (const p of [a, b]) {
      const list = ends.get(p)
      if (list) list.push(k)
      else ends.set(p, [k])
    }
  })
  const used = new Uint8Array(segs.length)
  const lines: Pt[][] = []
  for (let k = 0; k < segs.length; k++) {
    if (used[k]) continue
    used[k] = 1
    const chain = [segs[k][0], segs[k][1]]
    for (const dir of [1, 0]) {
      // grow from the tail (dir 1), then from the head (dir 0)
      for (;;) {
        const tip = dir ? chain[chain.length - 1] : chain[0]
        const next = (ends.get(tip) ?? []).find((s) => !used[s])
        if (next === undefined) break
        used[next] = 1
        const [a, b] = segs[next]
        const other = a === tip ? b : a
        if (dir) chain.push(other)
        else chain.unshift(other)
      }
    }
    lines.push(chain.map((key) => pts.get(key)!))
  }
  return lines
}
