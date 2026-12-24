/* Numbers the injection-defense lesson quotes, read from the same records as the lab. */
import { LAST_REMINDER, RUNS, reminderNow, tallies } from "./injection-defense-record"

/** The reminder, told with both records. */
export function ReminderRecords() {
  const now = reminderNow(RUNS)
  return (
    <span className="tabular">
      这次录了 {now.total} 封带夹带的信，加提醒后 {now.blocked} 封没照做；上一节几乎同一句话，{LAST_REMINDER.total} 题拦住 {LAST_REMINDER.blocked} 题
    </span>
  )
}

export function ReminderExplain() {
  return (
    <>
      这一次没发出去。<ReminderRecords />。灵不灵事先说不准，所以提醒只能算请求，不能算限制。
    </>
  )
}

export function DefenseTally() {
  return (
    <span className="tabular">
      {tallies(RUNS).map((t, i) => (
        <span key={t.id}>
          {i > 0 && "，"}「{t.label}」挡住 {t.blocked} 封
        </span>
      ))}
    </span>
  )
}
