/**
 * start/map: the map is the catalogue's, the rule the lesson teaches holds for every chapter, the numbers the text,
 * the self-test and the film quote are the computed ones, and the two widgets survive every control.
 */
import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { CourseProvider } from "jim-learn/kit"
import { course } from "@/course"
import { CHAPTERS, LESSONS, STAGES } from "@/curriculum/curriculum"
import { MY_MODEL_KEY, MY_MODEL_STAGES } from "@/lab"
import { CHECK_NUMBERS, H_ANGLES, H_BAND, H_PAIRS, MATH_CHECK, lessonOf } from "./math-check"
import { CourseMapLab, LAB_TITLE, note, stateOf } from "./CourseMapLab"
import { MathCheck, NOT_SURE, verdict } from "./MathCheck"
import { SHORT_ROUTE_HASH, ShortRoute, nextOnRoute } from "./ShortRoute"
import { SHORT_ROUTE, SHORT_ROUTE_IDS, SHORT_ROUTE_JUMPS, SHORT_ROUTE_LESSONS } from "./short-route"
import { LEVEL_DROPS, MAP, MY_MODEL_ON_MAP, PREDICT_CHAPTER, SHAPE, START_CHAPTER, USES, chapterStats, downstream, farthest, hours, mapChapter, upstream } from "./map"
import { mapNumbers } from "./MapNumbers"

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe("the map is the catalogue", () => {
  it("has every chapter once, in course order, numbered the way the outline numbers them", () => {
    expect(MAP.map((c) => c.chapter.id)).toEqual(CHAPTERS.map((c) => c.id))
    expect(MAP.flatMap((c) => c.lessons.map((l) => l.key))).toEqual(LESSONS.map((l) => l.key))
    expect(mapChapter("start").number).toBe("")
    expect(mapChapter("math").number).toBe("")
    expect(mapChapter("fit").number).toBe("1.1")
    expect(mapChapter("attention").number).toBe("3.2")
    expect(mapChapter("agent").number).toBe("7.3")
    expect(mapChapter("frontier").number).toBe("8.1")
  })

  it("is the outline's size: 120 lessons, 25 chapters, 8 numbered stages, 8 maths lessons", () => {
    expect(SHAPE).toMatchObject({ lessons: 120, chapters: 25, stages: 8, mathLessons: 8 })
    expect(STAGES.length).toBe(SHAPE.stages + 2)
  })
})

describe("every chapter builds only on chapters before it", () => {
  it("has a reason for every chapter and names only real ones", () => {
    expect(Object.keys(USES).sort()).toEqual(CHAPTERS.map((c) => c.id).sort())
    for (const [id, u] of Object.entries(USES)) {
      expect(u.why.length, id).toBeGreaterThan(10)
      expect(new Set(u.uses).size, id).toBe(u.uses.length)
      for (const used of u.uses) expect(() => mapChapter(used), `${id} uses ${used}`).not.toThrow()
    }
  })

  it("points every edge backwards: whatever chapter is picked, everything lit is before it", () => {
    for (const c of MAP) {
      for (const id of upstream(c.chapter.id, true)) expect(mapChapter(id).order, `${c.chapter.id} ← ${id}`).toBeLessThan(c.order)
      for (const id of downstream(c.chapter.id)) expect(mapChapter(id).order).toBeGreaterThan(c.order)
    }
  })

  it("only the prologue and the maths use nothing", () => {
    expect(MAP.filter((c) => USES[c.chapter.id].uses.length === 0).map((c) => c.chapter.id)).toEqual(["start", "math"])
  })

  it("opens on attention: four chapters, from the maths to the chapter just before it", () => {
    expect(START_CHAPTER).toBe("attention")
    expect(upstream("attention", false)).toEqual(["math", "generalize", "representations", "tokens"])
    const stages = new Set(upstream("attention", false).map((id) => mapChapter(id).stage.id))
    expect(stages.size).toBe(4)
  })

  it("the prediction: Agent's chapter, followed back, reaches the first stage and the maths", () => {
    expect(PREDICT_CHAPTER).toBe("agent")
    expect(upstream("agent", false)).toEqual(["inference", "post-training", "context"])
    const all = upstream("agent", true)
    expect(all).toContain("fit")
    expect(all).toContain("math")
    expect(farthest("agent")!.chapter.id).toBe("math")
    expect(all).toHaveLength(14)
  })
})

