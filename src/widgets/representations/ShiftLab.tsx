import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Select, SliderField, Source, fixed } from "@/lab"
import { POOLED, maxAbs } from "./cnn"
import { DIGITS, NET, digitOf } from "./data"
import { CHOICES, DEFAULT_DIGIT, DEFAULT_KERNEL, choice } from "./kernels"
import { Frame, ImageCells, KERNEL_C, MapCells, MARK_C } from "./pics"
import { MAX_SHIFT, TOTAL_PIXELS, pooledMismatch, pooledNearest, shiftReport, type ShiftReport } from "./shifting"

/*
 * 「把图挪一挪」: one digit, one kernel, and a picture the reader moves by whole pixels. Three pictures side by side:
 * the moved image, its feature map, and the feature map pooled 2 × 2. The readouts measure each against the unmoved
 * picture: how many pixels changed, whether the feature map is the old one moved (it is, to the last digit), and
 * whether the pooled map is.
 */

export const LAB_TITLE = "把图挪一挪"
/** Opens at two pixels right: a whole pooling block, so the third picture shows the exact case first. */
export const START = { dx: 2, dy: 0 }

const f3 = (v: number) => fixed(v, 3)
const f2 = (v: number) => fixed(v, 2)
const DIGIT_OPTIONS = DIGITS.map((d) => ({ value: String(d.label), label: `手写的 ${d.label}` }))
const KERNEL_OPTIONS = CHOICES.map((c) => ({ value: c.id, label: c.label }))
const dir = (dx: number, dy: number) => {
  const parts: string[] = []
  if (dx !== 0) parts.push(`${dx > 0 ? "右" : "左"} ${Math.abs(dx)} 格`)
  if (dy !== 0) parts.push(`${dy > 0 ? "下" : "上"} ${Math.abs(dy)} 格`)
  return parts.length ? parts.join("、") : "没挪"
}
const blockDir = (n: { bx: number; by: number }) => {
  const parts: string[] = []
  if (n.bx !== 0) parts.push(`往${n.bx > 0 ? "右" : "左"}挪 ${Math.abs(n.bx)} 块`)
  if (n.by !== 0) parts.push(`往${n.by > 0 ? "下" : "上"}挪 ${Math.abs(n.by)} 块`)
  return parts.length ? parts.join("、") : "留在原位"
}
const at = (r: number, c: number) => `（第 ${r + 1} 行第 ${c + 1} 列）`

/** The plain-words state. Exported for the tests. */
export function note(rep: ShiftReport): { tone: "neutral" | "good" | "warn"; text: string } {
  if (rep.dx === 0 && rep.dy === 0) return { tone: "neutral", text: "图没挪。拖上面的两个滑条，看特征图和池化图怎么变。" }
  const first = `图往${dir(rep.dx, rep.dy)}挪，784 格里有 ${rep.changedPixels} 格的灰度变化超过 0.1；特征图是原来那张整体挪了同样的格数（这些图的笔画和响应都留在画面里），挪回来和原来的最大差是 ${f3(rep.mapGap)}。`
  if (rep.aligned)
    return {
      tone: "good",
      text: `${first}横竖挪的格数都是池化块宽的整数倍，原来的池化图${blockDir({ bx: rep.dx / 2, by: rep.dy / 2 })}就能对上，最大差 ${f3(rep.pooledGap ?? 0)}。`,
    }
  return {
    tone: "warn",
    text: `${first}但挪的格数不是池化块宽（2 格）的整数倍（横竖要分别看）：2 × 2 的分块变了，池化图对不上原来那张整块挪一下，向下、向上取整的整块挪法里最接近的，最大差还有 ${f3(pooledMismatch(rep))}。`,
  }
}

