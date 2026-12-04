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
