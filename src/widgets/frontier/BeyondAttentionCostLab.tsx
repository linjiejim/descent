import * as React from "react"
import { Lab, LabControls, LabReadouts, Readout, SliderField, Source } from "@/lab"
import { DATA, MILLION, kept, stepCost } from "./beyond-attention-core"

/* frontier/beyond-attention: the same two models, the text grown far past what they were trained on: bookkeeping only. */
const LENGTHS = [64, 256, 1024, 4096, 16384, 65536, 262144, MILLION, 1048576]
const num = (x: number) => x.toLocaleString("zh-CN")

export function BeyondAttentionCostLab() {
  const [i, setI] = React.useState(0)
  const L = LENGTHS[i]
  return (
    <Lab title="前文变长，账怎么涨" actions={<Source kind="live" detail={`按上面小模型的尺寸算：${DATA.layers} 层、宽 ${DATA.width}。只数混合信息这一步的乘加。单独加法、除法、特征变换、投影和 MLP 都不计。没有在这么长的输入上跑过模型。`} />}>
      <LabReadouts>
        <Readout label="全看：要存的数" value={num(kept("soft", L))} />
        <Readout label="线性（大状态）：要存的数" value={num(kept("linear16", L))} />
        <Readout label="全看：生成下一个的乘加" value={num(stepCost("soft", L))} />
        <Readout label="线性（大状态）：生成下一个的乘加" value={num(stepCost("linear16", L))} />
      </LabReadouts>
      <LabControls>
        <SliderField label="前文长度（位置数）" value={i} onChange={(v) => setI(Math.round(v))} min={0} max={LENGTHS.length - 1} step={1} format={(v) => num(LENGTHS[Math.round(v)])} />
      </LabControls>
    </Lab>
  )
}
