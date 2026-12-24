import { loadPlayCore, nextProbs, topCandidates, type PlayCore } from "../../widgets/start/play-model.ts"
import { TOP, type Look } from "./draw.ts"

/*
 * The model behind the home page's poem: the one of 「先玩五分钟」. A chunk of its own, engine and weights included,
 * fetched after the page is up (Poem.tsx).
 */

/** What comes after `text`, computed here and now. A step takes 2 ms on a laptop. */
export function lookWith(play: PlayCore): (text: string) => Look {
  return (text) => {
    const top = topCandidates(play, nextProbs(play, play.tok.encode(text)), TOP).map(({ ch, p }) => ({ ch, p }))
    return { top, rest: Math.max(0, 1 - top.reduce((sum, c) => sum + c.p, 0)) }
  }
}

export const loadLook = () => loadPlayCore().then(lookWith)
