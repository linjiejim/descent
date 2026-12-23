import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { CAP, CAPS, PUZZLES, RECORDS, VARIANTS, firstOutputs, outcome, tableAt, trialOf, type Cap } from "./planning-core"

export const RUNS_TITLE = "五种做法，五道题"

const detail = (cap: Cap) => (
  <>
    模型 {RECORDS[cap].model}，{RECORDS[cap].recordedAt} 录制，关掉思考模式，温度 0，每题每种做法只跑一次，每次模型调用的输出上限 {cap} token。两份记录只有上限不同。对错由程序逐条核对，五种做法用同一把尺子。原文在 public/data/agent/{cap === CAP ? "planning.raw.json" : "planning-1024.raw.json"}。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function PlanningRunsLab() {
  const [cell, setCell] = React.useState<{ v: string; p: string } | null>(null)
  const [cap, setCap] = React.useState<Cap>(CAP)
  const t = cell && trialOf(cell.v, cell.p, cap)
  return (
    <Lab title={RUNS_TITLE} hint="点一个格子，看那一次每一步写了什么。" actions={<Source kind="recorded" detail={detail(cap)} />}>
      <div className="flex min-w-0 flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="每次模型调用的输出上限" className="flex flex-wrap gap-1">
          {CAPS.map((c) => (
            <button key={c} type="button" aria-pressed={c === cap} onClick={() => setCap(c)} className={chip(c === cap)}>
              上限 {c} token
            </button>
          ))}
        </div>
        <div className="table-wrap max-w-full overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>做法</th>
                {PUZZLES.map((p) => (
                  <th key={p.id}>{p.short}</th>
                ))}
                <th>答对</th>
                <th>模型调用</th>
                <th>输出 token</th>
              </tr>
            </thead>
            <tbody>
              {tableAt(cap).map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  {PUZZLES.map((p) => (
                    <td key={p.id}>
                      <button
                        type="button"
                        aria-label={`${r.label}，${p.short}：${outcome(r.id, p.id, cap)}`}
                        aria-pressed={cell?.v === r.id && cell.p === p.id}
                        onClick={() => setCell({ v: r.id, p: p.id })}
                        className={cn("rounded-md border px-2 py-0.5 text-small", cell?.v === r.id && cell.p === p.id && "border-foreground font-medium")}
                      >
                        {outcome(r.id, p.id, cap)}
                      </button>
                    </td>
                  ))}
                  <td className="tabular">{r.right} / {PUZZLES.length}</td>
                  <td className="tabular">{r.calls}</td>
                  <td className="tabular">{formatCount(r.output)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-caption text-muted-foreground">
          直接做、自查、他审、程序验的第一次请求一字不差，这四次各写了多少 token（写到 {cap} 就是被切断）：
          {PUZZLES.map((p) => (
            <span key={p.id} className="tabular block">
              {p.short}　{firstOutputs(p.id, cap).join("、")}
            </span>
          ))}
        </p>
      </div>
      {t && cell && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <p className="text-small">{VARIANTS.find((v) => v.id === cell.v)?.description}</p>
          <LabNote tone={t.ok ? undefined : "warn"}>{outcome(cell.v, cell.p, cap) === "截断" ? `输出写到 ${cap} token 的上限被切断，没写出答案行。` : t.note}</LabNote>
          {t.steps.map((s, i) => (
            <details key={i} className="rounded-md border px-2.5 py-1.5">
              <summary className="cursor-pointer text-small">
                第 {i + 1} 次模型调用 · {s.stage}
                <span className="tabular text-caption text-muted-foreground">
                  　输出 {s.output} token{s.output >= cap ? "（到上限，被切断）" : ""}
                </span>
              </summary>
              <p className="mt-1 max-h-60 overflow-y-auto text-caption whitespace-pre-wrap">{s.text}</p>
            </details>
          ))}
        </div>
      )}
    </Lab>
  )
}
