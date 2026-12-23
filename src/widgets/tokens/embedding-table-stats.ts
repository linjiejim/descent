import type { PlayModel } from "../start/play-model.ts"
import { makeLesson, ranking, rowOf, run, cosine, SENTENCE, PREFIX, POOL_MIN, FAR_RANK } from "./embedding-table.ts"

/* The numbers the text and the film quote: scripts/data/tokens/embedding-table-data.ts writes them to
 * embedding-table-data.ts, and the test recomputes them. */

/** The character the film follows through training, and the one never seen. */
export const FILM_CHAR = "二"

// + 0 turns −0 into 0, which is how the written file reads back
const round = (x: number, d = 4) => Math.round(x * 10 ** d) / 10 ** d + 0

export function computeData(play: PlayModel) {
  const l = makeLesson(play)
  const { table, initial, counts } = l
  const id = (c: string) => table.id.get(c)!
  const near = (t: typeof table, c: string, k: number) => ranking(t, id(c)).slice(0, k).map((n) => ({ ch: n.ch, cos: round(n.cos, 2) }))
  const never = table.chars.filter((c) => !"，。\n".includes(c) && !counts.train.get(c))
  let lowest = 1
  for (let a = 0; a < never.length; a++) for (let b = a + 1; b < never.length; b++) lowest = Math.min(lowest, cosine(table, id(never[a]), id(never[b])))
  // how often the three nearest rows are among a character's three most frequent neighbours in the poems
  let farPartners = 0
  let nearPartners = 0
  for (const c of l.pool) {
    const rank = new Map(ranking(table, id(c)).map((n, k) => [n.ch, k + 1]))
    const top = [...(counts.next.get(c) ?? [])].sort((a, b) => b[1] - a[1] || id(a[0]) - id(b[0])).slice(0, 3)
    farPartners += top.filter(([p]) => rank.get(p)! > FAR_RANK).length
    nearPartners += top.filter(([p]) => rank.get(p)! <= 3).length
  }
  const moved = run(play, "moved", 1)
  const only = run(play, "ids-only", 1)
  const original = run(play, "original", 1)
  const chars = Array.from(SENTENCE)
  const cells = (t: typeof table, c: string) => Array.from(rowOf(t, id(c)), (v) => round(v, 2))
  // the vector the model ends up with for the prefix: its dot product with a row is that token's score
  const { trace } = play.model.forward(original.ids, 1, original.ids.length, { trace: true, lastOnly: true })
  return {
    vocab: table.V,
    width: table.C,
    tableParams: table.V * table.C,
    params: play.params,
    sharePct: Math.round((100 * table.V * table.C) / play.params),
    pool: l.pool.length,
    poolMin: POOL_MIN,
    /** the sentence's characters, their numbers, and the first numbers of their rows */
    sentence: chars.map((c) => ({ ch: c, id: id(c), row: cells(table, c) })),
    /** the rows the film draws beside the ids it walks through */
    rows: Object.fromEntries(["\n", "。", FILM_CHAR, ...near(initial, FILM_CHAR, 3).map((n) => n.ch)].map((c) => [c, cells(table, c)])),
    last: Array.from(trace!.final, (v) => round(v, 2)),
    film: {
      ch: FILM_CHAR,
      id: id(FILM_CHAR),
      seen: counts.train.get(FILM_CHAR)!,
      before: near(initial, FILM_CHAR, 3),
      after: near(table, FILM_CHAR, 3),
      rowBefore: cells(initial, FILM_CHAR),
      rowAfter: cells(table, FILM_CHAR),
      beforeRows: near(initial, FILM_CHAR, 3).map((n) => cells(initial, n.ch)),
      afterRows: near(table, FILM_CHAR, 3).map((n) => cells(table, n.ch)),
    },
    never: { count: never.length, example: never[0], near: ranking(table, id(never[0])).slice(0, 3).map((n) => ({ ch: n.ch, cos: round(n.cos, 3) })), lowest: round(lowest, 3) },
    partners: { far: round(farPartners / l.pool.length, 1), near: round(nearPartners / l.pool.length, 1), farRank: FAR_RANK },
    prefix: PREFIX,
    ids: { original: original.ids, moved: moved.ids },
    top: original.top.slice(0, 4).map((s) => ({ ch: s.ch, score: round(s.score, 2), pct: round(s.p * 100, 1) })),
    topRows: original.top.slice(0, 4).map((s) => cells(table, s.ch)),
    changed: { moved: moved.changed, only: only.changed },
    text: { original: original.text, only: only.text },
  }
}

export type TableData = ReturnType<typeof computeData>