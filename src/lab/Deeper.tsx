import type * as React from "react"
import { ChevronRight } from "lucide-react"

/*
 * 细究: the part of a lesson for the reader who wants the derivation, the strict statement or the caveats in
 * full. Closed until asked for. The film and the experiments carry the lesson; what a first read can do without
 * goes in here, so the page stays short and nothing true is thrown away.
 *
 * Its text does not count towards the lesson's length (src/tests/lessons.test.tsx), and what it holds is
 * checked against the fact sheet like any other paragraph.
 */
export function Deeper({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <details data-deeper="" className="group my-5 rounded-lg border px-4 py-1 text-body">
      <summary className="flex min-h-(--control-md) cursor-pointer list-none items-center gap-1.5 text-small font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="size-4 shrink-0 transition-transform duration-(--duration-fast) group-open:rotate-90" />
        <span>细究：{title}</span>
      </summary>
      <div className="pb-2 [&>:first-child]:mt-1 [&>:last-child]:mb-1">{children}</div>
    </details>
  )
}
