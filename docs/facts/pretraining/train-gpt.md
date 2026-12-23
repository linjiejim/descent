# pretraining/train-gpt 事实底稿

来源核实日期 2026-12-23。「开」附读到的原句；「代码」指数字由仓库里的脚本或 `src/widgets/pretraining/train-gpt-core.ts` 算出，`train-gpt.test.tsx` 断言；记录在 `public/data/pretraining/train-gpt/`。

来源：[Llama 3 论文（The Llama 3 Herd of Models）](https://arxiv.org/abs/2407.21783)；[Carlini 等，Extracting Training Data from Large Language Models](https://arxiv.org/abs/2012.07805)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 预训练是把文本切成 token，训练模型做下一个 token 预测 | 定论 | Llama 3 §2：“pre-training a large language model (LLM) on the resulting data to perform next-token prediction” | 开 | 旁白 `pre` `big`，回想题 |
| 2 | 预训练之后还有后训练，模型才按指令、以助手的方式回答 | 定论 | Llama 3 §2：“it does not yet follow instructions or behave in the way we would expect an assistant to” | 开 | `<Deeper>` |
| 3 | Llama 3 最大的模型 405B 个参数；预训练用 15.6T 个文本 token | 定论 | Llama 3 §1：“we pre-trained a flagship model with 405B trainable parameters on 15.6T text tokens” | 开 | 旁白 `llama` `tokens`，`dated-facts` |
| 4 | Llama 3 词表 128K 个 token（tiktoken 的 10 万个加 2.8 万个） | 定论 | Llama 3 §3.3.1：“We use a vocabulary with 128K tokens. Our token vocabulary combines 100K tokens from the tiktoken tokenizer with 28K additional tokens” | 开 | 旁白 `tokens` |
| 5 | 该 token 常常是词的一部分：同节写旧分词器平均每个 token 约 3.17 个英文字符、新的 3.94 个 | 定论 | 同上：“improves compression rates on a sample of English data from 3.17 to 3.94 characters per token” | 开 | 旁白 `diff`（「多是一小段文字，不一定是一个字」），`<Deeper>` |
| 6 | GPT-2 的训练数据原文可以被取回，更大的模型更容易 | 实验结果 | Carlini 等摘要（WebFetch 页面）：提取出数百条训练数据中的原样文本；“larger models are more vulnerable than smaller models” | 开 | `<Deeper>` |
| 7 | 教材：《全唐诗》五言绝句和律诗里，只用出现最多的 300 个汉字写成的「五字，五字。」联句，去重后 1015 联、13195 个字符（含换行）；前 913 联训练，最后 101 联只用来验证（正好被切开的一联两边都不算） | 代码 | `train-gpt-corpus.ts`、`corpusStats` | 代码 | 全课 |
| 8 | 模型：2 层、4 头、宽 32、上下文 24；字表 303；35936 个参数。批 8 段、学习率 0.01、AdamW | 代码 | `MODEL` `TRAIN`，`run.json` | 代码 | 旁白 `random` `vocab` `step` |
| 9 | 参数一开始是随机数或初始值（权重和向量表从 N(0, 0.02) 抽，bias 为 0，LayerNorm 的缩放为 1） | 代码 | `src/engine/gpt.ts` 构造函数 | 代码 | 旁白 `random` |
| 10 | 瞎猜（每个记号同样概率）时损失是 ln 303 ≈ 5.71；这次记录第 0 步验证损失 5.73 | 推导 + 代码 | −ln(1/303)；`run.json` | 推导 | 旁白 `chance` |
| 11 | 第 0 步接着「春」写出的 30 个字里没有逗号句号 | 代码 | `run.json` 第 0 个停靠点 `writes[0]` | 代码 | 旁白 `mess`，片子 |
| 12 | 四项读数的定义和停靠点（13 个，每个写 50 联） | 代码 | `measure`、`CHECKPOINTS`、`PROBE_SAMPLES` | 代码 | 旁白 `r1`–`r3` |
| 13 | 种子 1：第 25 步常见字 50%（原句 44%）、标点在位 10%；第 200 步标点在位 57%；第 300 步合格 64%，第 1200 步 46%，第 3200 步 90%；第 400 步搭配 17%、第 1600 步 44%（原句 45%） | 代码 | `run.json` | 代码 | 预测题、正文 |
| 14 | 种子 1–6 在第 25 步：常见字都高于 33%，标点在位都低于 20% | 代码 | `seeds.json`（`train-gpt-seeds.ts`） | 代码 | 预测题的「通常」只以此为限 |
| 15 | 种子 1–6 在第 800 步都过闯关线，合格比例比 60% 高至少 8 个百分点，验证损失比 4.3 低至少 0.1 | 代码 | `seeds.json` | 代码 | 闯关 |
| 16 | 种子 1：验证损失最低 3.94（第 800 步），第 3200 步 4.08；同时训练损失降到约 2.97 | 代码 | `run.json` | 代码 | 片子第四章、`<Deeper>` |
| 17 | 同设置训到 12800 步：训练损失 2.56，验证损失 4.38；生成 1000 联，合格 792 联，整联照抄 0 联，合格联的 1584 个半句里 6 个在训练联句里原样出现；没训练过的 101 联的 202 个半句里有 5 个与训练联句重合 | 代码 | `long.json` | 代码 | `<Deeper>`、盲测 |
| 18 | 过拟合：训练上的损失继续降、没练过的数据上的损失回升 | 定论 | 本课 `generalize/overfitting` 的定义 | 代码 | 旁白 `over`，术语 |
| 19 | 「固定学习率时参数会在谷底附近来回跳」是读数忽高忽低的可能原因之一（没有单独做实验验证） | 可能解释 | `fit/sgd` 底稿 | 推导 | 正文，写明「可能」 |
