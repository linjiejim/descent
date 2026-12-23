import * as React from "react"
import { Button, ControlField, Lab, LabControls, Segmented, Source, StepThrough, trace } from "@/lab"
import { DigitGrid } from "./diffusion-draw"
import { LATENT, STEPS, GUIDANCE, conditionScale, extent, pipeline } from "./latent-core"
import { decodeLatent } from "./mnist-core"

export const LAB_TITLE = "一站一站走一遍文生图"

/** A vector as bars around zero. */
export function Bars({ values, color, label, scale = extent(values) }: { values: ArrayLike<number>; color: string; label: string; scale?: number }) {
  const n = values.length
  const w = 300 / n
  return (
    <svg viewBox="0 0 300 80" role="img" aria-label={label} className="w-full max-w-md">
      <path d="M0 40H300" stroke="var(--border)" />
      {Array.from(values, (v, i) => {
        const h = (Math.abs(v) / scale) * 38
        return <rect key={i} x={i * w + 0.1 * w} y={v >= 0 ? 40 - h : 40} width={w * 0.8} height={h} fill={color} />
      })}
    </svg>
  )
}

const list = (v: ArrayLike<number>, n: number) => Array.from(v).slice(0, n).map((x) => x.toFixed(2)).join("  ")

const STATIONS = ["提示", "条件向量", "潜空间里的噪声", "去噪", "解码"]

export function LatentStations() {
  const [digit, setDigit] = React.useState(4)
  const [seed, setSeed] = React.useState(4)
  const [step, setStep] = React.useState(0)
  const [at, setAt] = React.useState(STEPS)
  const run = React.useMemo(() => pipeline(digit, seed), [digit, seed])
  const frameScale = React.useMemo(() => Math.max(...run.frames.map(extent)), [run])
  const mid = React.useMemo(() => decodeLatent(run.frames[at]), [run, at])

  const picture = (s: number) => (
    <div className="flex flex-col items-center gap-2">
      <ol className="m-0 flex list-none flex-wrap justify-center gap-1 p-0 text-caption">
        {STATIONS.map((name, i) => (
          <li key={name} className={i === s ? "rounded-md bg-accent px-2 py-1 font-semibold" : "rounded-md px-2 py-1 text-muted-foreground"}>
            {name}
          </li>
        ))}
      </ol>
      {s === 0 && <p className="m-0 py-4 text-center text-heading font-semibold">「画一个 {digit}」</p>}
      {s === 1 && <Bars values={run.condition} color={trace.weights} label={`条件向量，${run.condition.length} 个数`} scale={conditionScale} />}
      {s === 2 && <Bars scale={frameScale} values={run.noise} color={trace.data} label={`${LATENT} 个随机数`} />}
      {s === 3 && (
        <>
          <Bars scale={frameScale} values={run.frames[at]} color={trace.data} label={`去噪第 ${at} 步的 ${LATENT} 个数`} />
          <DigitGrid images={mid} columns={1} label={`第 ${at} 步的数直接解码出的图`} />
          <label className="flex w-full max-w-xs items-center gap-2 text-small">
            <span className="tabular whitespace-nowrap">
              第 {at} / {STEPS} 步
            </span>
            <input type="range" className="w-full" aria-label="去噪走到第几步" min={0} max={STEPS} step={1} value={at} onChange={(e) => setAt(Number(e.target.value))} />
          </label>
        </>
      )}
      {s === 4 && <DigitGrid images={run.image} columns={1} label="解码出的图" />}
    </div>
  )

  const numbers = (s: number) => (
    <div className="text-small">
      {s === 0 && <p className="m-0">提示只有 10 种：0 到 9。</p>}
      {s === 1 && (
        <p className="m-0">
          {run.condition.length} 个数，前 6 个：<span className="tabular">{list(run.condition, 6)}</span>
        </p>
      )}
      {s === 2 && (
        <p className="m-0">
          {LATENT} 个数，前 6 个：<span className="tabular">{list(run.noise, 6)}</span>
        </p>
      )}
      {s === 3 && (
        <p className="m-0">
          引导强度 {GUIDANCE}。现在的前 6 个数：<span className="tabular">{list(run.frames[at], 6)}</span>
        </p>
      )}
      {s === 4 && <p className="m-0">{LATENT} 个数进，14 × 14 = 196 个像素出。</p>}
    </div>
  )

  return (
    <Lab title={LAB_TITLE} hint="用「下一步」一站站走。每一站画的都是这一次真正算出的数。" actions={<Source kind="live" detail="自编码器和潜空间去噪网络在本地离线训练（scripts/data/diffusion/train.py，种子 7），前向在浏览器里现场算。条件向量是去噪网络第一层权重里对应这个数字的那一列。" />}>
      <StepThrough
        step={step}
        onStepChange={setStep}
        label="文生图的五站"
        steps={[
          { title: "提示", note: "人给的要求。这里只是一个数字。" },
          { title: "条件向量", note: "这个小系统用数字查表，取出去噪网络第一层对应的一列权重。" },
          { title: "潜空间里的噪声", note: "单独抽 16 个随机数作起点。只换数字，起点不变。" },
          { title: "去噪", note: "网络参考噪声水平和数字条件，每步更新 16 个潜变量。拖小滑块看中途。" },
          { title: "解码", note: "解码器把 16 个数变回一张图。" },
        ]}
        quantities={{}}
        views={{ picture, numbers }}
      />
      <LabControls columns={2}>
        <ControlField label="画哪个数字">
          <Segmented aria-label="画哪个数字" size="sm" value={String(digit)} onValueChange={(v) => setDigit(Number(v))} options={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ value: String(d), label: String(d) }))} />
        </ControlField>
        <ControlField label="起点噪声">
          <Button size="sm" variant="ghost" onClick={() => setSeed((s) => s + 1)}>
            换一团噪声
          </Button>
        </ControlField>
      </LabControls>
    </Lab>
  )
}
