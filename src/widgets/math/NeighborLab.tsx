import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace, useWidth } from "@/lab"
import { CHOSEN, CORPUS, DRAW_MAX, TOP, distribution, drawCounts, drawnShares, prob, shown, type Chosen, type Dir } from "./probability"

/*
 * 「挨着它的是什么字」: the reader picks a character and a side (what comes right after it, what comes right
 * before it, inside one line of a 五言绝句) and sees that side's distribution as counted in the corpus: one bar per
 * neighbour, the eight most frequent and the rest lumped together, adding up to 1. Then draws from it: the seeded
 * stream of probability.ts, the first n of it, and each character's share of those draws next to its probability.
 */

export const LAB_TITLE = "挨着它的是什么字"
export const DIR_LABEL: Record<Dir, string> = { next: "后面接的字", prev: "前面的字" }

/** Colours: the probability as counted, the share of the draws. */
export const PROB_C = trace.data
export const DRAW_C = trace.loss

export const DEFAULT = { char: "明" as Chosen, dir: "next" as Dir, draws: 20 }

/** One row of the picture: a character (or the rest), its probability, its share of the draws. */
export interface Row {
  label: string
  count: number
  p: number
  drawn: number
  other?: number
}

export function rows(char: Chosen, dir: Dir, draws: number): Row[] {
  const d = distribution(char, dir)
  const s = shown(d)
  const sh = drawnShares(char, dir, draws)
  return [...s.top.map((e, i) => ({ label: e.c, count: e.n, p: e.p, drawn: sh.top[i] })), { label: "其他", count: s.other.n, p: s.other.p, drawn: sh.other, other: s.other.kinds }]
}

/** The plain-words state. Exported for the tests. */
export function note(char: Chosen, dir: Dir, draws: number): string {
  const d = distribution(char, dir)
  const top = d.entries[0]
  const n = Math.round(draws)
  const got = drawCounts(char, dir, n)[0]
  const where = dir === "next" ? `「${char}」后面有字的地方一共 ${d.total} 处，接过 ${d.entries.length} 种字` : `「${char}」前面有字的地方一共 ${d.total} 处，前面出现过 ${d.entries.length} 种字`
  const head = `${where}；「${top.c}」最多，${top.n} 处，概率 ${prob(top.p)}。`
  const tail = `按这个分布抽了 ${n} 次，「${top.c}」抽到 ${got} 次，比例 ${prob(got / n)}。`
  return head + tail
}

// drawn in CSS pixels (the viewBox follows the picture's real width), so the labels stay 12–15 px on a phone too
const ROW = 27
const TOP_PAD = 26
const LEFT = 40
/** Room right of the longest bar for its value, 「0.85（150 种字）」. */
const VALUE_W = 118
const H = TOP_PAD + (TOP + 1) * ROW + 8
const fx = (v: number) => v.toFixed(2)

