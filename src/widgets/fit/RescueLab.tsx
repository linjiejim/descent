import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, MyModelCard, Plot, Readout, Segmented, SliderField, Source, SwitchField, formatCount, trace, type Goal } from "@/lab"
import { DIVERGED_LOSS, LANDSCAPE } from "./descent"
import { f3, fLoss, fLr } from "./format"
import { BAR, BATCH_SIZES, DECAY_TO, EPOCHS, LR_RANGE, MIN_LOSS, RECORD, judge, train, type BatchSize, type Settings, type SgdRun, type Verdict } from "./sgd"
import { BAR_GAP, ZoomMap } from "./sgdPlots"

/*
 * 「救回一次训练」: a training run that went wrong (one point per step, a fixed rate; the loss comes down fast, then
 * jumps about near the bottom for the rest of its 20 epochs), and the three things to change: the batch size, the
 * learning rate, and whether the rate decays. Every step is the engine's (sgd.ts train → engineBatchStep). The goals
 * and the save button read one verdict (sgd.ts judge), from the run's real numbers.
 */

export const CHALLENGE_ID = "fit/sgd:rescue"

const BATCH_OPTIONS = BATCH_SIZES.map((b) => ({ value: String(b), label: b === 12 ? "12（全部）" : String(b) }))

const keyOf = (s: Omit<Settings, "seed">) => `${s.batch}|${s.lr}|${s.decay}`

/** How the rate is described: fixed, or where it starts and ends. */
export const rateText = (s: Pick<Settings, "lr" | "decay">) => (s.decay ? `${fLr(s.lr)} 逐步减到 ${fLr(s.lr * DECAY_TO)}` : `${fLr(s.lr)}，固定`)

/**
 * The plain-words state of a run. Exported for the tests. It says what the readings show; a reason is given only
 * where the readings carry it (a fixed rate past the full batch's line, steps too few for the budget, the last rate
 * of a decay), not for every curve of that shape.
 */
export function rescueNote(run: SgdRun, v: Verdict): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const s = run.settings
  const spe = run.stepsPerEpoch
  const fullFixed = s.batch === 12 && !s.decay
  if (v.state === "diverged")
    return {
      tone: "bad",
      text: `发散了：第 ${v.steps + 1} 步时损失超过 ${formatCount(DIVERGED_LOSS)}，不再往下算。${
        fullFixed
          ? `全批量、固定学习率，从起点 A 出发，超过 ${fLr(LANDSCAPE.threshold)}（上一节的界线）就会发散。`
          : s.decay
            ? `学习率从 ${fLr(s.lr)} 起步，开头太大。`
            : "批越小，一步的梯度越散，能稳住的学习率往往也越小。"
      }把学习率调小。`,
    }
  const range = `${fLoss(v.lastEpoch!.min)} 到 ${fLoss(v.lastEpoch!.max)}`
  if (v.state === "settled")
    return {
      tone: "good",
      text: `稳住了：最后一轮的 ${spe} 步，损失都在 ${range} 之间，低于 ${fLoss(BAR)}（最低是 ${fLoss(MIN_LOSS)}）。${s.decay ? "学习率越减越小，最后几步只挪一点点，就停在了谷底附近。" : ""}`,
    }
  const start = run.points[0].loss
  const peak = Math.max(...run.points.map((p) => p.loss))
  if (v.state === "climbing")
    return {
      tone: "bad",
      text: `损失在往上涨：最后一轮在 ${range} 之间，末尾几步一直在升。${
        fullFixed && s.lr > LANDSCAPE.threshold ? `学习率 ${fLr(s.lr)} 超过了全批量固定学习率的界线 ${fLr(LANDSCAPE.threshold)}。` : s.batch < 12 ? "批越小，一步的梯度越散，能稳住的学习率往往也越小。" : ""
      }把学习率调小。`,
    }
  if (v.state === "short")
    return {
      tone: "warn",
      text: `还没走到谷底：损失还在往下走，最后一轮在 ${range} 之间，没有都低于 ${fLoss(BAR)}。${
        s.batch >= 6 ? `批大小 ${s.batch}，一轮只走 ${spe} 步，${EPOCHS} 轮一共只有 ${v.steps} 步。` : peak > 2 * start ? `中途最高冲到 ${fLoss(peak)}（起点是 ${fLoss(start)}）。` : ""
      }`,
    }
  // bouncing
  if (s.batch < 12 && v.lastEpoch!.max > start)
    return {
      tone: "bad",
      text: `跳得比起点（${fLoss(start)}）还高：最后一轮的损失在 ${range} 之间。批越小，一步的梯度越散，学习率 ${fLr(s.lr)} 对批大小 ${s.batch} 太大了。把学习率调小。`,
    }
  return {
    tone: "warn",
    text: `来回跳：最后一轮的损失在 ${range} 之间，没有都低于 ${fLoss(BAR)}。${
      s.decay
        ? `逐步减小到最后是 ${fLr(s.lr * DECAY_TO)}，批大小 ${s.batch} 的步子还没小到停稳。`
        : s.batch < 12 && v.lastEpoch!.min < 0.1
          ? `学习率一直是 ${fLr(s.lr)}：这组数据上，到了谷底附近，每一小批的梯度都不是 0，步子停不下来。`
          : ""
    }`,
  }
}