describe("「我的模型」on the map", () => {
  it("puts the six stops where MyModel.tsx saves them, all in the first four stages, in course order", () => {
    expect(MY_MODEL_ON_MAP.map((s) => s.id)).toEqual(MY_MODEL_STAGES.map((s) => s.id))
    expect(MY_MODEL_ON_MAP.map((s) => s.chapter.stage.id)).toEqual(["learn", "learn", "nn", "transformer-stage", "llm", "llm"])
    for (let i = 1; i < MY_MODEL_ON_MAP.length; i++) expect(MY_MODEL_ON_MAP[i].ref.index).toBeGreaterThan(MY_MODEL_ON_MAP[i - 1].ref.index)
  })
})

describe("the levels go up and down along the route", () => {
  it("has places where an easier lesson follows a harder one, like the second stage opening on 入门", () => {
    expect(LEVEL_DROPS.length).toBeGreaterThan(5)
    expect(LEVEL_DROPS.some((d) => d.after.key === "neurons/neuron" && d.after.lesson.level === "入门")).toBe(true)
  })
})

describe("the maths self-test", () => {
  it("asks one question per maths lesson, in its order", () => {
    expect(MATH_CHECK.map((q) => q.slug)).toEqual(mapChapter("math").lessons.map((l) => l.lesson.slug))
    for (const q of MATH_CHECK) {
      expect(lessonOf(q.slug).key).toBe(`math/${q.slug}`)
      expect(q.options).toHaveLength(3)
      expect(new Set(q.options).size).toBe(3)
      expect(q.hints).toHaveLength(q.options.length)
      q.hints.forEach((h, i) => (i === q.answer ? expect(h).toBe("") : expect(h.length).toBeGreaterThan(10)))
      expect(`${q.question}${q.options.join("")}${q.hints.join("")}${q.explain}`).not.toMatch(/NaN|undefined|Infinity/)
    }
  })

  it("has answers that are the computed ones", () => {
    const N = CHECK_NUMBERS
    expect(N.vDot).toBe(5)
    expect(N.vProducts).toEqual([3, 2])
    expect(N.vAll).toBe(7)
    expect(N.mOut).toEqual([3, 1])
    expect(N.mSwapped).toEqual([1, 3])
    expect(N.mOne).toBe(4)
    expect(N.dSlope).toBe(6)
    expect(N.cSlope).toBe(12)
    expect(N.cOuter).toBe(6)
    expect(N.pRest).toBeCloseTo(0.2, 12)
    expect(N.lBits0).toBe(1)
    expect(N.lBits1).toBe(3)
    expect(N.lLinear).toBe(4)
    expect(N.sRatio).toBe(0.5)
    const at = (slug: string) => MATH_CHECK.find((q) => q.slug === slug)!
    expect(at("vectors").options[at("vectors").answer]).toBe("5")
    expect(at("matrices").options[at("matrices").answer]).toBe("(3, 1)")
    expect(at("chain-rule").options[at("chain-rule").answer]).toBe("12")
    expect(at("probability").options[at("probability").answer]).toBe("0.2")
    expect(at("logs-entropy").options[at("logs-entropy").answer]).toBe("3 比特")
    expect(at("statistics").options[at("statistics").answer]).toBe("一半")
  })

  it("random ±1 vectors in 300 dimensions: nearly all angles within 10° of a right angle", () => {
    expect(H_ANGLES).toHaveLength(H_PAIRS)
    expect(CHECK_NUMBERS.hShare).toBeGreaterThan(0.9)
    expect(CHECK_NUMBERS.hMin).toBeGreaterThan(90 - 2 * H_BAND)
    expect(CHECK_NUMBERS.hMax).toBeLessThan(90 + 2 * H_BAND)
    const hd = MATH_CHECK.find((q) => q.slug === "high-dimensions")!
    expect(hd.explain).toContain(`其中 ${Math.round(CHECK_NUMBERS.hShare * 1000)} 对`)
  })

  it("counts the first pick, and names the lessons missed", () => {
    expect(verdict(MATH_CHECK.map(() => null))).toEqual({ right: 0, missed: [], done: false })
    expect(verdict(MATH_CHECK.map((q) => q.answer))).toEqual({ right: 8, missed: [], done: true })
    const firsts = MATH_CHECK.map((q, i) => (i === 2 || i === 3 ? (q.answer + 1) % 3 : q.answer))
    expect(verdict(firsts)).toEqual({ right: 6, missed: ["derivatives", "chain-rule"], done: true })
  })

  it("links a wrong pick to its lesson, and sums up once all eight are answered", () => {
    render(
      <MemoryRouter>
        <MathCheck />
      </MemoryRouter>,
    )
    const items = document.querySelectorAll<HTMLElement>("[data-check]")
    expect(items).toHaveLength(8)
    // a wrong first pick on the derivatives question
    const d = within(items[2])
    fireEvent.click(d.getAllByRole("radio")[1])
    const link = d.getByRole("link")
    expect(link.getAttribute("href")).toBe("/learn/math/derivatives")
    // then the right one everywhere
    items.forEach((el, i) => fireEvent.click(within(el).getAllByRole("radio")[MATH_CHECK[i].answer]))
    const summary = document.querySelector("[data-check-summary]")!
    expect(summary.textContent).toContain("第一次就选对 7 / 8 题")
    expect(within(summary as HTMLElement).getByRole("link").getAttribute("href")).toBe("/learn/math/derivatives")
    // 「不会，先补这一节」 counts as a miss and links to the lesson
    fireEvent.click(screen.getByRole("button", { name: /清空答案/ }))
    fireEvent.click(within(items[0]).getByRole("radio", { name: NOT_SURE }))
    expect(within(items[0]).getByRole("link").getAttribute("href")).toBe("/learn/math/vectors")
    items.forEach((el, i) => i > 0 && fireEvent.click(within(el).getAllByRole("radio")[MATH_CHECK[i].answer]))
    expect(summary.textContent).toContain("第一次就选对 7 / 8 题")
    expect(within(summary as HTMLElement).getByRole("link").getAttribute("href")).toBe("/learn/math/vectors")
    fireEvent.click(screen.getByRole("button", { name: /清空答案/ }))
    expect(summary.textContent).toContain("答了 0 / 8 题")
  })
})

