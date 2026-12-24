import { Shell as CourseShell } from "jim-learn/kit"

/**
 * The kit's shell. The home page is a page of its own (HomePage.tsx): it takes the whole width with the sidebar
 * folded away, and has its own top bar with the button that brings it back.
 */
const wide = (path: string) => (path === "/" ? { topBar: false } : false)

export function Shell() {
  return <CourseShell wide={wide} />
}
