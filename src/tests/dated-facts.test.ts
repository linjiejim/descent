/**
 * src/site/dated-facts.ts: every entry has a value, an https source and a past YYYY-MM; every <Dated id> in the
 * lessons is registered. Also the date arithmetic behind `npm run facts:stale`.
 */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { DATED_FACTS, checkFact, formatAsOf, monthsSince, staleFacts } from "@/site/dated-facts"

const root = path.resolve(import.meta.dirname, "../..")

function mdxFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? mdxFiles(path.join(dir, d.name)) : d.name.endsWith(".mdx") ? [path.join(dir, d.name)] : []))
}

describe("dated facts", () => {
  it("every entry has a value, a source and the month it was checked", () => {
    expect(Object.entries(DATED_FACTS).flatMap(([id, f]) => checkFact(id, f))).toEqual([])
  })

  it("every <Dated id> in the lessons is registered", () => {
    const missing = mdxFiles(path.join(root, "src/content")).flatMap((file) =>
      [...fs.readFileSync(file, "utf8").matchAll(/<Dated\s+id=["']([^"']+)["']/g)]
        .filter((m) => !(m[1] in DATED_FACTS))
        .map((m) => `${path.relative(root, file)}: ${m[1]}`),
    )
    expect(missing).toEqual([])
  })

  it("catches bad entries", () => {
    const today = new Date(2026, 11, 5)
    expect(checkFact("ok-id", { value: "1", asOf: "2026-12", source: "https://a.b/c" }, today)).toEqual([])
    expect(checkFact("Bad Id", { value: " ", asOf: "2027-01", source: "http://a.b" }, today)).toEqual([
      "Bad Id: ids are lowercase words joined by -",
      "Bad Id: no value",
      "Bad Id: the source must be an https:// link",
      "Bad Id: asOf 2027-01 is in the future",
    ])
    expect(checkFact("x", { value: "1", asOf: "2026-13", source: "https://a.b" }, today)).toEqual(["x: asOf must be YYYY-MM"])
  })

  it("finds the entries not checked for too long, oldest first", () => {
    const today = new Date(2026, 11, 5)
    expect(monthsSince("2026-06", today)).toBe(6)
    expect(monthsSince("2025-12", today)).toBe(12)
    const facts = {
      a: { value: "1", asOf: "2026-06", source: "https://a" },
      b: { value: "2", asOf: "2025-01", source: "https://b" },
      c: { value: "3", asOf: "2026-05", source: "https://c" },
    }
    expect(staleFacts(facts, 6, today).map((f) => [f.id, f.age])).toEqual([
      ["b", 23],
      ["c", 7],
    ])
    expect(formatAsOf("2026-03")).toBe("2026 年 3 月")
  })
})
