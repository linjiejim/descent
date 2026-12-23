import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { SKILL, SKILLS, SKILL_GRADES, SKILL_MODES, SKILL_QUESTIONS, readIn, right, skillTrial } from "./memory-skills-core"

export const SKILL_LAB_TITLE = "用到时才翻开的规矩"

const DETAIL = (
  <>
    模型 {SKILL.model}，{SKILL.recordedAt} 录制，关掉思考模式，温度 0，每种情况问一次，共 {SKILL.totalCalls} 次模型调用。规矩和过期版本是我们编的。对错是人工判的。原文在 public/data/agent/memory-skill.raw.json。
  </>
)

const chip = (on: boolean) => cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground hover:text-foreground", on && "border-foreground font-medium text-foreground")

export function MemorySkillsLab() {
  const [mode, setMode] = React.useState<string>("noskill")
  const [q, setQ] = React.useState<string>(SKILL_QUESTIONS[0].id)
  const i = SKILL_QUESTIONS.findIndex((x) => x.id === q)
  const t = skillTrial(mode, q)
  const g = SKILL_GRADES[mode][i]
  const read = readIn(mode, q)
  return (
    <Lab title={SKILL_LAB_TITLE} hint="看模型什么时候去翻文件，翻到的是哪一版。" actions={<Source kind="recorded" detail={DETAIL} />}>
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="选规矩文件" className="flex flex-wrap gap-1">
          {SKILL_MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className={chip(mode === m.id)}>
              {m.label}　<span className="tabular">{right(SKILL_GRADES[m.id])}/{SKILL_QUESTIONS.length}</span>
            </button>
          ))}
        </div>
        {mode !== "noskill" && (
          <p className="rounded-md bg-sunken px-2.5 py-1.5 text-small whitespace-pre-wrap">
            一开始带着的技能目录（另有读取工具的说明）{"\n"}
            {Object.values(SKILLS).map((s) => `${s.name}：${s.about}`).join("\n")}
          </p>
        )}
        <div role="group" aria-label="选顾客的话" className="flex flex-wrap gap-1">
          {SKILL_QUESTIONS.map((x) => (
            <button key={x.id} type="button" aria-pressed={q === x.id} onClick={() => setQ(x.id)} className={chip(q === x.id)}>
              {x.short}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 px-4 py-3" aria-live="polite">
        <p className="text-small">顾客：{SKILL_QUESTIONS[i].q}</p>
        {mode !== "noskill" && (
          <p className="text-small text-muted-foreground">{read ? `模型要求读「${read.name}」，程序把正文放进下一次请求：${read.text}` : "模型没有读任何文件。"}</p>
        )}
        <p className="tabular text-caption text-muted-foreground">
          {t.steps.map((step, j) => `第 ${j + 1} 次输入 ${step.input} token`).join("，")}
        </p>
        <p className="text-small whitespace-pre-wrap">客服：{t.answer}</p>
        <LabNote tone={g === "答对" ? undefined : "warn"}>
          {g}。应当是：{SKILL_QUESTIONS[i].expect}。
        </LabNote>
      </div>
    </Lab>
  )
}
