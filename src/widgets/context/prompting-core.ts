/* What the lab, the film, the page and the tests read off the recorded replies (prompting-runs.json). */
import runs from "./prompting-runs.json"
import { CASES, COMBOS, comboOf, onOf, type Gold } from "./prompting-shop.ts"

export const RUNS = runs
export const replyOf = (combo: string, caseId: string) => RUNS.runs.find((r) => r.id === `${combo}-${caseId}`)!.text

const KEYS = ["order_id", "category", "action"] as const

/** What the program does with a reply: parse the whole thing as JSON, then compare the three fields. No clean-up. */
export function judge(text: string, gold: Gold): { ok: boolean; readable: boolean; note: string } {
  let v: any
  try {
    v = JSON.parse(text.trim())
  } catch {
    return { ok: false, readable: false, note: "程序解析失败：不是一个 JSON 对象" }
  }
  if (!v || typeof v !== "object" || Object.keys(v).sort().join() !== [...KEYS].sort().join()) return { ok: false, readable: false, note: "字段名对不上" }
  const wrong = KEYS.filter((k) => v[k] !== gold[k])
  return { ok: !wrong.length, readable: true, note: wrong.length ? wrong.map((k) => `${k} 应为 ${gold[k]}，给的是 ${v[k]}`).join("；") : "三个字段都对" }
}

export function score(combo: string) {
  const rows = CASES.map((c) => judge(replyOf(combo, c.id), c.gold))
  return { n: rows.length, readable: rows.filter((r) => r.readable).length, ok: rows.filter((r) => r.ok).length }
}

export const SCORES = Object.fromEntries(COMBOS.map((c) => [c, score(c)])) as Record<string, ReturnType<typeof score>>

export const comboLabel = (combo: string) => {
  const on = onOf(combo)
  const parts = [on.role && "角色", on.format && "格式要求", on.examples && "示例"].filter(Boolean)
  return parts.length ? parts.join("＋") : "只有任务"
}

export { CASES, COMBOS, comboOf, onOf }
