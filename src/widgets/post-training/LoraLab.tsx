import * as React from "react"
import { Play, Square } from "lucide-react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace, type Goal } from "@/lab"
import { loss2, pct, trainLossAt } from "../pretraining/train-gpt-core.ts"
import { loadCorpus, useLoaded } from "../pretraining/train-gpt-store.ts"
import { CHOICES, LORA_DATA, LORA_LR, LORA_STEPS } from "./lora-core.ts"
import numbers from "./lora-numbers.json"
import { Factors, type Shown } from "./lora-view.tsx"
import { TOPICS, type Judged } from "./sft-core.ts"
import { loadBase } from "./sft-store.ts"
import { Answer } from "./sft-view.tsx"
import type { LoraEvent, LoraStart } from "./lora.worker.ts"

/*
 * 「只训练一小撮参数」(调): the fine-tuning of post-training/sft with the pretrained matrices frozen and B·A of rank
 * r added to each. The dots are the recorded sweep (three seeds each); 「开始训练」 runs one more in the browser.
 */

export const CHALLENGE_ID = "post-training/lora:rank"
/** Challenge: obey this often while changing no more than this share of the numbers. */
export const GOAL_FOLLOW = 0.5
export const GOAL_SHARE = 0.3
export const choiceLabel = (rank: number) => (rank ? `秩 ${rank}` : "全量")
export const recorded = (rank: number) => numbers.rows.find((r) => r.rank === rank)!

interface Live {
  rank: number
  losses: number[]
  judged: Judged | null
  shown: Shown | null
}

