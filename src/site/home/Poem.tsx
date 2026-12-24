import * as React from "react"
import { cn, useDelayedFlag } from "jim-learn/kit/lib"
import { Button } from "jim-learn/kit/ui"
import { trace } from "@/lab/colors"
import { FIRST, FIRST_BARS } from "./first-poem"
import { COLS, END, SQUARES, TOP, draw, isOver, poemAt, type Look } from "./draw"

/*
 * The home page's model: a poem on squared paper, beside it the bars of what could come next, under them one sentence
 * and one button. The question mark is the next square; pressing it, or the button, lets the model write on, one
 * character at a time. Any character it wrote can be pressed to go back to the moment it was drawn, and another bar
 * taken instead.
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

const GIVEN = Array.from(poemAt(0).opening).length
const FIRST_LOOKS = new Map<string, Look>(FIRST_BARS.map((bars, i) => [Array.from(FIRST.text).slice(0, GIVEN + i).join(""), bars.map(([ch, p]) => ({ ch, p }))]))

/** Milliseconds: the bars stand still to be read (longer for the first two), then the drawn character crosses over. */
const READ = 200
const READ_FIRST = 560
const CROSS = 320

/** The size of public/data/start/tang-wujue-gpt.bin. */
export const WEIGHTS_MB = "1.4"

const pct = (p: number) => (p > 0 && p < 0.0005 ? "<0.1%" : `${(p * 100).toFixed(1)}%`)
const said = (ch: string) => (ch === END ? "结束" : ch)

