import { DIGITS, DIMS, FIT_IMAGES, K_MAX, fewestFor, fewestForTrain, kept, trainKept } from "./digits"
import { f2, fLoss, pct1 } from "./format"
import { DATA, bestOfStarts, makeup, run, startCentres } from "./kmeans"
import { CLOUD_PCA } from "./pca2"

/*
 * Numbers the classic/unsupervised text quotes, computed from the same functions and data as the experiments and the
 * film, so the prose cannot drift from what the widgets show. <UnsupNum k="badLoss" /> in the MDX.
 */

/** The film's two runs on the three blobs: a start that ends in the three blobs, and one that does not. */
export const GOOD_START = 1
export const BAD_START = 3

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const good = run("blobs", 3, GOOD_START)
  const bad = run("blobs", 3, BAD_START)
  const firstAssign = good.states.find((s) => s.phase === "assign")!
  const best = (k: number) => bestOfStarts("blobs", k).best.final
  const moons2 = Array.from({ length: 10 }, (_, i) => {
    const r = run("moons", 2, i + 1)
    const m = makeup("moons", r.states[r.states.length - 1].groups!, 2)
    // the fewest points of the minority moon in either group
    return Math.min(...m.map((row) => Math.min(...row)))
  })
  cache = {
    blobsN: String(DATA.blobs.points.length),
    moonsN: String(DATA.moons.points.length),
    goodFrom: fLoss(firstAssign.loss!),
    goodTo: fLoss(good.final),
    goodRounds: String(good.rounds),
    badStart: String(BAD_START),
    badLoss: fLoss(bad.final),
    best1: fLoss(best(1)),
    best2: fLoss(best(2)),
    best3: fLoss(best(3)),
    best4: fLoss(best(4)),
    best6: fLoss(best(6)),
    bestRow: [1, 2, 3, 4, 5, 6].map((k) => fLoss(best(k))).join("、"),
    moonsMixMin: String(Math.min(...moons2)),
    // PCA on the plane (the film's cloud)
    cloudShare: `${Math.round(CLOUD_PCA.share * 100)}%`,
    // the digits
    dims: String(DIMS),
    nDigits: String(DIGITS.length),
    fitImages: FIT_IMAGES.toLocaleString("en-US"),
    kMax: String(K_MAX),
    kept1: pct1(kept(1)),
    kept2: pct1(kept(2)),
    kept5: pct1(kept(5)),
    kept20: pct1(kept(20)),
    keptMax: pct1(kept(K_MAX)),
    half: String(fewestFor(0.5)),
    halfTrain: String(fewestForTrain(0.5)),
    trainKept2: pct1(trainKept(2)),
    ninetyTrain: String(fewestForTrain(0.9)),
    evenHalf: String(DIMS / 2),
    goodStartCentres: startCentres(DATA.blobs.points, 3, GOOD_START)
      .map((p) => `(${f2(p[0])}, ${f2(p[1])})`)
      .join("、"),
  }
  return cache
}

/** The guess before the digits experiment: the fewest directions that keep half of the 200 images' variance. */
export const HALF_ANSWER = fewestFor(0.5)!
export const guessFormat = (v: number) => `${Math.round(v)} 个`

export type UnsupKey = keyof ReturnType<typeof values>

export function unsupValue(k: UnsupKey): string {
  const v = values()[k]
  if (v === undefined) throw new Error(`UnsupNum: no number called ${k}`)
  return v
}

/** One number from this lesson's experiments, inline in the text. */
export function UnsupNum({ k }: { k: UnsupKey }) {
  return <span className="tabular">{unsupValue(k)}</span>
}
