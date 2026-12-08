import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source, trace } from "@/lab"
import { f3 } from "./format"
import { BATCH_SIZES, SPOTS, SPOT_ORDER, spread, type BatchSize, type SpotId } from "./sgd"
import { Compass, compassView } from "./sgdPlots"

/*
 * 「一小批算出来的梯度」: at one spot on the loss map, the gradient of every possible batch of B of the twelve points,
 * drawn as the way each batch would step (minus its gradient), round the way all twelve would (amber). Blue batches
 * point downhill for all twelve points, red ones uphill. The dashed circle's radius is the batches' root mean square
 * distance from the full gradient. Every point's gradient is the engine's; a batch's is their mean.
 */

const SPOT_OPTIONS = SPOT_ORDER.map((id) => ({ value: id, label: SPOTS[id].label }))
const BATCH_OPTIONS = BATCH_SIZES.map((b) => ({ value: String(b), label: String(b) }))

const pct = (a: number, b: number) => `${Math.round((100 * a) / b)}%`

/** The plain-words state. Exported for the tests. */
export function batchNote(spot: SpotId, B: BatchSize): { tone: "neutral" | "good" | "warn"; text: string } {
  const s = spread(SPOTS[spot].w, SPOTS[spot].b, B)
  const one = spread(SPOTS[spot].w, SPOTS[spot].b, 1)
  const n = s.batches.length
  const size = Math.hypot(s.full.gw, s.full.gb)
  if (B === 12) return { tone: "neutral", text: "一批就是全部 12 个点：只有一种抽法，算出来的就是整批的梯度，没有偏差。代价是每走一步都要把 12 个点全算一遍。" }
  if (s.downhill === null)
    return {
      tone: "warn",
      text: `这 12 个点的谷底：整批的梯度是 0，可 ${n} 种抽法里没有一批的梯度是 0，散开程度还有 ${f3(s.rms)}。直线穿不过每一个点，每一批都在把它往自己那几个点拉。照小批走，每一步都会离开谷底。`,
    }
  const up = n - s.downhill
  const ratio = s.rms / size
  const head = `${n} 种抽法里，${s.downhill} 批指向下坡（对全部 12 个点来说），${up ? `${up} 批（${pct(up, n)}）指向上坡` : "没有一批指向上坡"}。在同一个位置，所有抽法的更新方向平均起来，正好是整批的更新方向。`
  const tail =
    B === 1
      ? ` 散开程度是整批梯度大小的 ${ratio.toFixed(1)} 倍。`
      : ` 散开程度是批大小 1 时的 ${(s.rms / one.rms).toFixed(3)} 倍，是整批梯度大小的 ${ratio.toFixed(1)} 倍。`
  return { tone: up && ratio > 1 ? "warn" : "neutral", text: head + tail }
}

export function BatchGradLab() {
  const [spot, setSpot] = React.useState<SpotId>("A")
  const [B, setB] = React.useState<BatchSize>(1)
  const p = SPOTS[spot]
  const s = spread(p.w, p.b, B)
  const one = spread(p.w, p.b, 1)
  const view = compassView(one)
  const size = Math.hypot(s.full.gw, s.full.gb)
  const n = batchNote(spot, B)
  const where = spot === "mid" ? `${p.label}（整批梯度下降从 A 出发走了 ${p.steps} 步的地方）` : p.label
  return (
    <Lab
      title="一小批算出来的梯度"
      hint="换批大小，换位置。盯住虚线圈有多大，和琥珀色的整批箭头比一比。"
      onReset={() => {
        setSpot("A")
        setB(1)
      }}
      actions={
        <Source
          kind="live"
          detail="每个点的梯度由课程引擎当场算（Linear 做预测，mse 算这一个点的损失，backward 求梯度）；一批的梯度是这几个点的梯度的平均，和引擎直接在这一批上算的一样。所有抽法一个不漏地列出来，平均和散开程度都是精确值。"
        />
      }
    >
      <LabStage>
        <figure className="m-0 mx-auto w-full max-w-[420px] min-w-0">
          <Compass
            s={s}
            view={view}
            label={`${where}，批大小 ${B}：${s.batches.length} 种抽法的更新方向，整批梯度大小 ${f3(size)}，散开程度 ${f3(s.rms)}`}
          />
          <figcaption className="mt-1 text-caption text-muted-foreground">
            中间是{where}。每根线都沿一种抽法的更新方向画，长度表示该批梯度的大小。
            {s.downhill === null ? "琥珀色圆圈：整批的梯度是 0" : "琥珀色：照全部 12 个点走的方向"}；
            {s.downhill === null ? "蓝线：照一小批走的方向" : "蓝线：对全部 12 个点也是下坡，红线：对全部 12 个点是上坡"}；
            {B < 12 && `虚线圈以${s.downhill === null ? "琥珀色圆圈的圆心" : "琥珀色箭头的尖"}为中心，半径是各小批线尖离它的均方根距离，叫散开程度。`}同一个位置，线按同一个比例画。
          </figcaption>
        </figure>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="批大小">
          <Segmented aria-label="批大小" size="sm" value={String(B)} onValueChange={(v) => setB(Number(v) as BatchSize)} options={BATCH_OPTIONS} />
        </ControlField>
        <ControlField label="在哪算">
          <Segmented aria-label="在哪算" size="sm" value={spot} onValueChange={(v) => setSpot(v)} options={SPOT_OPTIONS} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="抽法" value={`${s.batches.length} 种`} sub={`从 12 个点里取 ${B} 个`} />
        <Readout label="整批梯度的大小" value={f3(size)} color={trace.fourth} />
        <Readout label="散开程度" value={f3(s.rms)} sub="小批梯度离整批梯度的均方根距离" />
        <Readout label="是批大小 1 时的" value={`${(s.rms / one.rms).toFixed(3)} 倍`} />
        <Readout label="指向下坡" value={s.downhill === null ? "—" : `${s.downhill} / ${s.batches.length}`} color={trace.data} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}

