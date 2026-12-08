import * as React from "react"
import { ArrowLeftRight } from "lucide-react"
import { Button, ControlField, Lab, LabControls, LabNote, LabStage, Segmented, Source, trace } from "@/lab"
import { vec } from "./format"
import { F_POINTS, LAB2_START, STEP_IDS, TRANSFORMS, column, compose, moveAll, sameMat, type TransformId } from "./matrices"
import { MatrixView } from "./MatrixLab"
import { StrokesOf, TransformedGrid } from "./matrix-plane"
import { planeOf, type PlaneFrame } from "./plane"

/*
 * 「先做哪一个」: two steps, each one of four transforms; the F is moved by the first, then by the second. The two
 * matrices are multiplied into one (the later on the left), and that one matrix moves the F straight to the same
 * place. The other order is drawn faintly beside it, with its own product, so whether the order matters for this
 * pair can be seen and read off: for most pairs it does; stretching across and flipping upside down commute.
 */

export const LAB_TITLE = "先做哪一个"
/** The button that swaps the two steps (the film names it). */
export const SWAP_LABEL = "换个顺序"
const BOTH_C = trace.weights
const OTHER_C = trace.third

/** Wide enough for the F after any two of the four steps, in either order (x −4…6, y −2…3; the tests check). */
export const FRAME: PlaneFrame = { x: [-4.5, 6.5], y: [-2.5, 3.5], unit: 34, pad: 6 }
const SHORT: Record<TransformId, string> = { identity: "不动", stretch: "横着拉长", rotate: "转 90°", shear: "剪切", flip: "上下翻转", squash: "压扁" }

/** Both orders of two steps, as matrices and as where the F goes. Exported for the tests. */
export function orders(first: TransformId, second: TransformId) {
  const A = TRANSFORMS[first].W
  const B = TRANSFORMS[second].W
  const product = compose(B, A)
  const swapped = compose(A, B)
  return {
    A,
    B,
    product,
    swapped,
    same: sameMat(product, swapped),
    afterFirst: moveAll(A, F_POINTS),
    twoSteps: moveAll(B, moveAll(A, F_POINTS)),
    oneStep: moveAll(product, F_POINTS),
    otherOrder: moveAll(swapped, F_POINTS),
  }
}

/** The plain-words reading. Exported for the tests. */
export function note(first: TransformId, second: TransformId): string {
  const o = orders(first, second)
  const pair = `先${TRANSFORMS[first].verb}、再${TRANSFORMS[second].verb}`
  const cols = (m: typeof o.product) => `${vec(column(m, 0))}、${vec(column(m, 1))}`
  if (first === second) return `同一步做两次，顺序无所谓。合成的矩阵两列是 ${cols(o.product)}：(1, 0)、(0, 1) 走完两步落在这里。`
  if (o.same) return `${pair}，和反过来做，合成的是同一个矩阵：这一对换了顺序也一样。多数组合不是这样。`
  return `${pair}，合成的矩阵两列是 ${cols(o.product)}；反过来做是 ${cols(o.swapped)}。换了顺序，是另一个变换，F 最后的样子也不一样。`
}

function Picture({ first, second }: { first: TransformId; second: TransformId }) {
  const p = planeOf(FRAME)
  const clip = React.useId()
  const o = orders(first, second)
  return (
    <svg viewBox={`0 0 ${p.W} ${p.H}`} className="block h-auto w-full" role="img" aria-label={`先${TRANSFORMS[first].verb}、再${TRANSFORMS[second].verb}：F 的五个点落到 ${o.oneStep.map((v) => vec(v)).join("、")}`}>
      <defs>
        <clipPath id={clip}>
          <rect x={FRAME.pad} y={FRAME.pad} width={p.W - 2 * FRAME.pad} height={p.H - 2 * FRAME.pad} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <TransformedGrid frame={FRAME} plane={p} W={[[1, 0], [0, 1]]} reach={6} stroke="var(--border)" strokeWidth={0.75} />
        <StrokesOf plane={p} pts={F_POINTS} stroke="var(--faint-foreground)" strokeWidth={2} strokeDasharray="4 3" />
        {!o.same && <StrokesOf plane={p} pts={o.otherOrder} stroke={OTHER_C} strokeWidth={2.5} strokeDasharray="5 4" opacity={0.8} />}
        <StrokesOf plane={p} pts={o.oneStep} stroke={BOTH_C} strokeWidth={4.5} />
        <circle cx={p.sx(0)} cy={p.sy(0)} r={3} fill="var(--foreground)" />
      </g>
    </svg>
  )
}

