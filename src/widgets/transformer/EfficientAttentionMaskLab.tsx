import * as React from "react"
import { Button, Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { POSITIONS as N, QUERY_HEADS, cacheVectors, cells, reach, reads, type Pattern } from "./efficient-attention-core"

/* transformer/efficient-attention: choose who may read whom and how many query heads share keys and values. */

const PATTERNS: { id: Pattern; name: string }[] = [
  { id: "full", name: "全看" },
  { id: "window", name: "滑动窗口" },
  { id: "sparse", name: "稀疏：窗口加路标" },
]
export const KV_HEADS = [1, 2, 4, 8]
export const START = { pattern: "full" as Pattern, window: 6, kv: 3 }

export function EfficientAttentionMaskLab() {
  const [{ pattern, window, kv }, set] = React.useState(START)
  const heads = KV_HEADS[kv]
  const n = cells(pattern, window)
  const full = cells("full", window)
  const cache = cacheVectors(pattern, window, heads)
  const fullCache = cacheVectors("full", window, QUERY_HEADS)
  const goal = pattern === "window" && reach(window, 2) >= N - 1 && cache / fullCache <= 0.25
  return (
    <Lab title="画可见范围，算账" actions={<Source kind="live" />} onReset={() => set(START)}>
      <LabStage>
        <svg viewBox={`0 0 ${N} ${N}`} className="mx-auto aspect-square w-full" style={{ maxWidth: "22rem" }} role="img" aria-label={`${N} 个位置里每个位置能读哪些：共 ${n} 格`}>
          {Array.from({ length: N * N }, (_, i) => {
            const r = Math.floor(i / N)
            const c = i % N
            return <rect key={i} x={c + 0.06} y={r + 0.06} width={0.88} height={0.88} fill={reads(pattern, window, r, c) ? trace.data : "var(--muted)"} />
          })}
        </svg>
        <p className="mt-2 text-center text-caption text-muted-foreground">一行是在读的位置，一列是被读的位置</p>
      </LabStage>
      <LabReadouts>
        <Readout label="每个头要算的打分" value={`${n} 格`} sub={`全看是 ${full} 格；一层 ${QUERY_HEADS} 个头，各一张`} />
        <Readout label="每层给下一步留的键和值" value={`${cache} 个向量`} sub={`全看、不分组是 ${fullCache} 个`} />
        <Readout label="两层能传多远" value={pattern === "window" ? `${Math.min(N - 1, reach(window, 2))} 个位置` : `${N - 1} 个位置`} sub="往前数" />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="可见范围" className="flex flex-wrap gap-1.5">
          {PATTERNS.map((p) => (
            <Button key={p.id} size="sm" variant={pattern === p.id ? "primary" : "secondary"} aria-pressed={pattern === p.id} onClick={() => set((s) => ({ ...s, pattern: p.id }))}>
              {p.name}
            </Button>
          ))}
        </div>
        <SliderField label="窗口（含自己）" value={window} onChange={(v) => set((s) => ({ ...s, window: Math.round(v) }))} min={2} max={N} step={1} disabled={pattern === "full"} />
        <SliderField label={`键值头数（查询头固定 ${QUERY_HEADS} 个）`} value={kv} onChange={(v) => set((s) => ({ ...s, kv: Math.round(v) }))} min={0} max={3} step={1} format={(i) => String(KV_HEADS[Math.round(i)])} />
      </LabControls>
      <LabNote>
        {pattern === "full"
          ? "全看时窗口滑条不起作用。"
          : pattern === "sparse"
            ? `窗口之外，每隔 ${window} 个位置再留一个「路标」可读。`
            : `窗口 ${window} 含当前这个位置，所以给下一步只留最近 ${window - 1} 个旧位置的键和值。`}
        分组只减少存下的键和值，打分的格数不变。
      </LabNote>
      <Challenge
        id="transformer/efficient-attention:budget"
        onRestart={() => set(START)}
        goals={[
          {
            id: "quarter",
            text: `用滑动窗口：两层要够得到 ${N - 1} 个位置以前，存下的键和值不超过全看的四分之一`,
            met: goal,
            status: `现在存 ${Math.round((cache / fullCache) * 100)}%，${pattern === "window" ? `两层够到 ${Math.min(N - 1, reach(window, 2))} 个位置以前` : "用的不是滑动窗口"}`,
            hint: "窗口有个下限，省下的另一半要靠几个查询头共享键和值。",
          },
        ]}
      />
    </Lab>
  )
}
