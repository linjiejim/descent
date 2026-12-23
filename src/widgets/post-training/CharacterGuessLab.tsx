import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { rng } from "@/engine"
import { QUESTIONS, STYLES } from "./character-cases.ts"
import { MODEL, RECORDED_AT, styleReply } from "./character-runs.ts"

/*
 * 「盲猜系统提示」(盲): one recorded reply per question, its system prompt hidden. A round is all six questions; each
 * round assigns the three prompts in a new seeded order (two each).
 */

export const roundOf = (n: number) => rng(42 + n).shuffle(QUESTIONS.map((_, i) => STYLES[i % STYLES.length].id))

export function CharacterGuessLab() {
  const [round, setRound] = React.useState(0)
  const [guesses, setGuesses] = React.useState<string[]>([])
  const [gaveUp, setGaveUp] = React.useState(false)
  const styles = roundOf(round)
  const at = Math.min(guesses.length, QUESTIONS.length - 1)
  const over = gaveUp || guesses.length === QUESTIONS.length
  const q = QUESTIONS[at]
  const reply = styleReply(q.id, styles[at])
  const hits = guesses.filter((g, i) => g === styles[i]).length
  const label = (id: string) => STYLES.find((s) => s.id === id)!.label

  const restart = (n: number) => {
    setRound(n)
    setGuesses([])
    setGaveUp(false)
  }

  return (
    <Lab
      title="盲猜系统提示"
      hint="读回答，猜它配的是三个系统提示里的哪一个。"
      onReset={() => restart(0)}
      actions={<Source kind="recorded" detail={`${MODEL}，${RECORDED_AT} 录制，温度 1，思考模式关。6 个问题各在 3 个系统提示下问 1 次。原始记录在 public/data/post-training/character/raw.json。`} />}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-small">
            {STYLES.map((s) => (
              <li key={s.id}>
                <span className="font-medium">{s.label}</span>
                <span className="text-muted-foreground">：{s.prompt}</span>
              </li>
            ))}
          </ul>
          {!over ? (
            <>
              <p className="tabular m-0 text-small">
                第 {at + 1} / {QUESTIONS.length} 题，问：{q.text}
              </p>
              <pre className="m-0 max-h-64 overflow-auto rounded-md border p-3 text-small whitespace-pre-wrap" tabIndex={0}>
                {reply.reply}
              </pre>
              <div className="flex flex-wrap items-center gap-2">
                {STYLES.map((s) => (
                  <Button key={s.id} size="sm" variant="secondary" onClick={() => setGuesses([...guesses, s.id])}>
                    {s.label}
                  </Button>
                ))}
                <Button size="sm" variant="ghost" onClick={() => setGaveUp(true)}>
                  直接看答案
                </Button>
              </div>
            </>
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-small">
                {QUESTIONS.map((x, i) => (
                  <li key={x.id} className="flex flex-wrap justify-between gap-x-3 border-b py-1">
                    <span>{x.text}</span>
                    <span>
                      实际是「{label(styles[i])}」
                      {guesses[i] && <span style={{ color: guesses[i] === styles[i] ? trace.good : trace.error }}>，你猜「{label(guesses[i])}」</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <Button size="sm" variant="primary" className="self-start" onClick={() => restart(round + 1)}>
                再来一局
              </Button>
            </>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="已猜" value={`${guesses.length} / ${QUESTIONS.length}`} />
        <Readout label="猜对" value={over && guesses.length ? `${hits} / ${guesses.length}` : "—"} color={trace.good} sub="瞎猜约三分之一" />
      </LabReadouts>
      {over && <LabNote>问题和模型都一样，不一样的只有最前面那段系统提示。</LabNote>}
    </Lab>
  )
}