function Picture({ char, dir, draws, width }: { char: Chosen; dir: Dir; draws: number; width: number }) {
  const rs = rows(char, dir, draws)
  const W = Math.max(280, Math.round(width))
  const BAR_W = W - LEFT - VALUE_W
  const x = (p: number) => LEFT + p * BAR_W
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block h-auto max-w-full" role="img" aria-label={`「${char}」${DIR_LABEL[dir]}的分布：${rs.map((r) => `${r.label} ${prob(r.p)}`).join("，")}`}>
      {/* the axis: 0 to 1 */}
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={TOP_PAD - 6} y2={H - 6} stroke="var(--border)" strokeWidth={v === 0 ? 1.25 : 0.75} />
          <text x={x(v)} y={TOP_PAD - 10} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
            {v === 0 ? "0" : v === 1 ? "1" : String(v)}
          </text>
        </g>
      ))}
      {rs.map((r, i) => {
        const y = TOP_PAD + i * ROW
        return (
          <g key={r.label}>
            <text x={LEFT - 10} y={y + 13} textAnchor="end" fontSize={r.other ? 12 : 15} fontWeight={600} fill={r.other ? "var(--muted-foreground)" : "var(--foreground)"}>
              {r.label}
            </text>
            <rect x={x(0)} y={y + 2} width={fx(Math.max(0, r.p * BAR_W))} height={11} fill={PROB_C} opacity={r.other ? 0.45 : 0.85} rx={1.5} />
            <rect x={x(0)} y={y + 15} width={fx(Math.max(0, r.drawn * BAR_W))} height={5} fill={DRAW_C} rx={1} />
            <text x={x(Math.max(r.p, r.drawn)) + 6} y={y + 13} fontSize={12} fill="var(--muted-foreground)" className="tabular">
              {prob(r.p)}
              {r.other ? `（${r.other} 种字）` : ""}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function NeighborLab() {
  const [char, setChar] = React.useState<Chosen>(DEFAULT.char)
  const [dir, setDir] = React.useState<Dir>(DEFAULT.dir)
  const [draws, setDraws] = React.useState(DEFAULT.draws)
  const d = distribution(char, dir)
  const n = Math.round(draws)
  const sum = d.entries.reduce((s, e) => s + e.p, 0)
  const top = d.entries[0]
  const got = drawCounts(char, dir, n)[0]
  const [box, width] = useWidth<HTMLDivElement>(480)
  return (
    <Lab
      title={LAB_TITLE}
      hint="挑一个字和一边，看那一边的字的分布；再拖动「抽几次」。盯住两样：换了字或换了一边，分布怎么变；抽得越多，橙色的比例离蓝色的概率有多近。"
      onReset={() => {
        setChar(DEFAULT.char)
        setDir(DEFAULT.dir)
        setDraws(DEFAULT.draws)
      }}
      actions={
        <Source
          kind="live"
          detail={`数据是《全唐诗》电子语料里的 ${CORPUS.poems} 首五言绝句（课程的诗歌语料，public/data/corpus/tang-wujue.json）。「五言绝句」是脚本按句式筛的：两个由逗号隔开的五字对句，繁体转简体后按文字去重，没有逐首核对格律。只数同一句里挨着的两个字。计数由 scripts/data/math/probability-corpus.ts 离线数好，概率（次数 ÷ 总数）和抽字都在你的浏览器里当场算：抽字用课程引擎的随机数（种子固定，同一个设置每次都是同一组结果），和小 GPT 接下一个字时抽字用的是同一个函数。`}
        />
      }
    >
      <LabStage>
        <figure className="m-0 min-w-0">
          <div ref={box} className="w-full">
            <Picture char={char} dir={dir} draws={n} width={width} />
          </div>
          <figcaption className="mt-1 text-caption text-muted-foreground">
            蓝条：统计出来的概率（次数 ÷ {d.total}）；橙条：按这个分布抽 {n} 次，抽到它的比例。最下面一条是其余的字合在一起。条旁的小数是四舍五入的，「所有概率加起来」按次数算。这里每次抽都用同一张表、互不影响；小模型连着写字时，每抽一个字就接回前文，再算下一张表
          </figcaption>
        </figure>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="字">
          <Segmented aria-label="挑一个字" size="sm" value={char} onValueChange={(v) => setChar(v as Chosen)} options={CHOSEN.map((c) => ({ value: c, label: c }))} />
        </ControlField>
        <ControlField label="看哪一边">
          <Segmented aria-label="看哪一边" size="sm" value={dir} onValueChange={(v) => setDir(v as Dir)} options={(["next", "prev"] as const).map((v) => ({ value: v, label: DIR_LABEL[v] }))} />
        </ControlField>
        <SliderField label="抽几次" value={draws} onChange={(v) => setDraws(Math.round(v))} min={1} max={DRAW_MAX} log format={(v) => `${Math.round(v)} 次`} color={DRAW_C} />
      </LabControls>
      <LabReadouts>
        <Readout label="一共数了" value={`${d.total} 处`} />
        <Readout label="不同的字" value={`${d.entries.length} 种`} />
        <Readout label={`「${top.c}」的概率`} value={prob(top.p)} color={PROB_C} sub={`${top.n} ÷ ${d.total}`} />
        <Readout label={`抽到「${top.c}」的比例`} value={prob(got / n)} color={DRAW_C} sub={`${got} ÷ ${n}`} />
        <Readout label="所有概率加起来" value={String(Math.round(sum * 1e9) / 1e9)} />
      </LabReadouts>
      <LabNote>{note(char, dir, n)}</LabNote>
    </Lab>
  )
}
