/*
 * One set of formatters for the 「什么时候不需要深度学习」 lab, the film and the lesson's text, so a score reads the
 * same everywhere.
 */
import { fixed } from "@/lab"
import type { CaseDef } from "./which-model"

/** An average error: two decimals (1.14). */
export const fErr = (v: number) => fixed(v, 2)
/** An accuracy in %: one decimal (86.1%). */
export const fAcc = (v: number) => `${fixed(v, 1)}%`
/** A held-out score with its unit, the way the lab writes it: 「1.14 元」「86.1%」. */
export const fScore = (def: CaseDef, v: number) => (def.metric === "mae" ? `${fErr(v)} ${def.unit}` : fAcc(v))
/** A share of rows in %, no decimals (the film's renewal rates). */
export const fPct = (v: number) => `${Math.round(v * 100)}%`
