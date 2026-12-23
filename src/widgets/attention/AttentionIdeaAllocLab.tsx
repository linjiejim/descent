import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { CLASSES, CLASS_SIZE, answerOf, makeRound, matches, solveRound, type Round } from "./attention-idea"

/*
 * 「当一回注意力」: the reader hands out 100% of attention over five items to answer 「问甲」, then sees the output of
 * their weights next to the dot-product attention's, on the same ruler (the distance to the right answer). Nothing
 * about the answer is on screen until they hand it in (or ask to see it).
 */

export const ALLOC_TITLE = "当一回注意力"
const UNIT = 5
/** The one way of naming the pick-one baseline: on the ruler, in the readout, in the film and in the fact sheet. */
export const ONLY_ONE = "只给一个（同类里最接近答案的）"
const TOTAL = 100

const f2 = (v: number) => v.toFixed(2)
const pct = (v: number) => `${Math.round(v * 100)}%`
export const itemName = (r: Round, j: number) => `${CLASSES[r.items[j].cls]}${r.items[j].num}`

/** The plain-words reading once the answer is shown. Exported for the tests. */
export function verdict(r: Round, mine: number[] | null): string {
  const s = solveRound(r)
  const asked = CLASSES[r.ask]
  const head = `正确答案是所有${asked}的数字平均 ${f2(s.target)}。点积注意力给出 ${f2(s.answer)}，差 ${f2(s.error)}。`
  if (!mine) return `${head}打分过 softmax 后，每个${asked}分到一样多，别的条目也分到一点，所以不完全等于 ${f2(s.target)}。`
  const answer = answerOf(r, mine.map((u) => u / TOTAL))
  const err = Math.abs(answer - s.target)
  const onOthers = mine.reduce((a, u, j) => a + (r.items[j].cls === r.ask ? 0 : u), 0)
  const used = mine.filter((u) => u > 0).length
  const why =
    onOthers > 0
      ? `你分了 ${onOthers}% 给别的条目，它们的数字也混进了结果。`
      : used === 1
        ? `你只挑了一个${asked}，别的${asked}的数字没进结果。`
        : matches(r).length === 3
          ? `你的注意力只在${asked}上。三个${asked}各分三分之一，正好等于平均；这里一次调 5%，只能凑近。别的分法也可能碰巧更准。`
          : `你的注意力只在${asked}上；各个${asked}分得一样多时，正好等于平均。`
  return `${head}这一局你的结果是 ${f2(answer)}，差 ${f2(err)}。${why}`
}

function Ruler({ target, marks }: { target: number; marks: { label: string; value: number; color: string }[] }) {
  const pos = (v: number) => `${((Math.min(9, Math.max(1, v)) - 1) / 8) * 100}%`
  return (
    <div className="mt-4 px-3" role="img" aria-label={`数轴 1 到 9。正确答案 ${f2(target)}。${marks.map((m) => `${m.label} ${f2(m.value)}`).join("。")}`}>
      {marks.map((m) => (
        <div key={m.label} className="mb-1">
          <p className="tabular text-caption">
            {m.label} {f2(m.value)}
          </p>
          <div className="relative h-4">
            <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
            <div className="absolute top-0 h-full w-px border-l border-dashed border-foreground" style={{ left: pos(target) }} />
            <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: pos(m.value), background: m.color }} />
          </div>
        </div>
      ))}
      <div className="relative h-5 text-caption text-faint-foreground">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <span key={n} className="tabular absolute -translate-x-1/2" style={{ left: pos(n) }}>
            {n}
          </span>
        ))}
      </div>
    </div>
  )
}

