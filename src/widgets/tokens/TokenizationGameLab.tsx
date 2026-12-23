import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { mergeChunk, pairStats, tokenCount, type Symbols } from "@/engine"
import { BETTER_MERGES, BETTER_ROUND, ROUNDS, applyMerges, bpeSteps, lineChunks, show } from "./tokenization-data"

/*
 * 「当一回分词器」: the reader merges adjacent symbols of a small real corpus, K times, then BPE does the same.
 * Both are scored by how many tokens are left. No counts and no answer on screen until the reader hands in
 * (after K merges) or asks for the answer. Each chip is a button: it merges itself with the chip on its right,
 * everywhere in the corpus. Arrow keys move between chips, Enter merges.
 */

export const LAB_TITLE = "当一回分词器"
export const NEXT_LABEL = "换一局"
export const ANSWER_LABEL = "直接看答案"

export interface Picked {
  a: string
  b: string
  /** Tokens this merge saved. */
  saved: number
}

/** The corpus after `merges`, line by line. */
export function linesAfter(round: number, merges: readonly { a: string; b: string }[]): Symbols[][] {
  return ROUNDS[round].lines.map((line) => merges.reduce((chunks, m) => chunks.map((c) => mergeChunk(c, m.a, m.b)), lineChunks(line)))
}

const countOf = (lines: Symbols[][]) => tokenCount(lines.flat())

/** The sentence under the board once the round is over. */
export function verdict(round: number, picked: readonly Picked[]): { tone: "good" | "neutral" | "warn"; text: string } {
  const r = ROUNDS[round]
  const bpe = bpeSteps(r)
  const start = countOf(linesAfter(round, []))
  const mine = start - picked.reduce((n, p) => n + p.saved, 0)
  const theirs = bpe[bpe.length - 1].left
  if (picked.length < r.k) {
    return { tone: "neutral", text: `BPE 合并 ${r.k} 次，从 ${start} 个 token 压到 ${theirs} 个。` + (picked.length ? `你做了 ${picked.length} 次，剩 ${mine} 个。` : "") }
  }
  if (mine < theirs) return { tone: "good", text: `这一局你剩 ${mine} 个，比 BPE 的 ${theirs} 个还少 ${theirs - mine} 个。BPE 每步只挑当下次数最多的一对，不保证合并 ${r.k} 次后总数最少。` }
  const first = picked.findIndex((p, i) => p.saved < bpe[i].count)
  const why = first < 0 ? "" : ` 第 ${first + 1} 步，你合并「${show(picked[first].a)}」和「${show(picked[first].b)}」少了 ${picked[first].saved} 个；BPE 那一步合并「${show(bpe[first].a)}」和「${show(bpe[first].b)}」，少了 ${bpe[first].count} 个。`
  if (mine === theirs) return { tone: "good", text: `这一局你和 BPE 一样，合并 ${r.k} 次后都剩 ${mine} 个 token。${why}` }
  return { tone: "warn", text: `这一局合并 ${r.k} 次后，你剩 ${mine} 个，BPE 剩 ${theirs} 个，多 ${mine - theirs} 个。${why}` }
}

