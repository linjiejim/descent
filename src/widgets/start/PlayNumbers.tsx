import { PLAY_NUMBERS, type PlayNumberKey } from "./play-numbers"

/*
 * Numbers the start/play text quotes: <PlayNum k="trainPoems" /> in the MDX. They come from play-numbers.ts,
 * written by scripts/data/start/numbers-play.ts from the shipped weights with the experiments' own functions, and
 * checked against a fresh computation in play.test.tsx.
 */
export function PlayNum({ k }: { k: PlayNumberKey }) {
  return <span className="tabular">{PLAY_NUMBERS[k]}</span>
}
