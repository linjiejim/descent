import * as React from "react"
import { Play } from "lucide-react"
import { Button, Lab, LabNote, LabStage, Plot, Source, formatDuration, trace } from "@/lab"
import { neededScores } from "./attention-cost"
import { BENCH, type Timing } from "./attention-cost-bench"

/** What doubling from T to 2T does to the number of scores to compute. */
export const cellRatio = (T: number) => neededScores(2 * T) / neededScores(T)

export function AttentionCostTimingLab() {
  const [timings, setTimings] = React.useState<Timing[]>([])
  const [state, setState] = React.useState<"idle" | "running" | "done" | "failed">("idle")
  const worker = React.useRef<Worker | null>(null)
  const stop = () => {
    worker.current?.terminate()
    worker.current = null
  }
  React.useEffect(() => stop, [])

  const run = () => {
    stop()
    setTimings([])
    if (typeof Worker === "undefined") return setState("failed")
    const w = new Worker(new URL("./attention-cost.worker.ts", import.meta.url), { type: "module" })
    worker.current = w
    setState("running")
    w.onmessage = (e: MessageEvent<Timing | { done: true }>) => {
      const m = e.data
      if ("done" in m) {
        setState("done")
        stop()
      } else setTimings((all) => [...all, m])
    }
    w.onerror = () => {
      setState("failed")
      stop()
    }
    w.postMessage(null)
  }

  const last = timings[timings.length - 1]
  const theory: [number, number][] = last ? BENCH.sizes.map((T) => [T, (last.ms * neededScores(T)) / neededScores(last.T)]) : []
  const values = [...timings.map((t) => t.ms), ...theory.map((p) => p[1])]

  return (
    <Lab
      title="长度翻一倍，慢几倍"
      hint={`在你的浏览器里真跑引擎的注意力（${BENCH.heads} 个头，宽 ${BENCH.C}），长度从 ${BENCH.sizes[0]} 一路翻倍到 ${BENCH.sizes[BENCH.sizes.length - 1]}。`}
      onReset={() => {
        stop()
        setTimings([])
        setState("idle")
      }}
      actions={<Source kind="live" detail="实测用时：引擎的 causalSelfAttention 在后台线程里反复运行，取三轮的中位数。和你的机器、浏览器有关，每次跑也会有出入。虚线按要算的打分格数推算，对齐最长的那个实测点。" />}
    >
      {/* a line needs two points: the plot appears once there are two */}
      {timings.length > 1 && (
      <LabStage plain>
        <Plot
          ariaLabel="实测用时和按打分格数推算的用时，两个轴都是对数轴"
          x={{ min: BENCH.sizes[0], max: BENCH.sizes[BENCH.sizes.length - 1], log: true, label: "长度（token）", ticks: [8, 32, 128, 512, 2048] }}
          y={{ min: values.length ? Math.min(...values) / 1.5 : 0.001, max: values.length ? Math.max(...values) * 1.5 : 1000, log: true, label: "一次用时（毫秒）" }}
          series={[
            { label: "实测", points: timings.map((t) => [t.T, t.ms] as const), color: trace.loss },
            { label: "按打分格数推算", points: theory, color: trace.theory, dashed: true },
          ]}
          markers={timings.map((t) => ({ x: t.T, y: t.ms, color: trace.loss }))}
          height={220}
        />
      </LabStage>
      )}
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <Button onClick={run} disabled={state === "running"} size="sm">
          <Play />
          {state === "running" ? "正在量…" : timings.length ? "再量一次" : "开始量"}
        </Button>
        <span className="text-caption text-muted-foreground" aria-live="polite">
          {state === "running" && `量到长度 ${last?.T ?? BENCH.sizes[0]}`}
          {state === "failed" && "这个浏览器开不了后台线程，量不了。"}
        </span>
      </div>
      {timings.length > 1 && (
        <div className="overflow-x-auto px-4 pb-3">
          <table className="tabular w-full text-caption">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-1 text-left font-medium">长度</th>
                <th className="py-1 text-right font-medium">用时</th>
                <th className="py-1 text-right font-medium">实测慢几倍</th>
                <th className="py-1 text-right font-medium">要算的打分多几倍</th>
              </tr>
            </thead>
            <tbody>
              {timings.slice(1).map((t, i) => (
                <tr key={t.T} className="border-t">
                  <td className="py-1">
                    {timings[i].T} → {t.T}
                  </td>
                  <td className="py-1 text-right">{formatDuration(t.ms / 1000, 3)}</td>
                  <td className="py-1 text-right font-medium">{(t.ms / timings[i].ms).toFixed(2)}</td>
                  <td className="py-1 text-right text-muted-foreground">{cellRatio(timings[i].T).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LabNote>
        {state === "done"
          ? "右边两列对着看。打分格数每次接近 4 倍；实测不会正好是 4：短的几档里固定开销占的比例大，长的几档也会上下晃。"
          : "先猜一下：实测那一列会正好是 4 吗？"}
      </LabNote>
    </Lab>
  )
}
