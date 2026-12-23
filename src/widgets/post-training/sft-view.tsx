/*
 * Pieces shared by the pictures of post-training: a row of tokens as chips, an answer with the program's verdict.
 */
import { Check, X } from "lucide-react"
import { trace } from "@/lab/colors"
import { coupletOf } from "../pretraining/train-gpt-core.ts"
import { show } from "./sft-core.ts"

/** Tokens in order; `on` marks the ones the loss counts. */
export function Tokens({ tokens, on }: { tokens: readonly string[]; on?: (i: number) => boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1 align-middle">
      {tokens.map((t, i) => (
        <span key={i} data-counted={on?.(i) ? "" : undefined} className="min-w-6 rounded border px-1 text-center text-small text-foreground" style={on?.(i) ? { borderColor: trace.good, background: "var(--muted)" } : undefined}>
          {show(t)}
        </span>
      ))}
    </span>
  )
}

/** What the program says about an answer to 「开头写 ch」. */
export function verdict(ch: string, text: string): { good: boolean; label: string } {
  if (coupletOf(text) !== text) return { good: false, label: "不是联句" }
  return text.startsWith(ch) ? { good: true, label: "听话" } : { good: false, label: "开头不对" }
}

export function Answer({ ch, text, copied }: { ch: string; text: string; copied?: boolean }) {
  const v = verdict(ch, text)
  const Icon = v.good ? Check : X
  return (
    <li className="flex items-start gap-1.5">
      <Icon className="mt-1 size-3.5 shrink-0" style={{ color: v.good ? trace.good : trace.error }} aria-hidden />
      <span className="min-w-0 break-all text-body text-foreground">
        {text ? text.replaceAll("\n", "↵") : "（什么也没写）"}
        <span className="ml-2 text-caption text-muted-foreground">
          {v.label}
          {copied ? "，和某联训练联句一字不差" : ""}
        </span>
      </span>
    </li>
  )
}
