import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, SwitchField, trace } from "@/lab"
import { DEPTHS, HE_STD, RECORDS, RECORD_IDS, STD_RANGE, checkup, layerFactor, type Settings } from "./deep-nets"
import { CheckupPlots } from "./DeepCharts"
import { ends, fRatio, verdict } from "./deep-view"

/*
 * Experiment 1 of training/deep-nets: 开训前体检. One forward and one backward pass of the untrained network on 32
 * points (deep-nets.ts's checkup(), live on every change), drawn as two pictures: how big each layer's output is,
 * and how big the gradient reaching it is. Depth, the weights' std, the normalization and the residual connection
 * are the four things to move.
 */

export const CHECKUP_START: Settings = { depth: 20, std: HE_STD, norm: false, residual: false }

const std2 = (v: number) => v.toFixed(2)

/** The plain-words reading of a checkup. Exported for the tests. */
export function checkupNote(s: Settings): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const c = checkup(s)
  const { out, grad } = ends(c)
  const v = verdict(c)
  const where = `第 ${s.depth} 层的输出是第 1 层的 ${fRatio(out)} 倍，第 1 层的梯度是最后一层的 ${fRatio(grad)} 倍`
  if (v === "vanish") return { tone: "bad", text: `越传越小：${where}。首尾差到这个程度，前面几层相对最后一层的梯度可能小到权重几乎不动（这里量的是比值，不是梯度的绝对大小）。` }
  if (v === "explode") return { tone: "bad", text: `越传越大：${where}。首尾差到这个程度，前面几层相对最后一层的梯度可能大到一步更新就冲得很远，甚至溢出（这里量的是比值，不是梯度的绝对大小）。` }
  const plain = !s.norm && !s.residual
  const close = out >= 0.5 && out <= 2
  const why = s.norm ? (close ? "开了归一化，这组设置下各层输出的大小接近。" : `开了归一化，输出首尾仍差 ${fRatio(out)} 倍，没有拉平。`) : plain ? `理论上每层约乘 ${fRatio(layerFactor(s.std))}，连乘 ${s.depth - 1} 次，首尾的比值还不极端。` : ""
  return { tone: "good", text: `首尾比值不极端：${where}。${why}体检只比首尾、只量开训前这一次，比值不极端不等于训得动。` }
}

export function CheckupLab() {
  const [s, setS] = React.useState<Settings>(CHECKUP_START)
  const c = React.useMemo(() => checkup(s), [s])
  const { out, grad } = ends(c)
  const n = checkupNote(s)
  const plain = !s.norm && !s.residual
  return (
    <Lab
      title="开训前体检"
      hint="还没训练，只让信号走一遍、梯度走一遍。「大小」是一层所有单元、32 个点的均方根（平方平均再开根号）。左图从第 1 层往第 N 层读，1 是第 1 层；右图是往回传的梯度，从第 N 层往第 1 层读，1 是最后一层。2.7e-5 读作 0.000027。层都是 32→32 的隐藏层，不含最前面的 2→32 和最后的 32→1。"
      onReset={() => setS(CHECKUP_START)}
      actions={<Source kind="live" detail="每次改动都当场重算：按设置搭一个网络（内盘和外环的数据，每层 32 个单元，种子固定；层数只数 32→32 的隐藏层，前面的 2→32 和最后的 32→1 另算，权重标准差固定），对其中 32 个点（内盘、外环各 16 个）各走一次前向和反向，量每层输出和梯度的均方根。代码在 src/widgets/training/deep-nets.ts 的 checkup。" />}
    >
      <LabStage>
        <CheckupPlots c={c} />
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="层数">
          <Segmented aria-label="层数" size="sm" value={String(s.depth)} onValueChange={(v) => setS({ ...s, depth: Number(v) })} options={DEPTHS.map((d) => ({ value: String(d), label: `${d} 层` }))} />
        </ControlField>
        <SliderField label="隐藏层权重的标准差" value={s.std} onChange={(std) => setS({ ...s, std })} min={STD_RANGE.min} max={STD_RANGE.max} step={STD_RANGE.step} format={std2} color={trace.weights} />
        <SwitchField label="归一化" checked={s.norm} onChange={(norm) => setS({ ...s, norm })} hint="每层线性变换之后、ReLU 之前：先减平均值，再按波动大小缩放，方差接近 1" />
        <SwitchField label="残差连接" checked={s.residual} onChange={(residual) => setS({ ...s, residual })} hint="本课网络里，每层的输出 = 这层的输入 + 这层算出的改动" />
        <ControlField label="载入记录的设置" className="col-span-full">
          {RECORD_IDS.map((id) => (
            <Button key={id} size="sm" variant="secondary" onClick={() => setS({ ...RECORDS[id] })}>
              {RECORDS[id].label}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={`第 ${s.depth} 层的输出 ÷ 第 1 层的`} value={fRatio(out)} color={trace.data} />
        <Readout label="第 1 层的梯度 ÷ 最后一层的" value={fRatio(grad)} color={trace.fourth} />
        <Readout label="理论上每层约乘" value={plain ? fRatio(layerFactor(s.std)) : "—"} sub={plain ? "标准差 ÷ 0.25，估算，不是图上的实测" : "只在没有归一化和残差时"} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
