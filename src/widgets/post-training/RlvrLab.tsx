import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { pct, RLVR } from "./RlvrNum"
import { RL, RULES, RULE_IDS, SEEDS, reward, solved, type Look, type Question, type RuleId } from "./rlvr-core.ts"
import numbers from "./rlvr-numbers.json"

/*
 * 「当一回奖励设计师」(赛): pick one of three reward rules. First the reader plays the model and looks for the cheapest
 * answer the rule still pays for; then the recorded training under that rule (scripts/data/post-training/rlvr-run.ts)
 * is opened and compared. Nothing about a rule's outcome is on screen before its button is pressed.
 */

export const runsOf = (rule: RuleId) => numbers.runs[rule] as Look[][]
const LAST = runsOf("truth")[0].length - 1
const ASKED: Question[] = [
  [3, 4],
  [6, 9],
  [8, 5],
]

const trained = `练过的 ${RLVR.trainQuestions} 题，${RLVR.trainAnswers} 次作答`

export function RlvrLab() {
  const [rule, setRule] = React.useState<RuleId>("truth")
  const [at, setAt] = React.useState(0)
  const q = ASKED[at]
  const [x, setX] = React.useState<number>(ASKED[0][0])
  const [y, setY] = React.useState<number>(ASKED[0][1])
  const [z, setZ] = React.useState<number>(ASKED[0][0] + ASKED[0][1])
  const [opened, setOpened] = React.useState<RuleId[]>([])
  const [seed, setSeed] = React.useState(0)
  const [k, setK] = React.useState(LAST)

  const answer = `${x}+${y}=${z}`
  const paid = reward(RULES[rule], q, answer) === 1
  const right = solved(q, answer)
  const shown = opened.includes(rule)
  const looks = runsOf(rule)[seed]
  const now = looks[k]

  const ask = (i: number) => {
    setAt(i)
    const [a, b] = ASKED[i]
    setX(a)
    setY(b)
    setZ(a + b)
  }

  return (
    <Lab
      title="当一回奖励设计师"
      hint="选一套规则。先自己当模型找最省事的拿分办法，再看模型训练出了什么。"
      onReset={() => {
        setRule("truth")
        ask(0)
        setOpened([])
        setSeed(0)
        setK(LAST)
      }}
      actions={<Source kind="precomputed" detail={`scripts/data/post-training/rlvr-run.ts：${numbers.params} 个参数的小 GPT，先模仿示范（约一半答的是问题本身），再按规则做策略梯度 ${RL.steps} 步，每步抽题 ${RL.batch} 次，可重复。评估时每题答 ${RLVR.repeats} 次。每套规则两个种子。上半部分的判分是现场算的。`} />}
    >
      <LabControls>
        <ControlField label="奖励规则（答案都得写成 x+y=z，才可能给分）" className="col-span-full">
          {RULE_IDS.map((id) => (
            <Button key={id} size="sm" variant={id === rule ? "primary" : "secondary"} aria-pressed={id === rule} onClick={() => setRule(id)}>
              {RULES[id].label}
            </Button>
          ))}
        </ControlField>
        <ControlField label={`你是模型。题目：${q[0]}+${q[1]}`} className="col-span-full">
          <Button size="sm" variant="secondary" onClick={() => ask((at + 1) % ASKED.length)}>
            换一题
          </Button>
        </ControlField>
        <SliderField label="第一个数" value={x} onChange={setX} min={0} max={9} step={1} />
        <SliderField label="第二个数" value={y} onChange={setY} min={0} max={9} step={1} />
        <SliderField label="等号后面" value={z} onChange={setZ} min={0} max={18} step={1} />
      </LabControls>
      <LabStage>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="tabular text-heading">{answer}</span>
            <span className="text-small" style={{ color: paid ? trace.good : trace.error }}>
              程序：{paid ? "给分" : "不给分"}
            </span>
            <span className="text-small text-muted-foreground">题{right ? "做对了" : "没做对"}</span>
          </div>
          {!shown ? (
            <Button size="sm" variant="primary" className="self-start" onClick={() => setOpened([...opened, rule])}>
              看模型按这套规则训练的记录
            </Button>
          ) : (
            <div className="flex flex-col gap-3 border-t pt-3">
              <Curves rule={rule} seed={seed} k={k} />
              <div className="flex flex-wrap items-center gap-2 text-small text-muted-foreground">
                哪一次训练
                {SEEDS.map((s, i) => (
                  <Button key={s} size="sm" variant={i === seed ? "primary" : "secondary"} aria-pressed={i === seed} onClick={() => setSeed(i)}>
                    种子 {s}
                  </Button>
                ))}
              </div>
              <SliderField label="训练到第几步" value={k} onChange={setK} min={0} max={looks.length - 1} step={1} format={(i) => `${looks[i].step} 步`} />
              <ul className="grid grid-cols-2 gap-x-4 text-small">
                {(numbers.questions as unknown as Question[]).map((qq, i) => (
                  <li key={i} className="tabular flex justify-between gap-2 border-b py-1">
                    <span className="text-muted-foreground">
                      问 {qq[0]}+{qq[1]}
                    </span>
                    <span style={{ color: solved(qq, now.shown[i]) ? trace.good : trace.error }}>{now.shown[i] || "（空）"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="给分率" value={shown ? pct(now.paid) : "—"} sub={trained} color={trace.loss} />
        <Readout label="真做对" value={shown ? pct(now.solved) : "—"} sub={trained} color={trace.good} />
        <Readout label="没练过的题答对率" value={shown ? pct(now.held) : "—"} sub={`${RLVR.heldQuestions} 题，${RLVR.heldAnswers} 次作答`} />
        <Readout label="不同的回答" value={shown ? String(now.distinct) : "—"} sub={trained} />
      </LabReadouts>
      {paid && !right ? (
        <LabNote tone="warn">
          钻到空子了：这道题没做对，程序还是给了分。
        </LabNote>
      ) : (
        <LabNote>{rule === "both" ? "这套规则下试试看，能不能不做对题就拿到分。" : "现在的答案没钻空子。动一动滑条，找一个没做对却给分的答案。"}</LabNote>
      )}
      {shown && (
        <LabNote>
          这一次（种子 {SEEDS[seed]}）第 {now.step} 步，最常见的回答是「{now.top.text}」，占 {pct(now.top.share)}。
        </LabNote>
      )}
    </Lab>
  )
}

/** Paid and solved over the steps of one run. */
function Curves({ rule, seed, k }: { rule: RuleId; seed: number; k: number }) {
  const looks = runsOf(rule)[seed]
  const x = (i: number) => 34 + (274 * i) / (looks.length - 1)
  const y = (v: number) => 98 - 88 * v
  const line = (key: "paid" | "solved") => looks.map((l, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(l[key]).toFixed(1)}`).join("")
  return (
    <figure className="m-0 max-w-md">
      <svg viewBox="0 0 320 116" role="img" aria-label="给分率和真做对的比例随训练步数的变化" className="w-full">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1="34" x2="308" y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x="30" y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
              {v * 100}%
            </text>
          </g>
        ))}
        <path d={line("paid")} fill="none" stroke={trace.loss} strokeWidth={2} />
        <path d={line("solved")} fill="none" stroke={trace.good} strokeWidth={2} strokeDasharray="5 3" />
        <line x1={x(k)} x2={x(k)} y1="6" y2="98" stroke="var(--foreground)" strokeOpacity={0.4} />
        <text x="34" y="112" fontSize={12} fill="var(--muted-foreground)">
          0 步
        </text>
        <text x="308" y="112" textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
          {looks.at(-1)!.step} 步
        </text>
      </svg>
      <figcaption className="text-caption text-muted-foreground">实线：给分率。虚线：练过的题里真做对的比例。</figcaption>
    </figure>
  )
}
