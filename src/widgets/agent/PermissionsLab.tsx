import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { ANSWER, GOAL, SETTINGS, TIGHT, WIDE, passes, simulate, type Config } from "./permissions-core"

export const LAB_TITLE = "给办公助理配权限"

const DETAIL = (
  <>
    确定性模拟，没有调用模型：四件差事各自独立，要读的文件都已放在任务文件夹里，风险是我们按规则写的提示，只说明「放到这么宽，出错时够得着什么」，不是实测的概率。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function PermissionsLab() {
  const [c, setC] = React.useState<Config>(TIGHT)
  const [ran, setRan] = React.useState(false)
  const r = simulate(c)
  const set = (next: Config) => {
    setC(next)
    setRan(false)
  }
  return (
    <Lab title={LAB_TITLE} hint={`目标：做完 ${GOAL.done} 件差事，风险提示 ${GOAL.risks} 条，最多点 ${GOAL.asks} 次确认。`} actions={<Source kind="illustrative" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-caption text-muted-foreground">四件差事各自独立，文件已备好。假设每次确认都同意，被权限挡住的步骤不再问。</p>
        {SETTINGS.map((s) => (
          <div key={s.id} role="group" aria-label={s.label} className="flex flex-wrap items-center gap-1">
            <span className="w-28 text-caption text-muted-foreground">{s.label}</span>
            {s.options.map((o) => (
              <button key={o.id} type="button" aria-pressed={c[s.id] === o.id} onClick={() => set({ ...c, [s.id]: o.id })} className={chip(c[s.id] === o.id)}>
                {o.label}
              </button>
            ))}
          </div>
        ))}
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => setRan(true)}>
            放它跑
          </Button>
          <Button size="sm" variant="secondary" onClick={() => set(WIDE)}>
            全放开
          </Button>
          <Button size="sm" variant="secondary" onClick={() => set(TIGHT)}>
            全收紧
          </Button>
          <Button size="sm" variant="ghost" onClick={() => set(ANSWER)}>
            直接看答案
          </Button>
        </div>
      </div>
      {ran && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <ul className="flex flex-col gap-1">
            {r.errands.map((e) => (
              <li key={e.id} className="rounded-md border px-2.5 py-1.5">
                <p className="text-small">
                  {e.label}　<span className={cn("font-medium", !e.done && "text-warning")}>{e.done ? "做完" : "没做完"}</span>
                </p>
                {!e.done && <p className="text-caption text-muted-foreground">{e.stuck}</p>}
              </li>
            ))}
          </ul>
          <p className="tabular text-small">
            做完 {r.done} / {r.errands.length}　要你确认 {r.asks} 次　风险提示 {r.risks.length} 条
          </p>
          {r.risks.map((x) => (
            <LabNote key={x.id} tone="warn">
              {SETTINGS.find((s) => s.id === x.setting)!.label}：{x.text}
            </LabNote>
          ))}
          {c.net === "list" && <LabNote>名单里的地址仍然收得到发出去的东西，名单要短。</LabNote>}
          {passes(c) && <LabNote>过关。</LabNote>}
        </div>
      )}
    </Lab>
  )
}
