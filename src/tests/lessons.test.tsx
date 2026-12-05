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
import type * as React from "react"
import { describe, expect, it } from "vitest"
import { cleanup } from "@testing-library/react"
import { checkLesson, renderLesson } from "jim-learn/kit/testing"
import { LESSONS } from "@/curriculum/curriculum"
import { course } from "@/course"
import { PLACEHOLDERS, checkLabSources, checkReferences, proseLength } from "./lab-rules"

const modules = import.meta.glob<{ default: React.ComponentType }>("/src/content/*/*.mdx")

const MAX_PROSE = 700
/** Written before the films, still to be cut down. Take a lesson off the list when its text is trimmed. */
const OVER_LENGTH = new Set(["fit/gradient-descent", "attention/qkv", "agent/loop"])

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
        if (OVER_LENGTH.has(key)) expect(n, `${key} is short enough now: take it off OVER_LENGTH`).toBeGreaterThan(MAX_PROSE)
        else expect(n, `${n} characters of prose, the limit is ${MAX_PROSE}: move what a first read can do without into <Deeper>`).toBeLessThanOrEqual(MAX_PROSE)
      }
      // checked on every lesson, placeholders too: a placeholder without experiments passes vacuously
      expect(checkLabSources(container), "each experiment has exactly one <Source>").toEqual([])
      expect(checkReferences(container)).toEqual([])
      cleanup()
    })
  }

  it("has no content file outside the curriculum", () => {
    const known = new Set(LESSONS.map((l) => `/src/content/${l.key}.mdx`))
    expect(Object.keys(modules).filter((p) => !known.has(p))).toEqual([])
  })
})
