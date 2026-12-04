import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, ControlField, Segmented, SliderField, Source, trace } from "@/lab"
import { rng } from "@/engine"
import { answerOf, runModel, targetIndex, tokensOf, type QkvWeights } from "./qkv-task"
import { STATS, THREE, TRAINING } from "./qkv-weights"
import { AttentionBars, percent, scoreOnTests } from "./AttentionBars"
import { ExamplePicker, FIRST, fmt, useExample } from "./qkv-shared"
import { qkvStat } from "./QkvStat"

/*
 * Experiment 2 of attention/qkv: take the trained model's division of labour apart. Swap one of the three matrices
 * for another (or for a random one), and scale the scores, then see the question's weights, its answer and the
 * accuracy over the shipped test rows change. Nothing is retrained here; that is the next experiment.
 */

type Change = "none" | "v-is-k" | "random-q" | "one"

const CHANGES: { value: Change; label: string }[] = [
  { value: "none", label: "原样" },
  { value: "v-is-k", label: "值借键" },
  { value: "random-q", label: "随机查询" },
  { value: "one", label: "只留一套" },
]

/** A random query matrix with the same spread as the trained one (seeded: the same every time). */
const RANDOM_Q: number[][] = (() => {
  const all = THREE.Wq.flat()
  const std = Math.sqrt(all.reduce((s, x) => s + x * x, 0) / all.length)
  const r = rng(2017)
  return THREE.Wq.map((row) => row.map(() => r.normal(0, std)))
})()

const scaled = (W: number[][], c: number) => W.map((row) => row.map((x) => x * c))

function swapsFor(change: Change, c: number): Partial<Pick<QkvWeights, "Wq" | "Wk" | "Wv">> {
  const q = change === "random-q" ? RANDOM_Q : change === "one" ? THREE.Wk : THREE.Wq
  // scaling the query scales every score q·k by the same factor
  return {
    Wq: scaled(q, c),
    Wv: change === "v-is-k" || change === "one" ? THREE.Wk : THREE.Wv,
  }
}

const SQRT_DK = Math.sqrt(TRAINING.dk)
const OPENING = { ...FIRST, ask: 2 }

export function BreakItLab() {
  // the row the lab opens on: 问丙, which the 「值借键」 change gets wrong, as it does about nine rows in ten
  const state = useExample(OPENING)
  const [change, setChange] = React.useState<Change>("none")
  const [c, setC] = React.useState(1)
  const settings = React.useDeferredValue({ change, c })
  const swap = React.useMemo(() => swapsFor(change, c), [change, c])
  const run = runModel(THREE, state.ex, swap)
  const scores = React.useMemo(() => scoreOnTests(THREE, swapsFor(settings.change, settings.c)), [settings])
  const maxW = Math.max(...run.head.weights)

  const reset = () => {
    state.reset()
    setChange("none")
    setC(1)
  }

  const note = (() => {
    if (change === "v-is-k") return `值换成了键矩阵算出的向量：它主要随名字变，几乎不随数字变（改数字平均只动 ${qkvStat("keyDigitShift")}，换名字动 ${qkvStat("keyNameShift")}），读出层也没见过这种向量。权重照样落在对的条目上（${fmt(run.head.weights[targetIndex(state.ex)])}），没见过的行却只对 ${percent(scores.unseen.accuracy)}。${run.pred === answerOf(state.ex) ? "眼前这一行碰巧对了，换几个提问看看。" : ""}`
    if (change === "random-q") return `查询换成随机矩阵：打分和要问的名字对不上了，在没见过的行上，对的条目平均只拿到 ${fmt(scores.unseen.weightOnTarget)} 的权重。键和值都没动。`
    if (change === "one") return "只留一套：三个都用键的矩阵，查询、键、值成了同一个东西。没重新训练，这个模型当然不行；下一个实验看重新训练能不能救回来。"
    if (c < 0.3) return `打分缩小到 ${fmt(c)} 倍，softmax 的输入差别变小，权重摊平到各个位置（最大的只有 ${fmt(maxW)}），输出成了几个值的平均。`
    if (c > 3) return `打分放大到 ${fmt(c)} 倍，最大的那个权重几乎是 1（${fmt(maxW)}）：softmax 只看一个位置。`
    return "训练好的模型：查询找名字，键标明名字，值带着数字。"
  })()
  const bad = scores.unseen.accuracy < 0.9

  return (
    <Lab
      title="把分工拆坏"
      hint="换掉一套矩阵，或者调打分的倍数，看权重和答案怎么变。下面的正确率是在两组测试行上现场算的。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={
            <>
              同一个训练好的模型（scripts/data/attention/train-qkv.ts，种子 {TRAINING.seed}），这里没有重新训练，只在你的浏览器里换矩阵、现场算。随机矩阵用种子 2017 生成，和训练出的查询矩阵大小相当。测试行由训练脚本挑出，各 {STATS.three.unseen.n} 行。
            </>
          }
        />
      }
    >
      <LabStage>
        <AttentionBars tokens={tokensOf(state.ex)} run={run} target={targetIndex(state.ex)} answer={answerOf(state.ex)} />
      </LabStage>
      <LabReadouts>
        <Readout label="没见过的行上的正确率" value={percent(scores.unseen.accuracy)} color={bad ? trace.error : trace.good} sub={`${scores.unseen.n} 行`} />
        <Readout label="没见过的搭配上的正确率" value={percent(scores.heldOutPairs.accuracy)} sub="问的名字-数字搭配训练时从没出现" />
        <Readout label="对的条目平均拿到的权重" value={fmt(scores.unseen.weightOnTarget)} color={trace.fourth} />
      </LabReadouts>
      <LabControls columns={2}>
        <ControlField label="改动" className="col-span-full">
          <Segmented aria-label="改动哪套矩阵" value={change} onValueChange={(v) => setChange(v as Change)} options={CHANGES} />
        </ControlField>
        <SliderField
          label="打分的倍数"
          value={c}
          onChange={setC}
          min={0.05}
          max={20}
          log
          format={(v) => (Math.abs(v - SQRT_DK) < 0.03 ? `${fmt(v)} 倍（≈ 不除以 √${TRAINING.dk}）` : Math.abs(v - 1) < 0.02 ? "1 倍（训练时的设置）" : `${fmt(v)} 倍`)}
          color={trace.loss}
        />
        <ExamplePicker state={state} />
      </LabControls>
      <LabNote tone={bad ? "bad" : c < 0.3 || c > 3 ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
