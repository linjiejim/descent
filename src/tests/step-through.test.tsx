/**
 * <StepThrough>, its linked highlighting, <MarkedTex>, <CodeExcerpt> and extractRegion.
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import * as React from "react"
import { CodeExcerpt, MarkedTex, Q, StepThrough, extractRegion, listRegions, renderMarkedTex } from "@/lab"

afterEach(cleanup)

const SRC = [
  "import x from 'y'",
  "",
  "// #region outer",
  "export function f(a: number) {",
  "  // #region inner",
  "  const b = a * 2",
  "  // #endregion inner",
  "  return b",
  "}",
  "// #endregion",
  "// #region tail",
  "\tconst t = 1",
  "// #endregion",
].join("\n")

describe("extractRegion", () => {
  it("cuts a region, drops nested markers, keeps file line numbers", () => {
    const r = extractRegion(SRC, "outer")
    expect(r.lines).toEqual(["export function f(a: number) {", "  const b = a * 2", "  return b", "}"])
    expect(r.fileLines).toEqual([4, 6, 8, 9])
  })
  it("cuts a nested region and dedents it", () => {
    expect(extractRegion(SRC, "inner")).toEqual({ lines: ["const b = a * 2"], fileLines: [6] })
    expect(extractRegion(SRC, "tail").lines).toEqual(["const t = 1"])
  })
  it("lists regions and refuses missing, doubled or unclosed ones", () => {
    expect(listRegions(SRC)).toEqual(["outer", "inner", "tail"])
    expect(() => extractRegion(SRC, "nope")).toThrow(/no region "nope"/)
    expect(() => extractRegion(`${SRC}\n// #region tail\n// #endregion`, "tail")).toThrow(/appears 2 times/)
    expect(() => extractRegion("// #region open\nconst a = 1", "open")).toThrow(/never closed/)
  })
})

describe("<CodeExcerpt>", () => {
  it("shows the region with file line numbers, highlights lines, marks whole words only", () => {
    const { container } = render(
      <CodeExcerpt source={SRC} region="outer" file="src/x.ts" highlight={[2]} marks={[{ q: "b", text: "b" }, { q: "fn", line: 1 }]} />,
    )
    expect(screen.getByText("第 4–9 行")).toBeTruthy()
    const lines = container.querySelectorAll("[data-code-line]")
    expect(lines).toHaveLength(4)
    expect(lines[1].hasAttribute("data-current")).toBe(true)
    expect(lines[0].getAttribute("data-q")).toBe("fn")
    // "b" in "const b" and "return b", not the b in "number"
    expect([...container.querySelectorAll("span[data-q=b]")].map((s) => s.textContent)).toEqual(["b", "b"])
  })
})

describe("<MarkedTex>", () => {
  it("turns \\q{id}{tex} into data-q spans and trusts nothing else", () => {
    const html = renderMarkedTex(String.raw`\q{w}{w} - \q{lr}{\eta}\,g + \href{https://example.com}{x} + \htmlData{x=1}{y}`, true)
    expect(html.match(/data-q="[^"]*"/g)).toEqual(['data-q="w"', 'data-q="lr"'])
    expect(html).not.toContain("example.com\"")
    expect(html).not.toContain('data-x="1"')
  })
})

const QS = { w: { label: "参数 w", color: "purple" as const }, g: { label: "梯度 g", color: "amber" as const } }
const STEPS = [
  { title: "第一步标题", note: "说明一", focus: ["w"] },
  { title: "第二步标题", focus: ["g"] },
  { title: "第三步标题" },
]

function renderSteps(extra: Partial<React.ComponentProps<typeof StepThrough>> = {}) {
  return render(
    <StepThrough
      steps={STEPS}
      quantities={QS}
      views={{
        numbers: (s) => (
          <p>
            <Q q="w">w{s}</Q> <Q q="g">g{s}</Q>
          </p>
        ),
        formula: () => <MarkedTex>{String.raw`\q{w}{w} - \eta\,\q{g}{g}`}</MarkedTex>,
      }}
      {...extra}
    />,
  )
}

const litQs = (root: HTMLElement) => [...new Set([...root.querySelectorAll("[data-lit]")].map((e) => e.getAttribute("data-q")))]

describe("<StepThrough>", () => {
  it("steps with the buttons, the arrow keys, Home and End, and says where it is", () => {
    renderSteps()
    const group = screen.getByRole("group", { name: "单步推演" })
    expect(screen.getByText("第 1 / 3 步")).toBeTruthy()
    expect((screen.getByRole("button", { name: /上一步/ }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    expect(screen.getByText("第二步标题")).toBeTruthy()
    fireEvent.keyDown(group, { key: "ArrowRight" })
    expect(screen.getByText("第 3 / 3 步")).toBeTruthy()
    expect((screen.getByRole("button", { name: /下一步/ }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(group, { key: "ArrowLeft" })
    expect(screen.getByText("第二步标题")).toBeTruthy()
    fireEvent.keyDown(group, { key: "Home" })
    expect(screen.getByText("第一步标题")).toBeTruthy()
    fireEvent.keyDown(group, { key: "End" })
    expect(screen.getByText("第三步标题")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "第 1 步：第一步标题" }))
    expect(screen.getByRole("button", { name: "第 1 步：第一步标题" }).getAttribute("aria-current")).toBe("step")
    fireEvent.click(screen.getByRole("button", { name: "回到开头" }))
    expect(screen.getByText("说明一")).toBeTruthy()
  })

  it("can be controlled from outside", () => {
    const onStepChange = vi.fn()
    renderSteps({ step: 1, onStepChange })
    expect(screen.getByText("第二步标题")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    expect(onStepChange).toHaveBeenCalledWith(2)
    // the parent didn't move it: still step 2
    expect(screen.getByText("第二步标题")).toBeTruthy()
  })

  it("lights a step's focus in every view, the hovered quantity over it, and a pinned one until the next step", () => {
    renderSteps()
    const group = screen.getByRole("group", { name: "单步推演" })
    // step 1 focuses w: the <Q> in the numbers and the term KaTeX rendered both light up
    expect(litQs(group)).toEqual(["w"])
    expect(group.querySelectorAll("[data-lit]").length).toBe(2)
    const gInFormula = group.querySelector(".katex [data-q=g]")!
    fireEvent.pointerOver(gInFormula, { pointerType: "mouse" })
    expect(litQs(group)).toEqual(["g"])
    fireEvent.pointerLeave(group)
    expect(litQs(group)).toEqual(["w"])
    // pressing a quantity pins it; the legend says so
    fireEvent.click(gInFormula)
    expect(litQs(group)).toEqual(["g"])
    expect(screen.getByRole("button", { name: /梯度 g/ }).getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    fireEvent.click(screen.getByRole("button", { name: /下一步/ }))
    // step 3 has no focus and the pin went with step 1
    expect(litQs(group)).toEqual([])
    // the legend is the keyboard's way in
    fireEvent.click(screen.getByRole("button", { name: /参数 w/ }))
    expect(litQs(group)).toEqual(["w"])
  })

  it("switches views on narrow widths and needs at least two of them", () => {
    renderSteps()
    const views = screen.getByRole("group", { name: "看法" })
    fireEvent.click(within(views).getByRole("button", { name: "公式" }))
    expect(within(views).getByRole("button", { name: "公式" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("region", { name: "数字" }).className).toContain("hidden")
    expect(screen.getByRole("region", { name: "公式" }).className).not.toMatch(/(^| )hidden/)
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(() => render(<StepThrough steps={STEPS} quantities={QS} views={{ numbers: () => null }} />)).toThrow(/at least two/)
  })
})
