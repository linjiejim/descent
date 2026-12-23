import * as React from "react"
import { Button, Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, ControlField, Readout, Segmented, SliderField, Source } from "@/lab"
import { COLORS } from "./superposition-colors"
import { EVAL_COUNT, EVAL_SEED, FEATURE_NAMES, RESTARTS, arrowsFrom, bestBias, errors, keptCount, sample, total, trainOnce, type Arrows, type Trained } from "./superposition-core"

export const LAB_TITLE = "五个特征，两个数"
export const SPARSITIES = [0, 0.5, 0.7, 0.8, 0.9, 0.95, 0.99]
export const START_ANGLES = [0, 90, 45, 135, 225]
export const TARGET = { S: 0.9, loss: 0.03 }

export function ArrowPlot({ W, label, ghost }: { W: Arrows; label: string; ghost?: boolean }) {
  return (
    <svg viewBox="-110 -110 220 220" className="mx-auto w-full max-w-60" role="img" aria-label={label}>
      <circle r={80} fill="none" stroke="var(--border)" />
      <line x1={-95} x2={95} stroke="var(--border)" />
      <line y1={-95} y2={95} stroke="var(--border)" />
      {W.map(([a, b], i) => {
        const len = Math.hypot(a, b)
        if (len < 0.1) return null
        const x = a * 80
        const y = -b * 80
        return (
          <g key={i} opacity={ghost ? 0.9 : 1}>
            <line x2={x} y2={y} stroke={COLORS[i]} strokeWidth={3} />
            <circle cx={x} cy={y} r={4} fill={COLORS[i]} />
            <text x={(a / len) * (len * 80 + 14)} y={(-b / len) * (len * 80 + 14) + 4} textAnchor="middle" fontSize={13} fill="var(--foreground)">
              {FEATURE_NAMES[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** What comes back when only feature `i` is on, at strength 1. */
export function readback(W: Arrows, b: number[], i: number): number[] {
  return W.map((c, j) => Math.max(0, c[0] * W[i][0] + c[1] * W[i][1] + b[j]))
}

export function SuperpositionLab() {
  const [si, setSi] = React.useState(4)
  const [angles, setAngles] = React.useState(START_ANGLES)
  const [on, setOn] = React.useState<boolean[]>([true, true, true, false, false])
  const [probe, setProbe] = React.useState("0")
  const [trained, setTrained] = React.useState<Record<number, Trained>>({})
  const [busy, setBusy] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
  const S = SPARSITIES[si]
  const data = React.useMemo(() => sample(S, EVAL_COUNT, EVAL_SEED), [S])
  const W = React.useMemo(() => arrowsFrom(angles, on), [angles, on])
  const b = React.useMemo(() => bestBias(W, data), [W, data])
  const mine = total(errors(W, b, data))
  const best = trained[si]
  const run = () => {
    setBusy(true)
    const runs: Trained[] = []
    const tick = () => {
      runs.push(trainOnce(S, 100 + runs.length))
      if (runs.length < RESTARTS) timer.current = setTimeout(tick, 0)
      else {
        setTrained((t) => ({ ...t, [si]: runs.reduce((a, c) => (total(c.err) < total(a.err) ? c : a)) }))
        setBusy(false)
      }
    }
    timer.current = setTimeout(tick, 0)
  }
  const i = Number(probe)
  const back = readback(W, b, i)
  const done = Object.keys(trained).map(Number).sort((a, c) => a - c)
  return (
    <Lab title={LAB_TITLE} hint="给五个特征各摆一个方向，也可以丢掉几个。误差越小越好。" actions={<Source kind="live" detail="玩具模型，照 Elhage 等 2022 的做法，规模取最小：5 个特征、2 个数。重要性按 0.9 的几次方递减，是本课的设置。程序从一组候选偏置里挑误差最小的。误差在固定的 4000 个随机样本上算；训练在你的浏览器里跑，取 4 个随机起点里最好的一次。" />}>
      <LabStage>
        <div className="grid gap-4 @lg:grid-cols-2">
          <div>
            <p className="m-0 text-center text-small font-medium">你摆的</p>
            <ArrowPlot W={W} label="你摆的五个方向" />
          </div>
          <div>
            <p className="m-0 text-center text-small font-medium">训练出来的</p>
            {best ? <ArrowPlot W={best.W} label="训练出来的方向" /> : <p className="m-0 py-16 text-center text-small text-muted-foreground">{busy ? "训练中…" : "摆好以后点下面的按钮看"}</p>}
          </div>
        </div>
        <div className="mt-3 flex flex-col items-center gap-2 text-small">
          <Segmented aria-label="只打开一个特征" size="sm" value={probe} onValueChange={setProbe} options={FEATURE_NAMES.map((n, k) => ({ value: String(k), label: `只开${n}` }))} />
          <p className="m-0 tabular">
            你的摆法读回来：{back.map((v, k) => (
              <span key={k} className="ml-2 inline-block">
                <span style={{ color: COLORS[k] }}>●</span> {FEATURE_NAMES[k]} {v.toFixed(2)}
              </span>
            ))}
          </p>
          {on.includes(false) && (
            <p className="m-0 text-muted-foreground">
              {FEATURE_NAMES.filter((_, k) => !on[k]).join("、")}的方向已丢掉，读数只靠偏置猜一个固定值。无论只开哪个特征，这个值都一样。
            </p>
          )}
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="稀疏度（每个特征这次不出现的概率）" value={si} onChange={(v) => setSi(Math.round(v))} min={0} max={SPARSITIES.length - 1} step={1} format={(v) => SPARSITIES[Math.round(v)].toFixed(2)} />
        {angles.map((a, k) => (
          <ControlField key={k} label={`特征${FEATURE_NAMES[k]}的方向`}>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <SliderField label={`${FEATURE_NAMES[k]}的角度`} value={a} disabled={!on[k]} onChange={(v) => setAngles((old) => old.map((o, j) => (j === k ? Math.round(v) : o)))} min={0} max={359} step={1} format={(v) => `${Math.round(v)}°`} />
              </div>
              <Button size="sm" variant="ghost" onClick={() => setOn((old) => old.map((o, j) => (j === k ? !o : o)))}>
                {on[k] ? "丢掉" : "放回"}
              </Button>
            </div>
          </ControlField>
        ))}
        <ControlField label="对答案">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={busy || !!best} onClick={run}>
              看训练出来的摆法
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="你的误差" value={<span className="tabular">{mine.toFixed(4)}</span>} />
        <Readout label="训练出来的误差" value={<span className="tabular">{best ? total(best.err).toFixed(4) : "—"}</span>} />
        <Readout label="你留下了几个" value={<span className="tabular">{keptCount(W)} 个</span>} />
        <Readout label="训练留下了几个" value={<span className="tabular">{best ? `${keptCount(best.W)} 个` : "—"}</span>} />
      </LabReadouts>
      {done.length > 0 && <LabNote>已经看过的：{done.map((k) => `稀疏度 ${SPARSITIES[k].toFixed(2)} 留 ${keptCount(trained[k].W)} 个`).join("；")}。</LabNote>}
      <Challenge
        id="interpretability/superposition:pentagon"
        onRestart={() => { setAngles(START_ANGLES); setOn([true, true, true, false, false]) }}
        goals={[{ id: "fit", text: `稀疏度 ${TARGET.S} 时，把你的误差压到 ${TARGET.loss} 以下`, met: S === TARGET.S && mine < TARGET.loss, status: `现在稀疏度 ${S.toFixed(2)}，误差 ${mine.toFixed(4)}`, hint: "五个都留下，彼此尽量分开。" }]}
      />
    </Lab>
  )
}

