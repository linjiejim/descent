import * as React from "react"
import { Lab, LabControls, LabNote, LabStage, SliderField, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { encode, levels, usedCodes } from "./quantization-core"

export const ROUND_TITLE = "把八个权重压成整数"
/** Eight weights of one matrix of the model, taken as they are. */
export const SAMPLE_NAME = "transformer.h.0.attn.c_attn.weight"
export const SAMPLE_N = 8

export function sampleWeights(play: PlayModel): Float32Array {
  const t = play.model.params.get(SAMPLE_NAME)!
  return t.data.slice(0, SAMPLE_N)
}

function Board({ play }: { play: PlayModel }) {
  const w = React.useMemo(() => sampleWeights(play), [play])
  const [bits, setBits] = React.useState(4)
  const { q, scale } = encode(w, bits)
  const err = Math.max(...Array.from(w, (v, i) => Math.abs(v - q[i] * scale)))
  return (
    <>
      <LabStage>
        <div className="overflow-x-auto">
          <table className="mx-auto border-collapse text-small tabular" aria-label="原值、整数和读回来的值">
            <thead>
              <tr className="text-muted-foreground">
                <th className="px-2 text-left font-medium">原值</th>
                <th className="px-2 text-right font-medium">存的整数</th>
                <th className="px-2 text-right font-medium">读回来</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(w, (v, i) => (
                <tr key={i}>
                  <td className="px-2">{v.toFixed(4)}</td>
                  <td className="px-2 text-right font-medium">{q[i]}</td>
                  <td className="px-2 text-right">{(q[i] * scale).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="每个权重用几位" value={bits} onChange={(v) => setBits(Math.round(v))} min={2} max={8} step={1} format={(v) => `${Math.round(v)} 位`} />
      </LabControls>
      <LabNote>
        {bits} 位有 {2 ** bits} 种编码。这里为让正负刻度对称，选用 {usedCodes(bits)} 个整数（−{levels(bits)} 到 {levels(bits)}）。最大绝对值除以 {levels(bits)}，得到步长 {scale.toFixed(4)}。这八个数的最大实际偏差是 {err.toFixed(4)}。
      </LabNote>
    </>
  )
}

export function QuantizationRoundLab() {
  return (
    <Lab title={ROUND_TITLE} hint="拖位数，看整数和读回来的值。" actions={<Source kind="live" detail="序章唐诗小 GPT 第一层注意力矩阵开头的 8 个权重，在浏览器里现场舍入。这里的步长按这 8 个数算；下面的实验按整张矩阵或整行算。" />}>
      <ModelGate>{(play) => <Board play={play} />}</ModelGate>
    </Lab>
  )
}
