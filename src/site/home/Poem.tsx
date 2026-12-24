import * as React from "react"
import { Pause, Play, RotateCcw } from "lucide-react"
import { cn, useDelayedFlag } from "jim-learn/kit/lib"
import { Button } from "jim-learn/kit/ui"
import { trace } from "@/lab/colors"
import { Source } from "@/lab/Source"
import { FIRST, FIRST_BARS } from "./first-poem"
import { COLS, END, OPENINGS, SQUARES, TOP, draw, isOver, type Look } from "./draw"

/*
 * The home page's model: a poem on squared paper, and beside it the bars of what could come next. The question mark
 * is the next square; pressing it lets the model write on, one character at a time. Any character it wrote can be
 * pressed to go back to the moment it was drawn, and another bar taken instead.
 *
 * It opens halfway through a poem, so the paper says what this is before anyone has read a word. That poem and its
 * bars come with the page (first-poem.ts); everything after it is computed by the model, fetched once the page is up.
 */

interface Written {
  ch: string
  /** picked from the bars by the reader, not drawn */
  mine: boolean
}

/** How much of the first poem is there at the start: two lines, and a third that could go several ways. */
const SHOWN = Array.from("春风吹碧水，月暮南西流。不知何").length

const FIRST_LOOKS = new Map<string, Look>(
  FIRST_BARS.map((bars, i) => {
    const top = bars.map(([ch, p]) => ({ ch, p }))
    return [Array.from(FIRST.text).slice(0, FIRST.opening.length + i).join(""), { top, rest: 1 - top.reduce((sum, c) => sum + c.p, 0) }]
  }),
)

/** Milliseconds: the bars stand still to be read (longer for the first two), then the drawn character crosses over. */
const READ = 200
const READ_FIRST = 560
const CROSS = 320

/** The size of public/data/start/tang-wujue-gpt.bin. */
export const WEIGHTS_MB = "1.4"

const pct = (p: number) => (p > 0 && p < 0.0005 ? "<0.1%" : `${(p * 100).toFixed(1)}%`)

const CALM = "(prefers-reduced-motion: reduce)"
const media = () => (typeof window.matchMedia === "function" ? window.matchMedia(CALM) : null)
/** Whether the reader asked for less motion: then nothing runs by itself, and the question mark writes one character. */
function useCalm() {
  return React.useSyncExternalStore(
    (changed) => {
      const m = media()
      m?.addEventListener("change", changed)
      return () => m?.removeEventListener("change", changed)
    },
    () => media()?.matches ?? false,
  )
}

type Model = { status: "waiting" | "failed" } | { status: "ready"; look: (text: string) => Look }

/** The model, fetched when the page has loaded and has nothing better to do; with data saving on, when it is needed. */
function useModel(needed: boolean): [Model, retry: () => void] {
  const [model, setModel] = React.useState<Model>({ status: "waiting" })
  const live = React.useRef(true)
  const load = React.useCallback(() => {
    setModel((m) => (m.status === "failed" ? { status: "waiting" } : m))
    import("./poem-model")
      .then((m) => m.loadLook())
      .then(
        (look) => live.current && setModel({ status: "ready", look }),
        () => live.current && setModel({ status: "failed" }),
      )
  }, [])
  React.useEffect(() => {
    live.current = true
    return () => void (live.current = false)
  }, [])
  React.useEffect(() => {
    if (needed) return load()
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    let idle = 0
    const soon = () => (idle = "requestIdleCallback" in window ? window.requestIdleCallback(load, { timeout: 3000 }) : (setTimeout(load, 600) as unknown as number))
    if (document.readyState === "complete") soon()
    else window.addEventListener("load", soon, { once: true })
    return () => {
      window.removeEventListener("load", soon)
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle)
      else clearTimeout(idle)
    }
  }, [needed, load])
  return [model, load]
}

