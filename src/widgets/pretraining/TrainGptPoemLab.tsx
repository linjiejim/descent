import * as React from "react"
import { GPTTrainer, type CharTokenizer } from "@/engine"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabStage, Source, prefersReducedMotion, useMyModel } from "@/lab"
import { MODEL, OPENINGS, TRAIN } from "./train-gpt-core.ts"
import { unpackModel } from "./train-gpt-pack.ts"
import { MAX_OPENING, MAX_WRITTEN, poemLines, poemTokens, readOpening } from "./train-gpt-poem.ts"
import { loadCorpus, loadModel, useLoaded, useTrained, type SavedGPT, type WriterModel } from "./train-gpt-store.ts"

/*
 * 「用你的模型写一首」, the end of the lesson: the reader gives an opening, the model they trained tries to write two couplets,
 * beside what the same model wrote from the same opening at step 0. The model is, in this order: the one just
 * trained on this page (the picked stop if it passes), the saved one, the recorded one.
 */

/** Milliseconds between two characters while it writes. */
const TICK = 60

interface Side {
  text: string
  ended: boolean
}
interface Written {
  opening: string
  seed: number
  step: number
  label: string
  before: Side
  after: Side
  writing: boolean
}

export function TrainGptPoemLab() {
  const corpus = useLoaded(loadCorpus)
  const trained = useTrained()
  const saved = useMyModel().saves.gpt?.state as SavedGPT | undefined
  const usableSaved = saved?.model ? saved : undefined
  const record = useLoaded(loadModel, !trained && !usableSaved)
  const source: (WriterModel & { label: string }) | null = trained
    ? { ...trained, label: `你刚训的模型，第 ${trained.step} 步` }
    : usableSaved
      ? { step: usableSaved.step, seed: usableSaved.seed ?? 1, model: usableSaved.model, label: `你存下的模型，第 ${usableSaved.step} 步` }
      : record.data
        ? { ...record.data, label: `记录里的模型，第 ${record.data.step} 步（不是你训的）` }
        : null

  const [raw, setRaw] = React.useState<string>(OPENINGS[0])
  const [composing, setComposing] = React.useState(false)
  const [asked, setAsked] = React.useState(false)
  const [written, setWritten] = React.useState<Written | null>(null)
  const count = React.useRef(0)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  React.useEffect(() => stop, [])

  const tok = React.useMemo<CharTokenizer | null>(() => (corpus.data ? new GPTTrainer({ text: corpus.data, seed: 1, model: MODEL, train: TRAIN }).tokenizer : null), [corpus.data])
  const opening = tok ? readOpening(tok, raw) : null
  const problem = opening?.problem && !composing && (raw.trim() || asked) ? opening.problem : null

  const write = () => {
    setAsked(true)
    if (!tok || !source || !corpus.data || !opening || opening.problem) return
    stop()
    count.current += 1
    const seed = count.current
    // the same training seed gives the very model this one started as
    const before = poemTokens(new GPTTrainer({ text: corpus.data, seed: source.seed, model: MODEL, train: TRAIN }).model, tok, opening.text, seed)
    const after = poemTokens(unpackModel(source.model), tok, opening.text, seed)
    let w: Written = { opening: opening.text, seed, step: source.step, label: source.label, before: { text: opening.text, ended: false }, after: { text: opening.text, ended: false }, writing: true }
    const sides = [
      { key: "before" as const, gen: before, done: false },
      { key: "after" as const, gen: after, done: false },
    ]
    const still = prefersReducedMotion()
    const tick = () => {
      for (const side of sides) {
        if (side.done) continue
        const next = side.gen.next()
        side.done = !!next.done
        w = { ...w, [side.key]: next.done ? { ...w[side.key], ended: next.value } : { ...w[side.key], text: w[side.key].text + next.value } }
      }
      w = { ...w, writing: sides.some((s) => !s.done) }
      if (!still || !w.writing) setWritten(w)
      if (w.writing) timer.current = setTimeout(tick, still ? 0 : TICK)
    }
    tick()
  }

  const chars = tok?.chars.filter((c) => c !== "\n" && c !== "，" && c !== "。") ?? []
  const failed = corpus.error || (!source && record.error)

  return (
    <Lab
      title="用你的模型写一首"
      hint={`给它开个头，让它试写两联。写到第二次换行就停，最多续写 ${MAX_WRITTEN} 个 token。旁边是同一个模型训练前写的。`}
      actions={<Source kind="live" detail={`在你的浏览器里现场写：每次算出下一个 token 的概率，按概率抽一个，接上再算。没有挑选，也没有修改。过关模型的权重按 8 位整数压缩保存。你还没有自己的模型时，用记录里第 3200 步的权重（种子 1，scripts/data/pretraining/train-gpt-run.ts）。`} />}
    >
      <LabControls>
        <ControlField label={`开头（1 到 ${MAX_OPENING} 个字）`} className="col-span-full">
          <form
            className="flex w-full flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!composing) write()
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Input aria-label="开头" className="w-40" value={raw} onChange={(e) => setRaw(e.target.value)} onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)} />
              <Button type="submit" size="sm" variant="primary" disabled={!tok || !source || written?.writing}>
                {written ? "再写一首" : "写一首"}
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {OPENINGS.map((o) => (
                <Button key={o} type="button" size="sm" variant={raw === o ? "secondary" : "ghost"} aria-pressed={raw === o} onClick={() => setRaw(o)}>
                  {o}
                </Button>
              ))}
            </div>
          </form>
          {problem && (
            <p role="alert" className="mt-1 text-small text-foreground">
              {problem}
            </p>
          )}
          {chars.length > 0 && (
            <details className="mt-1 text-caption text-muted-foreground">
              <summary className="cursor-pointer">开头能用哪 {chars.length} 个汉字</summary>
              <p className="m-0 mt-1 break-all leading-relaxed">{chars.join("")}</p>
            </details>
          )}
        </ControlField>
      </LabControls>
      <LabStage>
        <div className="@container">
          {written ? (
            <div className="grid gap-6 py-2 @[34rem]:grid-cols-2">
              <PoemSheet className="order-2 @[34rem]:order-1" title="第 0 步：还没训练" side={written.before} opening={written.opening} writing={written.writing} muted />
              <PoemSheet className="order-1 @[34rem]:order-2" title={written.label} side={written.after} opening={written.opening} writing={written.writing} />
            </div>
          ) : (
            <p className="m-0 py-10 text-center text-body text-muted-foreground">{failed ? "载入失败" : source ? `用的是${source.label}。按「写一首」。` : "载入中…"}</p>
          )}
        </div>
      </LabStage>
      {written && (
        <LabNote>
          这是第 {written.seed} 次试写。两边的开头和随机种子相同，只有模型不同；再写一首会换随机种子。
          {source && source.label !== written.label && `再写一首用的是${source.label}。`}
        </LabNote>
      )}
    </Lab>
  )
}

