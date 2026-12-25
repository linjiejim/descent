# 进度台账

主理人维护，别人不改。流程见 [PIPELINE.md](PIPELINE.md)。状态：待写 → 在写 → 待核 → 待修 → 待合 → 已合（片子未配音）/ 已合（已配音）。

批次：样板课 3 节、试点 2 节（2026-12-05、12-07）；第一批 31 节（序章、数学补给、阶段一、阶段二）2026-12-08 全部合并，按章通读过，片子都还没配音。2026-12-23 Jim 定：片子不配音，做成字幕片（下文「片子未配音」就是字幕片，不是欠账）；第二批 84 节（阶段三到阶段八）2026-12-24 全部合并，按章统一审查和修改，再按阶段通读。

三段真配音的片子（`fit/gradient-descent`、`attention/qkv`、`agent/loop`）各有一句旁白等重新配音时改，正文里条件都写全了：「梯度指向损失上升最快的方向」少了「梯度不为零时」；`spread` 一句的「随机的」应是相互独立、均值 0、方差 1；「它能做的，只有输出文字」说得太窄。

2026-12-25 按 Jim 的意见压缩前 34 节（序章、数学补给、阶段一、阶段二）：正文、题目、细究的中位数从 690、915、882 字降到 435、502、307 字，实验、数据和片子没动（`start/map` 的字幕改了三句过时的话）。同时加了短路线、课时脚本和 6 处通向其他课程的链接。底稿没有跟着删，里面有的条目正文已经不用了。

## 序章（`prologue`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `start/play` | 先玩五分钟 | 已合（片子未配音） | 不放片子（NO_FILM）；第一批；Opus 主笔，Codex 核查 26 条（事实类 6 条）和复核，Sonnet 修订两轮，主理人终审 |
| `start/map` | 全课地图 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 36 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审 |

## 预备 · 数学补给（`prereq`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `math/vectors` | 向量与点积 | 已合（片子未配音） | 试点；核查 19 条，无事实错误；回想题已按章通读对过 |
| `math/matrices` | 矩阵 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 33 条（事实类 4 条）和复核，Sonnet 修订两轮，主理人终审 |
| `math/derivatives` | 导数 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 36 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审 |
| `math/chain-rule` | 偏导、梯度与链式法则 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 38 条（事实类 9 条）和复核，Sonnet 修订两轮，主理人终审 |
| `math/probability` | 概率与分布 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 37 条（事实类 6 条）和复核，Sonnet 修订一轮（复核无遗留），主理人终审 |
| `math/logs-entropy` | 对数、信息量与交叉熵 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 36 条（事实类 4 条）和复核，Sonnet 修订两轮，主理人终审 |
| `math/statistics` | 抽样与估计 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 35 条（事实类 11 条）和复核，Sonnet 修订两轮，主理人终审；一个把期望题数和实际题数混用的例子已删 |
| `math/high-dimensions` | 高维空间的直觉 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 35 条（事实类 11 条）和复核，Sonnet 修订两轮，主理人终审；「还是这一把点」已改成「同样的抽法」 |

## 一 · 机器怎么学（`learn`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `fit/model` | 模型就是带旋钮的函数 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 30 条（4 条事实类：条件没说全），Sonnet 两轮修订；回想题已按章通读对过 |
| `fit/loss` | 损失 | 已合（片子未配音） | 试点；核查 20 条，无事实错误；回想题已按章通读对过。2026-12-24 两个实验重做（先押后看、蒙眼再看地形图），Codex 核查 12 条已改，独立试玩一遍 |
| `fit/gradient-descent` | 梯度下降 | 已合（已配音） | 样板课 |
| `fit/sgd` | 小批量与随机性 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 33 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审 |
| `generalize/classification` | 从数字到类别 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 35 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审 |
| `generalize/decision-boundary` | 决策边界与特征 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 35 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审 |
| `generalize/overfitting` | 过拟合 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 32 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审 |
| `generalize/regularization` | 正则化与容量 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 34 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审 |
| `generalize/train-val-test` | 怎么算学会了 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 34 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审 |
| `classic/trees` | 决策树与集成 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 44 条（事实类 8 条）和复核，Sonnet 修订两轮，主理人终审 |
| `classic/unsupervised` | 没有标签也能学 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 32 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审 |
| `classic/which-model` | 什么时候不需要深度学习 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 41 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审 |

## 二 · 神经网络（`nn`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `neurons/neuron` | 一个神经元在算什么 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 38 条（事实类 8 条）和复核，Sonnet 修订两轮，主理人终审 |
| `neurons/nonlinearity` | 为什么要非线性 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 32 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审 |
| `neurons/depth` | 宽度与深度 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 33 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审 |
| `training/autograd` | 计算图 | 已合（片子未配音） | 第一批；Opus 主笔，Codex 核查 26 条（事实类 5 条）和复核，Sonnet 修订两轮，主理人终审；拧一下实验改名 AutogradNudgeLab（和 backprop 撞名） |
| `training/backprop` | 反向传播 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 32 条（事实类 6 条）和复核，Sonnet 修订两轮，主理人终审；Linnainmaa 1970 原文读不到，只按综述写「常被引为最早」 |
| `training/optimizers` | 优化器 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 34 条（事实类 10 条）和复核，Sonnet 修订两轮，主理人终审 |
| `training/deep-nets` | 深了为什么难训 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 35 条（事实类 9 条）和复核，Sonnet 修订两轮，主理人终审 |
| `training/debugging` | 训练诊断 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 37 条（事实类 7 条）和复核，Sonnet 修订两轮，主理人终审；救援实验改名 DebugRescueLab（和 deep-nets 撞名） |
| `representations/embeddings` | 把意思变成坐标 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 36 条（事实类 6 条）和复核，Sonnet 修订两轮，主理人终审 |
| `representations/cnn` | 卷积 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 40 条（事实类 10 条）和复核，Sonnet 修订两轮，主理人终审 |
| `representations/rnn` | 循环网络 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 36 条（事实类 9 条）和复核，Sonnet 修订两轮，主理人终审；事实错误 1 处已改（每步变化率是相乘，旁白写成相加） |
| `representations/seq2seq` | 瓶颈与注意力的由来 | 已合（片子未配音） | 第一批；Sonnet 主笔，Codex 核查 33 条（事实类 4 条）和复核，Sonnet 修订两轮，主理人终审；Cho 2014 原文前后写的翻译方向不一，旁白不写方向 |

