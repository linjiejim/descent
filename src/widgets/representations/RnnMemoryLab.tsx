import * as React from "react"
import { Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source, trace, type Goal } from "@/lab"
import { CURVE_Y, FAR, GOALS, G_DEFAULT, G_RANGE, N_HIDDEN, NEAR, POEMS, SEQ_LEN, analyze, curve, fFactor, fG, fRemain, judge, note, perStep, type Analysis } from "./rnn"

/*
 * 「读 40 个字，第一个字还剩多少」: an untrained recurrent network reads two Tang quatrains, one character at a time.
 * The knob g sets how much the recurrent weights stretch the state at every step. Above, the state after each
 * character (16 numbers, one column per character). Below, two curves against the distance from the first character:
 * what is left of the first character in the state (swap it, see how far the states drift apart), and what is left of
 * the signal sent back along the same path in training (the product of the per-step Jacobians). Everything is
 * computed by rnn.ts on every drag. The goals are judged there, in one place, from the two curves.
 */

export const CHALLENGE_ID = "representations/rnn:hold"
export const LAB_TITLE = "读 40 个字，第一个字还剩多少"

const KEPT_C = trace.data
const GRAD_C = trace.fourth

/** Powers of ten on the vertical axis: 10⁻⁶ … 10². */
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹"
const supDigits = (n: number) => [...String(Math.abs(n))].map((d) => SUP[Number(d)]).join("")
export const fTick = (v: number) => {
  const e = Math.round(Math.log10(v))
  return e === 0 ? "1" : `10${e < 0 ? "⁻" : ""}${supDigits(e)}`
}
const TICKS = [1e-6, 1e-4, 1e-2, 1, 1e2]

