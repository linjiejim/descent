import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { grade, itemOf } from "./rag-handbook"
import { CASE_IDS, PREVIEW, hits, open, pipelinePassages } from "./agentic-search-tools"
import { okOf, toolCalls, totals, trialOf, type Way } from "./agentic-search-core"
import { Handbook, recordedDetail } from "./RagLab"

export const LAB_TITLE = "你来查：搜索和打开"
const WAY_NAME: Record<Way, string> = { fixed: "固定流水线", agent: "Agent" }

interface Game {
  query: string
  found: string[] | null
  opened: string[]
  searches: number
  answer: string
  done: "answered" | "skipped" | null
}
const NEW: Game = { query: "", found: null, opened: [], searches: 0, answer: "", done: null }

export function AgenticSearchLab() {
  const [id, setId] = React.useState(CASE_IDS[0])
  const [games, setGames] = React.useState<Record<string, Game>>({})
  const g = games[id] ?? NEW
  const set = (patch: Partial<Game>) => setGames((all) => ({ ...all, [id]: { ...(all[id] ?? NEW), ...patch } }))
  const item = itemOf(id)
  const fixed = trialOf("fixed", id)
  const agent = trialOf("agent", id)
  const steps = g.searches + g.opened.length
  const mine = grade(id, g.answer)
  const seen = Object.values(games).some((x) => x.done)
  const doSearch = () => g.query.trim() && set({ found: hits(g.query).map((s) => s.id), searches: g.searches + 1 })

  return (
    <Lab title={LAB_TITLE} hint="你有两个动作：搜索、打开。找到依据就写下答案交卷，步数越少越好。" actions={<Source kind="recorded" detail={recordedDetail("agentic-search.raw.json")} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="问题" className="flex flex-wrap gap-1">
          {CASE_IDS.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-pressed={id === c}
              onClick={() => setId(c)}
              className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", id === c && "border-foreground font-medium text-foreground")}
            >
              问题 {i + 1}
              {games[c]?.done ? " ✓" : ""}
            </button>
          ))}
        </div>
        <p className="text-body font-medium">{item.text}</p>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            doSearch()
          }}
        >
          <input aria-label="搜索词" className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-body" value={g.query} maxLength={40} placeholder="输入关键词" onChange={(e) => set({ query: e.target.value })} />
          <Button size="sm" type="submit">
            搜索
          </Button>
        </form>
        {g.found &&
          (g.found.length === 0 ? (
            <p className="text-small text-muted-foreground">没有找到。换个词试试。</p>
          ) : (
            <ul className="flex flex-col gap-1" aria-label="搜索结果">
              {g.found.map((sid) => {
                const [title, ...rest] = open(sid).split("：")
                const isOpen = g.opened.includes(sid)
                return (
                  <li key={sid} className="flex flex-col gap-1 rounded-md border px-2.5 py-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-small">
                        <code>{sid}</code> {title}：{isOpen ? rest.join("：") : `${rest.join("：").slice(0, PREVIEW)}…`}
                      </span>
                      {!isOpen && (
                        <Button size="sm" variant="ghost" onClick={() => set({ opened: [...g.opened, sid] })}>
                          打开
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ))}
        {g.opened.length > 0 && (
          <details>
            <summary className="cursor-pointer text-small text-muted-foreground">打开过的段落（{g.opened.length}）</summary>
            {g.opened.map((sid) => (
              <p key={sid} className="text-small">
                {open(sid)}
              </p>
            ))}
          </details>
        )}
        <p className="tabular text-small text-muted-foreground">
          你用了 {steps} 步（搜索 {g.searches} 次，打开 {g.opened.length} 段）
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (g.answer.trim()) set({ done: "answered" })
          }}
        >
          <input aria-label="你的答案" className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-body" value={g.answer} maxLength={80} placeholder="你的答案（问题有两问就都答）" onChange={(e) => set({ answer: e.target.value, done: null })} />
          <Button size="sm" type="submit" disabled={!g.answer.trim()}>
            交卷
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => set({ done: "skipped" })}>
            直接看记录
          </Button>
        </form>
      </div>
      {g.done && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          {g.done === "answered" && (
            <LabNote tone={mine.ok ? undefined : "warn"}>
              你的答案{mine.note}。请核对依据。标准答案：{item.answer}（按关键词判分，可能误判。）
            </LabNote>
          )}
          {g.done === "skipped" && <LabNote>标准答案：{item.answer}</LabNote>}
          <div className="grid gap-2 sm:grid-cols-2">
            <section className="flex flex-col gap-1 rounded-md border px-2.5 py-1.5">
              <p className="text-small font-medium">
                {WAY_NAME.fixed}：{okOf(fixed) ? "对" : "错"}
              </p>
              <p className="text-caption text-muted-foreground">
                程序用问题原话搜一次，取原段，不重排 → 调用模型 {fixed.modelCalls} 次
              </p>
              <details>
                <summary className="cursor-pointer text-caption text-muted-foreground">交给模型的 {pipelinePassages(item.text).length} 段</summary>
                {pipelinePassages(item.text).map((p) => (
                  <p key={p} className="text-caption">
                    {p}
                  </p>
                ))}
              </details>
              <p className="text-small">{fixed.answer}</p>
            </section>
            <section className="flex flex-col gap-1 rounded-md border px-2.5 py-1.5">
              <p className="text-small font-medium">
                {WAY_NAME.agent}：{okOf(agent) ? "对" : "错"}
              </p>
              <p className="text-caption text-muted-foreground">
                调用模型 {agent.modelCalls} 次，调用工具 {toolCalls(agent)} 次
              </p>
              <ol className="flex flex-col" aria-label="Agent 的工具调用">
                {agent.steps.flatMap((s, i) =>
                  s.calls.map((c, j) => (
                    <li key={`${i}-${j}`} className="text-caption [overflow-wrap:anywhere]">
                      第 {i + 1} 次模型调用要的：{c.name === "search" ? "搜索" : "打开"}「{String(Object.values(c.input as Record<string, unknown>)[0])}」
                    </li>
                  )),
                )}
              </ol>
              <p className="text-small">{agent.answer}</p>
            </section>
          </div>
        </div>
      )}
      {seen && (
        <div className="px-4 py-3">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{CASE_IDS.length} 题合计</th>
                  <th>答对</th>
                  <th>模型调用</th>
                  <th>工具调用</th>
                  <th>输入 token</th>
                </tr>
              </thead>
              <tbody>
                {(["fixed", "agent"] as Way[]).map((w) => {
                  const t = totals(w)
                  return (
                    <tr key={w}>
                      <td>{WAY_NAME[w]}</td>
                      <td className="tabular">
                        {t.right} / {t.n}
                      </td>
                      <td className="tabular">{t.modelCalls}</td>
                      <td className="tabular">{t.toolCalls}</td>
                      <td className="tabular">{formatCount(t.input)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="px-4 py-3">
        <Handbook />
      </div>
    </Lab>
  )
}
