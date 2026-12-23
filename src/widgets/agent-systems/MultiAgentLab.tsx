import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CAPPED, CASES, FACTS, MODEL, RECORDED_AT, VARIANTS, run, seconds, sum } from "./multi-agent-core"

export const LAB_TITLE = "一个人查，还是分头查"

const DETAIL = (
  <>
    模型 {MODEL}（DeepSeek 的 OpenAI 兼容接口），{RECORDED_AT} 录制，关掉思考模式，温度 0，每种只跑一次；「上限放到 12 次」那次是看到第一次结果后补录的。营地、订单和快递都是编的。用时按接口往返时间算，并行的子代理取最慢的一个。原文在 public/data/agent-systems/。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

const BETS = [
  { id: "input", question: "哪边输入的 token 多？", of: (s: ReturnType<typeof sum>) => s.input, high: true },
  { id: "ms", question: "哪边先做完？", of: (s: ReturnType<typeof sum>) => s.ms, high: false },
  { id: "got", question: "哪边答出的项多？", of: (s: ReturnType<typeof sum>) => s.got, high: true },
] as const

const PICKS = ["单个 Agent", "子代理", "一样"] as const

function winner(a: number, b: number, high: boolean): (typeof PICKS)[number] {
  if (a === b) return "一样"
  return a > b === high ? "单个 Agent" : "子代理"
}

function Record({ s, label }: { s: ReturnType<typeof sum>; label: string }) {
  return (
    <details className="rounded-md border px-2.5 py-1.5">
      <summary className="cursor-pointer text-small">{label}：逐次看 {s.calls} 次模型调用和最后的回答</summary>
      <ol className="mt-1 flex flex-col gap-1">
        {s.trial.steps.map((step, i) => (
          <li key={i} className="border-t pt-1 text-small [overflow-wrap:anywhere]">
            <span className="text-caption text-muted-foreground">
              {step.stage} · 输入 {formatCount(step.input)} token
            </span>
            {step.calls.length > 0 && <p>要调工具：{step.calls.map((c) => `${c.name}${typeof c.input === "object" && c.input && "id" in c.input ? ` ${String(c.input.id)}` : ""}`).join("、")}</p>}
            {step.text && <p className="whitespace-pre-wrap">{step.text}</p>}
          </li>
        ))}
      </ol>
    </details>
  )
}

export function MultiAgentLab() {
  const [caseId, setCase] = React.useState<string>(CASES[0].id)
  const [bets, setBets] = React.useState<Record<string, string>>({})
  const [shown, setShown] = React.useState<Record<string, boolean>>({})
  const [wide, setWide] = React.useState(false)
  const c = CASES.find((x) => x.id === caseId)!
  const single = run("single", caseId)
  const team = run("team", caseId)
  const open = shown[caseId]
  const columns = [
    { label: VARIANTS[0].label, s: single },
    { label: VARIANTS[1].label, s: team },
    ...(caseId === "parcel" && wide ? [{ label: "子代理上限放到 12 次", s: CAPPED }] : []),
  ]
  const betKey = (id: string) => `${caseId}/${id}`
  const made = BETS.filter((b) => bets[betKey(b.id)])
  const hits = made.filter((b) => bets[betKey(b.id)] === winner(b.of(single), b.of(team), b.high)).length
  const rows: [string, (s: ReturnType<typeof sum>) => string][] = [
    ["模型调用", (s) => `${s.calls} 次`],
    ["输入 token", (s) => formatCount(s.input)],
    ["输出 token", (s) => formatCount(s.output)],
    ["用时", (s) => seconds(s.ms)],
    ["答出", (s) => `${s.got} / ${s.of} 项`],
  ]

  return (
    <Lab title={LAB_TITLE} hint="选一个任务，先押三样，再看两边的真实记录。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选任务" className="flex flex-wrap gap-1">
          {CASES.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === caseId} onClick={() => setCase(x.id)} className={chip(x.id === caseId)}>
              {x.short}
            </button>
          ))}
        </div>
        <p className="text-small font-medium">{c.task}</p>
        {VARIANTS.map((v) => (
          <p key={v.id} className="text-small text-muted-foreground">
            {v.label}：{v.description}
          </p>
        ))}
        <p className="text-caption text-muted-foreground">首次录制的调用上限：单个 Agent 12 次，每个子代理 4 次。</p>
        {!open && (
          <>
            {BETS.map((b) => (
              <div key={b.id} role="group" aria-label={b.question} className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-small">{b.question}</span>
                {PICKS.map((p) => (
                  <button key={p} type="button" aria-pressed={bets[betKey(b.id)] === p} onClick={() => setBets((x) => ({ ...x, [betKey(b.id)]: p }))} className={chip(bets[betKey(b.id)] === p)}>
                    {p}
                  </button>
                ))}
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={made.length < BETS.length} onClick={() => setShown((x) => ({ ...x, [caseId]: true }))}>
                开记录
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShown((x) => ({ ...x, [caseId]: true }))}>
                直接看记录
              </Button>
            </div>
          </>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          {made.length === BETS.length && <LabNote>三样里押中 {hits} 样。</LabNote>}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th />
                  {columns.map((x) => (
                    <th key={x.label}>{x.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, show]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    {columns.map((x) => (
                      <td key={x.label} className="tabular">
                        {show(x.s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {team.got < team.of && (
            <LabNote tone="warn">
              缺的项：{FACTS[caseId].filter((_, i) => !team.marks[i]).map((f) => f.label).join("、")}。编排者这次只派了 {team.subagents} 个子代理，只让它查订单页。子代理第 {team.trial.steps.filter((s) => s.stage === "子代理 1").length} 次调用提出继续读，程序没执行就停了，子代理没交回结论。
            </LabNote>
          )}
          {caseId === "parcel" && (
            <Button variant="secondary" size="sm" className="self-start" aria-pressed={wide} onClick={() => setWide((w) => !w)}>
              {wide ? "收起补录的那次" : "看补录（上限 12 次，分工也变了）"}
            </Button>
          )}
          {caseId === "parcel" && wide && (
            <LabNote>
              这次答全了。编排者也换了分工，派了 {CAPPED.subagents} 个子代理。有的还读了无关的营地资料。只放宽上限够不够，这两次看不出来。
            </LabNote>
          )}
          {columns.map((x) => (
            <Record key={x.label} s={x.s} label={x.label} />
          ))}
        </div>
      )}
    </Lab>
  )
}
