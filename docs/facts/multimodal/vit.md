# multimodal/vit 事实底稿

- [V] Dosovitskiy 等 2020，An Image is Worth 16x16 Words，https://arxiv.org/html/2010.11929
- [算] `scripts/data/multimodal/vit-train.py`（种子 1）→ `public/data/multimodal/vit.json`；页面的前向在 `src/widgets/multimodal/vit-model.ts`，测试 `vit.test.tsx`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 把图切成固定大小的小块，每块摊平、线性变换成向量，这串向量当 token 序列交给标准 Transformer 编码器 | 定论 | [V] 3.1 | 开：「we reshape the image … into a sequence of flattened 2D patches」「Image patches are treated the same way as tokens (words)」 | 片、正文 |
| 2 | 块数 N = 高 × 宽 ÷ 边长² | 定论 | [V] 3.1 | 开：「N=HW/P^2」 | 片、正文 |
| 3 | ViT 在块向量上加学出来的位置向量，保留位置信息 | 定论 | [V] 3.1 | 开：「Position embeddings are added to the patch embeddings to retain positional information. We use standard learnable 1D position embeddings」 | 片、正文 |
| 4 | 论文的对照（ViT-B/16，ImageNet 5-shot linear）：不加位置 0.614，一维位置 0.642，二维 0.640 | 实测（论文） | [V] 附录 D.4 表 8 | 开 | 细究 |
| 5 | 论文在序列开头加一个专门的分类 token，用它的输出代表整张图 | 定论 | [V] 3.1 | 开：「we prepend a learnable embedding to the sequence of embedded patches」 | 细究、片 |
| 6 | ViT 的图像先验比 CNN 少得多；CNN 把局部性、二维邻域、平移等变写进每一层 | 定论（论文说法） | [V] 3.1 Inductive bias | 开 | 细究 |
| 7 | 中等规模数据（ImageNet）上不加强正则，ViT 略低于同等大小的 ResNet；在 1400 万到 3 亿张图上预训练后情况改变 | 实测（论文，2020） | [V] 引言 | 开：「large scale training trumps inductive bias」 | 正文「哪里会错」 |
| 8 | 不加位置向量时，自注意力加逐块 MLP 再取平均，打乱块的次序结果不变 | 数学 | 注意力的输出随输入一起换序，平均与次序无关 | 推导（测试守着） | 小测、实验 |
| 9 | 本课任务：24×24 像素的图，1 到 4 个同色同形的东西放在四个角里；模型回答颜色、形状、个数、哪几个角有东西 | — | `shapes-set.ts` | 推导 | 片、实验 |
| 10 | 1000 张新图上「哪几个角全对」：按边长 4、6、8、12 排列，带位置均为 99.9%，不带依次为 28.5%、29.2%、99.9%、29.9%（网页和离线共用 8 位像素）；不带位置时颜色形状个数仍在 99% 以上 | 实测（一个种子） | [算] | 推导（测试守着） | 实验、押注题 |
| 11 | 边长 8 时不带位置也能答：块的格线和四个角的分界对不齐，物体落在块内什么地方随角不同 | 可能的解释，未单独验证 | 本课实验 | 推导（只作解释，页面写「可能」） | 押注题解释 |
| 12 | 打乱后按覆盖率超过 0.15 的像素判各角是否有碎片，另三题按原图。位置回答按每角概率大于 0.5 判定 | 实验定义 | `vit-model.ts`、`VitLab.tsx` | 推导 | 实验 |
