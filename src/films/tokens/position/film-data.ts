/* What the 位置 film computes: the toy attention of chapter 1 (示意 vectors) and the RoPE numbers of chapter 4. */
import { attentionHead, type Mat, type Vec } from "@/engine"
import { K, Q, dotAt } from "@/widgets/tokens/PositionRopeLab"

/** Two numbers per character, made up so the arithmetic is visible; the screen says 示意. */
export const TOY: Record<string, Vec> = { 人: [1, 0.2], 咬: [0.2, 1], 狗: [0.9, 0.8] }
const W: Mat = [
  [1, 0],
  [0, 1],
]

/** The last position's attention over all the characters (it sees them all, so no mask is involved). */
export function lastOf(chars: string[]) {
  const r = attentionHead(
    chars.map((c) => TOY[c]),
    W,
    W,
    W,
  )
  return { weights: r.weights, out: r.out }
}

export const BEFORE = ["人", "咬", "狗"]
export const AFTER = ["咬", "人", "狗"]
export const TOY_BEFORE = lastOf(BEFORE)
export const TOY_AFTER = lastOf(AFTER)

export const ROPE = { q: Q, k: K, deg: 30, at: [1, 3] as const, moved: [6, 8] as const }
export const ROPE_DOT = dotAt(ROPE.at[0], ROPE.at[1], ROPE.deg)
export const ROPE_MOVED = dotAt(ROPE.moved[0], ROPE.moved[1], ROPE.deg)