function PoemSheet({ title, side, opening, writing, muted, className }: { title: string; side: Side; opening: string; writing: boolean; muted?: boolean; className: string }) {
  let at = 0
  return (
    <figure className={`m-0 flex min-w-0 flex-col items-center gap-4 rounded-lg border px-3 py-6 ${className}`} data-poem={muted ? "before" : "after"}>
      <figcaption className="text-center text-caption text-muted-foreground">{title}</figcaption>
      <div className={`flex w-full flex-col items-center gap-5 text-center leading-loose ${muted ? "text-body text-muted-foreground" : "text-title-lg tracking-wider text-foreground"}`}>
        {poemLines(side.text).map((couplet, i) => (
          <p key={i} className="m-0 flex w-full flex-col">
            {couplet.map((line, j) => {
              const mine = at === 0 ? opening.length : 0
              at++
              return (
                <span key={j} className="break-all">
                  {mine > 0 && <span className="underline decoration-2 underline-offset-8">{line.slice(0, mine)}</span>}
                  {line.slice(mine)}
                </span>
              )
            })}
          </p>
        ))}
      </div>
      {!writing && !side.ended && <p className="m-0 text-center text-caption text-muted-foreground">写了 {MAX_WRITTEN} 个 token 还没换两次行，停在这里。</p>}
    </figure>
  )
}
