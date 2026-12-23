import n from "./sft-numbers.json"
import { pct } from "../pretraining/train-gpt-core.ts"

/*
 * The numbers of the recorded runs as the text quotes them (scripts/data/post-training/sft-run.ts writes the file),
 * so the page and the record cannot drift apart: <SftNum k="follow913" />.
 */
export const SFT = {
  steps: String(n.steps),
  asked: String(n.asked),
  baseFollow: pct(n.baseFollow),
  pairs: String(n.pairs),
  params: String(n.params),
  follow913: pct(n.bySize["913"].follow),
  copied913: pct(n.bySize["913"].copied),
  unseen913: pct(n.bySize["913"].unseen),
  obedient100: String(n.bySize["100"].obedient),
  matches100: String(n.bySize["100"].matches),
  follow100: pct(n.bySize["100"].follow),
  copied100: pct(n.bySize["100"].copied),
  follow16: pct(n.bySize["16"].follow),
  copied16: pct(n.bySize["16"].copied),
}

export function SftNum({ k }: { k: keyof typeof SFT }) {
  return <span className="tabular">{SFT[k]}</span>
}
