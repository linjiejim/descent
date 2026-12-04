/**
 * Messages between the page and the training worker. The page sends TrainerRequest, the worker answers with
 * TrainerEvent. Weights travel as an ArrayBuffer in the format described in serialize.ts (transferred, not copied).
 */
import type { SamplingOptions } from "../sampling.ts"
import type { TrainerSetup } from "../train.ts"

export interface RunOptions {
  /** send a progress event every this many steps (default 10) */
  reportEvery?: number
  /** generate a sample every this many steps (default 100; 0 = never) */
  sampleEvery?: number
  /** characters per sample (default 80) */
  sampleLength?: number
  /** what samples continue from (default "" = start of a line) */
  samplePrompt?: string
  sampling?: SamplingOptions
  /** compute validation loss every this many steps (default 0 = never; it costs a few forward passes) */
  evalEvery?: number
  /** stop on its own after this many steps (default: run until paused) */
  maxSteps?: number
}

export type TrainerRequest =
  /** build model, tokenizer and optimizer from the setup (replaces any previous run); answers "ready" */
  | { type: "init"; setup: TrainerSetup; run?: RunOptions }
  /** start (or continue) training */
  | { type: "start" }
  | { type: "pause" }
  | { type: "resume" }
  /** rebuild from the same setup (and the same seed unless given), back to step 0; answers "ready" */
  | { type: "reset"; seed?: number }
  /** do exactly n steps, then stop (for step-by-step lessons) */
  | { type: "step"; n?: number }
  /** answers "weights" with the current model */
  | { type: "export" }
  /** replace the weights with a saved model of the same shape and vocabulary; the optimizer state restarts */
  | { type: "load"; weights: ArrayBuffer }
  /** generate text now with the current weights; answers "sample" with the same id */
  | { type: "sample"; id: number; prompt: string; maxNewTokens: number; sampling?: SamplingOptions }

export type TrainerStatus = "idle" | "running" | "paused" | "done"

export type TrainerEvent =
  | {
      type: "ready"
      paramCount: number
      vocabSize: number
      /** the model's characters, in id order */
      chars: string[]
      trainTokens: number
      valTokens: number
      /** loss before any training (about ln(vocabSize) for a fresh model) */
      initialLoss: number
    }
  | {
      type: "progress"
      step: number
      /** loss of every step since the previous progress event, oldest first */
      losses: number[]
      /** mean of `losses` */
      loss: number
      /** validation loss, when evalEvery says this step gets one */
      valLoss?: number
      stepsPerSec: number
      tokensPerSec: number
    }
  | { type: "sample"; step: number; prompt: string; text: string; id?: number }
  | { type: "status"; status: TrainerStatus; step: number }
  | { type: "weights"; step: number; buffer: ArrayBuffer }
  | { type: "error"; message: string }
