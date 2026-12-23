import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { CAP, PUZZLES, RUNS, TABLE, outcome, trialOf } from "./planning-core"

export const RUNS_TITLE = "五种做法，五道题"

const DETAIL = (
  <>
    模型 {RUNS.model}，{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每题每种做法只跑一次，每次调用的输出上限 {CAP} token。对错由程序逐条核对，五种做法用同一把尺子。原文在 public/data/agent/planning.raw.json。
  </>
)

export function PlanningRunsLab() {
  const [cell, setCell] = React.useState<{ v: string; p: string } | null>(null)
  const t = cell && trialOf(cell.v, cell.p)
  return (
    <Lab title={RUNS_TITLE} hint="点一个格子，看那一次每一步写了什么。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="min-w-0 px-4 py-3">
        <div className="table-wrap max-w-full overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>做法</th>
                {PUZZLES.map((p) => (
                  <th key={p.id}>{p.short}</th>
                ))}
                <th>答对</th>
                <th>调用</th>
                <th>输出 token</th>
              </tr>
            </thead>
            <tbody>
              {TABLE.map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  {PUZZLES.map((p) => (
                    <td key={p.id}>
                      <button
                        type="button"
                        aria-label={`${r.label}，${p.short}：${outcome(r.id, p.id)}`}
                        aria-pressed={cell?.v === r.id && cell.p === p.id}
                        onClick={() => setCell({ v: r.id, p: p.id })}
                        className={cn("rounded-md border px-2 py-0.5 text-small", cell?.v === r.id && cell.p === p.id && "border-foreground font-medium")}
                      >
                        {outcome(r.id, p.id)}
                      </button>
                    </td>
                  ))}
                  <td className="tabular">{r.right} / 5</td>
                  <td className="tabular">{r.calls}</td>
                  <td className="tabular">{formatCount(r.output)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {t && cell && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <LabNote tone={t.ok ? undefined : "warn"}>{outcome(cell.v, cell.p) === "截断" ? `输出写到 ${CAP} token 的上限被切断，没写出答案行。` : t.note}</LabNote>
          {t.steps.map((s, i) => (
            <details key={i} className="rounded-md border px-2.5 py-1.5">
              <summary className="cursor-pointer text-small">
                第 {i + 1} 次调用 · {s.stage}
                <span className="tabular text-caption text-muted-foreground">
                  　输出 {s.output} token{s.output >= CAP ? "（到上限，被切断）" : ""}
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
