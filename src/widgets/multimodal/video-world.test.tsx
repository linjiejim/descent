/** multimodal/video-world: the simulation and rollout in the browser agree with the training script's numbers. */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { VideoWorldBlindLab, LENGTHS } from "./VideoWorldBlindLab"
import { FILE, deal, gap, speedLimit, imagine, randomStart, simulate } from "./video-model"

afterEach(cleanup)

const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
const errors = (speed: number, f: number) =>
  median(Array.from({ length: 200 }, (_, i) => { const s = randomStart(i, speed); return gap(imagine(s, f + 1)[f], simulate(s, f + 1)[f]) }))

describe("video world", () => {
  it("includes t=0 and reaches each offline endpoint", () => {
    expect(LENGTHS.map((l) => l.frames)).toEqual([21, 41, 101])
    expect(LENGTHS.map((l) => (l.frames - 1) * FILE.dt)).toEqual([1, 2, 5])
  })

  it("the wider sample includes starts inside and outside the training range", () => {
    expect([speedLimit(false), speedLimit(true)]).toEqual([0.8, 1.6])
    const starts = Array.from({ length: 20 }, (_, i) => deal(i, 21, true)).flat()
    const inside = starts.filter(({ start }) => Math.max(Math.abs(start.vx), Math.abs(start.vy)) <= FILE.speed)
    expect(inside.length).toBeGreaterThan(0)
    expect(inside.length).toBeLessThan(starts.length)
  })

  it("recorded medians", () => {
    expect([FILE.inside.f2, FILE.inside.f20, FILE.inside.f100]).toEqual([0.0002, 0.068, 0.3514])
    expect(FILE.faster.f20).toBe(0.2322)
  })

  it("the browser's rollout drifts the same way", () => {
    expect(errors(FILE.speed, 2)).toBeLessThan(0.001)
    expect(errors(FILE.speed, 20)).toBeGreaterThan(FILE.inside.f20 / 2)
    expect(errors(FILE.speed, 20)).toBeLessThan(FILE.inside.f20 * 2)
    expect(errors(2 * FILE.speed, 20)).toBeGreaterThan(errors(FILE.speed, 20) * 2)
  })

  it("the true ball stays in the box, and each round mixes both kinds", () => {
    for (let r = 0; r < 20; r++) {
      const clips = deal(r, 100, r % 2 === 1)
      const made = clips.filter((c) => c.made).length
      expect(made).toBeGreaterThanOrEqual(1)
      expect(made).toBeLessThanOrEqual(3)
      for (const c of clips) for (const [x, y] of c.truth) {
        expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1)
      }
    }
  })

  it("play a round at every length and speed", () => {
    const { container } = render(<VideoWorldBlindLab />)
    for (const l of LENGTHS)
      for (const speed of ["范围加倍", "训练范围"]) {
        fireEvent.click(screen.getByRole("button", { name: l.name }))
        fireEvent.click(screen.getByRole("button", { name: speed }))
        for (let i = 0; i < 4; i++) fireEvent.click(container.querySelectorAll(`[data-card="${i}"] button`)[0])
        fireEvent.click(screen.getByRole("button", { name: "揭晓" }))
        expect(screen.getByRole("img", { name: `片段甲：第 ${l.frames} 帧` })).toBeTruthy()
        expect(container.innerHTML).not.toContain("NaN")
        fireEvent.click(screen.getByRole("button", { name: "换一局" }))
      }
  })
})
