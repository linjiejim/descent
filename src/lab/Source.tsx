import * as React from "react"
import { Calculator, Database, FileText, PencilLine } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "jim-learn/kit/ui"
import { cn } from "jim-learn/kit/lib"

/*
 * Where an experiment's numbers come from. Every <Lab> in a lesson carries exactly one (the lesson test checks),
 * in its title bar: <Lab title="…" actions={<Source kind="live" />}>. A small label the learner can open for
 * what it means and, with `detail`, which model, which recording, what was made up.
 */

export type SourceKind = "live" | "precomputed" | "recorded" | "illustrative"

export const SOURCE_KINDS: Record<SourceKind, { label: string; means: string; Icon: typeof Calculator }> = {
  live: { label: "现场算", means: "这些数字是你的浏览器刚刚算出来的。", Icon: Calculator },
  precomputed: { label: "预计算", means: "真实模型离线算好的结果，生成脚本和随机种子在仓库里，能重跑出同样的数。", Icon: Database },
  recorded: { label: "真实记录", means: "真实大模型调用的原始记录，展示时可能裁剪，没有改写。", Icon: FileText },
  illustrative: { label: "示意", means: "手工构造的数字，只为说明概念，不是哪个模型的真实输出。", Icon: PencilLine },
}

export function Source({ kind, detail, className }: { kind: SourceKind; detail?: React.ReactNode; className?: string }) {
  const { label, means, Icon } = SOURCE_KINDS[kind]
  return (
    <Popover>
      <PopoverTrigger
        data-source={kind}
        aria-label={`数值来源：${label}`}
        className={cn(
          "inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-caption text-muted-foreground",
          "transition-colors duration-(--duration-fast) hover:bg-accent hover:text-foreground",
          kind === "illustrative" && "text-warning hover:text-warning",
          className,
        )}
      >
        <Icon aria-hidden className="size-3.5" />
        {label}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)] text-small">
        <p className="font-medium">数值来源：{label}</p>
        <p className="mt-1 text-muted-foreground">{means}</p>
        {detail && <p className="mt-2 border-t pt-2">{detail}</p>}
      </PopoverContent>
    </Popover>
  )
}
