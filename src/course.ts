import type * as React from "react"
import { defineCourse, type ChapterArt } from "jim-learn/kit"
import { curriculum } from "@/curriculum/curriculum"
import { DEFAULT_SIGNAL, SERIES_COLORS } from "@/lab/colors"
import { Dated } from "@/lab/Dated"
import { Deeper } from "@/lab/Deeper"
import { Guess, Predict } from "@/lab/Guess"
import { Recall } from "@/lab/Recall"
import { Source } from "@/lab/Source"
import { GLOSSARY } from "@/site/glossary-data"
import { seo } from "@/site/seo"
import { SITE } from "@/site/site.config"
import { TEXT } from "@/site/text"

type Modules = Record<string, () => Promise<{ default: React.ComponentType }>>

/*
 * Descent as jim-learn/kit sees it: config, curriculum, where the lessons are, words, colours, and the
 * MDX components this course adds (<Guess>, <Predict>, <Recall>, <Dated>, <Deeper>, <Source>). main.tsx mounts it with <CourseProvider>.
 */
export const course = defineCourse({
  site: SITE,
  curriculum,
  seo,
  text: TEXT,
  glossary: GLOSSARY,
  content: import.meta.glob("/src/content/*/*.mdx") as Modules,
  // the narrated film at the top of a lesson: src/films/<chapter>/<lesson>/Film.tsx (docs/AUTHORING.md → 开篇讲解片)
  films: import.meta.glob("/src/films/*/*/Film.tsx") as Modules,
  art: import.meta.glob<{ default: ChapterArt }>("/src/art/*.tsx"),
  // without VITE_ACCOUNT_BASE sign-in is off and the site is local-only, in development too (`npm run dev:account` sets it)
  accountBase: import.meta.env.VITE_ACCOUNT_BASE,
  accountApp: import.meta.env.VITE_ACCOUNT_APP,
  colors: { series: SERIES_COLORS, signal: DEFAULT_SIGNAL },
  mdx: { Guess, Predict, Recall, Dated, Deeper, Source },
  // English isn't published yet: its pages show only in development
  preview: import.meta.env.DEV,
})
