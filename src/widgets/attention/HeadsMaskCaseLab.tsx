import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabStage, Plot, Source, trace } from "@/lab"
import { HeadsMaskMap, mapLabels } from "./HeadsMaskMap"
import { casePoem, caseAttention, caseWrite, finalLosses, loadCase, predictAt, type CaseModels, type OnePrediction } from "./heads-mask-data"

/*
 * Experiment 2 of attention/heads-mask, the case: two training runs that should be the same. The reader buys a
 * limited number of pieces of evidence, names the fault, and only then sees what it was. Nothing on screen before
 * the verdict says which run is which or why.
 */

export const BUDGET = 3
const NAMES = ["甲", "乙"] as const
const f2 = (v: number) => v.toFixed(2)
const pct = (p: number) => `${(p * 100).toFixed(p >= 0.995 || p < 0.1 ? 1 : 0)}%`
const show = (ch: string) => (ch === "\n" ? "换行" : ch)

export const SUSPECTS = [
  { id: "steps", text: "步数太少，乙还没训好", why: "两份都训了同样的步数。没训好的模型损失应该偏高，乙的反而低得多。" },
  { id: "memory", text: "乙过拟合了：把训练的诗背了下来", why: "背下来的模型，训练损失低，没训练过的诗上损失高。乙在没训练过的诗上损失也很低。" },
  { id: "mask", text: "乙在训练时能看到后面的字（没加因果掩码）", why: "" },
  { id: "heat", text: "续写时抽字太随机（温度太高）", why: "续写每次都挑概率最高的字，没有随机。" },
  { id: "rate", text: "学习率太大，乙的训练发散了", why: "发散时损失变大或来回跳。两份的学习率一样，乙的损失是往下走的。" },
] as const
const ANSWER = "mask"

type Kind = "loss" | "write" | "map" | "at"
const KINDS: { id: Kind; label: string }[] = [
  { id: "loss", label: "看损失曲线" },
  { id: "write", label: "看续写" },
  { id: "map", label: "看注意力图" },
  { id: "at", label: "看单个位置的预测" },
]

function LossEvidence({ c }: { c: CaseModels }) {
  const series = (["masked", "unmasked"] as const).flatMap((k, i) => {
    const curve = c.record.runs[k].curve
    const color = i === 0 ? trace.data : trace.loss
    return [
      { label: `${NAMES[i]}：训练（近 25 步平均）`, color, points: curve.filter((p) => p.train !== null).map((p) => [p.step, p.train!] as const) },
      { label: `${NAMES[i]}：没训练过的诗`, color, dashed: true, points: curve.map((p) => [p.step, p.val] as const) },
    ]
  })
  const last = finalLosses(c.record)
  return (
    <section>
      <h4 className="m-0 mb-1 text-body font-medium">损失曲线</h4>
      <Plot x={{ min: 0, max: c.record.train.steps, label: "训练步数" }} y={{ min: 0, max: 9, label: "损失" }} series={series} height={220} ariaLabel="两份训练的损失曲线" />
      <p className="m-0 mt-1 text-small">
        第 {c.record.train.steps} 步，没训练过的诗上：甲 <span className="tabular">{f2(last[0].val)}</span>，乙 <span className="tabular">{f2(last[1].val)}</span>。
      </p>
    </section>
  )
}

function WriteEvidence({ c, poem }: { c: CaseModels; poem: string }) {
  const out = React.useMemo(() => [caseWrite(c, 0, poem), caseWrite(c, 1, poem)], [c, poem])
  return (
    <section>
      <h4 className="m-0 mb-1 text-body font-medium">续写</h4>
      <p className="m-0 text-small text-muted-foreground">开头是一首没训练过的诗的前半句「{poem.slice(0, 6)}」，每次挑概率最高的字。</p>
      {out.map((t, i) => (
        <p key={i} className="m-0 mt-1 text-small break-all">
          {NAMES[i]}：{t || "（直接换行，什么也没写）"}
        </p>
      ))}
    </section>
  )
}

