import { FilmSheet as Sheet } from "jim-learn/kit/films"

/** Development only: one film's frames on a contact sheet (jim-learn/kit's FilmSheet with this course's films). */
export default function FilmSheet() {
  return <Sheet films={import.meta.glob("/src/films/*/*/Film.tsx")} />
}
