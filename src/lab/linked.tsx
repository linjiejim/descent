import * as React from "react"
import katex from "katex"
import { catVar, cn, type Categorical } from "jim-learn/kit/lib"
import "./lab.css"

/*
 * Linked highlighting: one calculation shown several ways (picture, numbers, formula, code), where every piece
 * that stands for the same quantity lights up together.
 *
 * Anything inside a <QuantityScope> can declare which quantity it is with a `data-q="<id>"` attribute: a <Q>
 * span, an SVG element, a term in a <MarkedTex> formula (KaTeX \htmlData), a line or a word in a <CodeExcerpt>.
 * The scope works on the DOM, not on React state, so markup React does not own (KaTeX's HTML) links the same
 * way: after every render and every DOM change inside it, it sets `data-lit` and the quantity's colour
 * (`--q-c`, `--q-fill`) on each marked element; lab.css draws the highlight.
 */

export interface Quantity {
  /** What the learner reads in the legend: 「参数 w」. */
  label: string
  /** A categorical colour from the theme. Default gray. */
  color?: Categorical
}

export type Quantities = Record<string, Quantity>

interface LinkState {
  quantities: Quantities
  lit: ReadonlySet<string>
}

const LinkContext = React.createContext<LinkState>({ quantities: {}, lit: new Set() })

/** Whether quantity `q` is lit, for pictures that draw their own highlight. */
export function useLit(q: string): boolean {
  return React.useContext(LinkContext).lit.has(q)
}

/** The colour of a quantity (CSS), for pictures: `var(--cat-blue)`. */
export function useQuantityColor(q: string): string {
  return catVar(React.useContext(LinkContext).quantities[q]?.color ?? "gray")
}

/** Inline text that stands for a quantity. */
export function Q({ q, className, children }: { q: string; className?: string; children: React.ReactNode }) {
  return (
    <span data-q={q} className={className}>
      {children}
    </span>
  )
}

/** The quantity an event happened on, or null. */
function quantityAt(target: EventTarget | null, root: Element): string | null {
  const el = target instanceof Element ? target.closest("[data-q]") : null
  return el && root.contains(el) ? el.getAttribute("data-q") : null
}

/**
 * The DOM side of linking: a ref for the scope's root, and the pointer handlers that report hover and press.
 * `lit` decides what shows; the caller owns hover / pin state.
 */
export function useLinkedDom({
  lit,
  quantities,
  onHover,
  onPress,
}: {
  lit: ReadonlySet<string>
  quantities: Quantities
  onHover: (q: string | null) => void
  onPress: (q: string) => void
}) {
  const ref = React.useRef<HTMLDivElement>(null)

  const paint = React.useCallback(() => {
    const root = ref.current
    if (!root) return
    for (const el of root.querySelectorAll<HTMLElement | SVGElement>("[data-q]")) {
      const q = el.getAttribute("data-q") ?? ""
      const on = lit.has(q)
      if (on !== el.hasAttribute("data-lit")) el.toggleAttribute("data-lit", on)
      const color = quantities[q]?.color ?? "gray"
      if (el.style.getPropertyValue("--q-c") !== catVar(color)) {
        el.style.setProperty("--q-c", catVar(color))
        el.style.setProperty("--q-fill", catVar(color, true))
      }
    }
  }, [lit, quantities])

  // every render (a new step, a new tab) …
  React.useLayoutEffect(paint)
  // … and every change React did not make (a pane's own state, KaTeX's HTML replaced)
  React.useEffect(() => {
    const root = ref.current
    if (!root || typeof MutationObserver === "undefined") return
    const mo = new MutationObserver(paint)
    mo.observe(root, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [paint])

  const handlers = {
    onPointerOver: (e: React.PointerEvent) => {
      // touch has no hover: a tap is a press (below), and a sticky hover would hide it
      if (e.pointerType !== "mouse" || !ref.current) return
      onHover(quantityAt(e.target, ref.current))
    },
    onPointerLeave: () => onHover(null),
    onClick: (e: React.MouseEvent) => {
      if (!ref.current) return
      // the legend's chips are buttons that handle themselves
      if (e.target instanceof Element && e.target.closest("button, a")) return
      const q = quantityAt(e.target, ref.current)
      if (q) onPress(q)
    },
  }
  return { ref, handlers }
}

/** Provides `useLit` to the pictures inside a linked view. */
export function LinkProvider({ quantities, lit, children }: { quantities: Quantities; lit: ReadonlySet<string>; children: React.ReactNode }) {
  const value = React.useMemo(() => ({ quantities, lit }), [quantities, lit])
  return <LinkContext.Provider value={value}>{children}</LinkContext.Provider>
}

/*
 * Formulas with marked terms. `\q{score}{QK^\top}` wraps a term in KaTeX's \htmlData{q=score}{…}, which renders a
 * <span data-q="score">. \htmlData is one of KaTeX's HTML extensions: off unless `trust` allows it, and `strict`
 * must not reject it. `trust` here allows \htmlData and nothing else (no \href, no \htmlStyle), and only the key `q`.
 */
const TEX_MACROS = { "\\q": "\\htmlData{q=#1}{#2}" }

function trustOnlyQ(context: { command: string; attributes?: Record<string, string> }) {
  return context.command === "\\htmlData" && Object.keys(context.attributes ?? {}).every((k) => k === "data-q")
}

/** Render TeX with \q marks to HTML. Exported for tests. */
export function renderMarkedTex(src: string, block: boolean): string {
  // inline text style would shrink fractions under the 12px floor; \displaystyle keeps them full size (as kit's Tex)
  return katex.renderToString(block ? src : `\\displaystyle ${src}`, {
    displayMode: block,
    throwOnError: false,
    strict: "ignore",
    trust: trustOnlyQ,
    macros: { ...TEX_MACROS },
    output: "html",
  })
}

/**
 * A KaTeX formula whose terms can be linked: `\q{<quantity>}{<tex>}` marks a term.
 *
 *   <MarkedTex block>{String.raw`\q{grad}{g} = \frac{2}{n}\sum_i (\q{yhat}{\hat y_i} - y_i)\,x_i`}</MarkedTex>
 */
export function MarkedTex({ children, block, className }: { children: string; block?: boolean; className?: string }) {
  const html = React.useMemo(() => renderMarkedTex(children, !!block), [children, block])
  const Tag = block ? "div" : "span"
  return <Tag className={cn(block && "overflow-x-auto overflow-y-hidden py-1", className)} dangerouslySetInnerHTML={{ __html: html }} />
}
