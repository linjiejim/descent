# pretraining/data 事实底稿

2026-12-24。「开」附读到的原句；「代码」指数字由 `scripts/data/pretraining/data-run.py` 算出，记录在 `public/data/pretraining/data/runs.json`，`data.test.tsx` 断言。

来源：[FineWeb（arXiv 2406.17557）](https://arxiv.org/html/2406.17557)；[Lee 等，Deduplicating Training Data Makes Language Models Better（arXiv 2107.06499）](https://arxiv.org/html/2107.06499)；[GPT-3（arXiv 2005.14165）](https://arxiv.org/html/2005.14165)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Common Crawl 是公开、持续更新的网页快照集合 | 定论 | FineWeb §2：“a publicly available and continually updated collection of website snapshots that has been running since 2007” | 开 | 旁白 `crawl` |
| 2 | FineWeb 由 96 个 Common Crawl 快照整理出约 15 万亿 token；流程含正文抽取、网址与语言过滤、质量与重复过滤、MinHash 去重 | 定论（限这个数据集） | FineWeb 摘要：“a 15-trillion token dataset derived from 96 Common Crawl snapshots”；§3.2–3.7 | 开 | 旁白 `fine` `filter`，`<Deeper>` |
| 3 | FineWeb-Edu 用训练出的教育质量分类器筛 FineWeb | 定论 | §4：“with an educational quality classifier” | 开 | 旁白 `edu` |
| 4 | FineWeb 的对照模型上，全局去重没有明显好处，每个快照内单独去重有帮助 | 实验结果（限他们的对照模型） | §3.4：全局去重的模型 “showed little improvement over a model trained on the non-deduplicated data”；图 5 说明 “deduplicating individually improves the average score” | 开 | 旁白 `notmore`，`<Deeper>` |
| 5 | FineWeb 团队没有采用 C4 的结尾标点过滤，因为删掉的数据太多 | 定论 | §3.5 | 开（经摘要式读取，原句未逐字抄） | 正文「代价」 |
| 6 | C4 里有一个 61 词的英文句子重复超过 6 万次 | 定论 | Lee 等摘要：“a single 61 word English sentence that is repeated over 60,000 times” | 开 | 旁白 `dup`，片子 |
| 7 | 该论文里去重后的模型输出背下的文本少了十倍 | 实验结果 | 摘要：“Deduplication allows us to train models that emit memorized text ten times less frequently” | 开 | 旁白 `deduppay` |
| 8 | 重复内容读得多，更容易被背下来 | 主流解释 | 同上，去重降低照背 | 开 | 旁白 `why` |
| 9 | GPT-3 的数据说明里写了污染风险，尝试删掉和评测题重合的内容，但过滤有漏洞，漏掉部分重合 | 定论（限这篇） | §2.2：“potential contamination of downstream tasks by having their test or development sets inadvertently seen”；“a bug in the filtering caused us to ignore some overlaps” | 开 | 旁白 `gpt3` `bug` |
| 10 | 实验的组成：干净联句 3000、副本 2970、杂碎 3000、考题 100 联各 10 份；8 种组合各训 600 步、3 种子；新联句 400 联 | 代码 | `data-run.py` | 代码 | 页面 |
| 11 | 这次的结果：无规则新联句损失 4.59；只去重 3.98；只去杂碎 4.48；只去考题 4.41。无规则考题末字猜对 55%、新联句 7%；只去重考题 7% | 代码（三个种子平均） | `runs.json` | 代码 | 预测题、正文 |
| 12 | 重复份数决定被抽到的次数：训练从文本随机抽片段 | 定论 | `data-run.py` 训练循环 | 代码 | 小测 |

「网页杂碎」「重复的副本」「混进来的考题」是脚本造的，页面和片子都写明或标「示意」。
