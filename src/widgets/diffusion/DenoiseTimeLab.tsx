import * as React from "react"
import { Challenge, ControlField, Lab, LabControls, LabNote, LabStage, Segmented, SliderField, Source, fixed, trace } from "@/lab"
import { CloudPlot, Dots } from "./diffusion-draw"
import { SHAPES, DISTANCE_HINT, bones, diffusionFrames, realPoints, levels, shapeDistance, type Shape, type Spacing } from "./points-core"

export const LAB_TITLE = "拖时间轴，看噪声变回形状"
export const N_POINTS = 200
export const SEED = 1

export const SPACINGS: { value: Spacing; label: string }[] = [
  { value: "even", label: "均匀" },
  { value: "noisy", label: "噪声大时走得细" },
  { value: "clean", label: "噪声小时走得细" },
]

/** The finished points for one setting, and how far they are from the shape. */
export function run(shape: Shape, steps: number, spacing: Spacing) {
  const frames = diffusionFrames(shape, steps, spacing, N_POINTS, SEED)
  return { frames, distance: shapeDistance(frames[steps], shape) }
}

export const realDistance = (shape: Shape) => shapeDistance(realPoints(shape, N_POINTS, SEED), shape)

export const GOALS = {
  ring: { steps: 4, distance: 0.1 },
  moons: { steps: 6, distance: 0.08 },
}

export function Skeleton({ shape }: { shape: Shape }) {
  const pts = bones(shape)
  return <Dots points={pts.flat()} cx={200} cy={150} scale={100} r={1.2} color={trace.theory} opacity={0.6} />
}

export function DenoiseTimeLab() {
  const [shape, setShape] = React.useState<Shape>("ring")
  const [steps, setSteps] = React.useState(20)
  const [spacing, setSpacing] = React.useState<Spacing>("even")
  const [at, setAt] = React.useState(0)
  const { frames, distance } = React.useMemo(() => run(shape, steps, spacing), [shape, steps, spacing])
  const frame = Math.min(at, steps)
  const reference = React.useMemo(() => realDistance(shape), [shape])
  const now = shapeDistance(frames[frame], shape)
  const restart = () => {
    setShape("ring")
    setSteps(20)
    setSpacing("even")
    setAt(0)
  }
  return (
    <Lab title={LAB_TITLE} hint={`拖「走到第几步」看点怎么聚拢。${DISTANCE_HINT}`} actions={<Source kind="live" detail="去噪网络在本地离线训练（scripts/data/diffusion/train.py，种子 7），前向计算在你的浏览器里现场跑。起点噪声用固定种子。" />}>
      <LabStage>
        <div className="mx-auto w-full max-w-xl">
          <CloudPlot label={`第 ${frame} 步的点`}>
            <Skeleton shape={shape} />
            <Dots points={frames[frame]} cx={200} cy={150} scale={100} r={2.6} />
          </CloudPlot>
          <p className="m-0 mt-2 text-center text-small">
            第 <span className="tabular">{frame}</span> / <span className="tabular">{steps}</span> 步，噪声水平 <span className="tabular">{levels(steps, spacing)[frame].toFixed(4)}</span>，形状距离 <span className="tabular font-semibold">{fixed(now, 3)}</span>
          </p>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="走到第几步" value={frame} min={0} max={steps} step={1} onChange={(v) => setAt(Math.round(v))} />
        <SliderField
          label="一共走几步"
          value={steps}
          min={1}
          max={50}
          step={1}
          onChange={(v) => {
            setSteps(Math.round(v))
            setAt(Math.round(v))
          }}
        />
        <ControlField label="形状">
          <Segmented aria-label="形状" size="sm" value={shape} onValueChange={(v) => setShape(v as Shape)} options={SHAPES} />
        </ControlField>
        <ControlField label="步子怎么分">
          <Segmented aria-label="步子怎么分" size="sm" value={spacing} onValueChange={(v) => setSpacing(v as Spacing)} options={SPACINGS} />
        </ControlField>
      </LabControls>
      <LabNote tone={distance > 0.15 ? "warn" : "neutral"}>
        走完 {steps} 步，形状距离是 {fixed(distance, 3)}。{distance > 0.15 ? "形状还看不出来。" : distance > 0.07 ? "轮廓有了，还散。" : "点贴在虚线附近。"}{N_POINTS} 个真样本的形状距离是 {fixed(reference, 3)}，不用追到 0。
      </LabNote>
      <Challenge
        id="diffusion/denoising:few-steps"
        onRestart={restart}
        goals={[
          { id: "ring", text: `环：最多 ${GOALS.ring.steps} 步，走完的形状距离不超过 ${GOALS.ring.distance}`, met: shape === "ring" && steps <= GOALS.ring.steps && distance <= GOALS.ring.distance, status: shape === "ring" ? `现在 ${steps} 步，${fixed(distance, 3)}` : "现在选的是月牙", hint: "步数不变，换一种「步子怎么分」。" },
          { id: "moons", text: `月牙：最多 ${GOALS.moons.steps} 步，走完的形状距离不超过 ${GOALS.moons.distance}`, met: shape === "moons" && steps <= GOALS.moons.steps && distance <= GOALS.moons.distance, status: shape === "moons" ? `现在 ${steps} 步，${fixed(distance, 3)}` : "现在选的是环", hint: "先把步数调到上限，再比较三种分法。" },
        ]}
      />
    </Lab>
  )
}
