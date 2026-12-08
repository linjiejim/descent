import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Source, trace, useFrame } from "@/lab"
import { INNER_C, LINE_C, OUTER_C, RingPicture } from "./RingPicture"
import { GATE_LABEL, RING, RING_CLASSES, RING_TRAIN, RingRun, allRight, f2, f4, lossText, mergedLine, outOf, type Gate } from "./nonlinearity"

/*
 * 「圆环分得开吗」: the engine's ring (a disc inside a ring, 100 points each), a network of 2 to 4 linear layers eight
 * wide, no gate / ReLU / tanh between them, two scores out, softmax with cross-entropy, trained in the page (AdamW,
 * all 200 points every step, 600 steps, a fixed seed) a few steps a frame. With no gate, the dashed line is the one
 * layer the trained layers multiply into: it lies on the network's boundary.
 */

export const RING_TITLE = "圆环分得开吗"
export const GATE_FIELD = "层与层之间的门"
const LOSS_C = trace.loss
const GATE_ORDER: Gate[] = ["none", "relu", "tanh"]

export interface RingState {
  gate: Gate
  nLayers: number
  step: number
  done: boolean
  right: number
  loss: number
  /** indices of the points in the other class */
  wrong: number[]
  /** first step with every point right, and whether it stayed so (done runs only) */
  all: { first: number; stayed: boolean } | null
}

/** Where a run stands now, by the engine's forward pass on the weights after `step` steps. */
export function ringState(run: RingRun): RingState {
  const e = run.evaluate()
  return { gate: run.gate, nLayers: run.nLayers, step: run.step, done: run.done, right: e.right, loss: e.loss, wrong: e.wrong, all: run.done ? allRight(run) : null }
}

/** The plain-words state. Exported for the tests. */
export function ringNote(s: RingState): { tone: "neutral" | "good" | "warn"; text: string } {
  if (!s.done) return { tone: "neutral", text: `训练中：第 ${s.step} 步，分对 ${outOf(s.right)}。` }
  if (s.gate === "none")
    return {
      tone: "warn",
      text: `不加门：${s.nLayers} 层线性层合起来就是一层。虚线按合成的权重和偏置画，和网络的直线边界重合。训练 ${RING_TRAIN.steps} 步后，交叉熵显示为 ${lossText(s.loss)}，分对 ${outOf(s.right)} 个训练点。`,
    }
  const when = s.all ? (s.all.stayed ? `训练点从第 ${s.all.first} 步起全部分对，到第 ${RING_TRAIN.steps} 步仍全对` : `训练点第 ${s.all.first} 步第一次全部分对，后来又有分错的`) : `分对 ${outOf(s.right)} 个训练点`
  return {
    tone: s.right === RING.n ? "good" : "neutral",
    text: `层与层之间加了 ${GATE_LABEL[s.gate]}：这一次训练到最后，边界${s.right === RING.n ? `把${RING_CLASSES[1]}围在里面` : "已经弯了"}，${when}。${RING_TRAIN.steps} 步后交叉熵 ${lossText(s.loss)}。`,
  }
}

