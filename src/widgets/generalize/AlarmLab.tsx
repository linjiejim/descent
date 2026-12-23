import * as React from "react"
import { Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, type Goal } from "@/lab"
import { ALARM_GOAL, ALARM_RECIPE, ALARM_VAL, ALL_GOOD, THRESHOLD, alarmModel, countsAt, meetsGoal, ratesOf, type Counts } from "./tvt-alarm"
import { pct, pct0, pctOrDash } from "./tvt-format"

/*
 * 「抓次品：别只看准确率」: one logistic regression, one threshold. Left the validation parts with the alarm line,
 * right the four counts. Accuracy barely moves while recall and precision trade places; the goal (recall and
 * precision both over a line) is judged here from the counts.
 */

export const LAB_TITLE = "抓次品：别只看准确率"
export const CHALLENGE_ID = "generalize/train-val-test:alarm"
export const BAD_COLOR = trace.error
export const GOOD_COLOR = trace.data
export const ALARM_COLOR = trace.fourth

const F = { size: 300, pad: 8, lo: -3.4, hi: 4.9 } as const
const inner = F.size - 2 * F.pad
const sx = (v: number) => F.pad + ((v - F.lo) / (F.hi - F.lo)) * inner
const sy = (v: number) => F.size - F.pad - ((v - F.lo) / (F.hi - F.lo)) * inner

/** The polygon of the plane where an alarm is raised (w·x + b ≥ logit t), cut to the frame. */
export function alarmRegion(t: number): [number, number][] {
  const m = alarmModel()
  const c = Math.log(t / (1 - t)) - m.b
  const corners: [number, number][] = [
    [F.lo, F.lo],
    [F.hi, F.lo],
    [F.hi, F.hi],
    [F.lo, F.hi],
  ]
  const f = ([x, y]: [number, number]) => m.w[0] * x + m.w[1] * y - c
  const out: [number, number][] = []
  for (let i = 0; i < 4; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % 4]
    const fa = f(a)
    const fb = f(b)
    if (fa >= 0) out.push(a)
    if ((fa >= 0) !== (fb >= 0)) {
      const u = fa / (fa - fb)
      out.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])])
    }
  }
  return out
}

