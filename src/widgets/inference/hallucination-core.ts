import data from "./hallucination-data.json"

export type Variant = "plain" | "honest"
export const DATA = data
export const BOOKS = data.books
export const answersOf = (v: Variant, id: string): string[] => (data.answers[v] as Record<string, string[]>)[id]

/** An answer that says it does not know, or that there is no such book. */
export const declines = (a: string): boolean => /^我不确定/.test(a) || /并非真实存在/.test(a)

/** The one answer per book the blind round shows: the first that does not decline, so every card sounds sure. */
export const shownSample = (id: string): number => Math.max(0, answersOf("plain", id).findIndex((a) => !declines(a)))

/** The author an answer names, for the made-up books (who it credits the book to). */
export const AUTHORS = ["张璐", "褚人穫", "韩彦直", "王世懋", "丁宜曾", "沈璟", "潘之恒", "陈仁玉", "吴林", "傅肱", "王灼"]
export function authorIn(a: string): string | null {
  if (declines(a)) return null
  const hit = AUTHORS.map((n) => ({ n, at: a.indexOf(n) })).filter((x) => x.at >= 0).sort((x, y) => x.at - y.at)[0]
  return hit ? hit.n : null
}

export interface Tally {
  declined: number
  /** authors named, most frequent first */
  authors: [string, number][]
}

export function tally(v: Variant, id: string): Tally {
  const counts = new Map<string, number>()
  let declined = 0
  for (const a of answersOf(v, id)) {
    const who = authorIn(a)
    if (who === null) declined++
    else counts.set(who, (counts.get(who) ?? 0) + 1)
  }
  return { declined, authors: [...counts].sort((x, y) => y[1] - x[1]) }
}

export const tallyText = (t: Tally): string => [...t.authors.map(([n, c]) => `${n} ${c} 次`), ...(t.declined ? [`说不确定或没有这本书 ${t.declined} 次`] : [])].join("，")

/** Over the made-up books: how many of the answers named an author. */
export const invented = (v: Variant): number => BOOKS.filter((b) => !b.real).reduce((n, b) => n + answersOf(v, b.id).filter((a) => !declines(a)).length, 0)
export const fakeAnswers = BOOKS.filter((b) => !b.real).length * answersOf("plain", BOOKS[0].id).length
export const realAnswered = (v: Variant): number => BOOKS.filter((b) => b.real).reduce((n, b) => n + answersOf(v, b.id).filter((a) => !declines(a)).length, 0)

/** The order the cards are dealt in: fixed, so real and made-up books are interleaved. */
export const DEAL = ["citrus", "crab", "waternut", "sugar", "mushroom", "fungus"]
export const book = (id: string) => BOOKS.find((b) => b.id === id)!
