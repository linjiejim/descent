/** multimodal/video-world's film draws two paths that start together and part, as it says. */
import { describe, expect, it } from "vitest"
import { FILE, gap, imagine, randomStart, simulate } from "@/widgets/multimodal/video-model"

describe("视频与世界模型 film", () => {
  it("its two paths agree at first and part later", () => {
    const s = randomStart(4242, FILE.speed)
    const a = simulate(s, 70)
    const b = imagine(s, 70)
    expect(gap(a[3], b[3])).toBeLessThan(0.01)
    expect(gap(a[69], b[69])).toBeGreaterThan(0.1)
  })
})
