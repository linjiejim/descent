/**
 * <Source>, <Recall>, <Dated>: the small parts lessons use directly in MDX.
 */
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, screen } from "@testing-library/react"
import { checkLesson, renderInCourse } from "jim-learn/kit/testing"
import { Lab } from "jim-learn/kit/lab"
import { course } from "@/course"
import { Dated, DatedFactsContext, Recall, Source } from "@/lab"
import { checkLabSources } from "./lab-rules"

afterEach(cleanup)

describe("<Source>", () => {
  it("names its kind and opens to what it means and the detail", () => {
    renderInCourse(<Source kind="precomputed" detail="某模型，种子 42。" />, { course })
    const trigger = screen.getByRole("button", { name: "数值来源：预计算" })
    expect(trigger.getAttribute("data-source")).toBe("precomputed")
    fireEvent.click(trigger)
    expect(screen.getByText("某模型，种子 42。")).toBeTruthy()
    expect(screen.getByText(/离线算好/)).toBeTruthy()
  })

  it("is counted per experiment: exactly one in each <Lab>", () => {
    const { container } = renderInCourse(
      <div>
        <Lab title="甲" actions={<Source kind="live" />}>
          <p>一</p>
        </Lab>
        <Lab title="乙">
          <p>二</p>
        </Lab>
        <Lab title="丙" actions={<Source kind="live" />}>
          <Source kind="illustrative" />
        </Lab>
      </div>,
      { course },
    )
    expect(checkLabSources(container)).toEqual(["<Lab> 「乙」 has 0 <Source>, needs exactly 1", "<Lab> 「丙」 has 2 <Source>, needs exactly 1"])
  })
})

const recall = (from: string) => (
  <Recall from={from} question="梯度指向哪？" options={["上升最快", "下降最快"]} answer={0} explain="梯度指向上升最快的方向。" />
)

describe("<Recall>", () => {
  it("is labelled 回想 with its lesson, explains a right answer, links back on a wrong one", () => {
    renderInCourse(recall("start/play"), { course })
    expect(screen.getByText("回想")).toBeTruthy()
    expect(screen.getByText("· 先玩五分钟")).toBeTruthy()
    fireEvent.click(screen.getByRole("radio", { name: "下降最快" }))
    const back = screen.getByRole("link", { name: /回去看《先玩五分钟》/ })
    expect(back.getAttribute("href")).toBe("/learn/start/play")
    expect(screen.queryByText("梯度指向上升最快的方向。")).toBeNull()
    fireEvent.click(screen.getByRole("radio", { name: "上升最快" }))
    expect(screen.getByText("梯度指向上升最快的方向。")).toBeTruthy()
    expect(screen.queryByRole("link")).toBeNull()
  })

  it("does not count as a quiz", () => {
    const { container } = renderInCourse(<article>{recall("start/play")}</article>, { course })
    expect(container.querySelector("[data-quiz]")).toBeNull()
    expect(checkLesson(container, { minQuizzes: 1, minWidgets: 0 })).toContain("a lesson has at least 1 <Quiz>")
  })

  it("marks a source lesson that is not in the curriculum", () => {
    const { container } = renderInCourse(recall("start/nope"), { course })
    expect(container.querySelector("[data-recall][data-missing]")).toBeTruthy()
  })
})

describe("<Dated>", () => {
  const facts = { "ctx-window": { value: "12.8 万 tokens", asOf: "2026-03", source: "https://example.com/card", note: "某模型的上下文窗口。" } }

  it("shows the value and the month it holds as of, and opens to the note and source", () => {
    renderInCourse(
      <DatedFactsContext.Provider value={facts}>
        <Dated id="ctx-window" />
      </DatedFactsContext.Provider>,
      { course },
    )
    expect(screen.getByText("12.8 万 tokens")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "截至 2026 年 3 月，查看来源" }))
    expect(screen.getByText("某模型的上下文窗口。")).toBeTruthy()
    expect(screen.getByRole("link", { name: /example.com/ }).getAttribute("href")).toBe("https://example.com/card")
  })

  it("shows an unknown id as a visible gap", () => {
    const { container } = renderInCourse(<Dated id="no-such" />, { course })
    expect(container.querySelector("[data-dated=no-such][data-missing]")).toBeTruthy()
    expect(screen.getByText("[没有登记的数字：no-such]")).toBeTruthy()
  })
})
