import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace, type Goal } from "@/lab"
import { DecisionMap, LossChart } from "./DebugCharts"
import { fLoss, fLr, fPct } from "./debug-format"
import { CHANCE, DATA, DATA_RECIPE, LR_STEPS, RESCUE_GOAL, RESCUE_START, STEP_RANGE, TAIL, TRAIN_SIZES, WIDTHS, accuracy, deadNeurons, diagnose, probGrid, summarize, type Run, type Setup } from "./debugging"
import { useTrainedRun } from "./use-run"

/*
 * 「救一个网络」(养): the reader picks the learning rate, the width, the number of steps and of training points, trains
 * (live, in slices), reads the curves, and changes things until the validation loss at the last step is under
 * RESCUE_GOAL. The default setting trains too long and overfits. A run that gets there can be kept as the reader's 「我的模型」
 * (the card keeps that run's setting and scores, not its weights; it is in the lesson text, below this lab, and reads
 * this lab's last good run through onKeep).
 */

export const CHALLENGE_ID = "training/debugging:rescue"
export const MAP_N = 40

export interface Knobs {
  lr: number
  width: number
  steps: number
  trainN: number
}

export const START_KNOBS: Knobs = { lr: RESCUE_START.lr, width: RESCUE_START.width, steps: RESCUE_START.steps, trainN: DATA_RECIPE.train }

export const toSetup = (k: Knobs): Setup => ({ lr: k.lr, width: k.width, steps: k.steps, trainN: k.trainN })

/** How many of the four knobs differ from the starting setting. */
export function changedKnobs(k: Knobs): number {
  return (Object.keys(START_KNOBS) as (keyof Knobs)[]).filter((key) => k[key] !== START_KNOBS[key]).length
}

/** What a kept network is, in words and numbers: the card's summary line. */
export function keptSummary(k: Knobs, run: Run): string {
  const s = summarize(run)
  return `每个隐藏层 ${k.width} 个神经元，学习率 ${fLr(k.lr)}，${k.steps} 步，${k.trainN} 个训练点；验证损失 ${fLoss(s.valEnd)}，验证准确率 ${fPct(s.valAcc)}`
}

/** The small network's numbers a later lesson may start from. */
export function keptState(k: Knobs, run: Run) {
  const s = summarize(run)
  return { ...k, valLoss: Number(s.valEnd.toFixed(4)), valAcc: s.valAcc, trainLoss: Number(s.trainEnd.toFixed(4)) }
}

/** What the note says about a finished run, in the lesson's words: the evidence it matched, then something to try. Exported for the tests. */
export function rescueNote(run: Run): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const s = summarize(run)
  const v = diagnose(run)
  const n = run.train.length
  const tailSteps = Math.min(n - 1, TAIL)
  const tail = run.train[n - 1 - tailSteps] - s.trainEnd
  if (v === "diverged") return { tone: "bad", text: `发散了：训练损失到第 ${n - 1} 步变成了不是数的值。先试把学习率调小。` }
  switch (v) {
    case "ok":
      return { tone: "good", text: `这一次训得好：最后一步验证损失 ${fLoss(s.valEnd)}，在 ${fLoss(RESCUE_GOAL)} 以下，验证准确率 ${fPct(s.valAcc)}。` }
    case "lrHigh": {
      const spike = s.trainMaxStep <= 20 && s.trainMax > s.trainStart + 0.1
      if (spike) return { tone: "bad", text: `像学习率太大：训练损失第 ${s.trainMaxStep} 步蹿到 ${fLoss(s.trainMax)}（第 0 步是 ${fLoss(s.trainStart)}），最后是 ${fLoss(s.trainEnd)}。先试把学习率往小拖。` }
      return { tone: "warn", text: `训练损失最后是 ${fLoss(s.trainEnd)}，还在瞎猜（${fLoss(CHANCE)}）附近。先试只改步数，多训一会儿再看。` }
    }
    case "overfit":
      return { tone: "warn", text: `像过拟合：验证损失第 ${s.valMinStep} 步最低（${fLoss(s.valMin)}），最后回升到 ${fLoss(s.valEnd)}，训练损失是 ${fLoss(s.trainEnd)}。先试少训几步，或者加训练点。` }
    case "data":
      return { tone: "warn", text: `验证损失最低是 ${fLoss(s.valMin)}，${s.valMin < CHANCE ? `只比瞎猜（${fLoss(CHANCE)}）低了 ${fLoss(CHANCE - s.valMin)}` : `没有低于瞎猜（${fLoss(CHANCE)}）`}，训练损失却降到了 ${fLoss(s.trainEnd)}。值得查查数据和标签；训练点太少也会出现这种形状。` }
    case "small":
      return { tone: "warn", text: `像欠拟合：训练损失最后 ${fLoss(s.trainEnd)}，验证损失 ${fLoss(s.valEnd)}，最后 ${tailSteps} 步训练损失的降幅是 ${fLoss(tail)}。先试加神经元。` }
    case "lrLow":
      return { tone: "warn", text: `像学习率太小，或者训得太短：训练损失最后 ${fLoss(s.trainEnd)}，最后 ${tailSteps} 步还降了 ${fLoss(tail)}。先试多训几步，或者把学习率往大拖。` }
    default:
      return { tone: "warn", text: `这一组没达标：最后一步验证损失 ${fLoss(s.valEnd)}，目标是 ${fLoss(RESCUE_GOAL)} 以下。看哪条线先偏离，从默认设置只改一项再试。` }
  }
}

