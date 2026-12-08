import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source } from "@/lab"
import { DECAY, DECAY_NAMES, decayRun, fEnd } from "./optimizers"
import { DECAY_COLORS } from "./palette"

/*
 * 「权重衰减放在哪」: one weight whose gradient from the loss is σ, −σ, σ, −σ… (zero on average, so only the decay
 * pulls it anywhere), trained by the engine's AdamW for DECAY.steps steps with the decay in two places. Dragging σ
 * moves the L2 curve and leaves the AdamW one where it is.
 */


/** σ as the slider shows it. */
export const fSigma = (v: number) => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : String(Number(v.toPrecision(2))))

/** The weight at the end of both runs, and the plain-words note. Exported for the tests. */
export function decayNote(sigma: number): { l2: number; decoupled: number; tone: "neutral" | "warn"; text: string } {
  const l2 = decayRun(sigma, "l2")
  const dec = decayRun(sigma, "decoupled")
  const a = l2[l2.length - 1]
  const c = dec[dec.length - 1]
  const s = fSigma(sigma)
  const tail = `AdamW 那条缩到 ${fEnd(c)}，σ 怎么拖终点都一样。`
  let text: string
  if (a > 1.5 * c) text = `梯度大小 ${s}：衰减那一项和梯度一起被除，分母是合并后的梯度的历史尺度（这一档里大致是 ${s}），${DECAY.steps} 步后 w 只缩到 ${fEnd(a)}。${tail}`
  else if (a < c / 1.5) text = `梯度大小 ${s}：衰减那一项被除以一个很小的数，被放大了，${DECAY.steps} 步后 w 缩到 ${fEnd(a)}（靠近 0 以后仍会小幅晃动）。${tail}`
  else text = `梯度大小 ${s}：两种做法差不多（${fEnd(a)} 和 ${fEnd(c)}）。这一档里分母接近 1，除以它几乎不改变衰减。`
  return { l2: a, decoupled: c, tone: Math.abs(a - c) > 0.1 ? "warn" : "neutral", text }
}

export function DecayLab() {
  const [sigma, setSigma] = React.useState<number>(DECAY.sigma.initial)
  const runs = React.useMemo(() => ({ l2: decayRun(sigma, "l2"), decoupled: decayRun(sigma, "decoupled") }), [sigma])
  const n = React.useMemo(() => decayNote(sigma), [sigma])
  // every 10th step is plenty for a 2000-step curve
  const pts = (ws: number[]) => ws.flatMap((w, i) => (i % 10 === 0 ? [[i, w] as const] : []))
  return (
    <Lab
      title="权重衰减放在哪"
      hint="学习率和衰减系数不变，拖动的是这个权重的梯度大小。看两种做法各把它缩了多少。"
      onReset={() => setSigma(DECAY.sigma.initial)}
      actions={
        <Source
          kind="live"
          detail={`每一步都由课程引擎的 AdamW 当场算（学习率 ${DECAY.lr}，β1 0.9、β2 0.999）。这个权重从损失拿到的梯度是构造的：大小固定为 σ，一步正一步负，平均是零。「加进梯度」一条把 ${DECAY.wd} × w 加进梯度、AdamW 自己的衰减设为 0；「单独做」一条用 AdamW 自己的衰减 ${DECAY.wd}。`}
        />
      }
    >
      <LabStage>
        <Plot
          height={200}
          hover={false}
          ariaLabel={`权重 w 随步数：加进梯度的一条到 ${fEnd(n.l2)}，AdamW 到 ${fEnd(n.decoupled)}`}
          x={{ min: 0, max: DECAY.steps, label: "步数" }}
          y={{ min: 0, max: 1.05, label: "权重 w", ticks: [0, 0.5, 1] }}
          series={[
            { points: pts(runs.l2), color: DECAY_COLORS.l2, label: DECAY_NAMES.l2 },
            { points: pts(runs.decoupled), color: DECAY_COLORS.decoupled, label: DECAY_NAMES.decoupled },
          ]}
        />
        <p className="m-0 mt-1 text-caption text-muted-foreground">权重 w 从 1 出发。梯度是人为构造的：一正一负，平均为零。两条线用同一串梯度、同样的学习率 0.01 和衰减系数 0.1，只差衰减放在哪。</p>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="这个权重的梯度大小 σ" value={sigma} onChange={setSigma} min={DECAY.sigma.min} max={DECAY.sigma.max} log format={fSigma} />
      </LabControls>
      <LabReadouts>
        <Readout label={`${DECAY.steps} 步后，${DECAY_NAMES.l2}`} value={fEnd(n.l2)} color={DECAY_COLORS.l2} />
        <Readout label={`${DECAY.steps} 步后，${DECAY_NAMES.decoupled}`} value={fEnd(n.decoupled)} color={DECAY_COLORS.decoupled} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
