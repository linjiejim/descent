import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source } from "@/lab"
import { CloudPlot, Dots } from "./diffusion-draw"
import { Skeleton } from "./DenoiseTimeLab"
import { NEAR, SHAPES, bones, guidedPoints, onAndCovered, type Shape } from "./points-core"

export const LAB_TITLE = "把引导拧大：像了多少，丢了多少"
export const N_POINTS = 200

export function guided(shape: Shape, w: number) {
  const points = guidedPoints(shape, w, 30, N_POINTS, 4)
  return { points, ...onAndCovered(points, shape) }
}

const pct = (v: number) => `${Math.round(v * 100)}%`

export function GuidanceCloudLab() {
  const [shape, setShape] = React.useState<Shape>("ring")
  const [w, setW] = React.useState(0)
  const { points, on, covered } = React.useMemo(() => guided(shape, w), [shape, w])
  return (
    <Lab title={LAB_TITLE} hint={`起点相同。沿形状均匀取 ${bones(shape).length} 个虚线点。蓝点和虚线点相距不到 ${NEAR}，就算蓝点贴近、虚线点被覆盖。前一项数 ${N_POINTS} 个蓝点，后一项数虚线点。`} actions={<Source kind="live" detail="二维去噪网络（scripts/data/diffusion/train.py，种子 7），条件是「月牙」「环」或「不指定」；30 步，在浏览器里现场算。" />}>
      <LabStage>
        <div className="mx-auto w-full max-w-xl">
          <CloudPlot label={`引导强度 ${w} 的 ${N_POINTS} 个点`}>
            <Skeleton shape={shape} />
            <Dots points={points} cx={200} cy={150} scale={100} r={2.6} />
          </CloudPlot>
          <LabReadouts>
            <Readout label="贴近形状的点占比" value={pct(on)} />
            <Readout label="形状覆盖率" value={pct(covered)} />
          </LabReadouts>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="引导强度" value={w} min={0} max={8} step={1} onChange={(v) => setW(Math.round(v))} />
        <ControlField label="要哪个形状">
          <Segmented aria-label="要哪个形状" size="sm" value={shape} onValueChange={(v) => setShape(v as Shape)} options={SHAPES} />
        </ControlField>
      </LabControls>
      <LabNote tone={w >= 6 ? "warn" : "neutral"}>
        {w === 0
          ? "强度 0：网络不看要哪个形状，两种混在一起出。"
          : covered < 0.9
            ? `强度 ${w}：${pct(on)} 的点贴近目标形状，覆盖率只有 ${pct(covered)}。`
            : `强度 ${w}：${pct(on)} 的点贴近目标形状，盖住 ${pct(covered)}。`}
      </LabNote>
    </Lab>
  )
}
