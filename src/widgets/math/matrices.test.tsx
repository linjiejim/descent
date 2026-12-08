/**
 * math/matrices: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (matrices.ts), the rules the lesson states checked on every case the experiments allow, and the
 * experiments pushed to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { matVec, rng } from "@/engine"
import { formulaTex, matValue } from "./MatNumbers"
import { FRAME as PICTURE_FRAME, MatrixLab, note as matrixNote, workings } from "./MatrixLab"
import { FRAME as ORDER_FRAME, OrderLab, note as orderNote, orders } from "./OrderLab"
import {
  COL_RANGE,
  COL_STEP,
  F_POINTS,
  LAB1_PICK,
  LAB1_START,
  ROTATE,
  STEP_IDS,
  STRETCH,
  TRANSFORMS,
  W3,
  X0,
  byColumns,
  byRows,
  column,
  compose,
  det2,
  fromColumns,
  kindOf,
  matMul,
  moveAll,
  multiplications,
  sameMat,
  transpose,
  type Mat,
} from "./matrices"

afterEach(cleanup)

/** Every value one entry of the first experiment's matrix can take. */
const VALUES: number[] = []
for (let v = -COL_RANGE; v <= COL_RANGE + 1e-9; v += COL_STEP) VALUES.push(Math.round(v * 10) / 10)
/** Every matrix the first experiment can be set to: 9⁴ of them. */
const ALL: Mat[] = VALUES.flatMap((a) => VALUES.flatMap((b) => VALUES.flatMap((c) => VALUES.map((d) => [[a, b], [c, d]]))))
const randMat = (r: ReturnType<typeof rng>, m: number, n: number) => Array.from({ length: m }, () => Array.from({ length: n }, () => r.int(9) - 4))

describe("the text's numbers", () => {
  it("each row dotted with (2, 1): (1, 4, 1)", () => {
    expect(byRows(W3, X0)).toEqual([1, 4, 1])
    expect(matValue("x0")).toBe("(2, 1)")
    expect(matValue("w3x")).toBe("(1, 4, 1)")
    expect(matValue("row1Work")).toBe("1 × 2 + (−1) × 1 = 1")
    expect(formulaTex("w3x")).toContain(String.raw`\begin{pmatrix}1\\ 4\\ 1\end{pmatrix}`)
    expect(formulaTex("w3x")).toContain(String.raw`1\times2+(-1)\times1`)
  })

  it("W2's columns are (1, 1) and (−1, 2); by columns (2, 1) goes to (1, 4)", () => {
    expect(matValue("col1")).toBe("(1, 1)")
    expect(matValue("col2")).toBe("(−1, 2)")
    expect(matValue("w2x")).toBe("(1, 4)")
    expect(formulaTex("w2cols")).toContain(String.raw`=2\begin{pmatrix}1\\ 1\end{pmatrix}+1\begin{pmatrix}-1\\ 2\end{pmatrix}=\begin{pmatrix}1\\ 4\end{pmatrix}`)
  })

  it("the prediction: second column (1, 1) sends (x, y) to (x + y, y); the experiment opens on it", () => {
    const shear = TRANSFORMS.shear.W
    expect(column(shear, 0)).toEqual([1, 0])
    expect(column(shear, 1)).toEqual([1, 1])
    expect(matValue("shearCol2")).toBe("(1, 1)")
    for (let x = -3; x <= 3; x++)
      for (let y = -3; y <= 3; y++) {
        const [u, v] = byRows(shear, [x, y])
        expect(u).toBe(x + y) // moved across by its height
        expect(v).toBe(y) // a horizontal line stays the same line
      }
    expect(byRows(shear, [0, 0])).toEqual([0, 0]) // not a shift: the origin stays
    expect(det2(shear)).toBe(1) // each square becomes a parallelogram of the same area
    expect(LAB1_START).toBe("identity") // the reader has not been shown the answer before betting
    expect(F_POINTS[LAB1_PICK]).toEqual([1, 2])
    expect(matValue("pick")).toBe("(1, 2)")
    expect(matValue("pickWork")).toBe("1 × (1, 0) + 2 × (1, 1) = (3, 2)")
  })

  it("the quizzes: 3 × 6 takes 6 numbers, gives 3, 18 multiplications each, 1800 for a batch of 100", () => {
    expect(matValue("quizRows")).toBe("3")
    expect(matValue("quizCols")).toBe("6")
    expect(matValue("quizPer")).toBe("18")
    expect(matValue("quizMults")).toBe("1800")
    const r = rng(3)
    const W = randMat(r, 3, 6)
    const X = randMat(r, 6, 100)
    expect(byRows(W, column(X, 0))).toHaveLength(3)
    // the batch is the same as one at a time
    const Y = matMul(W, X)
    for (let j = 0; j < 100; j++) expect(column(Y, j)).toEqual(byRows(W, column(X, j)))
    expect(multiplications(3, 6, 100)).toBe(100 * multiplications(3, 6, 1))
    expect(matValue("fCount")).toBe("5")
    expect(matValue("fMults")).toBe("20")
  })

  it("turn then stretch is (0, 1), (−2, 0); stretch then turn is (0, 2), (−1, 0)", () => {
    expect(matValue("srCol1")).toBe("(0, 1)")
    expect(matValue("srCol2")).toBe("(−2, 0)")
    expect(matValue("srCorner")).toBe("(−4, 1)")
    expect(matValue("rsCorner")).toBe("(−2, 2)")
    expect(matValue("rsCol1")).toBe("(0, 2)")
    expect(matValue("rsCol2")).toBe("(−1, 0)")
    expect(compose(STRETCH, ROTATE)).toEqual([
      [0, -2],
      [1, 0],
    ])
  })
})

