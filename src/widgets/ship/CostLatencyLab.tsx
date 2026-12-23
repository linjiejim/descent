import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { ANSWER, DAILY_GOAL, GOAL, HARD_SHARE, MODEL_NAME, QUESTION_TOKENS, RECORDED, SPEED, START, SYSTEM_TOKENS, bill, checks, passes, type Plan, type Route } from "./cost-latency-core"

export const LAB_TITLE = "给客服机器人算账"

const ROUTES: { id: Route; label: string }[] = [
  { id: "flash", label: "全用 flash" },
  { id: "split", label: "难题交给 pro" },
  { id: "pro", label: "全用 pro" },
]
const ANSWERS = [100, 200, 800]
const DAILY = [1000, 5000, GOAL.daily, 100000]

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

function Row<T extends string | number | boolean>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="w-24 text-caption text-muted-foreground">{label}</span>
      {options.map((o) => (
        <button key={String(o.id)} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={chip(value === o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const money = (x: number) => `${x.toFixed(2)} 美元`
const secs = (ms: number) => `${(ms / 1000).toFixed(2)} 秒`

export function CostLatencyLab() {
  const [p, setP] = React.useState<Plan>(START)
  const b = bill(p)
  const set = <K extends keyof Plan>(k: K) => (v: Plan[K]) => setP((old) => ({ ...old, [k]: v }))
  const list = checks(p)
  return (
    <Lab
      title={LAB_TITLE}
      hint={`目标：每天至少 ${DAILY_GOAL}请求，四条都打勾。`}
      actions={
        <Source
          kind="live"
          detail={`费用 = 输入里命中缓存的、未命中的、输出的 token 数各乘单价；单价是服务方公开价（非高峰，高峰两倍）。首字等待和每秒 token 数是我们 ${RECORDED.date} 每个模型计时 5 次的中位数（共 ${RECORDED.calls} 次调用，输入很短，换网络和时段会变）。店、${SYSTEM_TOKENS} token 的固定说明、${QUESTION_TOKENS} token 的问题、难题占 ${HARD_SHARE * 100}% 都是编的；分难易的那一步假设分得对、不花钱。`}
        />
      }
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="tabular text-caption text-muted-foreground">
          每次请求：固定说明 {SYSTEM_TOKENS} token + 问题 {QUESTION_TOKENS} token。难题占 {HARD_SHARE * 100}%，flash 答不好。
        </p>
        <Row label="每天请求数" value={p.daily} onChange={set("daily")} options={DAILY.map((d) => ({ id: d, label: d.toLocaleString("en-US") }))} />
        <Row label="用哪个模型" value={p.route} onChange={set("route")} options={ROUTES} />
        <Row label="固定说明" value={p.cached} onChange={set("cached")} options={[{ id: false, label: "开头带时间，不命中缓存" }, { id: true, label: "放最前，命中缓存" }]} />
        <Row label="回答长度" value={p.answer} onChange={set("answer")} options={ANSWERS.map((a) => ({ id: a, label: `约 ${a} token` }))} />
        <Row label="什么时段" value={p.peak} onChange={set("peak")} options={[{ id: false, label: "非高峰" }, { id: true, label: "高峰" }]} />
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setP(START)}>
            重来
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setP(ANSWER)}>
            直接看答案
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <p className="tabular text-small">
          每次 {(b.perRequest * 100).toFixed(4)} 美分　每天 <span className="font-medium">{money(b.perDay)}</span>　一个月约 {money(b.perDay * 30)}
        </p>
        <p className="tabular text-small">
          估算平均耗时　首字等待 {secs(b.first)}，之后逐个写出 {secs(b.total - b.first)}，合计 <span className="font-medium">{secs(b.total)}</span>
        </p>
        <p className="text-caption text-muted-foreground">
          沿用短输入的测速结果，暂不计输入长度、缓存命中和排队对首字等待的影响。
        </p>
        <table className="tabular w-full text-small">
          <thead>
            <tr className="text-caption text-muted-foreground">
              <th className="text-left font-medium">短输入测速</th>
              <th className="text-right font-medium">首字等待</th>
              <th className="text-right font-medium">每秒 token</th>
            </tr>
          </thead>
          <tbody>
            {(["flash", "pro"] as const).map((m) => (
              <tr key={m}>
                <td>{MODEL_NAME[m]}</td>
                <td className="text-right">{secs(SPEED[m].firstMs)}</td>
                <td className="text-right">{Math.round(SPEED[m].perSec)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="flex flex-col gap-1">
          {list.map((c) => (
            <li key={c.id} className={cn("text-small", !c.ok && "text-warning")}>
              {c.ok ? "达标" : "没达标"}：{c.text}
            </li>
          ))}
        </ul>
        {p.daily < GOAL.daily && <LabNote>当前每天请求不足 {DAILY_GOAL}，还没达到目标业务量。</LabNote>}
        {p.peak && <LabNote tone="warn">高峰时段单价翻倍。能推迟的批量活可以挪到非高峰。</LabNote>}
        {passes(p) && <LabNote>过关。</LabNote>}
      </div>
    </Lab>
  )
}
