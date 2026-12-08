/*
 * representations/cnn: the arithmetic behind the lesson's two experiments, the text's numbers and the film.
 *
 * An image is `SIZE × SIZE` numbers in 0…1, row by row. A 「卷积」 here is what deep-learning libraries compute:
 * the 3×3 kernel is laid on every position of the image, multiplied place by place with the 3×3 patch under it and
 * summed (no flipping of the kernel: strictly that is cross-correlation, see the lesson's 细究). The picture is
 * padded with a ring of zeros, so the output has the picture's size and the kernel can sit on the border.
 */

export const SIZE = 28
export const K = 3
/** Pixels in a picture: 28 × 28. */
export const PIXELS = SIZE * SIZE
export const POOL = 2
/** The pooled map is 14 × 14. */
export const POOLED = SIZE / POOL

export type Img = readonly number[]
export type Kernel = readonly number[]

/** The picture's value at (row, col); outside the picture it is 0 (the ring of zeros). */
export function at(img: Img, r: number, c: number, size = SIZE): number {
  return r < 0 || c < 0 || r >= size || c >= size ? 0 : img[r * size + c]
}

/** The 3×3 patch centred on (r, c), row by row. */
export function patchAt(img: Img, r: number, c: number, size = SIZE): number[] {
  const out: number[] = []
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(at(img, r + i, c + j, size))
  return out
}

/** One output number: the patch times the kernel, place by place, and the sum. */
export function applyAt(img: Img, kernel: Kernel, r: number, c: number, size = SIZE): { patch: number[]; products: number[]; sum: number } {
  const patch = patchAt(img, r, c, size)
  const products = patch.map((p, i) => p * kernel[i])
  return { patch, products, sum: products.reduce((a, b) => a + b, 0) }
}

/** The whole feature map: the same kernel at every position. */
export function convolve(img: Img, kernel: Kernel, size = SIZE): number[] {
  const out = new Array<number>(size * size)
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) out[r * size + c] = applyAt(img, kernel, r, c, size).sum
  return out
}

/** The picture moved `dx` to the right and `dy` down (negative: left, up); what is pushed off is dropped, the gap is 0. */
export function shift(img: Img, dx: number, dy: number, size = SIZE): number[] {
  const out = new Array<number>(size * size).fill(0)
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) out[r * size + c] = at(img, r - dy, c - dx, size)
  return out
}

/** 2×2 max pooling, step 2: the largest of each block. 28 × 28 becomes 14 × 14. */
export function maxPool(map: Img, size = SIZE): number[] {
  const n = size / POOL
  const out = new Array<number>(n * n)
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let m = -Infinity
      for (let i = 0; i < POOL; i++) for (let j = 0; j < POOL; j++) m = Math.max(m, map[(r * POOL + i) * size + c * POOL + j])
      out[r * n + c] = m
    }
  return out
}

/** How far apart two maps are, as a share of the first one's total size: Σ|a − b| ÷ Σ|a|. 0 when they are the same. */
export function difference(a: Img, b: Img): number {
  let num = 0
  let den = 0
  for (let i = 0; i < a.length; i++) {
    num += Math.abs(a[i] - b[i])
    den += Math.abs(a[i])
  }
  return den === 0 ? 0 : num / den
}

/** The largest |a − b|. */
export function maxGap(a: Img, b: Img): number {
  let m = 0
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]))
  return m
}

/** How many places hold a different value (by more than `tol`). */
export function changedCount(a: Img, b: Img, tol = 0.1): number {
  let n = 0
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > tol) n++
  return n
}

/** The largest value of the map and where it is. */
export function strongest(map: Img, size = SIZE): { value: number; r: number; c: number } {
  let best = 0
  for (let i = 1; i < map.length; i++) if (map[i] > map[best]) best = i
  return { value: map[best], r: Math.floor(best / size), c: best % size }
}

export const maxAbs = (map: Img) => map.reduce((m, v) => Math.max(m, Math.abs(v)), 0)

// ── kernels ──────────────────────────────────────────────────────────────────

export interface Preset {
  id: string
  label: string
  /** What it responds to, in plain words. */
  gist: string
  weights: Kernel
}

/** Four kernels written by hand, to see what a kernel does before the learned ones. */
export const HAND_KERNELS: Preset[] = [
  { id: "vertical", label: "竖的边", gist: "右列的笔画值总和比左列大时为正，左列大时为负（笔画的左缘多为正）", weights: [-1, 0, 1, -1, 0, 1, -1, 0, 1] },
  { id: "horizontal", label: "横的边", gist: "下面一行的笔画值总和比上面一行大时为正，上面大时为负（笔画的上缘多为正）", weights: [-1, -1, -1, 0, 0, 0, 1, 1, 1] },
  { id: "blur", label: "模糊", gist: "九格取平均，笔画变粗变淡", weights: Array(9).fill(1 / 9) },
  { id: "copy", label: "原样", gist: "只看中间那一格，图原样抄一份", weights: [0, 0, 0, 0, 1, 0, 0, 0, 0] },
]

/** The values the cells of a hand-made kernel cycle through when clicked. */
export const CELL_VALUES = [-1, 0, 1, 2, -2] as const
export function nextCell(v: number): number {
  const near = Math.round(v)
  const i = CELL_VALUES.indexOf(near as (typeof CELL_VALUES)[number])
  return CELL_VALUES[(i + 1) % CELL_VALUES.length]
}

// ── counting weights ─────────────────────────────────────────────────────────

/** A layer that turns every one of `inputs` numbers into a number of its own: each output looks at all the inputs. */
export const denseWeights = (inputs: number, outputs: number) => inputs * outputs
/** Every output looks only at a k × k window, but each output has its own weights. */
export const unsharedWeights = (outputs: number, k = K) => outputs * k * k
/** Every output looks at a k × k window and all of them use the same weights. */
export const sharedWeights = (k = K) => k * k

export const COUNTS = {
  dense: denseWeights(PIXELS, PIXELS),
  unshared: unsharedWeights(PIXELS),
  shared: sharedWeights(),
}

/** How wide a patch of the input the units after `layers` stacked 3×3 layers (step 1) can see, along one side. */
export const receptiveField = (layers: number, k = K) => layers * (k - 1) + 1

/** A big number the way the page writes it: 614656 → 614,656. */
export const comma = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")