describe("the rules the lesson states", () => {
  it("by rows is the engine's matVec, and by columns gives the same numbers, for every matrix and point of the experiment", () => {
    for (const W of ALL)
      for (const p of F_POINTS) {
        expect(byRows(W, p)).toEqual(matVec(W, p))
        const a = byRows(W, p)
        const c = byColumns(W, p)
        expect(Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1])).toBeLessThan(1e-12)
      }
    const r = rng(11)
    for (let k = 0; k < 200; k++) {
      const m = 1 + r.int(5)
      const n = 1 + r.int(7)
      const W = randMat(r, m, n)
      const x = Array.from({ length: n }, () => r.int(9) - 4)
      expect(byColumns(W, x)).toEqual(byRows(W, x))
      expect(byRows(W, x)).toHaveLength(m) // as many numbers out as rows
    }
  })

  it("(1, 0) lands on the first column and (0, 1) on the second", () => {
    for (const W of ALL) {
      expect(byRows(W, [1, 0])).toEqual(column(W, 0))
      expect(byRows(W, [0, 1])).toEqual(column(W, 1))
    }
  })

  it("lines stay lines and evenly spaced points stay evenly spaced; the origin stays", () => {
    const r = rng(12)
    for (let k = 0; k < 300; k++) {
      const W = ALL[r.int(ALL.length)]
      const p = [r.uniform(-3, 3), r.uniform(-3, 3)]
      const d = [r.uniform(-3, 3), r.uniform(-3, 3)]
      const pts = [0, 1, 2, 3].map((s) => byRows(W, [p[0] + s * d[0], p[1] + s * d[1]]))
      // equal steps between consecutive images: on one line, evenly spaced (or all one point)
      for (let s = 1; s < 3; s++) {
        expect(pts[s + 1][0] - pts[s][0]).toBeCloseTo(pts[1][0] - pts[0][0], 9)
        expect(pts[s + 1][1] - pts[s][1]).toBeCloseTo(pts[1][1] - pts[0][1], 9)
      }
      expect(byRows(W, [0, 0])).toEqual([0, 0])
    }
  })

  it("entry (i, j) of A·B is row i of A dotted with column j of B; the inner sizes have to match", () => {
    const r = rng(13)
    for (let k = 0; k < 100; k++) {
      const m = 1 + r.int(4)
      const n = 1 + r.int(4)
      const p = 1 + r.int(4)
      const A = randMat(r, m, n)
      const B = randMat(r, n, p)
      const C = matMul(A, B)
      expect(C).toHaveLength(m)
      expect(C[0]).toHaveLength(p)
      for (let i = 0; i < m; i++) for (let j = 0; j < p; j++) expect(C[i][j]).toBe(A[i].reduce((s, a, l) => s + a * B[l][j], 0))
      // turned over: (AB)ᵀ = BᵀAᵀ
      expect(transpose(C)).toEqual(matMul(transpose(B), transpose(A)))
    }
    expect(() => matMul(randMat(rng(1), 2, 3), randMat(rng(2), 2, 3))).toThrow()
    expect(() => byRows(W3, [1, 2, 3])).toThrow()
  })

  it("two steps make one matrix (the later on the left) that moves every point to the same place", () => {
    for (const a of STEP_IDS)
      for (const c of STEP_IDS) {
        const A = TRANSFORMS[a].W
        const C = TRANSFORMS[c].W
        expect(moveAll(compose(C, A), F_POINTS)).toEqual(moveAll(C, moveAll(A, F_POINTS)))
        // the product's columns: (1, 0) and (0, 1) after both steps
        expect(column(compose(C, A), 0)).toEqual(byRows(C, byRows(A, [1, 0])))
      }
  })

  it("the order matters for every pair of the second experiment's steps except stretch with flip (and a step with itself)", () => {
    const commuting: string[] = []
    for (const a of STEP_IDS)
      for (const c of STEP_IDS) if (a < c && sameMat(compose(TRANSFORMS[c].W, TRANSFORMS[a].W), compose(TRANSFORMS[a].W, TRANSFORMS[c].W))) commuting.push(`${a}+${c}`)
    expect(commuting).toEqual(["flip+stretch"])
  })

  it("squashing: two columns on one line send different points to the same place", () => {
    const S = TRANSFORMS.squash.W
    expect(det2(S)).toBe(0)
    expect(byRows(S, [1, 0])).toEqual(byRows(S, [0, -1]))
    expect(kindOf(S)).toBe("squash")
  })
})

