# 事实底稿：ship/alignment

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Gao、Schulman、Hilton（2022）：对代理奖励模型优化过头会损害「金标准」表现，论文称之为过度优化并用古德哈特定律描述 | 论文 | https://arxiv.org/abs/2210.10760 摘要 | 开 | 片子、Deeper |
| 2 | 古德哈特定律的常见说法：指标成为目标后就不再是好指标（课文写法：一个指标被使劲优化后不再能代表原本要量的东西） | 经验规律 | 同上（摘要引 Goodhart） | 开 | 片子、正文 |
| 3 | Anthropic RSP 自称 "A voluntary framework for addressing catastrophic risks from advanced AI systems"，写有 AI 研发自动化、化学生物武器相关能力门槛；版本 3.4，2026-07-08 生效 | 官方文件 | https://www.anthropic.com/responsible-scaling-policy | 开 | 正文、片子 |
| 4 | OpenAI Preparedness Framework（2025-04-15 版）跟踪生物与化学、网络安全、AI 自我改进三类，High 和 Critical 两档；High 部署前要有充分降低风险的防护 | 官方文件 | https://openai.com/index/updating-our-preparedness-framework/ | 开 | 正文、片子 |
| 5 | Google DeepMind Frontier Safety Framework 的 Critical Capability Levels：没有缓解措施时，达到该能力的前沿模型可能带来更高的严重伤害风险；2026-04-17 更新 | 官方文件 | https://deepmind.google/blog/strengthening-our-frontier-safety-framework/ | 开 | 正文、片子 |
| 6 | 国际 AI 安全报告 2026：部署前测试的表现不能可靠预测真实世界的用处或风险（评测缺口）；多数风险管理举措仍是自愿的；2025 年有 12 家公司发布或更新了前沿安全框架 | 多国专家报告 | https://internationalaisafetyreport.org/publication/international-ai-safety-report-2026 | 开 | 正文、片子 |
| 7 | 小世界的数：w=0.5 时真实价值在挑 16 个时最高，4096 个时低于随手一个；w=0 时单调升 | 示意，代码现算 | `alignment-core.ts` 和测试 | 推导 | 实验、押注题 |
