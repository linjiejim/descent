import { catVar } from "jim-learn/kit/lib"

/*
 * Colours carry meaning across the whole course, so a learner can read any widget at a glance. They come from
 * the theme's categorical pairs (data colours), never hex, so they hold up in dark mode. Colour is never the
 * only signal: series have legends, readouts have labels, reference lines are dashed.
 *
 * The shape of this file (a `trace` map + SERIES_COLORS + DEFAULT_SIGNAL) is shared with the other courses
 * in the series; the meanings are this course's own. These are a working default: change them when the
 * widgets settle. src/course.ts hands SERIES_COLORS and DEFAULT_SIGNAL to the kit's <Plot> and <Timing>.
 */
export const trace = {
  /** Data and inputs: samples, tokens, the thing being fed in. */
  data: catVar("blue"),
  /** Loss and error being driven down: the descent itself. */
  loss: catVar("orange"),
  /** Wrong predictions, divergence, failures. */
  error: catVar("red"),
  /** Correct predictions, a target met. */
  good: catVar("green"),
  /** Parameters: weights, the model's learned state. */
  weights: catVar("purple"),
  /** A second, third and fourth quantity when a plot compares several. */
  second: catVar("teal"),
  third: catVar("pink"),
  fourth: catVar("amber"),
  /** Theory or reference curves (drawn dashed), things in the background. */
  theory: "var(--muted-foreground)",
  ref: "var(--faint-foreground)",
} as const

/** Series colours in the order plots hand them out when a series names none. */
export const SERIES_COLORS = [trace.data, trace.loss, trace.second, trace.third, trace.fourth, trace.weights, trace.error]

/** The colour <Timing> draws a signal in when it names none. Every course's colors.ts exports one. */
export const DEFAULT_SIGNAL = trace.data
