import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source } from "@/lab"
import { FRAME, N, POINTS, TRAIN, demoIndex, lossOf, model, nearestDistance, readPoint, snapProbe, type Model } from "./classification"
import { CLASS_COLORS, LOSS_C, className, fCE, fP, fPExact, fScore } from "./classification-format"
import { ClassifyPlane, Mark } from "./ClassifyPlane"

/*
 * 「一个点：分数、概率、损失」: the reader drags a probe over the plane (or clicks a data point). Its three scores come
 * from the trained classifier; e to each score, divided by their sum, gives the three probabilities (the engine's
 * softmax, worked out in the table); the reader says which class is right and the loss is −ln of that one's
 * probability. Far from every point, one probability still runs to 1: the experiment the prediction before it is
 * about.
 */

export const LAB_TITLE = "一个点：分数、概率、损失"

/** Where the probe starts: the film's example point, with its own class as the right answer. */
export function startState() {
  const i = demoIndex()
  return { x: POINTS[i].x, y: POINTS[i].y, label: POINTS[i].label }
}

/** Beyond this distance from every data point the note says the spot is far from the data. */
export const FAR_FROM_DATA = 2

/** The plain-words state. Exported for the tests. */
export function pointNote(m: Model, x: number, y: number, label: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const r = readPoint(m, x, y)
  const top = r.probs[r.pick]
  const p = r.probs[label]
  const loss = lossOf(r.scores, label)
  const near = nearestDistance(x, y)
  const right = r.pick === label
  const second = [0, 1, 2].filter((k) => k !== r.pick).sort((a, b) => r.probs[b] - r.probs[a])[0]
  const sure =
    near > FAR_FROM_DATA
      ? top > 0.99
        ? `这里离最近的数据点也有 ${near.toFixed(1)}，训练数据里没有这附近的点，可分数照样拉得很开：${className(r.pick)}分到 ${fP(top)}。`
        : `这里离最近的数据点也有 ${near.toFixed(1)}。这个方向正好贴着 ${className(r.pick)}和 ${className(second)}的分界，这两类的分数差得不多，${className(r.pick)}分到 ${fP(top)}。`
      : top < 0.5
        ? `三个分数离得近，没有哪一类分到一半以上，最多的是 ${className(r.pick)}的 ${fP(top)}。`
        : `${className(r.pick)}的分数最高，分到 ${fP(top)}。`
  const verdict = right
    ? `正确答案也是 ${className(label)}：判对了，损失 −ln ${fPExact(p)} = ${fCE(loss)}。`
    : `可正确答案是 ${className(label)}，它只分到 ${fPExact(p)}：判错了，损失 ${fCE(loss)}。`
  const tone = near > FAR_FROM_DATA ? "warn" : right ? "good" : loss > 2 ? "bad" : "warn"
  return { tone, text: sure + verdict }
}

const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }
/** e to a score, readable from 0.0000001 to a billion: 3 significant figures, a power of ten outside 0.001–9999. */
export function fExp(v: number): string {
  if (v >= 0.001 && v < 9999.5) return v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(3)
  const e = Math.floor(Math.log10(v))
  const m = v / 10 ** e
  return `${m.toFixed(1)} × 10${String(e)
    .split("")
    .map((c) => SUP[c])
    .join("")}`
}