function MapEvidence({ c, poem }: { c: CaseModels; poem: string }) {
  const runs = React.useMemo(() => [caseAttention(c, 0, poem), caseAttention(c, 1, poem)], [c, poem])
  const [picked, setPicked] = React.useState<[number, number]>([0, 0])
  const text = poem.slice(0, 12)
  const T = runs[0].T
  const [l, h] = picked
  return (
    <section>
      <h4 className="m-0 mb-1 text-body font-medium">注意力图</h4>
      <p className="m-0 mb-1 text-small text-muted-foreground">同一句「{text}」。每一行是一个位置在读，列是它读的位置。点一张图放大。</p>
      {runs.map((r, i) => (
        <div key={i} className="mb-1">
          <p className="m-0 text-caption text-muted-foreground">{NAMES[i]}：按顺序，前 4 张是第 1 层，后 4 张是第 2 层</p>
          <div className="grid grid-cols-4 gap-1 @md:grid-cols-8">
            {r.att.flatMap((att, layer) =>
              Array.from({ length: c.record.model.nHead }, (_, head) => (
                <button key={`${layer}-${head}`} type="button" className={cn("cursor-pointer rounded-sm border p-px", l === layer && h === head ? "border-foreground" : "border-transparent")} aria-pressed={l === layer && h === head} aria-label={`放大第 ${layer + 1} 层第 ${head + 1} 个头`} onClick={() => setPicked([layer, head])}>
                  <HeadsMaskMap att={att} head={head} T={T} title={`${NAMES[i]}，第 ${layer + 1} 层第 ${head + 1} 个头`} className="block w-full" />
                </button>
              )),
            )}
          </div>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        {runs.map((r, i) => (
          <figure key={i} className="m-0">
            <figcaption className="text-caption text-muted-foreground">
              {NAMES[i]}，第 {l + 1} 层第 {h + 1} 个头
            </figcaption>
            <HeadsMaskMap att={r.att[l]} head={h} T={T} labels={mapLabels(text)} title={`${NAMES[i]}放大图`} className="block w-full" />
          </figure>
        ))}
      </div>
    </section>
  )
}

const guesses = (p: OnePrediction) => p.top.map((x) => `${show(x.ch)} ${pct(x.p)}`).join("，")

function AtEvidence({ c, poem, positions }: { c: CaseModels; poem: string; positions: number[] }) {
  const chars = mapLabels(poem)
  return (
    <section>
      <h4 className="m-0 mb-1 text-body font-medium">单个位置的预测</h4>
      {positions.map((t) => (
        <div key={t} className="mb-2 text-small">
          <p className="m-0">
            读到「{t === 0 ? "开头的换行" : chars.slice(1, t + 1).join("")}」，猜下一个字。原诗里是「{show(chars[t + 1])}」。
          </p>
          {([0, 1] as const).map((i) => {
            const p = predictAt(c, i, poem, t)
            return (
              <dl key={i} className="m-0 mt-1 grid grid-cols-[1.5rem_1fr] gap-x-2">
                <dt className="font-medium">{NAMES[i]}</dt>
                <dd className="m-0">整首诗喂进去：{guesses(p.full)}</dd>
                <dd className="col-start-2 m-0">只喂到这个字：{guesses(p.cut)}</dd>
              </dl>
            )
          })}
        </div>
      ))}
    </section>
  )
}

function Case({ c, round, next }: { c: CaseModels; round: number; next: () => void }) {
  const [bought, setBought] = React.useState<Kind[]>([])
  const [positions, setPositions] = React.useState<number[]>([])
  const [choice, setChoice] = React.useState<string | null>(null)
  const [verdict, setVerdict] = React.useState<string | null>(null)
  const [asking, setAsking] = React.useState(false)
  const [, , poem] = casePoem(c, round)
  const last = finalLosses(c.record)
  const done = verdict !== null
  const left = BUDGET - bought.filter((k) => k !== "at").length - positions.length
  const has = (k: Kind) => done || (k === "at" ? positions.length > 0 : bought.includes(k))

  const buy = (k: Kind) => {
    if (k === "at") setAsking(true)
    else setBought((b) => [...b, k])
  }
  const ask = (t: number) => {
    if (!positions.includes(t)) setPositions((p) => [...p, t])
  }
  const shownPositions = done && positions.length === 0 ? [2] : positions
  const picked = SUSPECTS.find((s) => s.id === verdict)

  return (
    <>
      <LabStage>
        <p className="m-0 mb-2 text-small">
          同事交来两份训练记录：同样的结构、同一批诗、同一个种子，各训 {c.record.train.steps} 步。训到第 {c.record.train.steps} 步，最近 25 步的平均训练损失，甲 <span className="tabular font-semibold">{f2(last[0].train!)}</span>，乙{" "}
          <span className="tabular font-semibold">{f2(last[1].train!)}</span>。同事说乙有一处和甲不一样，但忘了是哪处。
        </p>
        <div className="flex flex-col gap-4">
          {has("loss") && <LossEvidence c={c} />}
          {has("write") && <WriteEvidence c={c} poem={poem} />}
          {has("map") && <MapEvidence c={c} poem={poem} />}
          {(has("at") || asking) && (
            <div>
              {!done && (
                <div role="group" aria-label="读到哪个字" className="mb-2 flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-small">读到哪个字时猜：</span>
                  {mapLabels(poem.slice(0, 11)).map((ch, t) => (
                    <Button key={t} size="sm" variant={positions.includes(t) ? "primary" : "secondary"} aria-label={t === 0 ? "开头的换行" : `第 ${t} 个字 ${ch}`} disabled={!positions.includes(t) && left === 0} onClick={() => ask(t)}>
                      {ch}
                    </Button>
                  ))}
                </div>
              )}
              {shownPositions.length > 0 && <AtEvidence c={c} poem={poem} positions={shownPositions} />}
            </div>
          )}
        </div>
      </LabStage>
      <LabControls columns={1}>
        {!done && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-small" aria-live="polite">
                还能取证 {left} 次：
              </span>
              {KINDS.map((k) => (
                <Button key={k.id} size="sm" variant="secondary" disabled={left === 0 || (k.id === "at" ? asking : bought.includes(k.id))} onClick={() => buy(k.id)}>
                  {k.label}
                </Button>
              ))}
            </div>
            <fieldset className="m-0 border-0 p-0 text-small">
              <legend className="mb-1 p-0">你指认哪一处？</legend>
              {SUSPECTS.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-center gap-2 py-0.5">
                  <input type="radio" name={`heads-mask-suspect-${round}`} checked={choice === s.id} onChange={() => setChoice(s.id)} />
                  {s.text}
                </label>
              ))}
            </fieldset>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {!done && (
            <>
              <Button size="sm" disabled={!choice} onClick={() => setVerdict(choice)}>
                就指认它
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setVerdict("")}>
                直接看答案
              </Button>
            </>
          )}
          <Button size="sm" variant="secondary" onClick={next}>
            换一首诗再查一遍
          </Button>
        </div>
        {done && (
          <div className="flex flex-col gap-2 text-small">
            <p className="m-0 font-medium">
              {verdict === ANSWER ? "指认对了。" : picked ? `不是「${picked.text}」。${picked.why}` : "答案："}
              乙在训练时没有加因果掩码。
            </p>
            <p className="m-0">两份代码只差这一步，甲有、乙没有：softmax 之前，把后面位置的打分设成负无穷。</p>
            <pre className="m-0 overflow-x-auto rounded-sm bg-sunken p-2 font-mono text-caption whitespace-pre-wrap">scores = scores.masked_fill(后面的位置, float(&quot;-inf&quot;))</pre>
            <p className="m-0">
              训练时每段 32 个位置，前 31 个位置要猜的字都在输入里，乙学会了直接读过来，所以损失低，没训练过的诗上也低。续写时下一个字还不存在，没处可抄。甲就是「把掩码加回去」的那份记录。
            </p>
          </div>
        )}
      </LabControls>
      <LabNote tone={done ? "warn" : undefined}>
        {done ? `这一局取证 ${BUDGET - left} 次。损失低只说明猜得准训练时给它猜的东西，不说明它看到的输入是对的。` : "取证有次数限制，先想好哪一样最能分开你怀疑的几种情况。"}
      </LabNote>
    </>
  )
}

function Gate() {
  const [state, setState] = React.useState<{ c?: CaseModels; loading?: boolean; error?: string }>({})
  const [round, setRound] = React.useState(0)
  const load = () => {
    setState({ loading: true })
    loadCase().then(
      (c) => setState({ c }),
      (e: unknown) => setState({ error: e instanceof Error ? e.message : String(e) }),
    )
  }
  if (state.c) return <Case key={round} c={state.c} round={round} next={() => setRound((r) => r + 1)} />
  return (
    <LabStage>
      <div className="flex min-h-32 flex-col items-center justify-center gap-3 text-center text-small text-muted-foreground">
        {state.error && <p className="m-0">记录没有载入：{state.error}</p>}
        <Button size="sm" variant="secondary" onClick={load} disabled={state.loading}>
          {state.loading ? "载入中…" : "打开两份训练记录（约 1.6 MB）"}
        </Button>
      </div>
    </LabStage>
  )
}

export function HeadsMaskCaseLab() {
  const [n, setN] = React.useState(0)
  return (
    <Lab
      title="破案：两份训练记录"
      hint="取证三次以内，指认乙和甲差在哪一处。"
      onReset={() => setN((x) => x + 1)}
      actions={
        <Source
          kind="live"
          detail="两个小 GPT（2 层、每层 4 个头、宽 32、14 万参数），由 scripts/data/attention/heads_mask_train.py 按种子 1 在五言绝句上各训 1000 步。损失曲线是那次训练记下的，训练损失每 25 步取一次平均，留出诗上的损失每次用同样的 16 批；续写、注意力图和单个位置的预测用保存的权重在你的浏览器里现场算。"
        />
      }
    >
      <Gate key={n} />
    </Lab>
  )
}
