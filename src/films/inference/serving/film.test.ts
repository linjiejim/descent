/** The serving film's little schedule is the lab's scheduler's, and it names the lab as the page does. */
import { describe, expect, it } from "vitest"
import { LAB_TITLE, POLICY_LABEL } from "@/widgets/inference/ServingLab"
import { FILM_NUMBERS, FILM_QUEUE, film } from "./Film"
import script from "./film.json"

describe("从权重到服务 film", () => {
  it("shows a queue on which continuous batching finishes earlier", () => {
    expect(FILM_QUEUE.map((q) => q.len)).toEqual([6, 2, 2, 2])
    expect(FILM_NUMBERS.contEnd).toBeLessThan(FILM_NUMBERS.staticEnd)
  })
  it("names the lab as the page does and keeps the lab's scores off the soundtrack", () => {
    expect([LAB_TITLE, POLICY_LABEL.continuous]).toEqual(["你来排班", "连续批"])
    expect(script.lines.map((l) => l.text).join("")).not.toMatch(/三十三|五十点|八百/)
    expect(film.poster).toBeGreaterThan(0)
    expect(film.poster).toBeLessThan(film.timing.duration)
  })
})
