import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source } from "@/lab"
import { BUDGETS, BUDGET_NAMES, DATA, WIDTHS, best, fit, flops, loss, pointOf, predict, two, wan } from "./scale-core"

export const LAB_TITLE = "一笔算力，分给参数和数据"

/*
 * 「一笔算力，分给参数和数据」(搭): a budget is fixed, the reader picks the model size, the tokens it can read follow.
 * Every point was trained offline; the page reveals only the ones the reader has picked, unless they ask for all.
 */

const LOW = 4
const HIGH = 6

export function ScaleBudgetLab() {
  const [budget, setBudget] = React.useState(0)
  const [width, setWidth] = React.useState(WIDTHS[0])
  const [seen, setSeen] = React.useState<string[]>([])
  const [all, setAll] = React.useState(false)
  const f = React.useMemo(() => fit(), [])
  const p = pointOf(budget, width)
  const key = (b: number, w: number) => `${b}:${w}`
  const tried = (b: number, w: number) => all || seen.includes(key(b, w)) || (b === budget && w === width)
  const found = (b: number) => seen.includes(key(b, best(b).width))
  const pick = (b: number, w: number) => {
    setSeen((s) => [...new Set([...s, key(budget, width), key(b, w)])])
    setBudget(b)
    setWidth(w)
  }
  const reset = () => {
    setSeen([])
    setAll(false)
    setBudget(0)
    setWidth(WIDTHS[0])
  }
  const epochs = p.tokens / DATA.trainTokens

  return (
    <Lab
      title={LAB_TITLE}
      hint="预算定了，参数多一倍，能读的数据就少一半。"
      actions={<Source kind="precomputed" detail={`同一种小 GPT（2 层、4 头），7 种宽度、3 档预算，各训 2 个种子，离线算好（scripts/data/pretraining/scale-run.py）。语料是《全唐诗》里只用常见 1500 字的联句。`} />}
    >
      <LabStage>
        <div className="flex w-full flex-col gap-1.5">
          <p className="m-0 text-caption text-muted-foreground">
            {BUDGET_NAMES[budget]}下各个大小的损失（没见过的联句，越短越好；条从 {LOW} 画起）
          </p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {WIDTHS.map((w) => {
              const q = pointOf(budget, w)
              const show = tried(budget, w)
              return (
                <li key={w}>
                  <button type="button" aria-pressed={w === width} onClick={() => pick(budget, w)} className={`grid w-full grid-cols-[5.5rem_1fr_3rem] items-center gap-2 rounded border px-2 py-1 text-left text-small ${w === width ? "bg-muted" : "bg-background"}`}>
                    <span className="tabular">{wan(q.params)}参数</span>
                    <span className="h-2 overflow-hidden rounded bg-sunken">
                      {show && <span className="block h-full bg-foreground" style={{ width: `${Math.min(100, ((loss(q) - LOW) / (HIGH - LOW)) * 100)}%` }} />}
                    </span>
                    <span className="text-right tabular text-muted-foreground">{show ? two(loss(q)) : "？"}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="参数 N" value={wan(p.params)} />
        <Readout label="读入的 token D" value={wan(p.tokens)} sub={epochs > 1 ? `相当于 ${epochs.toFixed(1)} 份语料，随机抽，有重复` : `相当于 ${Math.round(epochs * 100)}% 份语料，随机抽，有重复`} />
        <Readout label="计算量约 6ND" value={wan(flops(p))} />
        <Readout label="损失" value={two(loss(p))} sub={`两个种子 ${two(Math.min(...p.losses))} 和 ${two(Math.max(...p.losses))}`} />
      </LabReadouts>
      <LabControls>
        <ControlField label="预算" className="col-span-full">
          {BUDGETS.map((_, b) => (
            <Button key={b} size="sm" variant={b === budget ? "primary" : "secondary"} aria-pressed={b === budget} onClick={() => pick(b, width)}>
              {BUDGET_NAMES[b]}
              {b > 0 ? `（${Math.round(BUDGETS[b] / BUDGETS[0])} 倍）` : ""}
            </Button>
          ))}
          <Button size="sm" variant="secondary" disabled={all} onClick={() => setAll(true)}>
            直接看全部
          </Button>
        </ControlField>
      </LabControls>
      {all && (
        <LabNote>
          这一次，三档预算里损失最低的大小依次是 {BUDGETS.map((_, b) => wan(best(b).params)).join("、")} 参数。按经验公式拟合全部 {DATA.points.length} 个点，在当前这一点给出 {two(predict(f, p.params, p.tokens))}，实测 {two(loss(p))}（拟合的均方根误差 {two(f.rmse)}）。
        </LabNote>
      )}
      <Challenge
        id="pretraining/scale:best"
        onRestart={reset}
        goals={BUDGETS.map((_, b) => ({ id: `b${b}`, text: `在${BUDGET_NAMES[b]}里试到损失最低的那个大小`, met: found(b) || (budget === b && width === best(b).width), hint: "两边都试试，损失会往哪边掉。" }))}
      />
    </Lab>
  )
}