export function ShiftLab() {
  const [label, setLabel] = React.useState(DEFAULT_DIGIT)
  const [kid, setKid] = React.useState(DEFAULT_KERNEL)
  const [dx, setDx] = React.useState(START.dx)
  const [dy, setDy] = React.useState(START.dy)
  const img = digitOf(label).img
  const kernel = choice(kid)?.weights ?? CHOICES[0].weights
  const rep = React.useMemo(() => shiftReport(img, kernel, dx, dy), [img, kernel, dx, dy])
  const norm = maxAbs(rep.base.map) || 1
  const normPooled = maxAbs(rep.base.pooled) || 1
  const n = note(rep)
  const comparison = pooledNearest(rep)
  const unmoved = dx === 0 && dy === 0

  return (
    <Lab
      title={LAB_TITLE}
      hint="用两个滑条把数字挪几格。盯住三样：像素变了多少，特征图是不是原来那张挪了位置，池化图什么时候对得上（淡的是没挪的图，作位置参考）。"
      onReset={() => {
        setLabel(DEFAULT_DIGIT)
        setKid(DEFAULT_KERNEL)
        setDx(START.dx)
        setDy(START.dy)
      }}
      actions={
        <Source
          kind="live"
          detail={`图是 MNIST 测试集里的十张手写数字（scripts/data/representations/cnn.py 取出）。横竖各挪 ${MAX_SHIFT} 格以内，笔画和响应都留在画面里，空出来的地方补 0。卷积的核每次挪一格，边上补一圈 0，点积后不加偏置，也不做 ReLU。最大池化每次跨 2 格，各取一个 2 × 2 块的最大值。两步都在浏览器里当场算。「学出来的」核来自同一个脚本训练的小网络（种子 ${NET.seed}）。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[30rem]:grid-cols-3">
            <figure className="m-0 min-w-0">
              <Frame label={`手写的 ${label}，${dir(dx, dy)}`}>
                {!unmoved && <ImageCells img={img} color="var(--muted-foreground)" opacity={0.3} />}
                <ImageCells img={rep.moved} />
              </Frame>
              <figcaption className="mt-1 text-caption text-muted-foreground">图{unmoved ? "" : `（浅色是原来的位置）`}</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Frame label="特征图">
                {!unmoved && <MapCells map={rep.base.map} norm={norm} opacity={0.25} />}
                <MapCells map={rep.map} norm={norm} />
                <circle cx={rep.best.c + 0.5} cy={rep.best.r + 0.5} r={1.1} fill="none" stroke={MARK_C} strokeWidth={0.2} />
              </Frame>
              <figcaption className="mt-1 text-caption text-muted-foreground">特征图{unmoved ? "" : `（淡的是没挪时的）`}；黄圈圈出数值最大的一格，并列时圈一格</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Frame size={POOLED} label="池化后的图">
                {!unmoved && <MapCells map={rep.base.pooled} size={POOLED} norm={normPooled} opacity={0.25} />}
                <MapCells map={rep.pooled} size={POOLED} norm={normPooled} />
              </Frame>
              <figcaption className="mt-1 text-caption text-muted-foreground">池化后：不重叠的 2 × 2 取最大，14 × 14{unmoved ? "" : "（淡的是没挪的图池化后）"}</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="往右挪" value={dx} onChange={(v) => setDx(Math.round(v))} min={-MAX_SHIFT} max={MAX_SHIFT} step={1} format={(v) => (v === 0 ? "0 格" : `${v > 0 ? "右" : "左"} ${Math.abs(v)} 格`)} color={KERNEL_C} />
        <SliderField label="往下挪" value={dy} onChange={(v) => setDy(Math.round(v))} min={-MAX_SHIFT} max={MAX_SHIFT} step={1} format={(v) => (v === 0 ? "0 格" : `${v > 0 ? "下" : "上"} ${Math.abs(v)} 格`)} color={KERNEL_C} />
        <ControlField label="数字">
          <Select options={DIGIT_OPTIONS} value={String(label)} onValueChange={(v) => setLabel(Number(v))} aria-label="换一个数字" />
        </ControlField>
        <ControlField label="核">
          <Select options={KERNEL_OPTIONS} value={kid} onValueChange={setKid} aria-label="换一个核" />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="灰度变化超过 0.1 的格子" value={`${rep.changedPixels} / ${TOTAL_PIXELS}`} sub="和没挪的图比，同一个位置，灰度取值 0–1" />
        <Readout label="特征图挪回来的差" value={f3(rep.mapGap)} color={KERNEL_C} sub="和原来那张的最大差" />
        <Readout label="池化图对得上吗" value={rep.pooledGap === null ? `差 ${f3(comparison.gap)}` : f3(rep.pooledGap)} sub={`原来的池化图${blockDir(comparison)}，再比最大差`} />
        <Readout label="特征图里的最大数值" value={f2(rep.best.value)} color={MARK_C} sub={`${at(rep.best.r, rep.best.c)}，没挪时 ${f2(rep.bestBase.value)}${at(rep.bestBase.r, rep.bestBase.c)}`} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}


