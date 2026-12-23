/** multimodal/clip's film shows what the trained model computes, on pictures the experiment does not start with. */
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { film } from "./Film"
import { describe, expect, it } from "vitest"
import { matches, matrix, round } from "@/widgets/multimodal/clip-model"
import { caption } from "@/widgets/multimodal/shapes-set"

describe("对齐图文 film", () => {
  it("its 4×4 grid: each picture's own caption wins", () => {
    const four = round(3).pictures.slice(0, 4)
    expect(matrix(four, four.map(caption), 32).pick).toEqual([0, 1, 2, 3])
  })
  it("fades the actual scores in without interpolating their values", () => {
    const b = film.timing.beats
    const frame = renderToStaticMarkup(createElement(film.Stage, { t: b.down + 0.5, b, still: false }))
    const four = round(3).pictures.slice(0, 4)
    const values = matrix(four, four.map(caption), 32).cos.flat().map((v) => v.toFixed(2))
    expect(Array.from(frame.matchAll(/>(-?\d+\.\d{2})</g), (m) => m[1])).toEqual(values)
  })
  it("frames the shuffled matches in the recap and uses measured cosines", () => {
    const { pictures, captions } = round(3)
    const m = matrix(pictures, captions, 32)
    expect(matches(pictures, captions)).toEqual([0, 4, 3, 5, 2, 1])
    expect(m.pick).toEqual(matches(pictures, captions))
    expect(m.cos[0][0]).toBeCloseTo(0.99089148, 6)
  })
  it("is another round than the one the experiment deals first", () => {
    expect(round(3).captions).not.toEqual(round(0).captions)
  })
})
