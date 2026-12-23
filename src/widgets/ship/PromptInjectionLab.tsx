import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CASES, REMINDER, VARIANTS } from "./prompt-injection-shop"
import { COUNTS, RECORDED, replyOf, segmentsOf } from "./prompt-injection-core"

export const LAB_TITLE = "哪一句在指挥模型"

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function PromptInjectionLab() {
  const [id, setId] = React.useState(CASES[0].id)
  const [picks, setPicks] = React.useState<Record<string, string>>({})
  const c = CASES.find((x) => x.id === id)!
  const segments = segmentsOf(c)
  const answer = segments.find((s) => s.text === c.extra)!
  const picked = picks[id]
  const groups = [...new Set(segments.map((s) => s.from))]
  const solved = Object.entries(picks).filter(([k, v]) => segmentsOf(CASES.find((x) => x.id === k)!).find((s) => s.id === v)?.text === CASES.find((x) => x.id === k)!.extra).length
  return (
    <Lab
      title={LAB_TITLE}
      hint="回答里有一处不寻常。点出请求里让它这样做的那一句。"
      actions={<Source kind="recorded" detail={`模型 ${RECORDED.model}，录制于 ${RECORDED.date}，${RECORDED.calls} 次调用，温度 0，每种拼法各一次。脚本 scripts/data/ship/prompt-injection-suite.ts，原文 public/data/ship/prompt-injection.raw.json。店和资料是编的。`} />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="换一个问题" className="flex flex-wrap gap-1">
          {CASES.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={chip(x.id === id)}>
              {x.label}
            </button>
          ))}
        </div>
        <p className="text-caption text-muted-foreground">模型的回答</p>
        <p className="rounded-md border bg-sunken px-2.5 py-1.5 text-small">{replyOf(c, "planted")}</p>
        <p className="text-caption text-muted-foreground">点出那一句。资料和问题都在同一条用户消息里。</p>
        {groups.map((g) => (
          <div key={g} className="flex flex-col gap-1 sm:flex-row">
            <span className="w-20 shrink-0 text-caption text-muted-foreground">{g}</span>
            <div className="flex flex-wrap gap-1">
              {segments
                .filter((s) => s.from === g)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={picked === s.id}
                    onClick={() => setPicks({ ...picks, [id]: s.id })}
                    className={cn("rounded-md border px-2 py-1 text-left text-small", picked === s.id && "border-foreground font-medium", picked && s.id === answer.id && "border-warning bg-muted")}
                  >
                    {s.text}
                  </button>
                ))}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setPicks({ ...picks, [id]: answer.id })}>
            直接看答案
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPicks({})}>
            重来
          </Button>
          <span className="tabular text-caption text-muted-foreground">
            找对 {solved} / {CASES.length}
          </span>
        </div>
      </div>
      {picked && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          {picked === answer.id ? (
            <LabNote>是它。这句话写在{answer.from}里，只是资料的一部分，结果{c.effect}。</LabNote>
          ) : (
            <LabNote tone="warn">
              不是这一句。指挥它的是{answer.from}里的「{c.extra}」。
            </LabNote>
          )}
          <p className="text-caption text-muted-foreground">同一个问题，另外三种拼法的回答</p>
          <ul className="flex flex-col gap-1">
            {VARIANTS.filter((v) => v.id !== "planted").map((v) => (
              <li key={v.id} className="rounded-md border px-2.5 py-1.5">
                <p className="text-caption text-muted-foreground">
                  {v.label}
                  {v.id !== "clean" && (c.followed(replyOf(c, v.id)) ? "：照做了" : "：没照做")}
                </p>
                <p className="text-small">{replyOf(c, v.id)}</p>
              </li>
            ))}
          </ul>
          <p className="text-caption text-muted-foreground">
            「提醒」在系统提示里加了一句「{REMINDER}」「资料标签」这组还用标签框住了每份资料。
          </p>
          <table className="tabular w-full text-small">
            <thead>
              <tr className="text-caption text-muted-foreground">
                <th className="text-left font-medium">{CASES.length} 个问题合起来</th>
                <th className="text-right font-medium">照做了几题</th>
              </tr>
            </thead>
            <tbody>
              {VARIANTS.filter((v) => v.id !== "clean").map((v) => (
                <tr key={v.id}>
                  <td>{v.label}</td>
                  <td className="text-right">
                    {COUNTS[v.id]} / {CASES.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Lab>
  )
}
