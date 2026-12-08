/**
 * classic/trees: the tree learner against brute force, the data's promises (a disc, a rotation that changes nothing
 * but directions), the two ensembles doing what the lesson says they do on this data, and every number the text,
 * the predictions and the quizzes quote (rendered through <TreesNum>), plus both experiments at the ends of their
 * controls.
 */
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { rng } from "@/engine"
import {
  BOOST,
  DATA_RECIPE,
  FOREST,
  MAX_DEPTH,
  boostScore,
  bootstrapTimes,
  columns,
  forestShare,
  growTree,
  leafCount,
  makeData,
  rotate,
  ruleLabel,
  testSet,
  trainSet,
  treeValue,
  type Point,
} from "./trees"
import {
  BOOST_DEPTH,
  BOOST_FEW,
  BOOST_MANY,
  DEEP,
  FOREST_FEW,
  FOREST_MANY,
  GRID,
  TURN,
  accuracyOf,
  boostAt,
  boostCurve,
  bestTreeDepth,
  bootTestAccuracies,
  cellCentre,
  forestAt,
  forestCurve,
  gini,
  grownDepth,
  leavesAt,
  leftOutShare,
  predict,
  pureDepth,
  rootCut,
  shading,
  treeAt,
  treeCurve,
  type Setting,
} from "./trees-lab"
import { treesValue } from "./TreesNumbers"
import { EnsembleLab, ensembleNote } from "./EnsembleLab"
import { RotateLab, rotateNote } from "./RotateLab"
import { TreePlane, sx, sy, tintFill } from "./TreePlane"

const acc = (s: Setting, which: "train" | "test" = "test") => accuracyOf(s, which)
const tree = (depth: number, deg = 0): Setting => ({ model: "tree", depth, count: 1, deg })
const forest = (count: number, depth = DEEP, deg = 0): Setting => ({ model: "forest", depth, count, deg })
const boost = (count: number, depth = BOOST_DEPTH): Setting => ({ model: "boost", depth, count })

describe("the tree learner", () => {
  it("picks the cut brute force picks: least weighted Gini, the same as least squared deviation", () => {
    for (const seed of [1, 2, 3]) {
      const pts = makeData(60, seed)
      const x = columns(pts)
      const y = pts.map((p) => p.y)
      const t = growTree(x, y, pts.map((_, i) => i), { maxDepth: 1, mtry: 2 })
      // brute force: every feature, every midpoint
      let best = { g: Infinity, f: -1, th: 0 }
      for (const f of [0, 1]) {
        const vals = [...new Set(pts.map((p) => (f === 0 ? p.x1 : p.x2)))].sort((a, b) => a - b)
        for (let i = 0; i < vals.length - 1; i++) {
          const th = (vals[i] + vals[i + 1]) / 2
          const L = pts.filter((p) => (f === 0 ? p.x1 : p.x2) <= th)
          const R = pts.filter((p) => (f === 0 ? p.x1 : p.x2) > th)
          const ones = (ps: Point[]) => ps.filter((p) => p.y === 1).length
          const g = (L.length * gini(ones(L), L.length) + R.length * gini(ones(R), R.length)) / pts.length
          if (g < best.g - 1e-12) best = { g, f, th }
        }
      }
      expect(t.feature[0]).toBe(best.f)
      expect(t.threshold[0]).toBeCloseTo(best.th, 12)
    }
  })

  it("a deeper tree read to depth d is the depth-d tree: the cuts above d don't depend on how deep it may go", () => {
    const pts = trainSet()
    const x = columns(pts)
    const y = pts.map((p) => p.y)
    const all = pts.map((_, i) => i)
    const deep = growTree(x, y, all, { maxDepth: MAX_DEPTH, mtry: 2 })
    for (const d of [1, 3, 5]) {
      const shallow = growTree(x, y, all, { maxDepth: d, mtry: 2 })
      for (const p of testSet().slice(0, 300)) expect(treeValue(deep, p.x1, p.x2, d)).toBe(treeValue(shallow, p.x1, p.x2))
    }
  })

  it("a leaf's value is the share of class 1 among the training points in it", () => {
    const t = treeAt()
    const pts = trainSet()
    for (const p of pts.slice(0, 40)) {
      const v = treeValue(t, p.x1, p.x2, 3)
      const same = pts.filter((q) => treeValue(t, q.x1, q.x2, 3) === v)
      expect(v).toBeCloseTo(same.filter((q) => q.y === 1).length / same.length, 12)
    }
  })
})

