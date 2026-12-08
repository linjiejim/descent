import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { N, YS } from "./descent"
import { f3 } from "./format"
import { B_RANGE, PROBE_X, START, W_RANGE, X_RANGE, predict, type Line } from "./model"
import { MODEL_COLOR, ModelPlot } from "./ModelPlot"
import { DATA_FRAME } from "./plots"

/*
 * 「拧两个旋钮」: the model ŷ = w·x + b with its two knobs and one input. Turning w turns the line about the point
 * where x = 0 (that point's height is b); turning b slides it up and down; dragging x asks the model about another
 * input, and the prediction moves along the line. The points never move and the formula never changes: under the
 * picture it is written out with the numbers plugged in.
 */

/** The slider's own rounding: two decimals, as the knobs produce them. */
const two = (v: number) => (Math.abs(v) < 5e-3 ? "0.00" : v.toFixed(2).replace("-", "−"))

/** The plain-words state under the experiment. Exported for the tests. */
export function knobNote(l: Line, x: number): { tone: "neutral" | "warn"; text: string } {
  const yhat = predict(l, x)
  const slope =
    Math.abs(l.w) < 5e-3
      ? "w 是 0：x 变大，预测不变，直线是平的。"
      : l.w > 0
        ? `w 是 ${f3(l.w)}：x 每大 1，预测大 ${f3(l.w)}，直线往上斜。`
        : `w 是 ${f3(l.w)}：x 每大 1，预测小 ${f3(-l.w)}，直线往下斜。`
  const cross = `b 是 ${f3(l.b)}：x 为 0 时，预测就是 ${f3(l.b)}。`
  const [lo, hi] = DATA_FRAME.y
  if (yhat > hi || yhat < lo) return { tone: "warn", text: `${slope}${cross}x = ${two(x)} 时预测是 ${f3(yhat)}，在画面${yhat > hi ? "上面" : "下面"}，图上看不到。` }
  return { tone: "neutral", text: `${slope}${cross}点一直没动，式子也一直是 ŷ = w·x + b。` }
}

export function KnobLab() {
  const [w, setW] = React.useState<number>(START.w)
  const [b, setB] = React.useState<number>(START.b)
  const [x, setX] = React.useState<number>(PROBE_X)
  const reset = () => {
    setW(START.w)
    setB(START.b)
    setX(PROBE_X)
  }
  const line = { w, b }
  const yhat = predict(line, x)
  const n = knobNote(line, x)
  // the picture leaves out what falls outside it: the purple dot (0, b) and the cyan prediction
  const [lo, hi] = DATA_FRAME.y
  const offPicture = b < lo || b > hi || yhat < lo || yhat > hi
  // the sum is shown to three decimals: say so when the exact value has more
  const exact = Math.abs(yhat - Number(yhat.toFixed(3))) < 1e-9
  return (
    <Lab
      title="拧两个旋钮"
      hint="拧 w 和 b，把直线拧到这些点中间；再拖输入 x，看预测沿着直线走。"
      onReset={reset}
      actions={<Source kind="live" detail={`预测由你的浏览器按式子 ŷ = w·x + b 当场算。数据是用固定随机种子生成的 ${N} 个点（后面两节损失、梯度下降也用这一组）。`} />}
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-[3fr_2fr] @[34rem]:items-center">
            <figure className="m-0 min-w-0">
              <ModelPlot line={line} ys={YS} probeX={x} label={`数据点和直线 ŷ = ${f3(w)}x + ${f3(b)}；输入 x = ${two(x)}，预测 ${f3(yhat)}`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">蓝点是数据；紫线是模型；空心圆是输入 x，青点是它的预测 ŷ；竖轴上的紫点是 x = 0 那一处{offPicture ? "。现在有标记超出了画面，看下面的读数" : ""}</figcaption>
            </figure>
            <div className="min-w-0">
              <p className="m-0 text-caption text-muted-foreground">式子（拧旋钮时不变）</p>
              <p className="m-0 text-heading tabular">
                ŷ = <span style={{ color: MODEL_COLOR.line }}>w</span> × <span style={{ color: MODEL_COLOR.input }}>x</span> + <span style={{ color: MODEL_COLOR.line }}>b</span>
              </p>
              <p className="mt-3 mb-0 text-caption text-muted-foreground">现在算的是</p>
              <p className="m-0 text-heading tabular" aria-live="polite">
                ŷ = <span style={{ color: MODEL_COLOR.line }}>{two(w)}</span> × <span style={{ color: MODEL_COLOR.input }}>{two(x)}</span> {b < 0 ? "−" : "+"} <span style={{ color: MODEL_COLOR.line }}>{two(Math.abs(b))}</span> {exact ? "=" : "≈"} <span style={{ color: MODEL_COLOR.pred }}>{f3(yhat)}</span>
              </p>
            </div>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="旋钮 w" value={w} onChange={setW} min={W_RANGE.min} max={W_RANGE.max} step={W_RANGE.step} format={two} color={trace.weights} />
        <SliderField label="旋钮 b" value={b} onChange={setB} min={B_RANGE.min} max={B_RANGE.max} step={B_RANGE.step} format={two} color={trace.weights} />
        <SliderField label="输入 x" value={x} onChange={setX} min={X_RANGE.min} max={X_RANGE.max} step={X_RANGE.step} format={two} color={MODEL_COLOR.input} />
      </LabControls>
      <LabReadouts>
        <Readout label="w" value={f3(w)} color={MODEL_COLOR.line} />
        <Readout label="b" value={f3(b)} color={MODEL_COLOR.line} />
        <Readout label="输入 x" value={two(x)} color={MODEL_COLOR.input} />
        <Readout label="预测 ŷ" value={f3(yhat)} color={MODEL_COLOR.pred} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
