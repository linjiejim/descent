import * as React from "react"
import { Button, Lab, LabNote, LabStage, Source } from "@/lab"
import { KINDS, type Kind } from "./next-token-core"
import { bits2, pct } from "./next-token-format"
import { NEXT_TOKEN } from "./next-token-numbers"

export const LAB_TITLE = "换一种空，要知道的东西不一样"

/*
 * 「换一种空」: the 8784 blanks of the held-out poems sorted into six kinds by program (next-token-core.ts), with
 * the small GPT's mean loss on each next to a guesser who only knows character frequencies. Precomputed.
 */

const E = NEXT_TOKEN.evaluation
/** The longest bar: a guess spread evenly over the whole vocabulary. */
const UNIFORM = Math.log2(E.vocab)

function Row({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-2">
      <span className="text-caption text-muted-foreground">{label}</span>
      <span className="h-1.5 overflow-hidden rounded bg-sunken">
        <span className="block h-full" style={{ width: `${(value / UNIFORM) * 100}%`, background: color }} />
      </span>
      <span className="text-right text-caption tabular">{bits2(value)}</span>
    </span>
  )
}

export function NextTokenKindsLab() {
  const [kind, setKind] = React.useState<Kind>("mark")
  const [at, setAt] = React.useState(0)
  const info = KINDS.find((k) => k.kind === kind)!
  const score = E.kinds[kind]
  const examples = E.examples[kind]
  const ex = examples[at % examples.length]
  const chars = Array.from(ex.text)

  return (
    <Lab title={LAB_TITLE} actions={<Source kind="precomputed" detail="同一个唐诗小 GPT，366 首留出诗的全部 8784 个字和标点，全词表打分。scripts/data/pretraining/next-token-numbers.ts 可重跑。" />}>
      <LabStage>
        <div className="@container flex w-full flex-col gap-3">
          <p className="m-0 text-caption text-muted-foreground">
            每字平均损失（比特，越短越好）。整个词表平分是 <span className="tabular">{bits2(UNIFORM)}</span>，即条的满长。
          </p>
          <ul className="m-0 grid list-none gap-2 p-0 @md:grid-cols-2">
            {KINDS.map((k) => (
              <li key={k.kind}>
                <button
                  type="button"
                  aria-pressed={k.kind === kind}
                  onClick={() => {
                    setKind(k.kind)
                    setAt(0)
                  }}
                  className={`flex w-full flex-col gap-1 rounded-md border p-2 text-left ${k.kind === kind ? "border-foreground bg-muted" : ""}`}
                >
                  <span className="text-small font-medium">
                    {k.name} <span className="font-normal text-muted-foreground tabular">{E.kinds[k.kind].n} 个空</span>
                  </span>
                  <Row label="按字频" value={E.kinds[k.kind].freqBits} color="var(--muted-foreground)" />
                  <Row label="模型" value={E.kinds[k.kind].bits} color="var(--foreground)" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 border-t pt-3">
            <p className="m-0 text-small">
              <span className="font-medium">{info.name}</span>。程序怎么判：{info.rule}。
            </p>
            <p className="m-0 text-small">要猜准，得知道{info.needs}。</p>
            <p className="m-0 text-heading leading-loose">
              {chars.slice(0, ex.k).join("")}
              <span className="mx-0.5 rounded border border-foreground px-1.5 font-medium">{chars[ex.k]}</span>
            </p>
            <p className="m-0 text-small">
              模型给「{chars[ex.k]}」<span className="tabular">{pct(ex.p)}</span>。它给得最高的三个：
              {ex.top.map(([ch, p]) => `「${ch}」${pct(p)}`).join("；")}
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setAt((a) => a + 1)}>
                换一个例子
              </Button>
              <span className="text-caption text-muted-foreground tabular">
                第 {(at % examples.length) + 1} / {examples.length} 个（按留出诗的顺序取，没有挑）
              </span>
            </div>
          </div>
        </div>
      </LabStage>
      <LabNote>
        {info.name}：模型 {bits2(score.bits)} 比特，只按字频猜 {bits2(score.freqBits)} 比特；模型排第一的字就是正确答案的占 {pct(score.top1)}。
        {kind === "fixed" ? "这一类本来就是按「前一个字后面常接它」挑的，损失低是意料之中。" : ""}
      </LabNote>
    </Lab>
  )
}
