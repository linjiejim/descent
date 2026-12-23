/* retrieval/agentic-search: the recorded runs, graded by the same function that grades the reader. */
import runsFile from "./agentic-search-runs.json"
import { grade } from "./rag-handbook"
import { CASE_IDS } from "./agentic-search-tools"
import type { Summary, Trial } from "../../../scripts/data/agent/suite"

export const RUNS = runsFile as unknown as Summary
export type Way = "fixed" | "agent"

export const trialOf = (way: Way, id: string): Trial => RUNS.trials.find((t) => t.variant === way && t.case === id)!

export const toolCalls = (t: Trial) => t.steps.reduce((s, x) => s + x.calls.length, 0)
export const okOf = (t: Trial) => grade(t.case, t.answer).ok

export function totals(way: Way) {
  const all = CASE_IDS.map((id) => trialOf(way, id))
  return {
    right: all.filter(okOf).length,
    n: all.length,
    modelCalls: all.reduce((s, t) => s + t.modelCalls, 0),
    toolCalls: all.reduce((s, t) => s + toolCalls(t), 0),
    input: all.reduce((s, t) => s + t.inputTokens, 0),
  }
}
