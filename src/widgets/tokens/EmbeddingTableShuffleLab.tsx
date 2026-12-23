import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, Source } from "@/lab"
import { ModelGate } from "../start/ModelGate"
import type { PlayModel } from "../start/play-model"
import { PREFIX, run, type Numbering, type Run } from "./embedding-table"

/*
 * 「重新编号」: the same prefix under three numberings. Moving every row with its number changes nothing the model
 * computes; changing only the numbers makes it fetch other characters' rows. Everything is computed here.
 */

export const LAB_TITLE = "重新编号"
export const RESHUFFLE_LABEL = "换一种打乱"
export const MODE_LABEL: Record<Numbering, string> = { original: "原编号", moved: "打乱，行跟着搬", "ids-only": "只改编号，表不动" }

export function note(mode: Numbering, r: Run, V: number): { tone: "neutral" | "good" | "bad"; text: string } {
  if (mode === "original") return { tone: "neutral", text: `原编号下，「${PREFIX}」后面分数最高的是「${r.top[0].ch}」。先记住这几个数，再换编号。` }
  if (mode === "moved") return { tone: "good", text: `整张词表重新排了编号（个别可能碰巧没变），每一行也跟着搬到新的行号。${V} 个分数里有 ${r.changed} 个和原来不一样，接出来的还是「${r.text}」。` }
  return { tone: "bad", text: `编号换了，表没跟着换：按新编号取到的是别的字的行。${V} 个分数里有 ${r.changed} 个和原来不一样，接出来是「${r.text}」。` }
}

function Shuffle({ play }: { play: PlayModel }) {
  const [mode, setMode] = React.useState<Numbering>("original")
  const [seed, setSeed] = React.useState(1)
  const r = React.useMemo(() => run(play, mode, seed), [play, mode, seed])
  const chars = ["\n", ...Array.from(PREFIX)]
  const V = play.tok.vocabSize
  const max = Math.max(...r.top.map((s) => s.p))
  const n = note(mode, r, V)
  return (
    <>
      <LabControls columns={1}>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented aria-label="编号方式" size="sm" value={mode} onValueChange={(v) => setMode(v as Numbering)} options={(["original", "moved", "ids-only"] as const).map((m) => ({ value: m, label: MODE_LABEL[m] }))} />
          <Button size="sm" variant="secondary" disabled={mode === "original"} onClick={() => setSeed(seed + 1)}>
            {RESHUFFLE_LABEL}
          </Button>
          {mode === "original" && <span className="text-caption text-muted-foreground">选了打乱才能换一种</span>}
        </div>
      </LabControls>
      <LabStage>
        <p className="m-0 mb-1 text-small text-muted-foreground">喂给模型的开头，最前面是一个换行：每个 token，它的编号，按这个编号取到的是谁原来的行。</p>
        <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
          {chars.map((c, i) => {
            const id = r.ids[i]
            const fetched = mode === "ids-only" ? play.tok.chars[id] : c
            return (
              <li key={i} className="flex min-w-10 flex-col items-center rounded-sm border px-1 py-1">
                <span className="text-body">{c === "\n" ? "↵" : c}</span>
                <span className="text-caption tabular text-muted-foreground">{id}</span>
                <span className={`text-caption ${fetched === c ? "text-muted-foreground" : "font-semibold"}`}>行「{fetched === "\n" ? "换行" : fetched}」</span>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 mb-1 text-small text-muted-foreground">下一个字，分数最高的 5 个。分数是模型最后算出的那串数和这个字那一行的点积。</p>
        <table className="w-full text-small tabular">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">字</th>
              <th className="font-medium">编号</th>
              <th className="font-medium">分数</th>
              <th className="w-1/2 font-medium">概率</th>
            </tr>
          </thead>
          <tbody>
            {r.top.map((s) => (
              <tr key={s.id} className="border-t">
                <td className="py-1">{s.ch === "\n" ? "换行" : s.ch}</td>
                <td>{s.id}</td>
                <td>{s.score.toFixed(2)}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 flex-1 rounded-sm bg-muted">
                      <span className="block h-full rounded-sm bg-foreground" style={{ width: `${(s.p / max) * 100}%` }} />
                    </span>
                    <span className="w-12 text-right">{(s.p * 100).toFixed(1)}%</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </LabStage>
      <LabReadouts>
        <Readout label="分数变了的 token" value={<span className="tabular">{r.changed} / {V}</span>} />
        <Readout label="挑最高的接下去" value={r.text || "（接出换行）"} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
    </>
  )
}

export function EmbeddingTableShuffleLab() {
  return (
    <Lab
      title={LAB_TITLE}
      hint="换一套编号，看模型算出的数变不变。"
      actions={<Source kind="live" detail="唐诗小 GPT（scripts/data/start/train-play.ts，种子 1）在你的浏览器里当场前向计算。打乱用带种子的随机数。" />}
    >
      <ModelGate>{(play) => <Shuffle play={play} />}</ModelGate>
    </Lab>
  )
}
