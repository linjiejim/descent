/* retrieval/rag-failures: the four recorded failures the reader investigates, and the recorded run after one change. */
import runsFile from "./rag-failures-runs.json"
import fixFile from "./rag-failures-fix-runs.json"
import agenticFile from "./agentic-search-runs.json"
import { HANDBOOK, OLD_LATE_FEE, grade, itemOf } from "./rag-handbook"
import { pipelinePassages } from "./agentic-search-tools"
import { FIX_LINES, gradeHard, hardOf, passages } from "./rag-failures-cases"
import { bm25, charTokens, topHits } from "@/engine/bm25"
import type { Summary } from "../../../scripts/data/agent/suite"

export const RUNS = runsFile as unknown as Summary
export const FIXES = fixFile as unknown as Summary
const AGENTIC = agenticFile as unknown as Summary

export const KINDS = ["没召回", "召回了没用上", "资料过期", "答案拼错"] as const
export type Kind = (typeof KINDS)[number]

export const KIND_TEXT: Record<Kind, string> = {
  没召回: "资料库里有正确段落，却没交给模型。",
  召回了没用上: "要靠的话就在资料里，回答没有照做。",
  资料过期: "检索到的那一版已经作废。",
  答案拼错: "依据大体用对了，拼出来的话自相矛盾或结论错。",
}

const answerOf = (s: Summary, variant: string, id: string) => s.trials.find((t) => t.variant === variant && t.case === id)!.answer

export interface Case {
  id: string
  question: string
  standard: string
  answer: string
  ok: boolean
  kind: Kind
  /** What the model was given, exactly. */
  material: string[]
  /** What the search over this index returns for the question, with scores; empty when no search was run. */
  searched: { title: string; score: number }[]
  /** The titles in the index this answer was made from. */
  index: string[]
  /** Phrases the answer rests on, as the rules stand now. */
  needed: string[]
  why: string
  change: string
  fixed: { answer: string; ok: boolean }
}

function scored(sections: typeof HANDBOOK, q: string) {
  const scores = bm25(
    sections.map((s) => charTokens(`${s.title}${s.text}`)),
    charTokens(q),
  )
  return topHits(scores, 3).map((i) => ({ title: sections[i].title, score: scores[i] }))
}

const current = HANDBOOK.map((s) => s.title)
const hard = (id: string) => ({ question: hardOf(id).text, standard: hardOf(id).answer, ok: gradeHard(id, answerOf(RUNS, "full", id)).ok, answer: answerOf(RUNS, "full", id), material: passages("full", ""), searched: [], index: current })
const fix = (id: string) => ({ answer: answerOf(FIXES, "fix", id), ok: (id === "saw" ? grade(id, answerOf(FIXES, "fix", id)) : gradeHard(id, answerOf(FIXES, "fix", id))).ok })

const drill = itemOf("drill")
const saw = itemOf("saw")
const drillFixed = AGENTIC.trials.find((t) => t.variant === "fixed" && t.case === "drill")!.answer
const drillAgent = AGENTIC.trials.find((t) => t.variant === "agent" && t.case === "drill")!.answer

export const CASES: Case[] = [
  {
    id: "c1",
    ...hard("h-gen"),
    kind: "答案拼错",
    needed: ["高压清洗机、发电机", "C 类 2 天", ...itemOf("monday").facts],
    why: "按本组约定，周六加两天是周一，闭馆顺延到周二。回答最后说不用交，开头却说「要交逾期费」。只看第一句的人会去交钱。程序第一版判分只找到「不算逾期」就放过了它。",
    change: `系统提示加一句「${FIX_LINES["h-gen"]}」`,
    fixed: fix("h-gen"),
  },
  {
    id: "c2",
    question: drill.text,
    standard: drill.answer,
    answer: drillFixed,
    ok: grade("drill", drillFixed).ok,
    kind: "没召回",
    material: pipelinePassages(drill.text),
    searched: scored(HANDBOOK, drill.text),
    index: current,
    needed: drill.facts,
    why: "「电钻属于 B 类」写在工具分级那段，一次关键词检索没把它排进前三。模型照实说了无法确定。",
    change: "换成 Agent：缺什么再搜（上一课的记录）",
    fixed: { answer: drillAgent, ok: grade("drill", drillAgent).ok },
  },
  {
    id: "c3",
    question: saw.text,
    standard: saw.answer,
    answer: answerOf(RUNS, "stale", "saw"),
    ok: grade("saw", answerOf(RUNS, "stale", "saw")).ok,
    kind: "资料过期",
    material: passages("stale", saw.text),
    searched: scored(HANDBOOK.map((s) => (s.id === "p07" ? OLD_LATE_FEE : s)), saw.text),
    index: HANDBOOK.map((s) => (s.id === "p07" ? OLD_LATE_FEE.title : s.title)),
    needed: saw.facts,
    why: "索引里只有 2025 年版的费率。回答完全照着资料，资料本身作废了。",
    change: "索引换成现行手册，同样的检索和指令",
    fixed: fix("saw"),
  },
  {
    id: "c4",
    ...hard("h-three"),
    kind: "召回了没用上",
    needed: ["电钻、电锯、打磨机", "B 类每件押金 200 元", "合计不超过 2 件"],
    why: "整本手册都在资料里，「B 类和 C 类合计不超过 2 件」也在，回答照样按 3 件算了押金。",
    change: `系统提示加一句「${FIX_LINES["h-three"]}」`,
    fixed: fix("h-three"),
  },
]

/** How many of the needed phrases are in the material: the retrieval side, checked apart from the answer. */
export const inMaterial = (c: Case) => c.needed.filter((n) => c.material.some((m) => m.includes(n))).length

export const CALLS = RUNS.totalCalls + FIXES.totalCalls
export const hardTotal = RUNS.trials.filter((t) => t.variant === "full").length
export const hardFailed = RUNS.trials.filter((t) => t.variant === "full" && !gradeHard(t.case, t.answer).ok).length
