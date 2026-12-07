/**
 * classic/unsupervised: the numbers the lesson text, the two experiments and the film quote, against the functions
 * that compute them (kmeans.ts, digits.ts, pca2.ts), the claims the text makes about them, and the experiments pushed
 * to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { DigitsLab, LAB_TITLE as DIGITS_TITLE, mapNote, note as digitsNote } from "./DigitsLab"
import { KMeansLab, LAB_TITLE as KMEANS_TITLE, note as kNote } from "./KMeansLab"
import { BAD_START, GOOD_START, HALF_ANSWER, unsupValue } from "./UnsupNumbers"
import { COMPONENTS, DIGITS, DIMS, FIT_IMAGES, K_MAX, MEAN, PER_DIGIT, SHOWN, TOTAL, TRAIN_RATIO, digitMeans, error, fewestFor, fewestForTrain, kept, project, reconstruct, trainKept } from "./digits"
import { fLoss, pct1 } from "./format"
import { DATA, DATA_KEYS, K_RANGE, START_RANGE, STARTS, assign, bestOfStarts, boundaries, dist2, loss, makeup, run, runKMeans, startCentres, update } from "./kmeans"
import { CLASS_GAP, CLOUD, CLOUD_PCA, CLOUD_SIDE, TWO_CLASSES, TWO_CLASSES_PCA, covariance, lostAcross, meanOf, pca2, shadow, spreadAlong, stretched } from "./pca2"

afterEach(cleanup)

const KS = Array.from({ length: K_RANGE.max - K_RANGE.min + 1 }, (_, i) => K_RANGE.min + i)
const SEEDS = Array.from({ length: STARTS }, (_, i) => START_RANGE.min + i)

describe("the data on the square", () => {
  it("three blobs of 30 points, 120 points of moons, every point inside the square", () => {
    expect(DATA.blobs.points).toHaveLength(90)
    expect(DATA.moons.points).toHaveLength(120)
    expect(unsupValue("blobsN")).toBe("90")
    for (const d of DATA_KEYS) for (const [x, y] of DATA[d].points) expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(4)
  })

  it("the moons interlock: no straight line puts each moon wholly on its own side (180 directions, every point's projection as a cut)", () => {
    const pts = DATA.moons.points
    const t = DATA.moons.truth
    let best = 0
    for (let a = 0; a < 180; a += 1) {
      const u = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      const proj = pts.map((p) => p[0] * u[0] + p[1] * u[1])
      for (const cut of proj) {
        let right = 0
        pts.forEach((_, i) => {
          const side = proj[i] > cut ? 1 : 0
          if (side === t[i]) right++
        })
        best = Math.max(best, right, pts.length - right)
      }
    }
    expect(best).toBeLessThan(pts.length)
  })
})

describe("k-means: the two steps, the loss, where it stops", () => {
  it("a 分组 step gives every point its nearest centre, a 挪中心 step puts every centre at its group's average", () => {
    const pts = DATA.blobs.points
    const c = startCentres(pts, 3, GOOD_START)
    const g = assign(pts, c)
    pts.forEach((p, i) => {
      for (const other of c) expect(dist2(p, c[g[i]])).toBeLessThanOrEqual(dist2(p, other) + 1e-12)
    })
    const m = update(pts, g, c)
    m.forEach((centre, j) => {
      const mine = pts.filter((_, i) => g[i] === j)
      expect(centre[0]).toBeCloseTo(mine.reduce((s, p) => s + p[0], 0) / mine.length, 12)
      expect(centre[1]).toBeCloseTo(mine.reduce((s, p) => s + p[1], 0) / mine.length, 12)
    })
  })

  it("in every run of the experiment the loss never goes up, and every run stops (the last 分组 moves nobody)", () => {
    for (const d of DATA_KEYS)
      for (const k of KS)
        for (const s of SEEDS) {
          const r = run(d, k, s)
          expect(r.converged, `${d} k=${k} start ${s}`).toBe(true)
          const L = r.states.slice(1).map((x) => x.loss!)
          for (let i = 1; i < L.length; i++) expect(L[i], `${d} k=${k} start ${s} step ${i}`).toBeLessThanOrEqual(L[i - 1] + 1e-9)
          expect(r.states[r.states.length - 1].moved).toBe(0)
        }
  })

  it("a point changes group only for a strictly nearer centre, so every change of grouping lowers the loss strictly", () => {
    for (const s of SEEDS) {
      const r = run("blobs", 3, s)
      for (let i = 3; i < r.states.length; i += 2) {
        const a = r.states[i]
        const before = r.states[i - 1]
        if (a.moved > 0) expect(a.loss!).toBeLessThan(before.loss! - 1e-9)
      }
    }
  })

  it("the loss is the sum of squared distances to the centre of each point's group", () => {
    const r = run("blobs", 3, GOOD_START)
    const last = r.states[r.states.length - 1]
    const direct = DATA.blobs.points.reduce((s, p, i) => s + dist2(p, last.centres[last.groups![i]]), 0)
    expect(loss(DATA.blobs.points, last.groups!, last.centres)).toBeCloseTo(direct, 12)
  })

  it("start 1 (the film's run): 677.5 after the first 分组, 54.9 when it stops, four 分组 steps", () => {
    const r = run("blobs", 3, GOOD_START)
    expect(fLoss(r.states[1].loss!)).toBe("677.5")
    expect(fLoss(r.final)).toBe("54.9")
    expect(r.rounds).toBe(4)
    expect(unsupValue("goodFrom")).toBe("677.5")
    expect(unsupValue("goodTo")).toBe("54.9")
    // it ends with one group per blob
    const m = makeup("blobs", r.states[r.states.length - 1].groups!, 3)
    for (const row of m) expect(row.filter((n) => n > 0)).toEqual([30])
  })

  it("start 3 (the text's and the film's other run): one blob cut in two, the other two under one centre, 320.6", () => {
    expect(BAD_START).toBe(3)
    const r = run("blobs", 3, BAD_START)
    expect(fLoss(r.final)).toBe("320.6")
    expect(unsupValue("badLoss")).toBe("320.6")
    const m = makeup("blobs", r.states[r.states.length - 1].groups!, 3)
    const merged = m.filter((row) => row.filter((n) => n > 0).length === 2)
    expect(merged).toHaveLength(1)
    expect(merged[0].filter((n) => n > 0)).toEqual([30, 30])
    const cut = [0, 1, 2].filter((c) => m.filter((row) => row[c] > 0).length === 2)
    expect(cut).toHaveLength(1)
  })

  it("k = 3: every start but 3 stops at 54.9 (「别的起点都停在」)", () => {
    const { runs, best } = bestOfStarts("blobs", 3)
    expect(fLoss(best.final)).toBe("54.9")
    for (const r of runs) {
      if (r.start === BAD_START) expect(r.final).toBeGreaterThan(best.final + 100)
      else expect(fLoss(r.final)).toBe("54.9")
    }
  })

  it("the lowest of the ten starts falls with every k on both data sets; the blobs' row and its elbow", () => {
    for (const d of DATA_KEYS) {
      const best = KS.map((k) => bestOfStarts(d, k).best.final)
      for (let i = 1; i < best.length; i++) expect(best[i], `${d} k=${i + 1}`).toBeLessThan(best[i - 1])
    }
    const b = KS.map((k) => bestOfStarts("blobs", k).best.final)
    expect(unsupValue("bestRow")).toBe("639.9、328.4、54.9、46.4、38.5、34.1")
    expect(unsupValue("best3")).toBe("54.9")
    expect(unsupValue("best6")).toBe("34.1")
    // 「到 k = 3 为止，每加一个中心降几百；再往后，每次只降几」
    expect(b[0] - b[1]).toBeGreaterThan(100)
    expect(b[1] - b[2]).toBeGreaterThan(100)
    for (let i = 3; i < b.length; i++) expect(b[i - 1] - b[i]).toBeLessThan(10)
  })

  it("every point its own centre: the loss is 0", () => {
    const pts = DATA.blobs.points
    const own = pts.map((_, i) => i)
    expect(loss(pts, own, pts)).toBe(0)
    expect(new Set(pts.map((p) => `${p[0]},${p[1]}`)).size).toBe(pts.length)
  })

  it("two moons, k = 2: from every start each group holds at least 11 points of the other moon (the guess)", () => {
    for (const s of SEEDS) {
      const r = run("moons", 2, s)
      const m = makeup("moons", r.states[r.states.length - 1].groups!, 2)
      for (const row of m) expect(Math.min(...row), `start ${s}`).toBeGreaterThanOrEqual(11)
    }
    expect(unsupValue("moonsMixMin")).toBe("11")
  })

  it("the boundary between two centres is their perpendicular bisector: equally far from both, square to the join", () => {
    for (const s of SEEDS) {
      const c = run("blobs", 3, s).states[1].centres
      for (const e of boundaries(c)) {
        for (const p of e.seg) expect(dist2(p, c[e.a])).toBeCloseTo(dist2(p, c[e.b]), 9)
        const d = [e.seg[1][0] - e.seg[0][0], e.seg[1][1] - e.seg[0][1]]
        const j = [c[e.b][0] - c[e.a][0], c[e.b][1] - c[e.a][1]]
        expect(Math.abs(d[0] * j[0] + d[1] * j[1])).toBeLessThan(1e-9)
      }
    }
  })

  it("runKMeans is deterministic: the same start gives the same run", () => {
    const a = runKMeans(DATA.blobs.points, 4, 7)
    const b = runKMeans(DATA.blobs.points, 4, 7)
    expect(a.states.map((s) => s.loss)).toEqual(b.states.map((s) => s.loss))
  })

  it("the notes say what the numbers say", () => {
    const good = run("blobs", 3, GOOD_START)
    expect(kNote("blobs", good, good.states.length - 1).text).toContain("54.9")
    expect(kNote("blobs", good, good.states.length - 1).text).toContain("十个起点里最低")
    const bad = run("blobs", 3, BAD_START)
    const n = kNote("blobs", bad, bad.states.length - 1)
    expect(n.tone).toBe("warn")
    expect(n.text).toContain("320.6")
    expect(n.text).toContain("54.9")
    expect(kNote("blobs", good, 0).text).toContain("还没有分组")
    expect(kNote("blobs", good, 2).text).toContain("677.5")
    for (const d of DATA_KEYS)
      for (const k of KS)
        for (const s of SEEDS) {
          const r = run(d, k, s)
          for (let i = 0; i < r.states.length; i++) expect(kNote(d, r, i).text).not.toMatch(/NaN|undefined|Infinity/)
        }
  })
})

describe("the digits and their principal components", () => {
  it("200 test images, 20 of each digit, 784 numbers each; 50 components fitted on 60 000 training images", () => {
    expect(DIGITS).toHaveLength(200)
    expect(PER_DIGIT).toBe(20)
    for (let d = 0; d < 10; d++) expect(DIGITS.filter((x) => x.label === d)).toHaveLength(20)
    expect(DIMS).toBe(784)
    expect(MEAN).toHaveLength(784)
    expect(K_MAX).toBe(50)
    expect(COMPONENTS).toHaveLength(50)
    expect(FIT_IMAGES).toBe(60000)
    for (const d of DIGITS) for (const v of d.pixels) expect(v >= 0 && v <= 1).toBe(true)
  })

  it("the components are unit length and square to each other (to the file's int16 rounding)", () => {
    for (let a = 0; a < 10; a++)
      for (let b = a; b < 10; b++) {
        let s = 0
        for (let i = 0; i < DIMS; i++) s += COMPONENTS[a][i] * COMPONENTS[b][i]
        expect(s).toBeCloseTo(a === b ? 1 : 0, 3)
      }
  })

  it("the components come in order of variance: on the training images each share is no bigger than the last", () => {
    expect(TRAIN_RATIO).toHaveLength(784)
    for (let i = 1; i < TRAIN_RATIO.length; i++) expect(TRAIN_RATIO[i]).toBeLessThanOrEqual(TRAIN_RATIO[i - 1] + 1e-12)
    expect(TRAIN_RATIO.reduce((s, r) => s + r, 0)).toBeCloseTo(1, 5)
  })

  it("on these 200 images: 2 directions keep 15.7%, half needs 12, 50 keep 81.7%", () => {
    expect(pct1(kept(2))).toBe("15.7%")
    expect(fewestFor(0.5)).toBe(12)
    expect(HALF_ANSWER).toBe(12)
    expect(kept(11)).toBeLessThan(0.5)
    expect(pct1(kept(K_MAX))).toBe("81.7%")
    expect(unsupValue("kept2")).toBe("15.7%")
    expect(unsupValue("half")).toBe("12")
    expect(unsupValue("kept5")).toBe("31.2%")
    expect(unsupValue("kept20")).toBe("63.2%")
    expect(unsupValue("evenHalf")).toBe("392")
    for (let k = 2; k <= K_MAX; k++) expect(kept(k)).toBeGreaterThan(kept(k - 1))
  })

  it("on the training images (the Deeper): 2 directions 16.8%, half at 11, 90% at 87", () => {
    expect(pct1(trainKept(2))).toBe("16.8%")
    expect(fewestForTrain(0.5)).toBe(11)
    expect(fewestForTrain(0.9)).toBe(87)
    expect(unsupValue("trainKept2")).toBe("16.8%")
    expect(unsupValue("halfTrain")).toBe("11")
    expect(unsupValue("ninetyTrain")).toBe("87")
  })

  it("the variance thrown away is exactly the rebuilding error, squared and summed (Pythagoras)", () => {
    for (const k of [1, 2, 5, 12, 20, 50]) {
      const err = DIGITS.reduce((s, d) => s + error(d, k), 0)
      expect(err / TOTAL).toBeCloseTo(1 - kept(k), 3)
    }
  })

  it("more directions, a closer rebuild: every shown digit's error falls as k grows", () => {
    for (const d of SHOWN) {
      let last = Infinity
      for (const k of [1, 2, 5, 12, 20, 50]) {
        const e = error(d, k)
        expect(e).toBeLessThan(last)
        last = e
      }
    }
  })

  it("an image's coordinates are the dot products of (image − mean) with the components, and rebuild from them", () => {
    const d = DIGITS[0]
    const c = project(d.pixels, 3)
    for (let j = 0; j < 3; j++) expect(c[j]).toBeCloseTo(d.coords[j], 12)
    const full = reconstruct(d.coords, K_MAX)
    expect(full).toHaveLength(784)
    for (const v of full) expect(Number.isFinite(v)).toBe(true)
  })

  it("on the first number alone, every 0 lies on one side of every 1 (「零在一头，一在另一头」); the rest sit between", () => {
    const zeros = DIGITS.filter((d) => d.label === 0).map((d) => d.coords[0])
    const ones = DIGITS.filter((d) => d.label === 1).map((d) => d.coords[0])
    expect(Math.min(...zeros)).toBeGreaterThan(Math.max(...ones))
    const means = digitMeans()
    const z = means[0].c1
    const o = means[1].c1
    for (const m of means.slice(2)) {
      expect(m.c1).toBeLessThan(z)
      expect(m.c1).toBeGreaterThan(o)
    }
  })
})

describe("PCA on the plane (the film's cloud)", () => {
  it("the first component keeps about 94% of the cloud's variance, at about 27°", () => {
    expect(Math.round(CLOUD_PCA.share * 100)).toBe(94)
    expect(unsupValue("cloudShare")).toBe("94%")
    expect(CLOUD_PCA.deg).toBeGreaterThan(20)
    expect(CLOUD_PCA.deg).toBeLessThan(35)
  })

  it("for every angle the shadows' variance plus what is thrown away is the same total; the variance peaks at the first component", () => {
    let bestDeg = 0
    let best = -Infinity
    for (let a = -90; a < 90; a += 0.1) {
      const v = spreadAlong(CLOUD, a)
      expect(v + lostAcross(CLOUD, a)).toBeCloseTo(CLOUD_PCA.total, 9)
      if (v > best) {
        best = v
        bestDeg = a
      }
    }
    expect(Math.abs(bestDeg - CLOUD_PCA.deg)).toBeLessThan(0.11)
    expect(spreadAlong(CLOUD, CLOUD_PCA.deg)).toBeCloseTo(CLOUD_PCA.l1, 9)
    expect(lostAcross(CLOUD, CLOUD_PCA.deg)).toBeCloseTo(CLOUD_PCA.l2, 9)
  })

  it("the covariance and the closed form agree with the eigen-equation Σu = λu", () => {
    const { sxx, sxy, syy } = covariance(CLOUD)
    const u = [Math.cos((CLOUD_PCA.deg * Math.PI) / 180), Math.sin((CLOUD_PCA.deg * Math.PI) / 180)]
    expect(sxx * u[0] + sxy * u[1]).toBeCloseTo(CLOUD_PCA.l1 * u[0], 9)
    expect(sxy * u[0] + syy * u[1]).toBeCloseTo(CLOUD_PCA.l1 * u[1], 9)
  })

  it("one coordinate times ten: the first component swings to within 3° of that axis and keeps over 99.8%", () => {
    const s = pca2(stretched(CLOUD, 10))
    expect(Math.abs(s.deg)).toBeLessThan(3)
    expect(s.share).toBeGreaterThan(0.998)
  })

  it("the two made-up classes: apart across the first component, all mixed up along it", () => {
    expect(TWO_CLASSES).toHaveLength(CLOUD.length)
    expect(Math.abs(TWO_CLASSES_PCA.deg - CLOUD_PCA.deg)).toBeLessThan(3)
    const m = meanOf(TWO_CLASSES)
    const across = TWO_CLASSES.map((p) => shadow(p, m, TWO_CLASSES_PCA.deg + 90))
    const along = TWO_CLASSES.map((p) => shadow(p, m, TWO_CLASSES_PCA.deg))
    const a1 = across.filter((_, i) => CLOUD_SIDE[i] === 1)
    const a0 = across.filter((_, i) => CLOUD_SIDE[i] === 0)
    expect(Math.min(...a1)).toBeGreaterThan(Math.max(...a0))
    expect(Math.min(...a1) - Math.max(...a0)).toBeGreaterThan(CLASS_GAP)
    const l1 = along.filter((_, i) => CLOUD_SIDE[i] === 1)
    const l0 = along.filter((_, i) => CLOUD_SIDE[i] === 0)
    // along the first component each class spans most of the other's range
    expect(Math.min(...l1)).toBeLessThan(Math.max(...l0))
    expect(Math.min(...l0)).toBeLessThan(Math.max(...l1))
    expect(TWO_CLASSES_PCA.share).toBeGreaterThan(0.8)
  })
})

describe("the experiments, pushed to every corner", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: number) => fireEvent.change(el, { target: { value: String(v) } })

  it("k-means: titles, every data set, k and start at both ends, the step slider at both ends, no NaN", () => {
    const { container } = render(<KMeansLab />)
    expect(container.textContent).toContain(KMEANS_TITLE)
    expect(container.textContent).toContain("54.9")
    for (const label of ["三团", "两条月牙"]) {
      fireEvent.click(screen.getByRole("radio", { name: label }))
      for (const kv of [K_RANGE.min, K_RANGE.max]) {
        push(sliders()[0], kv)
        for (const sv of [START_RANGE.min, START_RANGE.max]) {
          push(sliders()[1], sv)
          const step = sliders()[2]
          for (const v of [Number(step.min), Number(step.max)]) {
            push(step, v)
            expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
          }
        }
      }
    }
  })

  it("the digits: the slider at both ends and every digit lit, no NaN; the readouts are the numbers the text quotes", () => {
    const { container } = render(<DigitsLab />)
    expect(container.textContent).toContain(DIGITS_TITLE)
    expect(container.textContent).toContain("15.7%")
    const [k, lit] = sliders()
    for (const v of [1, K_MAX]) {
      push(k, v)
      expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    }
    expect(container.textContent).toContain(pct1(kept(K_MAX)))
    for (const v of [-1, 0, 1, 9]) {
      push(lit, v)
      expect(container.innerHTML).not.toMatch(/NaN|undefined/)
    }
    expect(container.textContent).toContain("亮着的是 20 张「9」")
    expect(digitsNote(2)).toContain("15.7%")
    expect(mapNote(0)).toContain("没用到")
  })
})

describe("the guess before the digits", () => {
  it("12 directions, as the page's slider shows it", () => {
    expect(unsupValue("dims")).toBe("784")
    expect(unsupValue("nDigits")).toBe("200")
    expect(unsupValue("fitImages")).toBe("60,000")
  })
})

