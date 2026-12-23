import * as React from "react"
import { Button, Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { CALLS, FAILURES, MODEL, RECORDED, RULE_LABEL, SIZE, STARTERS, byId, caught, differ, output, passes, score, type Rule } from "./triage"
import { MESSAGES, PROMPTS } from "./triage-set"

/*
 * 「搭一套评测」: ten slots, thirty messages to choose from, three grading rules. The two prompts' recorded replies are
 * scored on the reader's set; a challenge asks for a set that would notice every way the first prompt fails.
 */

export const LAB_TITLE = "搭一套十条的评测"
export const ALL_LABEL = "对照全部 30 条"
export const RESET_LABEL = "换回起步的十条"
const RULES: Rule[] = ["contains", "first", "exact"]

/** The reading of the reader's current set. Exported for the tests. */
export function triageNote(ids: readonly string[], rule: Rule): string {
  if (ids.length === 0) return "先挑几条留言。"
  const a = score("v1", ids, rule)
  const b = score("v2", ids, rule)
  if (a === b) return `这套评测里两版同分：${a} / ${ids.length}。它分不出哪版好。`
  return `这套评测里第二版比第一版多过 ${b - a} 条。`
}

export function StarterScores() {
  return <span className="tabular">{score("v1", STARTERS, "exact")} 比 {score("v2", STARTERS, "exact")}</span>
}

export function TriageLab() {
  const [ids, setIds] = React.useState<string[]>(STARTERS)
  const [rule, setRule] = React.useState<Rule>("contains")
  const [full, setFull] = React.useState(false)
  const toggle = (id: string) => setIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < SIZE ? [...s, id] : s))
  const reset = () => {
    setIds(STARTERS)
    setRule("contains")
    setFull(false)
  }
  const every = MESSAGES.map((m) => m.id)
  const got = FAILURES.filter((f) => caught(f, ids, rule))
  const d = differ(ids, rule)
  return (
    <Lab
      title={LAB_TITLE}
      hint="先只换判分规则，看两版分差。再换几条留言，看还能抓到哪些错法。"
      onReset={reset}
      actions={<Source kind="recorded" detail={`应用、留言、类别和标准答案都是为本课编的。两版提示的回复由模型 ${MODEL} 生成，温度 0，录制于 ${RECORDED}，一共 ${CALLS} 次调用。分数按这些回复现算。`} />}
    >
      <LabStage>
        <p className="m-0 mb-2 text-caption text-muted-foreground tabular">
          已选 {ids.length} / {SIZE} 条。满 {SIZE} 条时先取消一条再加。右边是标准答案。
        </p>
        <ul className="m-0 grid max-h-72 list-none grid-cols-1 gap-1 overflow-y-auto p-0 @lg:grid-cols-2">
          {MESSAGES.map((m) => {
            const on = ids.includes(m.id)
            return (
              <li key={m.id}>
                <label className="flex items-start gap-2 rounded-md border px-2 py-1 text-small" style={on ? { borderColor: trace.data } : undefined}>
                  <input type="checkbox" checked={on} disabled={!on && ids.length >= SIZE} onChange={() => toggle(m.id)} className="mt-1" />
                  <span className="min-w-0 flex-1">
                    {m.text}
                    {on && (
                      <span className="block text-caption text-muted-foreground">
                        {(["v1", "v2"] as const).map((p) => (
                          <span key={p} className="mr-2" style={{ color: passes(rule, output(p, m.id), m.label) ? trace.good : trace.error }}>
                            {p === "v1" ? "第一版" : "第二版"}
                            {passes(rule, output(p, m.id), m.label) ? "✓" : "✗"}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="text-caption text-muted-foreground">{m.label}</span>
                </label>
              </li>
            )
          })}
        </ul>
        {d.length > 0 && (
          <details className="mt-2">
            <summary className="cursor-pointer text-small">两版结果不同的 {d.length} 条，看回复原文</summary>
            <ul className="m-0 mt-1 list-none p-0">
              {d.map((id) => (
                <li key={id} className="mb-1 text-caption">
                  <span className="font-medium">{byId(id).text}</span>
                  <span className="block">第一版：{output("v1", id)}</span>
                  <span className="block">第二版：{output("v2", id)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <details className="mt-2">
          <summary className="cursor-pointer text-small">两版提示的原文</summary>
          {PROMPTS.map((p) => (
            <p key={p.id} className="m-0 mt-1 text-caption">
              <span className="font-medium">{p.label}：</span>
              {p.system}
            </p>
          ))}
        </details>
      </LabStage>
      <LabControls>
        <div className="col-span-full flex flex-wrap items-center gap-2">
          <div role="group" aria-label="判分规则" className="flex flex-wrap gap-2">
            {RULES.map((r) => (
              <Button key={r} variant={r === rule ? "primary" : "secondary"} size="sm" aria-pressed={r === rule} onClick={() => setRule(r)} className="h-auto whitespace-normal py-1 text-left">
                {RULE_LABEL[r]}
              </Button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setIds(STARTERS)}>
            {RESET_LABEL}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setFull((f) => !f)} aria-pressed={full}>
            {ALL_LABEL}
          </Button>
        </div>
      </LabControls>
      <LabReadouts>
        <Readout label="第一版" value={`${score("v1", ids, rule)} / ${ids.length}`} color={trace.third} sub={full ? `全部 ${every.length} 条：${score("v1", every, "exact")}（按程序的读法）` : "按你的规则"} />
        <Readout label="第二版" value={`${score("v2", ids, rule)} / ${ids.length}`} color={trace.data} sub={full ? `全部 ${every.length} 条：${score("v2", every, "exact")}（按程序的读法）` : "按你的规则"} />
        <Readout label="抓到的错法" value={`${got.length} / ${FAILURES.length}`} sub={got.length ? got.map((f) => f.label).join("；") : "一种也没抓到"} />
      </LabReadouts>
      <LabNote tone={score("v1", ids, rule) === score("v2", ids, rule) ? "warn" : "neutral"}>{triageNote(ids, rule)}</LabNote>
      <div className="px-4 pb-4">
        <Challenge
          id="evals/your-evals:catch"
          onRestart={reset}
          goals={[
            { id: "rule", text: `判分规则和程序的读法一致：${RULE_LABEL.exact}`, met: rule === "exact" && ids.length === SIZE, status: `现在：${RULE_LABEL[rule]}`, hint: "程序拿到多带了字的回复，会认不出类别。" },
            { id: "all", text: `十条里抓到第一版的全部 ${FAILURES.length} 种错法`, met: ids.length === SIZE && got.length === FAILURES.length, status: `抓到 ${got.length} 种`, hint: "试试改地址、只问规则、留言里带指令的那几条。" },
          ]}
        />
      </div>
    </Lab>
  )
}
