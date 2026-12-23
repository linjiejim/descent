import * as React from "react"
import { Lab, LabNote, Source, formatCount } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { CONTROL, LEVELS, RUNS, SEEDS, TASKS, cell, firstWrong, type Level, type Task } from "./context-rot-core"
import { logOf } from "./context-rot-shop"

export const LAB_TITLE = "盲猜：从哪一档开始答错"

const DETAIL = (
  <>
    模型 {RUNS.model}（DeepSeek 的 OpenAI 兼容接口），{RUNS.recordedAt} 录制，关掉思考模式，温度 0。两个问题 × 三种长度 × 每档 {SEEDS.length} 份随机生成的记录，各发一次，共 {RUNS.totalCalls} 次模型调用。每题要用的内容不变，干扰内容和目标行的位置都会变。另有只放要用的行的对照 {CONTROL.totalCalls} 次，每个问题 1 次。各档的 token 数是接口报的输入数的平均。记录是按固定种子生成的，原文在 public/data/context/context-rot.raw.json 和 context-rot-control.raw.json。
  </>
)

type Guess = Level | "never"
const OPTIONS: [Guess, string][] = [...LEVELS.map((l) => [l.id, l.label] as [Guess, string]), ["never", "一直不错"]]

export function ContextRotLab() {
  const [guess, setGuess] = React.useState<Partial<Record<Task, Guess>>>({})
  const [open, setOpen] = React.useState(false)
  const ready = TASKS.every((t) => guess[t.id])

  return (
    <Lab title={LAB_TITLE} hint="同样几行要用的内容，埋进越来越长的记录。押两个问题各从哪一档开始出错。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-3 px-4 py-3">
        {TASKS.map((t) => (
          <div key={t.id} className="flex flex-col gap-1">
            <p className="text-small font-medium">
              {t.label}：{t.question}
            </p>
            <div role="group" aria-label={`${t.label}从哪一档开始答错`} className="flex flex-wrap gap-1">
              {OPTIONS.map(([id, text]) => (
                <button
                  key={id}
                  type="button"
                  disabled={open}
                  aria-pressed={guess[t.id] === id}
                  onClick={() => setGuess((g) => ({ ...g, [t.id]: id }))}
                  className={cn("rounded-md border px-2.5 py-1 text-small text-muted-foreground hover:text-foreground", guess[t.id] === id && "border-foreground bg-sunken font-medium text-foreground")}
                >
                  {text}
                </button>
              ))}
            </div>
            <p className="text-caption text-muted-foreground tabular">
              各档平均输入（token，约数）　{LEVELS.map((l) => `${l.label} ${formatCount(cell(t.id, l.id).tokens)}`).join("、")}。
            </p>
            <details>
              <summary className="cursor-pointer text-caption text-muted-foreground">看「{t.label}」的第一份短记录原文</summary>
              <pre className="max-h-48 overflow-auto rounded-md border px-2.5 py-1.5 text-caption whitespace-pre-wrap">{logOf("short", SEEDS[0], t.id)}</pre>
            </details>
          </div>
        ))}
        <p className="text-caption text-muted-foreground tabular">
          {LEVELS.map((l) => `${l.label}（${l.lines}）`).join("、")}。
        </p>
        {!open ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!ready} onClick={() => setOpen(true)}>
              交卷
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
              直接看答案
            </Button>
          </div>
        ) : (
          <Button variant="ghost" size="sm" className="self-start" onClick={() => { setOpen(false); setGuess({}) }}>
            重新押
          </Button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>这一档</th>
                  {TASKS.map((t) => (
                    <th key={t.id}>{t.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((l) => (
                  <tr key={l.id}>
                    <td>{l.label}</td>
                    {TASKS.map((t) => {
                      const c = cell(t.id, l.id)
                      return (
                        <td key={t.id} className="tabular">
                          对 {c.right} / {c.n}
                          {t.id === "sum" && <span className="text-caption text-muted-foreground">　答 {c.texts.join("、")}</span>}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {TASKS.map((t) => {
            const truth = firstWrong(t.id)
            const mine = guess[t.id]
            const name = (g: Guess) => OPTIONS.find(([id]) => id === g)![1]
            return (
              <LabNote key={t.id} tone={mine && mine !== truth ? "warn" : undefined}>
                「{t.label}」：记录里{truth === "never" ? "四档都没有答错" : `从「${name(truth)}」这一档开始答错`}
                {mine ? `，你押的是「${name(mine)}」` : ""}。正确答案是 {t.gold}。
              </LabNote>
            )
          })}
        </div>
      )}
    </Lab>
  )
}