/** The state strip: one column per character, one row per unit; blue positive, orange negative. */
function StateStrip({ a }: { a: Analysis }) {
  const cw = 10
  const rh = 6
  return (
    <svg viewBox={`0 0 ${SEQ_LEN * cw} ${N_HIDDEN * rh}`} preserveAspectRatio="none" role="img" aria-label={`读完每个字之后的状态：40 列，每列 ${N_HIDDEN} 个数`} className="block h-24 w-full">
      {a.states.map((h, t) =>
        h.map((v, i) => (
          <rect key={`${t}-${i}`} x={t * cw} y={i * rh} width={cw} height={rh} fill={v >= 0 ? trace.data : trace.loss} fillOpacity={Math.sqrt(Math.min(1, Math.abs(v)))} />
        )),
      )}
      {[NEAR, FAR].map((d) => (
        <line key={d} x1={(d + 0.5) * cw} x2={(d + 0.5) * cw} y1={0} y2={N_HIDDEN * rh} stroke="var(--foreground)" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  )
}

/** The two poems, one line each; the first character is the one that gets swapped. */
function Poems() {
  const lines = POEMS.map((p) => [...p.text].filter((c) => /[一-鿿]/.test(c)).join(""))
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1 text-body">
      {POEMS.map((p, i) => (
        <p key={p.title} className="m-0 tabular">
          <span className="text-caption text-muted-foreground">{p.author}《{p.title}》</span>{" "}
          {[...lines[i]].map((c, k) => (
            <span key={k} className={i === 0 && k === 0 ? "font-semibold underline decoration-2 underline-offset-4" : undefined}>
              {c}
            </span>
          ))}
        </p>
      ))}
    </div>
  )
}

export function RnnMemoryLab() {
  const [g, setG] = React.useState(G_DEFAULT)
  const a = analyze(g)
  const n = note(a)
  const j = judge(a)

  const goals: Goal[] = [
    {
      id: "vanish",
      text: `让回传信号消失：隔 ${FAR} 步，回传信号剩不到 ${GOALS.vanish * 100}%`,
      met: j.vanish,
      status: `现在 ${fRemain(a.grad[FAR])}`,
      hint: `g 往小拖，盯住「回传，隔 ${FAR} 步」这个读数，要降到 ${GOALS.vanish * 100}% 以下。每一步只缩一点不够，要缩得足够多。`,
    },
    {
      id: "explode",
      text: `让回传信号爆炸（这里把 ${GOALS.explode} 倍当门槛）：隔 ${FAR} 步，回传信号是起点的 ${GOALS.explode} 倍以上`,
      met: j.explode,
      status: `现在 ${fRemain(a.grad[FAR])}`,
      hint: `g 往大拖，盯住「回传，隔 ${FAR} 步」这个读数，要到 ${GOALS.explode} 倍。曲线开始往上走还不够。`,
    },
    {
      id: "hold",
      text: `留住信号：隔 ${FAR} 步，痕迹和回传信号都在起点的 ${GOALS.hold.lo * 100}% 到 ${GOALS.hold.hi * 100}% 之间`,
      met: j.hold,
      status: `现在 痕迹 ${fRemain(a.kept[FAR])}，回传 ${fRemain(a.grad[FAR])}`,
      hint: `两个读数要同时落在区间里：「痕迹，隔 ${FAR} 步」和「回传，隔 ${FAR} 步」。这一段很窄，用键盘方向键一格一格挪。g = 1 时回传读数已经低于 ${GOALS.hold.lo * 100}%。`,
    },
  ]

  const yAxis = { min: CURVE_Y.min, max: CURVE_Y.max, log: true, ticks: TICKS, format: fTick, label: "还剩多少（对数刻度，1 = 起点，即 100%）" }
  const xAxis = { min: 0, max: SEQ_LEN - 1, ticks: [0, 10, 20, 30, 39], label: "隔了几步" }
  const marks = [{ x: NEAR }, { x: FAR }]

  return (
    <Lab
      title={LAB_TITLE}
      hint="拖 g，看第一个字在状态里留下的痕迹，和训练时往回传的信号，隔得越远各剩多少。"
      onReset={() => setG(G_DEFAULT)}
      actions={
        <Source
          kind="live"
          detail={`没有训练过的循环网络：${N_HIDDEN} 个单元，输入矩阵、每个字的向量、正交矩阵都是带种子的随机数（种子 20261208，rnn.ts）。循环权重是这个正交矩阵乘 g。每次拖动都在浏览器里重新读一遍 ${SEQ_LEN} 个字，当场算痕迹（第一个字换成 8 个别的字，取平均）和回传信号（每一步雅可比矩阵连乘）。`}
        />
      }
    >
      <LabStage>
        <div className="@container flex flex-col gap-3">
          <Poems />
          <figure className="m-0 min-w-0">
            <StateStrip a={a} />
            <div className="flex justify-between text-caption text-muted-foreground">
              <span>读完第 1 个字</span>
              <span>
                每一列是读完一个字之后的状态（{N_HIDDEN} 个数）：<span style={{ color: trace.data }}>蓝</span>正，<span style={{ color: trace.loss }}>橙</span>负，越深越大；虚线是隔 {NEAR} 步、隔 {FAR} 步
              </span>
              <span>第 {SEQ_LEN} 个字</span>
            </div>
          </figure>
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <Plot
                height={190}
                hover={false}
                ariaLabel={`痕迹：隔 ${NEAR} 步 ${fRemain(a.kept[NEAR])}，隔 ${FAR} 步 ${fRemain(a.kept[FAR])}`}
                x={xAxis}
                y={yAxis}
                series={[{ points: curve(a.kept), label: "痕迹", color: KEPT_C }]}
                lines={[{ y: 1, label: "1 倍" }, ...marks]}
              />
              <figcaption className="mt-1 text-caption text-muted-foreground">痕迹：把第一个字换成别的字，状态差多少，相对隔 0 步的起点；低于 10⁻⁶ 的部分画在图外，读数里有</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <Plot
                height={190}
                hover={false}
                ariaLabel={`回传信号：隔 ${NEAR} 步 ${fRemain(a.grad[NEAR])}，隔 ${FAR} 步 ${fRemain(a.grad[FAR])}`}
                x={xAxis}
                y={yAxis}
                series={[
                  { points: curve(a.grad), label: "回传信号", color: GRAD_C },
                  ...(g <= 1 ? [{ points: curve(a.bound), label: "g 的 d 次方（上限）", color: trace.theory, dashed: true }] : []),
                ]}
                lines={[{ y: 1, label: "1 倍" }, ...marks]}
              />
              <figcaption className="mt-1 text-caption text-muted-foreground">回传信号：往回传隔这么远，梯度被放大或缩小的倍数（状态之间的平均，不对应哪一次训练），相对隔 0 步的起点</figcaption>
            </figure>
          </div>
          <p className="m-0 text-caption text-muted-foreground">横轴：0 = 刚读完第 1 个字，30 = 刚读完第 31 个字。纵轴：1 = 起点，也就是 100%。</p>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="g：循环权重每一步放大几倍" value={g} onChange={setG} min={G_RANGE.min} max={G_RANGE.max} step={G_RANGE.step} format={fG} color={trace.weights} />
      </LabControls>
      <LabReadouts>
        <Readout label={`痕迹，隔 ${NEAR} 步`} value={fRemain(a.kept[NEAR])} color={KEPT_C} />
        <Readout label={`痕迹，隔 ${FAR} 步`} value={fRemain(a.kept[FAR])} color={KEPT_C} />
        <Readout label={`回传，隔 ${NEAR} 步`} value={fRemain(a.grad[NEAR])} color={GRAD_C} />
        <Readout label={`回传，隔 ${FAR} 步`} value={fRemain(a.grad[FAR])} color={GRAD_C} />
        <Readout label={`回传，隔 ${FAR} 步，每一步平均乘`} value={fFactor(perStep(a))} sub="隔 30 步的倍数取 30 次方根：每步乘 0.5，乘 3 次是 0.125" />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={() => setG(G_DEFAULT)} goals={goals} />
    </Lab>
  )
}
