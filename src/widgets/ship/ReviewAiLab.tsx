import * as React from "react"
import { Lab, LabNote, Source } from "@/lab"
import { Button } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"
import { ITEMS, RECORDS, REVIEW_VARIANTS } from "./review-ai-shop"
import { CHECKS, RECORDED, WRONG, foundOf, reviewOf } from "./review-ai-core"

export const LAB_TITLE = "审一份 AI 写的月报"

export function ReviewAiLab() {
  const [checked, setChecked] = React.useState<number[]>([])
  const [all, setAll] = React.useState(false)
  const left = CHECKS - checked.length
  const over = all || left === 0
  return (
    <Lab
      title={LAB_TITLE}
      hint={`十条里藏着几处错。你只能查 ${CHECKS} 次，先查哪几条？`}
      actions={<Source kind="illustrative" detail="店、数据、报告和代码都是我们编的。错按几类真实出现过的问题放进去，不代表任何模型出错的比例。" />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-caption text-muted-foreground">原始资料（查的时候可以对照）</p>
        <ul className="rounded-md border bg-sunken px-2.5 py-1.5 text-small">
          {RECORDS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="text-caption text-muted-foreground">AI 写的月报</p>
        <ol className="flex flex-col gap-1">
          {ITEMS.map((i) => {
            const open = all || checked.includes(i.id)
            return (
              <li key={i.id} className={cn("rounded-md border px-2.5 py-1.5", open && i.error && "border-warning")}>
                <div className="flex items-start gap-2">
                  <span className="tabular w-5 shrink-0 text-caption text-muted-foreground">{i.id}</span>
                  {i.code ? <pre className="min-w-0 flex-1 overflow-x-auto font-mono text-caption whitespace-pre-wrap">{i.text}</pre> : <p className="min-w-0 flex-1 text-small">{i.text}</p>}
                  <Button size="sm" variant="secondary" disabled={open || over} onClick={() => setChecked([...checked, i.id])} aria-label={`查第 ${i.id} 条`}>
                    查
                  </Button>
                </div>
                {open && (
                  <p className="pl-7 text-caption text-muted-foreground">
                    <span className="font-medium">{i.error ?? "没问题"}</span>　{i.check}
                  </p>
                )}
              </li>
            )
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-small">
            还能查 {Math.max(0, left)} 次　查出 {foundOf(checked)} / {WRONG.length} 处错
          </span>
          <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
            直接看答案
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setChecked([])
              setAll(false)
            }}
          >
            重来
          </Button>
        </div>
        {over && !all && <LabNote>{foundOf(checked) === WRONG.length ? "全查出来了。" : `漏了 ${WRONG.length - foundOf(checked)} 处。点「直接看答案」看看漏在哪。`}</LabNote>}
      </div>
    </Lab>
  )
}

export function ReviewAiRecord() {
  const [v, setV] = React.useState<(typeof REVIEW_VARIANTS)[number]["id"]>("with-records")
  return (
    <Lab
      title="让模型自己查一遍"
      actions={<Source kind="recorded" detail={`模型 ${RECORDED.model}，录制于 ${RECORDED.date}，${RECORDED.calls} 次调用，温度 0，各一次。脚本 scripts/data/ship/review-ai-suite.ts，原文 public/data/ship/review-ai.raw.json。`} />}
    >
      <div className="flex flex-col gap-2 px-4 py-3">
        <div role="group" aria-label="给它什么" className="flex flex-wrap gap-1">
          {REVIEW_VARIANTS.map((x) => (
            <button key={x.id} type="button" aria-pressed={v === x.id} onClick={() => setV(x.id)} className={cn("h-7 rounded-md border px-2.5 text-small text-muted-foreground", v === x.id && "border-foreground font-medium text-foreground")}>
              {x.label}
            </button>
          ))}
        </div>
        <p className="max-h-72 overflow-y-auto rounded-md border bg-sunken px-2.5 py-1.5 text-small whitespace-pre-wrap" tabIndex={0}>
          {reviewOf(v)}
        </p>
        <p className="text-caption text-muted-foreground">回答原样显示，没有改动。对照上面的资料，看它说对了什么、漏了什么。</p>
      </div>
    </Lab>
  )
}
