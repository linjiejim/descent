import { matVec, type Mat, type Vec } from "@/engine"

/*
 * The arithmetic of math/matrices, in one place: both experiments, the numbers the lesson text quotes and the film
 * call these functions, so a number reads the same everywhere and a test can hold them to one another.
 *
 * Matrices are arrays of rows, the engine's layout (src/engine/attention-head.ts: PyTorch's nn.Linear order, one row
 * per output number), and a vector is multiplied from the right, standing up: W·x is `matVec(W, x)`, one dot product
 * per row of W. Two ways of reading that product are kept apart on purpose, so the lesson can show they agree:
 *   - by rows: each row of W dotted with x (`byRows`, the engine's matVec);
 *   - by columns: x₁ × the first column + x₂ × the second (`byColumns`), which never takes a dot product.
 * A batch of vectors stands side by side as the columns of a matrix X; W·X multiplies each column on its own
 * (`matMul`), so entry (i, j) is row i of W dotted with column j of X (docs/facts/math/matrices.md).
 */

export type { Mat, Vec }

export const rowsOf = (m: Mat) => m.length
export const colsOf = (m: Mat) => (m.length ? m[0].length : 0)

/** Column j of a matrix. */
export const column = (m: Mat, j: number): Vec => m.map((row) => row[j])

/** A matrix from its columns: fromColumns([(1, 1), (−1, 2)]) is [[1, −1], [1, 2]]. */
export const fromColumns = (cols: Vec[]): Mat => cols[0].map((_, i) => cols.map((c) => c[i]))

/** Rows and columns swapped. */
export const transpose = (m: Mat): Mat => (m.length ? m[0].map((_, j) => column(m, j)) : [])

/** W·x read by rows: one dot product per row of W (the engine's matVec). */
export function byRows(W: Mat, x: Vec): Vec {
  if (colsOf(W) !== x.length) throw new Error(`byRows: ${rowsOf(W)}×${colsOf(W)} matrix, vector of ${x.length}`)
  return matVec(W, x)
}

/** W·x read by columns: x₁ × column 1 + x₂ × column 2 + …, no dot product taken. */
export function byColumns(W: Mat, x: Vec): Vec {
  if (colsOf(W) !== x.length) throw new Error(`byColumns: ${rowsOf(W)}×${colsOf(W)} matrix, vector of ${x.length}`)
  const out = W.map(() => 0)
  x.forEach((xj, j) => column(W, j).forEach((w, i) => (out[i] += xj * w)))
  return out
}

/** A·B: A times each column of B, the results side by side. Throws unless A has as many columns as B has rows. */
export function matMul(A: Mat, B: Mat): Mat {
  if (colsOf(A) !== rowsOf(B)) throw new Error(`matMul: ${rowsOf(A)}×${colsOf(A)} times ${rowsOf(B)}×${colsOf(B)}`)
  return fromColumns(Array.from({ length: colsOf(B) }, (_, j) => byRows(A, column(B, j))))
}

/** Multiplications W·X takes: every entry of the result is one dot product of colsOf(W) products. */
export const multiplications = (m: number, n: number, batch: number) => m * n * batch

/** Signed area factor of a 2×2 matrix: 0 when its two columns lie on one line, negative when it flips the plane. */
export const det2 = (W: Mat) => W[0][0] * W[1][1] - W[0][1] * W[1][0]

export const sameMat = (A: Mat, B: Mat, eps = 1e-12) => A.length === B.length && A.every((row, i) => row.every((v, j) => Math.abs(v - B[i][j]) <= eps))

// ── 片子和正文的例子 ─────────────────────────────────────────────────────────────
/** Three rows, two columns: two numbers in, three out. */
export const W3: Mat = [
  [1, -1],
  [1, 2],
  [0, 1],
]
/** The vector it multiplies: (2, 1) → (1, 4, 1). */
export const X0: Vec = [2, 1]
/** W3 without its third row: two in, two out, so it can be drawn on a plane. Columns (1, 1) and (−1, 2). */
export const W2: Mat = W3.slice(0, 2)

/** The unit steps along the two axes: (1, 0) lands on a matrix's first column, (0, 1) on its second. */
export const E1: Vec = [1, 0]
export const E2: Vec = [0, 1]

// ── named transforms (the first experiment's buttons, the second's steps, the film) ──────────────────────────
export type TransformId = "identity" | "stretch" | "rotate" | "shear" | "flip" | "squash"
export interface Transform {
  id: TransformId
  /** Its name on a button. */
  label: string
  /** As a verb, for 「先…，再…」. */
  verb: string
  W: Mat
}