describe("the data", () => {
  it("240 training and 2000 test points on the unit disc; the labels follow the rule, one in ten flipped", () => {
    expect(trainSet()).toHaveLength(DATA_RECIPE.nTrain)
    expect(testSet()).toHaveLength(DATA_RECIPE.nTest)
    for (const p of [...trainSet(), ...testSet()]) {
      expect(Math.hypot(p.x1, p.x2)).toBeLessThanOrEqual(1)
      expect(p.clean).toBe(ruleLabel(p.x1, p.x2))
    }
    expect(trainSet().filter((p) => p.y !== p.clean)).toHaveLength(21)
    const flipped = testSet().filter((p) => p.y !== p.clean).length / DATA_RECIPE.nTest
    expect(flipped).toBeGreaterThan(0.08)
    expect(flipped).toBeLessThan(0.12)
    expect(treesValue("ceiling")).toBe("89.5%")
  })

  it("turning the data keeps every distance, every label and the disc", () => {
    const a = trainSet(0)
    const b = trainSet(TURN)
    for (let i = 0; i < a.length; i++) {
      expect(b[i].y).toBe(a[i].y)
      const [u, v] = rotate(a[i].x1, a[i].x2, TURN)
      expect(b[i].x1).toBeCloseTo(u, 12)
      expect(b[i].x2).toBeCloseTo(v, 12)
      expect(Math.hypot(b[i].x1, b[i].x2)).toBeCloseTo(Math.hypot(a[i].x1, a[i].x2), 12)
    }
    const d = (p: Point, q: Point) => Math.hypot(p.x1 - q.x1, p.x2 - q.x2)
    for (const [i, j] of [
      [0, 1],
      [5, 77],
      [100, 239],
    ])
      expect(d(b[i], b[j])).toBeCloseTo(d(a[i], a[j]), 12)
  })
})