export function AttentionIdeaAllocLab() {
  const [seed, setSeed] = React.useState(1)
  const [units, setUnits] = React.useState<number[]>([0, 0, 0, 0, 0])
  const [shown, setShown] = React.useState<null | "mine" | "answer">(null)
  const round = React.useMemo(() => makeRound(seed), [seed])
  const solved = React.useMemo(() => solveRound(round), [round])
  const used = units.reduce((a, b) => a + b, 0)
  const left = TOTAL - used
  const asked = CLASSES[round.ask]
  const complete = left === 0
  const mine = complete ? units : null
  const myAnswer = mine ? answerOf(round, mine.map((u) => u / TOTAL)) : null
  const done = shown !== null
  const reset = (s: number) => {
    setSeed(s)
    setUnits([0, 0, 0, 0, 0])
    setShown(null)
  }
  const add = (j: number, d: number) => setUnits((u) => u.map((x, i) => (i === j ? Math.max(0, Math.min(x + d, x + (TOTAL - u.reduce((a, b) => a + b, 0)))) : x)))
  return (
    <Lab
      title={ALLOC_TITLE}
      hint={`你来分 100% 的注意力。提问是「问${asked}」，要的答案是所有${asked}的数字平均。你的结果 = 每个条目的数字 × 你给它的注意力，再加起来。`}
      onReset={() => reset(1)}
      actions={
        <Source
          kind="live"
          detail={`题目用固定种子在你的浏览器里随机出。每个条目的向量是 4 个数：前 3 个标类别（自己那一类是 ${CLASS_SIZE}，另两个是 0），第 4 个是它的数字；提问的向量只有类别，数字那一格是 0。打分是点积，softmax 得权重，按权重把向量加起来，读第 4 个数。没有查询、键、值三个矩阵。这一行里提问自己不参与分配。「${ONLY_ONE}」是看着正确答案，在同类里挑出来的。`}
        />
      }
    >
      <LabStage>
        <p className="mb-2 text-body">
          问<span className="font-semibold">{asked}</span>
          <span className="ml-3 text-small text-muted-foreground">第 {seed} 题</span>
        </p>
        <ul className="flex flex-col gap-2" aria-label="把注意力分给五个条目">
        {round.items.map((_, j) => (
            <li key={j} className="grid grid-cols-[2.6rem_1fr_3rem_auto] items-center gap-2">
              <span className="text-body font-medium">{itemName(round, j)}</span>
              <span className="h-2.5 rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full" style={{ width: `${units[j]}%`, background: trace.fourth }} />
              </span>
              <span className="tabular text-right text-small" aria-label={`第 ${j + 1} 项 ${itemName(round, j)} 分到 ${units[j]}%`}>
                {units[j]}%
              </span>
              <span className="flex gap-1">
                <Button size="sm" variant="secondary" disabled={done || units[j] === 0} onClick={() => add(j, -UNIT)} aria-label={`第 ${j + 1} 项 ${itemName(round, j)} 减 ${UNIT}%`}>
                  −5
                </Button>
                <Button size="sm" variant="secondary" disabled={done || left === 0} onClick={() => add(j, UNIT)} aria-label={`第 ${j + 1} 项 ${itemName(round, j)} 加 ${UNIT}%`}>
                  +5
                </Button>
                <Button size="sm" variant="secondary" disabled={done || left === 0} onClick={() => add(j, 25)} aria-label={`第 ${j + 1} 项 ${itemName(round, j)} 加 25%`}>
                  +25
                </Button>
              </span>
            </li>
          ))}
        </ul>
        {done && (
          <div className="mt-4">
            <table className="tabular w-full text-small" aria-label="点积注意力怎么分的">
              <thead className="text-caption text-faint-foreground">
                <tr>
                  <th className="text-left font-medium">条目</th>
                  <th className="text-right font-medium">打分（点积）</th>
                  <th className="text-right font-medium">过 softmax 后的权重</th>
                  <th className="text-right font-medium">你的</th>
                </tr>
              </thead>
              <tbody>
                {round.items.map((_, j) => (
                  <tr key={j} className={cn("border-t", solved.scores[j] > 0 && "font-medium")}>
                    <td>{itemName(round, j)}</td>
                    <td className="text-right">{solved.scores[j]}</td>
                    <td className="text-right">{(solved.weights[j] * 100).toFixed(1)}%</td>
                    <td className="text-right">{shown === "mine" ? `${units[j]}%` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Ruler
              target={solved.target}
              marks={[
                ...(shown === "mine" && myAnswer !== null ? [{ label: "你", value: myAnswer, color: trace.data }] : []),
                { label: "点积注意力", value: solved.answer, color: trace.fourth },
                { label: ONLY_ONE, value: solved.onlyOne.answer, color: trace.error },
                { label: "五个一样多", value: solved.even.answer, color: trace.theory },
              ]}
            />
            <p className="mt-1 text-caption text-faint-foreground">虚线是正确答案 {f2(solved.target)}，离虚线越近越好。「{ONLY_ONE}」是用正确答案挑的。</p>
          </div>
        )}
      </LabStage>
      {done && (
        <LabReadouts>
          {shown === "mine" && myAnswer !== null && <Readout label="你的结果 / 差" value={`${f2(myAnswer)} / ${f2(Math.abs(myAnswer - solved.target))}`} color={trace.data} />}
          <Readout label="点积注意力 / 差" value={`${f2(solved.answer)} / ${f2(solved.error)}`} color={trace.fourth} />
          <Readout label={`${ONLY_ONE} / 差`} value={`${f2(solved.onlyOne.answer)} / ${f2(solved.onlyOne.error)}`} color={trace.error} />
        </LabReadouts>
      )}
      <LabControls>
        <p className="tabular text-small" role="status">
          {done ? `打分过 softmax 后，每个${asked}分到 ${pct(solved.weights[solved.scores.findIndex((s) => s > 0)])}。` : `还剩 ${left}% 没分。`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!complete || done} onClick={() => setShown("mine")}>
            交卷
          </Button>
          <Button size="sm" variant="secondary" disabled={done} onClick={() => setShown("answer")}>
            直接看答案
          </Button>
          <Button size="sm" variant="secondary" onClick={() => reset(seed + 1)}>
            换一题
          </Button>
          {!done && used > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setUnits([0, 0, 0, 0, 0])}>
              清空
            </Button>
          )}
        </div>
      </LabControls>
      <LabNote tone="neutral">{done ? verdict(round, shown === "mine" ? units : null) : matches(round).length === 3 ? `分完 100% 才能交卷。这一题有三个${asked}，三份没法恰好均分，可以试 30%、35%、35%。` : "分完 100% 才能交卷。"}</LabNote>
    </Lab>
  )
}