export const TRANSFORMS: Record<TransformId, Transform> = {
  identity: { id: "identity", label: "不动", verb: "不动", W: fromColumns([E1, E2]) },
  // (1, 0) → (2, 0): across, twice as long
  stretch: { id: "stretch", label: "横着拉长", verb: "横着拉长两倍", W: fromColumns([[2, 0], E2]) },
  // (1, 0) → (0, 1), (0, 1) → (−1, 0): a quarter turn, counter-clockwise
  rotate: { id: "rotate", label: "转 90°", verb: "转 90°", W: fromColumns([[0, 1], [-1, 0]]) },
  // (0, 1) → (1, 1): the prediction before the first experiment
  shear: { id: "shear", label: "剪切", verb: "剪切", W: fromColumns([E1, [1, 1]]) },
  // (0, 1) → (0, −1): upside down
  flip: { id: "flip", label: "上下翻转", verb: "上下翻转", W: fromColumns([E1, [0, -1]]) },
  // both columns on the line through (1, 1): the whole plane onto that line
  squash: { id: "squash", label: "压成一条线", verb: "压成一条线", W: fromColumns([[1, 1], [-1, -1]]) },
}

/** The film's stretch and quarter turn. */
export const STRETCH = TRANSFORMS.stretch.W
export const ROTATE = TRANSFORMS.rotate.W

// ── the batch: a letter F, five points ───────────────────────────────────────
/** Five points, each a column: the stem (0, 0)–(0, 2), the top bar to (1, 2), the middle bar to (1, 1). */
export const F_POINTS: Vec[] = [
  [0, 0],
  [0, 1],
  [1, 1],
  [0, 2],
  [1, 2],
]
/** The batch as one matrix: two rows, five columns. */
export const F_MAT: Mat = fromColumns(F_POINTS)
/** The strokes of the F, as indices into F_POINTS: stem and top bar, then the middle bar. */
export const F_STROKES: number[][] = [
  [0, 1, 3, 4],
  [1, 2],
]

/** A batch moved by W: W·X, then read back as points. */
export const moveAll = (W: Mat, pts: Vec[]): Vec[] => {
  const out = matMul(W, fromColumns(pts))
  return pts.map((_, j) => column(out, j))
}

// ── 实验一「拖两列，看平面怎么变」 ──────────────────────────────────────────────
/** Each number of a column runs from −COL_RANGE to COL_RANGE in steps of COL_STEP. */
export const COL_RANGE = 2
export const COL_STEP = 0.5
export const snap = (v: number) => Math.max(-COL_RANGE, Math.min(COL_RANGE, Math.round(v / COL_STEP) * COL_STEP))
/** The experiment opens on the matrix the prediction starts from (nothing moves), so the answer is not on screen before the reader has made it. */
export const LAB1_START: TransformId = "identity"
/** The point whose arithmetic is shown first: the F's top-right corner, (1, 2). */
export const LAB1_PICK = 4
/** Every point of the experiment's picture stays inside ±FRAME_HALF: F's five points after any matrix the controls can set (|x|, |y| ≤ 6). */
export const FRAME_HALF = 6.5

export type Kind = "identity" | "zero" | "squash" | "flip" | "stretch" | "rotate" | "general"

/** What a 2×2 matrix does to the plane, in the terms the experiment's note uses. */
export function kindOf(W: Mat): Kind {
  const [[a, b], [c, d]] = W
  const eq = (x: number, y: number) => Math.abs(x - y) < 1e-12
  if (eq(a, 1) && eq(b, 0) && eq(c, 0) && eq(d, 1)) return "identity"
  if ([a, b, c, d].every((v) => eq(v, 0))) return "zero"
  const D = det2(W)
  if (eq(D, 0)) return "squash"
  if (D < 0) return "flip"
  if (eq(b, 0) && eq(c, 0) && a > 0 && d > 0) return "stretch"
  // columns at right angles and equally long: turned (and perhaps scaled the same way in every direction)
  if (eq(a * b + c * d, 0) && eq(a * a + c * c, b * b + d * d)) return "rotate"
  return "general"
}

// ── 实验二「先做哪一个」 ───────────────────────────────────────────────────────
/** The steps the second experiment offers. */
export const STEP_IDS: readonly TransformId[] = ["rotate", "stretch", "shear", "flip"]
/** It opens on the film's example: turn first, then stretch. */
export const LAB2_START = { first: "rotate" as TransformId, second: "stretch" as TransformId }

/** Two steps as one matrix: the later one on the left, next to nothing; the earlier one on the right, next to x. */
export const compose = (second: Mat, first: Mat) => matMul(second, first)