export function DebugRescueLab({ onKeep }: { onKeep?: (kept: { ready: boolean; summary: string; state: unknown } | null) => void }) {
  const [knobs, setKnobs] = React.useState<Knobs>(START_KNOBS)
  const [trained, setTrained] = React.useState<Knobs | null>(null)
  const [before, setBefore] = React.useState<{ run: Run } | null>(null)
  const t = useTrainedRun()
  const run = t.run
  const done = !!run?.done

  const train = () => {
    if (run?.done) setBefore({ run })
    setTrained(knobs)
    t.start(toSetup(knobs))
  }
  const reset = () => {
    setKnobs(START_KNOBS)
    setTrained(null)
    setBefore(null)
    t.clear()
  }
  const set = (patch: Partial<Knobs>) => setKnobs((k) => ({ ...k, ...patch }))

  const s = run && run.train.length ? summarize(run) : null
  const good = done && s !== null && s.valEnd < RESCUE_GOAL
  const grid = React.useMemo(() => (done ? probGrid(run!.net, MAP_N) : null), [done, run])
  const dead = done && trained ? deadNeurons(run!.net, DATA.train.points.slice(0, trained.trainN)) : null
  const same = trained !== null && JSON.stringify(trained) === JSON.stringify(knobs)

  React.useEffect(() => {
    if (!onKeep) return
    onKeep(good && trained ? { ready: true, summary: keptSummary(trained, run!), state: keptState(trained, run!) } : null)
  }, [good, trained, run, onKeep])

  const goals: Goal[] = [
    {
      id: "under",
      text: `让最后一步的验证损失低于 ${fLoss(RESCUE_GOAL)}`,
      met: good,
      status: s ? `这一次是 ${fLoss(s.valEnd)}` : "还没训练",
      hint: "默认设置训得太久：看验证损失在第几步最低，再想想少训几步、小一点的学习率、更窄的网络，哪个值得先试。步数是 50 一档，没有 170，最近的是 150 和 200。",
    },
    {
      id: "one",
      text: "只改一项就做到：和默认设置比，四个旋钮里只有一个不同",
      met: good && trained !== null && changedKnobs(trained) === 1,
      status: trained ? `现在有 ${changedKnobs(trained)} 个旋钮和默认设置不同` : "还没训练",
      hint: "点「回到默认设置」，只拖一个旋钮再训练。",
    },
  ]

  return (
    <Lab title="救一个网络" hint="默认设置训得太久，会过拟合。选好四个旋钮，训练，读曲线，让最后一步的验证损失低于 0.1。" onReset={reset} actions={<Source kind="live" detail="网络由课程引擎在你的浏览器里当场训练：2 → 隐藏层 n 个 → 隐藏层 n 个 → 2，Adam，交叉熵，每步用全部训练点；数据是同一份 600 个点的双螺旋（在前 400 个点里取训练点，后 200 个不参与更新网络，只用来算验证损失），种子固定。" />}>
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-[3fr_2fr]">
            <figure className="m-0 min-w-0">
              <LossChart run={run} before={before?.run ?? null} steps={Math.max(trained?.steps ?? knobs.steps, before?.run.setup.steps ?? 0)} label="这一次训练的损失曲线" />
              <figcaption className="mt-1 text-caption text-muted-foreground">实线训练损失，虚线验证损失；水平虚线是瞎猜 {fLoss(CHANCE)}{before ? "；灰线是上一次（横轴取两次里较长的）" : ""}</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              {grid ? <DecisionMap grid={grid} n={MAP_N} label="验证点和网络的分界线（线上网络给两类各一半）" /> : <div className="grid aspect-square place-items-center text-caption text-muted-foreground">{run ? "训练中…" : "训练完才画"}</div>}
              <figcaption className="mt-1 text-caption text-muted-foreground">圆点是 200 个验证点，底色是网络给的类；分界线上，网络给两类各 50%，线两边偏向各自的类</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="学习率" value={LR_STEPS.indexOf(knobs.lr as (typeof LR_STEPS)[number])} onChange={(i) => set({ lr: LR_STEPS[Math.round(i)] })} min={0} max={LR_STEPS.length - 1} step={1} format={(i) => fLr(LR_STEPS[Math.round(i)])} color={trace.fourth} />
        <SliderField label="训练步数" value={knobs.steps} onChange={(v) => set({ steps: v })} min={STEP_RANGE.min} max={STEP_RANGE.max} step={STEP_RANGE.step} format={(v) => `${v} 步`} />
        <ControlField label="每个隐藏层的神经元">
          <Segmented aria-label="每个隐藏层的神经元" size="sm" value={String(knobs.width)} onValueChange={(v) => set({ width: Number(v) })} options={WIDTHS.map((w) => ({ value: String(w), label: String(w) }))} />
        </ControlField>
        <ControlField label="训练点数">
          <Segmented aria-label="训练点数" size="sm" value={String(knobs.trainN)} onValueChange={(v) => set({ trainN: Number(v) })} options={TRAIN_SIZES.map((n) => ({ value: String(n), label: String(n) }))} />
        </ControlField>
        <ControlField label="训练" className="col-span-full">
          <Button size="sm" variant="primary" onClick={train} disabled={!!run && !run.done}>
            训练
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setKnobs(START_KNOBS)}>
            回到默认设置
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="步数" value={run ? run.train.length - 1 : 0} sub={trained ? `共 ${trained.steps}` : undefined} />
        <Readout label="训练损失" value={run && run.train.length ? fLoss(run.train[run.train.length - 1]) : "—"} color={trace.loss} />
        <Readout label="验证损失" value={run && run.val.length ? fLoss(run.val[run.val.length - 1]) : "—"} color={trace.second} sub={s ? `最低 ${fLoss(s.valMin)}，第 ${s.valMinStep} 步` : undefined} />
        <Readout label="验证准确率" value={done ? fPct(accuracy(run!.net, DATA.val)) : "—"} />
        <Readout label="对训练点全输出 0 的神经元" value={dead ? `${dead[0]} / ${dead[1]}` : "—"} sub="训练结束时，第一层 / 第二层" />
      </LabReadouts>
      {!run && <LabNote>现在选的：学习率 {fLr(knobs.lr)}，每个隐藏层 {knobs.width} 个神经元，{knobs.steps} 步，{knobs.trainN} 个训练点（默认设置是 {fLr(RESCUE_START.lr)}、{RESCUE_START.width}、{RESCUE_START.steps} 步、{DATA_RECIPE.train} 个点）。点「训练」。</LabNote>}
      {run && !done && <LabNote>训练中：{run.train.length - 1} / {trained?.steps} 步。</LabNote>}
      {done && !same && <LabNote>旋钮改过了，还没按这一组训练：学习率 {fLr(knobs.lr)}，每个隐藏层 {knobs.width} 个，{knobs.steps} 步，{knobs.trainN} 个训练点。</LabNote>}
      {done && same && <LabNote tone={rescueNote(run!).tone}>{rescueNote(run!).text}</LabNote>}
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
