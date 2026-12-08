import snapshot from "./debugging-runs.json"
import { CASES, CHANCE, CASE_STEPS, DATA_RECIPE, FEW_POINTS, RECIPE, RESCUE_GOAL, RESCUE_START, TINY } from "./debugging"
import { fLoss, fLr, fPct } from "./debug-format"
import { summarizeSnapshot, type SnapshotKey, type SnapshotRun } from "./snapshot"

/*
 * The numbers the lesson's text quotes, read from the runs snapshot (debugging-runs.json) and formatted with the
 * experiments' formatters. debugging.test.tsx retrains every run in the snapshot and checks it matches, so these are
 * what the experiments show. <DbgNum k="chance" /> in the MDX.
 */

export const runs = snapshot.runs as Record<SnapshotKey, SnapshotRun>
export const S = (k: SnapshotKey) => summarizeSnapshot(runs[k])

let cache: Record<string, string> | null = null

function values(): Record<string, string> {
  if (cache) return cache
  const v: Record<string, string> = {
    chance: fLoss(CHANCE),
    startLoss: fLoss(S("healthy").trainStart),
    recipeLr: fLr(RECIPE.lr),
    recipeWidth: String(RECIPE.width),
    healthyValEnd: fLoss(S("healthy").valEnd),
    healthyTrainEnd: fLoss(S("healthy").trainEnd),
    healthyAcc: fPct(S("healthy").valAcc),
    trainN: String(DATA_RECIPE.train),
    valN: String(DATA_RECIPE.val),
    fewN: String(FEW_POINTS),
    caseSteps: String(CASE_STEPS),
    // the 20-point check
    tinyN: String(TINY.trainN),
    tinySteps: String(TINY.steps),
    tinyTrain: fLoss(S("tiny").trainEnd),
    tinyVal: fLoss(S("tiny").valEnd),
    tinyValMin: fLoss(S("tiny").valMin),
    tinyValMinStep: String(S("tiny").valMinStep),
    tinyAcc: fPct(S("tiny").valAcc),
    tinyRatio: (S("tiny").valEnd / CHANCE).toFixed(2),
    tinyShTrain: fLoss(S("tinyShuffled").trainEnd),
    tinyShVal: fLoss(S("tinyShuffled").valEnd),
    // the rescue's start
    goal: fLoss(RESCUE_GOAL),
    startLr: fLr(RESCUE_START.lr),
    startWidth: String(RESCUE_START.width),
    startSteps: String(RESCUE_START.steps),
    longValMin: fLoss(S("long").valMin),
    longValMinStep: String(S("long").valMinStep),
    longValEnd: fLoss(S("long").valEnd),
    longTrainEnd: fLoss(S("long").trainEnd),
    cure2ValEnd: fLoss(S("cure2").valEnd),
    fixStepsVal: fLoss(S("fixSteps").valEnd),
    fixLrVal: fLoss(S("fixLr").valEnd),
    fixSmallVal: fLoss(S("fixSmall").valEnd),
    lr03TrainEnd: fLoss(S("lr03").trainEnd),
    lr05TrainEnd: fLoss(S("lr05").trainEnd),
    // the film's runs
    bigDead1: String(S("big").dead[0]),
    bigDead2: String(S("big").dead[1]),
    healthyDead1: String(S("healthy").dead[0]),
    healthyDead2: String(S("healthy").dead[1]),
  }
  for (const c of CASES) {
    const s = S(`case${c.id}` as SnapshotKey)
    v[`c${c.id}Lr`] = fLr(c.setup.lr)
    v[`c${c.id}Width`] = String(c.setup.width)
    v[`c${c.id}TrainEnd`] = fLoss(s.trainEnd)
    v[`c${c.id}ValEnd`] = fLoss(s.valEnd)
    v[`c${c.id}ValMin`] = fLoss(s.valMin)
    v[`c${c.id}ValMinStep`] = String(s.valMinStep)
    v[`c${c.id}TrainMax`] = fLoss(s.trainMax)
    v[`c${c.id}Acc`] = fPct(s.valAcc)
    v[`c${c.id}Dead`] = `${s.dead[0]} 和 ${s.dead[1]}`
  }
  cache = v
  return v
}

export function dbgValue(k: string): string {
  const x = values()[k]
  if (x === undefined) throw new Error(`DbgNum: no number called ${k}`)
  return x
}

/** One number from this lesson's runs, inline in the text. */
export function DbgNum({ k }: { k: string }) {
  return <span className="tabular">{dbgValue(k)}</span>
}
