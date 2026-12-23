import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabStage, Segmented, SliderField, Source, trace } from "@/lab"
import { DigitGrid } from "./diffusion-draw"
import { Bars } from "./LatentStations"
import { LATENT, MAX_NUDGE, latentScale, roundTrip } from "./latent-core"

export const LAB_TITLE = "压成 16 个数，再解回来"

export function LatentRoundTripLab() {
  const [digit, setDigit] = React.useState(3)
  const [slot, setSlot] = React.useState(1)
  const [nudge, setNudge] = React.useState(0)
  const { image, latent, shownLatent, back } = React.useMemo(() => roundTrip(digit, slot - 1, nudge), [digit, slot, nudge])
  return (
    <Lab title={LAB_TITLE} hint="真实手写数字进编码器，16 个数出来，再交给解码器。动其中一个数看图怎么变。" actions={<Source kind="live" detail="小自编码器，在 MNIST（缩到 14×14）上离线训练；测试集里的真实数字；前向在浏览器里现场算。" />}>
      <LabStage>
        <div className="flex flex-wrap items-center justify-center gap-6">
          <figure className="m-0 flex flex-col items-center gap-1">
            <DigitGrid images={image} columns={1} label="原图" />
            <figcaption className="text-caption text-muted-foreground">原图，196 个数</figcaption>
          </figure>
          <div className="w-full max-w-sm">
            <Bars values={shownLatent} color={trace.weights} label={`${LATENT} 个潜变量`} scale={latentScale} />
            <p className="m-0 tabular text-center text-caption text-muted-foreground">第 {slot} 个潜变量：{latent[slot - 1].toFixed(2)} → {shownLatent[slot - 1].toFixed(2)}</p>
          </div>
          <figure className="m-0 flex flex-col items-center gap-1">
            <DigitGrid images={back} columns={1} label="解码回来的图" />
            <figcaption className="text-caption text-muted-foreground">解码回来</figcaption>
          </figure>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="哪个数字">
          <Segmented aria-label="哪个数字" size="sm" value={String(digit)} onValueChange={(v) => setDigit(Number(v))} options={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ value: String(d), label: String(d) }))} />
        </ControlField>
        <SliderField label="动第几个数" value={slot} min={1} max={LATENT} step={1} onChange={(v) => setSlot(Math.round(v))} />
        <SliderField label="加多少" value={nudge} min={-MAX_NUDGE} max={MAX_NUDGE} step={0.5} onChange={setNudge} />
      </LabControls>
      <LabNote>{nudge === 0 ? "解码回来的图和原图像，但糊一些：196 个数压成 16 个，细节丢了。" : `第 ${slot} 个数加了 ${nudge}。单个数往往不对应「粗细」「倾斜」这样好说的东西。`}</LabNote>
    </Lab>
  )
}
