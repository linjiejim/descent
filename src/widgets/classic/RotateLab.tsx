import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source } from "@/lab"
import { TreePlane } from "./TreePlane"
import { DATA_RECIPE, FOREST, MAX_DEPTH } from "./trees"
import { accuracyOf, leavesAt, pointsOf, pureDepth, type Setting } from "./trees-lab"
import { TEST_C, fAcc } from "./trees-format"

/*
 * 「把数据转一个角度」: the same training and test points, turned about the centre by 0–45°: every distance and every
 * label stays, only the directions change. The models are retrained on the turned data, here in the browser; the
 * readouts set their test accuracy against the same model on the unturned data.
 */

export const ANGLE = { min: 0, max: 45, step: 5 } as const
type RotModel = "tree" | "forest"
const OPTIONS = [
  { value: "tree" as const, label: "一棵树" },
  { value: "forest" as const, label: `随机森林（${FOREST.maxTrees} 棵）` },
]
export const ROTATE_DEFAULT = { model: "forest" as RotModel, depth: MAX_DEPTH, deg: 0 }

const settingOf = (model: RotModel, depth: number, deg: number): Setting => ({ model, depth, count: FOREST.maxTrees, deg })

/** The plain-words state under the experiment. Exported for the tests. */
export function rotateNote(model: RotModel, depth: number, deg: number): { tone: "neutral" | "warn"; text: string } {
  const now = accuracyOf(settingOf(model, depth, deg), "test")
  const before = accuracyOf(settingOf(model, depth, 0), "test")
  const who = model === "tree" ? `深度 ${depth} 的一棵树` : `${FOREST.maxTrees} 棵深度 ${depth} 的树投票`
  if (deg === 0) return { tone: "neutral", text: `没转：两个矩形的边都和坐标轴平行，每一刀都能顺着边切。${who}，测试集上对 ${fAcc(now)}。` }
  const pure = pureDepth(deg)
  const leaves = model === "tree" ? `把深度继续往上拖时，最浅要到深度 ${pure}（${leavesAt(MAX_DEPTH, deg)} 片叶子）才让训练点全对；没转时是深度 ${pureDepth(0)}、${leavesAt(MAX_DEPTH, 0)} 片。` : ""
  const diff = now - before
  return {
    tone: diff <= -0.02 ? "warn" : "neutral",
    text: `转了 ${deg}°：点和点的距离、每个点的类别都没变，变的只是方向。矩形的边斜了，刀还是只能横着或竖着切，只好切成台阶去贴。${who}，测试集上从 ${fAcc(before)} 变成 ${fAcc(now)}。${leaves}`,
  }
}

export function RotateLab() {
  const [model, setModel] = React.useState<RotModel>(ROTATE_DEFAULT.model)
  const [depth, setDepth] = React.useState(ROTATE_DEFAULT.depth)
  const [deg, setDeg] = React.useState(ROTATE_DEFAULT.deg)
  const s = React.useMemo(() => settingOf(model, depth, deg), [model, depth, deg])
  const reset = () => {
    setModel(ROTATE_DEFAULT.model)
    setDepth(ROTATE_DEFAULT.depth)
    setDeg(ROTATE_DEFAULT.deg)
  }
  const now = accuracyOf(s, "test")
  const before = accuracyOf(settingOf(model, depth, 0), "test")
  const note = rotateNote(model, depth, deg)
  return (
    <Lab
      title="把数据转一个角度"
      hint="拖「转的角度」，把整份数据绕圆心转过去，比较「测试准确率」和「没转时」：同样的模型和深度，在测试集上能对多少。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`和上一个实验同一份数据（${DATA_RECIPE.nTrain} 个训练点、${DATA_RECIPE.nTest} 个测试点），每个点绕圆心转同一个角度，类别不变。每换一个角度，模型都在转过的训练数据上由你的浏览器重新训练，再在转过的测试点上算准确率。`}
        />
      }
    >
      <LabStage>
        <div className="mx-auto max-w-sm">
          <TreePlane setting={s} points={pointsOf("train", deg)} label={`转了 ${deg}° 的训练点，和${model === "tree" ? "一棵树" : "随机森林"}在各处判成哪一类`} />
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="模型" className="col-span-full">
          <Segmented aria-label="模型" size="sm" value={model} onValueChange={setModel} options={OPTIONS} />
        </ControlField>
        <SliderField
          label="转的角度"
          value={deg}
          onChange={(v) => setDeg(Math.round(v / ANGLE.step) * ANGLE.step)}
          min={ANGLE.min}
          max={ANGLE.max}
          step={ANGLE.step}
          format={(v) => `${Math.round(v)}°`}
        />
        <SliderField label="深度" value={depth} onChange={(v) => setDepth(Math.round(v))} min={1} max={MAX_DEPTH} step={1} format={(v) => `${Math.round(v)} 层`} />
      </LabControls>
      <LabReadouts>
        <Readout label="测试准确率" value={fAcc(now)} color={TEST_C} sub={`转了 ${deg}°`} />
        <Readout label="没转时" value={fAcc(before)} sub="同样的模型和深度" />
        {model === "tree" && <Readout label="叶子" value={`${leavesAt(depth, deg)} 片`} />}
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
