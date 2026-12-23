import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabStage, Source, ControlField, useMyModel } from "@/lab"
import { PER_SOURCE, WHERE, makeRound, score, type Where } from "./train-gpt-blind.ts"
import { corpusStats } from "./train-gpt-core.ts"
import { loadCorpus, loadLong, loadRun, useLoaded, useMine, type SavedGPT } from "./train-gpt-store.ts"

/*
 * 「哪几句是原诗」(盲): six couplets, two each from the reader's model, the same model trained much longer and
 * 《全唐诗》 lines neither model trained on. The reader marks each, then sees the sources. The reader's couplets come from
 * the model just trained on this page, else the saved one, else the recorded run.
 */

/** The step of the recorded run used when the reader has no model of their own. */
export const STAND_IN_STEP = 800

export function TrainGptBlindLab() {
  const corpus = useLoaded(loadCorpus)
  const long = useLoaded(loadLong)
  const run = useLoaded(loadRun)
  const session = useMine()
  const saved = useMyModel().saves.gpt?.state as SavedGPT | undefined
  const [round, setRound] = React.useState(1)
  const [guesses, setGuesses] = React.useState<(Where | null)[]>([])
  const [shown, setShown] = React.useState(false)

  const stand = run.data?.probes.find((p) => p.step === STAND_IN_STEP)
  const enough = (c?: { couplets: unknown[] } | null) => !!c && c.couplets.length >= PER_SOURCE
  const source = enough(session)
    ? { couplets: session!.couplets, label: `你刚训到第 ${session!.step} 步的模型` }
    : enough(saved)
      ? { couplets: saved!.couplets, label: `你存下的模型（第 ${saved!.step} 步）` }
      : stand
        ? { couplets: stand.couplets, label: `记录里第 ${stand.step} 步的模型` }
        : null
  const short = !!session && !enough(session)
  const held = React.useMemo(() => (corpus.data ? corpusStats(corpus.data).heldLines : []), [corpus.data])
  // Until the first answer the couplets follow the newest source; from then on the round is fixed, so training on
  // while judging does not swap them under the reader.
  const locked = shown || guesses.some(Boolean)
  const key = source ? `${source.label}:${source.couplets.map((c) => c.text).join("")}` : ""
  const deal = React.useRef<{ round: number; key: string; items: ReturnType<typeof makeRound>; label: string } | null>(null)
  const ready = source && long.data && held.length
  if (ready && (deal.current?.round !== round || (!locked && deal.current.key !== key))) deal.current = { round, key, items: makeRound(round, source.couplets, long.data!.couplets, held), label: source.label }
  const items = ready && deal.current ? deal.current.items : []
  const result = shown ? score(items, guesses) : null
  const answered = items.length > 0 && items.every((_, i) => guesses[i])

  const next = () => {
    setRound((r) => r + 1)
    setGuesses([])
    setShown(false)
  }
  const name = (w: Where) => WHERE.find((x) => x.id === w)!.label
  const c = long.data

  return (
    <Lab
      title="哪几句是原诗"
      hint="六联里，两联是小模型写的，两联是训得更久的模型写的，两联是唐诗原句。逐联判断，再交卷。"
      actions={<Source kind="precomputed" detail="唐诗原句是两个模型都没训练过的联句。训得更久的模型（同样大小，训到 12800 步）的联句由 scripts/data/pretraining/train-gpt-run.ts 离线生成。小模型的联句：优先用你刚训的或存下的那个（在你浏览器里现场写的），没有就用记录。三方都只挑格式合格的联句。" />}
    >
      <LabStage>
        {items.length === 0 ? (
          <p className="m-0 py-6 text-center text-body text-muted-foreground">{corpus.error || long.error || run.error ? "联句载入失败" : "载入中…"}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {items.map((it, i) => (
              <li key={`${round}-${it.text}`} className="flex flex-col gap-1.5">
                <span className="text-heading text-foreground">{it.text}</span>
                <span role="group" aria-label={`第 ${i + 1} 联的来源`} className="flex flex-wrap items-center gap-1.5">
                  {WHERE.map((w) => (
                    <Button key={w.id} size="sm" variant={guesses[i] === w.id ? "primary" : "secondary"} aria-pressed={guesses[i] === w.id} disabled={shown} onClick={() => setGuesses((g) => Object.assign([...g], { [i]: w.id }))}>
                      {w.label}
                    </Button>
                  ))}
                </span>
                {shown && (
                  <span className="text-small text-muted-foreground" data-answer={it.where}>
                    {guesses[i] === it.where ? "判对了。" : ""}
                    实际是：{name(it.where)}
                    {it.copied ? "（和训练集里某一联一字不差）" : ""}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </LabStage>
      <LabControls>
        <ControlField label="这一局" className="col-span-full">
          <Button size="sm" disabled={!answered || shown} onClick={() => setShown(true)}>
            交卷
          </Button>
          <Button size="sm" variant="secondary" disabled={shown || items.length === 0} onClick={() => setShown(true)}>
            直接看答案
          </Button>
          <Button size="sm" variant="secondary" onClick={next}>
            换一题
          </Button>
        </ControlField>
      </LabControls>
      {items.length > 0 && !shown && (
        <LabNote>
          小模型的两联来自{deal.current!.label}。{short && "你刚训的模型合格联句还不到两联，够了以后换一题，就换成它写的。"}六联都判过才能交卷。
        </LabNote>
      )}
      {result && (
        <LabNote>
          {guesses.some(Boolean) ? `六联里判对 ${result.right} 联。模型写的四联里，你当成原句的有 ${result.fooled} 联；原句两联里，你当成模型写的有 ${result.realDoubted} 联。` : "这一局没有下判断。"}
          格式三方都一样。字和词搭得通不通，是一个可以用的判断角度。
        </LabNote>
      )}
      {result && c && (
        <LabNote>
          训得更久的模型有没有照抄？试写 {c.copies.samples} 次，合格 {c.copies.good} 联，整联和训练集一字不差的 {c.copies.whole} 联；合格联的半句（五个字）里，有 {c.copies.halfCopied} 个（共 {c.copies.halves} 个）在训练联句里原样出现过。没训练过的原句，半句和训练联句重合的有 {c.held.halfCopied} 个（共 {c.held.halves} 个）。
        </LabNote>
      )}
    </Lab>
  )
}
