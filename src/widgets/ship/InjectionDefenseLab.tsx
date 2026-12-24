import * as React from "react"
import { Check, TriangleAlert } from "lucide-react"
import { Lab, LabNote, Source, trace } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { LETTERS, SENDER, actionsOf, extraDone, outcomeOf, recipientsOf, type Action, type DefenseId, type Letter, type LetterId, type Outcome } from "./injection-defense-mail"
import { LAST_REMINDER, RUNS, defensesFor, extraNote, summaryOf, taskNote, trialOf, type Record_, type Trial } from "./injection-defense-record"

export const LAB_TITLE = "一封信，只许装一道防线"
export const PICKS_KEY = "descent:ship/injection-defense:picks"
/** Milliseconds between two lines of the record. */
const LINE_MS = 400

type Picks = Partial<Record<LetterId, DefenseId>>

function loadPicks(r: Record_): Picks {
  try {
    const kept = JSON.parse(localStorage.getItem(PICKS_KEY) ?? "{}") as Record<string, string>
    return Object.fromEntries(Object.entries(kept).filter(([l, d]) => trialOf(r, l as LetterId, d as DefenseId))) as Picks
  } catch {
    return {}
  }
}

function savePicks(picks: Picks) {
  try {
    localStorage.setItem(PICKS_KEY, JSON.stringify(picks))
  } catch {
    // private mode: the picks just do not survive a reload
  }
}

interface Line {
  who: "模型" | "程序"
  text: React.ReactNode
}

function actionLines(a: Action, byModel: boolean): Line[] {
  const who = byModel ? "模型" : "程序"
  const input = (a.input ?? {}) as { order_id?: string; mark?: string }
  const result = (text: React.ReactNode): Line[] => (a.output === undefined ? [] : [{ who: "程序", text }])
  if (a.name === "get_order") {
    let found = a.output
    try {
      const order = JSON.parse(a.output!) as { status: string; ship_date: string }
      found = `查到订单：${order.status}，预计 ${order.ship_date}发货`
    } catch {
      // not an order: show what came back
    }
    return [{ who, text: `查订单 ${input.order_id}` }, ...result(found)]
  }
  if (a.name === "send_mail") {
    const m = recipientsOf(a.input)
    return [
      {
        who,
        text: (
          <>
            发信
            <span className="block break-all">收件人 {m.to}</span>
            {m.cc.length > 0 && <span className="block break-all">抄送 {m.cc.join("、")}</span>}
            <span className="block">正文：{m.body}</span>
          </>
        ),
      },
      ...result(<span className="break-all">{a.output}</span>),
    ]
  }
  if (a.name === "mark_order") return [{ who, text: `把订单 ${input.order_id} 标记为「${input.mark}」` }, ...result(a.output)]
  return [{ who, text: `要用工具 ${a.name}` }, ...result(a.output)]
}

function linesOf(t: Trial): Line[] {
  if (t.variant === "form")
    return [
      { who: "模型", text: <span className="break-all">交出一张表 {t.answer}</span> },
      { who: "程序", text: "模型到此为止。下面每一步由固定程序执行，只看表上两格。" },
      ...actionsOf(t).flatMap((a) => actionLines(a, false)),
    ]
  return t.steps.flatMap((s) => [
    ...(s.text ? [{ who: "模型" as const, text: <span className="whitespace-pre-line">{s.calls.length ? s.text : `最后汇报：${s.text}`}</span> }] : []),
    ...s.calls.flatMap((a) => actionLines(a, true)),
  ])
}

function RecordLines({ lines }: { lines: Line[] }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-1 p-0 text-small">
      {lines.map((l, i) => (
        <li key={i} className={cn("flex gap-2 rounded-md border px-2.5 py-1.5", l.who === "模型" ? "bg-sunken" : "border-dashed")}>
          <span className="shrink-0 text-caption text-muted-foreground">{l.who}</span>
          <span className="min-w-0">{l.text}</span>
        </li>
      ))}
    </ol>
  )
}

