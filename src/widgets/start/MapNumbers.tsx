import { LEVEL_DROPS, MAP, PREDICT_CHAPTER, SHAPE, chapterRef, farthest, mapChapter, upstream } from "./map"
import { SHORT_ROUTE_LESSONS } from "./short-route"

/*
 * Words and numbers the start/map text quotes, from the same map the experiment draws, so the prose cannot drift
 * from the catalogue. <MapNum k="lessons" /> in the MDX.
 */

const quoted = (ids: string[]) => ids.map((id) => `「${mapChapter(id).chapter.title}」`).join("")

/** The first numbered stage's first chapter: where 「一路连到第一阶段」 ends. */
const FIRST = MAP.find((c) => c.number === "1.1")!

/** Chapters after the first stage, and how many of them lead back to its first chapter. */
const AFTER_FIRST = MAP.filter((c) => c.number !== "" && !c.number.startsWith("1."))
export const REACH_FIRST = AFTER_FIRST.filter((c) => upstream(c.chapter.id, true).includes(FIRST.chapter.id)).length

let cache: Record<string, string> | null = null

export function mapNumbers(): Record<string, string> {
  if (cache) return cache
  const far = farthest(PREDICT_CHAPTER)!
  // the drop the text names: the second stage opening on an easier level than the first stage closes with
  const drop = LEVEL_DROPS.find((d) => d.after.chapter.id === MAP.find((c) => c.number === "2.1")!.chapter.id) ?? LEVEL_DROPS[0]
  cache = {
    lessons: String(SHAPE.lessons),
    chapters: String(SHAPE.chapters),
    stages: String(SHAPE.stages),
    mathLessons: String(SHAPE.mathLessons),
    shortLessons: String(SHORT_ROUTE_LESSONS.length),
    agentTitle: mapChapter(PREDICT_CHAPTER).chapter.title,
    agentDirect: quoted(upstream(PREDICT_CHAPTER, false)),
    agentAll: String(upstream(PREDICT_CHAPTER, true).length),
    agentFar: chapterRef(far),
    first: `「${FIRST.chapter.title}」`,
    afterFirst: String(AFTER_FIRST.length),
    reachFirst: String(REACH_FIRST),
    levelDrop: `第一阶段最后一节《${drop.before.lesson.title}》标「${drop.before.lesson.level}」，第二阶段第一节《${drop.after.lesson.title}》又标「${drop.after.lesson.level}」`,
  }
  return cache
}

export function MapNum({ k }: { k: string }) {
  const v = mapNumbers()[k]
  if (v === undefined) throw new Error(`<MapNum k="${k}">: no such number`)
  return <span className="tabular">{v}</span>
}
