/*
 * What each URL is called, for the browser tab, search results and share cards: jim-learn/kit's createSeo
 * over this course's curriculum, plus its own pages (术语表). The build (vite.config.ts) writes one HTML
 * file per page from it; `npx jim-learn-og cards` draws each page's card.
 *
 * vite.config.ts and the kit's scripts load this file in plain Node, so it and what it imports use relative
 * paths, not the "@/" alias.
 */
import { BookA } from "lucide-react"
import { createSeo } from "jim-learn/kit/config"
import { curriculum } from "../curriculum/curriculum.ts"
import { SITE } from "./site.config.ts"
import { TEXT } from "./text.ts"

export { SITE }

const GLOSSARY = "AI 原理课程里出现的名词和缩写，每个一两句话，附讲它的那一课。"

export const seo = createSeo({
  site: SITE,
  curriculum,
  text: TEXT,
  // Chinese only for now: the English pages (unpublished) show the same words
  pages: ({ at, site, t }) => [
    { path: at("/glossary"), title: `${t.seo.glossary} · ${site.name}`, description: GLOSSARY, card: { kicker: t.seo.reference, title: t.seo.glossary, summary: GLOSSARY } },
  ],
})

/** The faint picture on a share card for pages outside the curriculum (chapters and lessons use their chapter's icon). */
export const OG_ICONS = { "/glossary": BookA }

export const { SITE_PAGES, pageMeta, pageHtml, sitemapXml, notFoundTitle, ogImagePath } = seo
export const NOT_FOUND_TITLE = notFoundTitle()
