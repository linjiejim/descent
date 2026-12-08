/**
 * The numbers the 矩阵 film shows and says, against the lesson's own matrices (src/widgets/math/matrices.ts): the film
 * moves its plane by `planeMat(t)` and its two arrows by `axesAt(t)`, both driven by the narration's beats, and these
 * are the moments the narration names.
 */
import { describe, expect, it } from "vitest"
import { rng } from "@/engine"
import { LAB_TITLE as LAB1, WORK_LABELS } from "@/widgets/math/MatrixLab"
import { LAB_TITLE as LAB2, SWAP_LABEL } from "@/widgets/math/OrderLab"
import { num, vec } from "@/widgets/math/format"
import { F_POINTS, ROTATE, STRETCH, TRANSFORMS, W2, W3, X0, byColumns, byRows, column, compose, det2, matMul, moveAll, sameMat, transpose, type Mat } from "@/widgets/math/matrices"
import { FILM_NUMBERS, axesAt, film, planeMat } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const close = (A: Mat, B: Mat, eps = 1e-9) => sameMat(A, B, eps)
const height = (pts: number[][]) => Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]))
const width = (pts: number[][]) => Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))

describe("矩阵 film: what it says is what it shows", () => {
  it("the recap is the last lesson's dot product: (3, 1) · (1, 2) = 5", () => {
    expect(FILM_NUMBERS.recap.dot).toBe(5)
    expect(line("hook").text).toContain("出来一个数")
  })

  it("three rows and two columns; each row dotted with (2, 1): 1, 4, 1", () => {
    expect(W3).toHaveLength(3)
    expect(W3.every((r) => r.length === 2)).toBe(true)
    expect(line("term").text).toContain("三行两列")
    expect(FILM_NUMBERS.out3).toEqual([1, 4, 1])
    expect(byRows(W3, X0)).toEqual([1, 4, 1])
    expect(line("r1").caption).toContain(`向量是 ${vec(X0)}`)
    expect(line("r1").caption).toContain(`第一行是 ${vec(W3[0])}：1 × 2 + (−1) × 1 = 1`)
    expect(line("r23").caption).toContain(`第二行是 ${vec(W3[1])}，得 ${num(FILM_NUMBERS.out3[1])}`)
    expect(line("r23").caption).toContain(`第三行是 ${vec(W3[2])}，得 ${num(FILM_NUMBERS.out3[2])}`)
    // two numbers in, three out
    expect(X0).toHaveLength(2)
    expect(line("out").text).toContain("两个数进去，三个数出来")
  })

  it("(1, 0) lands on the first column (1, 1), (0, 1) on the second (−1, 2), as the arrows say", () => {
    expect(column(W2, 0)).toEqual([1, 1])
    expect(column(W2, 1)).toEqual([-1, 2])
    expect(line("axes").caption).toContain(`(1, 0) 落到 ${vec(column(W2, 0))}，正好是第一列`)
    expect(line("axes").caption).toContain(`(0, 1) 落到 ${vec(column(W2, 1))}，正好是第二列`)
    expect(byRows(W2, [1, 0])).toEqual(column(W2, 0))
    expect(byRows(W2, [0, 1])).toEqual(column(W2, 1))
    const [a1] = axesAt(b.col1, b)
    const [, a2] = axesAt(b.col2, b)
    expect(a1[0]).toBeCloseTo(1, 9)
    expect(a1[1]).toBeCloseTo(1, 9)
    expect(a2[0]).toBeCloseTo(-1, 9)
    expect(a2[1]).toBeCloseTo(2, 9)
    // before they swing they are the axes' unit steps
    const [e1, e2] = axesAt(b.e1, b)
    expect(e1).toEqual([1, 0])
    expect(e2).toEqual([0, 1])
  })

  it("(2, 1) is two of the first column plus one of the second: (1, 4), the row-by-row answer too", () => {
    expect(FILM_NUMBERS.any.byCols).toEqual([1, 4])
    expect(FILM_NUMBERS.any.byRows).toEqual([1, 4])
    expect(line("any").caption).toContain("比如 (2, 1)，就是 2 份第一列，加 1 份第二列，得 (1, 4)")
  })

  it("the grid follows W2, then stretches across, turns a quarter, and squashes onto a line, as each is said", () => {
    expect(close(planeMat(b.linear, b), W2)).toBe(true)
    expect(close(planeMat(b.stretched + 0.8, b), STRETCH)).toBe(true)
    expect(line("kinds").caption).toContain(`两列是 ${vec(column(STRETCH, 0))}、${vec(column(STRETCH, 1))}：横着拉长两倍`)
    expect(close(planeMat(b.rotated, b), ROTATE)).toBe(true)
    expect(line("rot").caption).toContain(`两列是 ${vec(column(ROTATE, 0))}、${vec(column(ROTATE, 1))}：逆时针转了 90°`)
    // a quarter turn: (1, 0) goes to (cos 90°, sin 90°), and lengths and right angles are kept
    expect(byRows(ROTATE, [1, 0])).toEqual([0, 1])
    expect(det2(ROTATE)).toBe(1)
    const sq = planeMat(b.flat + 0.5, b)
    expect(close(sq, TRANSFORMS.squash.W)).toBe(true)
    expect(det2(sq)).toBe(0)
    // the two columns on one line
    expect(column(sq, 0)[0] * column(sq, 1)[1] - column(sq, 0)[1] * column(sq, 1)[0]).toBe(0)
  })

  it("the batch: five points as the columns of a 2 × 5 table, moved all at once; one cell is a row and a column", () => {
    expect(F_POINTS).toHaveLength(5)
    expect(line("batch").text).toContain("五个点")
    expect(line("table").text).toContain("两行五列")
    expect(close(planeMat(b.allF, b), W2)).toBe(true)
    const X = [0, 1].map((i) => F_POINTS.map((p) => p[i]))
    const Y = matMul(W2, X)
    expect(Y).toHaveLength(2)
    expect(Y[0]).toHaveLength(5)
    for (let j = 0; j < 5; j++) expect(column(Y, j)).toEqual(byRows(W2, F_POINTS[j]))
    expect(FILM_NUMBERS.fMoved).toEqual(moveAll(W2, F_POINTS))
    expect(FILM_NUMBERS.cell.value).toBe(1 * 1 + 2 * 2)
    expect(FILM_NUMBERS.cell.value).toBe(Y[1][4])
  })

  it("two steps make one matrix, the later on the left; its first column is where (1, 0) ends; the other order differs", () => {
    expect(close(planeMat(b.thenStretch + 1.3, b), compose(STRETCH, ROTATE))).toBe(true)
    expect(FILM_NUMBERS.sr).toEqual(compose(STRETCH, ROTATE))
    // moving the F in two steps and with the one product land on the same points
    expect(moveAll(STRETCH, moveAll(ROTATE, F_POINTS))).toEqual(moveAll(FILM_NUMBERS.sr, F_POINTS))
    expect(column(FILM_NUMBERS.sr, 0)).toEqual([0, 1])
    expect(byRows(STRETCH, byRows(ROTATE, [1, 0]))).toEqual([0, 1])
    expect(line("col").caption).toContain(`第一列是 ${vec(column(FILM_NUMBERS.sr, 0))}，正好是 (1, 0) 走完两步落的地方`)
    expect(sameMat(FILM_NUMBERS.rs, FILM_NUMBERS.sr)).toBe(false)
    // turned then stretched: lying wide; stretched then turned: stretched upright
    const sr = moveAll(FILM_NUMBERS.sr, F_POINTS)
    const rs = moveAll(FILM_NUMBERS.rs, F_POINTS)
    expect(width(sr)).toBeGreaterThan(height(sr))
    expect(height(rs)).toBeGreaterThan(height(sr))
    expect(line("swap").text).toContain("竖着被拉长")
  })

  it("the quarter turn is a turn all the way: both columns stay one long, at right angles, until the stretch starts", () => {
    for (let t = b.turnFirst - 0.3; t < b.thenStretch - 0.01; t += 0.05) {
      const m = planeMat(t, b)
      expect(Math.hypot(column(m, 0)[0], column(m, 0)[1]), `t = ${t.toFixed(2)}`).toBeCloseTo(1, 6)
      expect(Math.abs(det2(m) - 1)).toBeLessThan(1e-6)
    }
    expect(close(planeMat(b.thenStretch - 0.05, b), ROTATE, 1e-6)).toBe(true)
  })

  it("while the second experiment is named the plane shows its two steps: turned then stretched", () => {
    expect(close(planeMat(b.swap2 + 0.5, b), FILM_NUMBERS.sr)).toBe(true)
    expect(line("todo3").text).toContain(SWAP_LABEL)
  })

  it("written lying down the same product takes each column of the turned-over table: x Wᵀ = (W x)ᵀ", () => {
    const r = rng(20261208)
    for (let k = 0; k < 50; k++) {
      const W = Array.from({ length: 3 }, () => Array.from({ length: 6 }, () => r.int(7) - 3))
      const x = Array.from({ length: 6 }, () => r.int(7) - 3)
      expect(matMul([x], transpose(W))[0]).toEqual(byRows(W, x))
    }
  })

  it("never shows the prediction's matrix (second column (1, 1), first (1, 0)) and never names it", () => {
    const shear = TRANSFORMS.shear.W
    const dist = (A: Mat, B: Mat) => Math.max(...A.flatMap((row, i) => row.map((v, j) => Math.abs(v - B[i][j]))))
    for (let t = 0; t <= film.timing.duration; t += 0.05) {
      expect(dist(planeMat(t, b), shear), `t = ${t.toFixed(2)}`).toBeGreaterThan(0.3)
      const [a1, a2] = axesAt(t, b)
      expect(dist([a1, a2], [column(shear, 0), column(shear, 1)]), `t = ${t.toFixed(2)}`).toBeGreaterThan(0.3)
    }
    const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")
    expect(all).not.toMatch(/剪切|斜/)
  })

  it("names the experiments and their controls the way the page does", () => {
    expect(LAB1).toBe("拖两列，看平面怎么变")
    expect(LAB2).toBe("先做哪一个")
    expect(line("todo1").text).toContain("拖动矩阵的两列")
    expect(line("todo2b").text).toContain(WORK_LABELS.rows)
    expect(line("todo2b").text).toContain(WORK_LABELS.cols)
    expect(line("todo3").text).toContain(LAB2)
    expect(line("todo3").text).toContain(SWAP_LABEL)
  })

  it("the poster is (2, 1) landing on (1, 4) in chapter 3", () => {
    expect(film.poster).toBeGreaterThan(b.got14)
    expect(film.poster).toBeLessThan(b.grid)
    expect(byColumns(W2, X0)).toEqual([1, 4])
  })
})
