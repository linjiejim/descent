import { LESSONS, type LessonRef } from "@/curriculum/curriculum"
import { mapChapter, type MapChapter } from "./map"

/*
 * 「只想把 AI 用好」: a suggested way through 36 of the lessons for a reader who won't study how models are trained.
 * Not an elective track: the other lessons stay the course, and nothing here changes their order or progress.
 *
 * Which chapters and in what order is hand-picked; titles, counts and minutes are the catalogue's. 评测 comes last
 * although 7.4 and 7.5 use it on the map: those chapters don't lean on its text, and this way the first five after
 * the prologue are neighbours in the course, so every lesson's own 「下一节」 leads along the route.
 */
export const SHORT_ROUTE_IDS = ["start", "context", "retrieval", "agent", "agent-systems", "ship", "evals"] as const

/** What each chapter gives a reader who came to use models, in one line. */
export const SHORT_ROUTE_WHY: Record<(typeof SHORT_ROUTE_IDS)[number], string> = {
  start: "先玩一个小模型，知道它一步只接一个字",
  context: "给模型看什么、放多少，提示怎么写",
  retrieval: "让它先查资料再答，查错了怎么找",
  agent: "让它用工具，把一件事一步步做完",
  "agent-systems": "多个 Agent、长任务，和会出的事",
  ship: "防注入、算成本，审它交出来的东西",
  evals: "怎么量好不好，分数差多少才算数",
}

export const SHORT_ROUTE: MapChapter[] = SHORT_ROUTE_IDS.map(mapChapter)
/** The route's lessons in the order it walks them. */
export const SHORT_ROUTE_LESSONS: LessonRef[] = SHORT_ROUTE.flatMap((c) => c.lessons)
export const SHORT_ROUTE_MINUTES = SHORT_ROUTE_LESSONS.reduce((s, l) => s + l.lesson.minutes, 0)

/** Where the lesson's own 「下一节」 leaves the route: the reader comes back to the map there. */
export const SHORT_ROUTE_JUMPS = SHORT_ROUTE_LESSONS.slice(0, -1).filter((l, i) => LESSONS[l.index + 1]?.key !== SHORT_ROUTE_LESSONS[i + 1].key)
