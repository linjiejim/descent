# 事实底稿：ship/cost-latency

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | deepseek-flash 非高峰：输入命中缓存 0.003、未命中 0.15、输出 0.60 美元每百万 token | 一家标价，会变 | https://api-docs.deepseek.com/quick_start/pricing （2026-12-24 读） | 开 | 实验、dated-facts |
| 2 | deepseek-v4-pro 非高峰：0.022、0.66、1.98 美元每百万 token | 同上 | 同上 | 开 | 实验、dated-facts |
| 3 | 高峰时段价格是非高峰的两倍；高峰为周一至周五 UTC 01–04 和 06–10 点（中国节假日除外） | 同上 | 同上 | 开 | 实验、dated-facts |
| 4 | 费用按三类 token 数分别乘单价 | 定义 | 同上（价目表分三类） | 推导 | 正文、片子 |
| 5 | 首字等待：从发出请求到看到第一个生成 token 的时间；流式返回时之后逐个到达 | 定论 | `inference/serving` 底稿和术语条目 | 推导 | 片子、Deeper |
| 6 | 本节计时：flash 中位首字 286 ms、约 161 token/s；pro 739 ms、约 87 token/s（各 5 次，2026-12-24，本机经代理） | 一次小样本 | `public/data/ship/cost-latency.raw.json` | 推导 | 实验 |
| 7 | 过关方案每天 4.28 美元、不命中缓存 14.09 美元；回答从 200 到 800 token 费用 3.55 倍；固定说明、问题、难题比例是编的 | 示意的场景，算式现算 | `cost-latency-core.ts` 和测试 | 推导 | 正文、押注题 |
| 8 | 缓存按从开头起相同的前缀命中，不保证 | 一家的规则 | `context/prompt-caching` 底稿 | 开（见该底稿） | 片子、正文 |
