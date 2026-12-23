# 事实底稿：agent-systems/agent-evals

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 50% 时间跨度：AI 有 50% 成功率能完成的任务，人类通常要花多久 | 定论（该定义） | https://arxiv.org/html/2503.14499 | 开（摘要节 "the time humans typically take to complete tasks that AI models can complete with 50% success rate"） | 片子、正文 |
| 2 | 前沿模型的时间跨度长期总体变长，该论文估计时间跨度每 207 天翻一番（约 7 个月） | 主流看法，随任务集变化 | 同上（3.2 节） | 开 | Deeper |
| 3 | TH2 可验证子集上公开前沿模型最高约 27 小时；合并估计每 3.61 个月翻一番（95% CI 2.08–4.94） | 该机构估计 | https://metr.substack.com/p/2026-11-20-q4-2026-capability-update | 开 | `<Dated>` |
| 4 | 人类用时只有 9% 直接来自实测；METR 称估计带很大猜测成分 | 该机构自述 | 同上 | 开 | Deeper |
| 5 | task、trial、grader、transcript、outcome、pass@k（至少一次成功的题占比）、pass^k（每次都成功的题占比）的含义；读轨迹才能知道打分是否公平 | 定论（该文定义） | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | 开 | 片子、小测 |
| 6 | OpenAI 2026-02-23：138 道 o3 常错题里 59.4% 有实质问题；受测前沿模型都能复现部分原始修复 | 该公司审计 | https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/ | 开 | 片子、Deeper |
| 7 | 记录：deepseek-flash，温度 1，两种配置各 10 次，共 60 次调用；不带计算器共 20 次调用，10/10（上限 3）；带计算器共 40 次调用，1/10（上限 4，9 次到上限，末次计算请求未执行、未给金额），成功的那次是第 1 次 | 本课实测 | `agent-evals.test.tsx` | 开 | 实验、正文 |
| 8 | 区间用 Wilson 公式（z=1.96） | 推导 | 中心 $(\hat p+z^2/2n)/(1+z^2/n)$，半宽 $z\sqrt{\hat p(1-\hat p)/n+z^2/4n^2}/(1+z^2/n)$；把 $|\hat p-p|\le z\sqrt{p(1-p)/n}$ 解成 $p$ 的二次不等式即得 | 推导 | 实验 |
