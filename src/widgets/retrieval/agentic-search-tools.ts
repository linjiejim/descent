/*
 * retrieval/agentic-search: the two tools, the fixed pipeline it is compared with, and what the model is told.
 * The reader's buttons, the recording script and the recorded runs all use these same functions.
 */
import { bm25, charTokens, topHits } from "../../engine/bm25.ts"
import { HANDBOOK, STATION } from "./rag-handbook.ts"

export const SEARCH_TOP = 3
export const PREVIEW = 16
/** The program stops the agent after this many model calls. */
export const MAX_CALLS = 5

export const CASE_IDS = ["drill", "generator", "course", "senior", "count", "saw", "washer", "wednesday", "tent"]

const TOKENS = HANDBOOK.map((s) => charTokens(`${s.title}${s.text}`))

export const hits = (query: string, k = SEARCH_TOP) => topHits(bm25(TOKENS, charTokens(query)), k).map((i) => HANDBOOK[i])

/** What the search tool gives back: id, title and the first few characters of each hit. */
export function search(query: string): string {
  const found = hits(query)
  return found.length ? found.map((s) => `${s.id} ${s.title}：${s.text.slice(0, PREVIEW)}…`).join("\n") : "没有找到"
}

export const open = (id: string): string => {
  const s = HANDBOOK.find((x) => x.id === id.trim())
  return s ? `${s.title}：${s.text}` : "没有这个编号"
}

export const TOOL_DEFS = [
  { name: "search", description: `在借用站手册里按关键词搜索，返回最相关的 ${SEARCH_TOP} 段的编号、标题和开头几个字。`, inputSchema: { type: "object", properties: { query: { type: "string", description: "关键词" } }, required: ["query"] } },
  { name: "open", description: "按编号打开手册里的一段，返回全文。", inputSchema: { type: "object", properties: { id: { type: "string", description: "段落编号，例如 p01" } }, required: ["id"] } },
]

export function runTool(name: string, input: unknown): { output: string; isError?: boolean } {
  const i = (input ?? {}) as Record<string, unknown>
  if (name === "search") return { output: search(String(i.query ?? "")) }
  if (name === "open") return { output: open(String(i.id ?? "")) }
  return { output: "没有这个工具", isError: true }
}

export const AGENT_SYSTEM = `你是${STATION}的问答助手。用 search 和 open 两个工具在手册里查，查到依据再回答；手册里没有的就说没有。回答用一两句话。`

/** The fixed pipeline: one search with the question itself, the hits in full, one model call (ANSWER_SYSTEM of rag). */
export const pipelinePassages = (question: string) => hits(question).map((s) => `【${s.title}】${s.text}`)
