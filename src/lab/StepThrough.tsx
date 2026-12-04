import * as React from "react"
import { ChevronLeft, ChevronRight, ListRestart } from "lucide-react"
import { Button, IconButton } from "jim-learn/kit/ui"
import { catVar, cn } from "jim-learn/kit/lib"
import { LinkProvider, useLinkedDom, type Quantities } from "./linked"

/*
 * One calculation taken apart into steps the learner presses through at their own pace, and shown four ways at
 * once: a picture, the numbers, the formula and the code that ran. Every view draws the same step; the pieces
 * that stand for one quantity light up together (linked.tsx).
 *
 * Lives inside a <Lab>, which gives it the title bar and the <Source>. Each part is a block of its own, so the
 * Lab's hairlines separate them.
 */

export interface Step {
  /** Short: 「算梯度」. */
  title: string
  /** One sentence: what happens in this step. */
  note?: React.ReactNode
  /** Quantities lit while nothing is pointed at. */
  focus?: string[]
}

export type ViewKind = "picture" | "numbers" | "formula" | "code"

const VIEW_ORDER: ViewKind[] = ["picture", "numbers", "formula", "code"]
const VIEW_LABEL: Record<ViewKind, string> = { picture: "图", numbers: "数字", formula: "公式", code: "代码" }

/** Each view draws step `i` (from 0). Give at least two. */
export type Views = Partial<Record<ViewKind, (step: number) => React.ReactNode>>

function useStepState(count: number, step: number | undefined, onStepChange: ((n: number) => void) | undefined, defaultStep: number) {
  const [own, setOwn] = React.useState(defaultStep)
  const current = Math.min(count - 1, Math.max(0, step ?? own))
  const go = React.useCallback(
    (n: number) => {
      const next = Math.min(count - 1, Math.max(0, n))
      if (step === undefined) setOwn(next)
      onStepChange?.(next)
    },
    [count, step, onStepChange],
  )
  return [current, go] as const
}

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || !!t.closest("[role=radiogroup], [role=slider]"))