const CALM = "(prefers-reduced-motion: reduce)"
const media = () => (typeof window.matchMedia === "function" ? window.matchMedia(CALM) : null)
/** Whether the reader asked for less motion: then nothing runs by itself, and a press writes one character. */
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
  /** Which poem this is, from 0. */
  const [n, setN] = React.useState(0)
  const { opening, run } = poemAt(n)
  const [written, setWritten] = React.useState<Written[]>(() =>
    Array.from(FIRST.text)
      .slice(GIVEN, SHOWN)
      .map((ch) => ({ ch, mine: false })),
  )
  /** The square being looked back at; null while the question is what comes next. */
  const [back, setBack] = React.useState<number | null>(null)
  const [playing, setPlaying] = React.useState(false)
  /** Nothing has been pressed yet. */
  const [fresh, setFresh] = React.useState(true)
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
  const mine = square < chars.length && written[square - given.length]?.mine
  const lit = square < chars.length ? (look?.findIndex((c) => c.ch === chars[square]) ?? -1) : (drawn ?? -1)

  const stage = React.useRef<HTMLDivElement>(null)
  const paper = React.useRef<HTMLDivElement>(null)
  const bars = React.useRef<HTMLDivElement>(null)
  const traveller = React.useRef<HTMLSpanElement>(null)
  const control = React.useRef<HTMLButtonElement>(null)
  /** Characters written since the last press: the first ones go slower, so it can be seen what happens. */
  const pace = React.useRef(0)

  /** Put a character in `at`; whatever stood there and after it goes. */
  const put = React.useCallback(
    (ch: string, at: number, byReader: boolean) => {
      setWritten((w) => [...w.slice(0, at - Array.from(opening).length), { ch, mine: byReader }])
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
      crossing = cross(traveller.current, stage.current, bars.current?.children[i]?.firstElementChild, paper.current?.querySelector("[data-next]"), look[i].ch)
    }, read)
    const b = setTimeout(() => {
      pace.current++
      put(look[i].ch, chars.length, false)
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

  const go = () => {
    if (failed) return retry()
    setFresh(false)
    pace.current = 0
    if (over) {
      setN(n + 1)
      setWritten([])
      setBack(null)
      return setPlaying(!calm)
    }
    if (playing) return setPlaying(false)
    // from a moment looked back at, first come back to the end
    setBack(null)
    if (!calm) return setPlaying(true)
    const now = lookAt(chars.join(""))
    if (now) put(now[draw(now, run, chars.length)].ch, chars.length, false)
  }
  const pick = (i: number) => {
    if (!look) return
    setFresh(false)
    setPlaying(false)
    put(look[i].ch, square, true)
  }
  const visit = (to: number) => {
    setFresh(false)
    setPlaying(false)
    setBack(to === chars.length ? null : to)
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

  const says = failed
    ? "模型没有下载下来。"
    : !look
      ? slow && `正在下载模型，${WEIGHTS_MB} MB。`
      : back !== null
        ? mine
          ? `「${chars[back]}」是你挑的。`
          : lit === 0
            ? `当时抽中的「${chars[back]}」，正是概率最高的。`
            : `当时概率最高的是「${said(look[0].ch)}」，抽中的是「${chars[back]}」。`
        : over
          ? "写完了。点诗里一个字，看它当时还有哪些选择。"
          : fresh
            ? `用 ${FIRST.poems} 首唐诗训练出来的小模型，给下一个字算了概率。`
            : "每个字，都从最可能的五个里按概率抽一个。"
  const place = (at: number) => ({ gridColumn: (at % COLS) + 1, gridRow: Math.floor(at / COLS) + 1 })

  return (
    <div className="@container text-center">
      <div ref={stage} className="relative mx-auto grid max-w-md items-center gap-x-12 gap-y-4 rounded-lg border bg-sunken p-4 @2xl:max-w-none @2xl:grid-cols-[21rem_minmax(0,1fr)] @2xl:p-8">
        <div ref={paper} role="group" aria-label={`它写的诗：${chars.filter((c) => c !== END).join("")}`} onKeyDown={walk} className="mx-auto grid w-full max-w-72 grid-cols-6 gap-y-1.5 @2xl:max-w-none">
          {Array.from({ length: SQUARES }, (_, at) => (
            <div key={at} style={place(at)} className={cn("aspect-square border-y border-l bg-background", at % COLS === COLS - 1 && "border-r")} />
          ))}
          {chars.map((ch, at) =>
            ch === END ? null : at < given.length ? (
              <span key={at} style={place(at)} className="grid place-items-center text-title-lg @2xl:text-display">
                {ch}
              </span>
            ) : (
              <button
                key={at}
                type="button"
                data-square={at}
                style={{ ...place(at), color: written[at - given.length].mine ? trace.fourth : trace.data }}
                tabIndex={at === back || (over && back === null && at === lastDrawn) ? 0 : -1}
                aria-pressed={at === back}
                aria-label={`第 ${at + 1} 个字「${ch}」，看它当时还有哪些选择`}
                onClick={() => visit(at === back ? chars.length : at)}
                className={cn("grid cursor-pointer place-items-center text-title-lg font-medium transition-colors duration-(--duration-fast) hover:bg-accent @2xl:text-display", at === back && "z-[1] ring-2 ring-current ring-inset")}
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
              aria-label={playing ? "先停在这个字" : "看看下一个字"}
              onClick={go}
              className={cn("z-[1] grid cursor-pointer place-items-center text-title-lg font-semibold text-background transition-opacity duration-(--duration-fast) hover:opacity-85 disabled:cursor-default @2xl:text-display", (playing || failed || back !== null) && "opacity-35")}
            >
              ?
            </button>
          )}
        </div>

        <div ref={bars} role="group" aria-label="下一个字的概率" className={cn("flex min-w-0 flex-col", !look && "invisible")}>
          {Array.from({ length: TOP }, (_, i) => {
            const c = look?.[i]
            return (
              <button
                key={i}
                type="button"
                disabled={!c}
                onClick={() => pick(i)}
                aria-label={c ? `${square < chars.length ? "换成" : "接"}「${said(c.ch)}」，概率 ${pct(c.p)}` : "还没算出来"}
                className={cn(
                  "grid h-(--control-sm) grid-cols-[2rem_minmax(0,1fr)_3.25rem] items-center gap-2 rounded-md transition-[opacity,background-color] duration-(--duration-fast) enabled:cursor-pointer enabled:hover:bg-accent @2xl:h-12",
                  lit >= 0 && lit !== i && "opacity-40",
                )}
              >
                <span className={cn("font-medium", c?.ch === END ? "text-caption" : "text-title @2xl:text-title-lg")} style={{ color: lit === i ? (mine ? trace.fourth : trace.data) : undefined }}>
                  {c && said(c.ch)}
                </span>
                {/* one scale for every moment: a full bar is 100% */}
                <span aria-hidden className="relative h-4 rounded-xs bg-muted @2xl:h-5">
                  <span className="absolute inset-y-0 left-0 rounded-xs transition-[width] duration-(--duration-base) motion-reduce:transition-none" style={{ width: c ? `max(2px, ${c.p * 100}%)` : 0, background: trace.data }} />
                </span>
                <span className="tabular pr-1 text-right text-small">{c && pct(c.p)}</span>
              </button>
            )
          })}
        </div>

        <span ref={traveller} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[2] text-title-lg font-medium opacity-0 @2xl:text-display" style={{ color: trace.data }} />
      </div>

      {/* two lines on a phone, whatever it says, so the button stays where it is */}
      <p aria-live="polite" className="tabular mt-6 min-h-13 text-balance text-reading sm:min-h-7">
        {says}
      </p>
      <Button ref={control} size="lg" onClick={go} className="mt-4 min-w-32">
        {failed ? "再试一次" : over ? "换一首" : playing ? "停一下" : "接着写"}
      </Button>
    </div>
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
