import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabStage, Segmented, SliderField, Source, trace } from "@/lab"
import { CloudPlot, Dots } from "./diffusion-draw"
import { Skeleton } from "./DenoiseTimeLab"
import { PATH_NAMES, TRACED, tracePath, walk, type Path } from "./flow-core"
import { DISTANCE_HINT, SHAPES, type Shape } from "./points-core"

export const LAB_TITLE = "步数往下减，看谁先坏"

const STEPS = [1, 2, 3, 4, 6, 8, 12, 20, 30, 50]

function Panel({ path, shape, steps, lines }: { path: Path; shape: Shape; steps: number; lines: boolean }) {
  const { frames, end, distance } = React.useMemo(() => walk(path, shape, steps), [path, shape, steps])
  return (
    <figure className="m-0 flex flex-col gap-1">
      <figcaption className="text-small font-medium">
        {PATH_NAMES[path]}
        <span className="tabular ml-2 text-muted-foreground">形状距离 {distance.toFixed(3)}</span>
      </figcaption>
      <CloudPlot label={`${PATH_NAMES[path]}走 ${steps} 步的结果`}>
        <Skeleton shape={shape} />
        {lines && <path d={tracePath(frames, 200, 150, 100)} fill="none" stroke={trace.weights} strokeWidth={1} opacity={0.55} />}
        <Dots points={end} cx={200} cy={150} scale={100} r={2.6} />
      </CloudPlot>
    </figure>
  )
}

export function FlowRaceLab() {
  const [shape, setShape] = React.useState<Shape>("ring")
  const [index, setIndex] = React.useState(STEPS.length - 1)
  const [lines, setLines] = React.useState(true)
  const [reflow, setReflow] = React.useState(false)
  const steps = STEPS[index]
  const paths: Path[] = reflow ? ["diffusion", "straight", "reflow"] : ["diffusion", "straight"]
  return (
    <Lab title={LAB_TITLE} hint={`起点噪声相同，细线是其中 ${TRACED} 个点走过的路。${DISTANCE_HINT}`} actions={<Source kind="live" detail="三个二维小网络（去噪、直线速度场、拉直过一次的速度场），scripts/data/diffusion/train.py，种子 7；采样在浏览器里现场算。" />}>
      <LabStage>
        <div className={reflow ? "grid gap-3 @md:grid-cols-3" : "grid gap-3 @md:grid-cols-2"}>
          {paths.map((p) => (
            <Panel key={p} path={p} shape={shape} steps={steps} lines={lines} />
          ))}
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="走几步" value={index} min={0} max={STEPS.length - 1} step={1} onChange={(v) => setIndex(Math.round(v))} format={(v) => `${STEPS[Math.round(v)]} 步`} />
        <ControlField label="形状">
          <Segmented aria-label="形状" size="sm" value={shape} onValueChange={(v) => setShape(v as Shape)} options={SHAPES} />
        </ControlField>
        <ControlField label="画面">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" aria-pressed={lines} onClick={() => setLines((x) => !x)}>
              {lines ? "藏起路线" : "显示路线"}
            </Button>
            <Button size="sm" variant={reflow ? "secondary" : "ghost"} aria-pressed={reflow} onClick={() => setReflow((x) => !x)}>
              加上「拉直过一次」
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabNote>
        {steps >= 20
          ? "步数多时，几种走法的终点都贴着虚线。看细线：路弯不弯不一样。"
          : steps >= 4
            ? `${steps} 步：比一比各组的形状距离，谁还守得住。`
            : `${steps} 步：每一步跨得很大。弯路上照着出发时的速度直走，可能走偏。`}
      </LabNote>
    </Lab>
  )
}
