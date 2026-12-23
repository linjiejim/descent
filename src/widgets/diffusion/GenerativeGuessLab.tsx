import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabStage, Source, trace } from "@/lab"
import { CloudPlot } from "./diffusion-draw"
import { CELLS, COLS, FRESH, LEAK, ROUNDS, ROWS, SEEN, caught, fromMarks, roundData, roundNumbers, surprise, type GuessShape } from "./generative-core"

export const LAB_TITLE = "你来猜下一批点落在哪"

const W = 400 / COLS
const H = 300 / ROWS
const px = (x: number) => (x + 2) * 100
const py = (y: number) => (1.5 - y) * 100

function Board({ shape, marks, shown, onToggle }: { shape: GuessShape; marks: ReadonlySet<number>; shown: boolean; onToggle: (i: number, on?: boolean) => void }) {
  const { seen, fresh } = roundData(shape)
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <CloudPlot label={shown ? `40 个给过的点和 ${FRESH} 个新点` : "40 个给过的点"}>
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <rect key={i} x={(i % COLS) * W + 0.5} y={Math.floor(i / COLS) * H + 0.5} width={W - 1} height={H - 1} fill={marks.has(i) ? trace.weights : "transparent"} fillOpacity={0.32} stroke="var(--border)" strokeWidth={1} />
        ))}
        {shown && fresh.map(([x, y], i) => <circle key={`f${i}`} cx={px(x)} cy={py(y)} r={2.4} fill={trace.good} opacity={0.75} />)}
        {seen.map(([x, y], i) => (
          <circle key={i} cx={px(x)} cy={py(y)} r={3.6} fill={trace.data} />
        ))}
      </CloudPlot>
      <div className="absolute inset-0 grid touch-manipulation" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }}>
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={marks.has(i)}
            aria-label={`第 ${Math.floor(i / COLS) + 1} 行第 ${(i % COLS) + 1} 格`}
            disabled={shown}
            className="cursor-pointer rounded-sm border border-transparent bg-transparent p-0 hover:border-muted-foreground disabled:cursor-default disabled:hover:border-transparent"
            onClick={() => onToggle(i)}
            onPointerEnter={(e) => e.buttons === 1 && onToggle(i, true)}
          />
        ))}
      </div>
    </div>
  )
}

export function GenerativeGuessLab() {
  const [shape, setShape] = React.useState<GuessShape>("moons")
  const [marks, setMarks] = React.useState<ReadonlySet<number>>(new Set())
  const [result, setResult] = React.useState<"none" | "scored" | "peek">("none")
  const shown = result !== "none"
  const n = React.useMemo(() => (shown ? roundNumbers(shape) : null), [shape, shown])
  const mine = shown && result === "scored" ? surprise(fromMarks(marks), roundData(shape).fresh) : null

  const toggle = (i: number, on?: boolean) =>
    setMarks((m) => {
      const next = new Set(m)
      if (on ?? !next.has(i)) next.add(i)
      else next.delete(i)
      return next
    })
  const go = (s: GuessShape) => {
    setShape(s)
    setMarks(new Set())
    setResult("none")
  }
  const index = ROUNDS.findIndex((r) => r.value === shape)
  const rows = n
    ? [
        ...(mine !== null ? [{ who: "你涂的", cells: marks.size, hit: caught(marks, roundData(shape).fresh), bits: mine }] : []),
        { who: "只涂 40 个点占的格子", cells: n.memoCells, hit: n.memoCaught, bits: n.memo },
        { who: "真分布（出题用的）", cells: null, hit: null, bits: n.truth },
        { who: "整板平均分", cells: COLS * ROWS, hit: FRESH, bits: n.blank },
      ]
    : []

  return (
    <Lab title={LAB_TITLE} hint={`看 ${SEEN} 个蓝点，猜新点会落在哪。涂过的格子平分 ${(1 - LEAK) * 100}%，全部 ${CELLS} 格再平分 ${LEAK * 100}%。`} actions={<Source kind="live" detail="点和新点由固定种子的公式在你的浏览器里生成；「真分布」是同一个公式抽 10 万个点数出来的。" />}>
      <LabStage>
        <Board shape={shape} marks={marks} shown={shown} onToggle={toggle} />
        {shown && (
          <table className="mx-auto mt-3 w-full max-w-xl text-small">
            <thead>
              <tr className="text-muted-foreground">
                <th className="text-left font-medium">谁</th>
                <th className="text-right font-medium">涂了几格</th>
                <th className="text-right font-medium">{FRESH} 个新点接住几个</th>
                <th className="text-right font-medium">平均信息量（比特/点）</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.who} className="border-t">
                  <td className="py-1">{r.who}</td>
                  <td className="tabular text-right">{r.cells ?? "—"}</td>
                  <td className="tabular text-right">{r.hit ?? "—"}</td>
                  <td className="tabular text-right font-semibold">{r.bits.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </LabStage>
      <LabControls columns={1}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-small text-muted-foreground">
            {ROUNDS[index].label} · 已涂 <span className="tabular">{marks.size}</span> 格
          </span>
          <Button size="sm" onClick={() => setResult("scored")} disabled={shown || !marks.size}>
            交卷
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setResult("peek")} disabled={shown}>
            直接看答案
          </Button>
          <Button size="sm" variant="ghost" onClick={() => go(shape)} disabled={!shown && !marks.size}>
            清空重来
          </Button>
          <Button size="sm" variant="ghost" onClick={() => go(ROUNDS[(index + 1) % ROUNDS.length].value)}>
            换一题
          </Button>
        </div>
      </LabControls>
      <LabNote>
        {!shown
          ? "蓝点多少不改变分配。交卷后会出现 200 个新点，用它们打分：你给一格的份额越大，新点落进去时越不意外。"
          : mine === null
            ? `绿点是 200 个新点。只涂给过的点占的 ${n!.memoCells} 格，接住 ${n!.memoCaught} 个，平均信息量 ${n!.memo.toFixed(2)} 比特；真分布是 ${n!.truth.toFixed(2)}。`
            : mine < n!.memo
              ? `这一局你是 ${mine.toFixed(2)} 比特，比只涂旧点占过的格子（${n!.memo.toFixed(2)}）低，离真分布（${n!.truth.toFixed(2)}）还差 ${(mine - n!.truth).toFixed(2)}。比特越低越好。`
              : `这一局你是 ${mine.toFixed(2)} 比特，没低过只涂旧点占过的格子的 ${n!.memo.toFixed(2)}。看看绿点落在哪些你没涂、或涂得太宽的地方。`}
      </LabNote>
    </Lab>
  )
}
