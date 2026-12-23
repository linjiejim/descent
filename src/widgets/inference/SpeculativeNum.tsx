import data from "./speculative-numbers.json"

const row = (drafter: string, k: number) => data.speed.find((r) => r.drafter === drafter && r.k === k)!
const dist = (drafter: string, rule: string) => data.check.find((r) => r.drafter === drafter && r.rule === rule)!.exact

export const TEXT_NUMBERS = {
  gpt1: row("gpt", 1).perCall.toFixed(2),
  gpt3: row("gpt", 3).perCall.toFixed(2),
  gpt5: row("gpt", 5).perCall.toFixed(2),
  table3: row("table", 3).perCall.toFixed(2),
  acceptGpt: `${Math.round(row("gpt", 3).accept * 100)}%`,
  acceptTable: `${Math.round(row("table", 3).accept * 100)}%`,
  draftParams: `${(data.draftParams / 1e4).toFixed(1)} 万`,
  fromP: `${Math.round(dist("table", "fromP") * 100)}%`,
}

export function SNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
