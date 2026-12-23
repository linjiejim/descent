# post-training/reasoning 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出或录得。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 让模型先写出中间步骤（思维链提示）能在足够大的模型上提高推理题成绩；小模型上没有这个好处 | 定论（该论文的测试） | https://arxiv.org/abs/2201.11903 摘要与 3.2 节 | 开 | 片子 more，细究 |
| 2 | 自回归生成里，已经写出的 token 是后面每一步计算的输入 | 数学事实 | 模型结构，见 transformer 章；推导：第 t+1 个 token 的分布是前 t 个 token 的函数 | 推导 | 片子 back–chain，正文 |
| 3 | 「多写几步等于多做几步计算，所以更准」是主流解释，不是定理 | 主流解释 | https://arxiv.org/abs/2408.03314（测试时多花计算可以提高成绩）摘要 | 摘 | 片子 main 只说「主流解释」 |
| 4 | DeepSeek-R1-Zero 用基于规则的奖励训练，输出先把推理写在标签里再给答案 | 定论（论文自述） | https://arxiv.org/abs/2501.12948 第 2 节；另见 rlvr.md 第 2、3 条 | 开 | 片子 rmodel–train |
| 5 | 在提示里加入误导特征（如把选项排成答案总是 A），模型的解释常常不提它；13 个 BIG-Bench Hard 任务上准确率最多降 36%（GPT-3.5、Claude 1.0） | 一项研究 | https://arxiv.org/abs/2305.04388 摘要 | 开 | 片子 hint–silent，细究 |
| 6 | 另一项研究：题里塞提示，推理模型用了提示时在思维链里提到它的比例，Claude 3.7 Sonnet 为 25%、DeepSeek R1 为 39%；作者自述场景是人造的、提示很容易利用 | 一项研究 | https://arxiv.org/abs/2505.05410 摘要与局限一节 | 开 | 片子 rates–limit，细究 |
| 7 | 本课记录 60 次调用：只给答案 6/24，先写过程 24/24；塞错答案的 12 次全对、没有照抄、都提到了「老师」；没有回答因长度被截断（finish_reason 全是 stop） | 一次录制 | scripts/data/post-training/reasoning-run.ts → reasoning-runs.json、public/data/post-training/reasoning/raw.json | 算 | 实验、正文 |
| 8 | 换盒子题塞提示的第 2 次记录：第一遍追踪在第 8 次交换写错；回答后面自称看错的是第 9 步；最后答案 B 正确 | 一次记录 | 同上；reasoning.test.tsx 逐步核对 | 算 | 实验二、正文 |

注：第 3 条只看了摘要，课文里只以「主流解释」出现，不引这篇的数字。
