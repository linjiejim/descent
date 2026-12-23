/*
 * The fixed pipeline of retrieval/rag, the parts a program does: cut the handbook into chunks, recall candidates
 * with BM25, and put the chosen chunks in front of the question. The recording script sends exactly these strings.
 */
import { bm25, charTokens, topHits } from "../../engine/bm25.ts"
import { HANDBOOK, STATION, type Section } from "./rag-handbook.ts"

export interface Chunk {
  text: string
  /** The paragraphs this chunk holds a piece of. */
  from: string[]
}

export type Size = "small" | "medium" | "large"
export const SIZES: Record<Size, { chars: number; label: string }> = {
  small: { chars: 30, label: "小块" },
  medium: { chars: 90, label: "中块" },
  large: { chars: 240, label: "大块" },
}
export const RECALL = 8
export const KEEP = 3

/** Sentences in order, packed into chunks of at most `chars` characters; a longer sentence is a chunk of its own. */
export function chunk(sections: Section[], chars: number): Chunk[] {
  const sentences = sections.flatMap((s) => (s.text.match(/[^。]+。?/g) ?? []).map((t, i) => ({ text: i === 0 ? `【${s.title}】${t}` : t, from: s.id })))
  const out: Chunk[] = []
  for (const s of sentences) {
    const last = out.at(-1)
    if (last && last.text.length + s.text.length <= chars) {
      last.text += s.text
      if (!last.from.includes(s.from)) last.from.push(s.from)
    } else out.push({ text: s.text, from: [s.from] })
  }
  return out
}

export const CHUNKS: Record<Size, Chunk[]> = { small: chunk(HANDBOOK, SIZES.small.chars), medium: chunk(HANDBOOK, SIZES.medium.chars), large: chunk(HANDBOOK, SIZES.large.chars) }

export interface Candidate {
  /** Index into the chunk list. */
  i: number
  score: number
}

export function recall(chunks: Chunk[], question: string, k = RECALL): Candidate[] {
  const scores = bm25(
    chunks.map((c) => charTokens(c.text)),
    charTokens(question),
  )
  return topHits(scores, k).map((i) => ({ i, score: scores[i] }))
}

export const RERANK_SYSTEM = `你在给检索结果重新排序。下面是一个问题和几段带编号的资料。挑出对回答问题最有用的 ${KEEP} 段，按有用程度从高到低，只输出编号，用逗号隔开。`
export const ANSWER_SYSTEM = `你是${STATION}的问答助手。只根据给出的资料回答，资料里没有的就说资料里没有。用一两句话回答。`
export const BARE_SYSTEM = `你是${STATION}的问答助手。用一两句话回答。`

const numbered = (texts: string[]) => texts.map((t, k) => `${k + 1}. ${t}`).join("\n")

export const rerankPrompt = (question: string, texts: string[]) => `问题：${question}\n资料：\n${numbered(texts)}`
export const answerPrompt = (question: string, texts: string[]) => `资料：\n${numbered(texts)}\n\n问题：${question}`

/** The candidate positions (0-based) the reranker named, at most KEEP; the recall order if it named none. */
export function parsePicks(reply: string, n: number): number[] {
  const picks = [...new Set((reply.match(/\d+/g) ?? []).map(Number).filter((x) => x >= 1 && x <= n))].slice(0, KEEP).map((x) => x - 1)
  return picks.length ? picks : Array.from({ length: Math.min(KEEP, n) }, (_, k) => k)
}
