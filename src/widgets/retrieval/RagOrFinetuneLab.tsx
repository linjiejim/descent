import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CARDS, MANUAL, PATHS, QA_RESERVE, RETRIEVED, WHY_SPLIT, bill, type Path } from "./rag-or-finetune-core"

export const LAB_TITLE = "六张需求卡，开哪个方子"

const DOCS = [1000, 10_000, 100_000, 150_000, 1_000_000, 10_000_000]
const DAYS = [10, 100, 1000, 3000, 10_000, 100_000]
const WINDOWS = [8000, 128_000, 1_000_000]

function Slider({ label, values, index, onChange }: { label: string; values: number[]; index: number; onChange: (i: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-small text-muted-foreground">
      <span className="tabular">
        {label}：{formatCount(values[index])}
      </span>
      <input type="range" min={0} max={values.length - 1} step={1} value={index} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={formatCount(values[index])} />
    </label>
  )
}

function Calculator() {
  const [doc, setDoc] = React.useState(DOCS.indexOf(MANUAL.docTokens))
  const [day, setDay] = React.useState(DAYS.indexOf(MANUAL.perDay))
  const [win, setWin] = React.useState(WINDOWS.indexOf(MANUAL.window))
  const b = bill(DOCS[doc], DAYS[day], WINDOWS[win])
  const over = DOCS[doc] / WINDOWS[win]
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <p className="text-small font-medium">算一笔输入账（示意）</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <Slider label="资料 token" values={DOCS} index={doc} onChange={setDoc} />
        <Slider label="每天问题数" values={DAYS} index={day} onChange={setDay} />
        <Slider label="模型窗口 token" values={WINDOWS} index={win} onChange={setWin} />
      </div>
      <div className="table-wrap" aria-live="polite">
        <table>
          <thead>
            <tr>
              <th>做法</th>
              <th>每天的资料输入 token</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>每问放整份</td>
              <td className="tabular">{b.fits ? formatCount(b.long) : over > 1 ? `一次放不下，资料约是窗口的 ${over.toFixed(over < 10 ? 1 : 0)} 倍` : "资料占满窗口，放不下问答"}</td>
            </tr>
            <tr>
              <td>检索：每问最多放 {formatCount(RETRIEVED)}</td>
              <td className="tabular">{formatCount(b.rag)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-caption text-muted-foreground">输入账只数资料。判断能否放下时，给系统提示、问题和回答共留 {formatCount(QA_RESERVE)} token（示意）。提示缓存能让重复的资料按更低的价钱算，token 数不会少。检索另有建索引和维护的开销，这里没算。</p>
    </div>
  )
}

export function RagOrFinetuneLab() {
  const [at, setAt] = React.useState(0)
  const [picks, setPicks] = React.useState<Record<string, Path | "skip">>({})
  const c = CARDS[at]
  const pick = picks[c.id]
  const done = CARDS.filter((x) => picks[x.id] && picks[x.id] !== "skip")

  return (
    <Lab
      title={LAB_TITLE}
      hint="这里选「长上下文」表示整份放入。每张卡选一条路，再看四条路各自的理由。有的卡不止一个说得通的答案。"
      actions={<Source kind="illustrative" detail="六张卡片和上面的数字都是为本课编的；建议是本课按事实底稿里的资料给出的看法，不是定律。下面的输入账是按滑块现乘的。" />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="需求卡" className="flex flex-wrap gap-1">
          {CARDS.map((x, i) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={at === i}
              onClick={() => setAt(i)}
              className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", at === i && "border-foreground font-medium text-foreground")}
            >
              卡 {i + 1}
              {picks[x.id] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <p className="text-body font-medium">{c.title}</p>
        <ul className="list-disc pl-5 text-small">
          {c.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div role="group" aria-label="选一条路" className="flex flex-wrap gap-1">
          {PATHS.map((p) => (
            <Button key={p} size="sm" variant={pick === p ? "primary" : "secondary"} disabled={!!pick} onClick={() => setPicks((all) => ({ ...all, [c.id]: p }))}>
              {p}
            </Button>
          ))}
          {!pick && (
            <Button size="sm" variant="ghost" onClick={() => setPicks((all) => ({ ...all, [c.id]: "skip" }))}>
              直接看理由
            </Button>
          )}
        </div>
        {pick && (
          <div className="flex flex-col gap-2" aria-live="polite">
            <LabNote tone={pick === "skip" || c.good.includes(pick) ? undefined : "warn"}>
              {pick !== "skip" && (c.good.includes(pick) ? `你选的${pick}说得通。` : `你选的是${pick}。`)}
              本课倾向：{c.good.join("或")}。{c.good.length > 1 && WHY_SPLIT}
            </LabNote>
            <dl className="flex flex-col gap-1">
              {PATHS.map((p) => (
                <div key={p} className={cn("rounded-md border px-2.5 py-1.5 text-small", c.good.includes(p) && "border-foreground")}>
                  <dt className="inline font-medium">{p}　</dt>
                  <dd className="inline">{c.why[p]}</dd>
                </div>
              ))}
            </dl>
            {done.length > 0 && (
              <p className="tabular text-small">
                你选过 {done.length} 张，和本课倾向一致的 {done.filter((x) => x.good.includes(picks[x.id] as Path)).length} 张。
              </p>
            )}
          </div>
        )}
      </div>
      <Calculator />
    </Lab>
  )
}