function Board({ lines, onMerge, label }: { lines: Symbols[][]; onMerge?: (a: string, b: string) => void; label: string }) {
  const [hot, setHot] = React.useState<string | null>(null)
  const [cursor, setCursor] = React.useState(0)
  const root = React.useRef<HTMLDivElement>(null)
  const refocus = React.useRef(false)
  // the chips that have a right neighbour, in reading order
  const slots: { key: string; a: string; b: string }[] = []
  lines.forEach((chunks, l) => chunks.forEach((c, ci) => c.forEach((s, i) => i + 1 < c.length && slots.push({ key: `${l}-${ci}-${i}`, a: s, b: c[i + 1] }))))
  const at = Math.min(cursor, Math.max(0, slots.length - 1))
  const button = (i: number) => root.current?.querySelectorAll<HTMLButtonElement>("button[data-chip]")[i]

  React.useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    button(at)?.focus()
  })

  const move = (to: number) => {
    const i = Math.max(0, Math.min(slots.length - 1, to))
    setCursor(i)
    button(i)?.focus()
  }

  let n = -1
  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      className="flex flex-col gap-2"
      onKeyDown={(e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0
        if (d) move(at + d)
        else if (e.key === "Home") move(0)
        else if (e.key === "End") move(slots.length - 1)
        else return
        e.preventDefault()
      }}
    >
      {lines.map((chunks, l) => (
        <div key={l} className="flex flex-wrap gap-y-1">
          {chunks.map((c, ci) => (
            <span key={ci} className="mr-1 flex flex-wrap gap-y-1">
              {c.map((s, i) => {
                const can = !!onMerge && i + 1 < c.length
                const mine = can ? ++n : -1
                const pair = can ? `${s}\u0000${c[i + 1]}` : ""
                const left = i > 0 ? `${c[i - 1]}\u0000${s}` : ""
                const lit = !!hot && (pair === hot || left === hot)
                const cls = `min-w-7 rounded-sm border px-1 py-0.5 text-center text-heading whitespace-pre ${Array.from(s).length > 1 ? "bg-muted font-medium" : "bg-background"} ${i + 1 < c.length ? "mr-0.5" : ""}`
                const style = lit ? { borderColor: trace.data, boxShadow: "none", outline: `1px solid ${trace.data}` } : undefined
                return can ? (
                  <button
                    key={i}
                    type="button"
                    data-chip
                    tabIndex={mine === at ? 0 : -1}
                    className={`${cls} cursor-pointer`}
                    style={style}
                    aria-label={`把「${show(s)}」和「${show(c[i + 1])}」合并`}
                    onFocus={() => (setCursor(mine), setHot(pair))}
                    onBlur={() => setHot(null)}
                    onPointerEnter={() => setHot(pair)}
                    onPointerLeave={() => setHot(null)}
                    onClick={(e) => {
                      refocus.current = e.detail === 0
                      setCursor(mine)
                      setHot(null)
                      onMerge(s, c[i + 1])
                    }}
                  >
                    {show(s)}
                  </button>
                ) : (
                  <span key={i} className={cls} style={style}>
                    {show(s)}
                  </span>
                )
              })}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

export function TokenizationGameLab() {
  const [round, setRound] = React.useState(0)
  const [picked, setPicked] = React.useState<Picked[]>([])
  const [gaveUp, setGaveUp] = React.useState(false)
  const r = ROUNDS[round]
  const lines = linesAfter(round, picked)
  const start = countOf(linesAfter(round, []))
  const left = countOf(lines)
  const done = gaveUp || picked.length >= r.k
  const bpe = done ? bpeSteps(r) : []
  const restart = () => (setPicked([]), setGaveUp(false))
  const merge = (a: string, b: string) => {
    const count = pairStats(lines.flat()).find((s) => s.a === a && s.b === b)!.count
    setPicked([...picked, { a, b, saved: count }])
  }
  const v = done ? verdict(round, picked) : null

  return (
    <Lab title={LAB_TITLE} hint={`挑相邻的两个符号合并，一共 ${r.k} 次，让剩下的 token 越少越好。`} actions={<Source kind="live" detail={`语料：${r.from}。次数和剩下的 token 数都在你的浏览器里现场数。`} />}>
      <LabStage>
        <Board lines={lines} onMerge={done ? undefined : merge} label="语料。点一个符号，它和右边那个在整段语料里一起合并。方向键换位置。" />
        <p className="mt-2 text-caption text-muted-foreground">
          {r.from}。一串字母或汉字、一串标点各是一块。前面的空格（␣）也算在这块里，合并不跨块。
        </p>
      </LabStage>
      <LabReadouts>
        <Readout label="一个字符一个 token" value={<span className="tabular">{start}</span>} />
        <Readout label="现在还剩" value={<span className="tabular">{left}</span>} />
        <Readout label="已合并" value={<span className="tabular">{picked.length} / {r.k}</span>} />
      </LabReadouts>
      <LabControls columns={1}>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={!picked.length || done} onClick={() => setPicked(picked.slice(0, -1))}>
            撤销一步
          </Button>
          <Button variant="secondary" size="sm" disabled={!picked.length && !gaveUp} onClick={restart}>
            重来这一局
          </Button>
          <Button variant="secondary" size="sm" disabled={done} onClick={() => setGaveUp(true)}>
            {ANSWER_LABEL}
          </Button>
          <Button size="sm" onClick={() => (restart(), setRound((round + 1) % ROUNDS.length))}>
            {NEXT_LABEL}
          </Button>
        </div>
      </LabControls>
      {v ? (
        <>
          <LabStage plain>
            <table className="w-full text-small tabular">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-1 font-medium">第几步</th>
                  <th className="font-medium">你合并的（少几个）</th>
                  <th className="font-medium">BPE 合并的（少几个）</th>
                  <th className="text-right font-medium">BPE 还剩</th>
                </tr>
              </thead>
              <tbody>
                {bpe.map((s, i) => (
                  <tr key={i} className="border-t">
                    <td className="py-1">{i + 1}</td>
                    <td>{picked[i] ? `${show(picked[i].a)} + ${show(picked[i].b)}（${picked[i].saved}）` : "没做"}</td>
                    <td>
                      {show(s.a)} + {show(s.b)}（{s.count}）
                    </td>
                    <td className="text-right">{s.left}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </LabStage>
          <LabNote tone={v.tone}>
            {v.text}
            {round === BETTER_ROUND && ` 这段语料上就有比 BPE 更省的合并顺序：先合并「e」和「r」，6 次后剩 ${applyMerges(r, BETTER_MERGES)} 个。`}
          </LabNote>
        </>
      ) : (
        <LabNote>点一个符号，它就和右边那个合并，整段语料里同样的一对一起合。合并 {r.k} 次后和 BPE 对答案。</LabNote>
      )}
    </Lab>
  )
}
