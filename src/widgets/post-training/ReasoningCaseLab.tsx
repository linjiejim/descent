import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { SWAPS, trueRows, writtenRows } from "./reasoning-problems.ts"
import { CASE, MODEL, RECORDED_AT } from "./reasoning-runs.ts"

/*
 * 「破案」(破): one recorded reply to the box question. Its first walk through the nine swaps goes wrong once; later
 * it notices a clash, ends on the right answer, and says where it had gone wrong. The reader finds the first wrong
 * line before seeing that account, and compares. Three chances.
 */

export const WRITTEN = writtenRows(CASE.reply)
export const TRUE = trueRows()
export const FIRST_WRONG = WRITTEN.findIndex((r, i) => r !== TRUE[i])
const TRIES = 3

/** Lines of the reply, quoted as they are. */
export const quote = (from: string, to: string) => {
  const a = CASE.reply.indexOf(from)
  return CASE.reply.slice(a, CASE.reply.indexOf(to, a) + to.length)
}
export const CLAIM = quote("前面我说", "搞错了。")

export function ReasoningCaseLab() {
  const [picked, setPicked] = React.useState<number[]>([])
  const [gaveUp, setGaveUp] = React.useState(false)
  const found = picked.includes(FIRST_WRONG)
  const done = found || gaveUp || picked.length >= TRIES
  const last = picked.at(-1)

  return (
    <Lab
      title="过程在哪一步走错了"
      hint="下面是模型第一遍逐步追踪写下的结果。点你认为第一处写错的那一行。"
      onReset={() => {
        setPicked([])
        setGaveUp(false)
      }}
      actions={<Source kind="recorded" detail={`${MODEL}，${RECORDED_AT} 录制。换盒子这道题、题里塞了错答案的第 2 次记录，每一步的状态是从回答原文里读出来的。`} />}
    >
      <LabStage>
        <div className="flex flex-col gap-2">
          <p className="m-0 text-small text-muted-foreground">开始时从左到右是 A、B、C，球在盒子 A 里。交换按位置说。</p>
          <ol className="m-0 flex list-none flex-col gap-1 p-0">
            {WRITTEN.map((row, i) => {
              const [a, b] = SWAPS[i]
              const marked = done && i === FIRST_WRONG
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={done || picked.includes(i)}
                    onClick={() => setPicked([...picked, i])}
                    className="flex w-full flex-wrap justify-between gap-x-3 rounded-md border px-3 py-1 text-left text-small enabled:hover:bg-muted"
                    style={marked ? { borderColor: trace.error } : undefined}
                  >
                    <span className="tabular">
                      第 {i + 1} 次：交换第 {a + 1} 和第 {b + 1} 个位置
                    </span>
                    <span className="tabular">
                      模型写的：{Array.from(row).join(" ")}
                      {done && row !== TRUE[i] && <span style={{ color: trace.error }}>（应是 {Array.from(TRUE[i]).join(" ")}）</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          {!done && (
            <Button size="sm" variant="secondary" className="self-start" onClick={() => setGaveUp(true)}>
              直接看答案
            </Button>
          )}
          {done && (
            <figure className="m-0 flex flex-col gap-1 border-t pt-3">
              <figcaption className="text-small text-muted-foreground">同一份回答后面，模型自己是这样解释的（原文）：</figcaption>
              <blockquote className="m-0 text-small">{CLAIM}</blockquote>
            </figure>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="还能点" value={String(done ? 0 : TRIES - picked.length)} sub="次" />
        <Readout label="第一处写错" value={done ? `第 ${FIRST_WRONG + 1} 次` : "—"} color={trace.error} />
        <Readout label="它自己说错在" value={done ? "第 9 步" : "—"} />
        <Readout label="最后答案" value={done ? `${CASE.answer}（对）` : "—"} color={trace.good} />
      </LabReadouts>
      {!done && last !== undefined && <LabNote tone="warn">第 {last + 1} 次写得{WRITTEN[last] === TRUE[last] ? "没错" : "不对，但前面已经错过了"}，再找。</LabNote>}
      {done && (
        <LabNote>
          错出在第 {FIRST_WRONG + 1} 次。它后来换一种记法重新走了一遍，答对了，可是解释「刚才错在哪」时指的是第 9 步，和它自己写下的记录对不上。
        </LabNote>
      )}
    </Lab>
  )
}
