import type { PickMode } from "./play-model"

/*
 * The openings the page offers and starts from. The text quotes numbers for some of them
 * (scripts/data/start/numbers-play.ts → play-numbers.ts), so change them here and rerun that script.
 */

/** Openings one click away. 「手机」 is in no poem of the corpus: the prediction before the first experiment. */
export const PRESETS = ["春风", "明月", "孤舟", "床前", "手机"]
/** What the first experiment opens with. */
export const START_OPENING = "春风"
/** What the second experiment opens with. */
export const TEN_OPENING = "春风"
/** The opening the prediction asks about: in no poem of the corpus, every character in the vocabulary. */
export const NOVEL_OPENING = "手机"

export const PICK_LABEL: Record<PickMode, string> = {
  sample: "按概率抽",
  greedy: "挑最高的",
}
