import * as React from "react"
import { ExternalLink } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "jim-learn/kit/ui"
import { DATED_FACTS, formatAsOf, type DatedFact } from "@/site/dated-facts"

/*
 * A number that goes out of date, cited from src/site/dated-facts.ts: the value, then 「截至 2026 年 3 月」,
 * which opens to the note and the source. An unknown id shows as a visible gap (and fails the lesson test)
 * rather than a blank.
 */

/** The registry <Dated> reads. The app uses DATED_FACTS; a demo or a test can hand it another. */
export const DatedFactsContext = React.createContext<Record<string, DatedFact>>(DATED_FACTS)

export function Dated({ id }: { id: string }) {
  const fact = React.useContext(DatedFactsContext)[id]
  if (!fact)
    return (
      <span data-dated={id} data-missing="" className="text-destructive">
        [没有登记的数字：{id}]
      </span>
    )
  const when = formatAsOf(fact.asOf)
  return (
    <span data-dated={id} className="whitespace-normal">
      <span className="tabular">{fact.value}</span>
      <Popover>
        <PopoverTrigger
          aria-label={`截至 ${when}，查看来源`}
          className="ml-1 rounded-xs align-baseline text-small text-muted-foreground underline decoration-input decoration-dotted underline-offset-4 hover:text-foreground hover:decoration-foreground"
        >
          （截至 {when}）
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] text-small">
          <p className="font-medium">
            <span className="tabular">{fact.value}</span>，截至 {when}
          </p>
          {fact.note && <p className="mt-1 text-muted-foreground">{fact.note}</p>}
          <a
            href={fact.source}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex max-w-full items-center gap-1 text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground"
          >
            <span className="min-w-0 truncate">来源：{new URL(fact.source).hostname}</span>
            <ExternalLink aria-hidden className="size-3.5 shrink-0" />
          </a>
          <p className="mt-2 text-caption text-faint-foreground">这类数字会变，课文按登记表更新。</p>
        </PopoverContent>
      </Popover>
    </span>
  )
}
