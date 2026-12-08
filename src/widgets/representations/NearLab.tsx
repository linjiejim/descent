import * as React from "react"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabStage, Segmented, SliderField, Source, trace } from "@/lab"
import { neighbours, pcaMap, type Hit, type Table } from "./charvec"
import { f2 } from "./format"
import { LOAD_FAILED, useCharVec, type Loaded } from "./useCharVec"

/*
 * 「相近的字」: every character's 64 numbers, before and after training. Pick a character; the list is the characters
 * whose vectors point most nearly the same way (cosine similarity, over all 3048), and the map is the 400 commonest
 * characters drawn on the two directions in which their vectors spread most (the map flattens 64 numbers to 2, so
 * the list, not the map, is what is exact). Before training the vectors are the random starting numbers; after, the
 * ones the script ended with. The same characters, the same arithmetic, two tables.
 */

export const LAB_TITLE = "相近的字"
export const MAP_SHOWN = 400
export const PICKS = ["春", "山", "酒", "三", "东", "愁"]
export const START_CHAR = "春"
export const START_K = 8
export type When = "before" | "after"
export const WHEN_LABEL: Record<When, string> = { before: "训练前", after: "训练后" }

/** The plain-words reading of a neighbour list. Exported for the tests. */
export function note(ch: string, when: When, hits: Hit[]): { tone: "neutral" | "warn"; text: string } {
  if (hits.length === 0) return { tone: "neutral", text: "" }
  const list = hits
    .slice(0, 5)
    .map((h) => h.ch)
    .join("")
  const best = hits[0].cos
  const worst = hits[hits.length - 1].cos
  if (when === "before")
    return { tone: "warn", text: `训练前，「${ch}」最近的是「${list}」…，余弦相似度最高也只有 ${f2(best)}。这个名次来自初始化的随机数字，单靠这份排序读不出字义或共现关系。` }
  return { tone: "neutral", text: `训练后，「${ch}」最近的是「${list}」…：余弦相似度从 ${f2(best)} 排到 ${f2(worst)}（共 ${hits.length} 个）。这是这一次训练的结果，换一个随机种子，具体的字和排序会有出入。` }
}

const W = 620
const H = 400
const PAD = 14

function CharMap({ table, ch, hits, mapKey }: { table: Table; ch: number; hits: Hit[]; mapKey: string }) {
  const map = React.useMemo(() => pcaMap(table, MAP_SHOWN), [table])
  const frame = React.useMemo(() => {
    const xs = map.points.map((p) => p.x).sort((a, b) => a - b)
    const ys = map.points.map((p) => p.y).sort((a, b) => a - b)
    const q = (a: number[], f: number) => a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))]
    const [x0, x1, y0, y1] = [q(xs, 0.01), q(xs, 0.99), q(ys, 0.01), q(ys, 0.99)]
    const k = Math.min((W - 2 * PAD) / (x1 - x0 || 1), (H - 2 * PAD) / (y1 - y0 || 1))
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
    return (x: number, y: number): [number, number] => [clamp(W / 2 + (x - cx) * k, PAD, W - PAD), clamp(H / 2 - (y - cy) * k, PAD, H - PAD)]
  }, [map])
  const chars = Array.from(table.chars)
  const [sx, sy] = frame(...map.at(ch))
  // the plain characters are drawn only where they touch nothing: the selected one and its neighbours first, then the
  // commonest characters in order, each skipped if it would overlap one already placed
  const background = React.useMemo(() => {
    const boxes: [number, number, number][] = [[sx, sy, 34]]
    for (const h of hits) boxes.push([...frame(...map.at(h.i)), 24] as [number, number, number])
    const out: { i: number; ch: string; x: number; y: number }[] = []
    const skip = new Set([ch, ...hits.map((h) => h.i)])
    for (const p of map.points) {
      if (skip.has(p.i)) continue
      const [x, y] = frame(p.x, p.y)
      if (boxes.some(([bx, by, r]) => Math.abs(bx - x) < (r + 13) / 2 && Math.abs(by - y) < (r + 13) / 2)) continue
      boxes.push([x, y, 13])
      out.push({ i: p.i, ch: p.ch, x, y })
    }
    return out
  }, [map, frame, ch, hits, sx, sy])
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`以 ${MAP_SHOWN} 个常见的字为背景的二维示意图，选中「${chars[ch]}」，名单里最近的字：${hits.map((h) => h.ch).join("")}（名单里的字不在这 ${MAP_SHOWN} 个里时也会画出）`} data-map={mapKey}>
      {background.map((p) => (
        <text key={p.i} x={p.x} y={p.y} fontSize={12} textAnchor="middle" dominantBaseline="central" fill="var(--faint-foreground)" opacity={0.75}>
          {p.ch}
        </text>
      ))}
      {hits.map((h) => {
        const [x, y] = frame(...map.at(h.i))
        return (
          <g key={h.i}>
            <line x1={sx} y1={sy} x2={x} y2={y} stroke={trace.fourth} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
          </g>
        )
      })}
      {hits.map((h) => {
        const [x, y] = frame(...map.at(h.i))
        return (
          <text key={h.i} x={x} y={y} fontSize={17} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill={trace.fourth}>
            {h.ch}
          </text>
        )
      })}
      <text x={sx} y={sy} fontSize={26} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill={trace.data}>
        {chars[ch]}
      </text>
    </svg>
  )
}

