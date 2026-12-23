import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { charTokens } from "@/engine/bm25"
import { METHOD_NAME, PASSAGES, QUESTIONS, ROWS, TABLE, TOP, hit, placeOf, rank, unknownChars, type Method } from "./vector-search-core"

export const LAB_TITLE = "你先排前三"
const METHODS: Method[] = ["keyword", "vector"]

/** The passage with the characters it shares with the query marked. */
function Marked({ text, query }: { text: string; query: string }) {
  const q = new Set(charTokens(query))
  return (
    <>
      {[...text].map((c, i) =>
        q.has(c) ? (
          <mark key={i} className="rounded-sm bg-muted font-semibold text-foreground underline">
            {c}
          </mark>
        ) : (
          c
        ),
      )}
    </>
  )
}

const placeText = (p: number | null) => (p === null ? "没找到" : `第 ${p}`)

function OwnQuery() {
  const [query, setQuery] = React.useState("")
  const asked = charTokens(query).length > 0
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <label className="flex flex-col gap-1 text-small text-muted-foreground">
        换你出题：写一句问法，看两种办法各排出什么
        <input className="h-8 rounded-md border bg-background px-2 text-body text-foreground" value={query} maxLength={40} placeholder="例如：雪夜回家的人" onChange={(e) => setQuery(e.target.value)} />
      </label>
      {asked && (
        <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">
          {METHODS.map((m) => {
            const r = rank(m, query)
            return (
              <div key={m} className="rounded-md border px-2.5 py-1.5">
                <p className="text-small font-medium">{METHOD_NAME[m]}</p>
                {r.order.length === 0 ? (
                  <p className="text-small text-muted-foreground">{m === "keyword" ? "没有一段和它有相同的字。" : "这些字都不在字表里。"}</p>
                ) : (
                  <ol className="text-small">
                    {r.order.slice(0, TOP).map((i, k) => (
                      <li key={i}>
                        {k + 1}. 《{PASSAGES[i].title}》 <span className="tabular text-muted-foreground">{r.scores[i].toFixed(2)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )
          })}
        </div>
      )}
      {unknownChars(query).length > 0 && <p className="text-caption text-muted-foreground">字表里没有「{unknownChars(query).join("」「")}」，字向量这边没算它。</p>}
    </div>
  )
}

export function VectorSearchLab() {
  const [id, setId] = React.useState(QUESTIONS[0].id)
  const [picks, setPicks] = React.useState<Record<string, number[]>>({})
  const [done, setDone] = React.useState<Record<string, boolean>>({})
  const q = QUESTIONS.find((x) => x.id === id)!
  const mine = picks[id] ?? []
  const shown = done[id] ?? false
  const toggle = (i: number) => {
    if (shown) return
    setPicks((p) => {
      const cur = p[id] ?? []
      const next = cur.includes(i) ? cur.filter((x) => x !== i) : cur.length < TOP ? [...cur, i] : cur
      return { ...p, [id]: next }
    })
  }
  const myPlace = (qid: string) => {
    const at = (picks[qid] ?? []).indexOf(QUESTIONS.find((x) => x.id === qid)!.gold)
    return at < 0 ? null : at + 1
  }
  const played = QUESTIONS.filter((x) => done[x.id] && (picks[x.id]?.length ?? 0) > 0)
  const tally = {
    me: played.filter((x) => myPlace(x.id) !== null).length,
    keyword: played.filter((x) => hit(ROWS.find((r) => r.q.id === x.id)!.keyword)).length,
    vector: played.filter((x) => hit(ROWS.find((r) => r.q.id === x.id)!.vector)).length,
  }
  const keyword = rank("keyword", q.text)
  const vector = rank("vector", q.text)

  return (
    <Lab
      title={LAB_TITLE}
      hint="按意思挑出最合问法的三段，先挑的排前面，再交卷。可以换一问再来。"
      actions={<Source kind="live" detail={<>两种排名都在浏览器里现场算。字向量是「字向量」一课用五言唐诗训练的那份（{TABLE.dim} 维），只对字表里有向量的字取平均；诗句取自本站的全唐诗语料。问法和每问的参考答案是本课作者定的。</>} />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="问法" className="flex flex-wrap gap-1">
          {QUESTIONS.map((x, i) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={id === x.id}
              onClick={() => setId(x.id)}
              className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", id === x.id && "border-foreground font-medium text-foreground")}
            >
              第 {i + 1} 问{done[x.id] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <p className="text-heading font-medium">「{q.text}」</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {PASSAGES.map((p, i) => {
            const n = mine.indexOf(i)
            return (
              <li key={p.title}>
                <button
                  type="button"
                  aria-pressed={n >= 0}
                  onClick={() => toggle(i)}
                  className={cn("flex h-full w-full flex-col rounded-md border px-2.5 py-1.5 text-left hover:border-foreground", n >= 0 && "border-foreground bg-sunken")}
                >
                  <span className="text-caption text-muted-foreground">
                    {p.author}《{p.title}》
                    {n >= 0 && <span className="ml-1 font-semibold text-foreground">你排第 {n + 1}</span>}
                    {shown && i === q.gold && <span className="ml-1 font-semibold text-foreground">参考答案</span>}
                  </span>
                  <span className="text-small">{shown ? <Marked text={p.text} query={q.text} /> : p.text}</span>
                  {shown && unknownChars(p.text).length > 0 && (
                    <span className="text-caption text-muted-foreground">算向量时跳过了「{unknownChars(p.text).join("」「")}」</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
        {!shown && (
          <div className="flex gap-2">
            <Button size="sm" disabled={mine.length === 0} onClick={() => setDone((d) => ({ ...d, [id]: true }))}>
              交卷
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDone((d) => ({ ...d, [id]: true }))}>
              直接看答案
            </Button>
          </div>
        )}
      </div>
      {shown && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>这一问</th>
                  <th>你</th>
                  {METHODS.map((m) => (
                    <th key={m}>{METHOD_NAME[m]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: TOP }, (_, k) => (
                  <tr key={k}>
                    <td>第 {k + 1}</td>
                    {[mine[k], keyword.order[k], vector.order[k]].map((i, c) => (
                      <td key={c} className={cn(i === q.gold && "font-semibold")}>
                        {i === undefined ? "—" : PASSAGES[i].title}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td>参考答案排在</td>
                  <td>{mine.length === 0 ? "—" : myPlace(id) === null ? "前三没有" : placeText(myPlace(id))}</td>
                  <td>{placeText(placeOf(keyword, q.gold))}</td>
                  <td>{placeText(placeOf(vector, q.gold))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <LabNote tone={hit(placeOf(keyword, q.gold)) || hit(placeOf(vector, q.gold)) ? undefined : "warn"}>
            {keyword.order.length === 0 ? "问法和 12 段没有一个相同的字，关键词检索一段也交不出来。" : `关键词检索只能看相同的字，上面划线的就是；${keyword.order.length} 段沾到了边。`}
            {!hit(placeOf(vector, q.gold)) && " 这次用字向量取平均，参考答案排在三名开外。"}
            {!hit(placeOf(keyword, q.gold)) && hit(placeOf(vector, q.gold)) && " 这一问只有字向量把参考答案排进了前三。"}
          </LabNote>
          {played.length > 0 && (
            <p className="tabular text-small">
              你交卷的 {played.length} 问里，参考答案进前三：你 {tally.me} 问，关键词 {tally.keyword} 问，字向量 {tally.vector} 问。
            </p>
          )}
        </div>
      )}
      <OwnQuery />
    </Lab>
  )
}
