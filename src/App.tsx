import * as React from "react"
import { Route, Routes } from "react-router"
import { ChapterPage, GlossaryPage, LessonPage, NotFoundPage } from "jim-learn/kit"
import { HomePage } from "@/site/HomePage"
import { SITE } from "@/site/site.config"
import { Shell } from "@/site/Shell"

/** The site's pages: at the root in Chinese, and under /en in English once English is published (in development already). */
function pages() {
  return [
    <Route key="home" index element={<HomePage />} />,
    <Route key="chapter" path="learn/:chapterId" element={<ChapterPage />} />,
    <Route key="lesson" path="learn/:chapterId/:lessonSlug" element={<LessonPage />} />,
    <Route key="glossary" path="glossary" element={<GlossaryPage />} />,
    <Route key="missing" path="*" element={<NotFoundPage />} />,
  ]
}

/** /dev/lab: the course's lab frames on one page. Development only; the import is dropped from the build. */
const LabDemo = import.meta.env.DEV ? React.lazy(() => import("@/dev/LabDemo")) : null
/** /dev/film/<chapter>/<lesson>: a film's frames side by side, for `npm run films frames`. Development only. */
const FilmSheet = import.meta.env.DEV ? React.lazy(() => import("@/dev/FilmSheet")) : null

export function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        {/* not published yet: on the live site /en/… falls through to the Chinese 404 instead of a half-English page */}
        {(import.meta.env.DEV || SITE.published.en) && <Route path="en">{pages()}</Route>}
        {LabDemo && (
          <Route
            path="dev/lab"
            element={
              <React.Suspense>
                <LabDemo />
              </React.Suspense>
            }
          />
        )}
        {FilmSheet && (
          <Route
            path="dev/film/:chapter/:slug"
            element={
              <React.Suspense>
                <FilmSheet />
              </React.Suspense>
            }
          />
        )}
        {pages()}
      </Route>
    </Routes>
  )
}
