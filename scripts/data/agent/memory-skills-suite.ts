/*
 * agent/memory-skills: two suites. "memory-notes" writes a notebook after each of two visits and asks three questions
 * with no notebook, the first one and the updated one. "memory-skill" asks three questions with no skill files, with
 * them, and with out-of-date ones; the model reads a file through a tool. Answers are graded by hand.
 *
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/agent/memory-skills-suite.ts
 */
import { recordSuite, type Suite } from "./suite.ts"
import type { ToolDef } from "./toy-tools.ts"
import { ANSWER_SYSTEM, NOTE_MODES, NOTE_SYSTEM, QUESTIONS, SKILLS, SKILL_MODES, SKILL_QUESTIONS, SKILL_SYSTEM, TODAY, VISITS, skillIndex } from "../../../src/widgets/agent/memory-skills-shop.ts"

let first: string | undefined
let second: string | undefined

export const notes: Suite = {
  id: "memory-notes",
  variants: NOTE_MODES.map((v) => ({ ...v })),
  cases: QUESTIONS.map((q) => ({ id: q.id, task: q.q })),
  async flow(ctx, v, c) {
    if (v.id !== "none") first ??= await ctx.ask("第一次来访后记", NOTE_SYSTEM, `${VISITS[0].day}的对话：\n${VISITS[0].text}`)
    if (v.id === "new") second ??= await ctx.ask("第二次来访后改", NOTE_SYSTEM, `原来的记事本：\n${first}\n\n${VISITS[1].day}的对话：\n${VISITS[1].text}\n\n输出更新后的完整记事本。`)
    const book = v.id === "none" ? "（没有记事本）" : v.id === "old" ? first! : second!
    return ctx.ask("回答", ANSWER_SYSTEM, `记事本：\n${book}\n\n今天是 ${TODAY}。顾客：${c.task}`)
  },
  judge: () => ({ ok: true, note: "人工判分，见页面" }),
}

const readSkill: ToolDef = {
  name: "read_skill",
  description: "读一份技能文件的全文。",
  inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
}

export const skill: Suite = {
  id: "memory-skill",
  variants: SKILL_MODES.map((v) => ({ ...v })),
  cases: SKILL_QUESTIONS.map((q) => ({ id: q.id, task: q.q })),
  flow(ctx, v, c) {
    if (v.id === "noskill") return ctx.ask("回答", SKILL_SYSTEM, c.task)
    return ctx.agent("循环", {
      system: `${SKILL_SYSTEM}\n${skillIndex()}`,
      task: c.task,
      tools: [readSkill],
      maxCalls: 3,
      run: (_name, input) => {
        const hit = SKILLS[(input as { id: keyof typeof SKILLS }).id]
        return hit ? { output: v.id === "stale" ? hit.stale : hit.text } : { output: "没有这份技能", isError: true }
      },
    })
  },
  judge: () => ({ ok: true, note: "人工判分，见页面" }),
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await recordSuite(notes)
  await recordSuite(skill)
}