export function RingGateLab() {
  const [gate, setGate] = React.useState<Gate>("none")
  const [nLayers, setNLayers] = React.useState<number>(RING_TRAIN.layers.start)
  const [restart, setRestart] = React.useState(0)
  const [, tick] = React.useReducer((x: number) => x + 1, 0)
  const run = React.useMemo(() => new RingRun(gate, nLayers), [gate, nLayers, restart])

  // up to RING_TRAIN.perFrame steps a frame, and no more than ~8 ms of them, so a slow phone stays responsive
  useFrame(() => {
    if (run.done) return
    const t0 = performance.now()
    const until = run.step + RING_TRAIN.perFrame
    do run.train(1)
    while (!run.done && run.step < until && performance.now() - t0 < 8)
    tick()
  }, !run.done)

  const s = ringState(run)
  const layers = run.affines()
  const wrong = new Set(s.wrong)
  const line = gate === "none" ? mergedLine(layers) : null
  const n = ringNote(s)
  const lossPoints = run.losses.map((l, k) => [k, l] as const)

  return (
    <Lab
      title={RING_TITLE}
      hint={`${RING_CLASSES[1]}和${RING_CLASSES[0]}各 100 个点。换门、换层数，看训练出来的边界和 200 个训练点里分对了几个。滑条数的是做乘加的层。中间每层输出 ${RING_TRAIN.width} 个数，最后一层输出两类分数。选 ReLU 或 tanh 时，3 层之间有 2 道门。`}
      onReset={() => {
        setGate("none")
        setNLayers(RING_TRAIN.layers.start)
        setRestart((r) => r + 1)
      }}
      actions={
        <Source
          kind="live"
          detail={`圆环是课程引擎的 circles(${RING.n}, ${RING.noise})，种子 ${RING.seed}。网络是引擎的线性层，中间每层 ${RING_TRAIN.width} 个数，最后给两类各一个分数，softmax 加交叉熵；用引擎的 AdamW（学习率 ${RING_TRAIN.lr}，不衰减权重）训练 ${RING_TRAIN.steps} 步，每步用全部 ${RING.n} 个点，初始权重的种子是 ${RING_TRAIN.initSeed}。都在你的浏览器里当场算，同样的设置每次结果一样。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-center gap-4 @[34rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <RingPicture layers={layers} gate={gate} wrong={wrong} line={line} cells={run.done ? undefined : 36} label={`${nLayers} 层线性层，门：${GATE_LABEL[gate]}，第 ${s.step} 步，分对 ${outOf(s.right)}`} />
              <figcaption className="mt-1 flex flex-wrap gap-x-3 text-caption text-muted-foreground">
                <span style={{ color: INNER_C }}>● 点：{RING_CLASSES[1]}（真实的类）</span>
                <span style={{ color: OUTER_C }}>● 点：{RING_CLASSES[0]}（真实的类）</span>
                <span>浅色底：网络判成的类</span>
                <span>实线：网络判的两类换边的地方</span>
                {line && <span style={{ color: LINE_C }}>虚线：按不加门算</span>}
                <span>红圈：判错的点</span>
              </figcaption>
            </figure>
            <Plot
              x={{ min: 0, max: RING_TRAIN.steps, label: "步数" }}
              y={{ min: 0, max: 0.8, label: "交叉熵（越低越好）" }}
              series={[{ points: lossPoints.length > 1 ? lossPoints : [[0, s.loss], [0.001, s.loss]], label: "交叉熵", color: LOSS_C, width: 2 }]}
              height={200}
              ariaLabel="交叉熵随训练步数的变化"
            />
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label={GATE_FIELD}>
          <Segmented value={gate} onValueChange={(g) => setGate(g)} options={GATE_ORDER.map((g) => ({ value: g, label: GATE_LABEL[g] }))} aria-label={GATE_FIELD} />
        </ControlField>
        <SliderField label="线性层" value={nLayers} onChange={(x) => setNLayers(Math.round(x))} min={RING_TRAIN.layers.min} max={RING_TRAIN.layers.max} step={1} format={(x) => `${x} 层`} />
        <ControlField label="训练">
          <Button variant="secondary" size="sm" onClick={() => setRestart((r) => r + 1)}>
            从头再训练一遍
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="分对（训练点）" value={outOf(s.right)} />
        <Readout label="交叉熵" value={lossText(s.loss)} color={LOSS_C} />
        <Readout label="步数" value={`${s.step} / ${RING_TRAIN.steps}`} />
        <Readout label="虚线：按不加门算" value={line ? `${f2(line.w[0])}x₁ ${line.w[1] < 0 ? "−" : "+"} ${f2(Math.abs(line.w[1]))}x₂ ${line.c < 0 ? "−" : "+"} ${f4(Math.abs(line.c))}` : "有门时不画"} color={LINE_C} sub={line ? "两类分数之差（系数取近似），等于 0 处是虚线；画图用完整系数" : "有门时不显示这条对照线"} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