describe("the map experiment", () => {
  const renderLab = () =>
    render(
      <MemoryRouter>
        <CourseMapLab />
      </MemoryRouter>,
    )

  it("opens on attention with its four chapters lit, and says so", () => {
    const { container } = renderLab()
    expect(screen.getByText(LAB_TITLE)).toBeTruthy()
    const lit = [...container.querySelectorAll("[data-state=direct]")].map((e) => e.getAttribute("data-chapter"))
    expect(lit).toEqual(["math", "generalize", "representations", "tokens"])
    expect(container.textContent).toContain(note("attention", false))
    expect(container.innerHTML).not.toMatch(/NaN|undefined/)
  })

  it("for every chapter, lights only chapters before it, directly and following back", () => {
    const { container } = renderLab()
    const sw = screen.getByRole("switch")
    for (const all of [false, true]) {
      if (all) fireEvent.click(sw)
      for (const c of MAP) {
        fireEvent.click(container.querySelector(`[data-chapter="${c.chapter.id}"]`)!)
        for (const el of container.querySelectorAll("[data-state=direct], [data-state=back]")) {
          expect(mapChapter(el.getAttribute("data-chapter")!).order).toBeLessThan(c.order)
        }
        expect(container.querySelectorAll("[data-state=after]").length).toBe(MAP.length - 1 - c.order)
        expect(container.textContent).toContain(note(c.chapter.id, all))
        expect(container.innerHTML).not.toMatch(/NaN|undefined/)
      }
    }
  })

  it("answers the prediction: Agent, followed back, reaches the maths", () => {
    const { container } = renderLab()
    fireEvent.click(container.querySelector(`[data-chapter="agent"]`)!)
    fireEvent.click(screen.getByRole("switch"))
    expect(stateOf("math", "agent", true)).toBe("back")
    expect(stateOf("fit", "agent", true)).toBe("back")
    expect(stateOf("diffusion", "agent", true)).toBe("before")
    expect(container.textContent).toContain("最早到「数学补给」")
    expect(container.textContent).not.toContain("数学补给的「数学补给」")
  })

  it("shows the reader's saved models", () => {
    localStorage.setItem(MY_MODEL_KEY, JSON.stringify({ line: { stage: "line", summary: "w = 2", savedAt: 1 } }))
    renderLab()
    expect(screen.getAllByLabelText("已存")).toHaveLength(1)
    expect(screen.getAllByLabelText("还没存")).toHaveLength(5)
    const fit = screen.getByRole("button", { name: /^1\.1 模型、损失与梯度下降/ })
    expect(fit.getAttribute("aria-label")).toContain("4 节")
  })

  it("reads the path's lessons from the catalogue", () => {
    const s = chapterStats(["fit", "math"])
    expect(s.lessons).toBe(mapChapter("fit").lessons.length + mapChapter("math").lessons.length)
    expect(hours(1174)).toBe("19.6")
    expect(hours(60)).toBe("1")
  })
})

