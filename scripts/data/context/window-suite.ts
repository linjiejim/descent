/*
 * context/window. Counting requests (max 1 output token, output thrown away): each piece is added to the bare
 * question and the API's input count is read, so a piece's size is a difference of two reported numbers.
 * Then the real answers: the whole request, the same with the oldest round dropped, and one with a tiny
 * output limit.
 */
import { record, type Job } from "./suite.ts"
import { DOCS, HISTORY, SYSTEM, TOOLS, messagesOf } from "../../../src/widgets/context/window-shop.ts"

const all = HISTORY.map((_, i) => i)
const docs = DOCS.map((d) => d.id)
const count = (id: string, j: Omit<Job, "id" | "maxTokens">): Job => ({ id, maxTokens: 1, ...j })

await record("window", [
  count("base", { messages: messagesOf([], []) }),
  count("system", { system: SYSTEM, messages: messagesOf([], []) }),
  count("tools", { messages: messagesOf([], []), tools: TOOLS }),
  ...docs.map((d) => count(`doc-${d}`, { messages: messagesOf([], [d]) })),
  ...all.map((i) => count(`round-${i}`, { messages: messagesOf([i], []) })),
  { id: "answer-full", system: SYSTEM, tools: TOOLS, messages: messagesOf(all, docs) },
  { id: "answer-dropped", system: SYSTEM, tools: TOOLS, messages: messagesOf(all.slice(1), docs) },
  { id: "answer-cut", system: SYSTEM, tools: TOOLS, messages: messagesOf(all, docs, "把配送说明用三句话讲给我听。"), maxTokens: 16 },
])
