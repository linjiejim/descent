import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { ITEMS, KEEP, MEMO, PICKS, QUESTIONS, RUNS, gradeOf, pickId, scoreOf, trialOf } from "./agent-context-core"

export const LAB_TITLE = "五条记录，只能留三条"

const DETAIL = (
  <>
    模型 {RUNS.model}，{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每种留法每个问题各问一次。{PICKS.length} 种留法、全留和模型压缩共 {RUNS.totalCalls} 次模型调用。人物和店铺是编的。我们对照完整记录人工判分。星期几和合计看最终答案，花生酥和甜心铺还得分别说出过敏和停业。结论错算答错，只复述线索或漏了关键依据算没答出。原文在 public/data/agent/agent-context.raw.json。
  </>
)

function Answers({ variant }: { variant: string }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {QUESTIONS.map((q) => {
        const g = gradeOf(variant, q.id)
        return (
          <li key={q.id} className="rounded-md border px-2.5 py-1.5">
            <p className="text-caption text-muted-foreground">
              {q.q}　<span className={cn("font-medium", g === "答对" ? "text-foreground" : "text-warning")}>{g}</span>
            </p>
            <p className="text-small">{trialOf(variant, q.id).answer}</p>
          </li>
        )
      })}
    </ul>
  )
}

export function AgentContextLab() {
  const [keep, setKeep] = React.useState<string[]>([])
  const [sent, setSent] = React.useState<string | null>(null)
  const [other, setOther] = React.useState<"model" | "full" | "all" | null>(null)
  const toggle = (id: string) => {
    setSent(null)
    setKeep((k) => (k.includes(id) ? k.filter((x) => x !== id) : k.length < KEEP ? [...k, id] : k))
  }
  const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")
  return (
    <Lab title={LAB_TITLE} hint="接手的模型只看得到你留下的三条，然后要回答四个问题。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-1.5 px-4 py-3">
        <p className="text-caption text-muted-foreground">
          按茶歇当天送达判分。要回答的问题：{QUESTIONS.map((q) => q.q).join(" ／ ")}
        </p>
        <div role="group" aria-label="选要留下的记录" className="flex flex-col gap-1">
          {ITEMS.map((i) => (
            <button
              key={i.id}
              type="button"
              aria-pressed={keep.includes(i.id)}
              disabled={!keep.includes(i.id) && keep.length >= KEEP}
              onClick={() => toggle(i.id)}
              className={cn("rounded-md border px-2.5 py-1.5 text-left disabled:opacity-50", keep.includes(i.id) && "border-foreground bg-sunken")}
            >
              <span className="block text-caption font-medium">
                {i.id}　{i.label}
              </span>
              <span className="block text-small">{i.text}</span>
            </button>
          ))}
        </div>
        <Button size="sm" className="self-start" disabled={keep.length !== KEEP} onClick={() => setSent(pickId(keep))}>
          交给下一步（已选 {keep.length}/{KEEP}）
        </Button>
      </div>
      {sent && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <LabNote>
            你留的是 {sent.split("").join("、")}：答对 {scoreOf(sent)} / {QUESTIONS.length}。
          </LabNote>
          <Answers variant={sent} />
        </div>
      )}
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="对照" className="flex flex-wrap gap-1">
          {(
            [
              ["model", "看模型压的备忘"],
              ["full", "看五条全留"],
              ["all", `直接看 ${PICKS.length} 种留法`],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={other === id} onClick={() => setOther(other === id ? null : id)} className={chip(other === id)}>
              {label}
            </button>
          ))}
        </div>
        {other === "model" && (
          <>
            <p className="rounded-md bg-sunken px-2.5 py-1.5 text-small whitespace-pre-wrap">{MEMO}</p>
            <LabNote>只看备忘的模型答对 {scoreOf("model")} / {QUESTIONS.length}。</LabNote>
          </>
        )}
        {other === "full" && <LabNote>五条都在：答对 {scoreOf("full")} / {QUESTIONS.length}。</LabNote>}
        {(other === "model" || other === "full") && <Answers variant={other} />}
        {other === "all" && (
          <p className="tabular text-small">
            {PICKS.map((p) => (
              <span key={p} className="mr-3 inline-block">
                {p}　{scoreOf(p)}/{QUESTIONS.length}
              </span>
            ))}
          </p>
        )}
      </div>
    </Lab>
  )
}
