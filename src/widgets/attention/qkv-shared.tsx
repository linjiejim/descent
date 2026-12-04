import * as React from "react"
import { Shuffle, Dices } from "lucide-react"
import { Button, ControlField, Segmented } from "@/lab"
import { rng as seeded } from "@/engine"
import { NAMES, sampleExample, type Example } from "./qkv-task"

/*
 * What the attention/qkv widgets share: one number format for every pane, and the row of entries the learner
 * edits (which name to ask about, the entries' digits and order, a fresh row).
 */

/** Two decimals with a real minus, for HTML. TeX gets the ASCII minus (KaTeX draws its own). */
export const fmt = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : v.toFixed(2)).replace("-", "−")
export const tex = (v: number) => (Math.abs(v) < 0.005 ? "0.00" : v.toFixed(2))
export const vecHtml = (v: number[]) => `(${v.map(fmt).join(", ")})`
export const vecTex = (v: number[]) => `(${v.map(tex).join(",\\ ")})`
/** Weights as percents, the way the notes talk about them. */
export const pct = (v: number) => `${Math.round(v * 100)}%`

/** The row the lesson opens with: 甲3 乙7 丙1 丁5，问乙. */
export const FIRST: Example = {
  entries: [
    { name: 0, digit: 3 },
    { name: 1, digit: 7 },
    { name: 2, digit: 1 },
    { name: 3, digit: 5 },
  ],
  ask: 1,
}

export const ENTRIES = FIRST.entries.length

export function useExample(initial: Example = FIRST) {
  const [ex, setEx] = React.useState<Example>(initial)
  // every reshuffle and every new row comes from its own seeded draw, so a session replays the same way
  const draws = React.useRef(0)
  const next = () => seeded(9000 + ++draws.current)
  return {
    ex,
    setAsk: (ask: number) => setEx((e) => ({ ...e, ask })),
    bump: (i: number) => setEx((e) => ({ ...e, entries: e.entries.map((x, j) => (j === i ? { ...x, digit: (x.digit + 1) % 10 } : x)) })),
    shuffle: () => setEx((e) => ({ ...e, entries: next().shuffle([...e.entries]) })),
    fresh: () => setEx(sampleExample(next(), ENTRIES)),
    reset: () => {
      draws.current = 0
      setEx(initial)
    },
  }
}

export type ExampleState = ReturnType<typeof useExample>

/** Which name to ask about; with `edit`, the entries' digits, their order and a fresh row too. */
export function ExamplePicker({ state, edit = false }: { state: ExampleState; edit?: boolean }) {
  const { ex } = state
  return (
    <>
      <ControlField label="提问">
        <Segmented
          aria-label="问哪个名字"
          value={String(ex.ask)}
          onValueChange={(v) => state.setAsk(Number(v))}
          options={ex.entries.map((e) => ({ value: String(e.name), label: `问${NAMES[e.name]}` }))}
        />
      </ControlField>
      {edit && (
        <ControlField label="条目（点一个，它的数字加 1）">
          <div className="flex flex-wrap items-center gap-1.5">
            {ex.entries.map((e, i) => (
              <Button key={e.name} variant="secondary" size="sm" className="tabular" aria-label={`${NAMES[e.name]}${e.digit}：数字加 1`} onClick={() => state.bump(i)}>
                {NAMES[e.name]}
                {e.digit}
              </Button>
            ))}
            <Button variant="ghost" size="sm" onClick={state.shuffle}>
              <Shuffle />
              打乱顺序
            </Button>
            <Button variant="ghost" size="sm" onClick={state.fresh}>
              <Dices />
              换一组
            </Button>
          </div>
        </ControlField>
      )}
    </>
  )
}
