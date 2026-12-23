import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CASES, KINDS, KIND_TEXT, RUNS, inMaterial, type Case, type Kind } from "./rag-failures-core"

export const LAB_TITLE = "四个案子，坏在哪一步"
export const BUDGET = 2

type Clue = "material" | "search" | "index"
const CLUE_NAME: Record<Clue, string> = { material: "看给模型的资料", search: "看检索打分", index: "看索引目录" }

function ClueBody({ clue, c }: { clue: Clue; c: Case }) {
  if (clue === "material")
    return (
      <ol className="flex max-h-60 flex-col gap-0.5 overflow-y-auto">
        {c.material.map((m) => (
          <li key={m} className="text-small">
            {m}
          </li>
        ))}
      </ol>
    )
  if (clue === "search")
    return c.searched.length === 0 ? (
      <p className="text-small">这一问没有做检索：整本手册直接当资料。</p>
    ) : (
      <ol className="text-small">
        {c.searched.map((s, i) => (
          <li key={s.title}>
            {i + 1}. {s.title} <span className="tabular text-muted-foreground">{s.score.toFixed(2)}</span>
          </li>
        ))}
      </ol>
    )
  return <p className="text-small">{c.index.join("、")}</p>
}

export function RagFailuresLab() {
  const [at, setAt] = React.useState(0)
  const [clues, setClues] = React.useState<Record<string, Clue[]>>({})
  const [verdicts, setVerdicts] = React.useState<Record<string, Kind | "skip">>({})
  const c = CASES[at]
  const used = clues[c.id] ?? []
  const verdict = verdicts[c.id]
  const judged = CASES.filter((x) => verdicts[x.id] && verdicts[x.id] !== "skip")

  return (
    <Lab
      title={LAB_TITLE}
      hint={`回答是错的。每个案子最多取证 ${BUDGET} 次，再指认坏在哪一步。`}
      actions={
        <Source
          kind="recorded"
          detail={
            <>
              模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每问只跑一次。回答是原文。「资料过期」这一案的旧版费率是故意放进索引的；其余三案没有改过任何输入去逼它出错。借用站和手册是编的。原文在 public/data/retrieval/ 的 rag-failures、rag-failures-fix、agentic-search 三份 raw 文件里。
            </>
          }
        />
      }
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="案子" className="flex flex-wrap gap-1">
          {CASES.map((x, i) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={at === i}
              onClick={() => setAt(i)}
              className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", at === i && "border-foreground font-medium text-foreground")}
            >
              案子 {i + 1}
              {verdicts[x.id] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <p className="text-body font-medium">问：{c.question}</p>
        <p className="rounded-md border px-2.5 py-1.5 text-body">答：{c.answer}</p>
        <p className="text-small text-muted-foreground">标准答案：{c.standard}</p>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(CLUE_NAME) as Clue[]).map((k) => (
            <Button key={k} size="sm" variant="secondary" disabled={used.includes(k) || (!verdict && used.length >= BUDGET)} onClick={() => setClues((all) => ({ ...all, [c.id]: [...used, k] }))}>
              {CLUE_NAME[k]}
            </Button>
          ))}
          <span className="tabular text-caption text-muted-foreground">还能取证 {Math.max(0, BUDGET - used.length)} 次</span>
        </div>
        {used.map((k) => (
          <div key={k} className="rounded-md border px-2.5 py-1.5">
            <p className="text-caption text-muted-foreground">{CLUE_NAME[k].slice(1)}</p>
            <ClueBody clue={k} c={c} />
          </div>
        ))}
        <div role="group" aria-label="指认" className="grid gap-1 sm:grid-cols-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={verdict === k}
              disabled={!!verdict}
              onClick={() => setVerdicts((v) => ({ ...v, [c.id]: k }))}
              className={cn("flex flex-col rounded-md border px-2.5 py-1.5 text-left enabled:hover:border-foreground", verdict === k && "border-foreground bg-sunken", verdict && k === c.kind && "border-foreground")}
            >
              <span className="text-small font-medium">
                {k}
                {verdict && k === c.kind ? "（是这一步）" : ""}
              </span>
              <span className="text-caption text-muted-foreground">{KIND_TEXT[k]}</span>
            </button>
          ))}
        </div>
        {!verdict && (
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setVerdicts((v) => ({ ...v, [c.id]: "skip" }))}>
            直接看答案
          </Button>
        )}
      </div>
      {verdict && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <LabNote tone={verdict === "skip" || verdict === c.kind ? undefined : "warn"}>
            {verdict !== "skip" && (verdict === c.kind ? "指认对了。" : `你指认的是「${verdict}」。`)}
            这一案是{c.kind}：{c.why}
          </LabNote>
          <p className="tabular text-small">
            分开看两项：要靠的话在资料里 {inMaterial(c)} / {c.needed.length} 处；回答判分 {c.ok ? "对" : "错"}。
          </p>
          <div className="rounded-md border px-2.5 py-1.5">
            <p className="text-caption text-muted-foreground">改一步再录一次：{c.change}</p>
            <p className="text-body">{c.fixed.answer}</p>
            <p className={cn("text-small", !c.fixed.ok && "font-medium")}>判分：{c.fixed.ok ? "对" : "还是错"}</p>
          </div>
          {judged.length > 0 && (
            <p className="tabular text-small">
              你指认了 {judged.length} 案，对了 {judged.filter((x) => verdicts[x.id] === x.kind).length} 案。
            </p>
          )}
        </div>
      )}
    </Lab>
  )
}
