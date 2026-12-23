import * as React from "react"
import { Challenge, Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CASES, RUNS, SCORES, comboLabel, comboOf, judge, onOf, replyOf } from "./prompting-core"
import { SWITCHES, TASK, systemOf, type On } from "./prompting-shop"

export const LAB_TITLE = "开关三样，再发出去"

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0。8 种开关组合，每种 7 条消息，每条发一次，共 {RUNS.totalCalls} 次模型调用。判分是页面现场做的：整段回答直接按 JSON 解析，再逐字段对答案。消息、订单号和标准答案是我们编的。原文在 public/data/context/prompting.raw.json。
  </>
)

export function PromptingLab() {
  const [on, setOn] = React.useState<On>(onOf("000"))
  const [sent, setSent] = React.useState<string[]>([])
  const [caseId, setCase] = React.useState(CASES[0].id)
  const combo = comboOf(on)
  const shown = sent.includes(combo)
  const c = CASES.find((x) => x.id === caseId)!
  const reply = replyOf(combo, caseId)
  const verdict = judge(reply, c.gold)

  return (
    <Lab title={LAB_TITLE} hint="同一批 7 条客服消息。开哪几样，就看哪一种组合录下的回答。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="系统提示里放什么" className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-small text-muted-foreground">加上</span>
          {SWITCHES.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={on[s.id]}
              onClick={() => setOn((o) => ({ ...o, [s.id]: !o[s.id] }))}
              className={cn("rounded-md border px-2.5 py-1 text-small text-muted-foreground hover:text-foreground", on[s.id] && "border-foreground bg-sunken font-medium text-foreground")}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-caption text-muted-foreground">系统提示（任务这句一直在）：</p>
        <p className="rounded-md border bg-sunken px-2.5 py-1.5 text-caption whitespace-pre-wrap [overflow-wrap:anywhere]">{systemOf(on) || TASK}</p>
        {!shown && (
          <Button size="sm" className="self-start" onClick={() => setSent((s) => [...s, combo])}>
            发出去
          </Button>
        )}
      </div>
      {shown && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <p className="tabular text-small font-medium">
            {comboLabel(combo)}：程序读得出 {SCORES[combo].readable} / {SCORES[combo].n}，三个字段全对 {SCORES[combo].ok} / {SCORES[combo].n}
          </p>
          <div role="group" aria-label="看哪一条" className="flex flex-wrap gap-1">
            {CASES.map((x, i) => {
              const ok = judge(replyOf(combo, x.id), x.gold).ok
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={caseId === x.id}
                  onClick={() => setCase(x.id)}
                  className={cn("rounded-md border px-2.5 py-1 text-small tabular", caseId === x.id ? "border-foreground font-medium" : "text-muted-foreground")}
                >
                  第 {i + 1} 条 {ok ? "对" : "错"}
                </button>
              )
            })}
          </div>
          <p className="text-small">{c.message}</p>
          <pre className="rounded-md border px-2.5 py-1.5 text-caption whitespace-pre-wrap [overflow-wrap:anywhere]">{reply}</pre>
          <LabNote tone={verdict.ok ? undefined : "warn"}>{verdict.note}。</LabNote>
        </div>
      )}
      {sent.length > 0 && (
        <div className="px-4 py-3">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>试过的组合</th>
                  <th>程序读得出</th>
                  <th>全对</th>
                </tr>
              </thead>
              <tbody>
                {sent.map((k) => (
                  <tr key={k} data-current={k === combo || undefined}>
                    <td className={cn(k === combo && "font-medium")}>{comboLabel(k)}</td>
                    <td className="tabular">{SCORES[k].readable} / {SCORES[k].n}</td>
                    <td className="tabular">{SCORES[k].ok} / {SCORES[k].n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="px-4 py-3">
        <Challenge
          id="context/prompting:one"
          onRestart={() => {
            setOn(onOf("000"))
            setSent([])
          }}
          goals={[{ id: "one", text: "只开一样，让 7 条全对", met: sent.some((k) => k.split("1").length === 2 && SCORES[k].ok === SCORES[k].n), status: `试过 ${sent.length} 种组合`, hint: "哪一样里藏着这家店自己的归类规矩？" }]}
        />
      </div>
    </Lab>
  )
}
