import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabStage, Segmented, SliderField, Source } from "@/lab"
import { DigitGrid } from "./diffusion-draw"
import { PIXELS, pixelFrames } from "./mnist-core"

export const LAB_TITLE = "换成图：从雪花点到手写数字"
export const STEPS = 30
export const COUNT = 8

export function DenoiseDigitsLab() {
  const [seed, setSeed] = React.useState(7)
  const [at, setAt] = React.useState(0)
  const [view, setView] = React.useState<"noisy" | "guess">("noisy")
  const run = React.useMemo(() => pixelFrames(STEPS, COUNT, seed), [seed])
  const images = view === "noisy" ? run.noisy[at] : run.guess[Math.min(at, STEPS - 1)]
  const clipped = React.useMemo(() => images.map((v) => Math.max(-1, Math.min(1, v))), [images])
  return (
    <Lab title={LAB_TITLE} hint="这次直接猜干净图，每张图 196 个像素。拖动步数，再切到「网络猜的干净图」。" actions={<Source kind="live" detail="像素上的小去噪网络，在 MNIST（缩到 14×14）上离线训练；脚本 scripts/data/diffusion/train.py，种子 7。前向在浏览器里现场算。" />}>
      <LabStage>
        <DigitGrid images={clipped.subarray(0, COUNT * PIXELS)} columns={4} label={`第 ${at} 步的 ${COUNT} 张图`} />
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="走到第几步" value={at} min={0} max={STEPS} step={1} onChange={(v) => setAt(Math.round(v))} />
        <ControlField label="看什么">
          <Segmented aria-label="看什么" size="sm" value={view} onValueChange={(v) => setView(v as "noisy" | "guess")} options={[{ value: "noisy", label: "手上的图" }, { value: "guess", label: "网络猜的干净图" }]} />
        </ControlField>
        <ControlField label="起点">
          <Button size="sm" variant="ghost" onClick={() => setSeed((s) => s + 1)}>
            换一团噪声
          </Button>
        </ControlField>
      </LabControls>
      <LabNote>
        {view === "guess"
          ? at < 5
            ? "噪声还很大时，网络猜的干净图是一团模糊：太多数字都能解释眼前这些点。"
            : "噪声越小，它猜的干净图越具体。"
          : at === 0
            ? "起点是纯噪声，每张图的随机数不同。"
            : at < STEPS
              ? "每一步只去掉一部分噪声，不是一下子跳到终点。"
              : "走完了。这个网络很小，有些图认不出是哪个数字。"}
      </LabNote>
    </Lab>
  )
}
