import { trace } from "@/lab/colors"
import type { DecayMode, Method } from "./optimizers"

/** One colour per optimizer and per place the weight decay goes, the same in the experiments and the film. */
export const METHOD_COLORS: Record<Method, string> = { gd: trace.weights, momentum: trace.second, adam: trace.third }
export const DECAY_COLORS: Record<DecayMode, string> = { l2: trace.fourth, decoupled: trace.good }
