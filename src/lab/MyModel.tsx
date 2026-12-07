import * as React from "react"
import { Check, Circle, Sprout } from "lucide-react"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { SITE } from "@/site/site.config"

/*
 * 「我的模型」: the model the reader raises through the course, one stage per lesson marked 养 in docs/OUTLINE.md:
 * a line (1.1) → a classifier (1.2) → a small network (2.2) → a Transformer (3.3) → a small GPT trained by hand
 * (4.1) → that GPT fine-tuned once (4.4). Each lesson's experiment decides when its model is good enough to keep;
 * the reader saves it, and it stays in this browser (localStorage "descent:my-model"), so a later lesson can show
 * where the reader's model came from, and may start from the numbers kept.
 *
 *   const my = useMyModel()
 *   <MyModelCard stage="line" ready={loss < 0.2} summary={`w = ${fmt(w)}，b = ${fmt(b)}；验证损失 ${fmt(val)}`}
 *     state={{ w, b }} need="验证损失降到 0.2 以下才能存" />
 *   my.saves.line?.state   // in a later lesson
 */

export const MY_MODEL_STAGES = [
  { id: "line", title: "一条线", lesson: "fit/sgd" },
  { id: "classifier", title: "分类器", lesson: "generalize/train-val-test" },
  { id: "mlp", title: "小网络", lesson: "training/debugging" },
  { id: "transformer", title: "Transformer", lesson: "transformer/efficient-attention" },
  { id: "gpt", title: "小 GPT", lesson: "pretraining/train-gpt" },
  { id: "sft", title: "微调一次", lesson: "post-training/sft" },
] as const

export type MyModelStage = (typeof MY_MODEL_STAGES)[number]["id"]

export interface MyModelSave {
  stage: MyModelStage
  /** What the page shows about it, in words and numbers: 「w = 2.03，b = 0.48；验证损失 0.12」. */
  summary: string
  /** What a later lesson may start from: a small model's numbers. Keep it small (tens of KB at most). */
  state?: unknown
  /** When it was saved, ms since 1970. */
  savedAt: number
}

export const MY_MODEL_KEY = `${SITE.storageKey}:my-model`

type Saves = Partial<Record<MyModelStage, MyModelSave>>

let cache: Saves | null = null
let cacheRaw: string | null = null
const listeners = new Set<() => void>()

function read(): Saves {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(MY_MODEL_KEY)
  } catch {
    return cache ?? {}
  }
  if (cache && raw === cacheRaw) return cache
  cacheRaw = raw
  try {
    const parsed: unknown = JSON.parse(raw ?? "{}")
    cache = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Saves) : {}
  } catch {
    cache = {}
  }
  return cache
}

function write(next: Saves) {
  const serialized = JSON.stringify(next)
  cache = next
  cacheRaw = serialized
  try {
    localStorage.setItem(MY_MODEL_KEY, serialized)
  } catch {
    // storage full or blocked: the model lasts for this visit
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === MY_MODEL_KEY || e.key === null) {
      cache = null
      cb()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", onStorage)
  }
}

const EMPTY: Saves = {}

/** Every stage the reader has saved, and how to save or forget one. */
export function useMyModel() {
  const saves = React.useSyncExternalStore(subscribe, read, () => EMPTY)
  const save = React.useCallback((s: Omit<MyModelSave, "savedAt">) => write({ ...read(), [s.stage]: { ...s, savedAt: Date.now() } }), [])
  const clear = React.useCallback((stage: MyModelStage) => {
    const next = { ...read() }
    delete next[stage]
    write(next)
  }, [])
  return { saves, save, clear }
}

/**
 * The card a 养 lesson puts after its experiment: the six stages with the ones saved checked, this stage's
 * save button (live only when `ready`), and what was saved. Saving again replaces this stage's model.
 */
export function MyModelCard({ stage, ready, summary, state, need }: { stage: MyModelStage; ready: boolean; summary: string; state?: unknown; need?: string }) {
  const { saves, save } = useMyModel()
  const mine = saves[stage]
  const here = MY_MODEL_STAGES.findIndex((s) => s.id === stage)
  return (
    <section aria-label="我的模型" data-my-model={stage} className="my-6 flex flex-col gap-3 rounded-lg border px-4 py-3">
      <div className="flex items-center gap-2 text-small font-medium text-foreground">
        <Sprout className="size-4" aria-hidden />
        我的模型
        <span className="text-caption font-normal text-muted-foreground">
          第 {here + 1} 站，共 {MY_MODEL_STAGES.length} 站
        </span>
      </div>
      <ol className="flex flex-wrap gap-x-3 gap-y-1 text-caption">
        {MY_MODEL_STAGES.map((s, i) => (
          <li key={s.id} aria-current={i === here ? "step" : undefined} className={cn("flex items-center gap-1", i === here ? "font-medium text-foreground" : "text-muted-foreground")}>
            {saves[s.id] ? <Check className="size-3" aria-label="已存" /> : <Circle className="size-3" aria-hidden />}
            {s.title}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant={mine ? "secondary" : "primary"} disabled={!ready} onClick={() => save({ stage, summary, state })}>
          {mine ? "用现在这个替换" : "存为我的模型"}
        </Button>
        <span className="tabular text-small text-muted-foreground">{ready ? summary : (need ?? "还没到能存的时候")}</span>
      </div>
      {mine && (
        <p className="tabular text-small text-foreground" data-my-model-saved>
          已存：{mine.summary}
        </p>
      )}
    </section>
  )
}
