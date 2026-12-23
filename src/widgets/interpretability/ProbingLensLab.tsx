import * as React from "react"
import { Lab, LabNote, LabStage, Segmented, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { SamplingBars } from "../inference/SamplingBars"
import { LAYER_NAMES, type Layer } from "./interp-activations"
import { LENS_TEXTS, lensTop } from "./probing-lens"

export const LAB_TITLE = "中途就让它交卷"

function Lens({ play }: { play: PlayModel }) {
  const [text, setText] = React.useState<string>(LENS_TEXTS[0])
  const tops = React.useMemo(() => ([0, 1, 2] as Layer[]).map((l) => lensTop(play, text, l)), [play, text])
  const max = Math.max(...tops.flatMap((t) => t.map((b) => b.p)))
  return (
    <LabStage>
      <div className="flex flex-col gap-3">
        <Segmented aria-label="前文" size="sm" value={text} onValueChange={setText} options={LENS_TEXTS.map((t) => ({ value: t, label: t }))} />
        <div className="grid gap-4 @2xl:grid-cols-3">
          {tops.map((bars, l) => (
            <div key={l}>
              <p className="mb-2 mt-0 text-small font-medium">{LAYER_NAMES[l]}{l === 2 ? "（真正的输出）" : ""}</p>
              <SamplingBars bars={bars} max={max} label={`${LAYER_NAMES[l]}读出的前四个字`} />
            </div>
          ))}
        </div>
        <LabNote>
          前文最后一个是「{Array.from(text).at(-1)}」。进第 1 层之前读出的第一名是「{tops[0][0].ch}」，两层之后是「{tops[2][0].ch}」。
        </LabNote>
      </div>
    </LabStage>
  )
}

export function ProbingLensLab() {
  return (
    <Lab title={LAB_TITLE} hint="把某一层最后那个位置的向量，直接交给模型的输出层。" actions={<Source kind="live" detail="序章的唐诗小 GPT：取该层的向量，做最后那次归一化，再和字的向量表做点积、过 softmax。前两栏是这种读法的结果，不是模型在那一层真的给出过的输出。" />}>
      <ModelGate>{(play) => <Lens play={play} />}</ModelGate>
    </Lab>
  )
}
