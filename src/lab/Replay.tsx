import * as React from "react"
import { Bot, ChevronLeft, ChevronRight, Cog, ListRestart, TriangleAlert } from "lucide-react"
import { Button, IconButton, Progress } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { formatCount } from "jim-learn/kit/lab"
import { actorOf, parseRecording, type Message, type Part, type ReplayEvent, type ReplayRecording, type RequestEvent, type ResponseEvent } from "./replay-format"

/*
 * Replaying real calls to a large language model, one event at a time, forwards and back: on one side the run
 * (what the program did, what the model output), on the other everything the model was sent for the call in
 * view, item by item with its tokens, against the context window. Several recordings of one task are variants
 * the learner can switch between. Any line opens to its raw JSON.
 *
 * Lives inside a <Lab> (with <Source kind="recorded">).
 */

const tokens = (n: number) => `${formatCount(n)} tokens`

function short(v: unknown, max = 80): string {
  const s = typeof v === "string" ? v : JSON.stringify(v)
  const one = s.replace(/\s+/g, " ").trim()
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

/** One sentence per event, in the words of who did it. */
function describe(e: ReplayEvent): { what: string; detail?: string } {
  switch (e.kind) {
    case "request": {
      const tools = e.tools?.length ? `、${e.tools.length} 个工具` : ""
      return { what: `发出第 ${e.call} 次调用`, detail: `${e.messages.length} 条消息${tools}` }
    }
    case "response": {
      const calls = e.content.filter((c) => c.type === "tool_call")
      const text = e.content.filter((c) => c.type === "text").map((c) => c.text).join(" ")
      const what = calls.length ? `要求调用 ${calls.map((c) => c.name).join("、")}` : "输出回答"
      const asked = calls.map((c) => `${c.name}(${short(c.input, 48)})`).join("；")
      return { what, detail: [text && short(text, 48), asked].filter(Boolean).join(" · ") }
    }
    case "tool_run":
      return { what: `执行工具 ${e.name}`, detail: short(e.input) }
    case "tool_result":
      return { what: e.isError ? "把出错信息放回上下文" : "把工具结果放回上下文", detail: short(e.output) }
  }
}

const ACTOR = {
  model: { label: "模型输出", Icon: Bot },
  program: { label: "程序", Icon: Cog },
} as const

function RawJson({ value, label }: { value: unknown; label: string }) {
  const [open, setOpen] = React.useState(false)
  const id = React.useId()
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="rounded-xs text-caption text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground hover:decoration-foreground"
      >
        {open ? "收起原始 JSON" : "原始 JSON"}
        <span className="sr-only">：{label}</span>
      </button>
      {open && (
        <pre id={id} className="mt-1 max-h-64 overflow-auto rounded-md border bg-background p-2 font-mono text-caption whitespace-pre-wrap [overflow-wrap:anywhere]">
          {JSON.stringify(value, null, 2)}
        </pre>
      )}
    </div>
  )
}

function partText(p: Part): string {
  if (p.type === "text") return p.text
  if (p.type === "tool_call") return `调用 ${p.name}(${JSON.stringify(p.input)})`
  return `${p.isError ? "出错：" : ""}${p.output}`
}

const ROLE: Record<Message["role"], string> = {
  user: "用户",
  assistant: "模型上一轮的输出（程序原样放回）",
  tool: "工具结果（程序放回）",
}

interface Item {
  key: string
  label: string
  text: string
  tokens?: number
  raw: unknown
  isNew: boolean
}

/** Everything one request puts in front of the model, as items. */
function itemsOf(req: RequestEvent, prev: RequestEvent | undefined): Item[] {
  const items: Item[] = []
  if (req.system) items.push({ key: "system", label: "系统提示", text: req.system.text, tokens: req.system.tokens, raw: req.system, isNew: !prev })
  for (const t of req.tools ?? [])
    items.push({ key: `tool:${t.name}`, label: `工具定义 ${t.name}`, text: t.description, tokens: t.tokens, raw: t, isNew: !prev?.tools?.some((p) => p.name === t.name) })
  req.messages.forEach((m, i) =>
    items.push({ key: `m${i}`, label: ROLE[m.role], text: m.content.map(partText).join("\n"), tokens: m.tokens, raw: m, isNew: i >= (prev?.messages.length ?? 0) }),
  )
  return items
}

function ContextItem({ item }: { item: Item }) {
  return (
    <li className="py-2">
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 text-caption text-muted-foreground">
          {item.label}
          {item.isNew && <span className="ml-1.5 rounded-xs border px-1 text-faint-foreground">新加</span>}
        </span>
        <span className="tabular shrink-0 text-caption text-muted-foreground">{item.tokens != null ? tokens(item.tokens) : "—"}</span>
      </div>
      <p className="line-clamp-3 text-small whitespace-pre-wrap [overflow-wrap:anywhere]">{item.text}</p>
      <RawJson value={item.raw} label={item.label} />
    </li>
  )
}