export function Poem() {
  const [opening, setOpening] = React.useState(FIRST.opening)
  const [run, setRun] = React.useState(FIRST.run)
  const [written, setWritten] = React.useState<Written[]>(() =>
    Array.from(FIRST.text)
      .slice(FIRST.opening.length, SHOWN)
      .map((ch) => ({ ch, mine: false })),
  )
  /** The square being looked back at; null while the question is what comes next. */
  const [back, setBack] = React.useState<number | null>(null)
  const [playing, setPlaying] = React.useState(false)
  /** The bar that was just drawn, while its character crosses over. */
  const [drawn, setDrawn] = React.useState<number | null>(null)
  const calm = useCalm()

  const given = Array.from(opening)
  const chars = [...given, ...written.map((w) => w.ch)]
  const over = isOver(chars)
  const last = chars.length - 1
  /** The last square with a character in it: a poem that ended early ends in a mark that isn't drawn. */
  const lastDrawn = chars[last] === END ? last - 1 : last
  /** The square the bars are about: the one looked back at, the next one, or the last one of a finished poem. */
  const square = back ?? (over ? last : chars.length)
  const before = chars.slice(0, square).join("")

  const [needsModel, setNeedsModel] = React.useState(false)
  const [model, retry] = useModel(needsModel)
  /** What could come after `text`: from the model, or while it isn't there, from the first poem's own bars. */
  const lookAt = React.useCallback((text: string) => (model.status === "ready" ? model.look(text) : (FIRST_LOOKS.get(text) ?? null)), [model])
  const look = React.useMemo(() => lookAt(before), [lookAt, before])
  React.useEffect(() => {
    if (!look) setNeedsModel(true)
  }, [look])
  const failed = !look && model.status === "failed"
  const slow = useDelayedFlag(!look && !failed)
  const lit = square < chars.length ? (look?.top.findIndex((c) => c.ch === chars[square]) ?? -1) : (drawn ?? -1)

  const stage = React.useRef<HTMLDivElement>(null)
  const paper = React.useRef<HTMLDivElement>(null)
  const bars = React.useRef<HTMLDivElement>(null)
  const traveller = React.useRef<HTMLSpanElement>(null)
  const control = React.useRef<HTMLButtonElement>(null)
  /** Characters written since the last press: the first ones go slower, so it can be seen what happens. */
  const pace = React.useRef(0)

  /** Put a character in `at`; whatever stood there and after it goes. */
  const put = React.useCallback(
    (ch: string, at: number, mine: boolean) => {
      setWritten((w) => [...w.slice(0, at - Array.from(opening).length), { ch, mine }])
      setBack(null)
      setDrawn(null)
    },
    [opening],
  )

  React.useEffect(() => {
    if (!playing || !look || over) return
    const i = draw(look, run, chars.length)
    const read = pace.current < 2 ? READ_FIRST : READ
    let crossing: Animation | undefined
    const a = setTimeout(() => {
      setDrawn(i)
      crossing = cross(traveller.current, stage.current, bars.current?.children[i]?.firstElementChild, paper.current?.querySelector("[data-next]"), look.top[i].ch)
    }, read)
    const b = setTimeout(() => {
      pace.current++
      put(look.top[i].ch, chars.length, false)
    }, read + CROSS)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
      crossing?.cancel()
      setDrawn(null)
    }
  }, [playing, look, over, run, chars.length, put])
  React.useEffect(() => {
    if (!over) return
    setPlaying(false)
    // the question mark is gone with the last square: whoever pressed it is handed the button
    if (document.activeElement === document.body) control.current?.focus({ preventScroll: true })
  }, [over])

  const begin = (text: string) => {
    setOpening(text)
    setWritten([])
    setRun((r) => r + 1)
    setBack(null)
    pace.current = 0
    setPlaying(!calm)
  }
  const go = () => {
    if (over) return begin(opening)
    if (playing) return setPlaying(false)
    // from a moment looked back at, first come back to the end
    if (back !== null) setBack(null)
    pace.current = 0
    if (!calm) return setPlaying(true)
    const now = lookAt(chars.join(""))
    if (now) put(now.top[draw(now, run, chars.length)].ch, chars.length, false)
  }
  const pick = (i: number) => {
    if (!look) return
    setPlaying(false)
    put(look.top[i].ch, square, true)
  }
  const visit = (n: number) => {
    setPlaying(false)
    setBack(n === chars.length ? null : n)
  }
  /** The paper is one stop for Tab; the arrows walk over what the model wrote. */
  const walk = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key]
    if (!step) return
    e.preventDefault()
    const to = Math.min(Math.max(square + step, given.length), over ? lastDrawn : chars.length)
    visit(to)
    paper.current?.querySelector<HTMLElement>(`[data-square="${to}"]`)?.focus()
  }

  const goLabel = over ? "再写一首" : playing && !failed ? "停一下" : calm ? "接一个字" : "接着写"
  const place = (n: number) => ({ gridColumn: (n % COLS) + 1, gridRow: Math.floor(n / COLS) + 1 })

  return (
    <div className="@container">
      <div ref={stage} className="relative mx-auto grid max-w-md gap-x-12 gap-y-5 rounded-lg bg-sunken p-4 @2xl:max-w-none @2xl:grid-cols-[21rem_minmax(0,1fr)] @2xl:p-8">
        <figure className="min-w-0">
          <figcaption className="flex h-7 items-center text-small text-muted-foreground">
            一个小模型，用 <span className="tabular mx-1">{FIRST.poems}</span> 首唐诗训练出来
          </figcaption>
          <div ref={paper} role="group" aria-label={`它写的诗：${chars.filter((c) => c !== END).join("")}`} onKeyDown={walk} className="mx-auto mt-2 grid w-full max-w-72 grid-cols-6 gap-y-1.5 @2xl:max-w-none">
            {Array.from({ length: SQUARES }, (_, n) => (
              <div key={n} style={place(n)} className={cn("aspect-square border-y border-l bg-background", n % COLS === COLS - 1 && "border-r")} />
            ))}
            {chars.map((ch, n) =>
              ch === END ? null : n < given.length ? (
                <span key={n} style={place(n)} className="grid place-items-center text-title-lg @2xl:text-display">
                  {ch}
                </span>
              ) : (
                <button
                  key={n}
                  type="button"
                  data-square={n}
                  style={{ ...place(n), color: written[n - given.length].mine ? trace.fourth : trace.data }}
                  tabIndex={n === back || (over && back === null && n === lastDrawn) ? 0 : -1}
                  aria-pressed={n === back}
                  aria-label={`第 ${n + 1} 个字「${ch}」，看它是怎么挑出来的`}
                  onClick={() => visit(n === back ? chars.length : n)}
                  className={cn("grid cursor-pointer place-items-center text-title-lg font-medium transition-colors duration-(--duration-fast) hover:bg-accent @2xl:text-display", n === back && "z-[1] ring-2 ring-current ring-inset")}
                >
                  {ch}
                </button>
              ),
            )}
            {!over && (
              <button
                key="next"
                type="button"
                data-next
                disabled={failed}
                data-square={chars.length}
                style={{ ...place(chars.length), background: trace.data }}
                tabIndex={back === null ? 0 : -1}
                aria-label={playing ? "停一下" : calm ? "接一个字" : "让它接着写"}
                onClick={go}
                className={cn("z-[1] grid cursor-pointer place-items-center text-title-lg font-semibold text-background transition-opacity duration-(--duration-fast) hover:opacity-85 disabled:cursor-default @2xl:text-display", (playing || failed || back !== null) && "opacity-35")}
              >
                ?
              </button>
            )}
          </div>
        </figure>

        <div className="min-w-0">
          <div className="flex h-7 items-center justify-between gap-2 text-small text-muted-foreground">
            <p aria-live="polite">{back !== null ? `「${chars[back]}」是从这里面挑出来的` : over ? "写完了。点一个字，看它是怎么挑出来的" : "下一个字的概率"}</p>
            <Source kind="live" detail={DETAIL} className="-mr-1.5" />
          </div>
          <div className="relative mt-2">
            <div ref={bars} role="group" aria-label="下一个字的概率" className={cn("flex flex-col", !look && "invisible")}>
              {Array.from({ length: TOP }, (_, i) => {
                const c = look?.top[i]
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!c}
                    onClick={() => pick(i)}
                    aria-label={c ? `${square < chars.length ? "换成" : "接"}「${c.ch === END ? "结束" : c.ch}」，概率 ${pct(c.p)}` : "还没算出来"}
                    className={cn(
                      "group grid h-(--control-sm) grid-cols-[2rem_minmax(0,1fr)_3.25rem] items-center gap-2 rounded-md text-left transition-[opacity,background-color] duration-(--duration-fast) enabled:cursor-pointer enabled:hover:bg-accent @2xl:h-10",
                      lit >= 0 && lit !== i && "opacity-40",
                    )}
                  >
                    <span className={cn("text-center font-medium", c?.ch === END ? "text-caption" : "text-title")} style={{ color: lit === i ? (square < chars.length && written[square - given.length]?.mine ? trace.fourth : trace.data) : undefined }}>
                      {c ? (c.ch === END ? "结束" : c.ch) : ""}
                    </span>
                    <Bar p={c?.p ?? 0} color={trace.data} />
                    <span className="tabular pr-1 text-right text-small">{c ? pct(c.p) : ""}</span>
                  </button>
                )
              })}
            </div>
            <div className={cn("grid h-(--control-sm) grid-cols-[2rem_minmax(0,1fr)_3.25rem] items-center gap-2 text-muted-foreground transition-opacity duration-(--duration-fast) @2xl:h-10", lit >= 0 && "opacity-40", !look && "invisible")}>
              <span className="whitespace-nowrap text-center text-caption" title={`另外 ${FIRST.others} 个字`}>
                其余
              </span>
              <Bar p={look?.rest ?? 0} color="var(--input)" />
              <span className="tabular pr-1 text-right text-small">{look ? pct(look.rest) : ""}</span>
            </div>
            {!look && (
              <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-small text-muted-foreground">
                {failed ? (
                  <>
                    <p role="alert">模型没有下载下来。</p>
                    <Button size="sm" onClick={retry}>
                      再试一次
                    </Button>
                  </>
                ) : (
                  <p role="status">{slow && `正在下载模型，${WEIGHTS_MB} MB`}</p>
                )}
              </div>
            )}
          </div>
        </div>

        <div data-controls className="flex flex-wrap items-center gap-x-1 gap-y-2 @2xl:col-span-2 @2xl:-mt-1">
          <span className="mr-1 text-small text-muted-foreground">换个开头</span>
          {OPENINGS.map((text) => (
            <Button key={text} size="sm" variant="ghost" aria-pressed={text === opening} onClick={() => begin(text)} className={cn(text === opening && "bg-accent")}>
              {text}
            </Button>
          ))}
          <Button ref={control} size="sm" disabled={failed} onClick={go} className="ml-auto min-w-24">
            {over ? <RotateCcw /> : playing && !failed ? <Pause /> : <Play />}
            {goLabel}
          </Button>
        </div>

        <span ref={traveller} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[2] text-title-lg font-medium opacity-0 @2xl:text-display" style={{ color: trace.data }} />
      </div>
    </div>
  )
}

