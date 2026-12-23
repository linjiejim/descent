import * as React from "react"
import { Challenge, Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { COMBOS, ENOUGH, GOLD, PIECES, RUNS, comboOf, judge, onOf, runOf, tally } from "./context-engineering-core"
import { QUESTION, SYSTEM, messageOf, type On } from "./context-engineering-shop"

export const LAB_TITLE = "挑资料，再发出去"
export const BUDGET = 200

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0。5 个开关的 {COMBOS.length} 种组合各发一次。token 数是接口报的整个输入。判分是页面现场读回答的前两行。店铺、订单和资料都是编的。原文在 public/data/context/context-engineering.raw.json。
  </>
)

const nameOf = (combo: string) => PIECES.filter((p) => onOf(combo)[p.id]).map((p) => p.label).join("、") || "什么都不放"

export function ContextEngineeringLab() {
  const [on, setOn] = React.useState<On>(onOf("00000"))
  const [sent, setSent] = React.useState<string[]>([])
  const [all, setAll] = React.useState(false)
  const combo = comboOf(on)
  const shown = sent.includes(combo)
  const run = runOf(combo)
  const v = judge(combo)
  const over = run.input > BUDGET

  return (
    <Lab title={LAB_TITLE} hint={`顾客问能不能退。挑给模型看的资料，再看这一组录下的回答。预算是整个输入 ${BUDGET} token。`} actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-small font-medium">{QUESTION}</p>
        <ul className="grid gap-1 sm:grid-cols-2" aria-label="可以放的资料">
          {PIECES.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={on[p.id]}
                onClick={() => setOn((o) => ({ ...o, [p.id]: !o[p.id] }))}
                className={cn("flex w-full flex-col rounded-md border px-2.5 py-1.5 text-left hover:border-foreground", on[p.id] && "border-foreground bg-sunken")}
              >
                <span className="text-small font-medium">{p.label}</span>
                <span className="line-clamp-2 text-caption text-muted-foreground">{p.text}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className={cn("tabular text-small", over && "font-medium")}>
          这一组的整个输入 {formatCount(run.input)} token{over ? `，超出预算 ${run.input - BUDGET}` : "，在预算内"}。
        </p>
        <details>
          <summary className="cursor-pointer text-caption text-muted-foreground">看发出去的原文</summary>
          <pre className="max-h-48 overflow-auto rounded-md border px-2.5 py-1.5 text-caption whitespace-pre-wrap">{`${SYSTEM}\n\n${messageOf(on)}`}</pre>
        </details>
        {!shown && (
          <Button size="sm" className="self-start" onClick={() => setSent((s) => [...s, combo])}>
            发出去
          </Button>
        )}
      </div>
      {shown && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <pre className="rounded-md border px-2.5 py-1.5 text-small whitespace-pre-wrap [overflow-wrap:anywhere]">{run.text}</pre>
          <LabNote tone={v.ok ? undefined : v.unsure ? "warn" : "bad"}>
            {v.ok ? "两项都对。" : v.unsure ? "它说不确定：没给结论，也没给错结论。" : `结论错了。按现行政策应当是「${GOLD.verdict}」，运费「${GOLD.payer}」出。`}
          </LabNote>
        </div>
      )}
      {sent.length > 0 && (
        <div className="px-4 py-3">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>试过的组合</th>
                  <th>输入 token</th>
                  <th>结果</th>
                </tr>
              </thead>
              <tbody>
                {sent.map((k) => (
                  <tr key={k} data-current={k === combo || undefined}>
                    <td className={cn(k === combo && "font-medium")}>{nameOf(k)}</td>
                    <td className="tabular">{runOf(k).input}</td>
                    <td>{judge(k).ok ? "对" : judge(k).unsure ? "不确定" : "错"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="px-4 py-3">
        <Challenge
          id="context/context-engineering:budget"
          onRestart={() => {
            setOn(onOf("00000"))
            setSent([])
          }}
          goals={[{ id: "fit", text: `输入不超过 ${BUDGET} token，两项都答对`, met: sent.some((k) => runOf(k).input <= BUDGET && judge(k).ok), status: `试过 ${sent.length} 组`, hint: "要判断能不能退，得知道现在的规矩和这一单什么时候签收的。" }]}
        />
      </div>
      <div className="px-4 py-3">
        {!all ? (
          <Button variant="ghost" size="sm" onClick={() => setAll(true)}>
            直接看 {COMBOS.length} 组的总账
          </Button>
        ) : (
          <p className="text-small tabular" aria-live="polite">
            {COMBOS.length} 组里对 {tally(COMBOS).ok} 组，不确定 {tally(COMBOS).unsure} 组，给了错结论 {tally(COMBOS).wrong} 组。现行政策和订单记录都在的 {ENOUGH.length} 组里，对 {tally(ENOUGH).ok} 组。
          </p>
        )}
      </div>
    </Lab>
  )
}
