# post-training/preference 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | RLHF（InstructGPT）：标注员比较输出，训练奖励模型预测人更喜欢哪个，再用强化学习（PPO）按奖励优化，加对 SFT 模型的 KL 惩罚 | 定论（该论文做法） | https://arxiv.org/abs/2203.02155 「We then train a reward model to predict the human-preferred output」「per-token KL penalty from the SFT model」 | 开 | 片子 rlhf，细究 |
| 2 | 对齐到的是特定一群人（主要是标注员和研究者）陈述的偏好 | 定论（论文自述） | 同上 | 开 | 片子 who，细究 |
| 3 | DPO 直接用偏好对训练语言模型，不单独拟合奖励模型、不做强化学习；损失是对参照模型对数概率比之差取 -ln σ(β·) ；参照一般用 SFT 模型 | 定论 | https://arxiv.org/abs/2305.18290 式 (7) 及正文 | 开 | 片子 dpo，细究，小测 2 |
| 4 | 人和偏好模型都偏爱与用户观点一致的回答，有时选写得有说服力的附和回答而不是正确的 | 一项研究的结果 | https://arxiv.org/abs/2310.13548 摘要 | 开 | 片子 syco，小测 1 |
| 5 | 本课记录：训练前每句景物字 1.81、人事字 0.97；规则「爱写景」10 对三次 1.63–2.28，199 对三次 2.30–2.41；「爱写人」10 对 1.00–1.22，174 对 1.32–1.45 | 各三次运行 | scripts/data/post-training/preference-run.ts → preference-numbers.json | 算 | 预测题、实验 |
| 6 | 本课实验：30 步、学习率 0.0002、β 0.5，10 对时挑中与落选的对数概率差全部上升 | 一次运行 | preference.test.tsx | 算 | 实验 |
