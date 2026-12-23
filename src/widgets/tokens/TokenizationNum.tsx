import { FACTS } from "./tokenization-data"

/** A number the lesson text quotes, from the same constants the tests recompute. <TokNum k="strawberryPoems" /> */
export function TokNum({ k }: { k: "strawberryPoems" | "strawberryMixed" | "receive" | "recieve" | "vocabFull" }) {
  return <span className="tabular">{FACTS[k]}</span>
}
