/*
 * Where a ReLU network is flat, computed exactly. A ReLU net is a different plane (an affine map) on each set of
 * inputs where every neuron stays on or stays off; those sets are convex (an intersection of half-planes), so
 * cutting a polygon neuron by neuron, layer by layer, gives every one of them inside a box: no grid, no sampling.
 *
 *   layer by layer:  each polygon carries the affine map from the input (x, y) to the layer's input, h = A·p + c.
 *                    The layer's pre-activations are then z = (W·A)·p + (W·c + b): one straight line per neuron
 *                    inside this polygon (its crease here). Cut the polygon along each of them; on each side the
 *                    neuron is on (keeps z) or off (gives 0), which is the next layer's affine map.
 *
 * The pieces of a neuron's crease are recorded as they are cut, tagged with the neuron's layer: a first-layer
 * crease is one straight line across the whole box; a later layer's is straight inside each piece the earlier
 * layers made and can turn where it crosses one of their creases (Hanin & Rolnick 2019, Lemma 4).
 *
 * The 1D version (an interval instead of a polygon) counts the pieces of a network on a line.
 */

/** One fully connected layer: W is nOut × nIn, row-major (the engine's nn.Linear layout), b has nOut entries. */
export interface Layer {
  W: ArrayLike<number>
  b: ArrayLike<number>
  nIn: number
  nOut: number
}

export type Pt = [number, number]

export interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** A flat piece: a convex polygon, and the network's output on it, out = gx·x + gy·y + c. */
export interface Piece {
  pts: Pt[]
  gx: number
  gy: number
  c: number
}

/** A stretch of a neuron's crease: inside one piece of the earlier layers it is straight. */
export interface CreaseBit {
  /** 0 for the first hidden layer. */
  layer: number
  neuron: number
  a: Pt
  b: Pt
}

export interface Partition {
  pieces: Piece[]
  creases: CreaseBit[]
}

interface Cell {
  pts: Pt[]
  /** h = A·p + c, A is m × 2 (row-major), c has m entries: the current layer's input on this cell. */
  A: Float64Array
  c: Float64Array
}

const area = (pts: Pt[]) => {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    s += x1 * y2 - x2 * y1
  }
  return Math.abs(s) / 2
}

/** The plane a·x + b·y + d is zero everywhere (so it has no line to cut along). */
const isZero = (a: number, b: number, d: number) => Math.abs(a) + Math.abs(b) + Math.abs(d) <= 1e-12

/**
 * Cut a convex polygon by the line a·x + b·y + d = 0. Returns the part where it is ≥ 0, the part where it is ≤ 0
 * (either may be empty) and the cut itself when the line crosses the inside.
 */
function cut(pts: Pt[], a: number, b: number, d: number): { pos: Pt[]; neg: Pt[]; seg: [Pt, Pt] | null } {
  const v = pts.map(([x, y]) => a * x + b * y + d)
  const pos: Pt[] = []
  const neg: Pt[] = []
  const cross: Pt[] = []
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length
    const p = pts[i]
    const vi = v[i]
    const vj = v[j]
    if (vi >= 0) pos.push(p)
    if (vi <= 0) neg.push(p)
    if ((vi > 0 && vj < 0) || (vi < 0 && vj > 0)) {
      const t = vi / (vi - vj)
      const q: Pt = [p[0] + t * (pts[j][0] - p[0]), p[1] + t * (pts[j][1] - p[1])]
      pos.push(q)
      neg.push(q)
      cross.push(q)
    } else if (vi === 0) cross.push(p)
  }
  const seg = cross.length >= 2 ? ([cross[0], cross[cross.length - 1]] as [Pt, Pt]) : null
  return { pos, neg, seg }
}

/**
 * Every flat piece of the network inside `box`, and its creases. `layers` are the hidden layers followed by the
 * output layer (one output). Pieces smaller than `minArea` (by default a 10¹⁰th of the box) are dropped: slivers
 * from rounding, never a real piece at the sizes these lessons use.
 */