function List({ hits, when }: { hits: Hit[]; when: When }) {
  const max = Math.max(0.01, ...hits.map((h) => Math.abs(h.cos)))
  return (
    <ol className="tabular m-0 grid list-none gap-1 p-0 text-small" aria-label={`余弦相似度最高的字，${WHEN_LABEL[when]}`}>
      {hits.map((h, i) => (
        <li key={h.i} className="grid grid-cols-[1.2rem_1.6rem_1fr_2.8rem] items-center gap-1">
          <span className="text-caption text-faint-foreground">{i + 1}</span>
          <span className="text-body font-medium">{h.ch}</span>
          <span className="h-1.5 rounded-sm bg-muted">
            <span className="block h-full rounded-sm" style={{ width: `${Math.max(2, (Math.max(0, h.cos) / max) * 100)}%`, background: trace.fourth }} />
          </span>
          <span className="text-right text-muted-foreground">{f2(h.cos)}</span>
        </li>
      ))}
    </ol>
  )
}

export function NearLabView({ loaded }: { loaded: Loaded }) {
  const [when, setWhen] = React.useState<When>("after")
  const [ch, setCh] = React.useState(START_CHAR)
  const [k, setK] = React.useState(START_K)
  const [draft, setDraft] = React.useState("")
  const table = when === "after" ? loaded.trained : loaded.untrained
  const idx = table.index.get(ch) ?? 0
  const hits = React.useMemo(() => neighbours(table, idx, k), [table, idx, k])
  const n = note(ch, when, hits)
  const typed = Array.from(draft)[0]
  const unknown = typed !== undefined && !table.index.has(typed)
  return (
    <Lab
      title={LAB_TITLE}
      hint="选一个字，在训练前后之间切换，看和它最近的字有没有变。"
      onReset={() => {
        setWhen("after")
        setCh(START_CHAR)
        setK(START_K)
        setDraft("")
      }}
      actions={
        <Source
          kind="live"
          detail={`余弦相似度、近邻名单和地图在你的浏览器里当场算。字向量是 ${loaded.doc.stats.poems} 首五言绝句和五言律诗（从《全唐诗》按行数、字数和标点筛出）上离线训练的 ${loaded.doc.dim} 维字向量，字表 ${loaded.doc.stats.vocab} 个字（出现至少 ${loaded.doc.minCount} 次），skip-gram，种子 ${loaded.doc.seed}，脚本 scripts/data/representations/train_char_vectors.py。训练前的向量是脚本训练开始时的随机数，页面用同一个种子重画。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid items-start gap-4 @[38rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <figure className="m-0 min-w-0">
              <CharMap table={table} ch={idx} hits={hits} mapKey={when} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                背景是 {MAP_SHOWN} 个最常见的字（互相挡住的略去），64 个数合成最能把它们展开的两条轴来摆。蓝：选中的字；黄：名单里的字，不在这 {MAP_SHOWN} 个里的也画出。训练前后各排各的，坐标不能逐点比较；比较请看名单里的余弦相似度。
              </figcaption>
            </figure>
            <List hits={hits} when={when} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="向量" className="col-span-full">
          <Segmented aria-label="训练前或训练后" size="sm" value={when} onValueChange={(v) => setWhen(v as When)} options={(["before", "after"] as const).map((w) => ({ value: w, label: WHEN_LABEL[w] }))} />
        </ControlField>
        <ControlField label="选一个字" className="col-span-full">
          <div className="flex flex-wrap items-center gap-1.5">
            {PICKS.map((p) => (
              <Button key={p} size="sm" variant={p === ch ? "primary" : "secondary"} onClick={() => setCh(p)} aria-pressed={p === ch}>
                {p}
              </Button>
            ))}
            <Input
              aria-label="输入一个字"
              placeholder="或输入一个字"
              className="h-8 w-28"
              value={draft}
              onChange={(e) => {
                const v = Array.from(e.target.value).slice(-1).join("")
                setDraft(v)
                if (v && loaded.trained.index.has(v)) setCh(v)
              }}
            />
          </div>
          {unknown && <p className="mt-1 text-caption text-muted-foreground">「{typed}」不在字表里：字表只有唐诗里出现至少 {loaded.doc.minCount} 次的 {loaded.doc.stats.vocab} 个字。</p>}
        </ControlField>
        <SliderField label="看几个近邻" value={k} onChange={(v) => setK(Math.round(v))} min={3} max={12} step={1} format={(v) => `${Math.round(v)} 个`} color={trace.fourth} />
      </LabControls>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </Lab>
  )
}

export function NearLab() {
  const s = useCharVec()
  if (s.status === "ready") return <NearLabView loaded={s} />
  return (
    <Lab title={LAB_TITLE} actions={<Source kind="live" />}>
      <LabNote tone={s.status === "error" ? "bad" : "neutral"}>{s.status === "error" ? LOAD_FAILED : "载入字向量…"}</LabNote>
    </Lab>
  )
}
