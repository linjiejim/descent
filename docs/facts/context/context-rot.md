# 事实底稿：context/context-rot

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Liu 等 2023：相关信息在开头或结尾时表现常常最好，在长上下文中间时下降 | 这项研究的结果 | https://arxiv.org/html/2307.03172 | 开 | 片子、Deeper |
| 2 | NoLiMa：去掉字面匹配后，32K 时 13 个模型里 11 个低于短上下文基线的 50%（摘要："11 models drop below 50% of their strong short-length baselines"；13 个见 docs/research/agents.md E.1） | 这项研究的结果 | https://arxiv.org/html/2502.05167 | 开 | Deeper |
| 3 | Chroma 2025：18 个模型，表现随输入长度持续下降；问题和目标句的语义相似度越低，降得越快；单个干扰句就会降分 | 这项研究的结果 | https://www.trychroma.com/research/context-rot | 开 | 片子、Deeper |
| 4 | Anthropic 文档：token 数增加时准确率和回忆下降，叫 context rot | 主流说法 | https://platform.claude.com/docs/en/build-with-claude/context-windows | 开 | 片子 |
| 5 | 成因没有公认答案（Deeper 里只列常见解释并标明未定） | 有争议 | 上列研究均未给出定论 | 开 | Deeper、片子 |
| 6 | 记录：两题各三档，每档 5 份随机记录，干扰内容和目标行位置都会变。共 30 次，另有对照每题 1 次。对照输入分别为 55、106 token。找一句话：只放要用的 1/1，短、中、长各 5/5；找五条再加减（正确 7）：只放要用的 1/1（答 7），短、中、长 0/5 | 本课实测 | `context-rot-runs.json`、`context-rot-control-runs.json`、`context-rot.test.tsx` | 开 | 实验、正文 |
| 7 | 记录由 `context-rot-shop.ts` 按固定种子生成，长度增加时其他人的借还行也增加 | 本课实测 | 同上 | 开 | 正文 |
