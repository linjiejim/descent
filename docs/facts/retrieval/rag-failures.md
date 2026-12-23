# 事实底稿：retrieval/rag-failures

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Ragas（Es 等 2023）评资料相关性、回答相关性和忠实度，无需参考答案，未评本课的召回率 | 定论 | https://arxiv.org/abs/2309.15217 | 第 3 节 | 片子、Deeper |
| 2 | Barnett 等 2024 列出 RAG 系统的七个出错点（缺内容、没排进前列、没进上下文、没抽取出来、格式错、详略不当、不完整）。本课四类按记录另分，只有部分重合 | 主流解释（经验总结） | https://arxiv.org/html/2401.05856v1 | 开 | Deeper |
| 3 | 召回率：需要的里面找回多少；精确率：找回的里面有用多少 | 定论 | 与 generalize/train-val-test 的定义同一口径 | 推导 | Deeper、片子 |
| 4 | 本课实测：整本手册当资料的 12 道难题错 3 道（h-three、h-gen、h-bits，最后一题漏答未使用的钻头）；旧版索引下手锯逾期费答成旧价；加一句指令后 h-gen 对、h-three 仍错；换现行索引后手锯对；19 次调用无截断 | 本课实测 | `rag-failures-runs.json`、`rag-failures-fix-runs.json`，`rag-failures.test.tsx` 断言 | 开 | 正文、实验 |
| 5 | 「没召回」案和它的修复取自 agentic-search 的记录（固定流水线、Agent，电钻题） | 本课实测 | `agentic-search-runs.json` | 开 | 实验 |
| 6 | 旧版费率（2025 年版）是故意放进索引的构造输入；手册是编的。日期题按借出日加借期天数判分，原手册未规定起算日 | 本课自编 | `rag-handbook.ts` | 开 | 实验 |
| 7 | h-gen 的回答开头与结论相反；第一版判分规则放过了它，人工读出后加规则 | 本课实测 | `rag-failures-cases.ts` | 开 | 实验 |
