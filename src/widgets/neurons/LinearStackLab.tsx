import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source, SwitchField, trace } from "@/lab"
import { STACK, f2, lineText, stackView, type StackView } from "./nonlinearity"

/*
 * 「叠几层线性层」: one number in, one number out, three numbers wide in between. The reader picks how many linear
 * layers (2 to 5), whether a ReLU sits between them, and which of a few seeded weight draws. The solid line is the
 * network worked layer by layer; the dashed one is the single layer its matrices multiply into (nonlinearity.ts merge).
 * With no gate the two lie on each other at every depth and for every draw; with ReLU the solid one bends.
 */

export const STACK_TITLE = "叠几层线性层"
export const STACK_LABELS = { net: "一层一层算", merged: "按不加门算", skipped: "按不加门算", gate: "层与层之间加 ReLU", draw: "换一组权重" } as const
export const NET_C = trace.data
export const MERGED_C = trace.weights

/** The shapes of the matrices multiplied into one, the later layer on the left: "1×3 · 3×3 · 3×1". */
export function shapes(nLayers: number): string {
  const w = STACK.width
  const sizes = [1, ...Array<number>(nLayers - 1).fill(w), 1]
  const mats = sizes.slice(1).map((out, i) => `${out}×${sizes[i]}`)
  return mats.reverse().join(" · ")
}

/** The gap as the page writes it: six decimals, so "no gap" reads as 0.000000 and not as a rounded-away difference. */
export const gapText = (v: number) => (v < 5e-7 ? "0.000000" : v < 0.01 ? v.toFixed(6) : f2(v))

/** The plain-words state. Exported for the tests. */
export function stackNote(v: StackView, nLayers: number, gate: boolean): { tone: "neutral" | "good" | "warn"; text: string } {
  if (!gate)
    return {
      tone: "neutral",
      text: `不加门：${nLayers} 层线性层，实线和虚线处处重合（最大相差 ${gapText(v.maxGap)}）。整个网络约等于「乘 ${f2(v.a)}，加 ${f2(v.c)}」：一条直线（系数这里只写两位小数）。`,
    }
  return {
    tone: "warn",
    text: `层与层之间加了 ReLU：实线在这一段里拐了 ${v.bends} 个弯，和虚线（去掉 ReLU，保留乘矩阵和偏置，也就是按不加门算）最大相差 ${gapText(v.maxGap)}。拐了弯的线，写不成「乘几加几」；这一组权重，合不成一层。`,
  }
}

/** A y range that holds both lines across the picture, with a little air. */
function yRange(v: StackView): [number, number] {
  const [x0, x1] = STACK.x
  const all = [...v.ys, v.a * x0 + v.c, v.a * x1 + v.c]
  let lo = Math.min(...all)
  let hi = Math.max(...all)
  if (hi - lo < 1) {
    const mid = (hi + lo) / 2
    lo = mid - 0.5
    hi = mid + 0.5
  }
  const pad = (hi - lo) * 0.08
  return [Math.floor((lo - pad) * 2) / 2, Math.ceil((hi + pad) * 2) / 2]
}

export function LinearStackLab() {
  const [nLayers, setNLayers] = React.useState<number>(STACK.layers.start)
  const [gate, setGate] = React.useState(false)
  const [draw, setDraw] = React.useState(0)
  const seed = STACK.seeds[draw]
  const v = stackView(seed, nLayers, gate ? "relu" : "none")
  const [ylo, yhi] = yRange(v)
  const n = stackNote(v, nLayers, gate)
  const points = v.xs.map((x, i) => [x, v.ys[i]] as const)
  return (
    <Lab
      title={STACK_TITLE}
      hint="一个数进，一个数出，中间每层 3 个数；滑条数的是乘矩阵、加一串数的线性层，门不算一层。改层数、开关 ReLU、换权重，盯住实线和虚线什么时候重合。"
      onReset={() => {
        setNLayers(STACK.layers.start)
        setGate(false)
        setDraw(0)
      }}
      actions={
        <Source
          kind="live"
          detail={`每一层是一个矩阵加一串数，权重在 ±${STACK.weightRange}、偏置在 ±${STACK.biasRange} 之间，由带种子的随机数抽出。可换的 ${STACK.seeds.length} 组（种子 ${STACK.seeds.join("、")}）是从种子 1 往后挑的：叠 2 到 5 层时，不加门的直线，斜率的绝对值都至少 0.25（向上或向下都行），加 ReLU 时在 −3 到 3 之间至少拐一个弯、高低差不小于 0.5，免得画出一条几乎平的线。实线一层一层算，虚线（按不加门算）先把矩阵乘起来、偏置合起来再算，图上的最大相差、拐了几个弯，按 1201 个采样点估，都在你的浏览器里当场算。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[34rem]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <Plot
              x={{ min: STACK.x[0], max: STACK.x[1], label: "输入 x" }}
              y={{ min: ylo, max: yhi, label: "输出" }}
              series={[
                { points, label: STACK_LABELS.net, color: NET_C, width: 2.5 },
                { fn: (x) => v.a * x + v.c, label: gate ? STACK_LABELS.skipped : STACK_LABELS.merged, color: MERGED_C, dashed: true, width: 2 },
              ]}
              height={240}
              ariaLabel={`${nLayers} 层线性层${gate ? "，层间加 ReLU" : ""}：${STACK_LABELS.net}和${STACK_LABELS.merged}`}
            />
            <div className="flex min-w-0 flex-col gap-3 text-small">
              <div>
                <p className="m-0 text-caption text-muted-foreground">把矩阵乘起来（后算的写在左边）</p>
                <p className="tabular m-0 mt-0.5">{shapes(nLayers)} → 1×1</p>
              </div>
              <div>
                <p className="m-0 text-caption text-muted-foreground">{gate ? STACK_LABELS.skipped : STACK_LABELS.merged}</p>
                <p className="tabular m-0 mt-0.5" style={{ color: MERGED_C }}>
                  y ≈ {lineText(v.a, v.c)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="线性层" value={nLayers} onChange={(x) => setNLayers(Math.round(x))} min={STACK.layers.min} max={STACK.layers.max} step={1} format={(x) => `${x} 层`} />
        <SwitchField label={STACK_LABELS.gate} checked={gate} onChange={setGate} />
        <ControlField label={`权重：第 ${draw + 1} 组，共 ${STACK.seeds.length} 组`}>
          <Button variant="secondary" size="sm" onClick={() => setDraw((d) => (d + 1) % STACK.seeds.length)}>
            {STACK_LABELS.draw}
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="两条线最大相差" value={gapText(v.maxGap)} />
        <Readout label="实线拐弯" value={`${v.bends} 处`} color={NET_C} />
        <Readout label={gate ? STACK_LABELS.skipped : STACK_LABELS.merged} value={`约 乘 ${f2(v.a)} 加 ${f2(v.c)}`} color={MERGED_C} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
