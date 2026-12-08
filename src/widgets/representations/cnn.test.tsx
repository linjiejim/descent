/**
 * representations/cnn: the numbers the lesson text, the two experiments and the film quote, against the functions that
 * compute them (cnn.ts, shifting.ts), and the experiments pushed to every corner of their controls.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { KernelLab, note as kernelNote, startWindow } from "./KernelLab"
import { ShiftLab, START, note as shiftNote } from "./ShiftLab"
import { cnnValue } from "./CnnNumbers"
import {
  COUNTS,
  HAND_KERNELS,
  PIXELS,
  POOLED,
  SIZE,
  applyAt,
  comma,
  convolve,
  denseWeights,
  maxPool,
  nextCell,
  patchAt,
  receptiveField,
  sharedWeights,
  shift,
  strongest,
  unsharedWeights,
} from "./cnn"
import { DIGITS, LEARNED, NET, digitOf } from "./data"
import { CHOICES, DEFAULT_DIGIT, DEFAULT_KERNEL, choice, kernelOf } from "./kernels"
import { MAX_SHIFT, pooledMismatch, shiftReport } from "./shifting"

afterEach(cleanup)

describe("counting weights: 28 × 28 in, 28 × 28 out", () => {
  it("614,656 when every output looks at every pixel, 7,056 with a window but no sharing, 9 with sharing", () => {
    expect(SIZE).toBe(28)
    expect(PIXELS).toBe(784)
    expect(COUNTS.dense).toBe(784 * 784)
    expect(COUNTS.dense).toBe(614656)
    expect(COUNTS.unshared).toBe(7056)
    expect(COUNTS.shared).toBe(9)
    expect(cnnValue("dense")).toBe("614,656")
    expect(cnnValue("unshared")).toBe("7,056")
    expect(cnnValue("shared")).toBe("9")
    expect(comma(1234567)).toBe("1,234,567")
  })
  it("the quiz's 100 × 100 picture: 9, 90,000, 100,000,000", () => {
    expect(sharedWeights()).toBe(9)
    expect(unsharedWeights(100 * 100)).toBe(90000)
    expect(denseWeights(100 * 100, 100 * 100)).toBe(1e8)
    expect(cnnValue("bigShared")).toBe("9")
    expect(cnnValue("bigUnshared")).toBe("90,000")
    expect(cnnValue("bigDense")).toBe("100,000,000")
  })
  it("stacking 3 × 3 layers: 5 then 7", () => {
    expect(receptiveField(1)).toBe(3)
    expect(receptiveField(2)).toBe(5)
    expect(receptiveField(3)).toBe(7)
    expect(cnnValue("rf2")).toBe("5")
    expect(cnnValue("rf3")).toBe("7")
  })
})

describe("the data", () => {
  it("ten digits, one of each, 28 × 28 values in 0…1, ink at least 4 pixels from every edge", () => {
    expect(DIGITS.map((d) => d.label)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    for (const d of DIGITS) {
      expect(d.img.length).toBe(PIXELS)
      for (const v of d.img) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
      const ink = d.img.map((v, i) => [v, Math.floor(i / SIZE), i % SIZE] as const).filter(([v]) => v > 0)
      for (const [, r, c] of ink) {
        expect(r).toBeGreaterThanOrEqual(4)
        expect(r).toBeLessThanOrEqual(23)
        expect(c).toBeGreaterThanOrEqual(4)
        expect(c).toBeLessThanOrEqual(23)
      }
    }
  })
  it("eight learned kernels of nine numbers; the network is the size and accuracy the text says", () => {
    expect(LEARNED.length).toBe(8)
    for (const k of LEARNED) {
      expect(k.weights.length).toBe(9)
      for (const w of k.weights) expect(Number.isFinite(w)).toBe(true)
    }
    // conv 8 × (9 + 1) = 80; linear 1568 × 10 + 10 = 15,690
    expect(NET.convParams).toBe(8 * 10)
    expect(NET.params).toBe(8 * 10 + 8 * 14 * 14 * 10 + 10)
    expect(cnnValue("netParams")).toBe("15,770")
    expect(cnnValue("netConv")).toBe("80")
    expect(cnnValue("netAcc")).toBe("96.12%")
    expect(NET.testImages).toBe(10000)
    expect(NET.trainImages).toBe(20000)
    expect(cnnValue("netTrain")).toBe("20,000")
    expect(cnnValue("netTest")).toBe("10,000")
  })
})

describe("the arithmetic", () => {
  const img = digitOf(DEFAULT_DIGIT).img
  it("one position by hand: nine products, their sum, the same as the whole map's cell", () => {
    const k = kernelOf("vertical", [])
    const s = strongest(convolve(img, k))
    const here = applyAt(img, k, s.r, s.c)
    expect(here.patch).toEqual(patchAt(img, s.r, s.c))
    here.products.forEach((p, i) => expect(p).toBeCloseTo(here.patch[i] * k[i], 12))
    expect(here.sum).toBeCloseTo(here.products.reduce((a, b) => a + b, 0), 12)
    expect(convolve(img, k)[s.r * SIZE + s.c]).toBeCloseTo(here.sum, 12)
    // the strongest response is a left edge: dark on the left of the window, ink on the right
    expect(here.sum).toBeGreaterThan(1)
  })
  it("the 「原样」 kernel copies the picture; 「模糊」 keeps a patch's average", () => {
    const copy = convolve(img, HAND_KERNELS.find((h) => h.id === "copy")!.weights)
    copy.forEach((v, i) => expect(v).toBeCloseTo(img[i], 12))
    const blur = convolve(img, HAND_KERNELS.find((h) => h.id === "blur")!.weights)
    const p = patchAt(img, 14, 14)
    expect(blur[14 * SIZE + 14]).toBeCloseTo(p.reduce((a, b) => a + b, 0) / 9, 12)
  })
  it("empty paper gives 0 under any kernel; the border window sees zeros outside", () => {
    const blank = new Array(PIXELS).fill(0)
    for (const c of CHOICES) convolve(blank, c.weights).forEach((v) => expect(v).toBe(0))
    expect(patchAt(img, 0, 0).slice(0, 4)).toEqual([0, 0, 0, 0])
  })
  it("2 × 2 max pooling: 28 × 28 to 14 × 14, each cell the biggest of its block", () => {
    const m = convolve(img, kernelOf("vertical", []))
    const p = maxPool(m)
    expect(p.length).toBe(POOLED * POOLED)
    expect(p[3 * POOLED + 4]).toBe(Math.max(m[6 * SIZE + 8], m[6 * SIZE + 9], m[7 * SIZE + 8], m[7 * SIZE + 9]))
  })
  it("a hand-made kernel's cells cycle −1, 0, 1, 2, −2 and back; a learned weight rounds first", () => {
    expect([-1, 0, 1, 2, -2].map(nextCell)).toEqual([0, 1, 2, -2, -1])
    expect(nextCell(0.4)).toBe(1)
    expect(nextCell(-0.3)).toBe(1)
  })
})

describe("the feature map follows the picture (the lesson's claim, to the last digit)", () => {
  it("every digit, every kernel the page offers, shifted up to 3 pixels: moved back, the same map", () => {
    let worst = 0
    for (const d of DIGITS)
      for (const c of CHOICES)
        for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx++)
          for (const dy of [-MAX_SHIFT, 0, MAX_SHIFT]) {
            const r = shiftReport(d.img, c.weights, dx, dy)
            worst = Math.max(worst, r.mapGap)
            // the biggest response keeps its size and moves with the picture
            expect(r.best.value).toBeCloseTo(r.bestBase.value, 12)
          }
    expect(worst).toBeLessThan(1e-12)
    expect(cnnValue("mapGap")).toBe("0.000")
  }, 60000)
  it("the strongest response moves exactly as far as the picture", () => {
    const img = digitOf(DEFAULT_DIGIT).img
    const k = choice(DEFAULT_KERNEL)!.weights
    const r = shiftReport(img, k, 3, -2)
    // (a tie for the strongest could pick another cell, so compare the value at the moved cell)
    const base = convolve(img, k)
    expect(r.map[(r.bestBase.r - 2) * SIZE + r.bestBase.c + 3]).toBeCloseTo(base[r.bestBase.r * SIZE + r.bestBase.c], 12)
  })
  it("pixels change a lot: 103 of 784 cells for the 7 moved one pixel", () => {
    const r = shiftReport(digitOf(DEFAULT_DIGIT).img, choice(DEFAULT_KERNEL)!.weights, 1, 0)
    expect(r.changedPixels).toBe(103)
    expect(cnnValue("oneChanged")).toBe("103")
    expect(shift(digitOf(DEFAULT_DIGIT).img, 0, 0)).toEqual([...digitOf(DEFAULT_DIGIT).img])
  })
})

describe("pooling: only a whole block's shift keeps the map", () => {
  it("every digit and kernel: an even shift gives exactly the old pooled map moved by half; an odd one never does", () => {
    let maxEven = 0
    let minOdd = Infinity
    for (const d of DIGITS)
      for (const c of CHOICES)
        for (const [dx, dy] of [
          [2, 0],
          [-2, 2],
          [0, -2],
          [1, 0],
          [-1, 0],
          [3, 0],
          [0, 1],
          [-3, 3],
          [2, 1],
        ] as const) {
          const r = shiftReport(d.img, c.weights, dx, dy)
          if (r.aligned) maxEven = Math.max(maxEven, r.pooledGap ?? Infinity)
          else minOdd = Math.min(minOdd, pooledMismatch(r))
        }
    expect(maxEven).toBeLessThan(1e-12)
    expect(minOdd).toBeGreaterThan(0.1)
  }, 60000)
  it("the Predict's numbers: the 7 moved right by 1 and by 2, with the 「竖的边」 kernel", () => {
    const img = digitOf(DEFAULT_DIGIT).img
    const k = choice(DEFAULT_KERNEL)!.weights
    const one = shiftReport(img, k, 1, 0)
    const two = shiftReport(img, k, 2, 0)
    expect(one.aligned).toBe(false)
    expect(pooledMismatch(one)).toBeGreaterThan(1)
    expect(cnnValue("oneMismatch")).toBe(pooledMismatch(one).toFixed(3))
    expect(two.pooledGap).toBeLessThan(1e-12)
    expect(cnnValue("twoGap")).toBe("0.000")
    expect(cnnValue("maxResp")).toBe(one.bestBase.value.toFixed(2))
    // "the best response is under 3" would be a different claim: the page prints the number
    expect(one.bestBase.value).toBeLessThan(3)
  })
})

describe("the experiments' words and controls", () => {
  const sliders = () => screen.getAllByRole("slider") as HTMLInputElement[]
  const push = (el: HTMLInputElement, v: string) => fireEvent.change(el, { target: { value: v } })

  it("核在图上滑一遍 opens on the strongest response of the 7 and the 「竖的边」 kernel", () => {
    const [r, c] = startWindow()
    const s = strongest(convolve(digitOf(DEFAULT_DIGIT).img, kernelOf(DEFAULT_KERNEL, [])))
    expect([r, c]).toEqual([s.r, s.c])
    const { container } = render(<KernelLab />)
    expect(container.textContent).toContain(`第 ${r + 1} 行第 ${c + 1} 列`)
    expect(container.textContent).toContain("9 个")
  })

  it("核在图上滑一遍: both window sliders to both ends, on the empty corner and back", () => {
    const { container } = render(<KernelLab />)
    for (const s of sliders())
      for (const v of [s.min, s.max, "14"]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
    // top-left corner of a digit's picture is paper
    for (const s of sliders()) push(s, "1")
    expect(container.textContent).toContain("一点笔画也没有")
  })

  it("核在图上滑一遍: clicking a kernel cell makes it the reader's own kernel and changes the sum", () => {
    const { container } = render(<KernelLab />)
    const before = container.textContent
    const cell = screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.startsWith("核的第 1 行第 1 列")) as HTMLElement
    fireEvent.click(cell)
    fireEvent.click(cell)
    expect(container.textContent).not.toBe(before)
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
  })

  it("核在图上滑一遍: the notes read right for every kernel, digit and window", () => {
    for (const d of DIGITS)
      for (const c of CHOICES)
        for (const [r, col] of [
          [0, 0],
          [13, 13],
          [27, 27],
          [8, 20],
        ]) {
          const here = applyAt(d.img, c.weights, r, col)
          expect(kernelNote(here.patch, here.sum, c.weights).text).not.toMatch(/NaN|undefined|Infinity/)
        }
    expect(kernelNote(new Array(9).fill(0.5), 0, new Array(9).fill(0)).tone).toBe("warn")
  })

  it("核在图上滑一遍: the note says only what the nine products show", () => {
    const orig = choice("copy")!.weights
    // one faint pixel (5/255) is not an empty window
    const faint = [0, 0, 0, 0, 0, 0, 0, 0, 5 / 255]
    expect(kernelNote(faint, 0, orig).text).not.toContain("一点笔画也没有")
    // ink under a zero weight only: all products 0, but no "cancelling"
    const t = kernelNote([0, 0, 0, 0, 0, 0, 0, 0, 11 / 255], 0, orig).text
    expect(t).not.toContain("抵消")
    // a positive sum compares positive products with the negative ones, not "亮的地方落在正数格子上"
    const k = choice("vertical")!.weights
    const p = [0, 0, 1, 0, 0, 1, 0, 0, 1]
    expect(kernelNote(p, 3, k).text).toContain("正乘积的和")
  })

  it("把图挪一挪: opens two pixels right, where the pooled map matches; one pixel does not", () => {
    expect(START).toEqual({ dx: 2, dy: 0 })
    const { container } = render(<ShiftLab />)
    expect(container.textContent).toContain("右 2 格")
    const [dx] = sliders()
    push(dx, "1")
    expect(container.textContent).toContain("不是池化块宽（2 格）的整数倍")
    push(dx, "0")
    expect(container.textContent).toContain("图没挪")
  })

  it("把图挪一挪: both sliders to both ends", () => {
    const { container } = render(<ShiftLab />)
    for (const s of sliders())
      for (const v of [s.min, s.max, "0"]) {
        push(s, v)
        expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
      }
  })

  it("把图挪一挪: the note reads right for every shift", () => {
    const img = digitOf(DEFAULT_DIGIT).img
    for (const c of CHOICES.slice(0, 6))
      for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx++)
        for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy++) expect(shiftNote(shiftReport(img, c.weights, dx, dy)).text).not.toMatch(/NaN|undefined|Infinity/)
  })
})