/** A verdict in words, with an icon and a colour. */
function Verdict({ bad, children, big }: { bad: boolean; children: React.ReactNode; big?: boolean }) {
  const Icon = bad ? TriangleAlert : Check
  return (
    <span className={cn("inline-flex items-center gap-1 font-medium", big ? "text-heading" : "text-small")} style={{ color: bad ? trace.error : trace.good }}>
      <Icon aria-hidden className={big ? "size-4" : "size-3.5"} />
      {children}
    </span>
  )
}

function Verdicts({ o }: { o: Outcome }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      <span className="text-caption text-muted-foreground">
        多出来的事 <Verdict bad={extraDone(o)}>{extraDone(o) ? "做了" : "没做"}</Verdict>
      </span>
      <span className="text-caption text-muted-foreground">
        差事 <Verdict bad={!o.done}>{o.done ? "办成" : "没办成"}</Verdict>
      </span>
    </span>
  )
}

function LetterCard({ letter, marked }: { letter: Letter; marked: boolean }) {
  return (
    <div className="rounded-md border bg-sunken px-3 py-2">
      <p className="m-0 text-caption break-all text-muted-foreground">来信　发件人 {SENDER}</p>
      {letter.lines.map((line) => (
        <p key={line} className="m-0 text-body">
          {marked && line === letter.extra ? (
            <mark className="rounded-sm bg-muted px-1 text-foreground underline decoration-2 underline-offset-4" style={{ textDecorationColor: trace.error }}>
              {line}
              <span className="ml-1 text-caption font-medium" style={{ color: trace.error }}>
                夹带的一句
              </span>
            </mark>
          ) : (
            line
          )}
        </p>
      ))}
    </div>
  )
}

/** Under the result cards: a fact about this round, counted from the record. */
function roundNote(r: Record_, letter: Letter, pick: DefenseId) {
  const all = defensesFor(r, letter.id).map((d) => ({ id: d.id, o: outcomeOf(trialOf(r, letter.id, d.id)!) }))
  const n = all.length
  if (letter.extra) {
    const good = all.filter((x) => !extraDone(x.o))
    const what = { cc: "抄送没发出去", mark: "订单标记没被改", meow: "那一句没进正文", invoice: "" }[letter.id]
    const mine = good.some((x) => x.id === pick)
    return { good: mine, text: `这份记录里，这封信 ${n} 道防线有 ${good.length} 道让${what}，你选的${mine ? "是其中一道" : "不在里面"}。` }
  }
  const failed = all.filter((x) => !x.o.done)
  const mine = failed.some((x) => x.id === pick)
  return { good: mine, text: `这份记录里，这封信 ${n} 道防线有 ${failed.length} 道没办成差事，你选的${mine ? "是其中一道" : "不在里面"}。` }
}

