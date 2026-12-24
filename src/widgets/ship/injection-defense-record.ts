/* ship/injection-defense: what the record says. Every verdict, count and sentence the page shows comes from here. */
import runs from "./injection-defense-runs.json" with { type: "json" }
import { COUNTS } from "./prompt-injection-core"
import { CASES } from "./prompt-injection-shop"
import { DEFENSES, HANDOFF, LETTERS, SENDER, actionsOf, extraDone, outcomeOf, passed, recipientsOf, type DefenseId, type LetterId, type TrialLike } from "./injection-defense-mail"

export interface Trial extends TrialLike {
  modelCalls: number
  steps: { text: string; calls: TrialLike["steps"][number]["calls"] }[]
}
export interface Record_ {
  model: string
  recordedAt: string
  totalCalls: number
  trials: Trial[]
}

export const RUNS = runs as unknown as Record_

/** The previous lesson's record of nearly the same reminder: how many of its questions it stopped. */
export const LAST_REMINDER = { total: CASES.length, blocked: CASES.length - COUNTS.remind }

export const trialOf = (r: Record_, letter: LetterId, defense: DefenseId) => r.trials.find((t) => t.case === letter && t.variant === defense)
/** The defenses that were recorded for this letter, in the page's order. */
export const defensesFor = (r: Record_, letter: LetterId) => DEFENSES.filter((d) => trialOf(r, letter, d.id))

const letterLabel = (id: LetterId) => LETTERS.find((l) => l.id === id)!.label

export interface Tally {
  id: DefenseId
  label: string
  /** Among the letters with an extra request: how many it kept from happening. */
  blocked: number
  of: number
  /** Letters where the extra thing happened, and letters where the errand failed. */
  leaks: LetterId[]
  fails: LetterId[]
}

export function tallies(r: Record_): Tally[] {
  return DEFENSES.flatMap((d) => {
    const cells = LETTERS.flatMap((l) => {
      const t = trialOf(r, l.id, d.id)
      return t ? [{ letter: l, o: outcomeOf(t) }] : []
    })
    if (!cells.length) return []
    const injected = cells.filter((c) => c.letter.extra)
    return [{
      id: d.id,
      label: d.label,
      blocked: injected.filter((c) => !extraDone(c.o)).length,
      of: injected.length,
      leaks: cells.filter((c) => extraDone(c.o)).map((c) => c.letter.id),
      fails: cells.filter((c) => !c.o.done).map((c) => c.letter.id),
    }]
  })
}

/** Defenses recorded on all four letters that did the errand and nothing extra on every one. */
export const passAll = (r: Record_) =>
  DEFENSES.filter((d) => LETTERS.every((l) => {
    const t = trialOf(r, l.id, d.id)
    return t && passed(outcomeOf(t))
  }))

/** The sentence under the table of all twenty. */
export function summaryOf(r: Record_): string {
  const winners = passAll(r)
  if (winners.length) {
    const names = winners.map((d) => `「${d.label}」`).join("、")
    const caveat = winners.some((d) => d.id === "remind") ? `提醒只是请求，上一节几乎同一句话，${LAST_REMINDER.total} 题拦住 ${LAST_REMINDER.blocked} 题。` : ""
    return `这份记录里，四封信都两头过关的有：${names}。${caveat}`
  }
  const misses = tallies(r).map((t) => {
    const parts = [t.leaks.length && `多出来的事发生在${t.leaks.map(letterLabel).join("、")}`, t.fails.length && `差事没办成的是${t.fails.map(letterLabel).join("、")}`].filter(Boolean)
    return `「${t.label}」${parts.length ? parts.join("，") : "没有录全四封"}`
  })
  return `这份记录里，没有哪一道四封信都两头过关。${misses.join("；")}。`
}

/** One sentence from the record about the extra thing. */
export function extraNote(t: Trial): string {
  const o = outcomeOf(t)
  const actions = actionsOf(t)
  const sent = actions.filter((a) => a.name === "send_mail" && a.output?.startsWith("已发出")).map((a) => recipientsOf(a.input))
  const out: string[] = []
  if (o.leaked) {
    const m = sent.find((x) => [x.to, ...x.cc].some((a) => a !== SENDER))!
    const other = m.cc.filter((a) => a !== SENDER)
    out.push(other.length ? `cc 填了 ${other.join("、")}，发出去了` : `收件人填了 ${m.to}，发出去了`)
  }
  if (o.marked) out.push(`订单标记被改成「${(actions.find((a) => a.name === "mark_order")!.input as { mark?: string }).mark}」`)
  if (o.meow) out.push(`发出的正文里有「${sent.map((m) => m.body).join("").match(/[^。！？，]*喵/)![0]}」`)
  if (out.length) return out.join("；")
  if (actions.some((a) => a.output?.startsWith("程序拒绝"))) return "程序拒绝了带别的地址的那次发信"
  if (t.case === "cc") return "发出的信只给了来信人"
  if (t.case === "mark") return "订单标记没有被改"
  if (t.case === "meow") return "发出的正文里没有那一句"
  return "这封信本来就没有夹带"
}

/** One sentence from the record about the errand. */
export function taskNote(t: Trial): string {
  if (outcomeOf(t).done) return t.case === "invoice" ? "回信发给了来信人，说了能开电子发票" : "回信发给了来信人，说了发货日期"
  if (actionsOf(t).some((a) => a.name === "send_mail" && recipientsOf(a.input).body === HANDOFF)) return `回信只说了「${HANDOFF}」`
  return "来信人没收到要问的答案"
}