## 三 · Transformer（`transformer-stage`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `tokens/tokenization` | 分词 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `tokens/embedding-table` | 向量表 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `tokens/position` | 位置 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `attention/attention-idea` | 按内容取信息 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `attention/qkv` | 查询、键、值 | 已合（已配音） | 样板课 |
| `attention/heads-mask` | 多头与因果掩码 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `attention/attention-cost` | 注意力的代价 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `transformer/block` | 一个 block | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `transformer/three-shapes` | 三种形态 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `transformer/count-params` | 数一数一个 GPT | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `transformer/modern-llm` | 现代大模型改了什么 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `transformer/efficient-attention` | 省钱的注意力与长上下文 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |

## 四 · 炼成大模型（`llm`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `pretraining/next-token` | 训练目标 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `pretraining/train-gpt` | 亲手训练一个小 GPT | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `pretraining/data` | 数据 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `pretraining/scale` | 规模 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `pretraining/in-context` | 训练出来了什么 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `inference/sampling` | 采样 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `inference/hallucination` | 幻觉从哪来 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `inference/kv-cache` | 推理为什么贵 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `inference/quantization` | 量化 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `inference/speculative` | 投机解码 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `inference/serving` | 从权重到服务 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `rl/reward` | 没有标准答案怎么学 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `rl/q-learning` | Q 学习 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `rl/policy-gradient` | 策略梯度 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `rl/rl-landmarks` | 从下棋到大模型 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/sft` | 指令微调 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/lora` | 高效微调 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/preference` | 偏好对齐 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/rlvr` | 可验证的奖励 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/reasoning` | 推理模型 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/distillation` | 蒸馏 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `post-training/character` | 模型的性格与规矩 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |

## 五 · 语言之外（`beyond-language`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `diffusion/generative` | 生成是什么 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `diffusion/denoising` | 学会去噪 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `diffusion/guidance` | 条件与引导 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `diffusion/latent-diffusion` | 文生图系统 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `diffusion/flow-matching` | 流匹配与少步采样 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `multimodal/vit` | 图像变成 token | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `multimodal/clip` | 对齐图文 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `multimodal/vlm` | 多模态大模型 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `multimodal/video-world` | 视频生成与世界模型 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |

## 六 · 看懂与衡量（`understand`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `interpretability/probing` | 模型里存了什么 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `interpretability/superposition` | 特征与叠加 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `interpretability/sae` | 稀疏自编码器 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `interpretability/circuits` | 回路与归因图 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `evals/noise` | 榜单差 1 分是不是噪声 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `evals/benchmarks` | 基准怎么坏掉 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `evals/judging` | 评生成质量 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `evals/your-evals` | 给自己的应用做评测 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |

## 七 · 把模型用起来（`apply`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `context/window` | 上下文窗口 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `context/prompting` | 提示怎么起作用 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `context/prompt-caching` | 提示缓存 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `context/context-engineering` | 上下文工程 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `context/context-rot` | 长上下文为什么会退化 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `retrieval/vector-search` | 向量检索 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `retrieval/rag` | 先查再答 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `retrieval/agentic-search` | 让模型自己去查 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `retrieval/rag-failures` | RAG 怎么坏、怎么评 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `retrieval/rag-or-finetune` | 微调、RAG 还是长上下文 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/loop` | Agent 是循环里的模型 | 已合（已配音） | 样板课 |
| `agent/tool-design` | 工具设计 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/protocols` | 协议 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/workflows` | 工作流还是 Agent | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/planning` | 规划与验证 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/agent-context` | 上下文是稀缺资源 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/memory-skills` | 记忆与技能 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/harness` | 驾驭层 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent/permissions` | 权限与隔离 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent-systems/multi-agent` | 多 Agent | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent-systems/computer-use` | 会用电脑的 Agent | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent-systems/long-running` | 长时间自主 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent-systems/super-agent` | 常驻 Agent 与「超级智能体」 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent-systems/agent-evals` | 评 Agent | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `agent-systems/agent-failures` | Agent 怎么出事 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `ship/prompt-injection` | 提示注入 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `ship/injection-defense` | 架构级防御 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接。2026-12-24 实验重做（四封信各装一道防线，结果是真实模型记录），Codex 核查 7 条已改 |
| `ship/cost-latency` | 成本与延迟 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `ship/alignment` | AI 安全 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `ship/review-ai` | 审 AI 的产出 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |

## 八 · 前沿（持续更新）（`frontier-stage`）

| 课 | 标题 | 状态 | 备注 |
| --- | --- | --- | --- |
| `frontier/beyond-attention` | 注意力之外 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `frontier/continual-learning` | 持续学习与记忆 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `frontier/ai-for-research` | AI 做科研 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `frontier/embodied` | 具身智能 | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |
| `frontier/agi-asi` | 从 AGI 到 ASI | 已合（片子未配音） | 第二批；Sonnet 主笔，Codex 按章审查，按意见修改，主理人看过差异；按章通读对过前后衔接 |


