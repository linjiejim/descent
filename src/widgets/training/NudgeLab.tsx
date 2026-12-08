import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, Plot, Readout, Select, SliderField, Source, fixed, trace } from "@/lab"
import { EXAMPLE, PARAMS, PARAM_COUNT, SEED, f3, forwardOnly, lossWith, nudgePasses, openAt, runBackprop, START, type ParamId } from "./backprop"
import { ALL_PARTS, BackpropNet, paramName, paramRole, plain } from "./BackpropNet"

/*
 * Experiment 2 of training/backprop, a gradient check: pick one parameter, move it by some amount, run the forward
 * pass again, and set the change in the loss next to what the partial says it should be (partial × amount). The
 * plot draws both against the amount: the real change (a curve) and the partial's straight line, which touch at 0.
 * Every loss is a real forward pass on the engine; the partials are the backward pass of the step-through.
 */

export const NUDGE = { min: -1.5, max: 1.5, step: 0.01, initial: 0.1 }
const START_PARAM: ParamId = "a1"

/** How close the partial's estimate is to the real change, as the note says it. */
export function nudgeNote(id: ParamId, by: number): { tone: "neutral" | "good" | "warn"; text: string } {
  const r = runBackprop(EXAMPLE)
  const g = r.grads.params[id]
  const base = r.forward.loss
  const actual = lossWith(id, by) - base
  const predicted = g * by
  const name = paramName(id)
  const amount = `拧 ${fixed(by, 2)}`
  if (by === 0) return { tone: "neutral", text: `${name} 的偏导是 ${f3(g)}。拖动「拧多少」，看损失真的变了多少。` }
  if (g === 0) {
    const p = PARAMS.find((q) => q.id === id)!
    if (Math.abs(actual) < 1e-7) {
      const why = p.kind === "weight" && (p.from === "h2" || p.from === "h1") && r.forward.out[p.from] === 0 ? `从 ${p.from === "h2" ? "h₂" : "h₁"} 进来的数是 0，这条权重乘上多少都是 0` : "h₂ 关着，偏导传不到这里"
      return { tone: "good", text: `${name} 的偏导是 0，${amount}，损失也一点没变：${why}。` }
    }
    return { tone: "warn", text: `${amount}，h₂ 的加权和越过了 0，ReLU 打开了，损失变了 ${f3(actual)}。偏导是 0 只说明拧一点点时不变，说不出越过折点以后的事。` }
  }
  const off = Math.abs(actual - predicted) / Math.max(Math.abs(actual), 1e-12)
  if (off < 0.02) return { tone: "good", text: `${amount}：偏导估计损失变 ${fmtSmall(predicted)}，真的再算一遍变了 ${fmtSmall(actual)}，对得上。` }
  return { tone: "warn", text: `${amount}：估计变 ${fmtSmall(predicted)}，真的变了 ${fmtSmall(actual)}，差开了 ${Math.round(off * 100)}%。偏导给的是起点附近的估计，拧大了可能差很多。` }
}

/** Small changes need more digits than the step-through's three decimals. */
export const fmtSmall = (v: number) => (Math.abs(v) < 0.01 && v !== 0 ? fixed(v, 5) : f3(v))

