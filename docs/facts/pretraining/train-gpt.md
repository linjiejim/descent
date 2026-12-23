# pretraining/train-gpt 事实底稿

来源核实日期 2026-12-23，修订时 2026-12-24 补开。「开」附读到的原句；「代码」指数字由仓库里的脚本或 `src/widgets/pretraining/train-gpt-*.ts` 算出，`train-gpt.test.tsx` 断言；记录在 `public/data/pretraining/train-gpt/`。

来源：[Llama 3 论文（The Llama 3 Herd of Models）](https://arxiv.org/pdf/2407.21783)；[Carlini 等，Extracting Training Data from Large Language Models，USENIX Security 2021](https://www.usenix.org/system/files/sec21-carlini-extracting.pdf)；[Goodfellow 等《Deep Learning》第 7 章](https://www.deeplearningbook.org/contents/regularization.html)；[PyTorch 教程 Saving and Loading Models](https://docs.pytorch.org/tutorials/beginner/saving_loading_models.html)。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Llama 3 的预训练是把文本切成 token，训练模型做下一个 token 预测 | 定论（限这一系列） | Llama 3 §2：“pre-training a large language model (LLM) on the resulting data to perform next-token prediction” | 开 | 旁白 `pre` `big`，回想题 |
| 2 | Llama 3 预训练之后还做后训练，让模型更符合助手的要求 | 定论（限这一系列） | Llama 3 §2：“it does not yet follow instructions or behave in the way we would expect an assistant to” | 开 | `<Deeper>` |
| 3 | Llama 3 最大的模型 405B 个参数；预训练用 15.6T 个文本 token | 定论 | Llama 3 §1：“we pre-trained a flagship model with 405B trainable parameters on 15.6T text tokens” | 开 | 旁白 `llama` `tokens`，`dated-facts` |
| 4 | Llama 3 词表 128K 个 token（tiktoken 的 10 万个加 2.8 万个） | 定论 | Llama 3 §3.2（第 7 页，表 3 下）：“We use a vocabulary with 128K tokens. Our token vocabulary combines 100K tokens from the tiktoken tokenizer with 28K additional tokens” | 开 | 旁白 `tokens` |
| 5 | Llama 3 的 token 和汉字不一定一一对应 | 定论（只说不一定） | Llama 3 §3.2 第 7 页：词表沿用 tiktoken 再加 2.8 万个，一个 token 可以跨多个字符（“3.94 characters per token”是英文样本均值，不能推出中文或词边界） | 开 + 推导 | 旁白 `diff`，`<Deeper>` |
| 6 | 在 Carlini 等比较的几种 GPT-2 里，较大的模型能取回更多训练原文 | 实验结果（限这几种模型） | 正文 §6.5 表 4：同一批插入的网址，XL（15 亿参数）取出 33 次以上的全部，Medium 取出一半，Small（1.17 亿）一个也没有；§9：“larger language models consistently memorized more training data than smaller LMs” | 开 | `<Deeper>` |
| 7 | 语料：只合并统计《全唐诗》里五言绝句和五言律诗的字频，只用排名前 300 个汉字写成的「五字，五字。」联句，去重后 1015 联、13195 个字符（含换行）。训练器按字符切最后一成：训练部分 11876 = 913×13+7，留出部分 1319 = 101×13+6，正好切开 1 联。整联统计（照抄、搭配参照）只用 913 联训练联句和 101 联完整留出联句；损失取样两边都保留切开的片段 | 代码 | `train-gpt-corpus.ts`、`corpusStats`、`GPTTrainer` | 代码 | 旁白 `split`，片子 |
| 8 | 模型：2 层、4 头、宽 32、上下文 24；字表 303（300 个汉字加「，」「。」换行）；35936 个参数。批 8 段、学习率 0.01、AdamW | 代码 | `MODEL` `TRAIN`，`run.json` | 代码 | 旁白 `random` `vocab` `step` |
| 9 | 初始参数部分随机、部分固定：向量表和多数权重从 N(0, 0.02) 抽，两类残差投影从 N(0, 0.02/√(2×2)=0.01) 抽；bias 全为 0，LayerNorm 的缩放全为 1 | 代码 | `src/engine/gpt.ts` 构造函数 | 代码 | 旁白 `random` |
| 10 | 每个 token 机会相等时损失是 ln 303 ≈ 5.71；这次记录第 0 步验证损失 5.73 | 推导 + 代码 | −ln(1/303)；`run.json` | 推导 | 旁白 `chance` |
| 11 | 第 0 步接着「春」写到换行或含开头共 30 个 token，里面没有逗号句号 | 代码 | `continueOpening`，`run.json` 第 0 个停靠点 `writes[0]` | 代码 | 旁白 `mess`，片子 |
| 12 | 每个停靠点试写 50 次（每次从换行起写 13 个 token）。合格 = 前 12 个是「五字，五字。」且第 13 个是换行；常见字 = 写出的汉字里属于 913 联完整训练联句中最常用 50 字的比例；标点在位 = 100 个位置（50 次 × 第 6、12 位）里对的比例；搭配见过 = 相邻两字（不跨标点和换行）在训练联句里出现过的比例。停靠点 13 个 | 代码 | `coupletOf`、`measure`、`probe`、`CHECKPOINTS`、`PROBE_SAMPLES` | 代码 | 旁白 `r1`–`r3`，页面 |
| 13 | 种子 1，三项的「原句」均指留出的 101 联完整原句：常见字第 25 步 50%（原句 44%）首次达到原句的九成；标点在位（原句 100%）第 1600 步 92% 首次过 90%；搭配第 1600 步 44%（原句 45%）首次过原句九成。合格第 300 步 64%，第 1200 步 46%，第 3200 步 90% | 代码（只看停靠点） | `run.json`，`FIRST`（`TrainGptNum.tsx`） | 代码 | 预测题、正文、小结 |
| 14 | 种子 1–6 在第 25 步：常见字都高于 33%，标点在位都低于 20% | 代码 | `seeds.json` | 代码 | 底稿备查 |
| 15 | 种子 1–6 在第 800 步都过闯关线，合格比例比 60% 高至少 8 个百分点，验证损失比 4.3 低至少 0.1 | 代码 | `seeds.json` | 代码 | 闯关 |
| 16 | 种子 1：验证损失最低 3.94（第 800 步），第 3200 步 4.08。训练损失在实验和片子里都是截至该步最近 25 步的批损失均值（从第 25 步起），第 3200 步 2.98；`long.json` 里另有固定 16 批训练文本上的评估（第 3200 步 2.97），两者不是同一个量 | 代码 | `trainLossAt`、`run.json`、`long.json` | 代码 | 片子第四章 |
| 17 | 同设置训到 12800 步：同样固定 16 批的训练损失 2.56，验证损失 4.38；试写 1000 次，合格 791 联，整联照抄 0 联，1582 个半句里 6 个在训练联句里原样出现；没训练过的 101 联的 202 个半句里有 5 个重合。这只说明这批抽样的重合情况 | 代码 | `long.json` | 代码 | `<Deeper>`、盲测 |
| 18 | 训练误差持续下降、验证误差开始回升，是过拟合（该提前停止）的典型信号；看的是两条线的趋势，不是单次读数 | 定论 | 《Deep Learning》§7.8 与图 7.3：“training error decreases steadily over time, but validation set error begins to rise again” | 开 | 旁白 `over`，正文、Quiz |
| 19 | 小批次不同，算出的更新方向会波动。合格率起伏的原因这次没有验证 | 定论（前半） | `getBatch` 每步随机抽 8 段 | 代码 | 正文 |
| 20 | 每步从训练文本里随机抽 8 段各 24 个 token，目标是错开一位的文本；损失是给正确 token 的概率取 −ln 后对 8×24 个位置取平均 | 定论 | `getBatch`（`src/engine/data.ts`）、`crossEntropy`（`src/engine/ops.ts`） | 代码 | 旁白 `step` `loss`，回想题，`<Deeper>` |
| 21 | 一步更新：反向传播、梯度裁剪、AdamW 按梯度更新参数。目标是降低损失，不保证每一步都降，也不保证每个数都变 | 定论 | `GPTTrainer.trainStep`（`src/engine/train.ts`） | 代码 | 旁白 `update` |
| 22 | 时间轴上的续写：同一开头、每个停靠点同一串随机数；换训练种子会换初始参数、抽批和验证片段，续写的随机数不变 | 定论 | `continueOpening`、`probe`（固定种子 `PROBE_SEED`）、`GPTTrainer` 构造函数 | 代码 | 页面 |
| 23 | 累计读入 = 8 × 24 × 3200 = 614400 个 token（含重复） | 推导 | 由 8、20 | 推导 | 旁白 `ours`，`<Deeper>` |
| 24 | 工程里的 checkpoint 是训练状态快照；要接着训时，除模型权重外还常存优化器状态 | 定论 | PyTorch 教程 “Saving & Loading a General Checkpoint”：“It is important to also save the optimizer's state_dict” | 开 | 术语「停靠点」 |
| 25 | 「写一首」：开头只收 1 到 5 个词表内汉字，「，」「。」在词表里但不能当开头。从换行加读者的开头起，逐个按模型给出的概率抽下一个 token，到第二个换行停，最多续写 40 个 token，不保证写成两联合格联句；不筛选、不改。对照用同一训练种子的第 0 步模型（和训练器初始化完全相同）、同一开头、同一抽样种子。没有自己的模型时用记录里第 3200 步的权重（`model.json`） | 代码 | `train-gpt-poem.ts`、`TrainGptPoemLab.tsx` | 代码 | 页面、旁白 `compose` |
