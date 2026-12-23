import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabStage, Source, trace } from "@/lab"
import type { PlayModel } from "@/widgets/start/play-model"
import { ModelGate } from "@/widgets/start/ModelGate"
import { fmt2 } from "./block-format"
import { BATCH, BATCHES, SENTENCE, allParts, batchPoems, continueGreedy, partName, poemLoss, uniformLoss, type PartKey } from "./block-model"

/*
 * Experiment 2 of transformer/block: leave one part of one block out of the trained model, without retraining, and
 * measure the loss on a batch of held-out poems. The reader bets first on which one costs the most; only then are
 * the six numbers computed and shown. After that, any combination can be switched off.
 *
 * The work is one poem at a time with a pause in between, so the page keeps answering.
 */

const keyOf = (off: Iterable<PartKey>) => [...off].sort().join(",")

/** Mean loss on a batch, one poem per task; `onProgress` gets the number of poems done. */
function useLosses(play: PlayModel) {
  const [losses, setLosses] = React.useState<Record<string, number>>({})
  const [busy, setBusy] = React.useState<{ done: number; total: number } | null>(null)
  const run = React.useRef(0)
  React.useEffect(
    () => () => {
      run.current++
    },
    [],
  )
  /** Compute `sets` on `batch`; entries are stored as "batch|parts". */
  const compute = React.useCallback(
    (batch: number, sets: PartKey[][]) => {
      const mine = ++run.current
      const poems = batchPoems(play, batch)
      const total = poems.length * sets.length
      let set = 0
      let i = 0
      let sum = 0
      let n = 0
      setBusy({ done: 0, total })
      const tick = () => {
        if (mine !== run.current) return
        const off = new Set(sets[set])
        const l = poemLoss(play, poems[i], off)
        sum += l.sum
        n += l.n
        i++
        if (i === poems.length) {
          const key = `${batch}|${keyOf(off)}`
          const mean = sum / n
          setLosses((m) => ({ ...m, [key]: mean }))
          set++
          i = 0
          sum = 0
          n = 0
        }
        setBusy(set === sets.length ? null : { done: set * poems.length + i, total })
        if (set < sets.length) setTimeout(tick, 0)
      }
      setTimeout(tick, 0)
    },
    [play],
  )
  const stop = React.useCallback(() => {
    run.current++
    setBusy(null)
  }, [])
  return { losses, busy, compute, stop }
}

function PartButtons({ parts, pressed, onPress, label }: { parts: PartKey[]; pressed: (p: PartKey) => boolean; onPress: (p: PartKey) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-3 gap-1.5">
      {parts.map((p) => (
        <Button key={p} size="sm" variant={pressed(p) ? "primary" : "secondary"} aria-pressed={pressed(p)} onClick={() => onPress(p)}>
          {partName(p).replace("层的", "层 ")}
        </Button>
      ))}
    </div>
  )
}

