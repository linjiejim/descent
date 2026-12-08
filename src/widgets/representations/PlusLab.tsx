import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { ControlField, Input, Lab, LabControls, LabNote, LabStage, Segmented, Source, SwitchField, trace } from "@/lab"
import { closest, offsetVec, rankIn, row, type CharVecDoc, type Hit, type Table } from "./charvec"
import { f2 } from "./format"
import { LOAD_FAILED, useCharVec, type Loaded } from "./useCharVec"

/*
 * 「字的加减」: Mikolov's analogy question on the Tang-poem character vectors. 甲 : 乙 :: 丙 : ?  is answered by the
 * character whose vector is closest (cosine) to 乙 − 甲 + 丙. The reader picks a question from the script's list
 * (written down before the first training run) or types any three characters, can leave the question's own three
 * characters in or out of the candidates, and can swap the arithmetic for plain 「the character nearest 丙」. The
 * totals under the picture are the script's, over all of its questions, and the tests recompute them from the same
 * stored vectors.
 */

export const LAB_TITLE = "字的加减"
export type Method = "plus" | "near"
export const METHOD_LABEL: Record<Method, string> = { plus: "乙 − 甲 + 丙", near: "只看丙，不加不减" }
export const SHOWN = 6

/** Questions to pick from: 甲乙丙丁, each one of the script's own. */
export const PICKED = ["东西南北", "来去出入", "朝暮早晚", "春夏秋冬", "大小多少", "男女父母"]
export const START_QUESTION = PICKED[0]

export interface Answer {
  hits: Hit[]
  /** Where 丁 ranks among the candidates (1 = closest), when the question has one. */
  rank: number | null
}

export function answer(t: Table, a: number, b: number, c: number, d: number | null, method: Method, exclude: boolean, k = SHOWN): Answer {
  const x = method === "plus" ? offsetVec(t, a, b, c) : row(t, c)
  const skip = exclude ? [a, b, c] : []
  return { hits: closest(t, x, k, skip), rank: d === null ? null : rankIn(t, x, d, skip) }
}

/** The plain-words reading of an answer. Exported for the tests. */
export function note(chars: [string, string, string, string | null], method: Method, exclude: boolean, ans: Answer): { tone: "neutral" | "good" | "warn"; text: string } {
  const [a, b, c, d] = chars
  const first = ans.hits[0]
  const how = method === "plus" ? `离「${b} − ${a} + ${c}」` : `离「${c}」`
  if (!first) return { tone: "neutral", text: "" }
  if (d === null) {
    const note = !exclude && (first.ch === a || first.ch === b || first.ch === c) ? `第一名「${first.ch}」就是问题里的字。` : ""
    return { tone: "neutral", text: `${how}最近的字是「${first.ch}」（余弦相似度 ${f2(first.cos)}）。${note}` }
  }
  if (ans.rank === 1) return { tone: "good", text: `${how}最近的字是「${first.ch}」，正好是答案「${d}」。` }
  const where = ans.rank === null ? "它不在字表里" : `它排第 ${ans.rank}`
  const kept = !exclude && (first.ch === a || first.ch === b || first.ch === c) ? `第一名「${first.ch}」是问题里自己的字。` : ""
  return { tone: "warn", text: `${how}最近的字是「${first.ch}」，不是答案「${d}」：${where}。${kept}` }
}

function Tile({ ch, label, color, dim }: { ch: string; label: string; color?: string; dim?: boolean }) {
  return (
    <div className={cn("flex min-w-14 flex-col items-center rounded-lg border px-3 py-2", dim && "opacity-60")}>
      <span className="text-caption text-faint-foreground">{label}</span>
      <span className="text-hero font-semibold leading-tight" style={{ color }}>
        {ch || "？"}
      </span>
    </div>
  )
}