export function StepThrough({
  steps,
  quantities,
  views,
  step,
  onStepChange,
  defaultStep = 0,
  label = "单步推演",
}: {
  steps: Step[]
  /** Every quantity a view may mark, with its legend label and colour. */
  quantities: Quantities
  views: Views
  /** Controlled step (from 0). Leave out to let the frame keep its own. */
  step?: number
  onStepChange?: (step: number) => void
  defaultStep?: number
  /** Accessible name of the whole frame. */
  label?: string
}) {
  const kinds = VIEW_ORDER.filter((k) => views[k])
  if (kinds.length < 2) throw new Error(`<StepThrough> shows one step at least two ways; got ${kinds.length} view(s)`)
  if (steps.length === 0) throw new Error("<StepThrough> needs at least one step")

  const [current, go] = useStepState(steps.length, step, onStepChange, defaultStep)
  const [hover, setHover] = React.useState<string | null>(null)
  const [pinned, setPinned] = React.useState<string | null>(null)
  const [tab, setTab] = React.useState<ViewKind>(kinds[0])
  const id = React.useId()
  const s = steps[current]

  // a pin belongs to the step it was made on: the next step shows its own focus
  React.useEffect(() => setPinned(null), [current])

  const focusKey = (s.focus ?? []).join(" ")
  const lit = React.useMemo<ReadonlySet<string>>(
    () => new Set(hover ? [hover] : pinned ? [pinned] : focusKey ? focusKey.split(" ") : []),
    [hover, pinned, focusKey],
  )
  const press = React.useCallback((q: string) => setPinned((p) => (p === q ? null : q)), [])
  const { ref, handlers } = useLinkedDom({ lit, quantities, onHover: setHover, onPress: press })

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || typing(e.target)) return
    const to = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: steps.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    go(to)
  }

  const first = current === 0
  const last = current === steps.length - 1
  const qs = Object.entries(quantities)
  const pairs = !!views.picture && !!views.numbers

  return (
    <LinkProvider quantities={quantities} lit={lit}>
      <div ref={ref} role="group" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown} className="q-scope divide-y outline-none" {...handlers}>
        {/* where we are, and the way through */}
        <div className="flex flex-col gap-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="tabular shrink-0 text-small text-muted-foreground" id={`${id}-pos`}>
              第 {current + 1} / {steps.length} 步
            </span>
            <ol aria-label="步骤" className="flex min-w-0 flex-1 gap-1">
              {steps.map((st, i) => (
                <li key={i} className="min-w-0 flex-1">
                  <button
                    type="button"
                    aria-label={`第 ${i + 1} 步：${st.title}`}
                    aria-current={i === current ? "step" : undefined}
                    onClick={() => go(i)}
                    className="group flex h-6 w-full items-center rounded-xs"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "h-1.5 w-full rounded-full transition-colors duration-(--duration-fast)",
                        i < current ? "bg-muted-foreground" : i === current ? "bg-foreground" : "bg-muted group-hover:bg-input",
                      )}
                    />
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex items-center gap-1.5">
            <IconButton label="回到开头" variant="ghost" size="icon-sm" disabled={first} onClick={() => go(0)} aria-keyshortcuts="Home" className="text-muted-foreground">
              <ListRestart />
            </IconButton>
            <div className="flex-1" />
            <Button variant="secondary" size="sm" disabled={first} onClick={() => go(current - 1)} aria-keyshortcuts="ArrowLeft">
              <ChevronLeft />
              上一步
            </Button>
            <Button variant="primary" size="sm" disabled={last} onClick={() => go(current + 1)} aria-keyshortcuts="ArrowRight">
              下一步
              <ChevronRight />
            </Button>
          </div>
          <div aria-live="polite" className="min-w-0">
            <p className="text-body font-medium">{s.title}</p>
            {s.note && <p className="text-small text-muted-foreground">{s.note}</p>}
          </div>
        </div>

        {/* the quantities: the keyboard's (and screen reader's) way into the linking */}
        {qs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5" role="group" aria-label="量（点一个，各栏里同一个量一起标出）">
            {qs.map(([q, def]) => (
              <button
                key={q}
                type="button"
                aria-pressed={pinned === q}
                onClick={() => press(q)}
                onMouseEnter={() => setHover(q)}
                onMouseLeave={() => setHover(null)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-small text-muted-foreground",
                  "transition-colors duration-(--duration-fast) hover:text-foreground",
                  lit.has(q) && "border-current text-foreground",
                  pinned === q && "bg-muted",
                )}
              >
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: catVar(def.color ?? "gray") }} />
                {def.label}
              </button>
            ))}
          </div>
        )}

        {/* narrow: one view at a time; wide (container ≥ 36rem): all of them at once */}
        <div className="@container">
          <div role="group" aria-label="看法" className="flex gap-1 border-b px-4 py-2 @xl:hidden">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                aria-controls={`${id}-${k}`}
                onClick={() => setTab(k)}
                className={cn(
                  "h-7 rounded-md px-2.5 text-small text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground",
                  tab === k && "bg-muted font-medium text-foreground",
                )}
              >
                {VIEW_LABEL[k]}
              </button>
            ))}
          </div>
          {/* hairlines from the gap over a border-coloured grid; the picture and the numbers share a row, the formula and the code take whole rows */}
          <div className="grid gap-px bg-border @xl:grid-cols-2">
            {kinds.map((k) => (
              <section
                key={k}
                id={`${id}-${k}`}
                aria-label={VIEW_LABEL[k]}
                data-view={k}
                className={cn(
                  "min-w-0 px-4 py-3",
                  k === "picture" ? "bg-sunken" : "bg-background",
                  tab !== k && "hidden @xl:block",
                  !(pairs && (k === "picture" || k === "numbers")) && "@xl:col-span-2",
                )}
              >
                <h3 className="mb-2 hidden text-caption text-faint-foreground @xl:block">{VIEW_LABEL[k]}</h3>
                {views[k]!(current)}
              </section>
            ))}
          </div>
        </div>
      </div>
    </LinkProvider>
  )
}
