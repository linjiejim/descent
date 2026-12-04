/** The `// #region <name>` markers the code view reads: balanced, not nested, unique, short. */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const ENGINE = path.resolve(import.meta.dirname, "..")

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return e.name.startsWith("__") ? [] : sourceFiles(p)
    return /\.tsx?$/.test(e.name) ? [p] : []
  })
}

describe("code-view regions", () => {
  it("are balanced, unnested, uniquely named and at most 40 lines", () => {
    const seen = new Map<string, string>()
    for (const file of sourceFiles(ENGINE)) {
      const lines = fs.readFileSync(file, "utf8").split("\n")
      let open: { name: string; line: number } | null = null
      lines.forEach((text, i) => {
        const start = text.match(/^\s*\/\/ #region ([a-z0-9-]+)\s*$/)
        const end = /^\s*\/\/ #endregion\s*$/.test(text)
        const where = `${path.relative(ENGINE, file)}:${i + 1}`
        if (start) {
          expect(open, `${where}: region inside region ${open?.name}`).toBeNull()
          expect(seen.has(start[1]), `${where}: region ${start[1]} also in ${seen.get(start[1])}`).toBe(false)
          seen.set(start[1], where)
          open = { name: start[1], line: i }
        } else if (end) {
          expect(open, `${where}: #endregion without #region`).not.toBeNull()
          expect(i - open!.line - 1, `region ${open!.name} is long`).toBeLessThanOrEqual(40)
          open = null
        } else {
          expect(text.includes("#region") || text.includes("#endregion"), `${where}: malformed marker`).toBe(false)
        }
      })
      expect(open, `${file}: region left open`).toBeNull()
    }
    expect(seen.size).toBeGreaterThanOrEqual(20)
  })
})
