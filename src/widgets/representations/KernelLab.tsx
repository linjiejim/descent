import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Select, SliderField, Source, fixed } from "@/lab"
import { CELL_VALUES, K, PIXELS, SIZE, applyAt, convolve, maxAbs, nextCell, sharedWeights, strongest, type Kernel } from "./cnn"
import { DIGITS, NET, digitOf } from "./data"
import { CHOICES, CUSTOM, DEFAULT_DIGIT, DEFAULT_KERNEL, choice, kernelOf } from "./kernels"
import { Frame, ImageCells, KERNEL_C, MapCells, MARK_C, WindowBox, cellAt } from "./pics"

/*
 * 「核在图上滑一遍」: one 3×3 kernel, one digit. The reader puts the window anywhere on the picture (drag on either
 * picture, or the two sliders) and sees the nine products and their sum; the map on the right is that sum at every
 * position. The kernel is one of the hand-written ones, one of the eight a tiny network learned, or nine numbers the
 * reader clicks together.
 */

export const LAB_TITLE = "核在图上滑一遍"

const f2 = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : fixed(v, 2))
const DIGIT_OPTIONS = DIGITS.map((d) => ({ value: String(d.label), label: `手写的 ${d.label}` }))
const KERNEL_OPTIONS = [...CHOICES.map((c) => ({ value: c.id, label: c.label })), { value: CUSTOM, label: "自己点出来的" }]
/** The nine numbers of a kernel for display: whole numbers as they are, others to two decimals. */
const kw = (v: number) => (Number.isInteger(v) ? String(v).replace("-", "−") : f2(v))

/** Where the window opens: on the strongest response of the opening kernel and digit. */
export function startWindow(): [number, number] {
  const s = strongest(convolve(digitOf(DEFAULT_DIGIT).img, kernelOf(DEFAULT_KERNEL, [])))
  return [s.r, s.c]
}

/** The plain-words state. Exported for the tests. */
export function note(patch: number[], sum: number, kernel: Kernel): { tone: "neutral" | "good" | "warn"; text: string } {
  const ink = Math.max(...patch)
  if (kernel.every((v) => v === 0)) return { tone: "warn", text: "核里九个数全是 0：不管窗口下面是什么，结果都是 0。" }
  if (patch.every((v) => v === 0)) return { tone: "neutral", text: "窗口下面一点笔画也没有，九个乘积全是 0，结果是 0：核在空白的地方什么也「看不到」。" }
  const pos = patch.reduce((a, v, i) => a + Math.max(0, v * kernel[i]), 0)
  const neg = patch.reduce((a, v, i) => a + Math.max(0, -v * kernel[i]), 0)
  if (Math.abs(sum) < 0.005 && pos > 0 && neg > 0) return { tone: "neutral", text: `窗口下面有笔画，正乘积的和（${f2(pos)}）和负乘积的绝对值之和（${f2(neg)}）几乎一样大，合计约等于 0。` }
  if (ink < 0.02) return { tone: "neutral", text: `窗口下面的笔画很淡（最浓的格子灰度 ${f2(ink)}），乘积都很小，合计 ${f2(sum)}。` }
  if (Math.abs(sum) < 0.005) return { tone: "neutral", text: `窗口下面有笔画，但乘出来的数都很小，合计约等于 0（${f2(sum)}）。` }
  if (sum > 0) return { tone: "good", text: `结果是正的（${f2(sum)}）：正乘积的和（${f2(pos)}）比负乘积的绝对值之和（${f2(neg)}）大。` }
  return { tone: "neutral", text: `结果是负的（${f2(sum)}）：负乘积的绝对值之和（${f2(neg)}）比正乘积的和（${f2(pos)}）大。` }
}

