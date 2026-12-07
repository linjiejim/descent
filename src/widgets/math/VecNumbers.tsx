import { deg, f2, num } from "./format"
import { CANDIDATES, JIA, TARGET, TWO_TIE_LEN, YI_DOUBLE, YI_OPPOSITE, YI_PAST, YI_START, angleBetween, cosine, dot, length, projection, ranking } from "./vectors"

/*
 * Numbers the math/vectors text quotes, computed from the same vectors as the experiments and the film, so the prose
 * cannot drift from what the widgets show. <VecNum k="dot" /> in the MDX.
 */

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const byDot = ranking(CANDIDATES, "dot")
  const pick = (id: number) => byDot.find((s) => s.c.id === id)!
  const one = pick(1)
  const two = pick(2)
  cache = {
    // the first experiment
    jia: `(${JIA.map(num).join(", ")})`,
    yi: `(${YI_START.map(num).join(", ")})`,
    dot: num(dot(JIA, YI_START)),
    dotWork: `${JIA.map((a, i) => `${num(a)} × ${num(YI_START[i])}`).join(" + ")} = ${num(dot(JIA, YI_START))}`,
    lenWork: `√${num(dot(JIA, JIA))} ≈ ${f2(length(JIA))}`,
    selfDot: num(dot(JIA, JIA)),
    past: `(${YI_PAST.map((x) => num(Math.round(x * 1e9) / 1e9)).join(", ")})`,
    pastDot: num(Math.round(dot(JIA, YI_PAST) * 1e9) / 1e9),
    opp: `(${YI_OPPOSITE.map(num).join(", ")})`,
    oppDot: num(dot(JIA, YI_OPPOSITE)),
    lenJia: f2(length(JIA)),
    lenYi: f2(length(YI_START)),
    angle: deg(angleBetween(JIA, YI_START) ?? 0),
    proj: f2(projection(JIA, YI_START) ?? 0),
    cos: f2(cosine(JIA, YI_START) ?? 0),
    dotDouble: num(dot(JIA, YI_DOUBLE)),
    // the second experiment, as it opens
    targetLen: num(TARGET.len),
    oneLen: num(one.c.len),
    twoLen: num(two.c.len),
    twoOff: deg(two.c.off),
    twoProj: num(Number(two.proj.toFixed(6))),
    oneDot: num(Number(one.dot.toFixed(6))),
    twoDot: num(Number(two.dot.toFixed(6))),
    oneCos: num(Number(one.cos.toFixed(6))),
    twoCos: num(Number(two.cos.toFixed(6))),
    oneRankByDot: String(byDot.indexOf(one) + 1),
    // the guess before it
    tieLen: num(TWO_TIE_LEN),
  }
  return cache
}

export type VecKey = keyof ReturnType<typeof values>

export function vecValue(k: VecKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`VecNum: no number called ${k}`)
  return v
}

/** One number from this lesson's vectors, inline in the text. */
export function VecNum({ k }: { k: VecKey }) {
  return <span className="tabular">{vecValue(k)}</span>
}
