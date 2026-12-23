/*
 * Numbers that go out of date: parameter counts, context windows, prices, leaderboard scores, version numbers.
 * The text never types one in; it cites an entry here with <Dated id="…" />, and the page shows 「截至 YYYY 年 M 月」
 * beside it. Every entry has a source and the month it was last checked against that source.
 *
 * `npm run facts:stale [months]` lists the entries not checked for more than `months` (default 6).
 * src/tests/dated-facts.test.ts checks every entry and every <Dated id> in the lessons.
 *
 * Plain TypeScript with no imports: the stale-check script loads it in Node.
 */

export interface DatedFact {
  /** As the page shows it, with its unit: 「128K tokens」. */
  value: string
  /** YYYY-MM: the month the value was last checked against `source`. */
  asOf: string
  /** Where it was checked, https://… (first-hand: model card, official docs, paper). */
  source: string
  /** What exactly it is, when the value alone could be misread. Shown with the source. */
  note?: string
}

/** The registry, by id. An id stays the same when the value is updated. */
export const DATED_FACTS: Record<string, DatedFact> = {
  // e.g. "example-context-window": { value: "…", asOf: "2026-12", source: "https://…", note: "…" },
  "llama3-405b-params": { value: "4050 亿个参数", asOf: "2026-12", source: "https://arxiv.org/abs/2407.21783", note: "Llama 3 论文（2024）里最大的模型 405B 的可训练参数。" },
  "llama3-tokens": { value: "15.6 万亿个 token", asOf: "2026-12", source: "https://arxiv.org/abs/2407.21783", note: "Llama 3 405B 预训练用的文本 token 数。" },
  "llama3-vocab": { value: "12.8 万个 token", asOf: "2026-12", source: "https://arxiv.org/abs/2407.21783", note: "Llama 3 的词表大小（10 万个沿用 tiktoken，另加 2.8 万个）。" },
  "qwen3-moe-experts": { value: "每个专家层 128 个专家，每个 token 在这一层用 8 个", asOf: "2026-12", source: "https://arxiv.org/abs/2505.09388", note: "Qwen3 技术报告里 MoE 款的配置。" },
  "gpt-oss-120b-experts": { value: "每个专家层 128 个专家，每个 token 在这一层用 4 个", asOf: "2026-12", source: "https://arxiv.org/abs/2508.10925", note: "gpt-oss-120b 模型卡里每层的配置。" },
  "deepseek-window": { value: "上下文 100 万 token，单次最多输出 38.4 万", asOf: "2026-12", source: "https://api-docs.deepseek.com/quick_start/pricing", note: "DeepSeek 定价页写的是 1M 和 384K，本章记录用的是其中的 deepseek-flash。" },
  "deepseek-flash-price": { value: "deepseek-flash 非高峰输入价：命中缓存 0.003 美元、未命中 0.15 美元每百万 token", asOf: "2026-12", source: "https://api-docs.deepseek.com/quick_start/pricing", note: "高峰时段是这两个数的两倍。不含输出价。" },
  "deepseek-flash-output-price": { value: "deepseek-flash 非高峰输出价 0.60 美元每百万 token", asOf: "2026-12", source: "https://api-docs.deepseek.com/quick_start/pricing", note: "高峰时段是两倍。" },
  "deepseek-pro-price": { value: "deepseek-v4-pro 非高峰价：输入命中缓存 0.022、未命中 0.66、输出 1.98 美元每百万 token", asOf: "2026-12", source: "https://api-docs.deepseek.com/quick_start/pricing", note: "高峰时段是两倍。" },
  "metr-th2-horizon": { value: "最高约 27 小时", asOf: "2026-12", source: "https://metr.substack.com/p/2026-11-20-q4-2026-capability-update", note: "METR 2026-11-20：当时公开的前沿模型在 TH2 任务集可验证子集上的 50% 时间跨度估计。" },
  "metr-doubling": { value: "约每 3.6 个月翻一番（95% 区间 2.1 到 4.9 个月）", asOf: "2026-12", source: "https://metr.substack.com/p/2026-11-20-q4-2026-capability-update", note: "METR 把 TH1.1 和 TH2 两套任务合并估计的增长速度。" },
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/

/** Problems with one entry; empty when it is fine. */
export function checkFact(id: string, f: DatedFact, today = new Date()): string[] {
  const out: string[] = []
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) out.push(`${id}: ids are lowercase words joined by -`)
  if (!f.value?.trim()) out.push(`${id}: no value`)
  if (!/^https:\/\/\S+$/.test(f.source ?? "")) out.push(`${id}: the source must be an https:// link`)
  const m = (f.asOf ?? "").match(MONTH)
  if (!m) out.push(`${id}: asOf must be YYYY-MM`)
  else if (Number(m[1]) * 12 + Number(m[2]) > today.getFullYear() * 12 + today.getMonth() + 1) out.push(`${id}: asOf ${f.asOf} is in the future`)
  return out
}

/** How many whole months ago `asOf` was. */
export function monthsSince(asOf: string, today = new Date()): number {
  const m = asOf.match(MONTH)
  if (!m) return Infinity
  return today.getFullYear() * 12 + today.getMonth() + 1 - (Number(m[1]) * 12 + Number(m[2]))
}

/** Entries last checked more than `months` ago, oldest first. */
export function staleFacts(facts: Record<string, DatedFact>, months: number, today = new Date()): { id: string; fact: DatedFact; age: number }[] {
  return Object.entries(facts)
    .map(([id, fact]) => ({ id, fact, age: monthsSince(fact.asOf, today) }))
    .filter((f) => f.age > months)
    .sort((a, b) => b.age - a.age)
}

/** 「2026 年 3 月」 */
export function formatAsOf(asOf: string): string {
  const m = asOf.match(MONTH)
  return m ? `${m[1]} 年 ${Number(m[2])} 月` : asOf
}
