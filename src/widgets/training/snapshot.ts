import { CASES, DATA, EVAL_EVERY, FILM_SETUPS, RECIPE, RESCUE_START, TINY, TINY_SHUFFLED, accuracy, deadNeuronIdx, probGrid, runTo, type Setup } from "./debugging.ts"

/*
 * The runs the film draws and the lesson's text quotes, trained to the end once, off the page: debugging-runs.json
 * (written by scripts/data/training/debugging-runs.ts). A page that drew them live would train eight networks
 * before the film could show its first frame. The experiments do not read it: they train live, the same setups
 * with the same seeds, and debugging.test.tsx retrains every run here and checks the file is what they give.
 */

export const SNAPSHOT_SETUPS = {
  ...FILM_SETUPS,
  tiny: TINY,
  tinyShuffled: TINY_SHUFFLED,
  ...Object.fromEntries(CASES.map((c) => [`case${c.id}`, c.setup])),
  cure2: CASES[1].cure,
  // the rescue's start with one change (the text's examples), and two rates between the ones the film shows
  fixSteps: { ...RESCUE_START, steps: 200 },
  fixLr: { ...RESCUE_START, lr: 0.002 },
  fixSmall: { ...RESCUE_START, width: 4 },
  lr03: { ...RECIPE, lr: 0.03 },
  lr05: { ...RECIPE, lr: 0.05 },
} satisfies Record<string, Setup>

export type SnapshotKey = keyof typeof SNAPSHOT_SETUPS

export interface SnapshotRun {
  /** training loss at every step, 5 decimals */
  train: number[]
  /** validation loss every EVAL_EVERY steps, 5 decimals */
  val: number[]
  /** neurons outputting 0 on every training point, per hidden layer, after the last step */
  dead: number[]
  /** which neurons they are, per hidden layer */
  deadIdx: number[][]
  /** the step the validation loss was lowest at, found on the unrounded values (the 5-decimal `val` can tie) */
  valMinStep: number
  /** validation accuracy after the last step */
  valAcc: number
}

/** The healthy run's P(class 1) on a GRID_N × GRID_N grid over BOX (row 0 at the bottom), 3 decimals: the film's map. */
export const GRID_N = 40

const r5 = (v: number) => Math.round(v * 1e5) / 1e5

export function snapshotRun(setup: Setup): SnapshotRun {
  const r = runTo(setup)
  const deadIdx = deadNeuronIdx(r.net, DATA.train.points.slice(0, setup.trainN ?? DATA.train.points.length))
  const valMinStep = r.val.indexOf(Math.min(...r.val)) * EVAL_EVERY
  return { train: r.train.map(r5), val: r.val.map(r5), dead: deadIdx.map((d) => d.length), deadIdx, valMinStep, valAcc: accuracy(r.net, DATA.val) }
}

export function takeSnapshot() {
  const runs = Object.fromEntries(Object.entries(SNAPSHOT_SETUPS).map(([k, s]) => [k, snapshotRun(s)])) as Record<SnapshotKey, SnapshotRun>
  const grid = Array.from(probGrid(runTo(FILM_SETUPS.healthy).net, GRID_N), (p) => Math.round(p * 1000) / 1000)
  return { runs, grid }
}

/** The same summary as debugging.ts's summarize, from a snapshot run's arrays (what the text and the film quote). */
export function summarizeSnapshot(r: SnapshotRun) {
  const valMin = Math.min(...r.val)
  const trainMax = Math.max(...r.train)
  return {
    trainStart: r.train[0],
    trainEnd: r.train[r.train.length - 1],
    valStart: r.val[0],
    valEnd: r.val[r.val.length - 1],
    valMin,
    valMinStep: r.valMinStep,
    trainMax,
    trainMaxStep: r.train.indexOf(trainMax),
    valAcc: r.valAcc,
    dead: r.dead,
  }
}
