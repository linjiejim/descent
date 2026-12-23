/*
 * agent/planning: five puzzles a program can check completely, five ways of going about each. The judge is the
 * same program check for all five; only the fifth way is allowed to show the model what it found.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/planning-suite.ts
 */
import { recordSuite, type Ctx, type Suite } from "./suite.ts"
import { PUZZLES, SYSTEM, VARIANTS, broken, readAnswer, taskOf, type Puzzle } from "../../../src/widgets/agent/planning-shop.ts"

async function flow(ctx: Ctx, variant: string, p: Puzzle): Promise<string> {
  const task = taskOf(p)
  if (variant === "plan") {
    const plan = await ctx.ask("写计划", SYSTEM, `${task}\n\n先不要给答案。只写一个简短的解题计划：先看哪些要求、怎么一步步缩小范围。`)
    return ctx.ask("按计划做", SYSTEM, `${task}\n\n你的计划：\n${plan}\n\n按这个计划做。`)
  }
  const first = await ctx.ask("作答", SYSTEM, task)
  if (variant === "self")
    return ctx.ask("自查", SYSTEM, `${task}\n\n你上一次的回答：\n${first}\n\n请逐条检查这个答案是否满足每一条要求。有错就改正。${p.format}`)
  if (variant === "other") {
    const review = await ctx.ask("审核", "你是严格的审核员。逐条核对答案是否满足题目要求，不要默认它是对的。第一行只写「通过」或「不通过」，不通过写明哪几条不满足。", `题目：\n${task}\n\n待审的回答：\n${first}`)
    if (review.trim().startsWith("通过")) return first
    return ctx.ask("改一次", SYSTEM, `${task}\n\n上一次的回答：\n${first}\n\n审核意见：\n${review}\n\n按意见改。${p.format}`)
  }
  if (variant === "program") {
    const bad = broken(p, readAnswer(first))
    if (!bad.length) return first
    return ctx.ask("按检查结果改", SYSTEM, `${task}\n\n上一次的回答：\n${first}\n\n程序检查发现没有满足：${bad.join("；")}。请改正。${p.format}`)
  }
  return first
}

export const suite: Suite = {
  id: "planning",
  // Recorded twice: first at 1024 (kept as planning-runs-1024.json), then at this cap with nothing else changed.
  maxTokens: 4096,
  variants: VARIANTS.map((v) => ({ ...v })),
  cases: PUZZLES.map((p) => ({ id: p.id, task: taskOf(p) })),
  flow: (ctx, v, c) => flow(ctx, v.id, PUZZLES.find((p) => p.id === c.id)!),
  judge({ answer }, _v, c) {
    const p = PUZZLES.find((x) => x.id === c.id)!
    const bad = broken(p, readAnswer(answer))
    return { ok: bad.length === 0, note: bad.length ? `违反：${bad.join("；")}` : "每一条都满足" }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
