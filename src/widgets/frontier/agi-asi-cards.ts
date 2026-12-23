/*
 * Six definitions or measures, retold in our words with the source hidden. Facts in docs/facts/frontier/agi-asi.md.
 * `lenses` is this lesson's sorting by the standard in LENSES.
 */
export const LENSES = [
  { name: "看能力", rule: "拿任务、测验说事：会做哪些，做得多好。不提工作和钱。" },
  { name: "看经济价值", rule: "拿工作、工资、有经济价值的活说事。" },
  { name: "看自主", rule: "拿人要管多少说事：能不能自己做完，人和它怎么分工。" },
] as const
export const ABILITY = 0
export const ECONOMY = 1
export const AUTONOMY = 2
export const MAX_PICKS = 2

export interface Card {
  id: string
  /** a retelling, not a quotation */
  text: string
  lenses: (0 | 1 | 2)[]
  why: string
  who: string
  measure: string
  dispute: string
  href: string
}

export const CARDS: Card[] = [
  {
    id: "autonomy-levels",
    text: "按人和系统怎么分工分级：从人全包，到系统当工具、顾问、合作者、专家，直到完全自主地代人办事。",
    lenses: [AUTONOMY],
    why: "分级的依据是人还管多少。",
    who: "Morris 等，《Levels of AGI》，2023 年提出的「自主级别」",
    measure: "看部署时人和系统怎么分工，共 0 到 5 级。",
    dispute: "作者把它和能力级别分开：能力够了，也可以选择不放那么多权。",
    href: "https://arxiv.org/abs/2311.02462",
  },
  {
    id: "adult",
    text: "能在认知上的多面和熟练程度上，达到或超过一个受过良好教育的成年人。",
    lenses: [ABILITY],
    why: "说的是会多少种认知任务、做得多熟。",
    who: "Hendrycks 等，《A Definition of AGI》，2025",
    measure: "按一套人类认知能力理论分成十个领域，每个占 10%，合成一个分数。",
    dispute: "作者写明不量体力动作，也不量经济价值；分哪十个领域、权重多少，是这套方法的选择。",
    href: "https://arxiv.org/abs/2510.18212",
  },
  {
    id: "charter",
    text: "高度自主的系统，在大多数有经济价值的工作上胜过人类。",
    lenses: [ECONOMY, AUTONOMY],
    why: "前半句说自主，后半句拿有经济价值的工作说事。",
    who: "OpenAI 章程，2018",
    measure: "经济价值可以当尺子，但要先定哪些工作算、胜过多少算。",
    dispute: "《Levels of AGI》指出：拿经济价值当尺子，会漏掉一些有价值却难折成钱的东西。",
    href: "https://openai.com/charter/",
  },
  {
    id: "horizon",
    text: "让系统独立完成一批任务，中途没人帮忙。记下熟练的人做每项任务要多久，再用整批结果估计，系统成功率降到一半时对应的人类用时是多少。",
    lenses: [ABILITY, AUTONOMY],
    why: "既量能做多长的任务，又要求独立完成，所以本课归入能力和自主两类。",
    who: "METR，《Measuring AI Ability to Complete Long Tasks》，2025",
    measure: "叫「时间跨度」。他们的任务主要是软件和研究一类。",
    dispute: "论文自己提醒：换一类任务、要求更高的成功率，数会不一样。",
    href: "https://arxiv.org/abs/2503.14499",
  },
  {
    id: "jobs",
    text: "人拿工资做的那些工作，它能不能胜任；能胜任的占多大比例，就是进展到了哪。",
    lenses: [ECONOMY],
    why: "尺子是一张工作清单。",
    who: "Nils Nilsson，2005，提议叫「就业测试」",
    measure: "他建议先拿职业课程的考试来检验某份工作能不能自动化，需要体力和感知的要另加考法。",
    dispute: "考试过了，算不算这份工作能做，是这把尺子要回答的问题。",
    href: "https://ai.stanford.edu/~nilsson/OnlinePubs-Nils/General%20Essays/AIMag26-04-HLAI.pdf",
  },
  {
    id: "super",
    text: "在几乎每个领域，包括科学创造、常识和与人相处，都比最强的人类头脑聪明得多。",
    lenses: [ABILITY],
    why: "说的是各领域能做到多好。这是超级智能的定义，不是 AGI 的。",
    who: "Nick Bostrom，《How Long Before Superintelligence?》，1998",
    measure: "定义没给测法；它也不规定用什么实现、有没有意识。",
    dispute: "「几乎每个领域」怎么数、「聪明得多」多多少，定义里没有给数。",
    href: "https://nickbostrom.com/superintelligence",
  },
]

/** Same set of lenses, whatever the order they were clicked in. */
export function agrees(picks: readonly number[], card: Card): boolean {
  return picks.length === card.lenses.length && card.lenses.every((l) => picks.includes(l))
}
