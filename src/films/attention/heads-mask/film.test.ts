/** attention/heads-mask's film: the numbers it says and draws are the model's, and the case is not given away. */
import { describe, expect, it } from "vitest"
import { HEADS_MASK_NUMBERS as N } from "@/widgets/attention/heads-mask-numbers"
import script from "./film.json"

const caption = (id: string) => {
  const l = script.lines.find((x) => x.id === id)!
  return ("caption" in l && l.caption ? l.caption : l.text) as string
}
const chars = ["↵", ..."床前看月光，疑是地上霜。"]

describe("多头与因果掩码 film", () => {
  it("2 layers of 4 heads, 64 numbers cut into 4 × 16", () => {
    expect([N.nLayer, N.nHead, N.width, N.headWidth]).toEqual([2, 4, 64, 16])
    expect(caption("wide")).toContain("64 个数")
    expect(caption("cut")).toContain("16 个")
    expect(caption("eight")).toContain("8 张")
  })

  it("one layer's attention parameters, and one wide head has as many", () => {
    expect(caption("params")).toContain(String(N.attentionParams))
    expect(N.modelParams).toBe(N.modelParamsOneHead)
  })

  it("the two rows of chapter 1 put their largest weight on the previous character and on the comma", () => {
    const at = chars.indexOf("霜")
    const argmax = (row: readonly number[]) => row.indexOf(Math.max(...row))
    expect(chars[argmax(N.maps[0][0][at])]).toBe("上")
    expect(chars[argmax(N.maps[1][0][at])]).toBe("，")
  })

  it("the weights drawn under the mask are zero above the diagonal and sum to 1 in every row", () => {
    N.weights.forEach((row, t) => {
      expect(row.slice(t + 1).every((w) => w === 0)).toBe(true)
      expect(row.reduce<number>((a, b) => a + b, 0)).toBeCloseTo(1, 2)
    })
  })

  it("nothing about what the case or the switches will show", () => {
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/损失低得|抄|过拟合|不会变|不变化/)
  })
})
