/** The KV film: its counts are the grid's, and it keeps the lab's ratio off the screen. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE, MODE_LABEL } from "@/widgets/inference/KvCacheLab"
import { LINE } from "@/widgets/inference/kv-cache-core"
import { FILM_NUMBERS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)!
  return "caption" in l && l.caption ? l.caption : l.text
}

describe("KV 缓存 film", () => {
  it("counts the positions the grid draws", () => {
    expect(line("demo")).toContain(LINE)
    expect(line("count")).toContain(`${FILM_NUMBERS.full} 次`)
    expect(line("six2")).toContain(`${FILM_NUMBERS.cached} 次`)
    expect([FILM_NUMBERS.full, FILM_NUMBERS.cached]).toEqual([21, 6])
  })
  it("names the lab as the page does and keeps the prediction off the soundtrack", () => {
    expect(LAB_TITLE).toContain(LINE)
    expect(MODE_LABEL.cached).toBe("只算新的一行")
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/三十一倍|三十倍/)
  })
  it("has a poster inside the film", () => {
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
