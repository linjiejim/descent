import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Source } from "@/lab"
import { TreePlane } from "./TreePlane"
import { BOOST, DATA_RECIPE, FOREST, MAX_DEPTH, cleanShare, testSet, trainSet } from "./trees"
import { accuracyOf, boostCurve, forestCurve, leavesAt, treeCurve, type ModelKind, type Setting } from "./trees-lab"
import { TEST_C, TRAIN_C, fAcc } from "./trees-format"

/*
 * 「一棵树，还是一片森林」: pick one tree, a random forest or gradient boosting, how deep every tree is read and how
 * many trees there are; the plane shows what the model says everywhere, the readouts its accuracy on the 240
 * training points and on 2000 test points it never saw, and the curve below how both move with depth (one tree) or
 * with the number of trees (an ensemble). Every model is trained here, in the browser.
 */

export const MODEL_NAME: Record<ModelKind, string> = { tree: "一棵树", forest: "随机森林", boost: "梯度提升" }
const MODEL_OPTIONS = (["tree", "forest", "boost"] as const).map((m) => ({ value: m, label: MODEL_NAME[m] }))
export const ENSEMBLE_DEFAULT: Setting = { model: "tree", depth: 3, count: 20 }
export const COUNT_MAX = FOREST.maxTrees
export const COUNT_TICKS = [1, 2, 5, 10, 20, 50, 100, 200]

/** The best the test set allows: the share of its labels the random flips left alone. */
export const CEILING = cleanShare(testSet())

/** The plain-words state under the experiment. Exported for the tests. */
export function ensembleNote(s: Setting): { tone: "neutral" | "good" | "warn"; text: string } {
  const train = accuracyOf(s, "train")
  const test = accuracyOf(s, "test")
  const both = `训练集上对 ${fAcc(train)}，测试集上对 ${fAcc(test)}。`
  if (s.model === "tree") {
    const leaves = leavesAt(s.depth)
    if (s.depth <= 2) return { tone: "neutral", text: `深度 ${s.depth}，只有 ${leaves} 片叶子：切不出中间那条竖带和右边那一块。${both}` }
    if (train - test >= 0.1)
      return {
        tone: "warn",
        text: `深度 ${s.depth}，${leaves} 片叶子。${both}多出来的小格子贴的是训练点，${train >= 1 ? "连随机翻过类别的那些点也对上了，" : ""}换到没见过的点上就不灵了。`,
      }
    return { tone: "neutral", text: `深度 ${s.depth}，${leaves} 片叶子。${both}` }
  }
  if (s.model === "forest") {
    if (s.count === 1) return { tone: "neutral", text: `只有 1 棵树：它只用了一份重抽的数据，每一刀又只能用随机挑的一个特征，比单独长的一棵树还差。${both}` }
    if (s.depth <= 2) return { tone: "neutral", text: `${s.count} 棵树投票，每棵只问 ${s.depth} 层，每一刀又只能用随机挑的一个特征：每棵都切不准，投票也补不回来。${both}` }
    const one = accuracyOf({ model: "tree", depth: s.depth, count: 1 }, "test")
    return { tone: test - one >= 0.02 ? "good" : "neutral", text: `${s.count} 棵树投票，每棵问到深度 ${s.depth}。${both}同样深度的一棵树，测试集上对 ${fAcc(one)}。` }
  }
  if (train - test >= 0.1)
    return { tone: "warn", text: `${s.count} 棵深度 ${s.depth} 的树，一棵接一棵补。${both}后加的树在补训练集上还没对上的点，${train >= 1 ? "连随机翻过类别的那些也补上了，" : ""}测试集上反而变差。` }
  return { tone: "neutral", text: `${s.count} 棵深度 ${s.depth} 的树，一棵接一棵补，每棵的结果乘 ${BOOST.learningRate} 再加上去。${both}` }
}

