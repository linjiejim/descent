/* context/context-rot, the control: the same question and system prompt with only the needed lines and nothing else. */
import { record } from "./suite.ts"
import { EVENTS, KEY_LINE, SYSTEM, TASKS } from "../../../src/widgets/context/context-rot-shop.ts"

const lines = { find: [KEY_LINE], sum: EVENTS }

await record(
  "context-rot-control",
  TASKS.map((t) => ({ id: t.id, system: SYSTEM, messages: `仓库记录：\n${lines[t.id].map((l, i) => `${i + 1}. ${l}`).join("\n")}\n\n问题：${t.question}`, maxTokens: 400 })),
)
