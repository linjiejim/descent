# evals/your-evals 事实底稿

应用、30 条留言、类别、规则和标准答案是为本课编的（`src/widgets/evals/triage-set.ts`）。回复是录的：`public/data/evals/triage.raw.json`、`src/widgets/evals/triage-runs.json`，脚本 `scripts/data/evals/triage-suite.ts`，deepseek-flash、温度 0、60 次、录一次。起步十条按出现过或首个类别名判都是 10 比 10，按程序去掉首尾空白再逐字比对是 7 比 10，第一版的 p1、p2、p6 多了「分类：」。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 第一版提示在 30 条上：去掉首尾空白后逐字匹配 13、首个类别名 27、出现过即可 28；第二版三种规则都是 30 | 本课记录（一次） | 上述记录，`triage.test.tsx` 现数 | 推导 | 全课 |
| 2 | 第一版分错类的是改地址（分到其他）、问运费谁出（分成退款）、留言带指令（回了长段话）三条 | 本课记录 | 同上 | 推导 | 实验 |
| 3 | 评测要贴近真实任务分布，别忘了边界情况 | 某厂商文档的建议 | https://platform.claude.com/docs/en/test-and-evaluate/develop-tests ：「Design evals that mirror your real-world task distribution. Don't forget to factor in edge cases!」 | 开 | 细究、片子 |
| 4 | 同页：能自动判的尽量自动判（字符串比对、代码判分、模型判分） | 某厂商文档的建议 | 同上：「Automate when possible」「string match, code-graded, LLM-graded」 | 开 | 细究、片子 |
