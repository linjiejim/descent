/** 「我的模型」: saved in this browser per stage, the button live only when the lesson says the model is ready. */
import { afterEach, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MY_MODEL_KEY, MY_MODEL_STAGES, MyModelCard } from "@/lab"
import { curriculum } from "@/curriculum/curriculum"

afterEach(() => {
  cleanup()
  localStorage.clear()
})

it("names a real lesson for every stage", () => {
  for (const s of MY_MODEL_STAGES) {
    const [chapter, slug] = s.lesson.split("/")
    expect(curriculum.findLesson(chapter, slug), s.lesson).toBeTruthy()
  }
})

it("saves only when ready, and keeps what was saved", () => {
  const { rerender } = render(<MyModelCard stage="line" ready={false} summary="w = 2.00" need="先把损失降下来" />)
  const button = screen.getByRole("button", { name: "存为我的模型" }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  expect(screen.getByText("先把损失降下来")).toBeTruthy()
  rerender(<MyModelCard stage="line" ready summary="w = 2.03，b = 0.48" state={{ w: 2.03, b: 0.48 }} />)
  fireEvent.click(screen.getByRole("button", { name: "存为我的模型" }))
  expect(JSON.parse(localStorage.getItem(MY_MODEL_KEY)!).line).toMatchObject({ stage: "line", summary: "w = 2.03，b = 0.48", state: { w: 2.03, b: 0.48 } })
  expect(screen.getByText("已存：w = 2.03，b = 0.48")).toBeTruthy()
  expect(screen.getByRole("button", { name: "用现在这个替换" })).toBeTruthy()
})