/** The loss above its lowest value, on a log axis: the gap a run leaves, per epoch. */
const GAP_Y = { min: 1e-4, max: 10 }
const gapSeries = (run: SgdRun) =>
  run.points.map((p, k) => [k / run.stepsPerEpoch, Math.min(GAP_Y.max, Math.max(GAP_Y.min, p.loss - MIN_LOSS))] as const)

function GapCurve({ run, record }: { run: SgdRun; record: SgdRun }) {
  const v = judge(run)
  return (
    <Plot
      height={190}
      hover={false}
      ariaLabel={`损失比最低点高出多少，按轮画：${v.state === "diverged" ? `第 ${v.steps + 1} 步发散，曲线停在这里` : `最后 ${fLoss(v.final.loss - MIN_LOSS)}`}`}
      x={{ min: 0, max: EPOCHS, label: "轮", ticks: [0, 5, 10, 15, 20], format: (x) => String(x) }}
      y={{ min: GAP_Y.min, max: GAP_Y.max, log: true, label: "比最低点高出多少", ticks: [0.001, 0.01, 0.1, 1], format: (y) => String(y) }}
      series={[
        { points: gapSeries(record), color: "var(--faint-foreground)", width: 3, dashed: true, label: "出问题的那次" },
        { points: gapSeries(run), color: trace.loss, width: 1.5, label: "你这次" },
      ]}
      lines={[
        { y: BAR_GAP, label: "目标线", color: trace.good },
        ...(v.state === "diverged" ? [{ x: v.steps / run.stepsPerEpoch, label: "发散，停在这里", color: trace.error }] : []),
      ]}
    />
  )
}

