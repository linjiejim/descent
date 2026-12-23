/*
 * retrieval/rag-or-finetune: six made-up requirement cards and the arithmetic behind them. Everything here is
 * illustrative: the figures on the cards are invented, and the advice is this course's reading of the sources in
 * docs/facts/retrieval/rag-or-finetune.md, not a rule.
 */
export const PATHS = ["微调", "检索", "长上下文", "组合"] as const
export type Path = (typeof PATHS)[number]

export interface Card {
  id: string
  title: string
  facts: string[]
  /** The paths this course would accept; two or more when there is no single answer. */
  good: Path[]
  why: Record<Path, string>
}

export const CARDS: Card[] = [
  {
    id: "station",
    title: "借用站问答",
    facts: ["手册 14 段，不到一千 token", "一年改两三次", "每天几十个问题"],
    good: ["长上下文"],
    why: {
      微调: "规则改一次就得重训一次，训完还说不清它记住的是不是现行版。",
      检索: "能做，但整本手册比一次检索取回的内容也大不了多少，多搭一套检索换不来什么。",
      长上下文: "整本放进提示即可，不会漏段落，改手册只要改文件。",
      组合: "没有哪一部分需要第二种手段。",
    },
  },
  {
    id: "docs",
    title: "产品文档客服",
    facts: ["十万篇文档，远超一次放得下的量", "每天都有更新", "回答要附出处"],
    good: ["检索"],
    why: {
      微调: "每天变的内容靠训练追不上，也给不出出处。",
      检索: "只取相关几段，更新只改索引，出处就是取到的段落。",
      长上下文: "一次放不下。",
      组合: "以后想统一语气可以再加微调，眼下的难点只是找资料。",
    },
  },
  {
    id: "tickets",
    title: "工单分类",
    facts: ["公司自己的 30 个类别", "提示里写规则和例子，准确率还不够（示意）", "手上有几万条标好的工单", "每天几十万条"],
    good: ["微调"],
    why: {
      微调: "要学的是一种稳定的做法，有标好的数据，量又大，短提示省钱。",
      检索: "缺的不是某份资料，是按这套标准判断的能力。检索相似旧工单可以试，不是首选。",
      长上下文: "每问都放几万条例子，量太大。",
      组合: "类别稳定，没有要现查的东西。",
    },
  },
  {
    id: "contract",
    title: "审一份合同",
    facts: ["一份 200 页的合同", "窗口放得下全文，还够放提示、问题和回答", "问的是前后条款有没有打架", "审完就结束"],
    good: ["长上下文"],
    why: {
      微调: "只用一次，没有可训的东西。",
      检索: "打架的两条可能用词完全不同，只取几段容易漏掉一头。",
      长上下文: "全文放得下，方便对照前后条款。长输入中间的内容容易被忽略，结论要抽查。",
      组合: "一份文件，不需要。",
    },
  },
  {
    id: "voice",
    title: "按公司语气回复，报当天价格",
    facts: ["语气有固定写法，提示里说了仍常跑偏（示意）", "价格每天变", "要引用当天价目"],
    good: ["组合"],
    why: {
      微调: "能学语气，学不了明天的价格。",
      检索: "能查到价格，语气问题还在。",
      长上下文: "价目可以直接放，语气问题还在。",
      组合: "语气交给微调，价格当场查或放进输入。",
    },
  },
  {
    id: "manual",
    title: "内部手册问答",
    facts: ["200 页手册", "每月改一次", "每天几千个问题", "团队没人做训练"],
    good: ["检索", "长上下文"],
    why: {
      微调: "每月重训，团队又没人做。",
      检索: "每次只放几段，问题多时省得多；要维护索引，可能漏段。",
      长上下文: "放得下就最省事、不漏段；每问都要为整本留空间，问得多开销大，缓存能降价。",
      组合: "两种都可以先单独试。",
    },
  },
]

export const WHY_SPLIT = "这张卡没有唯一答案：要看账单、漏答的代价和谁来维护。"

export interface Bill {
  /** Input tokens per day if the whole material is sent with every question. */
  long: number
  /** The same with only the retrieved pieces. */
  rag: number
  fits: boolean
}

export const QA_RESERVE = 1000
export const RETRIEVED = 2000

export function bill(docTokens: number, perDay: number, window: number, retrieved = RETRIEVED): Bill {
  return { long: docTokens * perDay, rag: Math.min(docTokens, retrieved) * perDay, fits: docTokens + QA_RESERVE <= window }
}

/** Illustrative manual shared by the guess and calculator. */
export const MANUAL = { docTokens: 150_000, perDay: 3000, window: 1_000_000 }
export const MANUAL_BILL = bill(MANUAL.docTokens, MANUAL.perDay, MANUAL.window)
