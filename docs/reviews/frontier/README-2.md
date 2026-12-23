# frontier 第二部分：ai-for-research、agi-asi（主笔交付说明）

两节只由本分支写；同章另外三节在 `chapter/frontier`。草稿时长：ai-for-research 1:50（24 句），agi-asi 1:51（26 句），都是字幕片，没配音。

## ai-for-research

- 实验：五张案例卡（FunSearch、AlphaProof、Virtual Lab、The AI Scientist、A-Lab），每步选人、模型、程序或机器，揭晓给依据、出处链接和后续；五张都看完出一张步骤分工表。数值来源标「示意」（归类是本课的读法）。
- 片子不点任何案例名，不说谁做了哪步。
- 回想题考 `ship/review-ai`（建树时 main 上还没有它的课文，合并后应对一遍叫法）。
- 拿不准：Virtual Lab 的 Nature 版正文看不到，过程细节读的是 bioRxiv 预印本；Leeman 等的质疑只读了摘要全文，课文只写「他们认为」；「想办法」一步全归模型，AlphaProof 的猜答案也算在内。

## agi-asi

- 实验：六段复述（Morris 自主级别、Hendrycks、OpenAI 章程、METR 时间跨度、Nilsson 就业测试、Bostrom 超级智能），按三把尺子归类，可选两类。归类是本课的标准，标「示意」。
- 回想题考 `frontier/ai-for-research`。小结后有两句收束全课，链到 `post-training/sft` 的「我的模型」卡。
- 拿不准：经济价值和自主的归法有可争的地方（章程那段归两类、时间跨度归能力加自主）。

## 公共文件

只改了 `src/site/glossary-data.ts`：末尾新增两组（frontier/ai-for-research、frontier/agi-asi），术语 形式语言、同行评审、AGI、ASI、时间跨度。`evals` 章若另登记「时间跨度」，合并时留一条。没登记 dated-facts：时间敏感的说法都写了论文和年份。

## 章末检查（只这两节）

tsc 通过；本章组件和片子测试、films / lessons / design（`-t "frontier/(ai-for-research|agi-asi)|design guards"`）33 条通过；两段浅色联系表逐张看过，版面无问题；`audit --prefix frontier` 两节 1280 和 390 宽无问题。没跑深色联系表、全套测试、build。

## 要主理人做的

- `curriculum.ts`：ai-for-research 摘要建议改为「五个发表过的成果，一步步分清人、模型和程序各做了什么。」keywords 可加「形式语言」「同行评审」。agi-asi 不用改。
- 目录里 ai-for-research 的级别和时长（进阶、10 分钟）不用改。
