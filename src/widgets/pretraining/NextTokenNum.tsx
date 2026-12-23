import { UNIFORM_BITS, WORST_BITS } from "./next-token-core"
import { bits2, pct } from "./next-token-format"
import { NEXT_TOKEN } from "./next-token-numbers"

/** The numbers the lesson's text quotes, so none of them is typed by hand. */
const E = NEXT_TOKEN.evaluation
const O = NEXT_TOKEN.opening

export const TEXT_NUMBERS = {
  train: String(NEXT_TOKEN.trainPoems),
  held: String(E.poems),
  vocab: String(E.vocab),
  uniform: bits2(Math.log2(E.vocab)),
  all: bits2(E.all.bits),
  allFreq: bits2(E.all.freqBits),
  six: bits2(UNIFORM_BITS),
  worst: bits2(WORST_BITS),
  mark: bits2(E.kinds.mark.bits),
  rhyme: bits2(E.kinds.rhyme.bits),
  rhymeFreq: bits2(E.kinds.rhyme.freqBits),
  fixed: bits2(E.kinds.fixed.bits),
  other: bits2(E.kinds.other.bits),
  otherFreq: bits2(E.kinds.other.freqBits),
  game: bits2(NEXT_TOKEN.game.modelBits),
  gameHits: pct(NEXT_TOKEN.game.modelHits),
  gameBlanks: String(NEXT_TOKEN.game.blanks),
  opening: O.opening,
  openingPoems: String(O.poems),
  openingNext: String(O.next.length),
  openingFloor: bits2(O.floorBits),
}

export function NxNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
