# 事实底稿：ship/alignment

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Gao、Schulman、Hilton（2022）：在合成实验中，代理分数提高，固定的金标准模型给的分数先升后降，未直接测用户满意度，论文称之为过度优化并用古德哈特定律描述 | 论文 | https://arxiv.org/abs/2210.10760 摘要 | 开 | 片子、Deeper |
| 2 | 指标和目标有偏差时，使劲优化可能让分数越来越高，目标反而越来越难达到。 | 经验规律 | 同上（摘要引 Goodhart） | 开 | 片子、正文 |
| 3 | Anthropic RSP 自称 "A voluntary framework for addressing catastrophic risks from advanced AI systems"，区分公司防护计划和行业建议，写有 AI 研发自动化、化学生物武器相关能力门槛；版本 3.4，2026-07-08 生效 | 官方文件 | https://www.anthropic.com/responsible-scaling-policy | 开 | 正文、片子 |
| 4 | OpenAI Preparedness Framework（2025-04-15 版）跟踪生物与化学、网络安全、AI 自我改进三类，High 和 Critical 两档；High 部署前要有充分降低风险的防护 | 官方文件 | https://openai.com/index/updating-our-preparedness-framework/ | 开 | 正文、片子 |
| 5 | Google DeepMind Frontier Safety Framework 的 Critical Capability Levels：没有缓解措施时，达到该能力的前沿模型可能带来更高的严重伤害风险；2026-04-17 更新 | 官方文件 | https://deepmind.google/blog/strengthening-our-frontier-safety-framework/ | 开 | 正文、片子 |
| 6 | 国际 AI 安全报告 2026：部署前测试的表现不能可靠预测真实世界的用处或风险（评测缺口）；多数风险管理举措仍是自愿的；2025 年有 12 家公司发布或更新了前沿安全框架 | 多国专家报告 | https://internationalaisafetyreport.org/publication/international-ai-safety-report-2026 | 开 | 正文、片子 |
| 7 | 小世界的数：目标值 = 有用 − 0.5 × 讨好。打分 = 有用 + w × 讨好。w=0.5 时，在滑块提供的档位中，平均目标值在每次抽 16 个时最高，4096 个时低于随手一个；w=0 时单调升 | 示意，代码现算 | `alignment-core.ts` 和测试 | 推导 | 实验、押注题 |
