/*
 * ship/cost-latency: the bill and the wait of a tea shop's support bot. Prices are the provider's list (dated
 * facts "deepseek-flash-price", "deepseek-flash-output-price", "deepseek-pro-price"), the two speeds are
 * medians of our own five timed calls per model. The shop, its token sizes and the hard share are made up.
 */
import runs from "./cost-latency-runs.json" with { type: "json" }

export type ModelId = "flash" | "pro"
export const MODEL_NAME: Record<ModelId, string> = { flash: "deepseek-flash", pro: "deepseek-v4-pro" }
/** Off-peak, US dollars per million tokens. Peak hours cost twice as much. */
export const PRICES: Record<ModelId, { hit: number; miss: number; out: number }> = {
  flash: { hit: 0.003, miss: 0.15, out: 0.6 },
  pro: { hit: 0.022, miss: 0.66, out: 1.98 },
}

export const RECORDED = { date: runs.recordedAt, calls: runs.totalCalls }

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const of = (m: ModelId) => runs.runs.filter((r) => r.id.startsWith(MODEL_NAME[m]))
const remainingTokens = (output: number) => Math.max(0, output - 1)
export const SPEED = Object.fromEntries(
  (["flash", "pro"] as const).map((m) => [
    m,
    { firstMs: median(of(m).map((r) => r.firstMs)), perSec: median(of(m).map((r) => (remainingTokens(r.output) / (r.totalMs - r.firstMs)) * 1000)) },
  ]),
) as Record<ModelId, { firstMs: number; perSec: number }>

/** Fixed system prompt (shop rules), the customer's question; both made up. */
export const SYSTEM_TOKENS = 2000
export const QUESTION_TOKENS = 100
/** Share of questions that are hard, and the shortest answer that is complete. Both assumed. */
export const HARD_SHARE = 0.2
export const MIN_ANSWER = 200

export type Route = "flash" | "split" | "pro"
export interface Plan {
  daily: number
  route: Route
  /** Fixed prompt first, so it is served from the cache. */
  cached: boolean
  answer: number
  peak: boolean
}

/** US dollars for one request. */
export function requestCost(model: ModelId, input: { hit: number; miss: number }, output: number, peak = false): number {
  const p = PRICES[model]
  return ((input.hit * p.hit + input.miss * p.miss + output * p.out) / 1e6) * (peak ? 2 : 1)
}

export const inputOf = (cached: boolean) => (cached ? { hit: SYSTEM_TOKENS, miss: QUESTION_TOKENS } : { hit: 0, miss: SYSTEM_TOKENS + QUESTION_TOKENS })

/** ms until the last token: wait for the first, then one gap per remaining token. */
export function latencyMs(model: ModelId, output: number): { first: number; rest: number; total: number } {
  const s = SPEED[model]
  const rest = (remainingTokens(output) / s.perSec) * 1000
  return { first: s.firstMs, rest, total: s.firstMs + rest }
}

/** Share of requests each model answers. */
export const sharesOf = (route: Route): [ModelId, number][] =>
  route === "split" ? [["flash", 1 - HARD_SHARE], ["pro", HARD_SHARE]] : [[route, 1]]

export function bill(plan: Plan) {
  let perRequest = 0
  let first = 0
  let total = 0
  for (const [m, share] of sharesOf(plan.route)) {
    perRequest += share * requestCost(m, inputOf(plan.cached), plan.answer, plan.peak)
    const l = latencyMs(m, plan.answer)
    first += share * l.first
    total += share * l.total
  }
  return { perRequest, perDay: perRequest * plan.daily, first, total }
}

export const GOAL = { daily: 20000, perDay: 5, totalMs: 2000 }
export const DAILY_GOAL = `${GOAL.daily / 10000} 万次`
export const checks = (p: Plan) => {
  const b = bill(p)
  return [
    { id: "hard", text: "难题交给 deepseek-v4-pro", ok: p.route !== "flash" },
    { id: "full", text: `回答写得完（至少约 ${MIN_ANSWER} token）`, ok: p.answer >= MIN_ANSWER },
    { id: "cost", text: `每天至少处理 ${DAILY_GOAL}请求，且总费用不超过 ${GOAL.perDay} 美元`, ok: p.daily >= GOAL.daily && b.perDay <= GOAL.perDay },
    { id: "slow", text: `估算平均 ${GOAL.totalMs / 1000} 秒内写完`, ok: b.total <= GOAL.totalMs },
  ]
}
export const passes = (p: Plan) => checks(p).every((c) => c.ok)

export const START: Plan = { daily: GOAL.daily, route: "pro", cached: false, answer: 800, peak: false }
export const ANSWER: Plan = { daily: GOAL.daily, route: "split", cached: true, answer: MIN_ANSWER, peak: false }
/** Answering four times as long, the rest unchanged: the lesson's prediction. */
export const LENGTH_RATIO = bill({ ...ANSWER, route: "flash", answer: 800 }).perDay / bill({ ...ANSWER, route: "flash" }).perDay