describe("the models on this data: what the lesson says", () => {
  it("the first cut: x₁ ≤ −0.047, Gini 0.491 → 0.402", () => {
    const r = rootCut()
    expect(r.feature).toBe(0)
    expect(treesValue("rootX")).toBe("−0.047")
    expect(r.n).toBe(240)
    expect(r.ones).toBe(104)
    expect([r.left.n, r.left.ones, r.right.n, r.right.ones]).toEqual([117, 76, 123, 28])
    expect(treesValue("rootBefore")).toBe("0.491")
    expect(treesValue("rootLeftGini")).toBe("0.455")
    expect(treesValue("rootRightGini")).toBe("0.352")
    expect(treesValue("rootAfter")).toBe("0.402")
    expect(r.after).toBeLessThan(r.before)
  })

  it("one tree: best on the test set at depth 4 (85.0%, 15 leaves); every training point right from depth 10 (81.9%, 41 leaves)", () => {
    expect(bestTreeDepth()).toBe(4)
    expect(treesValue("bestTest")).toBe("85.0%")
    expect(leavesAt(4)).toBe(15)
    expect(pureDepth()).toBe(10)
    expect(acc(tree(10), "train")).toBe(1)
    expect(acc(tree(9), "train")).toBeLessThan(1)
    expect(treesValue("deepTest")).toBe("81.9%")
    expect(leavesAt(DEEP)).toBe(41)
    // deeper: training accuracy never falls, test accuracy past the best never comes back to it
    const tr = treeCurve("train")
    for (let i = 1; i < tr.length; i++) expect(tr[i]).toBeGreaterThanOrEqual(tr[i - 1])
    const te = treeCurve("test")
    for (let i = 4; i < te.length; i++) expect(te[i]).toBeLessThan(te[3])
  })

  it("one tree is unstable: eight redrawn trees, cut all the way down, score 78%–86%", () => {
    const a = bootTestAccuracies()
    expect(a).toHaveLength(8)
    expect(treesValue("bootLow")).toBe("78%")
    expect(treesValue("bootHigh")).toBe("86%")
  })

  it("the forest: 1 tree 77.8%, 10 trees 86.2%, 200 trees 87.3% (and all training points right); more trees don't overfit", () => {
    expect(treesValue("forestOneTest")).toBe("77.8%")
    expect(treesValue("forestFewTest")).toBe("86.2%")
    expect(treesValue("forestManyTest")).toBe("87.3%")
    expect(treesValue("forestManyTrain")).toBe("100.0%")
    expect(acc(forest(FOREST_MANY))).toBeGreaterThan(acc(tree(DEEP)) + 0.05)
    expect(acc(forest(FOREST_MANY))).toBeGreaterThan(acc(tree(bestTreeDepth())))
    // from 50 trees on, the test accuracy stays within a point of where it ends
    const c = forestCurve("test", DEEP)
    for (let k = 50; k <= FOREST_MANY; k++) expect(Math.abs(c[k - 1] - c[FOREST_MANY - 1])).toBeLessThan(0.01)
    expect(c[FOREST_MANY - 1]).toBeGreaterThan(c[FOREST_FEW - 1])
  })

  it("each forest tree sees a bootstrap sample: about a third of the points left out (36.4% here, 1/e in the limit)", () => {
    expect(treesValue("leftOut")).toBe("36.4%")
    expect((1 - 1 / 240) ** 240).toBeCloseTo(0.3671, 4)
    expect(Math.abs(leftOutShare() - Math.exp(-1))).toBeLessThan(0.01)
    const times = bootstrapTimes(240, 0)
    expect(times.reduce((a, b) => a + b, 0)).toBe(240)
  })

  it("the boosting (depth 3): 20 trees 87.2% (train 94.2%), 200 trees 84.6% (train 100%): more trees overfit", () => {
    expect(treesValue("boostFewTest")).toBe("87.2%")
    expect(treesValue("boostFewTrain")).toBe("94.2%")
    expect(treesValue("boostManyTest")).toBe("84.6%")
    expect(treesValue("boostManyTrain")).toBe("100.0%")
    expect(acc(boost(BOOST_MANY))).toBeLessThan(acc(boost(BOOST_FEW)) - 0.02)
    // shallow trees do better here than deep ones, at their best count
    const best = (d: number) => Math.max(...boostCurve("test", d))
    expect(best(3)).toBeGreaterThan(best(8))
  })

  it("each boosting tree fits what is still missing, its leaves are the mean of it, and the sum moves by the learning rate", () => {
    const b = boostAt(BOOST_DEPTH)
    const pts = trainSet()
    expect(b.base).toBeCloseTo(pts.filter((p) => p.y === 1).length / pts.length, 12)
    for (const k of [0, 4, 19]) {
      const t = b.trees[k]
      const before = pts.map((p) => boostScore(b, k, p.x1, p.x2))
      const after = pts.map((p) => boostScore(b, k + 1, p.x1, p.x2))
      for (let i = 0; i < pts.length; i += 17) {
        const leafV = treeValue(t, pts[i].x1, pts[i].x2)
        expect(after[i] - before[i]).toBeCloseTo(BOOST.learningRate * leafV, 12)
        // the leaf's value: the mean of (label − sum so far) over the training points that land in it
        const same = pts.map((q, j) => (treeValue(t, q.x1, q.x2) === leafV ? pts[j].y - before[j] : NaN)).filter((v) => !Number.isNaN(v))
        expect(leafV).toBeCloseTo(same.reduce((a, c) => a + c, 0) / same.length, 10)
      }
    }
    // squared error: its gradient against the predictions points exactly away from "label − prediction"
    const F = pts.map((p) => boostScore(b, 3, p.x1, p.x2))
    const grad = pts.map((p, i) => (2 / pts.length) * (F[i] - p.y))
    const miss = pts.map((p, i) => p.y - F[i])
    for (let i = 0; i < pts.length; i++) expect(grad[i]).toBeCloseTo((-2 / pts.length) * miss[i], 14)
  })

  it("turned by 45°: the forest 87.3% → 82.0%, a depth-4 tree 85.0% → 74.1%; a pure tree needs depth 15 and 58 leaves", () => {
    expect(treesValue("turnForest")).toBe("82.0%")
    expect(treesValue("turnTree")).toBe("74.1%")
    expect(pureDepth(TURN)).toBe(15)
    expect(leavesAt(DEEP, TURN)).toBe(58)
    expect(MAX_DEPTH).toBeGreaterThanOrEqual(pureDepth(TURN))
    for (const s of [forest(FOREST_MANY), tree(4)]) expect(acc({ ...s, deg: TURN })).toBeLessThan(acc(s) - 0.04)
  })
})

