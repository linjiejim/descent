import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { MAX_BATCH, N_REQUESTS, BASE_MS, PER_MS, finished, makeQueue, metrics, nextArrival, runBatch, runContinuous, runStatic, startStatic, stepMs, waitMore, waiting, type Lengths, type Req, type Served } from "./serving-core"

export const LAB_TITLE = "你来排班"
export const POLICY_LABEL = { you: "你的排法", eager: "静态批：有人就开", full: "静态批：凑满再开", continuous: "连续批" } as const
export const LENGTH_LABEL: Record<Lengths, string> = { mixed: "长短不一", equal: "一样长、同时到" }

const PALETTE = [trace.data, trace.good, trace.weights, trace.second, trace.third, trace.fourth]

export function Timeline({ reqs, served, scale, label }: { reqs: readonly Req[]; served: Served; scale: number; label: string }) {
  const W = 600
  const row = 16
  return (
    <figure className="m-0">
      <figcaption className="text-caption text-muted-foreground">{label}</figcaption>
      <svg viewBox={`0 0 ${W} ${MAX_BATCH * row + 2}`} className="w-full" role="img" aria-label={`${label}：每个位置什么时候在算哪个请求`}>
        {Array.from({ length: MAX_BATCH }, (_, p) => (
          <line key={p} x1={0} x2={W} y1={p * row + row} y2={p * row + row} stroke="var(--border)" strokeWidth={1} />
        ))}
        {served.spans.map((s) => (
          <g key={s.id}>
            <rect x={(s.start / scale) * W} y={s.place * row + 2} width={Math.max(2, ((s.end - s.start) / scale) * W - 1)} height={row - 3} rx={2} fill={PALETTE[s.id % PALETTE.length]} opacity={0.75} />
            <text x={(s.start / scale) * W + 3} y={s.place * row + 12} fontSize={10} fill="var(--background)">
              {reqs[s.id].id + 1}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  )
}

export function ServingLab() {
  const [lengths, setLengths] = React.useState<Lengths>("mixed")
  const [seed, setSeed] = React.useState(1)
  const reqs = React.useMemo(() => makeQueue(seed, lengths), [seed, lengths])
  const [state, setState] = React.useState(() => startStatic(reqs))
  const [peek, setPeek] = React.useState(false)
  const [max, setMax] = React.useState(MAX_BATCH)
  React.useEffect(() => {
    setState(startStatic(reqs))
    setPeek(false)
  }, [reqs])

  const done = finished(state)
  const shown = done || peek
  const queue = waiting(reqs, state)
  const coming = nextArrival(reqs, state)
  const results = React.useMemo(() => ({ eager: runStatic(reqs, "eager"), full: runStatic(reqs, "full"), continuous: runContinuous(reqs) }), [reqs])
  const scale = Math.max(results.eager.end, results.full.end, results.continuous.end, state.served.end)
  const rows: [keyof typeof POLICY_LABEL, Served][] = [
    ...(done ? ([["you", state.served]] as [keyof typeof POLICY_LABEL, Served][]) : []),
    ["eager", results.eager],
    ["full", results.full],
    ["continuous", results.continuous],
  ]
  const tune = metrics(reqs, runContinuous(reqs, max))

  return (
    <Lab
      title={LAB_TITLE}
      hint="每次决定现在开一批，还是再等等。排完和几种自动办法比。"
      onReset={() => {
        setState(startStatic(reqs))
        setPeek(false)
      }}
      actions={
        <Source
          kind="illustrative"
          detail={`请求队列是随机造的。耗时是一个简单的成本模型：一批 n 个请求，走一步用 ${BASE_MS} + ${PER_MS} × n 毫秒，每个请求得一个 token；读提示不计时间。不是任何真实机器的数。`}
        />
      }
    >
      <LabStage>
        <p className="m-0 mb-2 text-small">
          现在是第 <span className="font-medium tabular">{state.t}</span> 毫秒。共 {N_REQUESTS} 个请求，一批最多 {MAX_BATCH} 个。
          {done ? "都排完了。" : ""}
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="请求">
          {reqs.map((q) => {
            const here = queue.includes(q.id)
            const gone = !state.left.includes(q.id)
            const later = !here && !gone
            return (
              <li key={q.id} className="m-0 rounded-md border px-2 py-1 text-caption" style={{ opacity: gone ? 0.35 : later ? 0.55 : 1, borderColor: here ? trace.data : "var(--border)" }}>
                <span className="font-medium">{q.id + 1} 号</span>
                <span className="ml-1 text-muted-foreground tabular">
                  {q.len} 个 token · {gone ? "已开批" : here ? `在排队 ${state.t - q.arrive} ms` : `${q.arrive} ms 到`}
                </span>
              </li>
            )
          })}
        </ul>
        {state.served.spans.length > 0 && (
          <div className="mt-3">
            <Timeline reqs={reqs} served={state.served} scale={scale} label="你的排法（一行是机器上的一个位置，数字是请求号）" />
          </div>
        )}
        {shown && (
          <div className="mt-3 flex flex-col gap-2">
            <Timeline reqs={reqs} served={results.eager} scale={scale} label={POLICY_LABEL.eager} />
            <Timeline reqs={reqs} served={results.continuous} scale={scale} label={POLICY_LABEL.continuous} />
            <div className="overflow-x-auto">
              <table className="mx-auto border-collapse text-small tabular" aria-label="各种排法的成绩">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="px-2 text-left font-medium">排法</th>
                    <th className="px-2 text-right font-medium">全部做完</th>
                    <th className="px-2 text-right font-medium">每秒 token</th>
                    <th className="px-2 text-right font-medium">平均首字等待</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([key, served]) => {
                    const m = metrics(reqs, served)
                    return (
                      <tr key={key} className={key === "you" ? "font-medium" : ""}>
                        <td className="px-2">{POLICY_LABEL[key]}</td>
                        <td className="px-2 text-right">{m.total} ms</td>
                        <td className="px-2 text-right">{m.rate.toFixed(1)}</td>
                        <td className="px-2 text-right">{Math.round(m.firstWait)} ms</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="这一步">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={!queue.length} onClick={() => setState(runBatch(reqs, state))}>
              开一批（{Math.min(queue.length, MAX_BATCH)} 个）
            </Button>
            <Button size="sm" variant="ghost" disabled={done || coming === null} onClick={() => setState(waitMore(reqs, state))}>
              再等一个
            </Button>
            <Button size="sm" variant="ghost" disabled={shown} onClick={() => setPeek(true)}>
              直接看答案
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSeed(seed + 1)}>
              换一队请求
            </Button>
          </div>
        </ControlField>
        <ControlField label="请求长度">
          <Segmented aria-label="请求长度" size="sm" value={lengths} onValueChange={(v) => setLengths(v as Lengths)} options={(["mixed", "equal"] as const).map((l) => ({ value: l, label: LENGTH_LABEL[l] }))} />
        </ControlField>
        {shown && <SliderField label="连续批最多同时几个（下面三个读数）" value={max} onChange={(v) => setMax(Math.round(v))} min={1} max={8} step={1} format={(v) => `${Math.round(v)} 个`} />}
      </LabControls>
      {shown && (
        <LabReadouts>
          <Readout label="每秒 token" value={<span className="tabular">{tune.rate.toFixed(1)}</span>} />
          <Readout label="平均首字等待" value={<span className="tabular">{Math.round(tune.firstWait)} ms</span>} />
          <Readout label="一批满员时，单个请求每秒得几个" value={<span className="tabular">{(1000 / stepMs(max)).toFixed(1)}</span>} />
        </LabReadouts>
      )}
      <LabNote>
        {!shown
          ? "静态批：一批开出去，要等最长的那个做完才收工，短的做完了位置也空不出来。"
          : lengths === "equal"
            ? "长度一样、同时到，几种办法结果相同：谁也没有空等的位置可补。"
            : "连续批每走一步就让做完的离开、排队的补进来，位置不空着。批越大，单个请求走得越慢。"}
      </LabNote>
    </Lab>
  )
}
