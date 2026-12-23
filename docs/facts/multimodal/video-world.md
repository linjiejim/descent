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
| 4 | Ha 与 Schmidhuber 2018 在「世界模型」里用一部分专门预测将来，还让智能体在模型生成的「梦」里训练 | 定论 | [H] 摘要、M 模型节 | 开：「the role of the M model is to predict the future」「train our agent entirely inside of its own hallucinated dream」 | 片、细究 |
| 5 | Genie 从没有动作标注的网络视频里无监督训练，生成的画面可按动作控制 | 定论（该论文） | [Ge] 摘要 | 开：「trained in an unsupervised manner from unlabelled Internet videos」「action-controllable」 | 片、细究 |
| 6 | Kang 等在二维运动和碰撞视频上训扩散视频模型：分布内几乎完美，组合泛化随规模改善，分布外失败；表现像照着最近的训练例子办；只靠扩大规模不够 | 有争议（一组实验） | [K] 摘要 | 开：「perfect generalization within the distribution … failure in out-of-distribution scenarios」「case-based」 | 片、细究 |
| 7 | 本课小网络只看坐标、只练单步预测；训练速度范围内 500 段的位置偏差中位数：第 3 帧 0.0002、第 11 帧 0.01、第 21 帧 0.068、第 41 帧 0.29、第 101 帧 0.35 个盒宽（前两帧是给定的） | 实测（一个种子） | [算] | 推导（测试守着） | 实验、押注题 |
| 8 | 初速度快一倍时第 21 帧中位偏差 0.23 | 实测（一个种子） | [算] | 推导 | 正文 |
| 9 | 长程推演把自己的输出当下一步的输入，单步误差会被带下去 | 数学 | 推演定义 | 推导 | 片、小测 |
