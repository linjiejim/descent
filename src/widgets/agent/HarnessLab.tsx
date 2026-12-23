import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { PHASES, POLICIES, RUNS, cut, restart, runToEnd, runToRefund, start, step, type Entry, type Phase, type Policy, type State } from "./harness-core"

export const LAB_TITLE = "跑到一半，拔掉电源"

const DETAIL = (
  <>
    循环是在你的浏览器里真跑的：拼消息、查参数、执行玩具工具、写日志。模型是假的，只按顺序回放一次真实记录里的回复（{RUNS.model}，{RUNS.recordedAt} 录制，{RUNS.totalCalls} 次模型调用，关掉思考模式，温度 0）。断电、日志和退款系统是程序模拟的。订单是编的。原文在 public/data/agent/harness.raw.json。
  </>
)

const ORDER: Phase[] = ["build", "call", "logReply", "check", "run", "logResult"]
const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

function line(e: Entry) {
  if (e.kind === "tool") return `结果（${e.name}）：${e.output}`
  const calls = e.reply.tool_calls?.map((c) => `调用 ${c.function.name} ${c.function.arguments}`) ?? []
  return `模型：${[...calls, e.reply.content].filter(Boolean).join("　")}`
}

function Store({ title, items, empty }: { title: string; items: Entry[]; empty: string }) {
  return (
    <div className="min-w-0">
      <p className="text-caption text-muted-foreground">
        {title}　<span className="tabular">{items.length} 条</span>
      </p>
      <ul className="mt-1 max-h-48 min-h-10 overflow-y-auto rounded-md bg-sunken px-2 py-1">
        {items.length === 0 && <li className="text-caption text-muted-foreground">{empty}</li>}
        {items.map((e, i) => (
          <li key={i} className="truncate text-caption" title={line(e)}>
            {line(e)}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HarnessLab() {
  const [s, setS] = React.useState<State>(() => start("none"))
  const off = s.phase === "off"
  const over = s.phase === "done"
  return (
    <Lab title={LAB_TITLE} hint="一步一步走，随时拔电源，再重启。看退款办了几笔。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="日志怎么记" className="flex flex-wrap gap-1">
          {POLICIES.map((p: { id: Policy; label: string }) => (
            <button key={p.id} type="button" aria-pressed={s.policy === p.id} onClick={() => setS(start(p.id))} className={chip(s.policy === p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="text-small text-muted-foreground">{POLICIES.find((p) => p.id === s.policy)!.description}</p>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" disabled={off || over} onClick={() => setS(step(s))}>
            走一步
          </Button>
          <Button size="sm" variant="secondary" disabled={off || over} onClick={() => setS(runToRefund(s))}>
            跑到退款刚办完
          </Button>
          <Button size="sm" variant="secondary" disabled={off || over} onClick={() => setS(runToEnd(s))}>
            跑完
          </Button>
          <Button size="sm" variant="secondary" disabled={off || over} onClick={() => setS(cut(s))}>
            拔电源
          </Button>
          <Button size="sm" disabled={!off} onClick={() => setS(restart(s))}>
            重启
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setS(start(s.policy))}>
            从头再来
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <ol className="flex flex-wrap gap-1">
          {ORDER.map((p) => (
            <li key={p} aria-current={s.phase === p ? "step" : undefined} className={cn("rounded-md border px-2 py-0.5 text-caption text-muted-foreground", s.phase === p && "border-foreground font-medium text-foreground")}>
              {PHASES[p]}
            </li>
          ))}
        </ol>
        <p className="text-small">
          刚才：{s.note}　下一步：<span className="font-medium">{PHASES[s.phase]}</span>
        </p>
        <div className="grid gap-2 @md:grid-cols-2">
          <Store title="内存里的对话" items={s.mem} empty={off ? "断电后是空的" : "还没有"} />
          <Store title="磁盘上的日志" items={s.disk} empty="空的" />
        </div>
        <p className="tabular text-small">
          模型调用 {s.modelCalls} 次　退款 {s.refunds.length} 笔，共 {s.refunds.reduce((a, r) => a + r.amount, 0).toFixed(2)} 元
        </p>
        {s.refunds.length > 1 && <LabNote tone="bad">同一件事退了 {s.refunds.length} 次钱。</LabNote>}
        {over && s.refunds.length === 1 && <LabNote>办完了，退款正好 {s.refunds.length} 笔。</LabNote>}
      </div>
    </Lab>
  )
}
