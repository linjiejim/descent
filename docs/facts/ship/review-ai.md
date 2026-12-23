# 事实底稿：ship/review-ai

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Walters & Wilder 2023（Scientific Reports）：636 条引文，GPT-3.5 有 55% 编造，GPT-4 有 18%；真实引文里实质错误 43% 和 24% | 一项研究，2023 年的版本 | https://www.nature.com/articles/s41598-023-41032-5 （临时下载 PDF 读摘要，已删） | 开 | 猜数、Deeper |
| 2 | Peters & Chin-Yee 2025：多个模型总结科学论文时常省掉限定结论范围的细节，过度概括 | 论文 | https://arxiv.org/abs/2504.00025 摘要 | 开 | 片子、Deeper |
| 3 | Maynez 等 2020：抽象式摘要模型生成的内容里常有原文没有依据的部分 | 论文（较早的模型） | https://arxiv.org/abs/2005.00661 摘要 | 开 | Deeper、片子 |
| 4 | Tambon 等 2024：模型生成代码的缺陷模式包括 Missing Corner Case | 论文 | https://arxiv.org/abs/2403.08937 摘要 | 开 | 片子、Deeper |
| 5 | 记录：deepseek-flash 审同一份人工编写的模拟月报两次（只给报告、给原始资料），各一次；给资料时列出第 3、5、7、10 条，没指出第 2 条合计应为 370 | 一次记录 | `public/data/ship/review-ai.raw.json`，测试断言 | 推导 | 实验、押注题、正文 |
| 6 | 月报里的错与对：2、3、5、7 错，第 5 条的调研由出题人虚构，仅凭资料缺失只能判为未核实。其余对；第 10 条是建议 | 编的材料 | `review-ai-shop.ts`，测试 | 推导 | 实验 |
