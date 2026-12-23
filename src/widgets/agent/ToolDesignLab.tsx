import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CASES, RUNS, TABLE, trialOf, type Size, type Style } from "./tool-design-core"
import { kindOf, parameterLabel, toolsOf } from "./tool-design-shop"

export const LAB_TITLE = "看着清单挑工具"

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每个问题每种组合只跑一次，最多调用 3 次模型。订单、库存和工具返回都是为演示编的；工具不看参数内容，永远返回同一份数据。原文在 public/data/agent/tool-design.raw.json。
  </>
)

function Toggle<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-small text-muted-foreground">{label}</span>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", value === id && "border-foreground font-medium text-foreground")}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export function ToolDesignLab() {
  const [style, setStyle] = React.useState<Style>("vague")
  const [size, setSize] = React.useState<Size>("long")
  const [caseId, setCase] = React.useState<string>("stock")
  const [picks, setPicks] = React.useState<Record<string, string>>({})
  const [seen, setSeen] = React.useState(false)
  const key = `${style}-${size}-${caseId}`
  const pick = picks[key]
  const trial = trialOf(style, size, caseId)
  const c = CASES.find((x) => x.id === caseId)!
  const choose = (name: string) => {
    setPicks((p) => ({ ...p, [key]: name }))
    setSeen(true)
  }
  const modelFirst = trial.steps[0]?.calls[0]?.name ?? "没调工具"

  return (
    <Lab title={LAB_TITLE} hint="你当一回模型：只看清单，挑一个工具，再和记录对。换清单、换返回值再来。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <Toggle label="名字、说明和参数" value={style} options={[["vague", "含糊"], ["clear", "清楚"]]} onChange={setStyle} />
        <Toggle label="返回值" value={size} options={[["long", "整条记录"], ["short", "只给要紧的"]]} onChange={setSize} />
        <Toggle label="问题" value={caseId} options={CASES.map((x, i) => [x.id, `问题 ${i + 1}`])} onChange={setCase} />
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-small font-medium">{c.task}</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {toolsOf(style).map((t) => (
            <li key={t.name}>
              <button
                type="button"
                aria-pressed={pick === t.name}
                onClick={() => choose(t.name)}
                className={cn("flex w-full flex-col rounded-md border px-2.5 py-1.5 text-left hover:border-foreground", pick === t.name && "border-foreground bg-sunken")}
              >
                <code className="text-small [overflow-wrap:anywhere]">{t.name}</code>
                <span className="text-caption text-muted-foreground">{t.description}</span>
                <span className="text-caption text-muted-foreground [overflow-wrap:anywhere]">{parameterLabel(t)}</span>
              </button>
            </li>
          ))}
        </ul>
        {!pick && (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => choose("skip")}>
            直接看记录
          </Button>
        )}
      </div>
      {pick ? (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <LabNote tone={kindOf(modelFirst) === caseId ? undefined : "warn"}>
            {pick !== "skip" && <>你挑的是 <code>{pick}</code>{kindOf(pick) === caseId ? "，查的正是要的东西。" : "，这个工具查的是别的东西。"}</>}
            记录里模型先请求调用 <code>{modelFirst}</code>
            {kindOf(modelFirst) === caseId ? "，挑对了。" : "，挑错了。"}
          </LabNote>
          <ol className="flex flex-col gap-1" aria-label="记录里的模型调用">
            {trial.steps.map((s, i) => (
              <li key={i} className="rounded-md border px-2.5 py-1.5">
                <p className="text-caption text-muted-foreground tabular">
                  第 {i + 1} 次模型调用 · 输入 {formatCount(s.input)} token
                </p>
                {s.calls.map((call, j) => (
                  <div key={j} className="text-small">
                    请求调用 <code>{call.name}</code>
                    {"output" in call && call.output !== undefined ? (
                      <details>
                        <summary className="cursor-pointer text-caption text-muted-foreground">返回了 {call.output.length} 个字符</summary>
                        <p className="text-caption [overflow-wrap:anywhere]">{call.output}</p>
                      </details>
                    ) : (
                      <span className="text-caption text-muted-foreground">　（模型调用次数用完，程序没有执行）</span>
                    )}
                  </div>
                ))}
                {s.text && <p className="text-small whitespace-pre-wrap">{s.text}</p>}
              </li>
            ))}
          </ol>
          {!trial.answer && <p className="text-small">{trial.modelCalls} 次模型调用用完，还没有回答。</p>}
          <p className="tabular text-small">这一问合计：调用模型 {trial.modelCalls} 次，输入 {formatCount(trial.inputTokens)} token。</p>
        </div>
      ) : null}
      {seen && (
        <div className="px-4 py-3">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{CASES.length} 个问题合计</th>
                  <th>第一次挑对</th>
                  <th>答出来</th>
                  <th>模型调用次数</th>
                  <th>输入 token</th>
                </tr>
              </thead>
              <tbody>
                {TABLE.map((r) => (
                  <tr key={r.id} data-current={r.id === `${style}-${size}` || undefined}>
                    <td className={cn(r.id === `${style}-${size}` && "font-medium")}>{r.label}</td>
                    <td className="tabular">{r.firstRight} / {r.n}</td>
                    <td className="tabular">{r.answered} / {r.n}</td>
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
