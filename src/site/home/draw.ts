import { rng } from "../../engine/rng.ts"

/*
 * What the home page's poem and its bars agree on. Small and without the model: it comes with the page, while the
 * model (poem-model.ts) follows once the page is up. scripts/data/start/first-poem.ts runs it in Node.
 */

/** What the poems open with, in turn. 「人工智」 is in no poem the model was trained on, and it doesn't go on with 「能」. */
export const OPENINGS = ["春风", "人工智", "洛阳城", "明月"]

/** Four lines of five characters, each with its comma or full stop: 6 squares a row, 4 rows, and the paper is full. */
export const COLS = 6
export const SQUARES = 24
/** How many characters stand in the bars, and are drawn from. */
export const TOP = 5
/** What the model writes when a poem is over. */
export const END = "\n"

/** One moment: the likeliest next characters, with the probabilities the model gives them among all it can write. */
export type Look = { ch: string; p: number }[]

/** The poem written `n`th, from 0: the openings take turns, and each time round the draws are new ones. */
export const poemAt = (n: number) => ({ opening: OPENINGS[n % OPENINGS.length], run: Math.ceil(n / OPENINGS.length) + 1 })

/**
 * Which of the bars is drawn, each with its own probability. The draw hangs only on the run and the square, so
 * looking back, pausing or a model that arrives halfway never changes what gets written.
 */
export const draw = (look: Look, run: number, square: number): number => rng(run * 100 + square).categorical(look.map((c) => c.p))

export const isOver = (chars: readonly string[]) => chars.length >= SQUARES || chars[chars.length - 1] === END
