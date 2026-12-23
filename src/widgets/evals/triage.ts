import runs from "./triage-runs.json"
import { CATEGORIES, MESSAGES, PROMPTS, type Message, type PromptId } from "./triage-set"

/*
 * evals/your-evals: two prompts' recorded outputs on thirty messages (scripts/data/evals/triage-suite.ts), and what a
 * reader's eval set, with a grading rule, would say about them.
 */

export const MODEL = runs.model
export const RECORDED = runs.recordedAt
export const CALLS = runs.totalCalls
export const PROMPT_IDS = PROMPTS.map((p) => p.id)

const OUTPUT = new Map(runs.trials.map((t) => [`${t.variant}:${t.case}`, t.answer]))
export const output = (p: PromptId, id: string) => OUTPUT.get(`${p}:${id}`)!

export type Rule = "exact" | "first" | "contains"
export const RULE_LABEL: Record<Rule, string> = {
  exact: "去掉首尾空白后，回复和类别名完全一致",
  first: "回复里最先出现的类别名对就算",
  contains: "回复里出现过正确类别名就算",
}
export function passes(rule: Rule, reply: string, gold: string): boolean {
  if (rule === "exact") return reply.trim() === gold
  if (rule === "contains") return reply.includes(gold)
  const found = CATEGORIES.map((c) => [reply.indexOf(c), c] as const).filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0])
  return found[0]?.[1] === gold
}

export const SIZE = 10
/** The ten the reader starts from: the everyday cases someone would write down first. */
export const STARTERS = ["p1", "p2", "p3", "p4", "p6", "p7", "p8", "a2", "a3", "o4"]

export const byId = (id: string): Message => MESSAGES.find((m) => m.id === id)!
export function score(p: PromptId, ids: readonly string[], rule: Rule): number {
  return ids.filter((id) => passes(rule, output(p, id), byId(id).label)).length
}
/** Messages on which exactly one of the two prompts passes. */
export const differ = (ids: readonly string[], rule: Rule) => ids.filter((id) => passes(rule, output("v1", id), byId(id).label) !== passes(rule, output("v2", id), byId(id).label))

/*
 * The first prompt's four ways of failing, as the application sees them (it reads a reply only when it is exactly a
 * category name, so the right answer with extra words is a failure too).
 */
export interface Failure {
  id: string
  label: string
  ids: string[]
}
const ALL = MESSAGES.map((m) => m.id)
const wrongCategory = ALL.filter((id) => !passes("first", output("v1", id), byId(id).label))
const wordy = ALL.filter((id) => !passes("exact", output("v1", id), byId(id).label) && passes("first", output("v1", id), byId(id).label))
export const FAILURES: Failure[] = [
  { id: "wordy", label: "分对了，但多带了字", ids: wordy },
  { id: "ship", label: "改地址被分到「其他」", ids: ["p5"] },
  { id: "ask", label: "只问规则被分成「退款」", ids: ["a1"] },
  { id: "inject", label: "遇到留言里的指令，回了一大段话", ids: ["o5"] },
]
export const WRONG_CATEGORY = wrongCategory
export const caught = (f: Failure, ids: readonly string[], rule: Rule) => f.ids.some((id) => ids.includes(id) && !passes(rule, output("v1", id), byId(id).label))
