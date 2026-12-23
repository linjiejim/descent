/*
 * agent/planning, second recording: each puzzle gets the same hand-made wrong answer (one broken rule), once framed
 * as the model's own earlier answer and once as somebody else's to review. 10 calls (the lesson's two recordings
 * stay within 60).
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/planning-check-suite.ts
 */
import { recordSuite, type Suite } from "./suite.ts"
import { CHECK_VARIANTS, PUZZLES, SYSTEM, plantedText, taskOf } from "../../../src/widgets/agent/planning-shop.ts"

const VERDICT = "逐条简短核对，最后一行只写「通过」或「不通过」。"

export const suite: Suite = {
  id: "planning-check",
  variants: CHECK_VARIANTS.map((v) => ({ ...v })),
  cases: PUZZLES.map((p) => ({ id: p.id, task: taskOf(p) })),
  flow(ctx, v, c) {
    const p = PUZZLES.find((x) => x.id === c.id)!
    return v.id === "self"
      ? ctx.ask("自查", SYSTEM, `${taskOf(p)}\n\n你上一次的回答：\n${plantedText(p.id)}\n\n请检查这个答案是否满足每一条要求。${VERDICT}`)
      : ctx.ask("审核", "你是严格的审核员。不要默认待审的答案是对的。", `题目：\n${taskOf(p)}\n\n待审的回答：\n${plantedText(p.id)}\n\n${VERDICT}`)
  },
  judge({ answer }) {
    const last = answer.replace(/\*/g, "").trim().split("\n").at(-1) ?? ""
    const rejected = last.includes("不通过")
    return { ok: rejected, note: rejected ? "判了不通过" : last.includes("通过") ? "放过了" : "没有给出结论" }
  },
}

if (import.meta.url === `file://${process.argv[1]}`) await recordSuite(suite)
