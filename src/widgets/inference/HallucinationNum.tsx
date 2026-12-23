import { fakeAnswers, invented, realAnswered, tally } from "./hallucination-core"

export const TEXT_NUMBERS = {
  fake: String(fakeAnswers),
  invented: String(invented("plain")),
  honestInvented: String(invented("honest")),
  honestReal: String(realAnswered("honest")),
  citrusAuthors: String(tally("plain", "citrus").authors.length),
  panTimes: String(tally("plain", "mushroom").authors[0][1]),
}

export function HallNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
