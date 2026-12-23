import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source } from "@/lab"
import { LN3, N, SCALES, SCALE_DEFAULT, TRAIN, model, readSet } from "./classification"
import { ACC_C, LOSS_C, WRONG_C, fAcc, fCE, fCorrect, fScale, fShare } from "./classification-format"
import { ClassifyPlane } from "./ClassifyPlane"

/*
 * 「把分数都放大或缩小」: every score of the trained classifier is multiplied by one factor. The class with the highest
 * score never changes, so neither does the accuracy; how sure the model is does (the tint on the plane), and the
 * cross-entropy over the 60 points with it. The curve on the right is the loss against the factor: lowest at the
 * trained ×1, and past ×10 worse than a third for every class. The rings mark the points the model gets wrong.
 */

export const LAB_TITLE = "把分数都放大或缩小"

/** The plain-words state. Exported for the tests. */
export function scaleNote(c: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const r = readSet(model(), c)
  const base = readSet(model(), 1)
  const nWrong = N - r.correct
  if (c === 1)
    return { tone: "good", text: `这是训练出来的样子：${N} 个点分对 ${r.correct} 个，交叉熵 ${fCE(r.loss)}。分错的 ${nWrong} 个点（带红圈）占了损失的 ${fShare(r.wrongShare)}。` }
  const same = `哪一类的分数最高没有变，准确率还是 ${fAcc(r.correct)}`
  if (c < 1)
    return {
      tone: "warn",
      text: `分数都乘以 ${c}：三个分数之间的差都缩小了，概率往三分之一靠拢。${same}。判对的点给正确类的概率变小了，平均交叉熵从 ${fCE(base.loss)} 升到 ${fCE(r.loss)}。`,
    }
  const worse = r.loss > LN3 ? `，比三类各给三分之一的交叉熵基线（${fCE(LN3)}）还高` : ""
  return {
    tone: r.loss > LN3 ? "bad" : "warn",
    text: `分数都乘以 ${c}：三个分数之间的差都放大了，分数唯一最高的那一类会分到更多。${same}；可分错的 ${nWrong} 个点损失合计更大，占了总损失的 ${fShare(r.wrongShare)}，交叉熵从 ${fCE(base.loss)} 升到 ${fCE(r.loss)}${worse}。`,
  }
}

let curve: [number, number][] | null = null
/** The loss at 121 factors from 0.1 to 10, evenly on a log scale; computed once. */
export function lossCurve(): [number, number][] {
  if (!curve)
    curve = Array.from({ length: 121 }, (_, i) => {
      const c = 10 ** (-1 + (2 * i) / 120)
      return [c, readSet(model(), c).loss] as [number, number]
    })
  return curve
}

export function ScaleLab() {
  const [i, setI] = React.useState(SCALE_DEFAULT)
  const c = SCALES[i]
  const m = model()
  const r = readSet(m, c)
  const note = scaleNote(c)
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖滑条，把训练好的分类器的三个分数都乘上同一个正数。盯住准确率和交叉熵：哪个变，哪个不变。"
      onReset={() => setI(SCALE_DEFAULT)}
      actions={
        <Source
          kind="live"
          detail={`和上一个实验是同一个分类器、同一组 ${N} 个点（打开页面时用课程引擎训练，梯度下降 ${TRAIN.steps} 步，学习率 ${TRAIN.lr}）。每个点的三个分数都乘上滑条上的数，再过 softmax、算交叉熵，全部 ${N} 个点取平均，都在你的浏览器里当场算。曲线图是乘 0.1 到 10 之间 121 个值（按对数刻度均匀取）的交叉熵。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[36rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <ClassifyPlane model={m} scale={c} wrong={r.wrong} label={`分数乘以 ${c}：分对 ${r.correct} 个，交叉熵 ${fCE(r.loss)}`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">底色越浓，那一处最大的概率越大；红圈是判错的点</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Plot
                x={{ min: 0.1, max: 10, log: true, label: "分数乘以", ticks: [0.1, 0.3, 1, 3, 10], format: (v) => String(v) }}
                y={{ min: 0, max: 1.4, label: "交叉熵", ticks: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4], format: (v) => v.toFixed(1) }}
                series={[{ points: lossCurve(), label: "交叉熵", color: LOSS_C, width: 2 }]}
                markers={[{ x: c, y: r.loss, label: fCE(r.loss), color: LOSS_C }]}
                lines={[{ y: LN3, label: `交叉熵基线（各给三分之一）：${fCE(LN3)}` }]}
                height={240}
                ariaLabel={`交叉熵随分数的倍数变化，现在乘以 ${c}，交叉熵 ${fCE(r.loss)}`}
              />
              <figcaption className="mt-1 text-caption text-muted-foreground">横轴按对数刻度：1 是训练出来的分数</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="所有分数都乘以" value={i} onChange={(v) => setI(Math.round(v))} min={0} max={SCALES.length - 1} step={1} format={(v) => fScale(SCALES[Math.round(v)])} color={LOSS_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="准确率" value={fAcc(r.correct)} sub={`分对 ${fCorrect(r.correct)}`} color={ACC_C} />
        <Readout label="交叉熵" value={fCE(r.loss)} color={LOSS_C} />
        <Readout label={`分错的 ${N - r.correct} 个点占损失`} value={fShare(r.wrongShare)} color={WRONG_C} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
