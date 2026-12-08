import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { DIGITS, DIMS, FIT_IMAGES, K_MAX, MAP_BOX, PER_DIGIT, SHOWN, SIZE, kept, reconstruct, type Digit } from "./digits"
import { pct1 } from "./format"
import { inkPaths, LEVELS } from "./pixels"

/*
 * 「把手写数字压成几个数」: 200 handwritten digits from MNIST's test set, each 784 numbers. The reader picks how many
 * of PCA's directions to keep (1…50): six of the digits are put back together from that many numbers each, next to
 * the originals, and the readouts say how much of these 200 images' variance that many directions keep. On the left,
 * every image placed by its first two numbers; the reader can light up one digit's images (the labels are used for
 * that colour only: PCA never saw them).
 *
 * The directions are the first 50 principal components of MNIST's 60 000 training images, computed offline
 * (scripts/data/classic/mnist_pca.py); every coordinate, reconstruction and share here is computed in the browser.
 */

export const LAB_TITLE = "把手写数字压成几个数"
export const K_DEFAULT = 2
/** The 「点亮」 slider's off position. */
const NONE = -1
const LIT_C = trace.data
const OTHER_C = "var(--muted-foreground)"

/** The plain-words state. Exported for the tests. */
export function note(k: number): string {
  const share = kept(k)
  return `每张图从 ${DIMS} 个数压成 ${k} 个，再按这 ${k} 个数还原。这 ${DIGITS.length} 张图的方差（按训练图的平均图算）留下 ${pct1(share)}；丢掉的 ${pct1(1 - share)}，约等于还原图和原图逐个像素之差的平方和占总量的比例。`
}

/** The lit digit's sentence, under the map. Exported for the tests. */
export function mapNote(lit: number | null): string {
  if (lit === null) return "每个点是一张图：横坐标是它的第一个数，纵坐标是第二个数。这张散点图固定用前两个数，不随「保留几个方向」变。用下面的滑条点亮一个数字，看它的图落在哪。"
  return `亮着的是 ${PER_DIGIT} 张「${lit}」。这 ${DIGITS.length} 张图是按 MNIST 自带的答案每个数字各取前 ${PER_DIGIT} 张选出来的，颜色也按答案上；算方向和这两个数时没用到答案。`
}

function Map({ lit }: { lit: number | null }) {
  const W = 260
  const pad = 8
  const k = (W / 2 - pad) / MAP_BOX.half
  const sx = (v: number) => W / 2 + (v - MAP_BOX.mid[0]) * k
  const sy = (v: number) => W / 2 - (v - MAP_BOX.mid[1]) * k
  const order = lit === null ? DIGITS : [...DIGITS.filter((d) => d.label !== lit), ...DIGITS.filter((d) => d.label === lit)]
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className="block h-auto w-full" role="img" aria-label={`${DIGITS.length} 张图按前两个数画在平面上${lit === null ? "" : `，亮着的是「${lit}」`}`}>
      <rect x={pad} y={pad} width={W - 2 * pad} height={W - 2 * pad} fill="none" stroke="var(--border)" />
      <line x1={sx(0)} y1={pad} x2={sx(0)} y2={W - pad} stroke="var(--border)" />
      <line x1={pad} y1={sy(0)} x2={W - pad} y2={sy(0)} stroke="var(--border)" />
      {order.map((d) => {
        const on = lit !== null && d.label === lit
        return <circle key={d.index} cx={sx(d.coords[0])} cy={sy(d.coords[1])} r={on ? 3.6 : 2.6} fill={on ? LIT_C : OTHER_C} opacity={lit === null ? 0.6 : on ? 0.95 : 0.25} />
      })}
    </svg>
  )
}

export function DigitImage({ pixels, label }: { pixels: ArrayLike<number>; label: string }) {
  const paths = inkPaths(pixels, 0, 0, 1, SIZE)
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="block h-auto w-full rounded-sm border" role="img" aria-label={label} shapeRendering="crispEdges">
      {paths.map((p) => (
        <path key={p.level} d={p.d} fill="var(--foreground)" opacity={p.level / LEVELS} />
      ))}
    </svg>
  )
}

function Rebuilt({ k }: { k: number }) {
  const rows: { name: string; img: (d: Digit) => ArrayLike<number> }[] = [
    { name: "原图", img: (d) => d.pixels },
    { name: `用 ${k} 个数还原`, img: (d) => reconstruct(d.coords, k) },
  ]
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {rows.map((row) => (
        <div key={row.name}>
          <p className="m-0 mb-1 text-caption text-muted-foreground">{row.name}</p>
          <div className="grid grid-cols-6 gap-1.5">
            {SHOWN.map((d) => (
              <DigitImage key={d.index} pixels={row.img(d)} label={`${row.name}：「${d.label}」`} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function DigitsLab() {
  const [k, setK] = React.useState(K_DEFAULT)
  const [lit, setLit] = React.useState<number>(NONE)
  const litDigit = lit === NONE ? null : lit
  const share = kept(k)
  return (
    <Lab
      title={LAB_TITLE}
      hint="拖动「保留几个方向」，它只改变「用几个数还原」那一排和下面的方差读数；再点亮一个数字，看它的图在前两个数的平面上落在哪。"
      onReset={() => {
        setK(K_DEFAULT)
        setLit(NONE)
      }}
      actions={
        <Source
          kind="live"
          detail={`图是 MNIST 测试集里每个数字的前 ${PER_DIGIT} 张，共 ${DIGITS.length} 张，每张 ${SIZE} × ${SIZE} 个像素。方向是 MNIST 全部 ${FIT_IMAGES.toLocaleString("en-US")} 张训练图的前 ${K_MAX} 个主成分，由 scripts/data/classic/mnist_pca.py 离线算好（numpy，没有随机数）。每张图的坐标、还原的图和保留的方差，都在你的浏览器里用这些方向当场算。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-start gap-4 @[34rem]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <figure className="m-0 min-w-0">
              <Map lit={litDigit} />
              <figcaption className="mt-1 text-caption text-muted-foreground">{mapNote(litDigit)}</figcaption>
            </figure>
            <Rebuilt k={k} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="保留几个方向" value={k} onChange={(v) => setK(Math.round(v))} min={1} max={K_MAX} step={1} format={(v) => `${Math.round(v)} 个`} color={trace.data} />
        <SliderField label="在图上点亮哪个数字" value={lit} onChange={(v) => setLit(Math.round(v))} min={NONE} max={9} step={1} format={(v) => (Math.round(v) < 0 ? "不点" : `「${Math.round(v)}」`)} color={LIT_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="每张图用几个数" value={`${k}`} sub={`原来 ${DIMS} 个`} />
        <Readout label="保留的方差" value={pct1(share)} color={trace.good} sub={`这 ${DIGITS.length} 张图，按训练图平均图算`} />
        <Readout label="丢掉的方差" value={pct1(1 - share)} color={trace.error} />
      </LabReadouts>
      <LabNote>{note(k)}</LabNote>
    </Lab>
  )
}
