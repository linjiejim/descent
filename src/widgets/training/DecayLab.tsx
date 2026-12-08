import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source } from "@/lab"
import { f3 } from "@/widgets/fit/format"
import { DECAY, DECAY_NAMES, decayRun } from "./optimizers"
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
  const tail = `AdamW 那条缩到 ${f3(c)}，σ 怎么拖它都不变。`
  let text: string
  if (a > 1.5 * c) text = `梯度大小 ${s}：加进梯度的衰减，被除以梯度通常的大小（约 ${s}），${DECAY.steps} 步后 w 只缩到 ${f3(a)}。${tail}`
  else if (a < c / 1.5) text = `梯度大小 ${s}：加进梯度的衰减被除以一个很小的数，反而放大到每步约一个学习率，w 很快缩到 ${f3(a)}。${tail}`
  else text = `梯度大小 ${s}：两种做法差不多（${f3(a)} 和 ${f3(c)}）。梯度通常的大小接近 1 时，除以它几乎不改变衰减。`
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
      hint="拖动这个权重的梯度大小，看两种做法各把它缩了多少。"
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
          ariaLabel={`权重 w 随步数：加进梯度的一条到 ${f3(n.l2)}，AdamW 到 ${f3(n.decoupled)}`}
          x={{ min: 0, max: DECAY.steps, label: "步数" }}
          y={{ min: 0, max: 1.05, label: "权重 w", ticks: [0, 0.5, 1] }}
          series={[
            { points: pts(runs.l2), color: DECAY_COLORS.l2, label: DECAY_NAMES.l2 },
            { points: pts(runs.decoupled), color: DECAY_COLORS.decoupled, label: DECAY_NAMES.decoupled },
          ]}
        />
        <p className="m-0 mt-1 text-caption text-muted-foreground">权重 w 从 1 出发。两条线用的是同一串梯度，只差衰减放在哪。</p>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="这个权重的梯度大小 σ" value={sigma} onChange={setSigma} min={DECAY.sigma.min} max={DECAY.sigma.max} log format={fSigma} />
      </LabControls>
      <LabReadouts>
        <Readout label={`${DECAY.steps} 步后，${DECAY_NAMES.l2}`} value={f3(n.l2)} color={DECAY_COLORS.l2} />
        <Readout label={`${DECAY.steps} 步后，${DECAY_NAMES.decoupled}`} value={f3(n.decoupled)} color={DECAY_COLORS.decoupled} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}