function Answers({ ans, d, a, b, c }: { ans: Answer; d: string | null; a: string; b: string; c: string }) {
  const inQ = new Set([a, b, c])
  return (
    <ol className="tabular m-0 grid list-none gap-1 p-0 text-small" aria-label="离得最近的字">
      {ans.hits.map((h, i) => (
        <li key={h.i} className="grid grid-cols-[1.2rem_1.8rem_1fr_2.8rem_auto] items-center gap-1">
          <span className="text-caption text-faint-foreground">{i + 1}</span>
          <span className="text-body font-medium" style={{ color: h.ch === d ? trace.good : undefined }}>
            {h.ch}
          </span>
          <span className="h-1.5 rounded-sm bg-muted">
            <span className="block h-full rounded-sm" style={{ width: `${Math.max(2, Math.max(0, h.cos) * 100)}%`, background: h.ch === d ? trace.good : inQ.has(h.ch) ? trace.theory : trace.fourth }} />
          </span>
          <span className="text-right text-muted-foreground">{f2(h.cos)}</span>
          <span className="text-caption text-faint-foreground">{h.ch === d ? "答案" : inQ.has(h.ch) ? "问题里的字" : ""}</span>
        </li>
      ))}
    </ol>
  )
}

export function Totals({ doc }: { doc: CharVecDoc }) {
  const r = doc.report
  const groups = Object.entries(r.byGroup)
  return (
    <div className="grid gap-2">
      <table className="tabular w-full border-collapse text-small" aria-label="每一组题答对了几道">
        <thead>
          <tr className="text-caption text-faint-foreground">
            <th className="px-1.5 py-1 text-left font-normal">这一组题</th>
            <th className="px-1.5 py-1 text-right font-normal">题数</th>
            <th className="px-1.5 py-1 text-right font-normal">第一名是答案</th>
          </tr>
        </thead>
        <tbody>
          {groups.map(([g, v]) => (
            <tr key={g} className="border-t">
              <td className="px-1.5 py-1">{g}</td>
              <td className="px-1.5 py-1 text-right text-muted-foreground">{v.n}</td>
              <td className="px-1.5 py-1 text-right">{v.right}</td>
            </tr>
          ))}
          <tr className="border-t bg-muted font-medium">
            <td className="px-1.5 py-1">全部</td>
            <td className="px-1.5 py-1 text-right">{r.questions}</td>
            <td className="px-1.5 py-1 text-right">{r.right}</td>
          </tr>
        </tbody>
      </table>
      <p className="m-0 text-caption text-muted-foreground">
        这张表固定按「乙 − 甲 + 丙」来数，不跟着上面的选项变：不让甲、乙、丙当答案，余弦最大的字正好是丁，算第一名是答案。「只看离丙最近的字」（不加不减）同样不让这三个字当答案：{r.nearestOfThird} 道。
      </p>
    </div>
  )
}