export function OrderLab() {
  const [first, setFirst] = React.useState<TransformId>(LAB2_START.first)
  const [second, setSecond] = React.useState<TransformId>(LAB2_START.second)
  const o = orders(first, second)
  const options = STEP_IDS.map((id) => ({ value: id, label: SHORT[id] }))
  return (
    <Lab
      title={LAB_TITLE}
      hint="选两步，再点「换个顺序」。盯住两样：F 最后落在哪；两个顺序乘出来的矩阵是不是同一个。"
      onReset={() => {
        setFirst(LAB2_START.first)
        setSecond(LAB2_START.second)
      }}
      actions={<Source kind="live" detail="四种变换的矩阵和 F 的五个点是固定的输入，和课文、片子取自 matrices.ts 里的同一份；两个矩阵相乘、矩阵乘 F，都在你的浏览器里当场算（逐列用引擎的 matVec）。两步分开走和合成一个矩阵一步走，落点在测试里逐点核对过。" />}
    >
      <LabStage>
        <div className="@container flex flex-col gap-3">
          <figure className="m-0 min-w-0">
            <Picture first={first} second={second} />
            <figcaption className="mt-1 text-caption text-muted-foreground">
              灰色虚线是原来的 F；粗线是按这个顺序两步做完{o.same ? "（换个顺序也落在这里）" : "；彩色虚线是换个顺序的结果"}
            </figcaption>
          </figure>
          <div className="grid gap-3 text-small @[34rem]:grid-cols-2">
            <div>
              <p className="m-0 text-caption text-muted-foreground">合成一个矩阵：向量竖着写时，后做的写在左边</p>
              <p className="m-0 mt-1 flex flex-wrap items-center gap-1.5">
                <MatrixView W={o.B} />
                <span className="text-muted-foreground">×</span>
                <MatrixView W={o.A} />
                <span className="text-muted-foreground">=</span>
                <MatrixView W={o.product} />
              </p>
              <p className="m-0 mt-1 text-caption text-muted-foreground">
                {SHORT[second]} × {SHORT[first]}：这一个矩阵乘 F，落点和分两步走一样
              </p>
            </div>
            <div>
              <p className="m-0 text-caption text-muted-foreground">换个顺序</p>
              <p className="m-0 mt-1 flex flex-wrap items-center gap-1.5">
                <MatrixView W={o.A} />
                <span className="text-muted-foreground">×</span>
                <MatrixView W={o.B} />
                <span className="text-muted-foreground">=</span>
                <MatrixView W={o.swapped} />
              </p>
              <p className="m-0 mt-1 text-caption" style={{ color: o.same ? undefined : OTHER_C }}>
                {SHORT[first]} × {SHORT[second]}：{o.same ? "和上面是同一个矩阵" : "和上面不是同一个矩阵"}
              </p>
            </div>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="先做" className="col-span-full">
          <Segmented aria-label="先做哪一步" size="sm" value={first} onValueChange={(v) => setFirst(v as TransformId)} options={options} />
        </ControlField>
        <ControlField label="再做" className="col-span-full">
          <Segmented aria-label="再做哪一步" size="sm" value={second} onValueChange={(v) => setSecond(v as TransformId)} options={options} />
        </ControlField>
        <ControlField label="顺序" className="col-span-full">
          <div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setFirst(second)
                setSecond(first)
              }}
            >
              <ArrowLeftRight aria-hidden className="size-4" />
              {SWAP_LABEL}
            </Button>
          </div>
        </ControlField>
      </LabControls>
      <LabNote>{note(first, second)}</LabNote>
    </Lab>
  )
}

