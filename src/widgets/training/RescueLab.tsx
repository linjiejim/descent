import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, SwitchField, trace, type Goal } from "@/lab"
import { GOAL_LOSS, RECORDS, RECORD_IDS, STEPS, STD_RANGE, changes, checkup, finalLoss, rescued, type RecordId, type Settings } from "./deep-nets"
import { RECORD_RUNS } from "./deep-nets-runs"
import { CheckupPlots, LossPlot } from "./DeepCharts"
import { useDeepRun } from "./useDeepRun"

/*
 * Experiment 2 of training/deep-nets: 救一份记录. Three records of training runs that went wrong; the reader reads
 * the checkup, changes the settings (the weights' std, 归一化, 残差连接; the depth belongs to the record) and
 * trains again, live, in the page. The goals are judged here from the run's real losses: a finished run (all
 * STEPS steps), whose last loss is below GOAL_LOSS, with exactly one setting changed from the record's.
 */

export const CHALLENGE_ID = "training/deep-nets:rescue"
const std2 = (v: number) => v.toFixed(2)

const SETTING_NAMES = { std: "标准差", norm: "归一化", residual: "残差连接" } as const

/** Each goal from the run that was started for a record: one place. Exported for the tests. */
export function judge(started: { id: RecordId; settings: Settings } | null, losses: readonly number[], diverged: boolean, done: boolean) {
  const out = { one: false, two: false, three: false } as Record<RecordId, boolean>
  if (started && done && rescued(losses, diverged) && changes(RECORDS[started.id], started.settings).length === 1) out[started.id] = true
  return out
}

/** The plain-words state of the run under the experiment. Exported for the tests. */
export function rescueNote(opts: { record: RecordId; settings: Settings; status: string; losses: readonly number[]; diverged: boolean }): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const { record, settings, status, losses, diverged } = opts
  const rec = RECORDS[record]
  const diff = changes(rec, settings)
  const diffText = diff.length ? `和${rec.label}相比改了：${diff.map((d) => SETTING_NAMES[d]).join("、")}。` : `现在的设置就是${rec.label}的。`
  if (status === "idle") {
    const long = rec.depth >= 50 ? "50 层训练一次要几秒到半分钟，看机器。" : ""
    return { tone: "neutral", text: `${rec.label}：${rec.symptom}。${diffText}看体检，改设置，再点「训练」。${long}` }
  }
  const step = losses.length
  if (diverged) return { tone: "bad", text: `发散了：第 ${step} 步的损失已经不是数。${diffText}` }
  if (status === "running" || status === "paused") return { tone: "neutral", text: `${status === "paused" ? "已暂停" : "在训练"}：第 ${step} 步，损失 ${losses.length ? fLoss(losses[step - 1]) : "—"}。${diffText}` }
  const last = finalLoss(losses, diverged)
  if (last < GOAL_LOSS)
    return diff.length === 1
      ? { tone: "good", text: `损失达标：第 ${STEPS} 步的损失 ${fLoss(last)}，低于 ${GOAL_LOSS}。${diffText}` }
      : { tone: "warn", text: `损失达标，但改了 ${diff.length} 处：第 ${STEPS} 步的损失 ${fLoss(last)}。${diffText}本关需要只改一项。` }
  return { tone: "warn", text: `没达标：第 ${STEPS} 步的损失 ${fLoss(last)}，没有低于 ${GOAL_LOSS}。${diffText}` }
}

const fLoss = (v: number) => (!Number.isFinite(v) ? "不是数" : v >= 100 ? v.toExponential(1).replace("e+", "e") : v < 0.001 ? v.toExponential(1) : v.toPrecision(3))

