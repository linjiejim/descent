import * as React from "react"
import { Challenge, Lab, LabNote, SliderField, Source, formatCount, trace } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { RUNS, SIZE, START, fit, runOf, type Pick, type Policy } from "./window-core"
import { DOCS, HISTORY, QUESTION } from "./window-shop"

export const LAB_TITLE = "拼一次请求"
export const ROUND_LABELS = ["过敏", "发货时间", "外省几天", "运费", "活动", "压碎了"]
export const GOAL_LIMIT = 700

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每个请求发一次。每一块的 token 数是「问题加这一块」的输入减去「只有问题」的输入，两个数都是接口报的；合计是页面把各块相加，和整包实发的数差 {Math.abs(SIZE.system + SIZE.tools + SIZE.question + Object.values(SIZE.docs).reduce((a, b) => a + b, 0) + SIZE.rounds.reduce((a, b) => a + b, 0) - runOf("answer-full").input)} 个。上限是为实验设的小数字，不是这个模型的窗口。店铺、对话都是编的。原文在 public/data/context/window.raw.json。
  </>
)

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("rounded-md border px-2.5 py-1 text-small text-muted-foreground hover:text-foreground", on && "border-foreground bg-sunken font-medium text-foreground")}>
      {children}
    </button>
  )
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
    <span className="mr-1 text-small text-muted-foreground">{label}</span>
    {children}
  </div>
)

const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

export function WindowLab() {
  const [p, setP] = React.useState<Pick>(START)
  const [shown, setShown] = React.useState(false)
  const set = (patch: Partial<Pick>) => setP((old) => ({ ...old, ...patch }))
  const r = fit(p)
  const parts = [
    { label: "系统提示", n: p.system ? SIZE.system : 0, color: trace.data },
    { label: "工具定义", n: p.tools ? SIZE.tools : 0, color: trace.second },
    { label: "历史", n: r.rounds.reduce((s, i) => s + SIZE.rounds[i], 0), color: trace.third },
    { label: "资料", n: r.docs.reduce((s, d) => s + SIZE.docs[d], 0), color: trace.fourth },
    { label: "这次的问题", n: SIZE.question, color: trace.weights },
  ]
  const total = r.sent + p.reserve
  const span = Math.max(p.limit, total)
  const allergyKept = r.rounds.includes(0)
  const full = runOf("answer-full")
  const dropped = runOf("answer-dropped")

  return (
    <Lab title={LAB_TITLE} hint="往请求里放东西，看它们占多少 token。装不下时，按你选的规则处理。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <Row label="固定部分">
          <Chip on={p.system} onClick={() => set({ system: !p.system })}>系统提示 {SIZE.system}</Chip>
          <Chip on={p.tools} onClick={() => set({ tools: !p.tools })}>工具定义 {SIZE.tools}</Chip>
        </Row>
        <Row label="历史对话">
          {HISTORY.map((_, i) => (
            <Chip key={i} on={p.rounds.includes(i)} onClick={() => set({ rounds: toggle(p.rounds, i).sort((a, b) => a - b) })}>
              {i + 1}·{ROUND_LABELS[i]} {SIZE.rounds[i]}
            </Chip>
          ))}
        </Row>
        <Row label="资料">
          {DOCS.map((d) => (
            <Chip key={d.id} on={p.docs.includes(d.id)} onClick={() => set({ docs: DOCS.map((x) => x.id).filter((id) => toggle(p.docs, d.id).includes(id)) })}>
              {d.name} {SIZE.docs[d.id]}
            </Chip>
          ))}
        </Row>
        <Row label="装不下时">
          {([["error", "直接报错"], ["history", "从最早的对话丢起"], ["docs", "从后面的资料丢起"]] as [Policy, string][]).map(([id, text]) => (
            <Chip key={id} on={p.policy === id} onClick={() => set({ policy: id })}>{text}</Chip>
          ))}
        </Row>
        <SliderField label="一次请求的上限" value={p.limit} min={400} max={1200} step={50} onChange={(v) => set({ limit: Math.round(v) })} format={(v) => `${v} token`} />
        <SliderField label="给回答预留" value={p.reserve} min={0} max={300} step={50} onChange={(v) => set({ reserve: Math.round(v) })} format={(v) => `${v} token`} />
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <div className="relative h-6 overflow-hidden rounded-md border bg-sunken" role="img" aria-label={`输入 ${r.sent} token，预留 ${p.reserve}，上限 ${p.limit}`}>
          <div className="flex h-full">
            {parts.map((x) => (
              <div key={x.label} style={{ width: `${(x.n / span) * 100}%`, background: x.color }} />
            ))}
            <div className="border-l border-dashed border-foreground" style={{ width: `${(p.reserve / span) * 100}%` }} />
          </div>
          {total > p.limit && <div className="absolute top-0 h-full w-0.5 bg-foreground" style={{ left: `${(p.limit / span) * 100}%` }} />}
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted-foreground tabular">
          {parts.map((x) => (
            <li key={x.label} className="flex items-center gap-1">
              <span className="inline-block size-2 rounded-sm" style={{ background: x.color }} />
              {x.label} {x.n}
            </li>
          ))}
          <li>虚线框：预留 {p.reserve}</li>
        </ul>
        <p className="tabular text-small">
          发出去的输入 {formatCount(r.sent)}，加预留共 {formatCount(total)}，上限 {formatCount(p.limit)} token。
        </p>
        {!r.ok ? (
          <LabNote tone="bad">{p.policy === "error" ? `超出 ${total - p.limit} token，程序不发这次请求。` : `能丢的都丢完了，还超出 ${total - p.limit} token。`}</LabNote>
        ) : r.droppedRounds.length || r.droppedDocs.length ? (
          <LabNote tone="warn">
            装不下，程序丢掉了
            {r.droppedRounds.length ? `第 ${r.droppedRounds.map((i) => i + 1).join("、")} 轮对话` : r.droppedDocs.map((id) => DOCS.find((d) => d.id === id)!.name).join("、")}。
            {r.droppedRounds.includes(0) && "过敏那句话只在第 1 轮，这次请求里没有了。"}
          </LabNote>
        ) : (
          <LabNote>{allergyKept ? "装得下。过敏那句话在这次请求里。" : "装得下。这次请求里没有过敏那句话。"}</LabNote>
        )}
      </div>
      <div className="px-4 py-3">
        <Challenge
          id="context/window:fit"
          onRestart={() => setP(START)}
          goals={[
            {
              id: "keep",
              text: `上限不超过 ${GOAL_LIMIT}，预留至少 100，系统提示、工具定义、点心目录和过敏那轮都要发出去`,
              met: r.ok && p.limit <= GOAL_LIMIT && p.reserve >= 100 && p.system && p.tools && r.docs.includes("menu") && allergyKept,
              status: `现在上限 ${p.limit}`,
              hint: "光靠自动丢最早的对话，第 1 轮最先走。自己先去掉别的。",
            },
          ]}
        />
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-small font-medium">同一句「{QUESTION}」，真问了两次</p>
        {!shown ? (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setShown(true)}>
            看记录里的两个回答
          </Button>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">
            {[
              ["整包都发", full],
              ["只少了第 1 轮", dropped],
            ].map(([name, run]) => {
              const x = run as typeof full
              return (
                <div key={name as string} className="rounded-md border px-2.5 py-1.5">
                  <p className="text-caption text-muted-foreground tabular">
                    {name as string} · 输入 {formatCount(x.input)} token
                  </p>
                  <p className="text-small whitespace-pre-wrap">{x.text}</p>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </Lab>
  )
}
