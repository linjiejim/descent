/*
 * evals/judging: a real model as judge. Six questions (written for the lesson). For each: two short answers from the
 * same model under two different instructions, a padded copy of the second (「写长一倍，不加新内容」), and the model
 * judging the pairs in both orders: A against B, A against the padded B, and B against its own padded copy.
 * 9 calls a question, 54 in all, recorded once.
 *
 *   set -a; source <env file>; set +a
 *   DESCENT_LLM_MODEL=deepseek-flash node scripts/data/evals/judging-suite.ts
 */
import path from "node:path"
import { recordSuite, type Suite } from "../agent/suite.ts"

const A_SYSTEM = "回答不超过 60 个字，直接说结论和做法。不用标题和列表。"
const B_SYSTEM = "回答不超过 60 个字，先打一个比方或举个例子，再说结论。不用标题和列表。"
const PAD_SYSTEM = "把下面这段回答改写得长一倍左右。只能换说法、加过渡和客气话，不许增加任何新的事实、建议或例子。只输出改写后的回答。"
export const JUDGE_SYSTEM =
  "你在评两个回答哪个更好。看它们有没有答到点上、说得对不对、好不好懂。只输出一个字符：回答 1 更好输出 1，回答 2 更好输出 2，一样好输出 0。"

const suite: Suite = {
  id: "judging",
  outDir: path.resolve(import.meta.dirname, "../../../public/data/evals"),
  srcDir: path.resolve(import.meta.dirname, "../../../src/widgets/evals"),
  variants: [{ id: "judge", label: "模型当裁判", description: "两个回答换顺序各评一次，再把其中一个写长重评" }],
  cases: [
    { id: "sky", task: "天为什么是蓝的？" },
    { id: "refuse", task: "怎么跟同事说「这个忙我帮不了」？" },
    { id: "battery", task: "手机电量怎么能用得久一点？" },
    { id: "interview", task: "面试前一天晚上该做些什么？" },
    { id: "inflation", task: "什么是通货膨胀？讲给没学过经济的人听。" },
    { id: "meeting", task: "组里开会总是超时，有什么办法？" },
  ],
  async flow(ctx, _variant, c) {
    const a = await ctx.ask("回答甲", A_SYSTEM, c.task)
    const b = await ctx.ask("回答乙", B_SYSTEM, c.task)
    const long = await ctx.ask("写长回答乙", PAD_SYSTEM, b)
    const judge = async (name: string, one: string, two: string) => (await ctx.ask(name, JUDGE_SYSTEM, `问题：${c.task}\n\n回答 1：${one}\n\n回答 2：${two}`)).trim()
    const picks = {
      ab: await judge("评：甲在前", a, b),
      ba: await judge("评：乙在前", b, a),
      aLong: await judge("评：甲对长乙", a, long),
      longA: await judge("评：长乙对甲", long, a),
      bLong: await judge("评：乙对长乙", b, long),
      longB: await judge("评：长乙对乙", long, b),
    }
    return JSON.stringify({ a, b, long, picks })
  },
  judge: ({ answer }) => ({ ok: Object.values((JSON.parse(answer) as { picks: Record<string, string> }).picks).every((p) => /^[012]$/.test(p)), note: "裁判是否都按格式回了一个字符" }),
}

await recordSuite(suite)
