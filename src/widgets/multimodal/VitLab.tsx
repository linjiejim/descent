import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source } from "@/lab"
import { PATCHES, PICTURES, answer, order, rearrange, record, tokenCount, patchSize, truthQuarters, type Answer, type Patch } from "./vit-model"
import { COLORS, COUNTS, SHAPES, SIDE, caption, coverage } from "./shapes-set"
import { HUES, Picture } from "./Picture"

/* multimodal/vit: cut a picture into patches, feed the patches to a tiny Vision Transformer, shuffle them. */

export const QUARTER = ["左上", "右上", "左下", "右下"]
const where = (flags: boolean[]) => QUARTER.filter((_, i) => flags[i]).join("、") || "都没有"
const share = (v: number) => `${Math.round(v * 1000) / 10}%`

const corners = (a: Answer) => a.quarters.map((p) => p > 0.5)
const probabilities = (a: Answer) => [...a.color.p, ...a.shape.p, ...a.count.p, ...a.quarters].map(share)

function comparison(a: Answer, plain: Answer) {
  const before = corners(plain)
  const changed = a.color.pick !== plain.color.pick || a.shape.pick !== plain.shape.pick || a.count.pick !== plain.count.pick
  if (changed || corners(a).some((v, i) => v !== before[i])) return "至少有一个回答变了。"
  const probs = probabilities(plain)
  return probabilities(a).some((v, i) => v !== probs[i])
    ? "四个回答都没变，但有些概率变了。"
    : "按显示精度，打乱前后概率和回答都一样。"
}

function Strip({ cov, color, patch }: { cov: number[]; color: number; patch: number }) {
  const n = SIDE / patch
  return (
    <ol className="flex flex-wrap gap-0.5" aria-label={`切出的 ${n * n} 个 token，按送进模型的顺序`}>
      {Array.from({ length: n * n }, (_, k) => (
        <li key={k} data-token>
          <svg viewBox={`0 0 ${patch} ${patch}`} style={{ width: patch * 6, height: patch * 6 }} aria-hidden>
            <rect width={patch} height={patch} fill="var(--muted)" />
            {Array.from({ length: patch * patch }, (_, i) => {
              const v = cov[(Math.floor(k / n) * patch + Math.floor(i / patch)) * SIDE + (k % n) * patch + (i % patch)]
              return v > 0.01 ? <rect key={i} x={i % patch} y={Math.floor(i / patch)} width={1.02} height={1.02} fill={HUES[color]} opacity={v} /> : null
            })}
          </svg>
        </li>
      ))}
    </ol>
  )
}

export function VitLab() {
  const [at, setAt] = React.useState(0)
  const [patch, setPatch] = React.useState<Patch>(4)
  const [pos, setPos] = React.useState(true)
  const [seed, setSeed] = React.useState(0)
  const spec = PICTURES[at]
  const cov = React.useMemo(() => rearrange(coverage(spec), 1, patch, order(patch, seed)), [spec, patch, seed])
  const a = React.useMemo(() => answer(spec, patch, pos, seed), [spec, patch, pos, seed])
  const plain = React.useMemo(() => answer(spec, patch, pos, 0), [spec, patch, pos])
  const truth = truthQuarters(spec, patch, seed)
  const said = corners(a)
  const rec = record(patch, pos)
  const rows = [
    { name: "颜色", says: `${COLORS[a.color.pick]}色`, p: a.color.p[a.color.pick], ok: a.color.pick === spec.color },
    { name: "形状", says: SHAPES[a.shape.pick], p: a.shape.p[a.shape.pick], ok: a.shape.pick === spec.shape },
    { name: "个数", says: `${COUNTS[a.count.pick]} 个`, p: a.count.p[a.count.pick], ok: a.count.pick === spec.count },
    { name: "哪几个角有东西", says: where(said), p: undefined, ok: said.every((v, i) => v === truth[i]) },
  ]
  return (
    <Lab
      title="切块，喂给一个小 ViT"
      actions={<Source kind="live" detail="8 个约 2 到 3 万参数的小 Vision Transformer，脚本 scripts/data/multimodal/vit-train.py 训好（种子 1），单图回答在浏览器里现算，1000 张图的成绩来自离线评测。两边都用 8 位像素。画面去掉了模型看到的少量噪声。" />}
      onReset={() => {
        setAt(0)
        setPatch(4)
        setPos(true)
        setSeed(0)
      }}
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[30rem]:grid-cols-[12rem_1fr]">
            <div className="mx-auto w-full max-w-48">
              <Picture cov={cov} color={spec.color} patch={patch} label={`送进模型的图，原图是${caption(spec)}${seed ? "，小块已打乱" : ""}`} />
              <p className="mt-1 text-center text-caption text-muted-foreground">{seed ? "打乱以后的图" : `原图：${caption(spec)}`}</p>
            </div>
            <div className="min-w-0">
              <p className="mb-1.5 text-small">
                切成 <span className="tabular font-medium text-foreground">{tokenCount(patch)}</span> 个 token，每个是 {patch}×{patch} 个像素、<span className="tabular">{patchSize(patch)}</span> 个数
              </p>
              <Strip cov={cov} color={spec.color} patch={patch} />
              <table className="mt-3 w-full text-small">
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.name} className="border-b last:border-0" data-answer>
                      <th scope="row" className="py-1 pr-2 text-left font-normal text-muted-foreground">
                        {r.name}
                      </th>
                      <td className="py-1 font-medium">{r.says}</td>
                      <td className="tabular py-1 text-right text-muted-foreground">{r.p === undefined ? "" : share(r.p)}</td>
                      <td className={cn("py-1 pl-2 text-right", r.ok ? "text-muted-foreground" : "font-medium text-foreground")}>{r.ok ? "对" : "错"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="tabular mt-1 text-caption text-muted-foreground">
                各角有图形的概率：{a.quarters.map((p, i) => `${QUARTER[i]} ${share(p)}`).join("，")}
              </p>
            </div>
          </div>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="1000 张新图：形状" value={share(rec.test[1])} />
        <Readout label="1000 张新图：个数" value={share(rec.test[2])} />
        <Readout label="哪几个角全对" value={share(rec.test[3])} />
        <Readout label="参数" value={String(rec.params)} />
      </LabReadouts>
      <LabControls>
        <SliderField label="块的边长" value={PATCHES.indexOf(patch)} onChange={(i) => setPatch(PATCHES[Math.round(i)])} min={0} max={PATCHES.length - 1} step={1} format={(i) => `${PATCHES[Math.round(i)]} 像素`} />
        <div role="group" aria-label="位置向量" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small text-muted-foreground">位置向量</span>
          {[true, false].map((v) => (
            <Button key={String(v)} size="sm" variant={pos === v ? "primary" : "secondary"} aria-pressed={pos === v} onClick={() => setPos(v)}>
              {v ? "带" : "不带"}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setSeed((s) => s + 1)}>
            打乱小块
          </Button>
          <Button size="sm" variant="secondary" disabled={seed === 0} onClick={() => setSeed(0)}>
            还原顺序
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setAt((i) => (i + 1) % PICTURES.length)}>
            换一张图
          </Button>
        </div>
      </LabControls>
      <LabNote tone={rows.every((r) => r.ok) ? undefined : "warn"}>
        {seed === 0
          ? `${pos ? "带" : "不带"}位置向量的这个模型，看到的是按原顺序排的 ${tokenCount(patch)} 个 token。`
          : `${comparison(a, plain)}位置题看打乱后哪些角有碎片，颜色、形状和个数仍按原图判。`}
      </LabNote>
    </Lab>
  )
}
