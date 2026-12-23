/*
 * ship/cost-latency: time to first token and tokens per second for the two DeepSeek models, five streamed calls
 * each, alternating. One machine, one network, one afternoon: a sample, not the provider's figures.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/ship/cost-latency-suite.ts
 */
import { record } from "./suite.ts"

const SYSTEM = "你是一家茶叶网店的客服助手。"
const QUESTIONS = ["绿茶开封后怎么保存？", "红茶和绿茶的冲泡水温有什么不同？", "茶叶放久了还能喝吗？", "怎么挑一款适合新手的茶？", "冷泡茶应该怎么做？"]

await record(
  "cost-latency",
  QUESTIONS.flatMap((q, i) =>
    ["deepseek-flash", "deepseek-v4-pro"].map((model) => ({ id: `${model}-${i + 1}`, model, system: SYSTEM, user: `${q}请用三百字左右回答。`, maxTokens: 2048, stream: true })),
  ),
)
