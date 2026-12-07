/**
 * This course's own lesson rules, on top of the kit's checkLesson (src/tests/lessons.test.tsx runs both).
 */

/** Every experiment says where its numbers come from: exactly one <Source> inside each <Lab>. */
export function checkLabSources(container: HTMLElement): string[] {
  return [...container.querySelectorAll("[data-lab]")].flatMap((lab) => {
    const n = lab.querySelectorAll("[data-source]").length
    const title = lab.querySelector("figcaption")?.textContent ?? "?"
    return n === 1 ? [] : [`<Lab> 「${title}」 has ${n} <Source>, needs exactly 1`]
  })
}

/** <Recall from> points at a lesson in the curriculum; <Dated id> at an entry in dated-facts.ts. */
export function checkReferences(container: HTMLElement): string[] {
  return [
    ...[...container.querySelectorAll("[data-recall][data-missing]")].map((e) => `<Recall from="${e.getAttribute("data-recall")}"> is not a lesson in the curriculum`),
    ...[...container.querySelectorAll("[data-dated][data-missing]")].map((e) => `<Dated id="${e.getAttribute("data-dated")}"> is not in src/site/dated-facts.ts`),
  ]
}

/**
 * Lessons whose text is only there to prove the MDX pipeline. They are held to "renders, no broken text, has its
 * quiz", and need no film. Remove a lesson from the list when its real text lands.
 */
export const PLACEHOLDERS = new Set(["start/play"])

/**
 * Written lessons that open without a film, on purpose. 「先玩五分钟」is the course's first page: the reader plays
 * with a model before anything is explained, so a film telling it all first would undo the lesson.
 */
export const NO_FILM = new Set(["start/play"])

/**
 * How much a lesson asks to be read: the Chinese characters of its paragraphs, lists and notes. Experiments,
 * quizzes, tables, formulas, headings and <Deeper> (closed until asked for) are not in it: the film tells the
 * lesson, the page is for doing.
 */
export function proseLength(container: HTMLElement): number {
  const root = container.querySelector("article.lesson")
  if (!root) return 0
  let n = 0
  for (const el of root.children) {
    if (!(["P", "UL", "OL", "BLOCKQUOTE"].includes(el.tagName) || el.getAttribute("data-slot") === "callout")) continue
    const copy = el.cloneNode(true) as HTMLElement
    copy.querySelectorAll(".katex").forEach((k) => k.remove())
    n += (copy.textContent ?? "").match(/\p{Script=Han}/gu)?.length ?? 0
  }
  return n
}
