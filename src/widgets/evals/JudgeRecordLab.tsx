import * as React from "react"
import { Lab, LabNote, LabStage, Segmented, Source, trace } from "@/lab"
import { COMPARISONS, MODEL, QUESTIONS, RECORDED, judgeTally, named, outcome, type Answer, type Comparison } from "./judging"

/*
 * 「换个顺序，裁判还这么说吗」: the model judge's recorded replies for three comparisons, each asked in both orders.
 */

export const RECORD_TITLE = "换个顺序，裁判还这么说吗"
const NAME: Record<Answer, string> = { a: "甲", b: "乙", long: "写长的乙" }
const OUT = { same: "两次一致", first: "两次都选排前面的", second: "两次都选排后面的", mixed: "一次说平" } as const

/** The plain-words reading of one comparison. Exported for the tests. */
export function recordNote(c: Comparison): string {
  const t = judgeTally(c)
  if (c === "bl") return `有的加长版补了解释，无法单独量出长度的影响。裁判在 ${QUESTIONS.length} 道题里有 ${t.first} 道两次都选排在前面的，一次也没有说「一样好」。`
  return `${QUESTIONS.length} 道题里，${t.same} 道换顺序后判定一致，${t.first} 道两次都选排在前面的。`
}

export function JudgeRecordLab() {
  const [c, setC] = React.useState<Comparison>("ab")
  const { x, y, forward, back } = COMPARISONS[c]
  return (
    <Lab
      title={RECORD_TITLE}
      hint="选一组比较，看同一对回答换顺序以后裁判的结论变没变。点开一行能读原文。"
      onReset={() => setC("ab")}
      actions={<Source kind="recorded" detail={`裁判是模型 ${MODEL}，温度 0，录制于 ${RECORDED}。裁判只许回 1、2 或 0。要求同一个模型写长一倍、不加新内容，实际长度和内容都有变化。`} />}
    >
      <LabStage>
        <Segmented size="sm" value={c} onValueChange={(v) => setC(v as Comparison)} aria-label="比较哪两个" options={(Object.keys(COMPARISONS) as Comparison[]).map((k) => ({ value: k, label: COMPARISONS[k].label }))} />
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
          {QUESTIONS.map((q) => {
            const one = q.picks[forward]
            const two = q.picks[back]
            const o = outcome(one, two)
            const who = (r: string, first: Answer, second: Answer) => {
              const n = named(r, first, second)
              return n === "tie" ? "一样好" : NAME[n]
            }
            return (
              <li key={q.id} className="rounded-lg border p-2">
                <details>
                  <summary className="cursor-pointer text-small">
                    <span className="font-medium">{q.task}</span>
                    <span className="block text-caption text-muted-foreground">
                      {NAME[x]}在前选{who(one, x, y)}；{NAME[y]}在前选{who(two, y, x)}　
                      <span style={{ color: o === "same" ? trace.good : trace.error }}>{OUT[o]}</span>
                    </span>
                  </summary>
                  <p className="m-0 mt-2 text-small">
                    {NAME[x]}：{q[x]}
                  </p>
                  <p className="m-0 mt-1 text-small">
                    {NAME[y]}：{q[y]}
                  </p>
                </details>
              </li>
            )
          })}
        </ul>
      </LabStage>
      <LabNote tone={judgeTally(c).same < QUESTIONS.length ? "warn" : "neutral"}>{recordNote(c)}</LabNote>
    </Lab>
  )
}
