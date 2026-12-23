import { score, type ModelId, type Which } from "./benchmarks"

/** A score the lesson text quotes, counted from the models' own answers. */
export function BenchNum({ id, w = "exam-plain" }: { id: ModelId; w?: Which }) {
  return <span className="tabular">{score(id, w)}</span>
}
