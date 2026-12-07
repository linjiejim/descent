/*
 * One set of formatters and colours for classic/trees: the experiments, the numbers in the text and the film, so a
 * number reads the same in all three.
 */
import { percent, trace } from "@/lab"

/** Accuracy as a percentage with one decimal: 87.3%. */
export const fAcc = (a: number) => percent(a, 1)

/** Accuracy as a whole percentage, the way the film says it: 87%. */
export const fAccWhole = (a: number) => `${Math.round(a * 100)}%`

/** A Gini impurity or a threshold: three decimals with a real minus sign. */
export const f3 = (v: number) => (Math.abs(v) < 5e-4 ? "0.000" : (v < 0 ? "−" : "") + Math.abs(v).toFixed(3))

/** The two classes, here and in the film: 0 teal circles, 1 pink triangles (the shape carries the class too). */
export const CLASS_C = [trace.second, trace.third] as const
export const CLASS_NAME = ["类别 0", "类别 1"] as const
/** The cuts a tree makes. */
export const CUT_C = "var(--foreground)"
/** Training accuracy and test accuracy, in the readouts and the curves (the colours 过拟合 gives them). */
export const TRAIN_C = trace.data
export const TEST_C = trace.fourth