export function partition(layers: Layer[], box: Box, minArea?: number): Partition {
  const tiny = minArea ?? 1e-10 * (box.x1 - box.x0) * (box.y1 - box.y0)
  let cells: Cell[] = [
    {
      pts: [
        [box.x0, box.y0],
        [box.x1, box.y0],
        [box.x1, box.y1],
        [box.x0, box.y1],
      ],
      A: Float64Array.from([1, 0, 0, 1]),
      c: Float64Array.from([0, 0]),
    },
  ]
  const creases: CreaseBit[] = []
  const hidden = layers.slice(0, -1)
  hidden.forEach((L, li) => {
    // the layer's pre-activations on each cell: z = P·p + q
    type Work = { pts: Pt[]; P: Float64Array; q: Float64Array; on: Uint8Array }
    let work: Work[] = cells.map((cell) => {
      const P = new Float64Array(L.nOut * 2)
      const q = new Float64Array(L.nOut)
      for (let o = 0; o < L.nOut; o++) {
        let px = 0
        let py = 0
        let s = L.b[o]
        for (let i = 0; i < L.nIn; i++) {
          const w = L.W[o * L.nIn + i]
          px += w * cell.A[i * 2]
          py += w * cell.A[i * 2 + 1]
          s += w * cell.c[i]
        }
        P[o * 2] = px
        P[o * 2 + 1] = py
        q[o] = s
      }
      return { pts: cell.pts, P, q, on: new Uint8Array(L.nOut) }
    })
    for (let o = 0; o < L.nOut; o++) {
      const next: Work[] = []
      for (const w of work) {
        const a = w.P[o * 2]
        const b = w.P[o * 2 + 1]
        const d = w.q[o]
        // a pre-activation that is zero everywhere on this piece (a = b = d = 0) never switches: the neuron stays
        // off here, there is nothing to cut and no crease to draw
        if (isZero(a, b, d)) {
          next.push({ pts: w.pts, P: w.P, q: w.q, on: w.on.slice() })
          continue
        }
        const { pos, neg, seg } = cut(w.pts, a, b, d)
        const posOk = pos.length >= 3 && area(pos) > tiny
        const negOk = neg.length >= 3 && area(neg) > tiny
        if (posOk && negOk && seg) creases.push({ layer: li, neuron: o, a: seg[0], b: seg[1] })
        if (posOk) {
          const on = w.on.slice()
          on[o] = 1
          next.push({ pts: pos, P: w.P, q: w.q, on })
        }
        if (negOk) next.push({ pts: neg, P: w.P, q: w.q, on: w.on.slice() })
      }
      work = next
    }
    // on each piece the layer's output is the pre-activation where the neuron is on, 0 where it is off
    cells = work.map((w) => {
      const A = new Float64Array(L.nOut * 2)
      const c = new Float64Array(L.nOut)
      for (let o = 0; o < L.nOut; o++)
        if (w.on[o]) {
          A[o * 2] = w.P[o * 2]
          A[o * 2 + 1] = w.P[o * 2 + 1]
          c[o] = w.q[o]
        }
      return { pts: w.pts, A, c }
    })
  })
  const out = layers[layers.length - 1]
  const pieces = cells.map((cell) => {
    let gx = 0
    let gy = 0
    let c = out.b[0]
    for (let i = 0; i < out.nIn; i++) {
      const w = out.W[i]
      gx += w * cell.A[i * 2]
      gy += w * cell.A[i * 2 + 1]
      c += w * cell.c[i]
    }
    return { pts: cell.pts, gx, gy, c }
  })
  return { pieces, creases }
}

/**
 * The part of the decision boundary (output = 0) inside each piece: one straight segment per piece it crosses.
 * Two degenerate cases are handled on purpose. A piece whose output is zero everywhere has no boundary line (it is
 * all class 0). A piece that lies wholly on the class 1 side with output 0 along one of its edges (the line runs
 * along the edge shared with a class 0 neighbour) draws that edge.
 */
export function boundary(pieces: Piece[]): [Pt, Pt][] {
  const segs: [Pt, Pt][] = []
  for (const p of pieces) {
    if (isZero(p.gx, p.gy, p.c)) continue
    const { seg, pos, neg } = cut(p.pts, p.gx, p.gy, p.c)
    if (!seg) continue
    if (pos.length >= 3 && neg.length >= 3) segs.push(seg)
    else if (pos.length >= 3 && neg.length < 3) segs.push(seg)
  }
  return segs
}

