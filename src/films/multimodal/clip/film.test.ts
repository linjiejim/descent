/** multimodal/clip's film shows what the trained model computes, on pictures the experiment does not start with. */
import { describe, expect, it } from "vitest"
import { matrix, round } from "@/widgets/multimodal/clip-model"
import { caption } from "@/widgets/multimodal/shapes-set"

describe("对齐图文 film", () => {
  it("its 4×4 grid: each picture's own caption wins", () => {
    const four = round(3).pictures.slice(0, 4)
    expect(matrix(four, four.map(caption), 32).pick).toEqual([0, 1, 2, 3])
  })
  it("is another round than the one the experiment deals first", () => {
    expect(round(3).captions).not.toEqual(round(0).captions)
  })
})
