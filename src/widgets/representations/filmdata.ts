import { FILM_DATA } from "./film-data"
import { f2 } from "./format"

/*
 * What the film draws from the training run: the 16 characters of its similarity grid, their vectors at five points in
 * training (stored like the page's: length 1, 8 bits, value = q × scale, scaled to length 1 again when decoded), and the cosine similarity between every two.
 * The experiments' own functions (charvec.ts) work on the whole table; this is the same arithmetic on 16 rows.
 */

export const GRID_GROUPS: readonly string[] = FILM_DATA.grid
export const GRID_CHARS: readonly string[] = Array.from(GRID_GROUPS.join(""))
export const SNAPSHOT_EPOCHS: readonly number[] = FILM_DATA.snapshots.map((s) => s.epoch)

function bytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** The grid characters' vectors at snapshot s: 16 rows of `dim` numbers, each of length 1. */
export function gridVectors(s: number): number[][] {
  const snap = FILM_DATA.snapshots[s]
  const q = new Int8Array(bytes(snap.q).buffer)
  const sb = bytes(snap.scale)
  const scale = new Float32Array(sb.buffer.slice(sb.byteOffset, sb.byteOffset + sb.byteLength))
  const D = FILM_DATA.dim
  return GRID_CHARS.map((_, i) => {
    const r = Array.from({ length: D }, (_, k) => q[i * D + k] * scale[i])
    const n = Math.sqrt(r.reduce((s, x) => s + x * x, 0)) || 1
    return r.map((x) => x / n)
  })
}

const cache = new Map<number, number[][]>()

/** Cosine similarity between every two grid characters at snapshot s (rows and columns in GRID_CHARS order). */
export function gridCos(s: number): number[][] {
  const hit = cache.get(s)
  if (hit) return hit
  const v = gridVectors(s)
  const out = v.map((a) => v.map((b) => a.reduce((sum, x, k) => sum + x * b[k], 0)))
  cache.set(s, out)
  return out
}

export const gridIndex = (ch: string) => {
  const i = GRID_CHARS.indexOf(ch)
  if (i < 0) throw new Error(`film grid has no character ${ch}`)
  return i
}

/** The mean cosine between different characters of one group, and between characters of different groups. */
export function blockMeans(s: number): { within: number; across: number } {
  const c = gridCos(s)
  let w = 0
  let nw = 0
  let a = 0
  let na = 0
  for (let i = 0; i < c.length; i++)
    for (let j = 0; j < c.length; j++) {
      if (i === j) continue
      if (Math.floor(i / 4) === Math.floor(j / 4)) (w += c[i][j]), nw++
      else (a += c[i][j]), na++
    }
  return { within: w / nw, across: a / na }
}

/** The first `n` numbers of a character's vector at snapshot s, as the film prints them (two decimals). */
export function vectorHead(ch: string, s: number, n: number): string[] {
  return gridVectors(s)[gridIndex(ch)].slice(0, n).map(f2)
}
