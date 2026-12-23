import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { Lab, Source } from "@/lab"
import { PARTIES, TRACKS } from "./protocols-core"

export const LAB_TITLE = "同一次查订单，三种接法"

export function ProtocolsLab() {
  const [track, setTrack] = React.useState(0)
  const [at, setAt] = React.useState(0)
  const t = TRACKS[track]
  const s = t.steps[at]
  const switchTo = (i: number) => {
    setTrack(i)
    setAt(0)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="逐条往下走，每条看清是谁发给谁。"
      actions={<Source kind="illustrative" detail="报文是照公开规范手写、删短过的样子：MCP 2026-07-28 版、A2A 1.0、OpenAI 兼容的 chat completions 格式（2026-12-24 读的）。没有真的发出去过，订单数据是编的。" />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选协议" className="flex flex-wrap gap-1">
          {TRACKS.map((x, i) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={i === track}
              onClick={() => switchTo(i)}
              className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", i === track && "border-foreground font-medium text-foreground")}
            >
              {x.label}
            </button>
          ))}
        </div>
        <p className="text-small text-muted-foreground">管的是{t.between}，一共 {t.steps.length} 步。</p>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <ul className="flex flex-wrap items-center gap-2" aria-label="参与的几方">
          {t.parties.map((p) => (
            <li key={p} className={cn("rounded-md border px-2.5 py-1 text-small", p === s.from || p === s.to ? "border-foreground font-medium" : "text-faint-foreground")}>
              {PARTIES[p]}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1.5">
          <span className="tabular min-w-0 flex-1 text-small text-muted-foreground">
            第 {at + 1} / {t.steps.length} 步
          </span>
          <Button variant="secondary" size="sm" disabled={at === 0} onClick={() => setAt(at - 1)}>
            <ChevronLeft />
            上一步
          </Button>
          <Button variant="primary" size="sm" disabled={at === t.steps.length - 1} onClick={() => setAt(at + 1)}>
            下一步
            <ChevronRight />
          </Button>
        </div>
        <div aria-live="polite" className="flex flex-col gap-1">
          <p className="text-small font-medium">
            {s.from === s.to ? `${PARTIES[s.from]}内部` : `${PARTIES[s.from]} → ${PARTIES[s.to]}`}：{s.title}
          </p>
          <p className="text-small text-muted-foreground">{s.note}</p>
          <pre className="overflow-x-auto rounded-md bg-sunken p-2.5 text-caption whitespace-pre-wrap [overflow-wrap:anywhere]">{s.wire}</pre>
        </div>
      </div>
    </Lab>
  )
}
