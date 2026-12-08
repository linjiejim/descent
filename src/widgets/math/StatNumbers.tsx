import { pct, pct1, pts, pts2 } from "./stat-format"
import { DEFAULT_N, TRUE_P, Z95, batch, countPmf, coverage, exactCoverage, exam, intervalOf, rightChance, standardError } from "./statistics"

/*
 * Numbers the math/statistics text quotes, computed from the same simulation as the experiments and the film, so the
 * prose cannot drift from what the widgets show. <StatNum k="se100" /> in the MDX.
 */

/** The normal distribution's CDF, by the Abramowitz–Stegun 7.1.26 erf (error under 1.5e−7): enough for a percent. */
export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2
}

/** The finite-population correction √((N − n)/(N − 1)). */
export const fpc = (pool: number, n: number) => Math.sqrt((pool - n) / (pool - 1))

/** Exactly, from the binomial: how often the ±1.96 interval covers a true accuracy `p` when an exam has n questions (the true accuracy is not always 70%). */
export function exactCoverageAt(n: number, p: number): number {
  let s = 0
  for (let k = 0; k <= n; k++) if (intervalOf(0, k, n, Z95, p).covers) s += countPmf(n, p, k)
  return s
}

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const se = (n: number) => standardError(TRUE_P, n)
  const first = exam(0, DEFAULT_N)
  const at400 = exam(0, 400)
  // a new exam's estimate falls inside an old exam's 95% interval: the difference of two independent estimates has √2
  // standard errors, so on average the chance is P(|Z| < 1.96/√2)
  const newInOld = 2 * normalCdf(Z95 / Math.SQRT2) - 1
  cache = {
    trueP: pct(TRUE_P),
    n: String(DEFAULT_N),
    exam0Right: String(first.right),
    exam0Est: pct(first.est),
    se100: pts(se(100)),
    se100x: pts2(se(100)),
    se400: pts(se(400)),
    se400x: pts2(se(400)),
    se1000: pts(se(1000)),
    se1000x: pts2(se(1000)),
    se1000linear: pts(se(100) / 10),
    se1600: pts(se(1600)),
    sqrt10: Math.sqrt(10).toFixed(2),
    seFrom0x: pts2(first.se),
    ci0Half: pts(Z95 * first.se),
    ci0Lo: pct1(first.lo),
    ci0Hi: pct1(first.hi),
    fpc: fpc(10000, 400).toFixed(2),
    fpcLargePool: fpc(1_000_000, 400).toFixed(4),
    se400fpc: pts2(se(400) * fpc(10000, 400)),
    se400LargePool: pts2(se(400) * fpc(1_000_000, 400)),
    se400work: `√(${TRUE_P} × ${Math.round((1 - TRUE_P) * 100) / 100} ÷ 400) ≈ ${pts2(se(400))}`,
    exactCov100: pct1(exactCoverage(100)),
    exactCov50: pct1(exactCoverage(50)),
    waldLow: pct1(exactCoverageAt(200, 0.04)),
    easyP: pct(rightChance("easy")),
    easyCov25: String(coverage(batch(0, 25, "easy"))),
    easyCov100: String(coverage(batch(0, 100, "easy"))),
    easyCov1600: String(coverage(batch(0, 1600, "easy"))),
    q400Right: String(at400.right),
    q400Est: pct(at400.est),
    q400Lo: pct1(at400.lo),
    q400Hi: pct1(at400.hi),
    newInOld: pct(Math.round(newInOld * 100) / 100),
  }
  return cache
}

export type StatKey = keyof ReturnType<typeof values>

export function statValue(k: StatKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`StatNum: no number called ${k}`)
  return v
}

/** One number from this lesson's simulation, inline in the text. */
export function StatNum({ k }: { k: StatKey }) {
  return <span className="tabular">{statValue(k)}</span>
}
