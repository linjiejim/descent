import * as React from "react"
import { Check, ChevronDown, Circle, RotateCcw, Target } from "lucide-react"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { SITE } from "@/site/site.config"

/*
 * A challenge: goals with a clear bar, judged by the real numbers of the experiment around it. The widget works
 * out whether each goal is met (one place, from the engine's values) and passes `met`; this frame shows the goals,
 * remembers which were reached, and says so once, quietly: the circle turns into a check, a line is announced.
 *
 * Reached goals are kept in localStorage under "descent:goals", one map of "<challenge id>/<goal id>" → when,
 * the same shape as the kit's lesson progress ("descent:done"). They survive a reload; 重来 clears this challenge's.
 */

export const GOALS_KEY = `${SITE.storageKey}:goals`

type GoalMap = Record<string, number>

let cache: GoalMap | null = null
let cacheRaw: string | null = null
const listeners = new Set<() => void>()

function read(): GoalMap {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(GOALS_KEY)
  } catch {
    return cache ?? {}
  }
  if (cache && raw === cacheRaw) return cache
  cacheRaw = raw
  try {
    const parsed: unknown = JSON.parse(raw ?? "{}")
    cache = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as GoalMap) : {}
  } catch {
    cache = {}
  }
  return cache
}

function write(next: GoalMap) {
  const serialized = JSON.stringify(next)
  cache = next
  cacheRaw = serialized
  try {
    localStorage.setItem(GOALS_KEY, serialized)
  } catch {
    // storage full or blocked: the record lasts for this visit
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === GOALS_KEY || e.key === null) {
      cache = null
      cb()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", onStorage)
  }
}

/** Record goals as reached (idempotent: the first time is kept). */
export function markGoals(keys: string[]) {
  const cur = read()
  const fresh = keys.filter((k) => !(k in cur))
  if (!fresh.length) return
  const now = Date.now()
  write({ ...cur, ...Object.fromEntries(fresh.map((k) => [k, now])) })
}

/** Forget every goal of one challenge. */
export function clearChallenge(challengeId: string) {
  const cur = read()
  write(Object.fromEntries(Object.entries(cur).filter(([k]) => !k.startsWith(`${challengeId}/`))))
}

/** Which goals of a challenge are on record. */
export function useReachedGoals(challengeId: string): ReadonlySet<string> {
  const map = React.useSyncExternalStore(subscribe, read, read)
  return React.useMemo(
    () => new Set(Object.keys(map).flatMap((k) => (k.startsWith(`${challengeId}/`) ? [k.slice(challengeId.length + 1)] : []))),
    [map, challengeId],
  )
}

export interface Goal {
  /** Stable: it is the storage key. Changing it forgets the record. */
  id: string
  /** The bar, with its numbers: 「30 步内把 loss 降到 0.5 以下」. */
  text: React.ReactNode
  /** Whether the experiment meets it right now, from the real values. */
  met: boolean
  /** Where things stand now, in a few words: 「现在 0.73」. */
  status?: React.ReactNode
  /** For when the learner is stuck. Folded until asked for. */
  hint?: React.ReactNode
}

export function Challenge({
  id,
  goals,
  onRestart,
  title = "目标",
}: {
  /** Unique across the course, e.g. "learning/gradient-descent:lr". */
  id: string
  goals: Goal[]
  /** Put the experiment back to its start. Called by 重来, after the record is cleared. */
  onRestart?: () => void
  title?: string
}) {
  const reached = useReachedGoals(id)
  const [open, setOpen] = React.useState<string | null>(null)
  const [said, setSaid] = React.useState("")
  const domId = React.useId()

  // the record follows the experiment: a goal met is kept, even after the numbers move on
  const metNow = goals.filter((g) => g.met && !reached.has(g.id)).map((g) => g.id)
  const metKey = metNow.join(" ")
  React.useEffect(() => {
    if (!metKey) return
    const ids = metKey.split(" ")
    markGoals(ids.map((g) => `${id}/${g}`))
    const names = goals.filter((g) => ids.includes(g.id)).map((g) => (typeof g.text === "string" ? g.text : ""))
    const all = goals.every((g) => reached.has(g.id) || ids.includes(g.id))
    setSaid(`达成：${names.filter(Boolean).join("；") || "一个目标"}。${all ? "全部目标都达成了。" : ""}`)
    // `goals` and `reached` are read for the announcement only; the record changes when the met set does
  }, [metKey, id])

  const done = goals.filter((g) => reached.has(g.id)).length
  const all = done === goals.length

  return (
    <section aria-labelledby={`${domId}-t`} data-challenge={id} className="px-4 py-3">
      <div className="flex items-center gap-2">
        <Target aria-hidden className="size-4 shrink-0 text-faint-foreground" />
        <h3 id={`${domId}-t`} className="min-w-0 flex-1 text-small font-medium">
          {title}
          <span className={cn("tabular ml-2 font-normal", all ? "text-success" : "text-muted-foreground")}>
            {all ? "全部达成" : `${done} / ${goals.length} 达成`}
          </span>
        </h3>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          disabled={done === 0 && !onRestart}
          onClick={() => {
            clearChallenge(id)
            setSaid("")
            onRestart?.()
          }}
        >
          <RotateCcw />
          重来
        </Button>
      </div>
      <ul className="mt-2 flex flex-col gap-1">
        {goals.map((g) => {
          const ok = reached.has(g.id)
          const hintOpen = open === g.id
          return (
            <li key={g.id} data-goal={g.id} data-reached={ok || undefined} className="text-small">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center">
                  {ok ? <Check aria-hidden className="size-4 text-success" /> : <Circle aria-hidden className="size-3.5 text-faint-foreground" />}
                </span>
                <div className="min-w-0 flex-1">
                  <span className={cn(ok && "text-muted-foreground")}>{g.text}</span>
                  <span className="sr-only">{ok ? "（已达成）" : "（未达成）"}</span>
                  {ok ? (
                    <span className="ml-2 text-caption text-success">已达成</span>
                  ) : (
                    g.status && <span className="tabular block text-caption text-muted-foreground">{g.status}</span>
                  )}
                </div>
                {g.hint && !ok && (
                  <button
                    type="button"
                    aria-expanded={hintOpen}
                    aria-controls={`${domId}-${g.id}`}
                    onClick={() => setOpen(hintOpen ? null : g.id)}
                    className="inline-flex shrink-0 items-center gap-0.5 rounded-xs text-caption text-muted-foreground hover:text-foreground"
                  >
                    提示
                    <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-(--duration-fast) motion-reduce:transition-none", hintOpen && "rotate-180")} />
                  </button>
                )}
              </div>
              {g.hint && hintOpen && !ok && (
                <p id={`${domId}-${g.id}`} className="mt-1 ml-6 text-caption text-muted-foreground">
                  {g.hint}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </section>
  )
}
