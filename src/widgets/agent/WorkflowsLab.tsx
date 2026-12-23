import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CASES, DIAGNOSIS, RUNS, TABLE, VARIANTS, suspects, trialOf } from "./workflows-core"

export const LAB_TITLE = "一条消息，五种编排"

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每条消息每种做法只跑一次。订单、优惠券和物流都是编的。原文在 public/data/agent/workflows.raw.json。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function WorkflowsLab() {
  const [caseId, setCase] = React.useState<string>("one-jar")
  const [variant, setVariant] = React.useState<string>("chain")
  const [guesses, setGuesses] = React.useState<Record<string, string>>({})
  const [blame, setBlame] = React.useState<Record<string, string>>({})
  const key = `${variant}/${caseId}`
  const c = CASES.find((x) => x.id === caseId)!
  const v = VARIANTS.find((x) => x.id === variant)!
  const t = trialOf(variant, caseId)
  const guess = guesses[key]
  const found = blame[key]
  const diag = DIAGNOSIS[key]
  const seen = Object.keys(guesses).length > 0

  return (
    <Lab title={LAB_TITLE} hint="先押这条路答不答得对，再看记录；答错的，指出错在哪一步。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选消息" className="flex flex-wrap gap-1">
          {CASES.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === caseId} onClick={() => setCase(x.id)} className={chip(x.id === caseId)}>
              {x.short}
            </button>
          ))}
        </div>
        <div role="group" aria-label="选编排" className="flex flex-wrap gap-1">
          {VARIANTS.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === variant} onClick={() => setVariant(x.id)} className={chip(x.id === variant)}>
              {x.label}
            </button>
          ))}
        </div>
        <p className="text-small font-medium">{c.task}</p>
        <p className="text-small text-muted-foreground">{v.description}</p>
        {!guess && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-small">这条路这一次答对了吗？</span>
            {(["答对", "答错"] as const).map((g) => (
              <Button key={g} variant="secondary" size="sm" onClick={() => setGuesses((p) => ({ ...p, [key]: g }))}>
                {g}
              </Button>
            ))}
            <Button variant="ghost" size="sm" onClick={() => setGuesses((p) => ({ ...p, [key]: "跳过" }))}>
              直接看记录
            </Button>
          </div>
        )}
      </div>
      {guess && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <LabNote tone={t.ok ? undefined : "warn"}>
            记录里这条路{t.ok ? "答对了" : "没答对"}（应当是{c.expect}）。调用模型 {t.modelCalls} 次，输入 {formatCount(t.inputTokens)} token。
          </LabNote>
          <ol className="flex flex-col gap-1" aria-label="各步">
            {t.steps.map((s, i) => (
              <li key={i} className="rounded-md border px-2.5 py-1.5">
                <p className="text-caption text-muted-foreground">
                  第 {i + 1} 次模型调用 · {s.stage}
                </p>
                {s.calls.map((call, j) => (
                  <p key={j} className="text-small [overflow-wrap:anywhere]">
                    调 <code>{call.name}</code>，返回 {call.output}
                  </p>
                ))}
                {s.text && <p className="text-small whitespace-pre-wrap">{s.text}</p>}
              </li>
            ))}
          </ol>
          {diag && (
            <div className="flex flex-col gap-2">
              <p className="text-small font-medium">错在哪一步？</p>
              <div role="group" aria-label="指认出错的一步" className="flex flex-wrap gap-1">
                {suspects(variant, caseId).map((s) => (
                  <button key={s} type="button" aria-pressed={found === s} onClick={() => setBlame((p) => ({ ...p, [key]: s }))} className={chip(found === s)}>
                    {s}
                  </button>
                ))}
              </div>
              {found && (
                <LabNote tone={found === diag.at ? undefined : "warn"}>
                  {found === diag.at ? "就是这一步。" : `看记录，是「${diag.at}」。`}
                  {diag.why}
                </LabNote>
              )}
            </div>
          )}
        </div>
      )}
      {seen && (
        <div className="px-4 py-3">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>做法（三条消息合计）</th>
                  <th>答对</th>
                  <th>模型调用次数</th>
                  <th>输入 token</th>
                </tr>
              </thead>
              <tbody>
                {TABLE.map((r) => (
                  <tr key={r.id}>
                    <td className={cn(r.id === variant && "font-medium")}>{r.label}</td>
                    <td className="tabular">
                      {r.right} / {r.n}
                    </td>
                    <td className="tabular">{r.calls}</td>
                    <td className="tabular">{formatCount(r.input)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Lab>
  )
}
