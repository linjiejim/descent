/*
 * Five published cases, as the lesson's cards show them. Every fact is in docs/facts/frontier/ai-for-research.md.
 * `who` is this lesson's reading of the paper named in `source`: what a person did, what a model did, what a
 * fixed program or machine did.
 */
export const WHO = ["人", "模型", "程序或机器"] as const
export const PERSON = 0
export const MODEL = 1
export const MACHINE = 2

export const STAGES = ["定问题和标准", "想办法、出方案", "动手做实验", "判对不对", "挑和读结果"] as const
export type Stage = 0 | 1 | 2 | 3 | 4

export interface Step {
  text: string
  who: 0 | 1 | 2
  stage: Stage
  why: string
}

export interface Case {
  id: string
  name: string
  what: string
  steps: Step[]
  after: string
  source: string
  links: { label: string; href: string }[]
}

export const CASES: Case[] = [
  {
    id: "funsearch",
    name: "FunSearch：找数学构造",
    what: "在一个叫「帽子集」的组合问题上，8 维时找到 512 个点的构造，超过此前已知的。",
    steps: [
      { text: "定下问题：写好打分函数和程序的骨架", who: PERSON, stage: 0, why: "论文说输入是一份问题说明：打分函数、初始程序，常再加一个骨架，由使用者提供。" },
      { text: "一轮轮写出改进的新程序", who: MODEL, stage: 1, why: "从数据库里挑几段得分高的程序拼成提示，语言模型据此生成新程序。" },
      { text: "运行新程序，给它打分", who: MACHINE, stage: 3, why: "评估器照打分函数运行并记分，分高的留下来当下一轮的材料。" },
      { text: "读找到的程序，看出其中一种对称结构", who: PERSON, stage: 4, why: "研究者检查程序代码，注意到一种对称性，并据此手工写出了这个构造。" },
    ],
    after: "论文自己说，这套办法适合有高效打分程序、分数能细细区分好坏的问题；写定理证明这类就不在范围内。",
    source: "Romera-Paredes 等，Nature，2024",
    links: [{ label: "论文", href: "https://www.nature.com/articles/s41586-023-06924-6" }],
  },
  {
    id: "alphaproof",
    name: "AlphaProof：做 2024 年国际数学奥赛题",
    what: "和另一套几何系统合起来解出 6 题里的 4 题，得 28 分（满分 42）。下面问的是 AlphaProof 做的三道。",
    steps: [
      { text: "把这次比赛的题目改写成 Lean", who: PERSON, stage: 0, why: "论文写明：题目公布后，五道非几何题由领域专家手工改写成 Lean。" },
      { text: "给「求所有……」这类题猜出候选答案", who: MODEL, stage: 1, why: "另一个语言模型生成几百个候选答案，AlphaProof 再去排除错的。" },
      { text: "找出 P1、P2、P6 的证明", who: MODEL, stage: 1, why: "AlphaProof 在 Lean 里一步步搜索证明。" },
      { text: "判定证明的每一步合不合规则", who: MACHINE, stage: 3, why: "Lean 这个证明检查程序验证每一步，通过了才算数。" },
    ],
    after: "论文也写明：每道题的计算花了几天，远超赛场时限；P4 由几何系统 AlphaGeometry 2 解出，两道组合题没解出。",
    source: "AlphaProof 论文，Nature，2025",
    links: [{ label: "论文", href: "https://www.nature.com/articles/s41586-025-09833-y" }],
  },
  {
    id: "vlab",
    name: "Virtual Lab：设计纳米抗体",
    what: "几个扮演不同专家的语言模型开会分工，设计能结合新冠病毒蛋白的小抗体（纳米抗体）。",
    steps: [
      { text: "定下项目，写每次会议的议题", who: PERSON, stage: 0, why: "人类研究者给出项目说明和议题，并给高层次的反馈。" },
      { text: "决定改造已有的纳米抗体、用哪几个软件", who: MODEL, stage: 1, why: "这些选择出自模型之间的几次会议。" },
      { text: "编写三个设计工具的脚本", who: MODEL, stage: 1, why: "模型代理从头写出了 ESM、AlphaFold-Multimer 和 Rosetta 的脚本。" },
      { text: "按加权分数排序，选出 92 个候选序列", who: MACHINE, stage: 4, why: "程序给四组候选序列分别排序，每组取前 23 个送去做实验。" },
      { text: "在实验室里做出蛋白，测它们能结合什么", who: PERSON, stage: 2, why: "实验验证由论文的几位作者完成。" },
    ],
    after: "92 个里，有 2 个对新变种出现了更好的结合，论文称是值得继续研究的候选。设计流程里的文本按空格分词，人的输入占词数的 1.3%。这个比例量不出人的贡献。",
    source: "Swanson 等，Nature，2025（过程细节见同名预印本）",
    links: [
      { label: "论文", href: "https://www.nature.com/articles/s41586-025-09442-9" },
      { label: "预印本", href: "https://www.biorxiv.org/content/10.1101/2024.11.11.623004v1.full" },
    ],
  },
  {
    id: "scientist",
    name: "The AI Scientist：写一篇论文去投稿",
    what: "一套系统从想点子到写成论文，投给一个机器学习会议的研讨会。",
    steps: [
      { text: "给出研究的大方向（研讨会的主题）", who: PERSON, stage: 0, why: "只用研讨会的宽泛主题提示系统。" },
      { text: "提想法、写实验代码、根据结果写论文", who: MODEL, stage: 1, why: "语言模型根据主题提出想法、编写代码，拿到结果后再写论文。" },
      { text: "运行实验代码，记录结果", who: MACHINE, stage: 2, why: "程序执行生成的代码，把结果交回模型。" },
      { text: "从大量产出里挑出 3 篇去投稿", who: PERSON, stage: 4, why: "论文写明：每个阶段人工挑过最有希望的产出。" },
      { text: "给投来的稿子打分", who: PERSON, stage: 3, why: "研讨会的人类评审打分。" },
    ],
    after: "3 篇里 1 篇的分数过了录用线（6、7、6），按事先约定撤稿。作者团队自评：没有一篇够主会标准；常见毛病包括引文写错。研讨会的录用门槛也比主会低。",
    source: "Lu 等，Nature，2026",
    links: [{ label: "论文", href: "https://www.nature.com/articles/s41586-026-10265-5" }],
  },
  {
    id: "alab",
    name: "A-Lab：机器人实验室合成新材料",
    what: "连续运行 17 天，尝试合成一批计算预测出来的无机材料。",
    steps: [
      { text: "定下挑目标的条件（比如在空气里要稳定）", who: PERSON, stage: 0, why: "作者按这类条件从计算数据库里筛出目标化合物。" },
      { text: "给出头几份合成配方", who: MODEL, stage: 1, why: "用从文献里学来的机器学习模型提出配方。" },
      { text: "称料、加热、送去测 X 射线衍射", who: MACHINE, stage: 2, why: "由机械臂和自动仪器完成。" },
      { text: "看衍射图，判断做出了什么", who: MODEL, stage: 3, why: "机器学习模型分析衍射图，再做自动拟合。" },
      { text: "事后把衍射图逐个重新分析", who: PERSON, stage: 3, why: "论文写明事后做过人工复核；2026 年的更正又复核了一次。" },
    ],
    after: "有争议。2024 年 Leeman 等人重看数据，认为其中没有发现新材料。2026 年 1 月作者发更正：「新」本意是对这套系统新，不一定是科学上新；40 种报告成功里，人工复核确认 36 种，4 种无法确定。",
    source: "Szymanski 等，Nature，2023；作者更正，2026",
    links: [
      { label: "论文", href: "https://www.nature.com/articles/s41586-023-06734-w" },
      { label: "作者更正", href: "https://www.nature.com/articles/s41586-025-09992-y" },
      { label: "质疑", href: "https://journals.aps.org/prxenergy/abstract/10.1103/PRXEnergy.3.011002" },
    ],
  },
]

/** How often each of 人 / 模型 / 程序或机器 did the steps of one stage, over all cases. */
export function tally(stage: Stage, cases: readonly Case[] = CASES): [number, number, number] {
  const n: [number, number, number] = [0, 0, 0]
  for (const c of cases) for (const s of c.steps) if (s.stage === stage) n[s.who]++
  return n
}