const DETAIL = (
  <>
    模型是离线训练好的，读的是 {FIRST.poems} 首四句、每句五个字的唐诗（scripts/data/start/train-play.ts）。每接一个字，概率都重算一遍，再从前五个字里按概率抽一个。打开时的这一首是提前算好的，和现场算的一样。
  </>
)

/** One probability on the scale all of them share: a full bar is 100%. */
function Bar({ p, color }: { p: number; color: string }) {
  return (
    <span aria-hidden className="relative h-4 rounded-xs bg-muted">
      <span className="absolute inset-y-0 left-0 rounded-xs transition-[width] duration-(--duration-base) motion-reduce:transition-none" style={{ width: p > 0 ? `max(2px, ${p * 100}%)` : 0, background: color }} />
    </span>
  )
}

/** The drawn character crosses from its bar to the square it goes into. */
function cross(el: HTMLElement | null, stage: HTMLElement | null, from: Element | null | undefined, to: Element | null | undefined, ch: string): Animation | undefined {
  if (!el || !stage || !from || !to || typeof el.animate !== "function") return
  el.textContent = ch === END ? "" : ch
  const s = stage.getBoundingClientRect()
  const at = (target: Element) => {
    const r = target.getBoundingClientRect()
    return `translate(${r.left + r.width / 2 - s.left}px, ${r.top + r.height / 2 - s.top}px) translate(-50%, -50%)`
  }
  return el.animate(
    [
      { transform: `${at(from)} scale(0.7)`, opacity: 1 },
      { transform: at(to), opacity: 1 },
    ],
    { duration: CROSS, easing: "cubic-bezier(.3,.1,.2,1)" },
  )
}
