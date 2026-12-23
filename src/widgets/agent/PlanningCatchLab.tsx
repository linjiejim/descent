import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CHECK, PUZZLES, checkOf } from "./planning-core"
import { PLANTED, broken, taskOf } from "./planning-shop"

export const LAB_TITLE = "这个答案错在哪一条"

const DETAIL = (
  <>
    错的答案是我们手写的，每个只违反一条要求。两份判决是真实记录：模型 {CHECK.model}，{CHECK.recordedAt} 录制，关掉思考模式，温度 0，每题每种问法一次，输出上限 1024 token。「自查」只是在提示里说「这是你上一次的回答」，那个回答并不是它写的。原文在
    public/data/agent/planning-check.raw.json。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function PlanningCatchLab() {
  const [id, setId] = React.useState(PUZZLES[0].id)
  const [picks, setPicks] = React.useState<Record<string, number>>({})
  const p = PUZZLES.find((x) => x.id === id)!
  const answer = PLANTED[id]
  const truth = p.rules.findIndex((r) => r.text === broken(p, answer)[0])
  const pick = picks[id]
  const open = pick !== undefined
  return (
    <Lab title={LAB_TITLE} hint="下面这个答案自称全部满足，其实违反了一条。你来找，只能指一次。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选题目" className="flex flex-wrap gap-1">
          {PUZZLES.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={chip(x.id === id)}>
              {x.short}
            </button>
          ))}
        </div>
        <p className="text-small whitespace-pre-wrap">{taskOf(p).split("\n")[0]}</p>
        <p className="text-small font-medium">待查的答案：{answer.join("、")}</p>
        <p className="text-caption text-muted-foreground">违反的是哪一条？</p>
        <div role="group" aria-label="指认违反的要求" className="flex flex-col gap-1">
          {p.rules.map((r, i) => (
            <button
              key={r.text}
              type="button"
              disabled={open}
              aria-pressed={pick === i}
              onClick={() => setPicks((s) => ({ ...s, [id]: i }))}
              className={cn("rounded-md border px-2.5 py-1 text-left text-small", pick === i && "border-foreground font-medium", open && i === truth && "bg-sunken")}
            >
              {i + 1}. {r.text}
            </button>
          ))}
        </div>
        {!open && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setPicks((s) => ({ ...s, [id]: -1 }))}>
            直接看答案
          </Button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <LabNote tone={pick === truth || pick === -1 ? undefined : "warn"}>
            {pick === truth ? "指对了。" : ""}违反的是第 {truth + 1} 条。
          </LabNote>
          {(["self", "other"] as const).map((v) => {
            const c = checkOf(v, id)
            return (
              <details key={v} className="rounded-md border px-2.5 py-1.5">
                <summary className="cursor-pointer text-small">
                  {v === "self" ? "当作自己的答案检查" : "当作别人的答案审"}：{c.note}
                </summary>
                <p className="mt-1 text-small whitespace-pre-wrap">{c.answer}</p>
              </details>
            )
          })}
        </div>
      )}
    </Lab>
  )
}
