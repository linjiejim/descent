/** The words on the home page's chapter cards: a summary of two lines, a few terms that drift, a cover that exists. */
import { expect, it } from "vitest"
import { checkChapters } from "jim-learn/kit/testing"
import { curriculum } from "@/curriculum/curriculum"

it("gives every chapter the words its card needs", () => {
  expect(checkChapters(curriculum)).toEqual([])
})