describe("the first experiment's picture", () => {
  it("keeps the F and its moved copy in view for every matrix the controls can set", () => {
    const vals = Array.from({ length: 9 }, (_, k) => -2 + 0.5 * k)
    for (const a of vals) for (const b of vals) for (const c of vals) for (const d of vals)
      for (const p of moveAll([[a, b], [c, d]], F_POINTS)) {
        expect(Math.abs(p[0])).toBeLessThanOrEqual(PICTURE_FRAME.x[1])
        expect(Math.abs(p[1])).toBeLessThanOrEqual(PICTURE_FRAME.y[1])
      }
  })
})

describe("the experiments' notes", () => {
  it("name what each preset does", () => {
    expect(kindOf(TRANSFORMS.identity.W)).toBe("identity")
    expect(kindOf(TRANSFORMS.stretch.W)).toBe("stretch")
    expect(kindOf(TRANSFORMS.rotate.W)).toBe("rotate")
    expect(kindOf(TRANSFORMS.flip.W)).toBe("flip")
    expect(kindOf(TRANSFORMS.shear.W)).toBe("general")
    expect(matrixNote(TRANSFORMS.rotate.W).text).toContain("逆时针转了 90°")
    expect(matrixNote([[0, 1], [-1, 0]]).text).toContain("顺时针转了 90°")
    expect(matrixNote([[-1, 0], [0, -1]]).text).toContain("转了 180°")
    expect(kindOf([[-2, 0], [0, -1]])).toBe("general") // both axes flipped and scaled unevenly: not a plain stretch
    expect(matrixNote(TRANSFORMS.rotate.W).text).toContain("形状和大小都没变")
    expect(matrixNote(fromColumns([[1, 1], [-1, 1]])).text).toContain("1.41 倍")
    expect(matrixNote(TRANSFORMS.flip.W).text).toContain("朝向反了")
    expect(matrixNote(TRANSFORMS.shear.W).text).toContain("平行四边形")
    expect(matrixNote(TRANSFORMS.stretch.W).text).toContain("横着 × 2")
    expect(matrixNote(fromColumns([[0, 0], [0, 0]])).text).toContain("原点")
  })

  it("read the same as the numbers everywhere on the first experiment's controls", () => {
    for (const W of ALL) {
      const n = matrixNote(W).text
      expect(n).not.toMatch(/NaN|undefined|Infinity/)
      const w = workings(W, F_POINTS[LAB1_PICK])
      expect(w.rows).toEqual(byRows(W, F_POINTS[LAB1_PICK]))
      expect(w.byColumns.endsWith(`(${w.rows.map((v) => String(v).replace("-", "−")).join(", ")})`)).toBe(true)
    }
  })

  it("the second experiment's note and picture hold for every pair of steps", () => {
    for (const a of STEP_IDS)
      for (const c of STEP_IDS) {
        const o = orders(a, c)
        expect(o.oneStep).toEqual(o.twoSteps)
        expect(orderNote(a, c)).not.toMatch(/NaN|undefined|Infinity/)
        expect(orderNote(a, c)).toContain(o.same ? (a === c ? "顺序无所谓" : "也一样") : "另一个变换")
        // the F, both orders, stays inside the picture
        for (const p of [...o.oneStep, ...o.otherOrder, ...F_POINTS]) {
          expect(p[0]).toBeGreaterThanOrEqual(ORDER_FRAME.x[0])
          expect(p[0]).toBeLessThanOrEqual(ORDER_FRAME.x[1])
          expect(p[1]).toBeGreaterThanOrEqual(ORDER_FRAME.y[0])
          expect(p[1]).toBeLessThanOrEqual(ORDER_FRAME.y[1])
        }
      }
    // 6 of the 16 ordered choices commute: the same step twice (4), and stretch + flip in either order (2)
    const commuting = STEP_IDS.flatMap((x) => STEP_IDS.map((y) => [x, y] as const)).filter(([x, y]) => orders(x, y).same)
    expect(commuting).toHaveLength(6)
    expect(commuting.filter(([x, y]) => x !== y).map(([x, y]) => [x, y].sort().join("+"))).toEqual(["flip+stretch", "flip+stretch"])
    expect(orderNote("rotate", "stretch")).toContain("(0, 1)")
    expect(orderNote("rotate", "stretch")).toContain("(0, 2)")
  })
})

