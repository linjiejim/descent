/**
 * <Guess> and <Predict>, the predict-first components: nothing is revealed before the learner commits,
 * then the answer and the reason show.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { Guess, Predict } from "@/lab/Guess"

afterEach(cleanup)

describe("<Predict>", () => {
  it("keeps the answer back until one option is picked, then locks the choice", () => {
    render(<Predict question="哪个更大？" options={["甲", "乙", "丙"]} answer={1} explain="因为乙。" />)
    expect(screen.queryByText("因为乙。")).toBeNull()
    fireEvent.click(screen.getByRole("radio", { name: /甲/ }))
    expect(screen.getByText("因为乙。")).toBeTruthy()
    // one guess only: every option is disabled afterwards
    for (const r of screen.getAllByRole("radio")) expect((r as HTMLButtonElement).disabled).toBe(true)
  })
})

describe("<Guess>", () => {
  it("reveals the answer on demand, says how close the guess was, and can be reset", () => {
    render(<Guess question="多少？" min={1} max={100} initial={50} answer={50} explain="因为五十。" />)
    expect(screen.queryByText("因为五十。")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "揭晓答案" }))
    expect(screen.getByText("因为五十。")).toBeTruthy()
    expect(screen.getByText("几乎猜中了。")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "重新猜" }))
    expect(screen.queryByText("因为五十。")).toBeNull()
  })
})
