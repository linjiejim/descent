# multimodal/video-world 事实底稿

- [S] OpenAI 2024-02-15，Video generation models as world simulators，https://openai.com/index/video-generation-models-as-world-simulators/
- [H] Ha & Schmidhuber 2018，World Models，https://arxiv.org/html/1803.10122
- [Ge] Bruce 等 2024，Genie: Generative Interactive Environments，https://arxiv.org/html/2402.15391
- [K] Kang 等 2024，How Far is Video Generation from World Model: A Physical Law Perspective，https://arxiv.org/html/2411.02385
- [算] `scripts/data/multimodal/video-train.py`（种子 1）→ `public/data/multimodal/video.json`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | Sora 先把视频压缩，再切成时空小块，当 Transformer 的 token | 定论（该报告） | [S] | 开：「we extract a sequence of spacetime patches which act as transformer tokens」 | 片、细究 |
| 2 | Sora 报告认为扩大视频生成模型是通向通用物理世界模拟器的有希望的路 | 有争议（厂商观点） | [S] | 开：「a promising path towards building general purpose simulators of the physical world」 | 片、细究 |
| 3 | 同一报告承认它对很多基本相互作用的物理模拟不准，比如玻璃碎裂 | 定论（该报告） | [S] | 开：「it does not accurately model the physics of many basic interactions, like glass shattering」 | 片、细究 |
| 4 | Ha 与 Schmidhuber 2018 让模型预测下一步的压缩状态，智能体在模拟环境里训练，无需逐帧生成画面 | 定论 | [H] §4–5 | 开：「the role of the M model is to predict the future」「train our agent entirely inside of its own hallucinated dream」 | 片、细究 |
| 5 | Genie 从没有动作标注的网络视频里无监督训练，生成的画面可按动作控制 | 定论（该论文） | [Ge] 摘要 | 开：「trained in an unsupervised manner from unlabelled Internet videos」「action-controllable」 | 片、细究 |
| 6 | Kang 等在二维运动和碰撞视频上训扩散视频模型：分布内几乎完美，组合泛化随规模改善，分布外失败；表现像照着最近的训练例子办；只靠扩大规模不够 | 有争议（一组实验） | [K] 摘要 | 开：「perfect generalization within the distribution … failure in out-of-distribution scenarios」「case-based」 | 片、细究 |
| 7 | 本课小网络只看坐标、只练单步预测；训练速度范围内 500 段的位置偏差中位数：第 3 帧 0.0002、第 11 帧 0.01、第 21 帧 0.068、第 41 帧 0.29、第 101 帧 0.35 个盒宽（首帧为 0 秒，间隔 0.05 秒，前两帧给定，到第 101 帧预测 99 次） | 实测（一个种子） | [算] | 推导（测试守着） | 实验、押注题 |
| 8 | 水平和竖直初速度各从 ±0.8 扩到 ±1.6，种子 12 的 500 段混合样本（含原范围）第 21 帧中位偏差 0.2322 个盒宽，至少一个分量越界的 362 段中位偏差 0.3292 | 实测（一个种子） | [算] | 保存权重重跑 rollout，取第 21 帧，按初速度分组取 torch.median | 正文 |
| 9 | 长程推演把自己的输出当下一步的输入，单步误差会被带下去，距离不一定逐帧增大 | 数学 | 推演定义 | 推导 | 片、小测 |