function Bar({ name, value, max, mine, top, uniform }: { name: string; value: number | undefined; max: number; mine?: boolean; top?: boolean; uniform: number }) {
  return (
    <li className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-2">
      <span className={cn("truncate", top ? "font-semibold text-foreground" : "text-muted-foreground")}>{name}</span>
      <span className="relative block h-3 rounded-sm bg-sunken">
        {value !== undefined && <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(value / max) * 100}%`, background: top ? trace.error : trace.loss }} />}
        <span className="absolute inset-y-0 w-px border-l border-dashed border-foreground" style={{ left: `${(uniform / max) * 100}%` }} />
      </span>
      <span className="tabular text-right">{value === undefined ? "…" : fmt2(value)}</span>
      {mine && <span className="col-start-2 -mt-1 text-caption text-muted-foreground">↑ 你押的</span>}
    </li>
  )
}

function Ready({ play }: { play: PlayModel }) {
  const parts = React.useMemo(() => allParts(play.model), [play])
  const [batch, setBatch] = React.useState(0)
  const [bet, setBet] = React.useState<PartKey | null>(null)
  const [opened, setOpened] = React.useState(false)
  const [combo, setCombo] = React.useState<PartKey[]>([])
  const { losses, busy, compute, stop } = useLosses(play)

  const at = (off: PartKey[]) => losses[`${batch}|${keyOf(off)}`]
  const uniform = uniformLoss(play)
  const singles = parts.map((p) => at([p]))
  const done = opened && at([]) !== undefined && singles.every((v) => v !== undefined)
  const worst = done ? parts[singles.indexOf(Math.max(...(singles as number[])))] : null
  const max = Math.max(uniform, ...singles.map((v) => v ?? 0), combo.length ? (at(combo) ?? 0) : 0) * 1.05
  const written = React.useMemo(() => (opened ? continueGreedy(play, new Set(combo)) : ""), [play, opened, combo])

  const reveal = () => {
    setOpened(true)
    compute(batch, [[], ...parts.map((p) => [p])])
  }
  const next = () => {
    stop()
    setBatch((b) => (b + 1) % BATCHES)
    setBet(null)
    setOpened(false)
    setCombo([])
  }
  const toggle = (p: PartKey) => {
    const off = combo.includes(p) ? combo.filter((q) => q !== p) : [...combo, p]
    setCombo(off)
    if (at(off) === undefined) compute(batch, [off])
  }

  const picked = done && combo.length > 1 ? at(combo) : undefined

  return (
    <>
      <LabStage>
        <p className="m-0 mb-2 text-small">
          第 {batch + 1} 批：{BATCH} 首留出作验证的诗。真实的下一个字分到的概率越低，损失罚得越多。{opened ? "条越长，平均损失越高。" : "先押一个：只拆掉一样，哪一样让损失涨得最多？"}
        </p>
        {opened ? (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-small" aria-label="各种拆法的损失">
            <Bar name="原样，什么都不拆" value={at([])} max={max} uniform={uniform} />
            {parts.map((p) => (
              <Bar key={p} name={partName(p)} value={at([p])} max={max} mine={bet === p} top={worst === p} uniform={uniform} />
            ))}
            {combo.length > 1 && <Bar name={`这一组（${combo.length} 样）`} value={at(combo)} max={max} uniform={uniform} />}
            <li className="text-caption text-faint-foreground">红条：只拆一样时损失最高的那一个。虚线：给 {play.model.config.vocabSize} 个字同样的概率，损失是 {fmt2(uniform)}。</li>
          </ul>
        ) : (
          <PartButtons label="押哪一样" parts={parts} pressed={(p) => bet === p} onPress={setBet} />
        )}
      </LabStage>
      <LabControls>
        <div className="flex flex-wrap gap-2">
          {!opened && (
            <>
              <Button size="sm" onClick={reveal} disabled={!bet}>
                就押它，跑一遍
              </Button>
              <Button size="sm" variant="ghost" onClick={reveal}>
                直接看答案
              </Button>
            </>
          )}
          <Button size="sm" variant="secondary" onClick={next}>
            换一批诗
          </Button>
        </div>
        {done && (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-small text-muted-foreground">现在可以随便拆几样：按下的就是拆掉的。</p>
            <PartButtons label="拆掉哪几样" parts={parts} pressed={(p) => combo.includes(p)} onPress={toggle} />
            <p className="m-0 text-small">
              另作示例，这样拆的模型接「{SENTENCE}」（每次挑概率最高的字，接着自己写的往下写）：<span className="font-medium">{written || "（直接换行，什么也没写）"}</span>
            </p>
          </div>
        )}
      </LabControls>
      <LabNote tone={done && worst ? "warn" : undefined}>
        {busy
          ? `正在算：${busy.done} / ${busy.total}…`
          : done && worst
            ? `这一批上，原样的损失是 ${fmt2(at([])!)}。只拆一样时，涨得最多的是拆掉${partName(worst)}，到 ${fmt2(at([worst])!)}${bet && bet !== worst ? `；你押的${partName(bet)}是 ${fmt2(at([bet])!)}` : bet === worst ? "，就是你押的那一样" : ""}。${picked !== undefined ? `现在拆的这一组（${combo.length} 样）是 ${fmt2(picked)}，比原样${picked >= at([])! ? "多" : "少"} ${fmt2(Math.abs(picked - at([])!))}。` : ""}`
            : "这是训练好以后动手拆，没有重新训练。"}
      </LabNote>
    </>
  )
}

export function BlockAblateLab() {
  const [round, setRound] = React.useState(0)
  return (
    <Lab
      title="拆零件：看平均损失涨多少"
      hint="每层可拆三样：注意力、MLP、归一化。拆掉注意力或 MLP，就是它那一笔不加；拆掉归一化，就是那一层的两次归一化一起跳过，数原样送进两个子层。"
      onReset={() => setRound((r) => r + 1)}
      actions={
        <Source
          kind="live"
          detail="同一个写诗小模型。留出的诗是训练脚本（scripts/data/start/train-play.ts，种子 1）分出的最后 366 首：它们没参与算梯度，但挑哪一步的权重时看过它们。每批 48 首，算每个字和标点（含结尾换行）的平均交叉熵。你的浏览器里现场算，不重新训练。"
        />
      }
    >
      <ModelGate>{(play) => <Ready key={round} play={play} />}</ModelGate>
    </Lab>
  )
}
