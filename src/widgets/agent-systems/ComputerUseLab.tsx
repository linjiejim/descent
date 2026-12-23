import * as React from "react"
import { Lab, LabNote, SliderField, Source, formatCount } from "@/lab"
import { Button, Input } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { H, TASK, W, apply, elements, grade, replay, screenText, start, type Action, type State } from "./computer-use-app.ts"
import { CASES, RUNS, TABLE, WAYS, describe, trialOf, type Way } from "./computer-use-core"
import { ScreenShapes } from "./computer-use-screen"

export const LAB_TITLE = "只看屏幕，订一间会议室"

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0，每种情况每种看法只跑一次，最多 {RUNS.maxSteps} 步。网页是为这一课做的，会议室和预订都是编的。截图版看到的是同一套画面代码渲染出的 {W}×{H} 浅色主题截图。原文在 public/data/agent-systems/。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

function Screen({ state, onPoint, mark }: { state: State; onPoint?: (x: number, y: number) => void; mark?: { x: number; y: number } }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={cn("block w-full max-w-2xl rounded-md border", onPoint && "cursor-crosshair")}
      role="img"
      aria-label="网页画面"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        if (onPoint && r.width) onPoint(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H)
      }}
    >
      <ScreenShapes state={state} />
      {mark && (
        <g>
          <circle cx={mark.x} cy={mark.y} r={11} fill="none" stroke="var(--destructive)" strokeWidth={3} />
          <circle cx={mark.x} cy={mark.y} r={2.5} fill="var(--destructive)" />
        </g>
      )}
    </svg>
  )
}

export function ComputerUseLab() {
  const [caseId, setCase] = React.useState<string>(CASES[0].id)
  const [mine, setMine] = React.useState<Action[]>([])
  const [text, setText] = React.useState("")
  const [asText, setAsText] = React.useState(false)
  const [reveal, setReveal] = React.useState(false)
  const [way, setWay] = React.useState<Way>("shot")
  const [step, setStep] = React.useState(0)
  const state = mine.reduce(apply, start(caseId))
  const act = (a: Action) => setMine((m) => (state.booked || m.length >= 40 ? m : [...m, a]))
  const reset = () => (setMine([]), setText(""))
  const theirs = trialOf(caseId, way)
  const at = Math.min(step, theirs.steps.length - 1)
  const before = replay(caseId, theirs.steps.slice(0, at).flatMap((s) => s.actions))
  const cur = theirs.steps[at]
  const click = cur.actions.find((a) => a.kind === "click")
  const front = elements(state)
  const clickable = front.slice(front.findLastIndex((e) => e.kind === "cover") + 1).filter((e) => e.act)

  return (
    <Lab title={LAB_TITLE} hint="你只能做两件事：点画面上的一点、往选中的框里打字。做完再看模型怎么做。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选情况" className="flex flex-wrap gap-1">
          {CASES.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === caseId} onClick={() => (setCase(c.id), reset(), setStep(0))} className={chip(c.id === caseId)}>
              {c.short}
            </button>
          ))}
        </div>
        <p className="text-small font-medium">{TASK}</p>
        <Screen state={state} onPoint={(x, y) => act({ kind: "click", x, y })} />
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (text) act({ kind: "type", text })
            setText("")
          }}
        >
          <Input aria-label="要打的字" className="w-48" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" size="sm" variant="secondary">
            打字
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={reset}>
            重来
          </Button>
          <Button type="button" size="sm" variant="ghost" aria-pressed={asText} onClick={() => setAsText((v) => !v)}>
            {asText ? "收起读屏文本" : "用读屏文本操作"}
          </Button>
          <span className="text-small tabular text-muted-foreground">你用了 {mine.length} 步</span>
        </form>
        {asText && (
          <div className="flex flex-col gap-2 rounded-md border p-2.5">
            <pre className="whitespace-pre-wrap text-caption text-muted-foreground">{screenText(state)}</pre>
            <div role="group" aria-label="读屏清单里能点的" className="flex flex-wrap gap-1">
              {clickable.map((e, i) => (
                <button key={`${e.label}-${i}`} type="button" className={chip(false)} onClick={() => act({ kind: "click", x: e.x + e.w / 2, y: e.y + e.h / 2 })}>
                  {e.kind === "input" ? "输入框" : e.label} ({Math.round(e.x + e.w / 2)}, {Math.round(e.y + e.h / 2)})
                </button>
              ))}
            </div>
          </div>
        )}
        {state.booked && <LabNote tone={grade(state).ok ? undefined : "warn"}>你提交了：{grade(state).note}。用了 {mine.length} 步。</LabNote>}
        {!reveal && (
          <Button size="sm" variant={state.booked ? "primary" : "ghost"} className="self-start" onClick={() => setReveal(true)}>
            {state.booked ? "看模型怎么做" : "直接看模型怎么做"}
          </Button>
        )}
      </div>
      {reveal && (
        <div className="flex flex-col gap-2 px-4 py-3">
          <div role="group" aria-label="模型怎么看屏幕" className="flex flex-wrap gap-1">
            {WAYS.map((w) => (
              <button key={w.id} type="button" aria-pressed={w.id === way} onClick={() => (setWay(w.id), setStep(0))} className={chip(w.id === way)}>
                {w.label}
              </button>
            ))}
          </div>
          <SliderField label="模型的第几次调用" min={1} max={theirs.steps.length} step={1} value={at + 1} onChange={(v) => setStep(v - 1)} />
          <p className="text-small" aria-live="polite">
            第 {at + 1} 次调用，输入 {formatCount(cur.input)} token。
            {cur.actions.length ? cur.actions.map(describe).join("、") + "。画面是操作前的。" : "查看预订结果，没有再操作。"}
            {click && "红圈是点击位置。"}
            {cur.report ? <>交回报告：{cur.report}</> : cur.say && <>模型回复：{cur.say}</>}
          </p>
          <Screen state={before} mark={click} />
          <LabNote tone={theirs.ok ? undefined : "warn"}>
            {theirs.ok ? `这一次订成了：${theirs.modelCalls} 次调用。` : `这一次没订成：${theirs.modelCalls} 次调用用完，${theirs.note}。`}
          </LabNote>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>情况 · 看法</th>
                  <th>结果</th>
                  <th>模型调用</th>
                  <th>输入 token 合计</th>
                </tr>
              </thead>
              <tbody>
                {TABLE.map((r) => (
                  <tr key={`${r.case.id}-${r.way.id}`}>
                    <td>
                      {r.case.short} · {r.way.label}
                    </td>
                    <td>{r.t.ok ? "订成" : "没订成"}</td>
                    <td className="tabular">{r.t.modelCalls}</td>
                    <td className="tabular">{formatCount(r.t.inputTokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Lab>
  )
}