function ContextView({ events, at, contextWindow, tokenCounting }: { events: ReplayEvent[]; at: number; contextWindow: number; tokenCounting?: string }) {
  const reqIndex = events.slice(0, at + 1).findLastIndex((e) => e.kind === "request")
  if (reqIndex < 0) return <p className="text-small text-muted-foreground">还没有调用模型。</p>
  const req = events[reqIndex] as RequestEvent
  const prev = events.slice(0, reqIndex).findLast((e): e is RequestEvent => e.kind === "request")
  const res = events.find((e): e is ResponseEvent => e.kind === "response" && e.call === req.call)
  const items = itemsOf(req, prev)
  const counted = items.reduce((s, i) => s + (i.tokens ?? 0), 0)
  const input = res?.usage.input ?? counted
  const overhead = res ? res.usage.input - counted : 0
  const share = input / contextWindow
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="text-small font-medium">第 {req.call} 次调用：程序发出去的全部内容</h3>
      <div>
        <Progress value={Math.min(input, contextWindow)} max={contextWindow} aria-label="上下文用量" />
        <p className="tabular mt-1 text-caption text-muted-foreground">
          {tokens(input)} / {formatCount(contextWindow)}（{share < 0.001 ? "不到 0.1" : (share * 100).toFixed(1)}%）
          {res?.usage.cachedInput ? `，其中 ${formatCount(res.usage.cachedInput)} 来自缓存` : ""}
        </p>
        {tokenCounting && <TokenNote text={tokenCounting} />}
      </div>
      <ol className="divide-y">
        {items.map((it) => (
          <ContextItem key={it.key} item={it} />
        ))}
        {res && overhead > 0 && (
          <li className="flex items-baseline gap-2 py-2 text-caption text-muted-foreground">
            <span className="min-w-0 flex-1">没法归到上面任何一项的部分</span>
            <span className="tabular shrink-0">{tokens(overhead)}</span>
          </li>
        )}
      </ol>
    </div>
  )
}

/** How the per-item counts were made, one click away: the total is the API's, the items are not. */
function TokenNote({ text }: { text: string }) {
  const [open, setOpen] = React.useState(false)
  const id = React.useId()
  return (
    <p className="mt-0.5 text-caption text-muted-foreground">
      总数是接口报的；逐项的数怎么来的，
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="rounded-xs underline decoration-input underline-offset-4 hover:text-foreground hover:decoration-foreground"
      >
        {open ? "收起" : "看说明"}
      </button>
      {open && (
        <span id={id} className="mt-1 block">
          {text}
        </span>
      )}
    </p>
  )
}

/** The current response in full: its text and every tool call with its input, as the model output them. */
function FullOutput({ e }: { e: ResponseEvent }) {
  return (
    <div className="mt-1 flex flex-col gap-1">
      {e.content.map((c, i) =>
        c.type === "text" ? (
          <p key={i} className="text-small whitespace-pre-wrap [overflow-wrap:anywhere]">
            {c.text}
          </p>
        ) : c.type === "tool_call" ? (
          <p key={i} className="font-mono text-caption [overflow-wrap:anywhere]">
            {c.name}({JSON.stringify(c.input)})
          </p>
        ) : null,
      )}
    </div>
  )
}

function EventRow({ e, current, index }: { e: ReplayEvent; current: boolean; index: number }) {
  const actor = actorOf(e)
  const { label, Icon } = ACTOR[actor]
  const { what, detail } = describe(e)
  return (
    <li
      data-actor={actor}
      data-current={current || undefined}
      aria-current={current ? "step" : undefined}
      className={cn(
        "border-l-2 py-1.5 pr-2 pl-2.5",
        actor === "model" ? "border-foreground bg-sunken" : "border-dashed border-input",
        !current && "opacity-70",
      )}
    >
      <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span className={cn(actor === "model" && "font-medium text-foreground")}>{label}</span>
        <span className="tabular ml-auto shrink-0 text-faint-foreground">#{index + 1}</span>
      </div>
      <p className={cn("text-small", current && "font-medium")}>{what}</p>
      {current && e.kind === "response" ? (
        <FullOutput e={e} />
      ) : current && e.kind === "tool_result" ? (
        <p className="text-caption text-muted-foreground whitespace-pre-wrap [overflow-wrap:anywhere]">{e.output}</p>
      ) : (
        detail && <p className="text-caption text-muted-foreground [overflow-wrap:anywhere]">{detail}</p>
      )}
      {e.kind === "response" && (
        <p className="tabular text-caption text-faint-foreground">
          输入 {formatCount(e.usage.input)} · 输出 {formatCount(e.usage.output)} tokens · 停在 {e.stopReason}
        </p>
      )}
      {current && <RawJson value={e.raw ?? e} label={what} />}
    </li>
  )
}

/** What the end of the recording means, read off its last event. */
function EndNote({ e }: { e: ReplayEvent }) {
  if (e.kind !== "response") return null
  const asked = e.content.some((c) => c.type === "tool_call")
  return (
    <p className="text-caption text-muted-foreground">
      {asked ? "记录到这里结束：模型最后要的工具调用，程序没有执行。" : "模型这次没要工具，循环到这里结束。"}
    </p>
  )
}