export function RescueLab() {
  const [batch, setBatch] = React.useState<BatchSize>(RECORD.batch)
  const [lr, setLr] = React.useState(RECORD.lr)
  const [decay, setDecay] = React.useState(RECORD.decay)
  const [seed, setSeed] = React.useState(RECORD.seed)
  // the seeds each setting has passed with, this visit
  const [passed, setPassed] = React.useState<Record<string, number[]>>({})

  const settings: Settings = { batch, lr, decay, seed }
  const run = train(settings)
  const record = train(RECORD)
  const v = judge(run)
  const n = rescueNote(run, v)
  const key = keyOf(settings)

  React.useEffect(() => {
    if (!v.pass) return
    setPassed((p) => (p[key]?.includes(seed) ? p : { ...p, [key]: [...(p[key] ?? []), seed] }))
  }, [v.pass, key, seed])

  /** the controls back on the record's settings */
  const reset = () => {
    setBatch(RECORD.batch)
    setLr(RECORD.lr)
    setDecay(RECORD.decay)
    setSeed(RECORD.seed)
  }
  /** 「重来」 on the goals: the controls, and the count of orders a setting has passed with starts again too */
  const restart = () => {
    reset()
    setPassed({})
  }
  const seedsPassed = passed[key]?.length ?? 0
  const last = v.final
  const lastEpochText = v.lastEpoch ? `${fLoss(v.lastEpoch.min)}–${fLoss(v.lastEpoch.max)}` : "发散"

  const goals: Goal[] = [
    {
      id: "rescue",
      text: `${EPOCHS} 轮之内，让最后一轮的每一步，损失都低于 ${fLoss(BAR)}（最低是 ${fLoss(MIN_LOSS)}）`,
      met: v.pass,
      status: v.lastEpoch ? `最后一轮在 ${lastEpochText} 之间` : "发散了",
      hint: "先看曲线是哪一种：一步步往下降、在一条带子里跳，还是往上涨、冲出图去。在跳，就想想到了谷底附近，是什么在推它。",
    },
    {
      id: "again",
      text: "同一套设置（批大小、学习率、逐步减小的开关都不动），换一组随机顺序，也过第一关",
      met: seedsPassed >= 2,
      status: seedsPassed ? `这套设置已经在 ${seedsPassed} 组随机顺序上过关` : "这套设置还没过关",
      hint: "过了第一关以后，设置不动，点「换一组随机顺序」。只过一组，可能是碰巧。",
    },
  ]

  const summary = `w = ${f3(last.w)}，b = ${f3(last.b)}；损失 ${fLoss(last.loss)}（批大小 ${batch}，学习率 ${rateText(settings)}，${EPOCHS} 轮）`

  return (
    <>
      <Lab
        title="救回一次训练"
        hint="先看灰线那次出了什么问题，再改批大小、学习率、要不要逐步减小，把它救回来。"
        onReset={reset}
        actions={
          <Source
            kind="live"
            detail={`每一步都由课程引擎当场算：Linear 只对这一批的点做预测，mse 算这一批的损失，backward 求梯度，sgdStep 更新 w 和 b；每走一步再算一次全部 12 个点上的损失，画成曲线。每一轮开始时用带种子的随机数把 12 个点打乱，再按顺序分批。从起点 A 出发，${EPOCHS} 轮。`}
          />
        }
      >
        <LabStage>
          <div className="@container">
            <div className="grid gap-4 @[34rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              <figure className="m-0 min-w-0">
                <GapCurve run={run} record={record} />
                <figcaption className="mt-1 text-caption text-muted-foreground">
                  损失比最低点（{fLoss(MIN_LOSS)}）高出多少，对数刻度，高过 10 的画在顶边。灰色粗虚线：出问题的那次；橙色：你这次（起初两条重合）；绿色虚线：目标线，对应损失 {fLoss(BAR)}，也就是高出 {fLoss(BAR_GAP)}。
                </figcaption>
              </figure>
              <figure className="m-0 mx-auto w-full max-w-[260px] min-w-0">
                <ZoomMap path={run.points} stopped={run.diverged} recent={run.diverged ? 1 : run.stepsPerEpoch} label={`谷底附近的等高线和你这次走过的路，最后在 w = ${f3(last.w)}，b = ${f3(last.b)}`} />
                <figcaption className="mt-1 text-caption text-muted-foreground">
                  谷底附近放大：叉是最低点，绿色虚线圈（目标线）里损失低于 {fLoss(BAR)}，紫线是你这次走过的路。
                  {run.diverged ? `发散了：在第 ${v.steps + 1} 步停下，红方块是停下的地方，再往后冲出了这张图。` : "最后一轮画粗、带点。"}
                </figcaption>
              </figure>
            </div>
          </div>
        </LabStage>
        <LabControls columns={2}>
          <ControlField label="批大小" className="col-span-full">
            <Segmented aria-label="批大小" size="sm" value={String(batch)} onValueChange={(x) => setBatch(Number(x) as BatchSize)} options={BATCH_OPTIONS} />
          </ControlField>
          <SliderField label="学习率" value={lr} onChange={setLr} min={LR_RANGE.min} max={LR_RANGE.max} log format={fLr} color={trace.fourth} />
          <SwitchField label="学习率逐步减小" checked={decay} onChange={setDecay} hint={`从选的值开始，每一步减一点，最后一步减到它的 ${Math.round(DECAY_TO * 100)}%`} />
          <ControlField label={`随机顺序：第 ${seed} 组`} className="col-span-full">
            <Button size="sm" variant="secondary" onClick={() => setSeed((x) => x + 1)}>
              换一组随机顺序
            </Button>
          </ControlField>
        </LabControls>
        <LabReadouts>
          <Readout label="一共走了" value={`${v.steps} 步`} sub={run.diverged ? `预算 ${EPOCHS} 轮，发散，在第 ${v.steps + 1} 步停下` : `${EPOCHS} 轮，每轮 ${run.stepsPerEpoch} 步`} />
          <Readout label="学习率" value={decay ? `${fLr(lr)} → ${fLr(lr * DECAY_TO)}` : fLr(lr)} color={trace.fourth} />
          <Readout label="最后一轮的损失" value={lastEpochText} color={trace.loss} />
          <Readout label="最后的损失" value={run.diverged ? "发散" : fLoss(last.loss)} color={trace.loss} />
          <Readout label="w" value={run.diverged ? "发散" : f3(last.w)} color={trace.weights} />
          <Readout label="b" value={run.diverged ? "发散" : f3(last.b)} color={trace.weights} />
        </LabReadouts>
        <LabNote tone={n.tone}>{n.text}</LabNote>
        <Challenge id={CHALLENGE_ID} onRestart={restart} goals={goals} />
      </Lab>
      <MyModelCard
        stage="line"
        ready={v.pass}
        summary={summary}
        state={{ w: last.w, b: last.b, loss: last.loss, batch, lr, decay, seed, epochs: EPOCHS }}
        need={`最后一轮每一步的损失都低于 ${fLoss(BAR)}，才能存`}
      />
    </>
  )
}