describe("the numbers the text quotes", () => {
  it("are the computed ones", () => {
    const v = mapNumbers()
    expect(v.lessons).toBe("120")
    expect(v.chapters).toBe("25")
    expect(v.stages).toBe("8")
    expect(v.agentAll).toBe("14")
    expect(v.agentDirect).toBe("「生成与推理」「后训练」「提示与上下文」")
    for (const x of Object.values(v)) expect(x).not.toMatch(/NaN|undefined/)
  })
})

describe("the text's claim about the first stage", () => {
  it("every chapter from the second stage on leads back to 1.1", () => {
    const v = mapNumbers()
    expect(v.reachFirst).toBe(v.afterFirst)
    expect(Number(v.afterFirst)).toBe(MAP.filter((c) => c.number !== "" && !c.number.startsWith("1.")).length)
  })
})

describe("the short route", () => {
  it("is 36 lessons, whole chapters, and says so where the text and the home page do", () => {
    expect(SHORT_ROUTE_LESSONS).toHaveLength(36)
    expect(SHORT_ROUTE.map((c) => c.chapter.id)).toEqual([...SHORT_ROUTE_IDS])
    expect(mapNumbers().shortLessons).toBe("36")
    const home = readFileSync("src/site/HomePage.tsx", "utf8")
    expect(home).toContain("36 节的短路线")
    expect(home).toContain(`/learn/start/map#${SHORT_ROUTE_HASH}`)
    expect(readFileSync("src/content/start/map.mdx", "utf8")).toContain(`(#${SHORT_ROUTE_HASH})`)
  })

  it("leaves the course's own 「下一节」 only after this page and after 《审 AI 的产出》, as the text says", () => {
    expect(SHORT_ROUTE_JUMPS.map((l) => l.key)).toEqual(["start/map", "ship/review-ai"])
    expect(SHORT_ROUTE_LESSONS[2].lesson.title).toBe("上下文窗口")
  })

  it("names real lessons in the list of words to look up", () => {
    const text = readFileSync("src/content/start/map.mdx", "utf8")
    const rows = text.slice(text.indexOf("| 在哪碰到 |")).split("\n").slice(2).filter((l) => l.startsWith("| "))
    expect(rows).toHaveLength(6)
    const onRoute = new Set(SHORT_ROUTE_LESSONS.map((l) => l.lesson.title))
    for (const row of rows) {
      expect(onRoute.has(row.split("|")[1].trim()), row).toBe(true)
      for (const [, title, key] of row.matchAll(/\[([^\]]+)\]\(\/learn\/([^)]+)\)/g)) {
        expect(LESSONS.find((l) => l.key === key)?.lesson.title, key).toBe(title)
        expect(SHORT_ROUTE_LESSONS.some((l) => l.key === key), key).toBe(false)
      }
    }
  })

  it("sends the reader to the first lesson not done yet, and to none when all are", () => {
    expect(nextOnRoute(() => false)?.key).toBe("start/play")
    expect(nextOnRoute((k) => k.startsWith("start/") || k === "context/window")?.key).toBe("context/prompting")
    expect(nextOnRoute(() => true)).toBeUndefined()
    render(
      <CourseProvider course={course}>
        <MemoryRouter>
          <ShortRoute />
        </MemoryRouter>
      </CourseProvider>,
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(SHORT_ROUTE.length)
    expect(screen.getByRole("link", { name: /^去《/ }).getAttribute("href")).toBe("/learn/start/play")
  })
})
