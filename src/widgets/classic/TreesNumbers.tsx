/*
 * The numbers classic/trees quotes in its text, rendered from the same models the experiments run, so the prose and
 * the experiment can't drift apart. In MDX: <TreesNum k="deepTest" />.
 */
import { BOOST, DATA_RECIPE, FOREST, MAX_DEPTH, testSet, trainSet } from "./trees"
import {
  BOOST_DEPTH,
  BOOST_FEW,
  BOOST_MANY,
  BOOT_TRIES,
  DEEP,
  FOREST_FEW,
  FOREST_MANY,
  TURN,
  accuracyOf,
  bestTreeDepth,
  boostCurve,
  grownDepth,
  bootTestAccuracies,
  leavesAt,
  leftOutShare,
  pureDepth,
  rootCut,
} from "./trees-lab"
import { f3, fAcc, fAccWhole } from "./trees-format"

const tree = (depth: number, deg = 0) => ({ model: "tree" as const, depth, count: 1, deg })
const forest = (count: number, depth = DEEP, deg = 0) => ({ model: "forest" as const, depth, count, deg })
const boost = (count: number) => ({ model: "boost" as const, depth: BOOST_DEPTH, count })

/** The best test reading of the boosting (learning rate 0.1) over 1 … 200 trees of this depth. */
const boostPeak = (depth: number) => Math.max(...boostCurve("test", depth))

const VALUES: Record<string, () => string> = {
  nTrain: () => String(DATA_RECIPE.nTrain),
  nTest: () => String(DATA_RECIPE.nTest),
  flippedTrain: () => String(trainSet().filter((p) => p.y !== p.clean).length),
  flippedTest: () => fAcc(testSet().filter((p) => p.y !== p.clean).length / DATA_RECIPE.nTest),
  maxDepth: () => String(MAX_DEPTH),
  // the first cut
  rootX: () => f3(rootCut().threshold),
  rootN1: () => String(rootCut().ones),
  rootBefore: () => f3(rootCut().before),
  rootLeftN: () => String(rootCut().left.n),
  rootLeft1: () => String(rootCut().left.ones),
  rootLeftGini: () => {
    const r = rootCut()
    return f3(2 * (r.left.ones / r.left.n) * (1 - r.left.ones / r.left.n))
  },
  rootRightN: () => String(rootCut().right.n),
  rootRight1: () => String(rootCut().right.ones),
  rootRightGini: () => {
    const r = rootCut()
    return f3(2 * (r.right.ones / r.right.n) * (1 - r.right.ones / r.right.n))
  },
  rootAfter: () => f3(rootCut().after),
  // one tree
  bestDepth: () => String(bestTreeDepth()),
  bestTest: () => fAcc(accuracyOf(tree(bestTreeDepth()), "test")),
  bestLeaves: () => String(leavesAt(bestTreeDepth())),
  pureDepth: () => String(pureDepth()),
  deepTest: () => fAcc(accuracyOf(tree(DEEP), "test")),
  deepLeaves: () => String(leavesAt(DEEP)),
  bootTries: () => String(BOOT_TRIES),
  bootLow: () => fAccWhole(Math.min(...bootTestAccuracies())),
  bootHigh: () => fAccWhole(Math.max(...bootTestAccuracies())),
  // the forest
  forestFew: () => String(FOREST_FEW),
  forestMany: () => String(FOREST_MANY),
  forestFewTest: () => fAcc(accuracyOf(forest(FOREST_FEW), "test")),
  forestManyTest: () => fAcc(accuracyOf(forest(FOREST_MANY), "test")),
  forestManyTrain: () => fAcc(accuracyOf(forest(FOREST_MANY), "train")),
  forestOneTest: () => fAcc(accuracyOf(forest(1), "test")),
  forestNextTest: () => fAcc(accuracyOf(forest(FOREST_FEW + 1), "test")),
  forestNext: () => String(FOREST_FEW + 1),
  boostPeak1: () => fAcc(boostPeak(1)),
  boostPeak3: () => fAcc(boostPeak(3)),
  boostPeak8: () => fAcc(boostPeak(8)),
  leafPathDepth: () => String(grownDepth()),
  leftOut: () => fAcc(leftOutShare()),
  mtry: () => String(FOREST.mtry),
  // the boosting
  lr: () => String(BOOST.learningRate),
  boostDepth: () => String(BOOST_DEPTH),
  boostFew: () => String(BOOST_FEW),
  boostMany: () => String(BOOST_MANY),
  boostFewTest: () => fAcc(accuracyOf(boost(BOOST_FEW), "test")),
  boostFewTrain: () => fAcc(accuracyOf(boost(BOOST_FEW), "train")),
  boostManyTest: () => fAcc(accuracyOf(boost(BOOST_MANY), "test")),
  boostManyTrain: () => fAcc(accuracyOf(boost(BOOST_MANY), "train")),
  // turned
  turn: () => `${TURN}°`,
  turnForest: () => fAcc(accuracyOf(forest(FOREST_MANY, DEEP, TURN), "test")),
  turnTree: () => fAcc(accuracyOf(tree(bestTreeDepth(), TURN), "test")),
  turnPureDepth: () => String(pureDepth(TURN)),
  turnLeaves: () => String(leavesAt(DEEP, TURN)),
  // the ceiling: the rule itself on the test set
  ceiling: () => fAcc(testSet().filter((p) => p.y === p.clean).length / DATA_RECIPE.nTest),
}

/** One number as the text shows it. Exported for the tests. */
export function treesValue(k: string): string {
  const v = VALUES[k]
  if (!v) throw new Error(`TreesNum: no number called "${k}"`)
  return v()
}

export function TreesNum({ k }: { k: string }) {
  return <span className="tabular">{treesValue(k)}</span>
}
