/** How transformer/block writes its numbers, the same in the experiments, the film and the text. */
const minus = (s: string) => s.replace(/^-(?=0\.0*$)/, "").replace("-", "−")
export const fmt2 = (x: number) => minus(x.toFixed(2))
/** A character of the context as a label: the leading newline is a word. */
export const charName = (ch: string) => (ch === "\n" ? "换行" : ch)
/** The first `n` numbers of a vector, as the page writes a long vector. */
export const head = (v: ArrayLike<number>, n = 4) => `[${Array.from(v).slice(0, n).map(fmt2).join(", ")}, …]`
export const headTex = (v: ArrayLike<number>, n = 3) => `[${Array.from(v).slice(0, n).map((x) => x.toFixed(2)).join(",\\,")},\\,\\ldots]`
