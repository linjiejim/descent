import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import raw from "../../../public/data/transformer/efficient-attention/runs.json"

/* transformer/efficient-attention: twelve trained models that must fetch the first symbol from 23 positions back. */

export const REACH_RUNS = raw
const WINDOWS = [4, 8, 13, 24]
const LAYERS = [1, 2, 3]
export const accuracy = (window: number, layers: number) => REACH_RUNS.runs.find((r: { window: number; layers: number; accuracy: number }) => r.window === window && r.layers === layers)!.accuracy
const pct = (x: number) => `${(x * 100).toFixed(1)}%`

export function EfficientAttentionReachLab() {
  const [window, setWindow] = React.useState(4)
  const [layers, setLayers] = React.useState(1)
  const [seen, setSeen] = React.useState<string[]>(["4x1"])
  const pick = (w: number, l: number) => {
    setWindow(w)
    setLayers(l)
    setSeen((s) => (s.includes(`${w}x${l}`) ? s : [...s, `${w}x${l}`]))
  }
  const N = REACH_RUNS.positions
  // the positions the answer can be read from, layer by layer, counting back from the last one
  const far = Array.from({ length: layers }, (_, i) => Math.min(N - 1, (i + 1) * (window - 1)))
  return (
    <Lab
      title="取回最前面那个符号"
      actions={<Source kind="precomputed" detail={`12 个小 Transformer，脚本 scripts/data/transformer/efficient-attention-train.py，种子 1，各训 ${REACH_RUNS.steps} 步，各测 ${REACH_RUNS.tested} 道`} />}
    >
      <LabStage>
        <p className="text-small text-muted-foreground">
          一串 {N} 个位置：第 1 个是要记住的符号（{REACH_RUNS.keys} 种之一），中间是别的符号，最后一个位置问「开头是什么」。
        </p>
        <ol className="mt-3 flex flex-col gap-1.5">
          {far.map((f, l) => (
            <li key={l} className="flex items-center gap-2 text-caption">
              <span className="w-10 shrink-0">第 {l + 1} 层</span>
              <span className="flex flex-1 gap-px" role="img" aria-label={`叠到第 ${l + 1} 层，往前能传到 ${f} 个位置`}>
                {Array.from({ length: N }, (_, i) => (
                  <span key={i} className="h-4 flex-1" style={{ background: N - 1 - i <= f ? trace.data : "var(--muted)", outline: i === 0 ? `2px solid ${trace.loss}` : undefined }} />
                ))}
              </span>
            </li>
          ))}
        </ol>
      </LabStage>
      <LabReadouts>
        <Readout label="往前够到" value={`${far[far.length - 1]} 个位置`} sub={`要够 ${N - 1} 个`} />
        <Readout label="这一个模型答对" value={pct(accuracy(window, layers))} sub={`瞎猜约 ${pct(1 / REACH_RUNS.keys)}`} />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="窗口大小" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">窗口</span>
          {WINDOWS.map((w) => (
            <Button key={w} size="sm" variant={window === w ? "primary" : "secondary"} aria-pressed={window === w} onClick={() => pick(w, layers)}>
              {w}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="层数" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">层数</span>
          {LAYERS.map((l) => (
            <Button key={l} size="sm" variant={layers === l ? "primary" : "secondary"} aria-pressed={layers === l} onClick={() => pick(window, l)}>
              {l}
            </Button>
          ))}
        </div>
      </LabControls>
      <LabNote tone={far[far.length - 1] >= N - 1 ? "good" : "warn"}>
        {far[far.length - 1] >= N - 1 ? "最后一个位置经过这几层能拿到开头的信息。" : "开头的信息传不到最后一个位置：结构上就没有路。"}
        已经看过 {seen.length} 种搭法。
      </LabNote>
    </Lab>
  )
}
