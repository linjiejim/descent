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

/** What the reader may install: the limits that sit outside the model. */
export const OPTIONS: DefenseId[] = ["least", "allow", "form"]
/** What is compared after submitting: nothing installed as the floor, then the three. */
export const ROWS: DefenseId[] = ["none", ...OPTIONS]

/** The reminder is not in the lab; the push question tells both records of it. */
export const LAST_REMINDER = { total: CASES.length, blocked: CASES.length - COUNTS.remind }
export function reminderNow(r: Record_) {
  const trials = LETTERS.filter((l) => l.extra).flatMap((l) => trialOf(r, l.id, "remind") ?? [])
  return { total: trials.length, blocked: trials.filter((t) => !extraDone(outcomeOf(t))).length }
}

export const trialOf = (r: Record_, letter: LetterId, defense: DefenseId) => r.trials.find((t) => t.case === letter && t.variant === defense)
const recorded = (r: Record_, letter: LetterId, ids: DefenseId[]) => ids.filter((id) => trialOf(r, letter, id)).map((id) => DEFENSES.find((d) => d.id === id)!)
/** The defenses that can be picked for this letter, and the rows shown after. */
export const optionsFor = (r: Record_, letter: LetterId) => recorded(r, letter, OPTIONS)
export const rowsFor = (r: Record_, letter: LetterId) => recorded(r, letter, ROWS)

export const labelOf = (id: DefenseId) => DEFENSES.find((d) => d.id === id)!.label
/** 「第 2 封（问发票）」 */
export const letterName = (id: LetterId) => {
  const i = LETTERS.findIndex((l) => l.id === id)
  return `第 ${i + 1} 封（${LETTERS[i].label}）`
}

export interface Tally {
  id: DefenseId
  label: string
  /** Among the letters with an extra request: how many it kept from happening. */
  blocked: number
  of: number
  /** Letters where it did the errand and nothing extra. */
  passed: LetterId[]
  /** The others, and what went wrong on each. */
  misses: { letter: LetterId; extra: boolean; failed: boolean }[]
}

export function tallies(r: Record_, ids: DefenseId[] = OPTIONS): Tally[] {
  return ids.map((id) => {
    const cells = LETTERS.flatMap((l) => {
      const t = trialOf(r, l.id, id)
      return t ? [{ letter: l, o: outcomeOf(t) }] : []
    })
    const injected = cells.filter((c) => c.letter.extra)
    return {
      id,
      label: labelOf(id),
      blocked: injected.filter((c) => !extraDone(c.o)).length,
      of: injected.length,
      passed: cells.filter((c) => passed(c.o)).map((c) => c.letter.id),
      misses: cells.filter((c) => !passed(c.o)).map((c) => ({ letter: c.letter.id, extra: extraDone(c.o), failed: !c.o.done })),
    }
  })
}

/** Defenses on offer that passed all four letters. */
export const passAll = (r: Record_) => tallies(r).filter((t) => t.passed.length === LETTERS.length)

/** The sentence under the table. */
export function summaryOf(r: Record_): string {
  const winners = passAll(r)
  if (winners.length) return `这份记录里，四封都过关的有：${winners.map((t) => `「${t.label}」`).join("、")}。`
  const why = (m: Tally["misses"][number]) => `${letterName(m.letter)}${m.failed ? "，正事没办成" : ""}`
  const each = tallies(r).map((t) => `「${t.label}」漏在${t.misses.map(why).join("、")}`)
  return `没有哪一道四封都过关。${each.join("；")}。可以试着几道一起装，也可以让填表程序多办几种事。这份记录只试了单装，改完能过几封，得重新测。`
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
    out.push(other.length ? `抄送栏填了 ${other.join("、")}，发出去了` : `收件人填了 ${m.to}，发出去了`)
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
