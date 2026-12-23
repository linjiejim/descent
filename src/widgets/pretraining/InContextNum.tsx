/** The numbers the text of pretraining/in-context quotes, computed by the model itself over 100 rounds. */
import * as React from "react"
import { curve, loadModel, pct } from "./in-context-core"

let cached: Record<string, string> | null = null
export function inContextNumbers() {
  if (!cached) {
    const c = curve(loadModel())
    cached = {
      zero: pct(c[0].model),
      one: pct(c[1].model),
      nine: pct(c[9].model),
      idealNine: pct(c[9].ideal),
      unseenOne: pct(c[1].unseenModel),
      unseenNine: pct(c[9].unseenModel),
      unseenIdealNine: pct(c[9].unseenIdeal),
      unseenNineRounds: String(c[9].unseen),
    }
  }
  return cached
}

export function IcNum({ k }: { k: "zero" | "one" | "nine" | "idealNine" | "unseenOne" | "unseenNine" | "unseenIdealNine" | "unseenNineRounds" }) {
  const n = React.useMemo(inContextNumbers, [])
  return <span className="tabular">{n[k]}</span>
}
