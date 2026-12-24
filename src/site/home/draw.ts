import { rng } from "../../engine/rng.ts"

/*
 * What the home page's poem and its bars agree on. Small and without the model: it comes with the page, while the
 * model (poem-model.ts) follows once the page is up. scripts/data/start/first-poem.ts runs it in Node.
 */

/** Openings one click away. 「人工智」 is in no poem the model was trained on, and it doesn't go on with 「能」. */
export const OPENINGS = ["春风", "明月", "洛阳城", "人工智"]

/** Four lines of five characters, each with its comma or full stop: 6 squares a row, 4 rows, and the paper is full. */
export const COLS = 6
export const SQUARES = 24
/** How many characters stand in the bars, and are drawn from. */
export const TOP = 5
/** What the model writes when a poem is over. */
export const END = "\n"

/** One moment: the likeliest next characters with the probabilities the model gives them, and all the others together. */
export interface Look {
  top: { ch: string; p: number }[]
  rest: number
}

/**
 * Which of the bars is drawn, each with its own probability. The draw hangs only on the poem's number and the
 * square, so looking back, pausing or a model that arrives halfway never changes what gets written.
 */
export const draw = (look: Look, run: number, square: number): number => rng(run * 100 + square).categorical(look.top.map((c) => c.p))

export const isOver = (chars: readonly string[]) => chars.length >= SQUARES || chars[chars.length - 1] === END
