import data from "./quantization-numbers.json"

const row = (grouping: string, bits: number) => data.table.find((r) => r.grouping === grouping && r.bits === bits)!
const kb = (grouping: string, bits: number) => `${Math.round(row(grouping, bits).bytes / 1000)} KB`
const loss = (grouping: string, bits: number) => row(grouping, bits).loss.toFixed(2)

export const TEXT_NUMBERS = {
  size32: kb("tensor", 32),
  size8: kb("tensor", 8),
  loss32: loss("tensor", 32),
  loss8: loss("tensor", 8),
  loss4: loss("tensor", 4),
  loss4row: loss("row", 4),
  loss2: loss("tensor", 2),
  size4: kb("tensor", 4),
  size4row: kb("row", 4),
}

export function QNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
