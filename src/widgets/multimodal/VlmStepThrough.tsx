import * as React from "react"
import { Button, Lab, LabControls, LabNote, Q, Source, StepThrough, trace } from "@/lab"
import { FILE, PICTURES, QUESTIONS, answer, look, read } from "./vlm-model"
import { coverage, caption } from "./shapes-set"
import { Picture } from "./Picture"

/* multimodal/vlm: one question about one picture, followed from pixels to the written answer, shapes and all. */

const share = (v: number) => `${Math.round(v * 1000) / 10}%`

/** A table of numbers as shades: every row, the first `cols` columns. */
function Heat({ table, cols = 24, split, label }: { table: number[][]; cols?: number; split?: number; label: string }) {
  const n = Math.min(cols, table[0].length)
  const top = Math.max(...table.flatMap((r) => r.slice(0, n).map(Math.abs)), 1e-9)
  return (
    <figure data-heat>
      <svg viewBox={`0 0 ${n} ${table.length}`} className="w-full max-w-80" role="img" aria-label={label}>
        {table.map((row, r) =>
          row.slice(0, n).map((v, c) => <rect key={`${r}-${c}`} x={c} y={r} width={0.92} height={0.92} fill={v >= 0 ? trace.data : trace.loss} opacity={0.08 + 0.92 * (Math.abs(v) / top)} />),
        )}
        {split !== undefined && <path d={`M0 ${split - 0.04}H${n}`} stroke="var(--foreground)" strokeWidth={0.25} />}
      </svg>
      <figcaption className="mt-1 text-caption text-muted-foreground">
        {label}
        {table[0].length > n ? `（每行只画前 ${n} 个数）` : ""}
      </figcaption>
    </figure>
  )
}

export function VlmStepThrough() {
  const [at, setAt] = React.useState(0)
  const [q, setQ] = React.useState(0)
  const [blank, setBlank] = React.useState(false)
  const [step, setStep] = React.useState(0)
  const spec = PICTURES[at]
  const question = QUESTIONS[q]
  const seen = React.useMemo(() => look(blank ? null : spec), [blank, spec])
  const first = React.useMemo(() => read(seen, question), [seen, question])
  const said = React.useMemo(() => answer(seen, question), [seen, question])
  const L = Array.from(question).length
  const rows = seen.projected.length
  const best = first.p
    .map((p, i) => ({ p, c: FILE.chars[i] }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 4)

  const picture = (
    <div className="flex flex-col items-center gap-2">
      <div className="w-full max-w-36">
        <Picture cov={blank ? coverage(spec).map(() => 0) : coverage(spec)} color={spec.color} patch={step >= 1 ? 6 : undefined} label={blank ? "一张空白图" : `图：${caption(spec)}`} />
      </div>
      <p className="text-small">
        问题：<span className="font-medium text-foreground">{question}</span>
      </p>
      <p className="text-small">
        回答：<span className="font-medium text-foreground" data-said>{step >= 6 ? said.text : "…"}</span>
      </p>
    </div>
  )
  const numbers = (s: number) => {
    if (s === 0)
      return (
        <p className="text-small">
          像素：<Q q="px">24 × 24 × 3 = {seen.pixels.length} 个数</Q>
        </p>
      )
    if (s === 1) return <Heat table={seen.patches} label={`小块表：${seen.patches.length} 行 × ${seen.patches[0].length} 列`} />
    if (s === 2) return <Heat table={seen.features} label={`图像编码器的输出：${seen.features.length} 行 × ${seen.features[0].length} 列`} />
    if (s === 3) return <Heat table={seen.projected} label={`投影层之后：${rows} 行 × ${seen.projected[0].length} 列`} />
    if (s === 4) return <Heat table={first.input} split={rows} label={`加位置向量后：${rows} 个图像位置 + ${L} 个字 = ${first.input.length} 行 × ${first.input[0].length} 列`} />
    if (s === 5)
      return (
        <ul className="flex flex-col gap-1 text-small">
          <li className="text-muted-foreground">最后一行给 {FILE.chars.length} 个字打分，概率最高的 4 个：</li>
          {best.map((b) => (
            <li key={b.c} className="flex items-center gap-2">
              <span className="w-6 font-medium">{b.c}</span>
              <span className="h-2 rounded-sm" style={{ width: `${b.p * 60}%`, background: trace.data }} />
              <span className="tabular">{share(b.p)}</span>
            </li>
          ))}
        </ul>
      )
    return (
      <ol className="flex flex-col gap-1 text-small">
        {said.steps.map((w, i) => (
          <li key={i} className="tabular">
            第 {i + 1} 步：表有 {first.input.length + i} 行，写出「{w.char}」，概率 {share(w.p)}
          </li>
        ))}
      </ol>
    )
  }
  return (
    <Lab
      title="从像素到一句回答"
      actions={<Source kind="live" detail={`图像编码器借自上一节（冻结），投影层和小语言模型共 ${FILE.params} 个参数，脚本 scripts/data/multimodal/vlm-train.py（种子 1，${FILE.steps} 步）；使用和离线评测相同的 8 位像素，每张表都在浏览器里现算。`} />}
      onReset={() => {
        setAt(0)
        setQ(0)
        setBlank(false)
        setStep(0)
      }}
    >
      <StepThrough
        step={step}
        onStepChange={setStep}
        steps={[
          { title: "像素", note: "一张图就是一堆数。" },
          { title: "切块", note: "6 像素一块，16 块，每块 6×6×3 个数。" },
          { title: "图像编码器", note: "一个小 ViT，每块出一个 32 个数的向量。它的参数这里不再改。" },
          { title: "投影层", note: "一个线性变换，把 32 个数变成语言模型用的 48 个数。" },
          { title: "拼上问题", note: "横线上方是图，下方是问题。拼好后每行都加上语言模型的位置向量，所以图像那几行的数也变了。" },
          { title: "下一个字", note: "语言模型照常给下一个字打分。" },
          { title: "写完回答", note: "写出的字接回去，再写下一个，直到句号。" },
        ]}
        quantities={{ px: { label: "像素", color: "blue" } }}
        views={{ picture: () => picture, numbers }}
      />
      <LabControls>
        <div role="group" aria-label="问哪个问题" className="flex flex-wrap gap-1.5">
          {QUESTIONS.map((x, i) => (
            <Button key={x} size="sm" variant={q === i ? "primary" : "secondary"} aria-pressed={q === i} onClick={() => setQ(i)}>
              {x}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setAt((i) => (i + 1) % PICTURES.length)}>
            换一张图
          </Button>
          <Button size="sm" variant={blank ? "primary" : "secondary"} aria-pressed={blank} onClick={() => setBlank((b) => !b)}>
            把图抹白
          </Button>
        </div>
      </LabControls>
      <LabNote tone={blank ? "warn" : undefined}>
        {blank ? `像素全变成了 0。这个模型每步都选概率最高的字，写出「${said.text}」。` : "走到最后一步看回答。同一张图换个问题，前四张表一个数都不变。"}
      </LabNote>
    </Lab>
  )
}
