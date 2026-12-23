import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { HANDBOOK, STATION, itemOf } from "./rag-handbook"
import { CHUNKS, RECALL, SIZES, type Size } from "./rag-pipeline"
import { CASE_IDS, RUNS, answerInput, rightCount, stagesOf, trialOf } from "./rag-core"

export const LAB_TITLE = "一步步走完一次检索回答"
export const STEPS = ["切块", "召回", "重排", "生成"] as const

export const recordedDetail = (file: string) => (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每个问题每种设置只跑一次。切块和召回是浏览器里现场算的，发给模型的就是这些段落。{STATION}和它的手册是为本课编的。原文在 public/data/retrieval/{file}。
  </>
)

function Pills<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="mr-1 text-small text-muted-foreground">{label}</span>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", value === id && "border-foreground font-medium text-foreground")}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** The handbook itself, to check an answer against. */
export function Handbook() {
  return (
    <details>
      <summary className="cursor-pointer text-small text-muted-foreground">翻开手册（{HANDBOOK.length} 段，编的）</summary>
      <dl className="mt-1 flex flex-col gap-1">
        {HANDBOOK.map((s) => (
          <div key={s.id} className="text-small">
            <dt className="inline font-medium">{s.title}　</dt>
            <dd className="inline">{s.text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

export function RagLab() {
  const [id, setId] = React.useState(CASE_IDS[0])
  const [size, setSize] = React.useState<Size>("medium")
  const [step, setStep] = React.useState(0)
  const item = itemOf(id)
  const chunks = CHUNKS[size]
  const s = stagesOf(size, id)
  const bare = trialOf("none", id)
  const kept = s.picks.map((k) => s.candidates[k].i)
  const row = (i: number, right: React.ReactNode, strong = false) => (
    <li key={i} className={cn("flex gap-2 rounded-md border px-2.5 py-1.5", strong && "border-foreground bg-sunken")}>
      <span className="min-w-0 flex-1 text-small">{chunks[i].text}</span>
      <span className="tabular shrink-0 text-caption text-muted-foreground">{right}</span>
    </li>
  )

  return (
    <Lab title={LAB_TITLE} hint="选一个问题和切块大小，一步步看每一步手里有什么。换个大小再走一遍。" actions={<Source kind="recorded" detail={recordedDetail("rag.raw.json")} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <Pills label="问题" value={id} options={CASE_IDS.map((c, i) => [c, `问题 ${i + 1}`])} onChange={setId} />
        <Pills label="切块" value={size} options={(Object.keys(SIZES) as Size[]).map((k) => [k, `${SIZES[k].label}（目标 ${SIZES[k].chars} 字）`])} onChange={setSize} />
        <p className="text-body font-medium">{item.text}</p>
        <Handbook />
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <Pills label="步骤" value={String(step)} options={STEPS.map((n, i) => [String(i), `${i + 1} ${n}`])} onChange={(v) => setStep(Number(v))} />
        {step === 0 && (
          <>
            <LabNote>每块目标 {SIZES[size].chars} 字，整句放不下就另起一块。单句超长也不拆。这次切出 {chunks.length} 块，最长 {Math.max(...chunks.map((c) => c.text.length))} 字。</LabNote>
            <ol className="flex max-h-72 flex-col gap-1 overflow-y-auto" aria-label="切出的块">
              {chunks.map((c, i) => row(i, `${c.text.length} 字`))}
            </ol>
          </>
        )}
        {step === 1 && (
          <>
            <LabNote tone={s.recalled < s.needed ? "warn" : undefined}>
              BM25 按相同的字打分，取前 {s.candidates.length} 块{chunks.length <= RECALL ? "（总共就这么多，等于全拿）" : ""}。答这题要靠手册里 {s.needed} 处话，候选里有 {s.recalled} 处。
            </LabNote>
            <ol className="flex flex-col gap-1" aria-label="召回的候选">
              {s.candidates.map((c, k) => row(c.i, <>第 {k + 1}　{c.score.toFixed(2)}</>))}
            </ol>
          </>
        )}
        {step === 2 && (
          <>
            <LabNote tone={s.kept < s.needed ? "warn" : undefined}>
              这一步让模型给候选重新排序，只留 {s.picks.length} 块。要靠的 {s.needed} 处话，留下了 {s.kept} 处。模型的原话：「{s.trial.steps[0].text}」（编号按召回名次）。
            </LabNote>
            <ol className="flex flex-col gap-1" aria-label="重排后留下的块">
              {s.candidates.map((c, k) => row(c.i, s.picks.includes(k) ? `留下，第 ${s.picks.indexOf(k) + 1}` : "丢掉", s.picks.includes(k)))}
            </ol>
          </>
        )}
        {step === 3 && (
          <>
            <p className="text-caption text-muted-foreground">
              发给模型的资料就是这 {kept.length} 块，这次调用输入 {formatCount(s.trial.steps[1].input)} token
            </p>
            <ol className="flex flex-col gap-1" aria-label="交给模型的资料">
              {kept.map((i) => row(i, "资料", true))}
            </ol>
            <p className="rounded-md border px-2.5 py-1.5 text-body">{s.trial.answer}</p>
            <LabNote tone={s.trial.ok ? undefined : "bad"}>
              程序判分：{s.trial.ok ? "对" : "错"}。标准答案：{item.answer}
              {!s.trial.ok && s.recalled < s.needed && " 缺的那处话在召回时就没进候选。"}
              {!s.trial.ok && s.recalled === s.needed && s.kept < s.needed && " 要的话都进过候选，是重排时丢掉的。"}
            </LabNote>
            <details>
              <summary className="cursor-pointer text-small text-muted-foreground">同一个问题，不给任何资料直接问</summary>
              <p className="mt-1 text-small">{bare.answer}（判分：{bare.ok ? "对" : "错"}）</p>
            </details>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{CASE_IDS.length} 题合计</th>
                    <th>答对</th>
                    <th>生成这一步的输入 token</th>
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(SIZES) as Size[]).map((k) => (
                    <tr key={k}>
                      <td className={cn(k === size && "font-medium")}>{SIZES[k].label}</td>
                      <td className="tabular">{rightCount(k)} / {CASE_IDS.length}</td>
                      <td className="tabular">{formatCount(answerInput(k))}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>不给资料</td>
                    <td className="tabular">{rightCount("none")} / {CASE_IDS.length}</td>
                    <td>—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            上一步
          </Button>
          <Button size="sm" disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}>
            下一步
          </Button>
        </div>
      </div>
    </Lab>
  )
}
