# 事实底稿：context/prompt-caching

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | DeepSeek 的上下文缓存默认开启；后续请求只有完整匹配一个缓存前缀单元才算命中；尽力而为，不保证命中 | 定论（这一家） | https://api-docs.deepseek.com/guides/kv_cache | 开 | 片子、Deeper |
| 2 | 同页：缓存不再使用后会自动清掉，通常几小时到几天 | 定论（这一家） | 同上 | 开 | Deeper、正文 |
| 3 | 非高峰价 deepseek-flash 输入：命中 0.003、未命中 0.15 美元每百万 token；高峰价两倍（会过期，deepseek-flash-price） | 定论 | https://api-docs.deepseek.com/quick_start/pricing | 开 | 实验、Deeper |
| 4 | Anthropic：前缀顺序 tools → system → messages；用 cache_control 标出缓存到哪；改工具定义整个缓存失效 | 定论（这一家） | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | 开 | Deeper、片子 |
| 5 | 同页：默认 5 分钟；缓存用来减少处理时间和费用；写入 1.25 倍（5 分钟），读取一般 0.1 倍；缓存不影响输出 | 定论（这一家） | 同上 | 开 | Deeper |
| 6 | 记录：26 次调用。手册放最前的两种顺序，第 2 到 4 次命中 640（输入 828 到 831）；另外四种一直是 0；改开头一个词命中 0，原样再发 640 | 本课实测 | `prompt-caching-runs.json`、`prompt-caching.test.tsx` | 开 | 实验、正文 |
| 7 | 缓存命中的 token 仍是这次请求的输入，计入窗口 | 定论 | https://platform.claude.com/docs/en/build-with-claude/context-windows（"Cached prompt prefixes still occupy the context window"） | 开 | 正文、片子、小测 |
| 8 | DeepSeek 默认开启，不需要标记；Anthropic 要在请求里用 cache_control 标出 | 定论（各一家） | 同 1、4 | 开 | 片子 |