export function LoraLab() {
  const corpus = useLoaded(loadCorpus)
  const base = useLoaded(loadBase)
  const [rank, setRank] = React.useState<number>(1)
  const [live, setLive] = React.useState<Live | null>(null)
  const [running, setRunning] = React.useState(false)
  const [done, setDone] = React.useState<Record<number, Judged>>({})
  const [failed, setFailed] = React.useState<string | null>(null)
  const worker = React.useRef<Worker | null>(null)

  const stop = () => {
    worker.current?.terminate()
    worker.current = null
    setRunning(false)
  }
  React.useEffect(() => () => worker.current?.terminate(), [])

  const start = () => {
    if (!base.data || !corpus.data) return
    stop()
    setFailed(null)
    if (typeof Worker === "undefined") return setFailed("这个环境开不了后台线程，没法训练。下面的点是离线记录。")
    setLive({ rank, losses: [], judged: null, shown: null })
    const w = new Worker(new URL("./lora.worker.ts", import.meta.url), { type: "module" })
    worker.current = w
    w.onmessage = (e: MessageEvent<LoraEvent>) => {
      const m = e.data
      setLive((l) => (!l ? l : m.type === "loss" ? { ...l, losses: [...l.losses, m.loss] } : { ...l, judged: m.judged, shown: m.shown }))
      if (m.type === "done") {
        setDone((d) => ({ ...d, [rank]: m.judged }))
        stop()
      }
    }
    w.onerror = (e) => {
      setFailed(`训练出错了：${e.message}`)
      stop()
    }
    w.postMessage({ base: base.data, corpus: corpus.data, rank } satisfies LoraStart)
  }
  const reset = () => {
    stop()
    setLive(null)
    setDone({})
    setRank(1)
  }

  const row = recorded(rank)
  const mine = live?.rank === rank ? live : null
  const shown = (mine?.shown ?? row.shown) as Shown
  const lossNow = mine ? trainLossAt(mine.losses, mine.losses.length) : null
  const share = row.trainable / numbers.total
  const passing = Object.entries(done).filter(([r, j]) => j.follow >= GOAL_FOLLOW && recorded(Number(r)).trainable / numbers.total <= GOAL_SHARE)
  const goals: Goal[] = [
    {
      id: "rank",
      text: `自己训出一个：听话率不低于 ${pct(GOAL_FOLLOW)}，训练参数量不超过全量微调的 ${pct(GOAL_SHARE)}`,
      met: passing.length > 0,
      status: Object.keys(done).length ? Object.entries(done).map(([r, j]) => `${choiceLabel(Number(r))} ${pct(j.follow)}`).join("，") : "还没训",
      hint: "秩越大，新增参数越多。和全量微调比一比。",
    },
  ]
  const answers = mine?.judged?.answers.filter((a) => a.ch === TOPICS[0]).slice(0, 3)

  return (
    <Lab
      title="只训练一小撮参数"
      hint="选一个秩，点「开始训练」。图上的点是离线记录，每种跑了三个种子。"
      onReset={reset}
      actions={<Source kind="live" detail={`在你的浏览器后台线程里训练：${LORA_DATA} 联数据，${LORA_STEPS} 步，学习率 ${LORA_LR}，全量也用同样的设置。图上的离线记录由 scripts/data/post-training/lora-run.ts 生成，种子 1、2、3。`} />}
    >
      <LabControls>
        <ControlField label="每个矩阵加的低秩改动" className="col-span-full">
          {CHOICES.map((c) => (
            <Button key={c} size="sm" variant={c === rank ? "primary" : "secondary"} aria-pressed={c === rank} disabled={running} onClick={() => setRank(c)}>
              {choiceLabel(c)}
            </Button>
          ))}
        </ControlField>
        <ControlField label="训练" className="col-span-full">
          {running ? (
            <Button size="sm" variant="primary" onClick={stop}>
              <Square aria-hidden /> 停
            </Button>
          ) : (
            <Button size="sm" variant="primary" disabled={!corpus.data || !base.data} onClick={start}>
              <Play aria-hidden /> 开始训练
            </Button>
          )}
        </ControlField>
      </LabControls>
      <LabStage>
        <div className="flex flex-col gap-4">
          <SweepChart rank={rank} done={done} />
          <div>
            <div className="mb-2 text-caption text-muted-foreground">
              第一层注意力输出矩阵的改动（蓝正橙负，越深越大）。{rank ? "点 ΔW 的格子看乘法。" : "全量只显示改动。"}{mine?.shown ? "这是你刚训的。" : "这是记录里种子 1 的。"}
            </div>
            <Factors shown={shown} rank={rank} />
          </div>
          {answers && (
            <div>
              <div className="mb-1 text-caption text-muted-foreground">你这一次，要求用「{TOPICS[0]}」开头，问三次</div>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {answers.map((a, i) => (
                  <Answer key={i} ch={a.ch} text={a.text} />
                ))}
              </ul>
            </div>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="训练能改的参数" value={String(row.trainable)} color={trace.weights} sub={`相当于全量微调的 ${pct(share)}`} />
        <Readout label="记录里的听话率" value={`${pct(Math.min(...row.runs.map((r) => r.follow)))}–${pct(Math.max(...row.runs.map((r) => r.follow)))}`} sub="三个种子" />
        <Readout label="你这一次" value={mine?.judged ? pct(mine.judged.follow) : "—"} color={trace.good} sub={mine ? (mine.judged ? `${mine.judged.asked} 问` : `训到第 ${mine.losses.length} 步`) : "还没训"} />
        <Readout label="训练损失" value={lossNow === null ? "—" : loss2(lossNow)} color={trace.loss} sub="最近 25 步平均" />
      </LabReadouts>
      {failed && <LabNote tone="bad">{failed}</LabNote>}
      <Challenge id={CHALLENGE_ID} goals={goals} onRestart={reset} />
    </Lab>
  )
}

/** 听话率 of every recorded run by choice, with the number of parameters each may change. */
function SweepChart({ rank, done }: { rank: number; done: Record<number, Judged> }) {
  const W = 320
  const H = 170
  const PAD = { l: 34, r: 8, t: 8, b: 34 }
  const col = (i: number) => PAD.l + ((W - PAD.l - PAD.r) * (i + 0.5)) / CHOICES.length
  const y = (v: number) => H - PAD.b - (H - PAD.t - PAD.b) * v
  return (
    <figure className="m-0 max-w-md">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="不同秩和全量微调的听话率" className="w-full">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={PAD.l - 4} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
              {pct(v)}
            </text>
          </g>
        ))}
        {CHOICES.map((c, i) => (
          <g key={c}>
            {recorded(c).runs.map((r) => (
              <circle key={r.seed} cx={col(i) + (r.seed - 2) * 5} cy={y(r.follow)} r={3} fill={c === rank ? trace.good : "var(--faint-foreground)"} />
            ))}
            {done[c] && <path d={`M${col(i) - 10} ${y(done[c].follow)}H${col(i) + 10}`} stroke="var(--foreground)" strokeWidth={2} />}
            <text x={col(i)} y={H - 20} textAnchor="middle" fontSize={12} fill={c === rank ? "var(--foreground)" : "var(--muted-foreground)"}>
              {choiceLabel(c)}
            </text>
            <text x={col(i)} y={H - 5} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)">
              {recorded(c).trainable}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="text-caption text-muted-foreground">纵轴是听话率，横线是你训的，下面是训练参数量。每个点是一次旧记录，当时可能把模板标记也算作汉字。</figcaption>
    </figure>
  )
}