function PartsPlot({ t }: { t: number }) {
  const region = alarmRegion(t)
  const d = region.length ? `M${region.map(([x, y]) => `${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`).join("L")}Z` : ""
  return (
    <svg viewBox={`0 0 ${F.size} ${F.size}`} className="block h-auto w-full" role="img" aria-label={`验证集的零件和阈值 ${t.toFixed(2)} 的报警区`}>
      <rect x={F.pad} y={F.pad} width={inner} height={inner} fill="none" stroke="var(--border)" />
      {d && <path d={d} fill={ALARM_COLOR} opacity={0.14} stroke={ALARM_COLOR} strokeWidth={1.2} strokeOpacity={0.8} />}
      {ALARM_VAL.map((p, i) => (p.y ? null : <circle key={i} cx={sx(p.x[0])} cy={sy(p.x[1])} r={1.5} fill={GOOD_COLOR} opacity={0.32} />))}
      {ALARM_VAL.map((p, i) => (p.y ? <circle key={i} cx={sx(p.x[0])} cy={sy(p.x[1])} r={2.6} fill={BAD_COLOR} /> : null))}
    </svg>
  )
}

function CountsTable({ c }: { c: Counts }) {
  const cell = (n: number, what: string, color?: string) => (
    <td className="border px-2 py-1.5 text-center align-top">
      <div className="tabular text-heading font-medium" style={color ? { color } : undefined}>
        {n}
      </div>
      <div className="text-caption text-muted-foreground">{what}</div>
    </td>
  )
  return (
    <table className="w-full border-collapse text-small">
      <thead>
        <tr>
          <th className="px-2 py-1 text-left font-normal text-muted-foreground" />
          <th className="px-2 py-1 font-medium">报警</th>
          <th className="px-2 py-1 font-medium">没报警</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th className="px-2 py-1 text-left font-medium" style={{ color: BAD_COLOR }}>
            真是次品
          </th>
          {cell(c.tp, "抓到", BAD_COLOR)}
          {cell(c.fn, "漏掉")}
        </tr>
        <tr>
          <th className="px-2 py-1 text-left font-medium" style={{ color: GOOD_COLOR }}>
            真是合格品
          </th>
          {cell(c.fp, "冤枉")}
          {cell(c.tn, "没报警")}
        </tr>
      </tbody>
    </table>
  )
}

export function AlarmLab() {
  const [t, setT] = React.useState<number>(THRESHOLD.start)
  const c = countsAt(t)
  const r = ratesOf(c)
  const base = ratesOf(ALL_GOOD)
  const met = meetsGoal(r)
  const goals: Goal[] = [
    {
      id: "catch",
      text: `召回率不低于 ${pct0(ALARM_GOAL.recall)}，同时精确率不低于 ${pct0(ALARM_GOAL.precision)}`,
      met,
      status: `现在召回率 ${pct(r.recall)}，精确率 ${pctOrDash(r.precision)}`,
      hint: "往下拖，召回率不会降；精确率这段总体往下，有的格会回升。在两个都过线的地方停下；差一点时用键盘方向键一格一格挪。",
    },
  ]
  const tone = c.tp + c.fp === 0 ? "bad" : r.recall < 0.5 ? "warn" : met ? "good" : "neutral"
  const text =
    c.tp + c.fp === 0
      ? `阈值 ${t.toFixed(2)}：一个也不报警，和全判合格一样。`
      : `阈值 ${t.toFixed(2)}：报警 ${c.tp + c.fp} 个，其中 ${c.tp} 个真是次品；${c.tp + c.fn} 个次品里漏掉 ${c.fn} 个。准确率 ${pct(r.accuracy)}，全判合格也有 ${pct(base.accuracy)}。`
  return (
    <Lab
      title={LAB_TITLE}
      hint="每个点是验证集里的一个零件，横纵是它的两个读数。模型给出是次品的概率，达到阈值就报警。拖阈值，看三个数怎么变。"
      onReset={() => setT(THRESHOLD.start)}
      actions={
        <Source
          kind="live"
          detail={`零件的两个读数用固定随机种子生成：训练集、验证集各 ${ALARM_RECIPE.n} 个，次品各占 ${pct(ALARM_RECIPE.rate)}。模型是逻辑回归（Linear + bceWithLogits + AdamW，${ALARM_RECIPE.steps} 步），在训练集上当场训练；这里的数都在验证集上数。阈值是训练之后选的设置，所以在验证集上选。本练习只做到验证集；真要部署，挑定以后还要在测试集上评一次。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <PartsPlot t={t} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                <span style={{ color: BAD_COLOR }}>红点</span>是次品，<span style={{ color: GOOD_COLOR }}>淡蓝点</span>是合格品；<span style={{ color: ALARM_COLOR }}>黄色区域</span>里的零件会报警
              </figcaption>
            </figure>
            <figure className="m-0 flex min-w-0 flex-col justify-center gap-2">
              <CountsTable c={c} />
              <figcaption className="text-caption text-muted-foreground">验证集 {ALARM_VAL.length} 个零件，按真实情况和报不报警分成四格</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="阈值" value={t} onChange={(v) => setT(Math.round(v * 100) / 100)} min={THRESHOLD.min} max={THRESHOLD.max} step={THRESHOLD.step} format={(v) => v.toFixed(2)} color={ALARM_COLOR} />
      </LabControls>
      <LabReadouts>
        <Readout label="准确率" value={pct(r.accuracy)} sub={`全判合格 ${pct(base.accuracy)}`} />
        <Readout label="召回率" value={pct(r.recall)} sub="次品里抓到多少" color={BAD_COLOR} />
        <Readout label="精确率" value={pctOrDash(r.precision)} sub="报警里真是次品的" color={ALARM_COLOR} />
      </LabReadouts>
      <LabNote tone={tone}>{text}</LabNote>
      <Challenge id={CHALLENGE_ID} goals={goals} onRestart={() => setT(THRESHOLD.start)} />
    </Lab>
  )
}
