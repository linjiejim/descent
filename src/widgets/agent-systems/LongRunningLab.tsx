import * as React from "react"
import { Lab, LabNote, SliderField, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { KEEP_TURNS, TASK, VARIANTS, want } from "./long-running-shop.ts"
import { RUNS, action, firstOff, firstWrongPrice, stepsOf, totals, windowOf, wrongItems, type Way } from "./long-running-core"

export const LAB_TITLE = "哪一步开始跑偏"
export const LOOKS = 3

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，三种做法各只跑一次，每次最多 18 步。「只带最近三轮」是我们故意加的限制，用来制造跑偏；跑偏本身是录到的。商品和通知都是编的。原文在 public/data/agent-systems/long-running.raw.json。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function LongRunningLab() {
  const steps = stepsOf("trim")
  const [at, setAt] = React.useState(0)
  const [looked, setLooked] = React.useState<number[]>([])
  const [verdict, setVerdict] = React.useState<number | "give-up" | null>(null)
  const [way, setWay] = React.useState<Way>("note")
  const answer = firstOff("trim")
  const wrong = firstWrongPrice("trim")
  const item = steps[wrong].set!
  const step = steps[at]
  const open = looked.includes(at)
  const done = verdict !== null
  const other = stepsOf(way)

  return (
    <Lab title={LAB_TITLE} hint={`拖时间轴找第一次重复改价或改错价。重复改同一件，价格没变也算跑偏。可以查 ${LOOKS} 次输入。`} actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-small whitespace-pre-wrap">{TASK}</p>
        <p className="text-caption text-muted-foreground">改完 P02 时，工具结果里带回一条通知。程序每次只发任务和最近 {KEEP_TURNS} 轮对话。</p>
        <SliderField label="第几步" min={1} max={steps.length} step={1} value={at + 1} onChange={(v) => setAt(v - 1)} />
        <p className="text-small font-medium" aria-live="polite">
          第 {at + 1} 步：{action(step)}。
        </p>
        {step.say && <p className="text-small whitespace-pre-wrap text-muted-foreground">{step.say}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" disabled={open || (!done && looked.length >= LOOKS)} onClick={() => setLooked((x) => [...x, at])}>
            查这一步收到了什么
          </Button>
          <span className="text-small tabular text-muted-foreground">还能查 {Math.max(0, LOOKS - looked.length)} 次</span>
          {!done && (
            <>
              <Button size="sm" onClick={() => setVerdict(at)}>
                指认这一步
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setVerdict("give-up")}>
                直接看答案
              </Button>
            </>
          )}
        </div>
        {open && (
          <div className="rounded-md border p-2.5 text-small">
            <p>任务清单，加上下面这几轮{at === 0 ? "（还没有）" : ""}：</p>
            <ol className="flex flex-col gap-1">
              {windowOf(at).map((t) => (
                <li key={t.n} className="border-t pt-1">
                  <span className="text-caption text-muted-foreground">第 {t.n} 步</span> {t.say} {t.did}。{t.result && <span className="text-muted-foreground">返回：{t.result}</span>}
                </li>
              ))}
            </ol>
            <p className="mt-1 font-medium">{step.sawNotice ? "通知还在这次输入里。" : "这次输入里没有那条通知的原文。"}</p>
          </div>
        )}
        {done && (
          <LabNote tone={verdict === answer ? undefined : "warn"}>
            第 {answer + 1} 步第一次重复改价，{action(steps[answer])}，价格没变。第 {wrong + 1} 步才第一次改错价，{action(steps[wrong])}，应保持 {want(item.id)} 元。这时通知原文已不在输入里，之前的回复还提到要跳过联名商品，它却没照做。
          </LabNote>
        )}
      </div>
      {done && (
        <div className="flex flex-col gap-2 px-4 py-3">
          <p className="text-small">
            按记录重算，第 {answer} 步结束时{wrongItems("trim", answer).length === 0 ? "价格已全对" : "还有价格不对"}。如果当时存下价格表作为检查点，就能在支持恢复的系统里退回这一步。这次没有实际存表或回退。
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>做法</th>
                  <th>模型调用</th>
                  <th>改价次数</th>
                  <th>输入 token 合计</th>
                  <th>最后错几件</th>
                </tr>
              </thead>
              <tbody>
                {VARIANTS.map((v) => {
                  const t = totals(v.id)
                  return (
                    <tr key={v.id}>
                      <td>{v.label}</td>
                      <td className="tabular">{t.calls}</td>
                      <td className="tabular">{t.changes}</td>
                      <td className="tabular">{formatCount(t.input)}</td>
                      <td className="tabular">{t.wrong}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div role="group" aria-label="看哪一份记录" className="flex flex-wrap gap-1">
            {VARIANTS.map((v) => (
              <button key={v.id} type="button" aria-pressed={v.id === way} onClick={() => setWay(v.id)} className={chip(v.id === way)}>
                {v.label}
              </button>
            ))}
          </div>
          <p className="text-small text-muted-foreground">{VARIANTS.find((v) => v.id === way)!.description}</p>
          <ol className="flex flex-col gap-1">
            {other.map((s, i) => (
              <li key={i} className="border-t pt-1 text-small">
                <span className="text-caption text-muted-foreground">第 {i + 1} 步</span> {action(s)}
                {s.saved && (
                  <details>
                    <summary className="cursor-pointer text-caption">看文件内容</summary>
                    <pre className="whitespace-pre-wrap text-caption">{s.saved}</pre>
                  </details>
                )}
              </li>
            ))}
          </ol>
          <p className="text-small whitespace-pre-wrap">最后的报告：{totals(way).report}</p>
        </div>
      )}
    </Lab>
  )
}
