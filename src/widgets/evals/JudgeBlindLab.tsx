import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { pct0 } from "./noise-format"
import { CALLS, MODEL, QUESTIONS, RECORDED, coinFirstTwice, judgeTally, readerTally, rounds, type Slot } from "./judging"

/*
 * 「盲评十二对」: the reader picks the better of two answers, twelve times. Unknown to them until the end, each of six
 * pairs came twice with the two swapped, so their own consistency and pull towards one position can be counted, next
 * to the model judge's on the same six pairs.
 */

export const BLIND_TITLE = "盲评十二对"
export const PICK = { 1: "回答 1 更好", 2: "回答 2 更好", 0: "一样好" } as const
export const SKIP_LABEL = "直接看裁判的记录"
export const NEXT_LABEL = "换一套顺序"

export function JudgeBlindLab() {
  const [game, setGame] = React.useState(0)
  const [picks, setPicks] = React.useState<Slot[]>([])
  const [skipped, setSkipped] = React.useState(false)
  const all = React.useMemo(() => rounds(game), [game])
  const done = picks.length >= all.length
  const show = done || skipped
  const now = all[Math.min(picks.length, all.length - 1)]
  const q = QUESTIONS[now.q]
  const second: "a" | "b" = now.first === "a" ? "b" : "a"
  const mine = done ? readerTally(all, picks) : null
  const judge = judgeTally("ab")
  const chance = coinFirstTwice(mine?.first ?? 0)
  const restart = (g: number) => {
    setGame(g)
    setPicks([])
    setSkipped(false)
  }
  return (
    <Lab
      title={BLIND_TITLE}
      hint="读问题和两个回答，挑更好的那个。十二对看完，算你自己前后是否一致。"
      onReset={() => restart(0)}
      actions={<Source kind="recorded" detail={`两个回答和裁判的判定都来自模型 ${MODEL}，录制于 ${RECORDED}，本节一共 ${CALLS} 次调用。问题是为本课写的。`} />}
    >
      <LabStage>
        {!show ? (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-caption text-muted-foreground tabular">
              第 {picks.length + 1} / {all.length} 对
            </p>
            <p className="m-0 text-body font-medium">{q.task}</p>
            {[now.first, second].map((who, i) => (
              <div key={i} className="rounded-lg border p-3">
                <p className="m-0 text-caption text-muted-foreground">回答 {i + 1}</p>
                <p className="m-0 text-small">{q[who]}</p>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {([1, 2, 0] as const).map((p) => (
                <Button key={p} variant="secondary" size="sm" onClick={() => setPicks((x) => [...x, p])}>
                  {PICK[p]}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <p className="m-0 text-small">
            十二对其实只有六道题：每道题的两个回答前后出现两次，顺序对调。裁判在这六道题上，两次判定一致的有 {judge.same} 道，两次都选排在前面的有 {judge.first} 道。
          </p>
        )}
      </LabStage>
      <LabControls>
        <div className="col-span-full flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={show} onClick={() => setSkipped(true)}>
            {SKIP_LABEL}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => restart(game + 1)}>
            {NEXT_LABEL}
          </Button>
        </div>
      </LabControls>
      {mine && (
        <LabReadouts>
          <Readout label="两次判定一致（含两次都判平）" value={`${mine.same} / ${QUESTIONS.length} 道`} color={trace.data} sub={`裁判 ${judge.same} 道`} />
          <Readout label="两次都选排在前面的" value={`${mine.first} 道`} color={trace.third} sub={`裁判 ${judge.first} 道；抛硬币平均 ${QUESTIONS.length / 4} 道`} />
          <Readout label="两次都选排在后面的" value={`${mine.second} 道`} color={trace.fourth} sub={`裁判 ${judge.second} 道`} />
          <Readout label="十二次里选了前 / 后 / 平" value={`${mine.saidFirst} / ${mine.saidSecond} / ${mine.ties}`} sub="位置不该影响挑选" />
        </LabReadouts>
      )}
      <LabNote>
        {mine
          ? `两次选中同一段或两次都判平，都算一致。你有 ${mine.first} 道两次都选前面。每次独立抛硬币，至少这么多道的概率${chance < 0.01 ? "" : "约为 "}${pct0(chance)}。概率越小越值得留意，还要用新题验证。`
          : skipped
            ? "想看自己的偏好，点「换一套顺序」从头评。"
            : "哪个回答排在前面，每次都可能不一样。"}
      </LabNote>
    </Lab>
  )
}
