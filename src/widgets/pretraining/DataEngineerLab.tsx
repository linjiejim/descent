import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source } from "@/lab"
import { DATA, GAP_WARN, HELD_GOAL, KIND_NAMES, RULE_NAMES, madeOf, noExam, over, pct, runOf, two, type Kind, type Rules } from "./data-core"

export const LAB_TITLE = "你来当数据工程师"

/*
 * 「你来当数据工程师」(搭): one dirty pile, three cleaning rules. Every one of the eight combinations was trained
 * offline for the same number of steps (three seeds); the page only looks the run up.
 */

const KINDS: Kind[] = ["clean", "dup", "junk", "exam"]
const COLORS: Record<Kind, string> = { clean: "var(--foreground)", dup: "var(--muted-foreground)", junk: "var(--faint-foreground)", exam: "var(--input)" }
const NONE: Rules = { dedup: false, filter: false, decon: false }
const WHAT: Record<keyof Rules, string> = {
  dedup: "一模一样的行只留一份",
  filter: "只留「五个字，五个字。」形状的行",
  decon: "删掉和任一考题有相同半句的行",
}
const PREVIEW = (["clean", "junk", "dup", "exam", "junk", "clean"] as Kind[]).map((k, i) => DATA.sample[k][i])

export function DataEngineerLab() {
  const [rules, setRules] = React.useState<Rules>(NONE)
  const run = runOf(rules)
  const made = madeOf(run)
  const base = runOf(NONE)
  const held = over(run, "held")
  const eh = over(run, "examHit")
  const hh = over(run, "heldHit")
  const total = base.lines
  const gap = eh.mean - hh.mean

  return (
    <Lab
      title={LAB_TITLE}
      hint="勾选清洗规则，看训练语料里还剩什么，再看训出来的模型。"
      actions={<Source kind="precomputed" detail={`同一个小 GPT（${DATA.params} 个参数），8 种规则组合各训 ${DATA.settings.steps} 步、3 个种子，离线算好。干净联句是《全唐诗》原句；重复的副本、网页杂碎、混进来的考题是按脚本造的。scripts/data/pretraining/data-run.py 可重跑。`} />}
    >
      <LabStage>
        <div className="flex w-full flex-col gap-3">
          <div>
            <p className="m-0 text-caption text-muted-foreground">原始语料里抽几行：</p>
            <ul className="m-0 flex list-none flex-col p-0">
              {PREVIEW.map((l, i) => (
                <li key={i} className="text-small text-foreground">{l}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="m-0 text-caption text-muted-foreground">
              送进训练的行：<span className="tabular">{run.lines}</span> / <span className="tabular">{total}</span>
            </p>
            <div className="flex h-3 w-full overflow-hidden rounded bg-sunken" role="img" aria-label="训练语料的组成">
              {KINDS.map((k) => (
                <span key={k} style={{ width: `${(made[k] / total) * 100}%`, background: COLORS[k] }} />
              ))}
            </div>
            <p className="m-0 flex flex-wrap gap-x-4 text-caption text-muted-foreground">
              {KINDS.map((k) => (
                <span key={k} className="flex items-center gap-1">
                  <span aria-hidden className="inline-block size-2" style={{ background: COLORS[k] }} />
                  {KIND_NAMES[k]} <span className="tabular">{made[k]}</span>
                </span>
              ))}
            </p>
          </div>
          <div>
            <p className="m-0 text-caption text-muted-foreground">这样训出的模型，从换行开始写（种子 1）：</p>
            <p className="m-0 whitespace-pre-line text-small text-foreground">{run.seeds[0].wrote.split("\n").slice(0, 5).join("\n")}</p>
          </div>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="新联句损失" value={two(held.mean)} sub={`3 个种子 ${two(held.lo)} 到 ${two(held.hi)}`} />
        <Readout label="考题末字猜对" value={pct(eh.mean)} sub={`3 个种子 ${pct(eh.lo)} 到 ${pct(eh.hi)}`} />
        <Readout label="新联句末字猜对" value={pct(hh.mean)} sub={`3 个种子 ${pct(hh.lo)} 到 ${pct(hh.hi)}`} />
      </LabReadouts>
      <LabControls>
        {(Object.keys(RULE_NAMES) as (keyof Rules)[]).map((k) => (
          <ControlField key={k} label={WHAT[k]}>
            <Button size="sm" variant={rules[k] ? "primary" : "secondary"} aria-pressed={rules[k]} onClick={() => setRules((r) => ({ ...r, [k]: !r[k] }))}>
              {RULE_NAMES[k]}
              {rules[k] ? "：开" : "：关"}
            </Button>
          </ControlField>
        ))}
      </LabControls>
      <LabNote tone={gap > GAP_WARN || !noExam(run) ? "warn" : undefined}>
        {gap > GAP_WARN
          ? `考题猜对 ${pct(eh.mean)}，没见过的联句只有 ${pct(hh.mean)}：考题在训练里出现过，这个分数虚高。`
          : `考题和没见过的联句猜对比例接近（${pct(eh.mean)} 和 ${pct(hh.mean)}），这次看不出考题占便宜。${noExam(run) ? "语料里也没有考题了。" : `但语料里还留着 ${run.counts.exam} 行考题，这个分数不能当真。`}`}
      </LabNote>
      <Challenge
        id="pretraining/data:clean"
        onRestart={() => setRules(NONE)}
        goals={[
          { id: "exam", text: "把考题从训练语料里删干净", met: noExam(run), status: `还有 ${run.counts.exam} 行`, hint: "去重会把每道考题留下一份。" },
          { id: "held", text: "同时让新联句损失降到 4.0 以下", met: noExam(run) && held.mean < HELD_GOAL, status: `现在 ${two(held.mean)}`, hint: "同样的行读很多遍，别的就读得少。" },
        ]}
      />
    </Lab>
  )
}