export function PlusLabView({ loaded }: { loaded: Loaded }) {
  const t = loaded.trained
  const [q, setQ] = React.useState(START_QUESTION)
  const [own, setOwn] = React.useState<[string, string, string]>(["", "", ""])
  const [custom, setCustom] = React.useState(false)
  const [method, setMethod] = React.useState<Method>("plus")
  const [exclude, setExclude] = React.useState(true)
  const picked = Array.from(q) as [string, string, string, string]
  const chars: [string, string, string, string | null] = custom ? [own[0], own[1], own[2], null] : picked
  const ids = [chars[0], chars[1], chars[2]].map((ch) => t.index.get(ch as string))
  const ready = ids.every((i) => i !== undefined)
  const d = chars[3] === null ? null : (t.index.get(chars[3]) ?? null)
  const ans = ready ? answer(t, ids[0]!, ids[1]!, ids[2]!, d, method, exclude) : null
  const n = ans ? note(chars, method, exclude, ans) : null
  const missing = custom ? own.filter((ch) => ch !== "" && !t.index.has(ch)) : []
  const setOne = (k: 0 | 1 | 2, v: string) => {
    const ch = Array.from(v).slice(-1).join("")
    setOwn((o) => o.map((x, i) => (i === k ? ch : x)) as [string, string, string])
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="选一道题，或者自己写三个字；换算法、换候选，看第一名变不变。"
      onReset={() => {
        setQ(START_QUESTION)
        setCustom(false)
        setOwn(["", "", ""])
        setMethod("plus")
        setExclude(true)
      }}
      actions={
        <Source
          kind="live"
          detail={`上面的名单由浏览器当场算。同「相近的字」实验一样，字向量用按行数、字数和标点筛出的《全唐诗》五言诗离线训练，没查平仄（脚本 scripts/data/representations/train_char_vectors.py，种子 ${loaded.doc.seed}）。总表是预计算的固定结果：脚本用列出的字对配出 ${loaded.doc.report.questions} 道题并计算结果。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-start gap-4 @[36rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="grid gap-3">
              <div className="flex items-center justify-center gap-2">
                <Tile ch={chars[0]} label="甲" color={trace.data} />
                <span className="text-heading text-muted-foreground">：</span>
                <Tile ch={chars[1]} label="乙" color={trace.second} />
                <span className="text-heading text-muted-foreground">＝</span>
                <Tile ch={chars[2]} label="丙" color={trace.weights} />
                <span className="text-heading text-muted-foreground">：</span>
                <Tile ch={chars[3] ?? ""} label="丁" color={trace.good} />
              </div>
              <p className="m-0 text-center text-caption text-muted-foreground">丁是要找的字：甲对乙，就像丙对丁</p>
            </div>
            {ans ? <Answers ans={ans} d={chars[3]} a={chars[0]} b={chars[1]} c={chars[2]} /> : <p className="m-0 text-small text-muted-foreground">在下面填满三个字。</p>}
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="题目" className="col-span-full">
          <div className="flex flex-wrap items-center gap-1.5">
            {PICKED.map((p) => {
              const a = Array.from(p)
              const on = !custom && p === q
              return (
                <button key={p} type="button" aria-pressed={on} onClick={() => (setCustom(false), setQ(p))} className={cn("rounded-md border px-2 py-1 text-small", on ? "bg-foreground text-background" : "text-foreground")}>
                  {a[0]}：{a[1]}＝{a[2]}：{a[3]}
                </button>
              )
            })}
            <button type="button" aria-pressed={custom} onClick={() => setCustom(true)} className={cn("rounded-md border px-2 py-1 text-small", custom ? "bg-foreground text-background" : "text-foreground")}>
              自己出题
            </button>
          </div>
          {custom && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {(["甲", "乙", "丙"] as const).map((label, k) => (
                <label key={label} className="flex items-center gap-1 text-small text-muted-foreground">
                  {label}
                  <Input aria-label={`${label}：一个字`} className="h-8 w-14 text-center" value={own[k]} onChange={(e) => setOne(k as 0 | 1 | 2, e.target.value)} />
                </label>
              ))}
            </div>
          )}
          {missing.length > 0 && <p className="mt-1 text-caption text-muted-foreground">「{missing.join("」「")}」不在字表里：字表只有唐诗里出现至少 {loaded.doc.minCount} 次的 {loaded.doc.stats.vocab} 个字。</p>}
        </ControlField>
        <ControlField label="怎么找答案" className="col-span-full">
          <Segmented aria-label="找答案的算法" size="sm" value={method} onValueChange={(v) => setMethod(v as Method)} options={(["plus", "near"] as const).map((m) => ({ value: m, label: METHOD_LABEL[m] }))} />
        </ControlField>
        <div className="col-span-full">
          <SwitchField label="不让甲、乙、丙三个字当答案" checked={exclude} onChange={setExclude} />
        </div>
      </LabControls>
      {n && n.text && <LabNote tone={n.tone}>{n.text}</LabNote>}
      <div className="mt-2 border-t pt-3">
        <Totals doc={loaded.doc} />
      </div>
    </Lab>
  )
}

export function PlusLab() {
  const s = useCharVec()
  if (s.status === "ready") return <PlusLabView loaded={s} />
  return (
    <Lab title={LAB_TITLE} actions={<Source kind="live" />}>
      <LabNote tone={s.status === "error" ? "bad" : "neutral"}>{s.status === "error" ? LOAD_FAILED : "载入字向量…"}</LabNote>
    </Lab>
  )
}