function Cell3({ values, color, strong, onClick, labels }: { values: number[]; color?: string; strong?: boolean; onClick?: (i: number) => void; labels?: string[] }) {
  return (
    <div className="grid grid-cols-3 gap-px rounded-md border bg-border p-px tabular text-small" style={{ width: "9.2rem" }}>
      {values.map((v, i) => {
        const text = kw(v)
        const base = "flex h-8 items-center justify-center bg-background"
        return onClick ? (
          <button
            key={i}
            type="button"
            className={`${base} font-medium hover:bg-accent`}
            style={{ color }}
            aria-label={`${labels?.[i] ?? `第 ${i + 1} 格`}：${text}，点一下换成下一个数`}
            onClick={() => onClick(i)}
          >
            {text}
          </button>
        ) : (
          <div key={i} className={base} style={{ color: strong ? color : "var(--foreground)", fontWeight: strong ? 600 : 400 }}>
            {text}
          </div>
        )
      })}
    </div>
  )
}

export function KernelLab() {
  const [label, setLabel] = React.useState(DEFAULT_DIGIT)
  const [kid, setKid] = React.useState(DEFAULT_KERNEL)
  const [custom, setCustom] = React.useState<Kernel>(choice("vertical")!.weights)
  const [[r, c], setPos] = React.useState<[number, number]>(startWindow)
  const dragging = React.useRef(false)
  const imgRef = React.useRef<SVGSVGElement>(null)
  const mapRef = React.useRef<SVGSVGElement>(null)

  const img = digitOf(label).img
  const kernel = kernelOf(kid, custom)
  const map = React.useMemo(() => convolve(img, kernel), [img, kernel])
  const norm = maxAbs(map) || 1
  const here = applyAt(img, kernel, r, c)
  const best = strongest(map)
  const n = note(here.patch, here.sum, kernel)
  const desc = kid === CUSTOM ? "自己点出来的核" : choice(kid)?.gist

  const pick = (ref: React.RefObject<SVGSVGElement | null>) => (e: React.PointerEvent<SVGSVGElement>) => {
    const p = cellAt(e, ref.current, SIZE)
    if (p) setPos(p)
  }
  const down = (ref: React.RefObject<SVGSVGElement | null>) => (e: React.PointerEvent<SVGSVGElement>) => {
    dragging.current = true
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    pick(ref)(e)
  }
  const move = (ref: React.RefObject<SVGSVGElement | null>) => (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragging.current) pick(ref)(e)
  }
  const up = () => (dragging.current = false)

  const clickCell = (i: number) => {
    // starting from a ready-made kernel, the first click copies it into the reader's own and changes that cell
    const from = kid === CUSTOM ? custom : kernel
    const next = from.map((v, j) => (j === i ? nextCell(v) : v))
    setCustom(next)
    setKid(CUSTOM)
  }
  const reset = () => {
    setLabel(DEFAULT_DIGIT)
    setKid(DEFAULT_KERNEL)
    setCustom(choice("vertical")!.weights)
    setPos(startWindow())
  }

  return (
    <Lab
      title={LAB_TITLE}
      hint="在左边的图或右边的特征图上拖，窗口跟着走；换核、换数字，再看一遍。盯住两样：窗口下面是空白时，结果是多少；同一个核在笔画的不同地方，结果有什么不同。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`图是 MNIST 测试集里的十张手写数字（scripts/data/representations/cnn.py 取出）。卷积在你的浏览器里当场算，边上补一圈 0，输出和输入一样大。「学出来的」八个核，来自同一个脚本训练的小网络（一层 3×3 卷积，8 个核，在 MNIST 的前 ${NET.trainImages} 张训练图上训练 ${NET.epochs} 轮，随机种子 ${NET.seed}）；这里只用它们的 3×3 个权重，没有算偏置，也没有接 ReLU。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[32rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <Frame
                label={`手写的 ${label}，窗口在第 ${r + 1} 行第 ${c + 1} 列`}
                svgRef={imgRef}
                interactive
                onPointerDown={down(imgRef)}
                onPointerMove={move(imgRef)}
                onPointerUp={up}
              >
                <ImageCells img={img} />
                <WindowBox r={r} c={c} />
              </Frame>
              <figcaption className="mt-1 text-caption text-muted-foreground">图：手写的 {label}，28 × 28 个格子；框是核现在贴着的 3 × 3 窗口</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Frame label={`特征图，第 ${r + 1} 行第 ${c + 1} 列的结果是 ${f2(here.sum)}`} svgRef={mapRef} interactive onPointerDown={down(mapRef)} onPointerMove={move(mapRef)} onPointerUp={up}>
                <MapCells map={map} norm={norm} />
                <WindowBox r={r} c={c} span={1} width={0.3} />
                <circle cx={best.c + 0.5} cy={best.r + 0.5} r={1.1} fill="none" stroke={MARK_C} strokeWidth={0.2} pointerEvents="none" />
              </Frame>
              <figcaption className="mt-1 text-caption text-muted-foreground">特征图：核在每个位置的结果。蓝绿是正，橙色是负，颜色越浓绝对值越大；黄圈是数值最大的一格</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <div className="flex flex-wrap items-start gap-x-5 gap-y-3 px-1 pt-3 text-small">
        <div>
          <p className="m-0 mb-1 text-caption text-muted-foreground">窗口下的 9 个值（0 无笔画，1 最浓）</p>
          <Cell3 values={here.patch} />
        </div>
        <div className="flex h-8 items-center self-end text-muted-foreground" aria-hidden>
          ×
        </div>
        <div>
          <p className="m-0 mb-1 text-caption text-muted-foreground">核：9 个权重（点一格换数，其余格不变）</p>
          <Cell3 values={[...kernel]} color={KERNEL_C} strong onClick={clickCell} labels={Array.from({ length: K * K }, (_, i) => `核的第 ${Math.floor(i / 3) + 1} 行第 ${(i % 3) + 1} 列`)} />
        </div>
        <div className="flex h-8 items-center self-end text-muted-foreground" aria-hidden>
          =
        </div>
        <div>
          <p className="m-0 mb-1 text-caption text-muted-foreground">对应相乘，再把 9 个乘积加起来（显示时各项四舍五入，合计用原值加）</p>
          <Cell3 values={here.products} />
          <p className="tabular m-0 mt-1">
            合计 <span className="font-semibold" style={{ color: KERNEL_C }}>{f2(here.sum)}</span>
          </p>
        </div>
      </div>
      <LabControls columns={2}>
        <ControlField label="数字">
          <Select options={DIGIT_OPTIONS} value={String(label)} onValueChange={(v) => setLabel(Number(v))} aria-label="换一个数字" />
        </ControlField>
        <ControlField label="核">
          <Select options={KERNEL_OPTIONS} value={kid} onValueChange={setKid} aria-label="换一个核" />
        </ControlField>
        <SliderField label="窗口的行" value={r + 1} onChange={(v) => setPos([Math.min(SIZE - 1, Math.max(0, Math.round(v) - 1)), c])} min={1} max={SIZE} step={1} format={(v) => String(Math.round(v))} />
        <SliderField label="窗口的列" value={c + 1} onChange={(v) => setPos([r, Math.min(SIZE - 1, Math.max(0, Math.round(v) - 1))])} min={1} max={SIZE} step={1} format={(v) => String(Math.round(v))} />
      </LabControls>
      <LabReadouts>
        <Readout label="这一格的结果" value={f2(here.sum)} color={KERNEL_C} sub={`第 ${r + 1} 行第 ${c + 1} 列`} />
        <Readout label="整张图最大的一格" value={f2(best.value)} color={MARK_C} sub={`第 ${best.r + 1} 行第 ${best.c + 1} 列`} />
        <Readout label="这一层用到的权重" value={`${sharedWeights()} 个`} sub={`每个位置都是这 ${sharedWeights()} 个`} />
        <Readout label="算了多少个位置" value={`${PIXELS} 个`} sub="同一个核，同一套权重" />
      </LabReadouts>
      <p className="m-0 px-1 pt-2 text-caption text-muted-foreground">{desc}</p>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}

/** For the tests: the values a kernel cell cycles through. */
export const CYCLE = CELL_VALUES
