import { describe, expect, it } from "vitest"
import { LAB_TITLE } from "@/widgets/diffusion/LatentStations"
import { LATENT, PIXELS, SD, conditionVector, sdRatio } from "@/widgets/diffusion/latent-core"
import { classify, decodeLatent } from "@/widgets/diffusion/mnist-core"
import { DIGIT, PREVIEW, RUN } from "./Film"
import script from "./film.json"

const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("文生图系统 film", () => {
  it("says the sizes of the small system and of the real one", () => {
    expect(all).toContain(`${PIXELS} 个像素压成 ${LATENT} 个数`)
    expect(Math.floor((SD.image[0] * SD.image[1] * SD.image[2]) / 10000)).toBe(78)
    expect(all).toContain("78 万")
  })

  it("the preview is the first 48 entries of the digit condition", () => {
    expect(PREVIEW).toEqual(conditionVector(DIGIT).slice(0, 48))
  })

  it("the digit it draws reads as the one asked for", () => {
    const p = classify(decodeLatent(RUN.frames[RUN.frames.length - 1]))
    expect(p.indexOf(Math.max(...p))).toBe(DIGIT)
  })

  it("names the experiment as the page does and keeps the guess off the soundtrack", () => {
    expect(LAB_TITLE).toContain("一站")
    expect(all).not.toContain(`${sdRatio()} 倍`)
    expect(all).not.toContain("四十八")
  })
})
