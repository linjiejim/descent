/** The scheduler's invariants, and the numbers the lesson quotes. */
import { describe, expect, it } from "vitest"
import { MAX_BATCH, finished, makeQueue, metrics, nextArrival, runBatch, runContinuous, runStatic, startStatic, waitMore, waiting, type Served } from "./serving-core"
import { TEXT_NUMBERS } from "./ServingNum"

const check = (reqs: ReturnType<typeof makeQueue>, s: Served, max = MAX_BATCH) => {
  reqs.forEach((q) => {
    expect(s.first[q.id]).toBeGreaterThan(q.arrive)
    expect(s.back[q.id]).toBeGreaterThanOrEqual(s.first[q.id])
  })
  expect(s.spans).toHaveLength(reqs.length)
  // no place holds two requests at once
  for (const a of s.spans)
    for (const b of s.spans) if (a !== b && a.place === b.place) expect(a.start >= b.end || b.start >= a.end).toBe(true)
  expect(Math.max(...s.spans.map((x) => x.place))).toBeLessThan(max)
}

describe("inference/serving", () => {
  it("serves every request, never overfills a place, for every batch limit", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const q = makeQueue(seed)
      check(q, runStatic(q, "eager"))
      check(q, runStatic(q, "full"))
      for (const b of [1, 4, 8]) {
        const r = runContinuous(q, b)
        check(q, r, b)
        const m = metrics(q, r)
        for (const v of Object.values(m)) expect(Number.isFinite(v)).toBe(true)
      }
      expect(metrics(q, runContinuous(q)).total).toBeLessThanOrEqual(metrics(q, runStatic(q, "eager")).total)
    }
  })

  it("the reader's game reaches the end by pressing the two buttons", () => {
    const q = makeQueue(2)
    let s = startStatic(q)
    let guard = 0
    while (!finished(s) && guard++ < 100) s = waiting(q, s).length ? runBatch(q, s) : waitMore(q, s)
    expect(finished(s)).toBe(true)
    expect(nextArrival(q, s)).toBeNull()
    expect(metrics(q, s.served)).toEqual(metrics(q, runStatic(q, "eager")))
  })

  it("equal lengths arriving together: every policy gives the same numbers", () => {
    const q = makeQueue(1, "equal")
    const c = metrics(q, runContinuous(q))
    expect(metrics(q, runStatic(q, "eager"))).toEqual(c)
    expect(metrics(q, runStatic(q, "full"))).toEqual(c)
  })

  it("less queueing can outweigh slower steps for the first token", () => {
    const q = makeQueue(1)
    const wait = (limit: number) => metrics(q, runContinuous(q, limit)).firstWait
    expect(wait(6)).toBeLessThan(wait(4))
  })

  it("quoted numbers", () => {
    expect(TEXT_NUMBERS).toEqual({ eagerRate: "33.6", contRate: "50.5", eagerFirst: "800", contFirst: "204", one: "25", eight: "9" })
  })
})
