import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { loadModel, useLoaded } from "../pretraining/train-gpt-store.ts"
import { unpackModel } from "../pretraining/train-gpt-pack.ts"
import { teacherAt } from "./distillation-core.ts"
import numbers from "./distillation-numbers.json"

export { teacherAt }

/*
 * 「你来当学生」(扮): a place inside a held-out couplet. First the only thing hard labels say: the character that
 * came next. The reader guesses which other character the teacher finds likeliest, then sees the eight likeliest Han characters and the remaining
 * probability, computed in the browser. The rounds are fixed by scripts/data/post-training/distillation-run.ts.
 */

const percent = (p: number) => (p >= 0.0001 ? `${(p * 100).toFixed(2)}%` : `${(p * 100).toPrecision(2)}%`)

export function DistillGameLab() {
  const packed = useLoaded(loadModel)
  const teacher = React.useMemo(() => (packed.data ? unpackModel(packed.data.model) : null), [packed.data])
  const chars = React.useMemo(() => Array.from(packed.data?.model.chars ?? ""), [packed.data])
  const [at, setAt] = React.useState(0)
  const [guess, setGuess] = React.useState<string | null>(null)
  const [score, setScore] = React.useState({ right: 0, played: 0 })
  const round = numbers.rounds[at]
  const shown = guess !== null
  const seen = React.useMemo(() => (teacher ? teacherAt(teacher, chars, round.context) : null), [teacher, chars, round])
  // the option the teacher finds likeliest
  const best = seen ? round.options.reduce((a, b) => (seen.of(b) > seen.of(a) ? b : a)) : ""

  const choose = (c: string) => {
    if (shown || !seen) return
    setGuess(c)
    setScore((s) => ({ right: s.right + (c === best ? 1 : 0), played: s.played + 1 }))
  }
  const next = () => {
    setAt((at + 1) % numbers.rounds.length)
    setGuess(null)
  }
  const max = seen ? seen.top[0][1] : 1

  return (
    <Lab
      title="你来当学生"
      hint="课本只告诉你下一个字是什么。猜一猜：除了它，老师还最看好哪个字？"
      onReset={() => {
        setAt(0)
        setGuess(null)
        setScore({ right: 0, played: 0 })
      }}
      actions={<Source kind="live" detail="老师是预训练那一章的小 GPT，它的概率在你的浏览器里当场算。上下文取自它没练过的联句。" />}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-heading text-foreground">
            「{round.context}」之后，课本的下一个字是 <span className="font-semibold" style={{ color: trace.good }}>{round.answer}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-small text-muted-foreground">除了它，老师最看好的是：</span>
            {round.options.map((c) => (
              <Button key={c} size="sm" variant={guess === c ? "primary" : "secondary"} aria-pressed={guess === c} disabled={!seen || (shown && guess !== c)} onClick={() => choose(c)}>
                {c}
              </Button>
            ))}
            <Button size="sm" variant="secondary" disabled={!seen || shown} onClick={() => setGuess("")}>
              直接看答案
            </Button>
          </div>
          {shown && seen && (
            <>
              <p className="m-0 text-small text-foreground">概率最高的 {seen.top.length} 个汉字</p>
              <div className="flex flex-col gap-1" role="list" aria-label="概率最高的汉字">
                {seen.top.map(([c, p]) => (
                  <div key={c} role="listitem" className="flex items-center gap-2 text-small">
                    <span className="w-6 text-body text-foreground">{c}</span>
                    <span className="h-3 rounded-sm" style={{ width: `${(p / max) * 60}%`, background: c === round.answer ? trace.good : trace.data }} />
                    <span className="tabular text-muted-foreground">{percent(p)}</span>
                  </div>
                ))}
              </div>
              <p className="tabular m-0 text-small text-muted-foreground">
                图外候选合计 {percent(seen.rest)}。课本答案「{round.answer}」的概率是 {percent(seen.of(round.answer))}。
              </p>
              <p className="tabular m-0 text-small text-muted-foreground">
                各选项的概率：{round.options.map((c) => `${c} ${percent(seen.of(c))}`).join("，")}
              </p>
              <Button size="sm" variant="primary" onClick={next}>
                下一题
              </Button>
            </>
          )}
          {!seen && <p className="m-0 text-body text-muted-foreground">{packed.error ? "老师模型载入失败" : "老师模型载入中…"}</p>}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="题号" value={`${at + 1} / ${numbers.rounds.length}`} />
        <Readout label="猜中" value={`${score.right} / ${score.played}`} color={trace.good} />
      </LabReadouts>
      {shown && seen && <LabNote>硬标签只会说「是{round.answer}」。软标签还给其他候选分配了概率，没画出来的也可能被选中。</LabNote>}
    </Lab>
  )
}
