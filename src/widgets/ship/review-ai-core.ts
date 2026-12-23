/* ship/review-ai: the budgeted checking game and what the two recorded reviews named. */
import runs from "./review-ai-runs.json" with { type: "json" }
import { ITEMS, type REVIEW_VARIANTS } from "./review-ai-shop"

export const CHECKS = 5
export const WRONG = ITEMS.filter((i) => i.error).map((i) => i.id)
export const foundOf = (checked: number[]) => checked.filter((id) => WRONG.includes(id)).length

export const RECORDED = { model: runs.runs[0].model, date: runs.recordedAt, calls: runs.totalCalls }
export const reviewOf = (id: (typeof REVIEW_VARIANTS)[number]["id"]) => runs.runs.find((r) => r.id === id)!.text