describe("the experiments render and survive their controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it("拖两列，看平面怎么变: every preset, every slider to both ends, every point picked", () => {
    const { container } = render(<MatrixLab />)
    expect(container.textContent).toContain("1 × (1, 0) + 2 × (0, 1) = (1, 2)")
    fireEvent.click(screen.getByRole("button", { name: "剪切" }))
    expect(container.textContent).toContain("1 × (1, 0) + 2 × (1, 1) = (3, 2)")
    for (const id of ["不动", "横着拉长", "转 90°", "剪切", "上下翻转", "压成一条线"]) {
      fireEvent.click(screen.getByRole("button", { name: id }))
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
    for (const s of sliders())
      for (const v of [s.min, s.max, "0"]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    for (const name of ["①", "②", "③", "④", "⑤"]) {
      fireEvent.click(screen.getByRole("button", { name }))
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it("先做哪一个: every pair of steps, both orders", () => {
    const { container } = render(<OrderLab />)
    expect(container.textContent).toContain("不是同一个矩阵")
    const groups = screen.getAllByRole("radiogroup")
    expect(groups).toHaveLength(2)
    for (const a of ["转 90°", "横着拉长", "剪切", "上下翻转"])
      for (const c of ["转 90°", "横着拉长", "剪切", "上下翻转"]) {
        fireEvent.click(screen.getAllByRole("radio", { name: a })[0])
        fireEvent.click(screen.getAllByRole("radio", { name: c })[1])
        fireEvent.click(screen.getByRole("button", { name: "换个顺序" }))
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
  })
})