export function Replay({ recordings, label = "记录回放" }: { recordings: ReplayRecording[]; label?: string }) {
  if (recordings.length === 0) throw new Error("<Replay> needs at least one recording")
  const [variant, setVariant] = React.useState(0)
  const [at, setAt] = React.useState(0)
  const rec = recordings[Math.min(variant, recordings.length - 1)]
  const events = rec.events
  const last = events.length - 1
  const listRef = React.useRef<HTMLOListElement>(null)

  const go = (n: number) => setAt(Math.min(last, Math.max(0, n)))
  const switchTo = (i: number) => {
    setVariant(i)
    setAt(0)
  }

  // keep the current event in view inside the timeline's own scroll box (never the page)
  React.useEffect(() => {
    const box = listRef.current
    const row = box?.querySelector<HTMLElement>("[data-current]")
    if (!box || !row) return
    if (row.offsetTop < box.scrollTop || row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight
  }, [at, variant])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[e.key]
    if (to === undefined) return
    e.preventDefault()
    go(to)
  }

  const m = rec.meta
  return (
    <div role="group" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown} className="divide-y outline-none">
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-small">
          <span className="text-muted-foreground">任务　</span>
          {rec.task}
        </p>
        {recordings.length > 1 && (
          <div role="group" aria-label="切换运行" className="flex flex-wrap gap-1">
            {recordings.map((r, i) => (
              <button
                key={r.variant.id}
                type="button"
                aria-pressed={i === variant}
                onClick={() => switchTo(i)}
                className={cn(
                  "h-7 rounded-md border px-2.5 text-small text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground",
                  i === variant && "border-foreground font-medium text-foreground",
                )}
              >
                {r.variant.label}
              </button>
            ))}
          </div>
        )}
        {rec.variant.description && <p className="text-small text-muted-foreground">{rec.variant.description}</p>}
        <p className="text-caption text-faint-foreground [overflow-wrap:anywhere]">
          {m.model} · 录制于 {m.recordedAt} · <span className="font-mono">{m.script}</span>
        </p>
        {m.fixture && (
          <p className="flex items-start gap-1.5 text-caption text-warning">
            <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            手写的测试夹具，不是真实记录。
          </p>
        )}
      </div>

      <div className="@container">
        <div className="grid @xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2 px-4 py-3">
            <div className="flex items-center gap-1.5">
              <IconButton label="回到开头" variant="ghost" size="icon-sm" disabled={at === 0} onClick={() => go(0)} aria-keyshortcuts="Home" className="text-muted-foreground">
                <ListRestart />
              </IconButton>
              <span className="tabular min-w-0 flex-1 text-small text-muted-foreground">
                第 {at + 1} / {events.length} 步
              </span>
              <Button variant="secondary" size="sm" disabled={at === 0} onClick={() => go(at - 1)} aria-keyshortcuts="ArrowLeft">
                <ChevronLeft />
                上一步
              </Button>
              <Button variant="primary" size="sm" disabled={at === last} onClick={() => go(at + 1)} aria-keyshortcuts="ArrowRight">
                下一步
                <ChevronRight />
              </Button>
            </div>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted-foreground" aria-hidden>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-0.5 bg-foreground" />
                模型输出的
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 border-l-2 border-dashed border-input" />
                程序做的
              </span>
            </p>
            <ol ref={listRef} aria-label="事件" aria-live="polite" className="relative flex max-h-96 flex-col gap-1 overflow-y-auto @xl:max-h-none">
              {events.slice(0, at + 1).map((e, i) => (
                <EventRow key={e.id} e={e} index={i} current={i === at} />
              ))}
            </ol>
            {at === last && <EndNote e={events[last]} />}
          </div>
          <div className="min-w-0 border-t px-4 py-3 @xl:border-t-0 @xl:border-l">
            <ContextView events={events} at={at} contextWindow={m.contextWindow} tokenCounting={m.tokenCounting} />
          </div>
        </div>
      </div>
    </div>
  )
}

type Loaded = { status: "loading" } | { status: "ready"; recordings: ReplayRecording[] } | { status: "error"; error: string }

/**
 * Load and check recordings from public/ (`/data/<chapter>/<name>.json`), in the order given.
 * Widgets show a spinner while loading and the message on error.
 */
export function useRecordings(urls: string[]): Loaded {
  const key = urls.join("\n")
  const [state, setState] = React.useState<Loaded>({ status: "loading" })
  React.useEffect(() => {
    let live = true
    setState({ status: "loading" })
    Promise.all(
      key.split("\n").map(async (u) => {
        const res = await fetch(u)
        if (!res.ok) throw new Error(`${u}: ${res.status}`)
        return parseRecording(await res.json())
      }),
    ).then(
      (recordings) => live && setState({ status: "ready", recordings }),
      (err: unknown) => live && setState({ status: "error", error: err instanceof Error ? err.message : String(err) }),
    )
    return () => {
      live = false
    }
  }, [key])
  return state
}
