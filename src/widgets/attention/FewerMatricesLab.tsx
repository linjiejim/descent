import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, trace } from "@/lab"
import { answerOf, runModel, targetIndex, tokensOf, type QkvWeights } from "./qkv-task"
import { STATS, THREE, TIED_KV, TIED_QKV, TRAINING } from "./qkv-weights"
import { AttentionBars, percent, scoreOnTests } from "./AttentionBars"
import { ExamplePicker, fmt, useExample } from "./qkv-shared"

/*
 * Experiment 3 of attention/qkv: not a broken model but models trained from the start with fewer matrices, same
 * width, same data, same steps, same seed. The weights were trained offline; every number here is computed live.
 */

type Model = "three" | "tiedKv" | "tiedQkv"

const MODELS: Record<Model, { label: string; weights: QkvWeights; params: number; says: string }> = {
  three: { label: "三套", weights: THREE, params: STATS.three.params, says: "查询、键、值各有一个矩阵。" },
  tiedKv: { label: "键和值共用", weights: TIED_KV, params: STATS.tiedKv.params, says: "键和值用同一个矩阵：同一个向量既要标明名字，又要带着数字。" },
  tiedQkv: { label: "三个共用", weights: TIED_QKV, params: STATS.tiedQkv.params, says: "查询、键、值是同一个向量。" },
}

const SCORES = {
  three: scoreOnTests(THREE),
  tiedKv: scoreOnTests(TIED_KV),
  tiedQkv: scoreOnTests(TIED_QKV),
}

export function FewerMatricesLab() {
  const state = useExample()
  const [model, setModel] = React.useState<Model>("tiedKv")
  const m = MODELS[model]
  const run = runModel(m.weights, state.ex)
  const s = SCORES[model]
  const good = s.unseen.accuracy > 0.95
  return (
    <Lab
      title="少给一两套矩阵，从头训练"
      hint="三个模型的宽度、数据、步数和种子都一样，只差矩阵的套数。"
      onReset={() => {
        state.reset()
        setModel("tiedKv")
      }}
      actions={
        <Source
          kind="live"
          detail={
            <>
              三个模型都用本课程的引擎离线训练（scripts/data/attention/train-qkv.ts，种子 {TRAINING.seed}，{TRAINING.steps} 步，d_model = {TRAINING.dModel}，d_k = {TRAINING.dk}），权重入库；这里的前向计算和正确率都在你的浏览器里现场算。
            </>
          }
        />
      }
    >
      <LabStage>
        <AttentionBars tokens={tokensOf(state.ex)} run={run} target={targetIndex(state.ex)} answer={answerOf(state.ex)} />
      </LabStage>
      <LabReadouts>
        <Readout label="没见过的行上的正确率" value={percent(s.unseen.accuracy)} color={good ? trace.good : trace.error} sub={`${s.unseen.n} 行`} />
        <Readout label="没见过的搭配上的正确率" value={percent(s.heldOutPairs.accuracy)} />
        <Readout label="对的条目平均拿到的权重" value={fmt(s.unseen.weightOnTarget)} color={trace.fourth} />
        <Readout label="参数" value={`${m.params} 个`} />
      </LabReadouts>
      <LabControls columns={2}>
        <ControlField label="模型" className="col-span-full">
          <Segmented aria-label="哪个模型" value={model} onValueChange={(v) => setModel(v as Model)} options={(Object.keys(MODELS) as Model[]).map((k) => ({ value: k, label: MODELS[k].label }))} />
        </ControlField>
        <ExamplePicker state={state} />
      </LabControls>
      <LabNote tone={good ? "good" : "bad"}>
        {m.says}
        {good
          ? `没见过的行对了 ${percent(s.unseen.accuracy)}，对的条目平均拿到 ${fmt(s.unseen.weightOnTarget)} 的权重。`
          : `同样训练 ${TRAINING.steps} 步，没见过的行只对了 ${percent(s.unseen.accuracy)}，训练时刻意不给的名字-数字搭配只对了 ${percent(s.heldOutPairs.accuracy)}。`}
      </LabNote>
    </Lab>
  )
}