function Workings({ x, y, label }: { x: number; y: number; label: number }) {
  const m = model()
  const r = readPoint(m, x, y)
  const exps = r.scores.map((s) => Math.exp(s))
  const sum = exps.reduce((a, b) => a + b, 0)
  return (
    <div className="flex min-w-0 flex-col gap-2 text-small">
      <table className="w-full border-collapse text-small">
        <thead>
          <tr className="text-caption text-muted-foreground">
            <th className="py-1 pr-2 text-left font-normal">类</th>
            <th className="py-1 pr-2 text-right font-normal">分数</th>
            <th className="py-1 pr-2 text-right font-normal">
              e<sup>分数</sup>
            </th>
            <th className="py-1 text-left font-normal">概率</th>
          </tr>
        </thead>
        <tbody>
          {r.scores.map((s, k) => (
            <tr key={k} className={k === label ? "bg-muted" : undefined}>
              <td className="py-1 pr-2 whitespace-nowrap">
                <svg width={14} height={14} viewBox="0 0 14 14" className="mr-1 inline-block align-[-2px]" aria-hidden>
                  <Mark x={7} y={7.5} k={k} r={4.6} />
                </svg>
                {className(k)}
                {k === label && <span className="ml-1 text-caption text-muted-foreground">正确</span>}
              </td>
              <td className="tabular py-1 pr-2 text-right">{fScore(s)}</td>
              <td className="tabular py-1 pr-2 text-right">{fExp(exps[k])}</td>
              <td className="py-1">
                <div className="flex items-center gap-1.5">
                  <div className="h-2 w-12 shrink-0 bg-sunken @[28rem]:w-20">
                    <div className="h-2" style={{ width: `${(r.probs[k] * 100).toFixed(1)}%`, background: CLASS_COLORS[k] }} />
                  </div>
                  <span className="tabular">{fP(r.probs[k])}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tabular m-0 text-caption text-muted-foreground">
        三个 e<sup>分数</sup> 加起来是 {fExp(sum)}，各除以这个总和，就是概率：都在 0 到 1 之间，加起来是 1。
      </p>
      <p className="tabular m-0">
        <span className="text-muted-foreground">这一个点的损失 = −ln（正确那一类的概率）= −ln {fPExact(r.probs[label])} = </span>
        <span className="font-medium" style={{ color: LOSS_C }}>
          {fCE(lossOf(r.scores, label))}
        </span>
      </p>
    </div>
  )
}

const LABEL_OPTIONS = [0, 1, 2].map((k) => ({ value: String(k), label: className(k) }))

export function ScoreProbLab() {
  const start = React.useMemo(startState, [])
  const [probe, setProbe] = React.useState({ x: start.x, y: start.y })
  const [label, setLabel] = React.useState(start.label)
  const m = model()
  const r = readPoint(m, probe.x, probe.y)
  const near = nearestDistance(probe.x, probe.y)
  const onPoint = POINTS.findIndex((p) => p.x === probe.x && p.y === probe.y)
  const note = pointNote(m, probe.x, probe.y, label)
  const reset = () => {
    setProbe({ x: start.x, y: start.y })
    setLabel(start.label)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖圆点（或用两个滑条），点一下任何一个数据点也行。看三个分数怎么变成三个概率；再选这个点的正确答案，看损失。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`${N} 个点用固定的随机种子生成（三团各 20 个，彼此有重叠）。分类器每一类一个分数：两个权重乘横纵坐标，加一个偏置，一共 9 个旋钮。打开页面时在你的浏览器里用课程引擎训练：全部 ${N} 个点的平均交叉熵，梯度下降 ${TRAIN.steps} 步，学习率 ${TRAIN.lr}。分数、e 的分数次方、概率（引擎的 softmax）和损失都是当场算的；底色是每一处判成的类，颜色越深，最大的那个概率越大。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-start gap-4 @[36rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <ClassifyPlane
                model={m}
                probe={probe}
                onProbe={(x, y) => setProbe({ x: snapProbe(x), y: snapProbe(y) })}
                onPick={(i) => {
                  setProbe({ x: POINTS[i].x, y: POINTS[i].y })
                  setLabel(POINTS[i].label)
                }}
                selected={onPoint >= 0 ? onPoint : undefined}
                label={`圆点在 (${fScore(probe.x)}, ${fScore(probe.y)})，判成 ${className(r.pick)}，概率 ${r.probs.map(fP).join("、")}`}
              />
              <figcaption className="mt-1 text-caption text-muted-foreground">圆形 A 类、方形 B 类、三角 C 类；底色是模型在那一处判成的类，越深越确定</figcaption>
            </figure>
            <Workings x={probe.x} y={probe.y} label={label} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="横坐标" value={probe.x} onChange={(v) => setProbe((p) => ({ ...p, x: snapProbe(v) }))} min={FRAME.x[0]} max={FRAME.x[1]} step={FRAME.step} format={fScore} />
        <SliderField label="纵坐标" value={probe.y} onChange={(v) => setProbe((p) => ({ ...p, y: snapProbe(v) }))} min={FRAME.y[0]} max={FRAME.y[1]} step={FRAME.step} format={fScore} />
        <ControlField label="这个点的正确答案">
          <Segmented aria-label="这个点的正确答案" size="sm" value={String(label)} onValueChange={(v) => setLabel(Number(v))} options={LABEL_OPTIONS} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="判成" value={className(r.pick)} color={CLASS_COLORS[r.pick]} />
        <Readout label="最大的概率" value={fP(r.probs[r.pick])} />
        <Readout label="离最近的数据点" value={near.toFixed(2)} />
        <Readout label="这一个点的损失" value={fCE(lossOf(r.scores, label))} color={LOSS_C} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