describe("what the experiments draw and read", () => {
  it("the cached curves agree with predicting point by point", () => {
    for (const s of [tree(3), tree(DEEP), forest(7, 5), forest(FOREST_MANY), boost(11), boost(BOOST_MANY, 6), { ...forest(30, 8), deg: 15 }]) {
      const deg = s.deg ?? 0
      for (const which of ["train", "test"] as const) {
        const pts = which === "train" ? trainSet(deg) : testSet(deg)
        const direct = pts.filter((p) => predict(s, p.x1, p.x2) === p.y).length / pts.length
        expect(acc(s, which), JSON.stringify(s)).toBeCloseTo(direct, 12)
      }
    }
  })

  it("the shading is the model at every cell centre", () => {
    for (const s of [tree(2), tree(DEEP), forest(13, 6), boost(9)]) {
      const g = shading(s)
      for (let row = 0; row < GRID; row += 5)
        for (let col = 0; col < GRID; col += 3) {
          const [x1, x2] = cellCentre(row, col)
          const want =
            s.model === "tree"
              ? treeValue(treeAt(), x1, x2, s.depth)
              : s.model === "forest"
                ? forestShare(forestAt(), s.count, s.depth, x1, x2)
                : Math.max(0, Math.min(1, boostScore(boostAt(s.depth), s.count, x1, x2)))
          expect(g[row * GRID + col]).toBeCloseTo(want, 10)
        }
    }
  })

  it("the notes read well at every model, the ends of depth and of the tree count", () => {
    for (const model of ["tree", "forest", "boost"] as const)
      for (const depth of [1, 2, 3, 8, MAX_DEPTH])
        for (const count of [1, 2, 37, FOREST.maxTrees]) {
          const n = ensembleNote({ model, depth, count })
          expect(n.text).not.toMatch(/NaN|undefined|Infinity/)
        }
    for (const model of ["tree", "forest"] as const)
      for (const depth of [1, MAX_DEPTH])
        for (const deg of [0, 5, 45]) expect(rotateNote(model, depth, deg).text).not.toMatch(/NaN|undefined|Infinity|深度 0/)
    expect(ensembleNote(tree(DEEP)).tone).toBe("warn")
    expect(ensembleNote(boost(BOOST_MANY)).tone).toBe("warn")
    expect(rotateNote("forest", DEEP, TURN).tone).toBe("warn")
  })

  it("both experiments render, numbers and all", () => {
    for (const W of [EnsembleLab, RotateLab]) {
      const { container } = render(<W />)
      expect(container.textContent).not.toMatch(/NaN|undefined/)
      expect(container.querySelectorAll("[data-source]")).toHaveLength(1)
      cleanup()
    }
  })

  it("every number the lesson quotes exists and reads cleanly", () => {
    const mdx = readFileSync(path.resolve(__dirname, "../../content/classic/trees.mdx"), "utf8")
    const keys = [...mdx.matchAll(/<TreesNum k="([A-Za-z0-9]+)" \/>/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(20)
    for (const k of keys) expect(treesValue(k)).not.toMatch(/NaN|undefined|Infinity/)
    expect(() => treesValue("nope")).toThrow()
  })

  it("random numbers come from seeded streams: the same data every time", () => {
    expect(makeData(5, 11)).toEqual(makeData(5, 11))
    expect(rng(1).next()).toBe(rng(1).next())
    expect(leafCount(treeAt(), MAX_DEPTH)).toBe(41)
  })
})

describe("numbers the revised text quotes", () => {
  it("a forest does not gain with every tree: 10 → 11 trees dips, 200 is higher; the grown depth is below the slider's cap", () => {
    expect(treesValue("forestFewTest")).toBe("86.2%")
    expect(treesValue("forestNextTest")).toBe("86.0%")
    expect(treesValue("forestManyTest")).toBe("87.3%")
    expect(acc(forest(FOREST_FEW + 1))).toBeLessThan(acc(forest(FOREST_FEW)))
    expect(grownDepth()).toBe(10)
    expect(grownDepth()).toBeLessThan(MAX_DEPTH)
  })

  it("boosting's best test reading over 1–200 trees: depth 3 above depth 8 above depth 1", () => {
    expect([treesValue("boostPeak3"), treesValue("boostPeak8"), treesValue("boostPeak1")]).toEqual(["87.3%", "82.4%", "80.7%"])
  })

  it("the plane keeps a near tie in class 0 and an exact tie in class 1", () => {
    const cases = [
      { setting: forest(200), row: 21, col: 22, share: 0.485, tint: 0.475 },
      { setting: forest(20, 3), row: 8, col: 6, share: 0.5, tint: 0.5 },
    ]
    for (const { setting, row, col, share, tint } of cases) {
      const [x1, x2] = cellCentre(row, col)
      expect(forestShare(forestAt(), setting.count, setting.depth, x1, x2)).toBe(share)
      expect(shading(setting)[row * GRID + col]).toBe(share)
      const { container, unmount } = render(<TreePlane setting={setting} points={[]} label="森林" />)
      const x = sx(x1)
      const y = sy(x2)
      const cell = Array.from(container.querySelectorAll("rect")).find((rect) => {
        const left = Number(rect.getAttribute("x"))
        const top = Number(rect.getAttribute("y"))
        return x >= left && x < left + Number(rect.getAttribute("width"))
          && y >= top && y < top + Number(rect.getAttribute("height"))
      })
      expect(cell?.style.fill).toBe(tintFill(tint))
      unmount()
    }
  })
})
