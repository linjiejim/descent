/*
 * Counting the course's poem corpus for math/probability: which character sits right after (or right before) which,
 * inside one five-character line of 《全唐诗》's 五言绝句 (public/data/corpus/tang-wujue.json). Pure functions, no
 * I/O: scripts/data/math/probability-corpus.ts runs them on the file and writes the small table the lesson ships
 * (probability-corpus.ts); probability.test.tsx runs them again on the same file and checks the table.
 *
 * A "pair" is two neighbouring characters in one line: a line of five has four. Pairs never cross a comma or a
 * full stop, so "前一个字" always means the character before it in the same line.
 */

/** A poem as the corpus file stores it: [author, title, text]. */
export type Poem = readonly [string, string, string]

/** The characters the lesson's first experiment lets the reader pick, in the order of its buttons. */
export const CHOSEN = ["明", "月", "春", "风", "白", "青"] as const
export type Chosen = (typeof CHOSEN)[number]

/** The five-character lines of a poem's text, in order: 「床前看月光，疑是地上霜。」 → 床前看月光, 疑是地上霜. */
export function linesOf(text: string): string[] {
  return text.split(/[，。？！]/).filter((l) => l.length > 0)
}

/** Counts of the characters on one side of a given character, most frequent first (ties by code point). */
export interface Side {
  /** The neighbours, one character each, most frequent first. */
  chars: string
  /** How many times each one occurs there. */
  counts: number[]
}

export interface CorpusCounts {
  poems: number
  lines: number
  chars: number
  distinctChars: number
  pairs: number
  /** Distinct (first, second) pairs that occur. */
  distinctPairs: number
  /** For each chosen character: what follows it, what precedes it. */
  neighbours: Record<Chosen, { next: Side; prev: Side }>
  /** The character right after each 「明」 that has one, in the corpus's order (poem by poem, line by line). */
  mingNext: string
  /** Every pair's probability under the counted model P(second | first), multiplied in corpus order as float64. */
  allPairsProduct: number
  /** The same, summed as base-10 logarithms. */
  allPairsLog10: number
}

const byCount = (m: Map<string, number>): Side => {
  const rows = [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  return { chars: rows.map((r) => r[0]).join(""), counts: rows.map((r) => r[1]) }
}

export function countCorpus(poems: readonly Poem[]): CorpusCounts {
  const lines = poems.flatMap((p) => linesOf(p[2]))
  for (const l of lines) if ([...l].length !== 5) throw new Error(`not a five-character line: ${l}`)
  const next = new Map<string, Map<string, number>>()
  const prev = new Map<string, Map<string, number>>()
  const firsts = new Map<string, number>()
  const distinct = new Set<string>()
  const bump = (m: Map<string, Map<string, number>>, a: string, b: string) => {
    let row = m.get(a)
    if (!row) m.set(a, (row = new Map()))
    row.set(b, (row.get(b) ?? 0) + 1)
  }
  let mingNext = ""
  for (const l of lines) {
    const cs = [...l]
    for (const c of cs) distinct.add(c)
    for (let i = 0; i < 4; i++) {
      bump(next, cs[i], cs[i + 1])
      bump(prev, cs[i + 1], cs[i])
      firsts.set(cs[i], (firsts.get(cs[i]) ?? 0) + 1)
      if (cs[i] === "明") mingNext += cs[i + 1]
    }
  }
  // the counted model, scored on the very pairs it was counted from
  let product = 1
  let log10 = 0
  for (const l of lines) {
    const cs = [...l]
    for (let i = 0; i < 4; i++) {
      const p = next.get(cs[i])!.get(cs[i + 1])! / firsts.get(cs[i])!
      product *= p
      log10 += Math.log10(p)
    }
  }
  const neighbours = Object.fromEntries(CHOSEN.map((c) => [c, { next: byCount(next.get(c) ?? new Map()), prev: byCount(prev.get(c) ?? new Map()) }])) as CorpusCounts["neighbours"]
  return {
    poems: poems.length,
    lines: lines.length,
    chars: lines.length * 5,
    distinctChars: distinct.size,
    pairs: lines.length * 4,
    distinctPairs: [...next.values()].reduce((s, row) => s + row.size, 0),
    neighbours,
    mingNext,
    allPairsProduct: product,
    allPairsLog10: log10,
  }
}
