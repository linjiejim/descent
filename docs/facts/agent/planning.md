# 事实底稿：agent/planning

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | ReAct 让推理和行动交替进行（"reasoning traces and task-specific actions in an interleaved manner"） | 定论 | https://arxiv.org/abs/2210.03629 | 开 | 片子、Deeper |
| 2 | Huang 等：没有外部反馈时，GPT-3.5、GPT-4、Llama-2 自我纠正后在 GSM8K 等推理数据集上正确率下降 | 本文实测范围内 | https://arxiv.org/html/2310.01798 | 开 | Deeper |
| 3 | Self-Refine：在几类生成任务上自评自改有提升，GSM8K 上几乎没有 | 本文实测范围内 | https://arxiv.org/html/2303.17651（Table 1） | 开 | Deeper |
| 4 | Anthropic 工程文章：Agent 给自己打分往往偏高；把做的和评的分开，评估者更容易调得挑剔，分开本身不保证打分严格。本课固定提示没有测调试难度 | 主流解释（一家的经验） | https://www.anthropic.com/engineering/harness-design-long-running-apps | 开 | 片子、Deeper |
| 5 | 记录一（主结论）：5 题 × 5 做法各一次，42 次调用，温度 0，输出上限 4096；25 次全对；两次第一次调用写满上限（自查、程序验的五样礼盒），第二次调用答出 | 本课实测 | `planning-runs.json`，`planning.test.tsx` | 开 | 实验、正文 |
| 5b | 记录一的旧版：同题同提示，上限 1024，48 次调用；答对 2、3、3、4、3；没对的都是撞到上限、没写出答案行 | 本课实测 | `planning-runs-1024.json` | 开 | 实验、正文、押注题 |
| 5c | 直接做、自查、他审、程序验的第一次请求一字不差；温度 0 下五样礼盒那题输出 1830、4096、2990、4096 | 本课实测 | `planning.raw.json`，测试比对请求体 | 开 | 实验、正文 |
| 6 | 记录二：手写的错答案 5 个（各违反一条），10 次调用；当作自己的查出 5 个，当作别人的审出 4 个（值班表那题放过） | 本课实测 | `planning-check-runs.json` | 开 | 实验、正文 |
| 7 | 4096 那份里，五样礼盒的审核员判「不通过」并称答案含己和辛；答案里没有辛，且五条全满足；改一次给回同一答案 | 本课实测 | `planning-runs.json`，测试 | 开 | 哪里会错 |
| 8 | 五道题各只有一个正确答案 | 推导：测试里枚举全部候选 | `planning.test.tsx` | 推导 | 实验 |
| 9 | 两档自查和他审都再调同一模型，给题目和首次完整输出（包括试算）。自查检查并改错，他审先判通过与否。直接做也能试算。4096 档程序验 5 题共调模型 6 次，只有五样礼盒要再改 | 本课实测 | `planning.raw.json`、`planning-1024.raw.json`、`planning.test.tsx` | 开 | 实验、正文、片子 |
