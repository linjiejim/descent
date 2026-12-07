import * as React from "react"
import { RADII, Training, cachedModel, storeModel, type Model, type SplitMode } from "./tvt"

/*
 * Training the lesson's fourteen models (two splits × seven radii) in the browser without freezing the page: one
 * queue, worked a few milliseconds at a time between frames, the model the reader is looking at first. A model
 * trained here is the same, number for number, as trainModel() makes in one go (same steps, same order).
 */

const SLICE_MS = 10

const queue: { mode: SplitMode; radius: number }[] = []
let current: Training | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let version = 0
const listeners = new Set<() => void>()

function emit() {
  version++
  listeners.forEach((l) => l())
}

function work() {
  timer = null
  const until = performance.now() + SLICE_MS
  while (performance.now() < until) {
    if (!current) {
      const next = queue.shift()
      if (!next) return
      if (cachedModel(next.mode, next.radius)) continue
      current = new Training(next.mode, next.radius)
    }
    if (current.step(5)) {
      storeModel(current.model())
      current = null
      emit()
    }
  }
  if (current || queue.length) timer = setTimeout(work, 0)
}

/** Ask for a model; `first` puts it at the front of the queue. */
export function request(mode: SplitMode, radius: number, first = false) {
  if (cachedModel(mode, radius) || (current && current.mode === mode && current.radius === radius)) return
  const i = queue.findIndex((q) => q.mode === mode && q.radius === radius)
  if (i >= 0) {
    if (!first) return
    queue.splice(i, 1)
  }
  if (first) queue.unshift({ mode, radius })
  else queue.push({ mode, radius })
  if (!timer) timer = setTimeout(work, 0)
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** Re-render whenever another model finishes; returns a lookup of the trained ones. */
export function useModels(wanted: { mode: SplitMode; radius: number }[]): (mode: SplitMode, radius: number) => Model | undefined {
  React.useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  )
  const key = wanted.map((w) => `${w.mode}:${w.radius}`).join(",")
  React.useEffect(() => {
    wanted.forEach((w, i) => request(w.mode, w.radius, i === 0))
    // the key carries the list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return cachedModel
}

/** Every radius of both splits, the given one first. */
export function everything(mode: SplitMode, radius: number) {
  const other: SplitMode = mode === "row" ? "item" : "row"
  return [{ mode, radius }, ...RADII.filter((r) => r !== radius).map((r) => ({ mode, radius: r })), ...RADII.map((r) => ({ mode: other, radius: r }))]
}
