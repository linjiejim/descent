/*
 * Code excerpts come from the real source, not a copy: the engine marks the lines a lesson shows with
 *
 *   // #region step
 *   …
 *   // #endregion
 *
 * and a widget imports the file with Vite's `?raw` and cuts the region out. Regions can nest; the inner markers
 * are left out of the excerpt. `#endregion` may repeat the name (`// #endregion step`), as editors write it.
 */

export interface CodeRegion {
  /** The excerpt's lines, dedented by their common indent. */
  lines: string[]
  /** For each line, its line number in the whole file (1-based). */
  fileLines: number[]
}

const START = /^\s*\/\/\s*#region\s+(\S+)/
const END = /^\s*\/\/\s*#endregion\b/

/** Every region name in a file, in order. */
export function listRegions(source: string): string[] {
  return source.split(/\r?\n/).flatMap((l) => l.match(START)?.[1] ?? [])
}

/** Cut region `name` out of `source`. Throws when it is missing, appears twice or is never closed. */
export function extractRegion(source: string, name: string): CodeRegion {
  const all = source.split(/\r?\n/)
  const starts = all.flatMap((l, i) => (l.match(START)?.[1] === name ? [i] : []))
  if (starts.length === 0) throw new Error(`no region "${name}" (found: ${listRegions(source).join(", ") || "none"})`)
  if (starts.length > 1) throw new Error(`region "${name}" appears ${starts.length} times`)
  const lines: string[] = []
  const fileLines: number[] = []
  let depth = 0
  let closed = false
  for (let i = starts[0] + 1; i < all.length; i++) {
    const line = all[i]
    if (START.test(line)) {
      depth++
      continue
    }
    if (END.test(line)) {
      if (depth === 0) {
        closed = true
        break
      }
      depth--
      continue
    }
    lines.push(line)
    fileLines.push(i + 1)
  }
  if (!closed) throw new Error(`region "${name}" is never closed with // #endregion`)
  // drop blank lines at either end, then the common indent
  while (lines.length && !lines[0].trim()) (lines.shift(), fileLines.shift())
  while (lines.length && !lines[lines.length - 1].trim()) (lines.pop(), fileLines.pop())
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^[ \t]*/)![0].length))
  return { lines: lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0).trimEnd()), fileLines }
}
