import { Play } from "lucide-react"
import { defineCurriculum, type Stage } from "jim-learn/kit/config"

export type { Chapter, Level, LessonMeta, LessonRef, Stage } from "jim-learn/kit/config"

/*
 * The whole course in one place: stages → chapters → lessons, in learning
 * order. A lesson's text lives in src/content/<chapter id>/<lesson slug>.mdx;
 * everything the site needs to list, link and search it lives here.
 * A lesson listed here without its .mdx yet shows as「编写中」.
 *
 * Placeholder outline: replaced by the real one.
 * The lookups and paths (LESSONS, findLesson, lessonPath…) are jim-learn/kit's defineCurriculum.
 * vite.config.ts and the kit's scripts load this file in plain Node.
 */

export const STAGES: Stage[] = [
  {
    id: "prologue",
    title: "序章",
    summary: "先动手玩五分钟，再看整门课的地图。",
    chapters: [
      {
        id: "start",
        title: "从这里开始",
        summary: "先玩一个小实验，再看全课怎么走。",
        icon: Play,
        lessons: [
          { slug: "play", title: "先玩五分钟", summary: "不讲原理，先上手玩一个小实验，建立第一印象。", level: "入门", minutes: 5, keywords: ["play", "入门", "体验"] },
          { slug: "map", title: "全课地图", summary: "从梯度下降到 Agent：这门课走哪条路，每一站为什么在那里。", level: "入门", minutes: 5, keywords: ["map", "地图", "大纲"] },
        ],
      },
    ],
  },
]

export const curriculum = defineCurriculum(STAGES)

export const { CHAPTERS, LESSONS, findLesson, findChapter, lessonPath, chapterPath } = curriculum
