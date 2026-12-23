/* retrieval/rag: the recorded runs of rag-suite.ts, with what each stage had in hand. Lab, text and film read this. */
import runsFile from "./rag-runs.json"
import { itemOf } from "./rag-handbook"
import { CHUNKS, parsePicks, recall, type Candidate, type Size } from "./rag-pipeline"
import type { Summary, Trial } from "../../../scripts/data/agent/suite"

export const RUNS = runsFile as unknown as Summary
export const CASE_IDS = RUNS.cases.map((c) => c.id)

export const trialOf = (variant: Size | "none", id: string): Trial => RUNS.trials.find((t) => t.variant === variant && t.case === id)!

export interface Stages {
  candidates: Candidate[]
  /** Positions in `candidates` the reranker kept, best first. */
  picks: number[]
  /** How many of the question's key phrases are among the candidates, and among the chunks kept. */
  recalled: number
  kept: number
  needed: number
  trial: Trial
}

const count = (facts: string[], texts: string[]) => facts.filter((f) => texts.some((t) => t.includes(f))).length

export function stagesOf(size: Size, id: string): Stages {
  const item = itemOf(id)
  const chunks = CHUNKS[size]
  const candidates = recall(chunks, item.text)
  const trial = trialOf(size, id)
  const picks = parsePicks(trial.steps[0].text, candidates.length)
  return {
    candidates,
    picks,
    recalled: count(item.facts, candidates.map((c) => chunks[c.i].text)),
    kept: count(item.facts, picks.map((k) => chunks[candidates[k].i].text)),
    needed: item.facts.length,
    trial,
  }
}

export const rightCount = (variant: Size | "none") => RUNS.trials.filter((t) => t.variant === variant && t.ok).length
/** Input tokens of the answering call alone, over all eight questions. */
export const answerInput = (size: Size) => CASE_IDS.reduce((s, id) => s + trialOf(size, id).steps[1].input, 0)
