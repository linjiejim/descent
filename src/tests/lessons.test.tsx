/**
 * Every lesson must render, contain at least one live widget and two quizzes, end with a summary, and
 * survive having each of its controls pushed to both ends (jim-learn/kit/testing checkLesson). On top of that,
 * this course's rules (lab-rules.ts): every experiment carries exactly one <Source>, every <Recall from> and
 * <Dated id> resolves. <Recall> is not a quiz and does not count towards the two. Run one chapter with
 *   npx vitest run src/tests/lessons.test.tsx -t "start/"
 *
 * PLACEHOLDERS (lab-rules.ts) are lessons whose text is only there to prove the MDX pipeline: they are held to
 * "renders, no broken text, has its quiz" instead.
 *
 * A lesson's prose is at most MAX_PROSE Chinese characters (proseLength in lab-rules.ts says what counts): the
 * film at the top tells the lesson, the page is for doing, and what a first read can do without goes in <Deeper>.
 */
import { existsSync, readFileSync } from "node:fs"
import type * as React from "react"
import { describe, expect, it } from "vitest"
import { cleanup } from "@testing-library/react"
import { checkLesson, renderLesson } from "jim-learn/kit/testing"
import { LESSONS } from "@/curriculum/curriculum"
import { course } from "@/course"
import { experiments } from "../../scripts/minutes"
import { PLACEHOLDERS, checkLabSources, checkReferences, proseLength } from "./lab-rules"

const modules = import.meta.glob<{ default: React.ComponentType }>("/src/content/*/*.mdx")

const MAX_PROSE = 700

describe("lessons", () => {
  for (const { key } of LESSONS) {
    const load = modules[`/src/content/${key}.mdx`]
    it.skipIf(!load)(`${key} renders and its controls work`, async () => {
      const { default: Content } = await load()
      const { container } = renderLesson(Content, { course })
      if (PLACEHOLDERS.has(key)) {
        // the sections, widget and summary rules wait for the real text; a quiz and clean text do not
        expect(container.querySelectorAll("[data-quiz]").length, "a placeholder has its quiz").toBeGreaterThanOrEqual(1)
        expect(checkLesson(container, { minQuizzes: 1, minWidgets: 0 }).filter((p) => !p.startsWith("a lesson has sections"))).toEqual([])
      } else {
        expect(checkLesson(container, { minQuizzes: 2, lastHeading: "小结" })).toEqual([])
        const n = proseLength(container)
        expect(n, `${n} characters of prose, the limit is ${MAX_PROSE}: move what a first read can do without into <Deeper>`).toBeLessThanOrEqual(MAX_PROSE)
      }
      // checked on every lesson, placeholders too: a placeholder without experiments passes vacuously
      expect(checkLabSources(container), "each experiment has exactly one <Source>").toEqual([])
      expect(checkReferences(container)).toEqual([])
      // scripts/minutes.ts counts experiments from the source: the page must show as many
      expect(container.querySelectorAll("[data-lab], [data-math-check]").length, "experiments, as scripts/minutes.ts counts them").toBe(experiments(readFileSync(`src/content/${key}.mdx`, "utf8")).length)
      cleanup()
    })
  }

  // Markdown and $…$ are not parsed inside a component's attributes: they would show as typed
  it("keeps Markdown links and formulas out of the questions' attributes", () => {
    const bad = LESSONS.map((l) => `src/content/${l.key}.mdx`).filter((f) => existsSync(f)).flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/^<(?:Quiz|Recall|Predict|Guess)\b[\s\S]*?^\/>/gm)].flatMap(([q]) =>
        q.split("\n").filter((line) => /\$(?!\{)|\]\(\/|\*\*/.test(line)).map((line) => `${file}: ${line.trim().slice(0, 80)}`),
      ),
    )
    expect(bad).toEqual([])
  })

  it("has no content file outside the curriculum", () => {
    const known = new Set(LESSONS.map((l) => `/src/content/${l.key}.mdx`))
    expect(Object.keys(modules).filter((p) => !known.has(p))).toEqual([])
  })
})