export function RescueLab() {
  const [id, setId] = React.useState<RecordId>("one")
  const [s, setS] = React.useState<Settings>({ ...RECORDS.one })
  const [started, setStarted] = React.useState<{ id: RecordId; settings: Settings } | null>(null)
  const run = useDeepRun()
  const c = React.useMemo(() => checkup(s), [s])
  const rec = RECORDS[id]
  const recorded = RECORD_RUNS[id]

  const pick = (next: RecordId) => {
    run.reset()
    setStarted(null)
    setId(next)
    setS({ ...RECORDS[next] })
  }
  const go = () => {
    setStarted({ id, settings: s })
    run.start(s)
  }
  const restore = () => {
    run.reset()
    setStarted(null)
    setS({ ...RECORDS[id] })
  }
  const edit = (patch: Partial<Settings>) => {
    // a run that was going belongs to the settings it started with; changing them starts over
    if (run.status !== "idle") {
      run.reset()
      setStarted(null)
    }
    setS({ ...s, ...patch })
  }

  const done = run.status === "done"
  const j = judge(started, run.losses, run.diverged, done)
  const last = run.losses.length ? run.losses[run.losses.length - 1] : null
  const n = rescueNote({ record: id, settings: s, status: run.status, losses: run.losses, diverged: run.diverged })
  const statusFor = (rid: RecordId) => (started?.id === rid && done ? (run.diverged ? "这一次发散了" : `这一次第 400 步的损失 ${fLoss(finalLoss(run.losses, run.diverged))}，改了 ${changes(RECORDS[rid], started.settings).length} 项`) : "还没有救活的一次")

  const goals: Goal[] = [
    { id: "one", text: `救活记录一：只改一项设置，最多训练 ${STEPS} 步，第 ${STEPS} 步的损失低于 ${GOAL_LOSS}`, met: j.one, status: statusFor("one"), hint: "先看记录一的体检：第 20 层的输出只有第 1 层的几万分之一，梯度也是越往前越小。有两项设置能把它拉回来。" },
    { id: "two", text: `救活记录二：只改一项设置，第 ${STEPS} 步的损失低于 ${GOAL_LOSS}`, met: j.two, status: statusFor("two"), hint: "记录二的体检是反过来的：越传越大。毛病和记录一相反，但这次也有一项设置能把它拉回来，也在上面那两项里。" },
    { id: "three", text: `救活记录三：只改一项设置，第 ${STEPS} 步的损失低于 ${GOAL_LOSS}`, met: j.three, status: statusFor("three"), hint: "记录三的首尾比值不极端，标准差和归一化都已经有了。我们试过把标准差改成 0.10 和 0.50，第 400 步的损失还是 0.69 上下。再看三项设置里，哪一项它还没有。" },
  ]

  const running = run.status === "running"
  return (
    <Lab
      title="救一份记录"
      hint="先在体检里看毛病在哪，改设置，再点「训练」。灰色虚线是这份记录原来的损失曲线，实线是你这一次的。"
      onReset={restore}
      actions={<Source kind="live" detail={`你点「训练」之后的每一步都在浏览器里当场算：普通的梯度下降，学习率 0.05，最多 ${STEPS} 步（每步记下的损失是更新之前的），每步用全部 128 个点，种子固定。虚线是这份记录原来的曲线，用同一份代码事先算好存下（scripts/data/training/deep-nets.ts），测试里会重训一遍核对。`} />}
    >
      <LabStage>
        <div className="@container">
          <figure className="m-0 min-w-0">
            <LossPlot record={recorded.losses} mine={run.losses} recordLabel={`${rec.label}原来的曲线`} />
            <figcaption className="mt-1 text-caption text-muted-foreground">
              损失（纵轴是对数刻度）。灰色虚线是这份记录原来的曲线，实线是你这一次的；横线 {GOAL_LOSS} 是目标，0.693 是对每个点都说五五开的模型的损失。超出纵轴的点画在上边线，不是数的点不画（曲线在那一步断掉）。
            </figcaption>
          </figure>
          <div className="mt-4">
            <CheckupPlots c={c} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="记录" className="col-span-full">
          <Segmented aria-label="记录" size="sm" value={id} onValueChange={(v) => pick(v as RecordId)} options={RECORD_IDS.map((r) => ({ value: r, label: RECORDS[r].label }))} />
        </ControlField>
        <SliderField label="隐藏层权重的标准差" value={s.std} onChange={(std) => edit({ std })} min={STD_RANGE.min} max={STD_RANGE.max} step={STD_RANGE.step} format={std2} color={trace.weights} />
        <SwitchField label="归一化" checked={s.norm} onChange={(norm) => edit({ norm })} />
        <SwitchField label="残差连接" checked={s.residual} onChange={(residual) => edit({ residual })} />
        <ControlField label="训练" className="col-span-full">
          <Button size="sm" variant="secondary" onClick={go} disabled={running}>
            训练
          </Button>
          <Button size="sm" variant="secondary" onClick={running ? run.pause : run.resume} disabled={run.status !== "running" && run.status !== "paused"}>
            {running ? "暂停" : "继续"}
          </Button>
          <Button size="sm" variant="ghost" onClick={restore}>
            回到这份记录
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="层数" value={rec.depth} sub="记录定下的，不能改" />
        <Readout label="步数" value={`${run.losses.length} / ${STEPS}`} />
        <Readout label="损失" value={run.diverged ? "发散" : last === null ? "—" : fLoss(last)} color={trace.loss} />
        <Readout label="和记录不同的设置" value={`${changes(rec, s).length} 项`} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={restore} goals={goals} />
    </Lab>
  )
}
