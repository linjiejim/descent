import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source } from "@/lab"
import { FILE, KEYS, MAX_EXAMPLES, VALUES, compare, curve, idealProbs, loadModel, makeRound, modelProbs, pct, prompt, snapshot } from "./in-context-core"

export const LAB_TITLE = "你和小模型一起读暗号"

/*
 * 「你和小模型一起读暗号」(扮): each round has a fresh code from six keys to six colours. The reader adds examples,
 * answers the question, then sees the model's probabilities next to theirs, computed live from the same examples.
 * The weights are compared one by one with a copy taken before the model ever ran.
 */

const FIRST_SHOWN = 2

export function InContextLab() {
  const { model, before } = React.useMemo(() => {
    const m = loadModel()
    return { model: m, before: snapshot(m) }
  }, [])
  const points = React.useMemo(() => curve(model), [model])
  const [round, setRound] = React.useState(1)
  const [k, setK] = React.useState(FIRST_SHOWN)
  const [pick, setPick] = React.useState<number | null>(null)
  const [shown, setShown] = React.useState(false)
  const [tally, setTally] = React.useState({ you: 0, model: 0, rounds: 0 })
  const [weights, setWeights] = React.useState<{ total: number; changed: number } | null>(null)
  const r = React.useMemo(() => makeRound(round), [round])
  const examples = r.examples.slice(0, k)
  const probs = React.useMemo(() => (shown ? modelProbs(model, prompt(r.examples.slice(0, k), r.query)) : null), [shown, model, r, k])
  const truth = r.code[r.query]
  const ideal = idealProbs(examples, r.query)
  const best = probs ? probs.indexOf(Math.max(...probs)) : -1
  const seen = examples.some((p) => p.key === r.query)
  const point = points[k]

  const answer = (v: number | null) => {
    if (shown) return
    const p = modelProbs(model, prompt(examples, r.query))
    setPick(v)
    setShown(true)
    if (v !== null) setTally((s) => ({ you: s.you + (v === truth ? 1 : 0), model: s.model + (p.indexOf(Math.max(...p)) === truth ? 1 : 0), rounds: s.rounds + 1 }))
  }
  const next = () => {
    setRound((x) => x + 1)
    setK(FIRST_SHOWN)
    setPick(null)
    setShown(false)
  }

  return (
    <Lab
      title={LAB_TITLE}
      hint="每一局换一套暗号：六个字对应六种颜色，一一对应。看例子，猜问号处是什么颜色。"
      actions={<Source kind="live" detail={`一个小 Transformer（2 层、宽 48），在随机生成的暗号题上离线训练 ${FILE.steps} 步（scripts/data/pretraining/in-context-train.py，种子 ${FILE.seed}，权重压成 8 位整数）；这里的每个概率由你的浏览器现场算。`} />}
    >
      <LabStage>
        <div className="flex w-full flex-col items-center gap-3">
          <ul className="m-0 flex list-none flex-wrap justify-center gap-x-4 gap-y-1 p-0" aria-label="例子">
            {examples.length === 0 && <li className="text-small text-muted-foreground">一个例子也没有</li>}
            {examples.map((p, i) => (
              <li key={i} className="text-heading text-foreground">
                {KEYS[p.key]} → {VALUES[p.value]}
              </li>
            ))}
          </ul>
          <p className="m-0 text-heading font-semibold text-foreground" data-question>
            {KEYS[r.query]} → {shown ? VALUES[truth] : "？"}
          </p>
          <div role="group" aria-label="选一个颜色" className="flex flex-wrap justify-center gap-1.5">
            {VALUES.map((v, i) => (
              <Button key={v} size="sm" variant={pick === i ? "primary" : "secondary"} aria-pressed={pick === i} disabled={shown} onClick={() => answer(i)}>
                {v}
              </Button>
            ))}
          </div>
          {probs && (
            <ul className="m-0 flex w-full max-w-sm list-none flex-col gap-1 p-0" aria-label="小模型给六种颜色的概率">
              {VALUES.map((v, i) => (
                <li key={v} className="grid grid-cols-[2rem_1fr_3rem] items-center gap-2 text-caption">
                  <span className={i === truth ? "font-semibold text-foreground" : "text-muted-foreground"}>{v}</span>
                  <span className="h-1.5 overflow-hidden rounded bg-sunken">
                    <span className="block h-full bg-foreground" style={{ width: `${probs[i] * 100}%` }} />
                  </span>
                  <span className="text-right tabular">{pct(probs[i])}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="你猜对" value={`${tally.you} / ${tally.rounds}`} />
        <Readout label="模型猜对（同样的局）" value={`${tally.model} / ${tally.rounds}`} />
        <Readout label={`给 ${k} 个例子时，模型在 100 局里`} value={pct(point.model)} sub={`把例子全读懂，平均能对 ${pct(point.ideal)}`} />
      </LabReadouts>
      <LabControls>
        <ControlField label="这一局" className="col-span-full">
          <Button size="sm" disabled={shown || k >= MAX_EXAMPLES} onClick={() => setK((x) => Math.min(MAX_EXAMPLES, x + 1))}>
            再给一个例子
          </Button>
          <Button size="sm" variant="secondary" disabled={shown || k <= 0} onClick={() => setK((x) => Math.max(0, x - 1))}>
            收回一个
          </Button>
          <Button size="sm" variant="secondary" disabled={shown} onClick={() => answer(null)}>
            直接看答案
          </Button>
          <Button size="sm" variant="secondary" onClick={next}>
            换一局
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setWeights(compare(model, before))}>
            逐个对比权重
          </Button>
        </ControlField>
      </LabControls>
      {probs && (
        <LabNote>
          {seen
            ? `问的字在例子里出现过，照着抄就行。模型给${VALUES[truth]} ${pct(probs[truth])}。`
            : `问的字没在例子里出现过。颜色一一对应，例子里用过的可以排除，剩下的各占 ${pct(Math.max(...ideal))}。模型给${VALUES[truth]} ${pct(probs[truth])}，它排第一的是${VALUES[best]}。`}
        </LabNote>
      )}
      {weights && (
        <LabNote>
          和还没用过时的那份逐个比：{weights.total} 个参数，改动了 {weights.changed} 个。
        </LabNote>
      )}
    </Lab>
  )
}
