import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { LINE, cacheNumbers, cachedStep, lineIds, newCache, runCost, stepCost, total, wan } from "./kv-cache-core"

export const LAB_TITLE = "一格一格读入「床前看月光」"
export const MODE_LABEL = { full: "每步全算", cached: "只算新的一行" } as const
type Mode = keyof typeof MODE_LABEL

/* Each step is computed both ways, so the page can say whether they agree to the last bit. */
function run(play: PlayModel) {
  const ids = lineIds(play)
  const cache = newCache(play.model.config)
  return ids.map((id, i) => {
    const cached = cachedStep(play.model, cache, id)
    const full = play.model.nextTokenLogits(ids.slice(0, i + 1))
    let best = 0
    for (let j = 1; j < full.length; j++) if (full[j] > full[best]) best = j
    return { same: cached.every((v, j) => v === full[j]), best: play.tok.chars[best], score: full[best] }
  })
}

function Board({ play }: { play: PlayModel }) {
  const steps = React.useMemo(() => run(play), [play])
  const cfg = play.model.config
  const names = ["换行", ...Array.from(LINE)]
  const [mode, setMode] = React.useState<Mode>("full")
  const [n, setN] = React.useState(1)
  const [len, setLen] = React.useState(names.length)

  const state = (step: number, col: number): "now" | "kept" | "none" => (col >= step ? "none" : mode === "full" || col === step - 1 ? "now" : "kept")
  const cost = stepCost(cfg, mode === "full" ? 0 : n - 1, n)
  const done = runCost(cfg, n, mode === "cached")
  const inBlocks = (from: number, T: number) => {
    const c = stepCost(cfg, from, T)
    return c.blocks + c.attention
  }
  const ratio = inBlocks(0, len) / inBlocks(len - 1, len)
  const s = steps[n - 1]

  return (
    <>
      <LabStage>
        <div className="overflow-x-auto">
          <table className="mx-auto border-collapse text-small" aria-label={`第 ${n} 步之前各位置算了没有`}>
            <thead>
              <tr>
                <th className="px-1 text-left font-medium text-muted-foreground">步</th>
                {names.map((c, i) => (
                  <th key={i} className="w-11 px-1 text-center font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: n }, (_, r) => (
                <tr key={r}>
                  <td className="px-1 text-muted-foreground tabular">{r + 1}</td>
                  {names.map((_, col) => {
                    const st = state(r + 1, col)
                    return (
                      <td key={col} className="p-0.5">
                        <span
                          className="flex h-7 items-center justify-center rounded-sm text-caption"
                          style={{ background: st === "now" ? `color-mix(in srgb, ${trace.data} 40%, transparent)` : st === "kept" ? "var(--muted)" : "transparent" }}
                          aria-label={st === "now" ? "这一步算了" : st === "kept" ? "用缓存" : "还没有"}
                        >
                          {st === "now" ? "算" : st === "kept" ? "存" : ""}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 mt-3 text-center text-small text-muted-foreground">
          这一步的下一个字，最高分是「{s.best}」（分数 {s.score.toFixed(4)}）。两种算法的全部分数逐位相同：<span className="font-medium text-foreground">{s.same ? "是" : "否"}</span>
        </p>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="算法">
          <Segmented aria-label="算法" size="sm" value={mode} onValueChange={(v) => setMode(v as Mode)} options={(["full", "cached"] as const).map((m) => ({ value: m, label: MODE_LABEL[m] }))} />
        </ControlField>
        <ControlField label={`已经走到第 ${n} 步`}>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={n >= names.length} onClick={() => setN(n + 1)}>
              下一步
            </Button>
            <Button size="sm" variant="ghost" disabled={n >= names.length} onClick={() => setN(names.length)}>
              走完
            </Button>
            <Button size="sm" variant="ghost" disabled={n <= 1} onClick={() => setN(1)}>
              重来
            </Button>
          </div>
        </ControlField>
        <SliderField label="如果上下文更长（下面两个读数）" value={len} onChange={(v) => setLen(Math.round(v))} min={1} max={cfg.blockSize} step={1} format={(v) => `${Math.round(v)} 个 token`} />
      </LabControls>
      <LabReadouts>
        <Readout label="这一步的乘加" value={<span className="tabular">{wan(total(cost))}</span>} sub={`层里 ${wan(cost.blocks + cost.attention)}，输出层 ${wan(cost.output)}`} />
        <Readout label={`累计 ${n} 步`} value={<span className="tabular">{wan(done)}</span>} />
        <Readout label={`${len} 个 token 时，层里全算是缓存的`} value={<span className="tabular">{ratio.toFixed(1)} 倍</span>} sub="只算新的一步，不含输出层" />
        <Readout label={`${len} 个 token 的缓存`} value={<span className="tabular">{cacheNumbers(cfg, len)} 个数</span>} sub="每层的键和值" />
      </LabReadouts>
      <LabNote>
        {mode === "full"
          ? "每一步都把前面所有位置重新算一遍，前面的位置一次又一次地算出同样的数。"
          : "前面位置的键和值已经存着，只有新的位置进网络。输出层两种算法都只读最后一个位置，省不下来。"}
      </LabNote>
    </>
  )
}

export function KvCacheLab() {
  return (
    <Lab
      title={LAB_TITLE}
      hint="一步一步走，切换两种算法，比乘加次数，再看结果是不是一样。"
      actions={<Source kind="live" detail="序章的唐诗小 GPT 在你的浏览器里按两种方法各算一遍。「床前看月光」是逐字喂给它的，不是它自己抽出来的。乘加只数矩阵乘和注意力。" />}
    >
      <ModelGate>{(play) => <Board play={play} />}</ModelGate>
    </Lab>
  )
}
