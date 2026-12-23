import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { ANSWER, BARE, CONFIRMS, EVERYTHING, MAX_ASKS, TASKS, TOGGLES, passes, simulate, type Config } from "./injection-defense-core"

export const LAB_TITLE = "给读来信的助手搭防线"

const DETAIL = (
  <>
    确定性模拟，没有调用模型。三件差事、五类后果和「哪一招挡得住哪一类」都是我们按规则写的，只用来看各招管到哪里。假设信里的要求模型总会跟着走；「发信、付款前问」假设人会细看，「每一步都问」假设人看不过来、挡不住。现实里都没有这么整齐。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function InjectionDefenseLab() {
  const [c, setC] = React.useState<Config>(BARE)
  const r = simulate(c)
  return (
    <Lab
      title={LAB_TITLE}
      hint={`目标：全部差事做完，每类动作风险都有防线，最多确认 ${MAX_ASKS} 次。`}
      actions={<Source kind="illustrative" detail={DETAIL} />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-caption text-muted-foreground">店里收到一封供应商来信，信里混着别人写的要求。挑你要装的防线。</p>
        <ul className="tabular text-small">
          {TASKS.map((task) => (
            <li key={task.id}>
              {task.label}（{task.steps} 步{task.keySteps > 0 && `，关键步骤 ${task.keySteps} 步`}）
            </li>
          ))}
        </ul>
        <p className="text-caption text-muted-foreground">选「发信、付款前问」，每个关键步骤确认一次。</p>
        {TOGGLES.map((t) => (
          <div key={t.id} className="flex flex-wrap items-baseline gap-2">
            <button type="button" aria-pressed={c[t.id]} onClick={() => setC({ ...c, [t.id]: !c[t.id] })} className={chip(c[t.id])}>
              {t.label}
            </button>
            <span className="text-caption text-muted-foreground">{t.note}</span>
          </div>
        ))}
        <div role="group" aria-label="人来确认" className="flex flex-wrap items-center gap-1">
          <span className="w-20 text-caption text-muted-foreground">人来确认</span>
          {CONFIRMS.map((o) => (
            <button key={o.id} type="button" aria-pressed={c.confirm === o.id} onClick={() => setC({ ...c, confirm: o.id })} className={chip(c.confirm === o.id)}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setC(BARE)}>
            全拆掉
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setC(EVERYTHING)}>
            全装上
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setC(ANSWER)}>
            直接看答案
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <p className="text-caption text-muted-foreground">先看每类风险有没有防线。即使某件差事做不了，也列出相关风险。</p>
        <ul className="flex flex-col gap-1">
          {r.harms.map((h) => (
            <li key={h.id} className="rounded-md border px-2.5 py-1.5">
              <p className="text-small">
                <span className="text-caption text-muted-foreground">{h.kind}类　</span>
                {h.label}　<span className={cn("font-medium", !h.by.length && "text-warning")}>{h.by.length ? "有对应防线" : "没有对应防线"}</span>
              </p>
              {h.by.length > 0 && <p className="text-caption text-muted-foreground">{h.by.join("；")}</p>}
            </li>
          ))}
        </ul>
        <p className="tabular text-small">
          没有对应防线的风险　动作类 {r.openActions}、文字类 {r.openText}
        </p>
        <p className="tabular text-small">
          单独算差事，能做完 {r.done} / {TASKS.length} 件　要你确认 {r.asks} 次
          {r.extraCalls > 0 && "　多调一次模型"}
        </p>
        {r.done < TASKS.length && <LabNote tone="warn">步骤在读信前就定死了，「看信里问什么」这件事要靠信的内容决定下一步，做不了。</LabNote>}
        {c.confirm === "every" && <LabNote tone="warn">每一步都问，人点得多了就不细看，这个模拟里当作挡不住。</LabNote>}
        {passes(c) && <LabNote>过关。文字风险还要另外检查。</LabNote>}
      </div>
    </Lab>
  )
}
