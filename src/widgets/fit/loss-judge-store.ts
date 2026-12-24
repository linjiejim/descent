import * as React from "react"
import { SITE } from "@/site/site.config"

/*
 * The reader's record in 「两条线，谁错得少」: how many rounds they picked the line mean squared error picks. Kept in
 * this browser (localStorage "descent:fit/loss:judge"), read and written the way lab/Challenge keeps goals: when
 * storage is blocked or full the record lasts for this visit, and nothing throws.
 */

export const JUDGE_KEY = `${SITE.storageKey}:fit/loss:judge`

export interface JudgeScore {
  same: number
  total: number
}

const NONE: JudgeScore = { same: 0, total: 0 }

let cache: JudgeScore = NONE
let cacheRaw: string | null = null
const listeners = new Set<() => void>()

function read(): JudgeScore {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(JUDGE_KEY)
  } catch {
    return cache
  }
  if (raw === cacheRaw) return cache
  cacheRaw = raw
  try {
    const v = JSON.parse(raw ?? "null") as Partial<JudgeScore> | null
    cache = v && Number.isInteger(v.same) && Number.isInteger(v.total) ? { same: v.same!, total: v.total! } : NONE
  } catch {
    cache = NONE
  }
  return cache
}

function write(next: JudgeScore) {
  const serialized = JSON.stringify(next)
  cache = next
  cacheRaw = serialized
  try {
    localStorage.setItem(JUDGE_KEY, serialized)
  } catch {
    // storage full or blocked: the record lasts for this visit
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === JUDGE_KEY || e.key === null) cb()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", onStorage)
  }
}

export function countRound(same: boolean) {
  const cur = read()
  write({ same: cur.same + (same ? 1 : 0), total: cur.total + 1 })
}

export const clearScore = () => write(NONE)

export const useJudgeScore = () => React.useSyncExternalStore(subscribe, read, read)
