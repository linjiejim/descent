/** multimodal/vlm's film shows the model's own answer and table shapes. */
import { describe, expect, it } from "vitest"
import { PICTURES, answer, look, read } from "@/widgets/multimodal/vlm-model"
import { countWord } from "@/widgets/multimodal/shapes-set"

describe("多模态大模型 film", () => {
  it("answer and shapes of the picture it shows", () => {
    const seen = look(PICTURES[0])
    expect(answer(seen, "几个？").text).toBe(`${countWord(PICTURES[0].count)}。`)
    expect([seen.patches.length, seen.patches[0].length, seen.features[0].length, seen.projected[0].length, read(seen, "几个？").input.length]).toEqual([16, 108, 32, 48, 19])
  })
})
