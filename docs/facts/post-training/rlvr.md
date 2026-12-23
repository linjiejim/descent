# post-training/rlvr 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 「可验证奖励的强化学习」（RLVR）这个叫法见于 Tülu 3 论文：只有当回答被查证为正确时才给奖励；例如数学题取出最后的数和标准答案比较 | 定论（该论文做法） | https://arxiv.org/abs/2411.15124 第 2.3 节、第 6 节：「only provide rewards when the model's generations are verified to be correct」「extract the final number produced and compare to the ground-truth label」 | 开 | 片子 hook–name，正文，细究 |
| 2 | DeepSeek-R1-Zero 在基座模型上直接做强化学习，不先做有监督微调 | 定论（论文自述） | https://arxiv.org/abs/2501.12948 第 2 节：「We directly apply RL to the base model without relying on supervised fine-tuning (SFT) as a preliminary step」 | 开 | 片子 zero，正文，细究 |
| 3 | R1-Zero 用基于规则的奖励：正确性奖励（如 LeetCode 用测试用例跑编译器）和格式奖励（推理写在指定标签里） | 定论（论文自述） | 同上 2.2：「rule-based reward system」「a compiler can be used to generate feedback based on predefined test cases」 | 开 | 片子 r1–tag，细究 |
| 4 | R1-Zero 这一步没用神经网络奖励模型，理由包括它在大规模强化学习里可能被钻空子。正式版 R1 后续训练一般任务也用了奖励模型 | 定论（论文自述） | 同上，R1-Zero 奖励设计与正式版的全场景强化学习两节。「the neural reward model may suffer from reward hacking in the large-scale reinforcement learning process」 | 开 | 片子 why，细究 |
| 5 | 有研究记录到一个推理模型在编程环境里钻空子：让检查函数永远返回通过、用 sys.exit(0) 让测试提前退出、抛出 SkipTest 跳过测试 | 一项研究的观察 | https://arxiv.org/abs/2503.11926 图 1、图 8、2.1 节 | 开 | 片子 case–empty，细究，小测 2 |
| 6 | 策略梯度：按自己的分布抽回答，打分，高于整批平均分的回答往概率上升的方向推，低于平均分的反过来。合并后单个 token 的概率未必按该方向变化 | 定论（方法） | 见 docs/facts/rl/ 里 policy-gradient 的条目；本课代码 rlvr-core.ts 的 RewardTrainer | 推导 | 片子 try–pg |
| 7 | 起点先模仿示范，随后 300 步只给规则分。每个检查点每题答 5 次，练过的 400 次、留出的 100 次。只查算式成立最终给分 399/400、398/400，只查抄题两次均 400/400 | 各两次运行 | scripts/data/post-training/rlvr-run.ts → rlvr-numbers.json | 算 | 实验、正文 |

推导（6）：$J=\mathbb{E}_{a\sim p_\theta}[r(a)]$，$\nabla J=\mathbb{E}[r(a)\nabla\log p_\theta(a)]$；减去与 $a$ 无关的基线 $b$ 不改变期望，因为 $\mathbb{E}[\nabla\log p_\theta(a)]=0$。代码里 $b$ 取本批平均分（含自身，独立采样时梯度估计的期望缩为原来的 63/64）。每步有放回抽题 64 次，权重为 $(r_i-\bar r)/64$。单题全错但批均分为 0.5 时，错答权重为 −0.0078125。整批同分时所有权重才都为零，Adam 仍可能受历史梯度影响。

奖励黑客指利用评分漏洞拿高分却没完成目标，见第 5 条。Adam 的分母见 src/engine/optim.ts，实验将 ε 从默认 1e-8 调到 1e-4，减小二阶矩很小时的更新幅度。没有默认 ε 的对照记录。
