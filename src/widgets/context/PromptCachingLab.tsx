import * as React from "react"
import { ArrowDown, ArrowUp } from "lucide-react"
import { Challenge, Lab, LabNote, SliderField, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { BLOCKS, ORDERS, PRICE, RUNS, costPerDay, hitShareOf, orderId, recordedMessage, runOf, sequenceOf, steadyOf, type Block } from "./prompt-caching-core"

export const LAB_TITLE = "排一排请求里的三块"
export const START: Block[] = ["time", "manual", "question"]

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0。6 种顺序各连发 4 次，相隔约 5 秒，每次换时间和问题；外加改一个词和原样再发各一次，共 {RUNS.totalCalls} 次模型调用。命中和未命中的 token 数是接口报的。费用是页面按这些数和非高峰价算的：命中 {PRICE.hit} 美元、未命中 {PRICE.miss} 美元每百万输入 token，不含输出。店铺手册是编的。不同顺序用不同的手册编号，避免跨组共用缓存。同组 4 次编号相同。原文在 public/data/context/prompt-caching.raw.json。
  </>
)

const money = (x: number) => `${x.toFixed(x < 1 ? 4 : 2)} 美元`
const move = (o: Block[], i: number, d: number) => {
  const next = [...o]
  ;[next[i], next[i + d]] = [next[i + d], next[i]]
  return next
}
const labelOf = (id: Block) => BLOCKS.find((b) => b.id === id)!

export function PromptCachingLab() {
  const [order, setOrder] = React.useState<Block[]>(START)
  const [sent, setSent] = React.useState<string[]>([])
  const [perDay, setPerDay] = React.useState(10000)
  const id = orderId(order)
  const shown = sent.includes(id)
  const seq = sequenceOf(order)
  const s = steadyOf(order)
  const send = () => setSent((x) => (x.includes(id) ? x : [...x, id]))

  return (
    <Lab title={LAB_TITLE} hint="调整三块的先后，连发 4 次，看每次有多少输入是从缓存里取的。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <ol className="flex flex-col gap-1" aria-label="请求里的先后">
          {order.map((b, i) => (
            <li key={b} className={cn("flex items-center gap-2 rounded-md border px-2.5 py-1", labelOf(b).fixed && "bg-sunken")}>
              <span className="text-small tabular text-muted-foreground">{i + 1}</span>
              <span className="text-small font-medium">{labelOf(b).label}</span>
              <span className="text-caption text-muted-foreground">{labelOf(b).fixed ? "每次一样" : "每次都变"}</span>
              <span className="ml-auto flex gap-1">
                <Button variant="ghost" size="sm" aria-label={`${labelOf(b).label}往前`} disabled={i === 0} onClick={() => setOrder(move(order, i, -1))}>
                  <ArrowUp className="size-4" />
                </Button>
                <Button variant="ghost" size="sm" aria-label={`${labelOf(b).label}往后`} disabled={i === order.length - 1} onClick={() => setOrder(move(order, i, 1))}>
                  <ArrowDown className="size-4" />
                </Button>
              </span>
            </li>
          ))}
        </ol>
        <details>
          <summary className="cursor-pointer text-caption text-muted-foreground">看第 1 次发出的消息原文</summary>
          <pre className="max-h-48 overflow-auto rounded-md border px-2.5 py-1.5 text-caption whitespace-pre-wrap">{recordedMessage(order, 0)}</pre>
        </details>
        {!shown && (
          <Button size="sm" className="self-start" onClick={send}>
            连发 4 次
          </Button>
        )}
      </div>
      {shown && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <ol className="flex flex-col gap-1" aria-label="每次请求的缓存命中">
            {seq.map((r, i) => (
              <li key={r.id} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-caption text-muted-foreground tabular">第 {i + 1} 次</span>
                <span className="relative h-4 flex-1 overflow-hidden rounded-sm border" aria-hidden="true">
                  <span className="absolute inset-y-0 left-0 bg-foreground/70" style={{ width: `${hitShareOf(r) * 100}%` }} />
                </span>
                <span className="w-28 shrink-0 text-right text-caption tabular">
                  命中 {formatCount(r.cacheHit)} / {formatCount(r.input)}
                </span>
              </li>
            ))}
          </ol>
          <LabNote tone={s.hit ? undefined : "warn"}>
            {s.hit ? "第 2 到第 4 次都只命中了手册的一部分。只有完整匹配已存的缓存单元，才可能命中。" : "4 次都是 0：每次请求在手册之前就已经和上一次不同了。"}
          </LabNote>
          <SliderField label="每天这样的请求数" value={perDay} min={100} max={100000} step={100} onChange={(v) => setPerDay(Math.round(v))} format={(v) => `${formatCount(Math.round(v))} 次`} />
          <p className="tabular text-small">
            按非高峰价和第 2 到第 4 次的平均用量估算，每天输入费用约 {money(costPerDay(order, perDay))}，不含输出费用。
          </p>
          {id === orderId(ORDERS[0]) && (
            <details>
              <summary className="cursor-pointer text-small text-muted-foreground">把手册开头的「店铺」改成「门店」再发</summary>
              <p className="text-small tabular">
                改了一个词：命中 {formatCount(runOf("edit").cacheHit)} / {formatCount(runOf("edit").input)}。改回原样再发：命中 {formatCount(runOf("same").cacheHit)} / {formatCount(runOf("same").input)}。
              </p>
            </details>
          )}
        </div>
      )}
      <div className="px-4 py-3">
        <Challenge
          id="context/prompt-caching:order"
          onRestart={() => {
            setOrder(START)
            setSent([])
          }}
          goals={[{ id: "hit", text: "排出一种顺序，让第 2 到第 4 次合计超过七成的输入命中缓存", met: sent.some((k) => steadyOf(ORDERS.find((o) => orderId(o) === k)!).share > 0.7), status: `试过 ${sent.length} 种顺序`, hint: "缓存从请求的开头往后比，遇到第一个不同的地方就停。" }]}
        />
      </div>
    </Lab>
  )
}
