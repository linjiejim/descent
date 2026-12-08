import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source } from "@/lab"
import { DATASETS, DATASET_ORDER, DATA_RECIPE, FEATURE_SETS, FRAMES, LAB_FEATURES, TRAIN, classifier, fitOf, picture, type DatasetId, type FeatureSetId } from "./boundary"
import { BoundaryPlot, ClassLegend, linesPath } from "./BoundaryPlot"
import { f2, fLoss, pct } from "./boundary-format"

/*
 * 「加特征，弯直线」: three data sets, three feature sets, nine classifiers trained with the course's engine (the same
 * model each time: two scores, each a weighted sum of the features plus a constant; softmax; cross-entropy). The
 * picture is the trained boundary on the data, the plane shaded by the class the model would give each spot, the
 * misclassified points ringed. What the reader changes is only which numbers the model is given.
 */

export const LAB_TITLE = "加特征，弯直线"

export const START = { data: "circles" as DatasetId, features: "linear" as FeatureSetId }

/** The plain-words state for one data set and one feature set. Exported for the tests. */
export function featureNote(d: DatasetId, f: FeatureSetId): { tone: "neutral" | "good" | "warn"; text: string } {
  const fit = fitOf(classifier(d, f))
  const lin = fitOf(classifier(d, "linear"))
  const quad = fitOf(classifier(d, "quad"))
  const all = fit.right === fit.n
  const left = fit.n - fit.right
  if (f === "linear") {
    if (d === "circles") return { tone: "warn", text: `边界是一条直线。内圈被外环围在中间，直线放在哪都切不开：这一次分对 ${pct(fit.accuracy)}，和每点随机二选一的平均成绩（50%）差不多。` }
    if (d === "moons") return { tone: "neutral", text: `边界是一条直线，分对 ${pct(fit.accuracy)}。两个月牙的尖各伸进对方那一边，一条直线切不干净。` }
    return { tone: "warn", text: `边界是一条直线，分对 ${pct(fit.accuracy)}，和每点随机二选一的平均成绩（50%）差不多：直线两边都是两种点绕在一起。` }
  }
  if (f === "quad") {
    if (all) return { tone: "good", text: `加上二次项，边界弯成了一个圈，${fit.n} 个点全分对（只有 x₁、x₂ 时是 ${pct(lin.accuracy)}）。` }
    const drop = fit.accuracy < lin.accuracy ? `反而低了。交叉熵却从 ${fLoss(lin.loss)} 降到 ${fLoss(fit.loss)}：训练压低的是交叉熵，不是分错的个数。` : "几乎没变。"
    return { tone: "neutral", text: `边界弯了，分对的比例 ${pct(lin.accuracy)} → ${pct(fit.accuracy)}，${drop}这一次训练，加二次项没有让分对的比例上去。` }
  }
  // cubic
  if (all && quad.right === quad.n) return { tone: "good", text: `还是全分对。这份数据用二次项就够了，多出来的 ${FEATURE_SETS.cubic.names.length - FEATURE_SETS.quad.names.length} 个三次项没有让分对的点变多。` }
  if (fit.accuracy > 0.98) return { tone: "good", text: `加上三次项，图里这条边界更贴住数据，分对 ${pct(fit.accuracy)}，只剩 ${left} 个分错（只加二次项时是 ${pct(quad.accuracy)}）。` }
  return { tone: "neutral", text: `加上三次项，边界可选的形状更多，这一次分对 ${pct(fit.accuracy)}（只加二次项时是 ${pct(quad.accuracy)}），还有 ${left} 个分错。` }
}

/** The model as a formula: score difference = Σ weight · feature + constant, with the trained numbers. */
export function formulaText(d: DatasetId, f: FeatureSetId): string {
  const m = classifier(d, f)
  const names = FEATURE_SETS[f].names
  const terms = m.w.map((w, j) => `${j === 0 ? (w < 0 ? "−" : "") : w < 0 ? " − " : " + "}${f2(Math.abs(w))}·${names[j]}`)
  return `${terms.join("")}${m.c < 0 ? " − " : " + "}${f2(Math.abs(m.c))}`
}

const DATA_OPTIONS = DATASET_ORDER.map((d) => ({ value: d, label: DATASETS[d].name }))
const FEATURE_OPTIONS = LAB_FEATURES.map((f) => ({ value: f, label: FEATURE_SETS[f].label }))

export function FeatureLab() {
  const [d, setD] = React.useState<DatasetId>(START.data)
  const [f, setF] = React.useState<FeatureSetId>(START.features)
  const m = classifier(d, f)
  const fit = fitOf(m)
  const pic = picture(m)
  const note = featureNote(d, f)
  const reset = () => {
    setD(START.data)
    setF(START.features)
  }
  const names = FEATURE_SETS[f].names
  return (
    <Lab
      title={LAB_TITLE}
      hint="换一份数据、换一组特征，看训练出来的边界弯成什么样、分对多少。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`边界、着色、分对的个数和交叉熵由你的浏览器按训练好的权重当场算。权重由 scripts/data/generalize/train-boundary.ts 用本课程的引擎训练：每一类的分数是特征的加权和加一个常数（Linear），softmax 加交叉熵，AdamW，学习率 ${TRAIN.lr}，全部 ${DATA_RECIPE.n} 个点一起算，${TRAIN.steps} 步，初始化种子 ${TRAIN.initSeed}。三份数据由引擎的 circles、moons、spirals 生成器用种子 ${DATA_RECIPE.seed} 生成，每份 ${DATA_RECIPE.n} 个点，两类各一半。分对的比例算的是训练用的这 ${DATA_RECIPE.n} 个点。`}
        />
      }
    >
      <LabStage>
        <figure className="m-0 mx-auto max-w-[34rem]">
          <BoundaryPlot
            data={d}
            frame={FRAMES[d]}
            cells={pic.cells}
            boundary={linesPath(pic.boundary, FRAMES[d])}
            wrong={fit.wrong}
            label={`${DATASETS[d].name}，特征 ${names.join("、")}：训练出来的边界，分对 ${fit.right} 个`}
          />
          <figcaption className="mt-1 text-caption text-muted-foreground">
            <ClassLegend data={d} />
            <span className="mt-1 block">底色是模型在每个位置会判成的那一类，实线是决策边界。</span>
            <span className="mt-1 block">
              两类分数之差 ≈ <span className="tabular">{formulaText(d, f)}</span>。实际分数差大于 0 时，判成「{DATASETS[d].classes[1]}」。图和读数用原始系数，这里的两位小数只供参考。
            </span>
          </figcaption>
        </figure>
      </LabStage>
      <LabControls columns={1}>
        <ControlField label="数据">
          <Segmented aria-label="数据" size="sm" value={d} onValueChange={setD} options={DATA_OPTIONS} />
        </ControlField>
        <ControlField label="特征">
          <Segmented aria-label="特征" size="sm" value={f} onValueChange={setF} options={FEATURE_OPTIONS} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="特征个数" value={String(names.length)} />
        <Readout label="分对（200 个训练点）" value={`${fit.right} / ${fit.n}`} />
        <Readout label="交叉熵（200 个训练点）" value={fLoss(fit.loss)} />
      </LabReadouts>
      <p className="m-0 text-caption text-muted-foreground">分对只看哪一类排第一；交叉熵看给正确那一类的概率，概率太低时扣得重。两列可以一降一升。</p>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
