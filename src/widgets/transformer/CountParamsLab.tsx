import * as React from "react"
import { Button, Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, type Goal } from "@/lab"
import { BUDGET, GPT2_SMALL, blockParams, count, exact, flops, parts, percent, type Shape } from "./count-params-core"

/* transformer/count-params: build a GPT from five numbers and watch where the parameters land. */

export const CHOICES = {
  vocab: [300, 3590, 50257, 128256],
  context: [32, 256, 1024, 4096],
  layers: [1, 2, 4, 6, 8, 12, 24, 36, 48],
  width: [64, 128, 256, 384, 512, 768, 1024, 1536, 2048],
  heads: [1, 2, 4, 8, 12, 16],
} as const
type Key = keyof Shape
const LABEL: Record<Key, string> = { vocab: "词表大小", context: "上下文长度", layers: "层数", width: "宽度", heads: "头数" }
const ORDER: Key[] = ["vocab", "context", "layers", "width", "heads"]
export const START: Shape = { vocab: 3590, context: 32, layers: 2, width: 64, heads: 4 }
const BARS = [
  { key: "token", name: "向量表", color: trace.data },
  { key: "position", name: "位置表", color: trace.second },
  { key: "attention", name: "注意力", color: trace.good },
  { key: "mlp", name: "MLP", color: trace.loss },
  { key: "norm", name: "归一化", color: trace.weights },
] as const

export function CountParamsLab() {
  const [s, setS] = React.useState<Shape>(START)
  const p = parts(s)
  const f = flops(s)
  const splits = s.width % s.heads === 0
  const gpt2 = p.total === parts(GPT2_SMALL).total && s.vocab === GPT2_SMALL.vocab && s.context === GPT2_SMALL.context && s.layers === 12 && s.width === 768
  const inBudget =
    splits && s.vocab === BUDGET.vocab && s.context === BUDGET.context && s.layers >= BUDGET.minLayers && s.width >= BUDGET.minWidth && p.total >= BUDGET.min && p.total <= BUDGET.max
  const goals: Goal[] = [
    {
      id: "gpt2",
      text: `凑出和 GPT-2 小号一样的参数总数：词表 50257、上下文 1024，总数正好 ${exact(parts(GPT2_SMALL).total)}`,
      met: gpt2 && splits,
      status: `现在 ${exact(p.total)}`,
      hint: "这个总数里，大头随层数和宽度变。GPT-2 小号是 12 层、12 个头；头数不影响总数。",
    },
    {
      id: "budget",
      text: `词表 3590、上下文 256、至少 ${BUDGET.minLayers} 层、宽度至少 ${BUDGET.minWidth}，总数落在 700 万到 900 万之间`,
      met: inBudget,
      status: `现在 ${count(p.total)}`,
      hint: "层数加倍，block 的参数加倍；宽度加倍，它差不多变成 4 倍。先定宽度，再用层数凑。",
    },
  ]
  return (
    <Lab title="自己搭一个 GPT，数参数" actions={<Source kind="live" />} onReset={() => setS(START)}>
      <LabStage>
        <div className="flex h-6 w-full overflow-hidden rounded-sm bg-muted" role="img" aria-label={BARS.map((b) => `${b.name} ${percent(p[b.key] / p.total)}`).join("，")}>
          {BARS.map((b) => (
            <span key={b.key} style={{ width: `${(p[b.key] / p.total) * 100}%`, background: b.color }} />
          ))}
        </div>
        <ul className="mt-2 flex flex-col gap-1 text-small">
          {BARS.map((b) => (
            <li key={b.key} className="flex items-center gap-2" data-part={b.key}>
              <span aria-hidden className="size-2 rounded-full" style={{ background: b.color }} />
              <span className="w-14">{b.name}</span>
              <span className="tabular ml-auto">{exact(p[b.key])}</span>
              <span className="tabular w-14 text-right text-muted-foreground">{percent(p[b.key] / p.total)}</span>
            </li>
          ))}
        </ul>
      </LabStage>
      <LabReadouts>
        <Readout label="参数总数" value={count(p.total)} sub={exact(p.total)} />
        <Readout label="MLP 占 block 参数" value={percent(p.mlp / blockParams(s))} />
        <Readout label="每个 token：block 里的线性层" value={`${count(f.blocks)}次`} sub="浮点运算，估算；没算注意力读前文" />
        <Readout label="每个 token：给词表打分" value={`${count(f.score)}次`} sub="浮点运算，一次乘加算 2 次" />
      </LabReadouts>
      <LabControls>
        {ORDER.map((key) => {
          const list = CHOICES[key] as readonly number[]
          return (
            <SliderField
              key={key}
              label={LABEL[key]}
              value={list.indexOf(s[key])}
              onChange={(i) => setS((v) => ({ ...v, [key]: list[Math.round(i)] }))}
              min={0}
              max={list.length - 1}
              step={1}
              format={(i) => String(list[Math.round(i)])}
            />
          )
        })}
        <div>
          <Button size="sm" variant="secondary" onClick={() => setS(GPT2_SMALL)}>
            直接看 GPT-2 小号
          </Button>
        </div>
      </LabControls>
      <LabNote tone={splits ? "neutral" : "warn"}>
        {splits ? `每个头分到 ${s.width / s.heads} 个数。` : `宽度 ${s.width} 分不成 ${s.heads} 个一样大的头，这种搭法跑不起来。`}
      </LabNote>
      <Challenge id="transformer/count-params:build" goals={goals} onRestart={() => setS(START)} />
    </Lab>
  )
}