function Curves({ s }: { s: Setting }) {
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const y = { min: 0.5, max: 1, ticks: [0.5, 0.6, 0.7, 0.8, 0.9, 1], format: pct, label: "准确率" }
  const ceiling = { y: CEILING, label: `规则本身 ${fAcc(CEILING)}` }
  if (s.model === "tree") {
    const tr = treeCurve("train")
    const te = treeCurve("test")
    const pts = (c: number[]) => c.map((v, i) => [i + 1, v] as const)
    return (
      <Plot
        x={{ min: 1, max: MAX_DEPTH, ticks: [1, 4, 8, 12, 16], label: "深度" }}
        y={y}
        series={[
          { label: "训练集", color: TRAIN_C, points: pts(tr) },
          { label: "测试集", color: TEST_C, points: pts(te) },
        ]}
        markers={[
          { x: s.depth, y: tr[s.depth - 1], color: TRAIN_C },
          { x: s.depth, y: te[s.depth - 1], color: TEST_C },
        ]}
        lines={[ceiling]}
        height={170}
        ariaLabel="一棵树的训练准确率和测试准确率随深度变化"
      />
    )
  }
  const curve = s.model === "forest" ? forestCurve : boostCurve
  const tr = curve("train", s.depth)
  const te = curve("test", s.depth)
  const pts = (c: number[]) => c.map((v, i) => [i + 1, v] as const)
  return (
    <Plot
      x={{ min: 1, max: COUNT_MAX, log: true, ticks: COUNT_TICKS, label: "树的棵数" }}
      y={y}
      series={[
        { label: "训练集", color: TRAIN_C, points: pts(tr) },
        { label: "测试集", color: TEST_C, points: pts(te) },
      ]}
      markers={[
        { x: s.count, y: tr[s.count - 1], color: TRAIN_C },
        { x: s.count, y: te[s.count - 1], color: TEST_C },
      ]}
      lines={[ceiling]}
      height={170}
      ariaLabel={`${MODEL_NAME[s.model]}的训练准确率和测试准确率随树的棵数变化（每棵深度 ${s.depth}）`}
    />
  )
}

export function EnsembleLab() {
  const [model, setModel] = React.useState<ModelKind>(ENSEMBLE_DEFAULT.model)
  const [depth, setDepth] = React.useState(ENSEMBLE_DEFAULT.depth)
  const [count, setCount] = React.useState(ENSEMBLE_DEFAULT.count)
  const s: Setting = React.useMemo(() => ({ model, depth, count }), [model, depth, count])
  const reset = () => {
    setModel(ENSEMBLE_DEFAULT.model)
    setDepth(ENSEMBLE_DEFAULT.depth)
    setCount(ENSEMBLE_DEFAULT.count)
  }
  const train = accuracyOf(s, "train")
  const test = accuracyOf(s, "test")
  const note = ensembleNote(s)
  return (
    <Lab
      title="一棵树，还是一片森林"
      hint="选一种模型，拖深度和树的棵数，看训练集和测试集上的准确率什么时候分开。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`数据和模型都由你的浏览器当场算。数据用固定的随机种子生成：${DATA_RECIPE.nTrain} 个训练点、${DATA_RECIPE.nTest} 个测试点，均匀撒在一个圆里；类别由两个横平竖直的矩形决定，再把一成的类别随机翻过来。每棵树都按「挑让两边最纯的一刀」长出来。随机森林 ${FOREST.maxTrees} 棵，每棵用一份有放回重抽的训练数据，每一刀只从随机挑的 1 个特征里选，投票决定类别。梯度提升把类别当成 0 和 1，用均方误差，每棵树的结果乘学习率 ${BOOST.learningRate} 再加上去，加起来不小于 0.5 就判成类别 1。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2 @[34rem]:items-center">
            <figure className="m-0 min-w-0">
              <TreePlane setting={s} points={trainSet()} label={`${MODEL_NAME[model]}在平面上各处判成哪一类，和 ${DATA_RECIPE.nTrain} 个训练点`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {model === "tree"
                  ? "每一块是一片叶子，颜色是它判成的类别，越深越纯；线是树切的刀"
                  : model === "forest"
                    ? "颜色是投票的结果：越深，票越一边倒"
                    : "颜色是加起来的结果：越深，离 0.5 越远"}
                ；圆点是类别 0，三角是类别 1
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Curves s={s} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                {model === "tree" ? "横轴是深度" : `横轴是树的棵数，每棵深度 ${depth}`}；虚线是按规则本身去判的准确率：翻过的类别和位置无关，学不到
              </figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="模型" className="col-span-full">
          <Segmented aria-label="模型" size="sm" value={model} onValueChange={setModel} options={MODEL_OPTIONS} />
        </ControlField>
        <SliderField label="深度" value={depth} onChange={(v) => setDepth(Math.round(v))} min={1} max={MAX_DEPTH} step={1} format={(v) => `${Math.round(v)} 层`} />
        <SliderField
          label={model === "tree" ? "树的棵数（一棵树时不用）" : "树的棵数"}
          value={count}
          onChange={(v) => setCount(Math.max(1, Math.min(COUNT_MAX, Math.round(v))))}
          min={1}
          max={COUNT_MAX}
          log
          format={(v) => `${Math.round(v)} 棵`}
          disabled={model === "tree"}
        />
      </LabControls>
      <LabReadouts>
        <Readout label="训练准确率" value={fAcc(train)} color={TRAIN_C} sub={`${DATA_RECIPE.nTrain} 个训练点上`} />
        <Readout label="测试准确率" value={fAcc(test)} color={TEST_C} sub={`${DATA_RECIPE.nTest} 个没见过的点上`} />
        {model === "tree" ? <Readout label="叶子" value={`${leavesAt(depth)} 片`} /> : <Readout label="树" value={`${count} 棵`} />}
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
