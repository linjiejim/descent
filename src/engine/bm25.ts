/*
 * Keyword retrieval: Okapi BM25 over tokenised documents, with the idf and the default k1 and b that Lucene's
 * BM25Similarity documents. No index, no stemming: every document is scored by a plain loop, fine for a few hundred.
 */

/** One token per Chinese character (and per run of Latin letters or digits); punctuation is dropped. */
export function charTokens(text: string): string[] {
  return text.toLowerCase().match(/\p{Script=Han}|[a-z0-9]+/gu) ?? []
}

export interface Bm25Options {
  k1?: number
  b?: number
}

// #region bm25
/** The score of every document for the query. A document sharing no token with the query scores 0. */
export function bm25(docs: string[][], query: string[], { k1 = 1.2, b = 0.75 }: Bm25Options = {}): number[] {
  const N = docs.length
  const avg = docs.reduce((s, d) => s + d.length, 0) / (N || 1) || 1
  const terms = [...new Set(query)]
  const df = terms.map((t) => docs.filter((d) => d.includes(t)).length)
  return docs.map((doc) =>
    terms.reduce((score, t, i) => {
      const tf = doc.filter((x) => x === t).length
      if (tf === 0) return score
      const idf = Math.log(1 + (N - df[i] + 0.5) / (df[i] + 0.5))
      return score + (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * doc.length) / avg))
    }, 0),
  )
}
// #endregion

/** Indices of the best k documents with a score above 0, best first (ties: the earlier document). */
export function topHits(scores: number[], k: number): number[] {
  return scores
    .map((s, i) => [s, i] as const)
    .filter(([s]) => s > 0)
    .sort((x, y) => y[0] - x[0] || x[1] - y[1])
    .slice(0, k)
    .map(([, i]) => i)
}
