import { Link } from "react-router"
import { BrandMark, ChapterCards, SidebarToggle, StartButton, useCourse, useKitText, useLocalePath } from "jim-learn/kit"
import { COURSES } from "jim-learn/courses"
import { Poem } from "./home/Poem"

/**
 * This course's own home page, not the kit's: one line, one button, a small model to play with, then a card per chapter.
 * It is a wide page (Shell.tsx), so the sidebar with search, account and appearance is folded behind the button at
 * the top left.
 */
export function HomePage() {
  const course = useCourse()
  const progress = course.progress.useProgress()
  const to = useLocalePath()
  const t = useKitText()
  const { LESSONS } = course.curriculum
  const hours = Math.round(LESSONS.reduce((sum, l) => sum + l.lesson.minutes, 0) / 60)
  const others = COURSES.filter((c) => c.id !== course.site.accountApp && c.status === "live")

  return (
    <div className="min-h-full">
      <header className="flex h-14 items-center gap-2 px-3 sm:px-5">
        <SidebarToggle />
        <span className="flex items-center gap-2 text-body font-semibold">
          <BrandMark className="size-5" />
          {course.site.name}
        </span>
        <Link to={to("/glossary")} className="ml-auto rounded-md px-2 py-1 text-body text-muted-foreground transition-colors duration-(--duration-fast) hover:text-foreground">
          {t.nav.glossary}
        </Link>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-8">
        <section className="pt-6 text-center sm:pt-10">
          <h1 className="text-display font-semibold sm:text-hero">
            {/* on a phone it breaks at the comma */}
            <span className="inline-block">亲手训练一个小语言模型，</span>
            <span className="inline-block">再把它拆开看</span>
          </h1>
          <p className="mt-3 text-reading text-muted-foreground">从梯度下降开始，一路讲到大模型和 Agent。</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <StartButton />
            {progress.started && (
              <p className="tabular text-small text-muted-foreground">
                {t.home.progressCount(progress.count, LESSONS.length)}
              </p>
            )}
          </div>
        </section>

        <section aria-label="玩一下" className="pt-8 sm:pt-10">
          <Poem />
        </section>

        <section aria-labelledby="contents" className="pb-24 pt-20 sm:pt-28">
          <h2 id="contents" className="text-title font-semibold">
            目录
            <span className="tabular ml-2 text-body font-normal text-muted-foreground">
              {LESSONS.length} 节，约 {hours} 小时
            </span>
          </h2>
          <ChapterCards className="mt-5" />
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-5 gap-y-2 px-4 pb-10 text-small text-muted-foreground sm:px-8">
        <span>同系列的课</span>
        {others.map((c) => (
          <a key={c.id} href={c.url} className="underline decoration-input underline-offset-4 transition-colors duration-(--duration-fast) hover:text-foreground hover:decoration-foreground">
            {c.name}，{c.subtitle}
          </a>
        ))}
      </footer>
    </div>
  )
}
