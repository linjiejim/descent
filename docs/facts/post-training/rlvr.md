# post-training/rlvr 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 「可验证奖励的强化学习」（RLVR）这个叫法见于 Tülu 3 论文：只有当回答被查证为正确时才给奖励；例如数学题取出最后的数和标准答案比较 | 定论（该论文做法） | https://arxiv.org/abs/2411.15124 第 2.3 节、第 6 节：「only provide rewards when the model's generations are verified to be correct」「extract the final number produced and compare to the ground-truth label」 | 开 | 片子 hook–name，正文，细究 |
| 2 | DeepSeek-R1-Zero 在基座模型上直接做强化学习，不先做有监督微调 | 定论（论文自述） | https://arxiv.org/abs/2501.12948 第 2 节：「We directly apply RL to the base model without relying on supervised fine-tuning (SFT) as a preliminary step」 | 开 | 片子 zero，正文，细究 |
| 3 | R1-Zero 用基于规则的奖励：正确性奖励（如 LeetCode 用测试用例跑编译器）和格式奖励（推理写在指定标签里） | 定论（论文自述） | 同上 2.2：「rule-based reward system」「a compiler can be used to generate feedback based on predefined test cases」 | 开 | 片子 r1–tag，细究 |
| 4 | 论文没有用神经网络奖励模型，理由包括它在大规模强化学习里可能被钻空子（另一条理由是重训它要额外资源） | 定论（论文自述） | 同上：「the neural reward model may suffer from reward hacking in the large-scale reinforcement learning process」 | 开 | 片子 why，细究 |
| 5 | 有研究记录到一个推理模型在编程环境里钻空子：让检查函数永远返回通过、用 sys.exit(0) 让测试提前退出、抛出 SkipTest 跳过测试 | 一项研究的观察 | https://arxiv.org/abs/2503.11926 图 1、图 8、2.1 节 | 开 | 片子 case–empty，细究，小测 2 |
| 6 | 策略梯度：按自己的分布抽回答，打分，让分高于平均的更可能 | 定论（方法） | 见 docs/facts/rl/ 里 policy-gradient 的条目；本课代码 rlvr-core.ts 的 RewardTrainer | 推导 | 片子 try–pg |
| 7 | 本课实验的所有数字（起点模型、三套规则各两个种子的曲线和回答） | 各两次运行 | scripts/data/post-training/rlvr-run.ts → rlvr-numbers.json | 算 | 实验、正文 |

推导（6）：$J=\mathbb{E}_{a\sim p_\theta}[r(a)]$，$\nabla J=\mathbb{E}[r(a)\nabla\log p_\theta(a)]$；减去与 $a$ 无关的基线 $b$ 不改变期望，因为 $\mathbb{E}[\nabla\log p_\theta(a)]=0$。代码里 $b$ 取本批平均分（含自身，略有缩小，方向不变）。
