import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { EVENTS, FEATURES, NONE, costs, handled, outcome, type On } from "./super-agent-core"

export const LAB_TITLE = "开哪几个开关"
export const GOAL = "目标：四件事都接住"

const DETAIL = "示意：四个开关和四件事都是为这一课手写的规则，没有调用模型。开关对应的做法在公开的工程材料里能找到，结果不代表任何产品。"

function Node({ title, sub, dashed, hot }: { title: string; sub?: string; dashed?: boolean; hot?: boolean }) {
  return (
    <div className={cn("rounded-md border px-2.5 py-1.5 text-center text-small", dashed && "border-dashed", hot && "border-foreground")}>
      <p className="font-medium">{title}</p>
      {sub && <p className="text-caption text-muted-foreground">{sub}</p>}
    </div>
  )
}

export function SuperAgentLab() {
  const [on, setOn] = React.useState<On>(NONE)
  const [at, setAt] = React.useState(-1)
  const result = at >= 0 ? outcome(on, at) : null
  const got = handled(on)
  const price = costs(on)

  return (
    <Lab title={LAB_TITLE} hint={`先拨开关，再一件一件推。${GOAL}，看图多出了什么。`} actions={<Source kind="illustrative" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="工程特征" className="flex flex-col gap-1">
          {FEATURES.map((f) => (
            <label key={f.id} className="flex items-center gap-2 text-small">
              <input type="checkbox" checked={on[f.id]} onChange={(e) => (setOn({ ...on, [f.id]: e.target.checked }), setAt(-1))} />
              {f.label}
            </label>
          ))}
        </div>
        <div className="flex flex-col items-stretch gap-1.5" role="group" aria-label="系统图">
          <Node title="人" sub={on.channels ? "窗口，或群聊" : "只有它自己的窗口"} />
          {on.events && <Node title="事件入口" sub="测试失败、新消息……" dashed hot={at === 0} />}
          <Node title={on.workers ? "编排者会话" : "一个会话"} sub={on.workers ? "判断接不接、派给谁" : "所有事都在这一段对话里"} hot={at === 1 && !on.workers} />
          {on.workers && (
            <div className="grid grid-cols-2 gap-1.5">
              <Node title="工作会话 1" sub="修测试" hot={at >= 0} />
              <Node title="工作会话 2" sub="改文档" hot={at === 1} />
            </div>
          )}
          {on.durable && <Node title="会话记录" sub="只追加，在运行环境之外" dashed hot={at === 2} />}
          <Node title="运行环境" sub={at === 2 ? (on.durable ? "换了一台，接着做" : "没了") : "跑命令、改文件"} dashed hot={at === 2} />
        </div>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={at >= EVENTS.length - 1} onClick={() => setAt(at + 1)}>
            {at < 0 ? "推第一件事" : "下一件"}
          </Button>
          <Button size="sm" variant="ghost" disabled={at < 0} onClick={() => setAt(-1)}>
            重来
          </Button>
          <span className="text-small tabular text-muted-foreground">
            第 {at + 1} / {EVENTS.length} 件
          </span>
        </div>
        <div aria-live="polite" className="flex flex-col gap-2">
          {result && (
            <>
              <p className="text-small font-medium">{EVENTS[at].what}</p>
              <LabNote tone={result.ok ? undefined : "warn"}>{result.text}</LabNote>
            </>
          )}
          {at === EVENTS.length - 1 && (
            <p className="text-small">
              这套开关接住了 {got} / {EVENTS.length} 件。{got === EVENTS.length ? "代价也一起来了，见下面。" : "再改改开关。"}
            </p>
          )}
        </div>
        {price.length > 0 && (
          <ul className="list-disc pl-5 text-small text-muted-foreground" aria-label="多出来的代价">
            {price.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        )}
      </div>
    </Lab>
  )
}