/** Each piece cut along the decision boundary: the parts the network puts in class 1 (output > 0) and class 0. */
export function sides(pieces: Piece[]): { one: Pt[][]; zero: Pt[][] } {
  const one: Pt[][] = []
  const zero: Pt[][] = []
  for (const p of pieces) {
    if (isZero(p.gx, p.gy, p.c)) {
      zero.push(p.pts)
      continue
    }
    const { pos, neg } = cut(p.pts, p.gx, p.gy, p.c)
    if (pos.length >= 3) one.push(pos)
    if (neg.length >= 3) zero.push(neg)
  }
  return { one, zero }
}

/** The network's output at (x, y), by plain forward (for checking the pieces). */
export function forward2(layers: Layer[], x: number, y: number): number {
  let h = [x, y]
  layers.forEach((L, li) => {
    const z = new Array<number>(L.nOut)
    for (let o = 0; o < L.nOut; o++) {
      let s = L.b[o]
      for (let i = 0; i < L.nIn; i++) s += L.W[o * L.nIn + i] * h[i]
      z[o] = li < layers.length - 1 ? Math.max(0, s) : s
    }
    h = z
  })
  return h[0]
}

// ── one input: the same cutting on an interval ─────────────────────────────────

/** A piece of a 1D network on [x0, x1]: out = g·x + c. */
export interface Piece1 {
  x0: number
  x1: number
  g: number
  c: number
}

/** Every stretch of [lo, hi] on which no neuron switches, with the output on it. */
export function partition1(layers: Layer[], lo: number, hi: number, minLen = 1e-12): Piece1[] {
  type Seg = { x0: number; x1: number; A: Float64Array; c: Float64Array }
  let segs: Seg[] = [{ x0: lo, x1: hi, A: Float64Array.from([1]), c: Float64Array.from([0]) }]
  const tiny = minLen * (hi - lo)
  for (const L of layers.slice(0, -1)) {
    const next: Seg[] = []
    for (const s of segs) {
      const P = new Float64Array(L.nOut)
      const q = new Float64Array(L.nOut)
      for (let o = 0; o < L.nOut; o++) {
        let p = 0
        let v = L.b[o]
        for (let i = 0; i < L.nIn; i++) {
          p += L.W[o * L.nIn + i] * s.A[i]
          v += L.W[o * L.nIn + i] * s.c[i]
        }
        P[o] = p
        q[o] = v
      }
      // where each neuron switches inside this stretch
      const cuts = [s.x0, s.x1]
      for (let o = 0; o < L.nOut; o++) {
        if (P[o] === 0) continue
        const r = -q[o] / P[o]
        if (r > s.x0 + tiny && r < s.x1 - tiny) cuts.push(r)
      }
      cuts.sort((u, v) => u - v)
      for (let k = 0; k + 1 < cuts.length; k++) {
        const a = cuts[k]
        const b = cuts[k + 1]
        if (b - a <= tiny) continue
        const mid = (a + b) / 2
        const A = new Float64Array(L.nOut)
        const c = new Float64Array(L.nOut)
        for (let o = 0; o < L.nOut; o++)
          if (P[o] * mid + q[o] > 0) {
            A[o] = P[o]
            c[o] = q[o]
          }
        next.push({ x0: a, x1: b, A, c })
      }
    }
    segs = next
  }
  const out = layers[layers.length - 1]
  return segs.map((s) => {
    let g = 0
    let c = out.b[0]
    for (let i = 0; i < out.nIn; i++) {
      g += out.W[i] * s.A[i]
      c += out.W[i] * s.c[i]
    }
    return { x0: s.x0, x1: s.x1, g, c }
  })
}

/** Neighbouring stretches with the same slope and offset are one straight segment: the count a graph shows. */
export function segments1(pieces: Piece1[], tol = 1e-9): Piece1[] {
  const out: Piece1[] = []
  for (const p of pieces) {
    const last = out[out.length - 1]
    if (last && Math.abs(last.g - p.g) <= tol * (1 + Math.abs(p.g)) && Math.abs(last.c - p.c) <= tol * (1 + Math.abs(p.c))) last.x1 = p.x1
    else out.push({ ...p })
  }
  return out
}