export function NudgeLab() {
  const [id, setId] = React.useState<ParamId>(START_PARAM)
  const [by, setBy] = React.useState(NUDGE.initial)
  const r = React.useMemo(() => runBackprop(EXAMPLE), [])
  const g = r.grads.params[id]
  const base = r.forward.loss
  const actual = lossWith(id, by) - base
  const predicted = g * by
  const note = nudgeNote(id, by)
  // the curve's range for this parameter, fixed while the slider moves
  const yRange = React.useMemo(() => {
    let lo = 0
    let hi = 0
    for (let i = 0; i <= 60; i++) {
      const e = NUDGE.min + ((NUDGE.max - NUDGE.min) * i) / 60
      for (const v of [lossWith(id, e) - base, g * e]) {
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
    }
    const pad = Math.max(0.05, (hi - lo) * 0.08)
    return { min: lo - pad, max: hi + pad }
  }, [id, g, base])
  const after = forwardOnly(EXAMPLE, { ...START, [id]: START[id] + by })
  return (
    <Lab
      title="拧一下，对一对"
      hint="点图上的一条线（权重）或一个偏置，也可以在下面选一个参数。拖「拧多少」，比一比两个数。隐藏层偏置的偏导标在对应的 Σ 旁，输出偏置 e 的偏导标在 e 旁。"
      onReset={() => {
        setId(START_PARAM)
        setBy(NUDGE.initial)
      }}
      actions={
        <Source
          kind="live"
          detail={`和上一个实验同一个网络、同一个例子（种子 ${SEED}，输入 ${plain(EXAMPLE.x)}，答案 ${plain(EXAMPLE.y)}）。偏导来自反向传播；「真的变了」是把这个参数改掉之后，在浏览器里用引擎再算一遍前向得到的。曲线上每一点都是一次真的前向。`}
        />
      }
    >
      <div className="@container">
        <div className="grid gap-4 @[38rem]:grid-cols-2 @[38rem]:items-center">
          <BackpropNet fwd={r.forward} grads={r.grads} shown={ALL_PARTS} selected={id} onSelect={setId} label={`网络，权重和输出偏置 e 的偏导标在图上；隐藏层偏置的偏导，等于它那个加权求和旁边的偏导。选中的是 ${paramName(id)}`} />
          <Plot
            x={{ min: NUDGE.min, max: NUDGE.max, label: `把 ${paramName(id)} 拧多少`, format: (v) => fixed(v, 1) }}
            y={{ ...yRange, label: "损失变了多少", format: (v) => fixed(v, 2) }}
            series={[
              { fn: (e) => lossWith(id, e) - base, label: "真的再算一遍", color: trace.loss },
              { fn: (e) => g * e, label: "偏导 × 拧的量", color: trace.third, dashed: true },
            ]}
            markers={[
              { x: by, y: actual, color: trace.loss },
              { x: by, y: predicted, color: trace.third },
            ]}
            lines={id === "c2" || id === "a2" ? [{ x: openAt(r, "h2") / (id === "a2" ? EXAMPLE.x : 1), label: "h₂ 的折点（再往右才打开）", color: "var(--faint-foreground)" }] : undefined}
            ariaLabel={`损失的变化随拧的量：真的曲线和偏导给出的直线，现在拧 ${fixed(by, 2)}`}
          />
        </div>
      </div>
      <LabControls columns={2}>
        <ControlField label="拧哪个参数">
          <Select
            aria-label="拧哪个参数"
            value={id}
            onValueChange={(v) => setId(v as ParamId)}
            options={PARAMS.map((p) => ({ value: p.id, label: `${paramName(p.id)}：${paramRole(p.id)}` }))}
          />
        </ControlField>
        <SliderField label="拧多少" value={by} onChange={setBy} min={NUDGE.min} max={NUDGE.max} step={NUDGE.step} format={(v) => fixed(v, 2)} color={trace.weights} />
      </LabControls>
      <LabReadouts>
        <Readout label={`${paramName(id)} 的偏导`} value={f3(g)} color={trace.third} />
        <Readout label="偏导 × 拧的量" value={fmtSmall(predicted)} sub="偏导给出的估计" color={trace.third} />
        <Readout label="真的变了" value={fmtSmall(actual)} sub={`损失 ${f3(base)} → ${f3(after.loss)}`} color={trace.loss} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
      <LabNote>
        这是单侧检验的演示：一个点上对得上，只是这一点的证据。核对全部 {PARAM_COUNT} 个参数，这样一个一个拧（共用原来那一遍、只拧一边）要算 {nudgePasses(PARAM_COUNT)} 遍前向；反向传播一遍前向加一遍反向，{PARAM_COUNT} 个偏导就全有了。
      </LabNote>
    </Lab>
  )
}
