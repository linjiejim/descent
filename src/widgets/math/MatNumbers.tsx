import { Tex } from "@/lab"
import { num, term, vec } from "./format"
import { F_POINTS, LAB1_PICK, ROTATE, STRETCH, TRANSFORMS, W2, W3, X0, byColumns, byRows, column, compose, multiplications } from "./matrices"

/*
 * Numbers the math/matrices text quotes, computed from the same matrices as the experiments and the film, so the
 * prose cannot drift from what the widgets show. <MatNum k="w3x" /> in the MDX.
 */

/** The quizzes' matrix: three rows, six columns (the size of the attention lesson's W^Q drawing, not named here). */
export const QUIZ_SHAPE = { rows: 3, cols: 6, batch: 100 }

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const shear = TRANSFORMS.shear.W
  const pick = F_POINTS[LAB1_PICK]
  const sr = compose(STRETCH, ROTATE)
  const rs = compose(ROTATE, STRETCH)
  cache = {
    // 每一行做一次点积
    x0: vec(X0),
    w3x: vec(byRows(W3, X0)),
    row1: vec(W3[0]),
    row1Work: `${W3[0].map((w, j) => `${term(w)} × ${term(X0[j])}`).join(" + ")} = ${num(byRows(W3, X0)[0])}`,
    // 平面
    col1: vec(column(W2, 0)),
    col2: vec(column(W2, 1)),
    w2x: vec(byColumns(W2, X0)),
    shearCol2: vec(column(shear, 1)),
    pick: vec(pick),
    pickTo: vec(byRows(shear, pick)),
    pickWork: `${num(pick[0])} × ${vec(column(shear, 0))} + ${num(pick[1])} × ${vec(column(shear, 1))} = ${vec(byColumns(shear, pick))}`,
    // 一整批
    fCount: String(F_POINTS.length),
    fMults: String(multiplications(2, 2, F_POINTS.length)),
    quizRows: String(QUIZ_SHAPE.rows),
    quizCols: String(QUIZ_SHAPE.cols),
    quizBatch: String(QUIZ_SHAPE.batch),
    quizPer: String(multiplications(QUIZ_SHAPE.rows, QUIZ_SHAPE.cols, 1)),
    quizMults: String(multiplications(QUIZ_SHAPE.rows, QUIZ_SHAPE.cols, QUIZ_SHAPE.batch)),
    // 两步
    srCol1: vec(column(sr, 0)),
    srCol2: vec(column(sr, 1)),
    rsCol1: vec(column(rs, 0)),
    rsCol2: vec(column(rs, 1)),
    srCorner: vec(byRows(sr, pick)),
    rsCorner: vec(byRows(rs, pick)),
  }
  return cache
}

export type MatKey = keyof ReturnType<typeof values>

export function matValue(k: MatKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`MatNum: no number called ${k}`)
  return v
}

/** One number from this lesson's matrices, inline in the text. */
export function MatNum({ k }: { k: MatKey }) {
  return <span className="tabular">{matValue(k)}</span>
}

// ── formulas, set by KaTeX from the same numbers ─────────────────────────────
const t = (v: number) => (v < 0 ? `(${v})` : String(v))
const colTex = (v: (number | string)[]) => String.raw`\begin{pmatrix}${v.join(String.raw`\\ `)}\end{pmatrix}`
const matTex = (m: number[][]) => String.raw`\begin{pmatrix}${m.map((r) => r.join(" & ")).join(String.raw`\\ `)}\end{pmatrix}`

const FORMULAS = {
  /** W3 · (2, 1), each row dotted with the vector. */
  w3x: () => {
    const out = byRows(W3, X0)
    const work = W3.map((row) => row.map((w, j) => `${t(w)}\\times${t(X0[j])}`).join("+"))
    return `${matTex(W3)}${colTex(X0)}=${colTex(work)}=${colTex(out)}`
  },
  /** W2 · (2, 1) by columns: 2 × column 1 + 1 × column 2. */
  w2cols: () => {
    const out = byColumns(W2, X0)
    return `${matTex(W2)}${colTex(X0)}=${X0[0]}${colTex(column(W2, 0))}+${X0[1]}${colTex(column(W2, 1))}=${colTex(out)}`
  },
} as const

export type FormulaKey = keyof typeof FORMULAS

/** The TeX of one formula, for the tests. */
export const formulaTex = (k: FormulaKey) => FORMULAS[k]()

/** One formula of this lesson, set on its own line. */
export function MatTex({ k }: { k: FormulaKey }) {
  return <Tex block>{formulaTex(k)}</Tex>
}