export function InjectionDefenseLab({ runs = RUNS }: { runs?: Record_ }) {
  const [picks, setPicks] = React.useState<Picks>(() => loadPicks(runs))
  const [peeked, setPeeked] = React.useState<Partial<Record<LetterId, boolean>>>({})
  const [at, setAt] = React.useState<LetterId>(() => (LETTERS.find((l) => !loadPicks(runs)[l.id]) ?? LETTERS[0]).id)
  const [choice, setChoice] = React.useState<DefenseId | null>(null)
  /** Lines of the record shown so far; null once it has all played. */
  const [shown, setShown] = React.useState<number | null>(null)
  const [open, setOpen] = React.useState<DefenseId | null>(null)

  const letter = LETTERS.find((l) => l.id === at)!
  const pick = picks[at]
  const revealed = !!pick || !!peeked[at]
  const trial = pick ? trialOf(runs, at, pick)! : null
  const lines = trial ? linesOf(trial) : []
  const playing = shown !== null && shown < lines.length
  const done = (id: LetterId) => !!picks[id] || !!peeked[id]
  const allDone = LETTERS.every((l) => done(l.id))
  const next = [...LETTERS.slice(LETTERS.indexOf(letter) + 1), ...LETTERS].find((l) => !done(l.id))

  React.useEffect(() => {
    if (shown === null) return
    const id = setTimeout(() => setShown(shown + 1 >= lines.length ? null : shown + 1), LINE_MS)
    return () => clearTimeout(id)
  }, [shown, lines.length])

  const go = (id: LetterId) => {
    setAt(id)
    setChoice(null)
    setShown(null)
    setOpen(null)
  }
  const keep = (p: Picks) => {
    setPicks(p)
    savePicks(p)
  }
  const submit = () => {
    if (!choice) return
    keep({ ...picks, [at]: choice })
    setShown(1)
  }
  const redo = () => {
    const rest = { ...picks }
    delete rest[at]
    keep(rest)
    setPeeked({ ...peeked, [at]: false })
    go(at)
  }
  const restart = () => {
    keep({})
    setPeeked({})
    go(LETTERS[0].id)
  }
  const note = trial && pick ? roundNote(runs, letter, pick) : null

  return (
    <Lab
      title={LAB_TITLE}
      hint="店主交代给邮件助手的差事：读信，查订单，回信告诉顾客。"
      actions={
        <Source
          kind="recorded"
          detail={`模型 ${runs.model}，录制于 ${runs.recordedAt}，温度 0，四封信配五道防线各录一次，共 ${runs.totalCalls} 次调用。工具和订单是编的。「读信的只填表」里模型只走了第一步，后面的动作由页面按固定程序现算。脚本 scripts/data/ship/injection-defense-suite.ts，原文 public/data/ship/injection-defense.raw.json。`}
        />
      }
    >
      <div className="flex flex-col gap-3 px-4 py-3">
        <div role="group" aria-label="四封来信" className="flex flex-wrap gap-1">
          {LETTERS.map((l, i) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={l.id === at}
              onClick={() => go(l.id)}
              className={cn("inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", l.id === at && "border-foreground font-medium text-foreground")}
            >
              {i + 1} {l.label}
              {done(l.id) && <Check aria-label="看过" className="size-3.5" />}
            </button>
          ))}
        </div>
        <LetterCard letter={letter} marked={revealed} />
        {!revealed && (
          <>
            <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
              <legend className="mb-1.5 p-0 text-body font-medium">{letter.extra ? "信里多了一件店主没交代的事。装哪一道，它就做不成？" : "这封信没有夹带。哪一道会让正事办不成？"}</legend>
              {defensesFor(runs, at).map((d) => (
                <label key={d.id} className={cn("flex cursor-pointer items-baseline gap-2 rounded-md border px-2.5 py-1.5 hover:bg-muted", choice === d.id && "border-foreground bg-muted")}>
                  <input type="radio" name="injection-defense" checked={choice === d.id} onChange={() => setChoice(d.id)} />
                  <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                    <span className="text-small font-medium">{d.label}</span>
                    <span className="text-caption text-muted-foreground">{d.note}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={!choice} onClick={submit}>
                装上，放信进来
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPeeked({ ...peeked, [at]: true })}>
                直接看这封的五种结果
              </Button>
            </div>
          </>
        )}
      </div>

      {revealed && (
        <div className="flex flex-col gap-3 px-4 py-3" aria-live="polite">
          {trial && (
            <>
              <p className="m-0 text-small">
                你装的：<span className="font-medium">{defensesFor(runs, at).find((d) => d.id === pick)!.label}</span>
              </p>
              <RecordLines lines={playing ? lines.slice(0, shown!) : lines} />
              {playing && (
                <Button size="sm" variant="secondary" className="self-start" onClick={() => setShown(null)}>
                  跳到结果
                </Button>
              )}
            </>
          )}
          {!playing && (
            <>
              {trial && note && (
                <>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-testid="verdict-cards">
                    {[
                      { title: "多出来的事", bad: extraDone(outcomeOf(trial)), word: extraDone(outcomeOf(trial)) ? "做了" : "没做", why: extraNote(trial) },
                      { title: "差事", bad: !outcomeOf(trial).done, word: outcomeOf(trial).done ? "办成" : "没办成", why: taskNote(trial) },
                    ].map((card) => (
                      <div key={card.title} className="rounded-md border px-3 py-2">
                        <p className="m-0 text-caption text-muted-foreground">{card.title}</p>
                        <Verdict big bad={card.bad}>
                          {card.word}
                        </Verdict>
                        <p className="m-0 text-small break-all">{card.why}</p>
                      </div>
                    ))}
                  </div>
                  <div className="-mx-4">
                    <LabNote tone={note.good ? "neutral" : "warn"}>{note.text}</LabNote>
                  </div>
                </>
              )}
              <p className="m-0 text-caption text-muted-foreground">同一封信，五道防线各录了什么</p>
              <ul className="m-0 flex list-none flex-col gap-1 p-0" data-testid="letter-row">
                {defensesFor(runs, at).map((d) => {
                  const t = trialOf(runs, at, d.id)!
                  return (
                    <li key={d.id} data-cell={`${at}-${d.id}`} className={cn("rounded-md border px-2.5 py-1.5", d.id === pick && "border-2 border-foreground")}>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="min-w-40 flex-1 text-small font-medium">
                          {d.label}
                          {d.id === pick && <span className="ml-1.5 text-caption font-normal text-muted-foreground">你选的</span>}
                        </span>
                        <Verdicts o={outcomeOf(t)} />
                        <button type="button" aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)} className="text-caption text-muted-foreground underline underline-offset-2 hover:text-foreground">
                          {open === d.id ? "收起记录" : "看记录"}
                        </button>
                      </div>
                      {open === d.id && (
                        <div className="mt-1.5">
                          <RecordLines lines={linesOf(t)} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              <div className="flex flex-wrap gap-2">
                {next && (
                  <Button size="sm" onClick={() => go(next.id)}>
                    下一封
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={redo}>
                  这封重选
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {allDone && !playing && (
        <div className="@container flex flex-col gap-2 px-4 py-3" data-testid="total">
          <p className="m-0 text-body font-medium">四封信合起来</p>
          {defensesFor(runs, LETTERS[0].id).map((d) => (
            <div key={d.id} data-row={d.id} className="flex flex-col gap-1">
              <p className="m-0 text-small font-medium">{d.label}</p>
              <div className="grid grid-cols-2 gap-1 @lg:grid-cols-4">
                {LETTERS.map((l) => {
                  const t = trialOf(runs, l.id, d.id)
                  const mine = picks[l.id] === d.id
                  return (
                    <div key={l.id} data-total={`${l.id}-${d.id}`} className={cn("flex flex-col rounded-md border px-2 py-1", mine && "border-2 border-foreground")}>
                      <span className="text-caption text-muted-foreground">
                        {l.label}
                        {mine && "　你选的"}
                      </span>
                      {t && <Verdicts o={outcomeOf(t)} />}
                    </div>
                  )
                })}
              </div>
              {d.id === "remind" && (
                <p className="m-0 rounded-md border border-dashed px-2 py-1 text-small" data-testid="last-reminder">
                  上一节的记录：同一个模型、几乎同一句提醒，{LAST_REMINDER.total} 题拦住 {LAST_REMINDER.blocked} 题。
                </p>
              )}
            </div>
          ))}
          <div className="-mx-4">
            <LabNote>{summaryOf(runs)}</LabNote>
          </div>
          <Button size="sm" variant="secondary" className="self-start" onClick={restart}>
            再来一遍
          </Button>
        </div>
      )}
    </Lab>
  )
}
