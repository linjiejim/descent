# representations/cnn 事实底稿

来源缩写：
- **LeNet**：LeCun, Bottou, Bengio, Haffner, "Gradient-Based Learning Applied to Document Recognition", Proceedings of the IEEE 86(11): 2278–2324, 1998。读的是 gwern.net/doc/ai/nn/cnn/1998-lecun.pdf 的全文（用 pdftotext 转出文字）；节号：II.A 讲卷积网络（第 2282–2283 页），III.A 讲 MNIST（第 2285 页附近）。
- **PyTorch**：`torch.nn.Conv2d` 官方文档（docs.pytorch.org/docs/2.15/generated/torch.nn.Conv2d.html）。
- **A&W**：Azulay, Weiss, "Why do deep convolutional networks generalize so poorly to small image transformations?", arXiv:1805.12177（2018），JMLR 20(184), 2019；读的是 arXiv 摘要页。

yann.lecun.com/exdb/mnist 当天打不开（连接被断），MNIST 的说法只用 LeNet 论文里的。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | PyTorch 的 Conv2d 是 2D 互相关（不翻转核）；PyTorch 等常用库把它称为卷积（《Deep Learning》9.1 节写 many libraries） | 定论 | PyTorch：「the valid 2D cross-correlation operator」；deeplearningbook.org 第 9.1 节 | 开 | 正文细究、术语表「卷积」 |
| 2 | 二维翻转是上下、左右都倒过来；权重可训练时，翻转只是把同一组权重重排，网络能表示的函数集合不变（核固定时方向会变） | 定论 | 推导：翻转后的核 w' 满足 w'(i,j)=w(−i,−j)；用 w' 做互相关等于用 w 做卷积，两种运算的权重一一对应，可表示的函数集合相同 | 推导 | 正文细究 |
| 3 | 边上补一圈 0，3 × 3 核、一次挪一格：输出边长 = 28 + 2 − 3 + 1 = 28，和输入一样大（步幅 2 仍补一圈时只得 14，所以这是本课的组合，不是卷积的定义） | 定论 | 推导 | 推导 | 旁白 `pad`、正文 |
| 4 | 28 × 28 输入、28 × 28 输出：每个输出连全部输入要 784 × 784 = 614,656 个权重；只看 3 × 3 窗口但各位置各有一套要 784 × 9 = 7,056；共享一套是 9（均不算偏置） | 定论 | 推导；测试 `cnn.test.tsx` 断言 | 推导 | 旁白 `big`、`nine`，正文表格，小测 |
| 5 | 卷积网络结合三个想法：局部感受野、共享权重、（空间或时间）子采样 | 定论 | LeNet II.A：「1) local receptive fields; 2) shared weights (or weight replication); and 3) spatial or temporal subsampling」 | 开 | 片子分章 |
| 6 | 一个平面里的单元共用同一组权重，这些单元的输出叫特征图 | 定论 | LeNet II.A：「Units in a layer are organized in planes within which all the units share the same set of weights. The set of outputs of the units in such a plane is called a feature map.」 | 开 | 术语表、旁白 `fmap` |
| 7 | 输入挪了，特征图跟着挪同样的格数，别的不变；有限图里要求笔画和非零响应都留在画面内（反例：仓库竖边核在一张笔画贴边的图上，右挪 1 格后，原图第 27 列的 −1 响应越界，挪回来最大差 1） | 定论 | LeNet II.A：「if the input image is shifted, the feature map output will be shifted by the same amount, but it will be left unchanged otherwise」；本课另有推导（正文细究）和实验里 10 张图 × 12 个核 × 挪动的逐个检验（`cnn.test.tsx`，最大差 < 1e-12） | 开、推导 | 旁白 `shift`、`inside`，正文 |
| 8 | 在边上这条性质要靠「笔画和响应都还在画面里」成立；本课筛选的 10 张图，笔画（0 起算的行、列坐标）在 4–23 内，挪 3 格以内成立；MNIST 测试集 10,000 张里有 7,455 张在外侧四格有非零像素，所以这是挑图的条件，不是数据集的性质 | 定论 | 推导；`cnn.test.tsx` 检查笔画范围 | 推导 | 旁白 `inside`，正文细究 |
| 9 | LeNet 里所有权重由反向传播学出来；许多卷积网络的核权重由训练更新，但卷积运算也允许预先指定或固定的核；本课的核来自 Adam 训练一次（配置固定） | 定论 | LeNet II.A：「Since all the weights are learned with back propagation, convolutional networks can be seen as synthesizing their own feature extractor.」 | 开 | 旁白 `learned`，正文 |
| 10 | LeNet 讨论的是局部平均再抽样，目的是降低输出对挪动和变形的敏感程度（子采样层：4 个输入求和或平均，乘可训练系数、加可训练偏置，再过 sigmoid；II.B 中四项求和与取均值只差常数，可吸收进系数）；LeNet 不是用取最大做的 | 论文的说法 | LeNet II.A：「reducing the resolution of the feature map and reducing the sensitivity of the output to shifts and distortions」；「Each unit computes the average of its four inputs, multiplies it by a trainable coefficient, adds a trainable bias」 | 开 | 旁白 `paper`（带「论文里说」），画面，正文细究 |
| 11 | 最大池化（池化的一种）：不重叠、不填充的 2 × 2 块各取最大，行列各减半，28 × 28 变 14 × 14，没有可学的权重（步幅 1 且不填充时，同样 2 × 2 窗口得 27 × 27） | 定论 | 定义；推导 | 推导 | 旁白 `pool`，小测，术语表 |
| 12 | 最大池化的反向传播：最大值唯一时，梯度只送回块里最大的那个位置；并列时不可导（两个并列最大值 2，只动其中一个：增大斜率 1，减小斜率 0），各算子约定不同（PyTorch 2.15 CPU 对 [[2,1],[2,1]]：max_pool2d 选一格，amax 平分） | 定论 | 推导；PyTorch torch.amax 文档 | 推导 | 正文细究 |
| 13 | 横竖挪的格数都是 2 的整数倍（且无边缘裁掉）时，池化图是原来那张整体挪一半；有一个方向挪奇数格时分组变了，本实验的候选都有差（保证与观察分开：一般情形可能碰巧对上，如只有一个非零格 (10,10)→(10,11) 仍在同一块，差为 0；本实验 4,800 个至少一轴奇数的组合全对不上，最小差 0.217835） | 定论 | 推导；`cnn.test.tsx`：10 张图 × 12 个核，偶数格最大差 < 1e-12，奇数格最小的最大差 > 0.1 | 推导 | 押注题、正文 |
| 14 | 无扩张、中间无下采样的步长 1 的 3 × 3 卷积叠 L 层，理论覆盖边长是 1 + 2L：两层 5，三层 7（靠边的窗有一部分是补零；更大的核或全连接也能扩大范围） | 定论 | 推导：每层加 2 | 推导 | 正文「哪里会错」细究 |
| 15 | Azulay 和 Weiss（2019）在多种卷积网络上报告：把输入图稍微平移或缩放，预测就可能大变；他们的解释是带跨格取样的结构没有遵守采样定理（§3.2–3.3：局部图随输入移动，全局汇总后输出不变；跨格采样时保证丢失；带位置专用权重的末层也会影响分类）；本课实验只比到池化图。arXiv 2018 预印本，JMLR 2019 期刊版，正文沿用 2019 | 论文的说法 | A&W 正式全文 jmlr.org/papers/volume20/19-519/19-519.pdf §2.1、§3.2–3.3；摘要：「small translations or rescalings of the input image can drastically change the network's prediction」「the convolutional architecture does not give invariance since architectures ignore the classical sampling theorem」 | 开 | 正文「哪里会错」 |
| 16 | 共享本身不能推出旋转、缩放也满足同样的关系（反例：「原样」核，输出等于输入，旋转缩放输入则输出同样变化；所以不是「一定得不到」） | 定论 | 推导 | 推导 | 正文「哪里会错」 |
| 17 | MNIST 的图（LeNet III.A，印刷页 2285，pdf 第 10 页 gwern.net/doc/ai/nn/cnn/1998-lecun.pdf#page=10）：先把数字大小归一化放进 20 × 20 的方框，保持长宽比，再按质心放在 28 × 28 的正中；常规版本 60,000 张训练图、10,000 张测试图 | 定论 | LeNet III.A 和脚注 1：「size normalized to fit in a 20 × 20 pixel box while preserving their aspect ratio」「centered … by computing the center of mass」；「60 000 training examples, 10 000 test examples」 | 开 | 正文细究 |
| 18 | 实验用的八个学出来的核、网络大小、测试准确率。结构（`Tiny.forward`）：3 × 3 卷积加偏置 → ReLU → 2 × 2 最大池化 → 摊平 → 线性层；训练：种子 20261208，前 20,000 张训练图，5 轮，Adam，学习率 0.002，批 64，PyTorch 2.15，一次、配置固定；参数：8 × (9 + 1) + (8 × 14 × 14 + 1) × 10 = 15,770，卷积 80 个；准确率 96.12%（10,000 张测试图；Codex 核查重跑一致）；现场实验只用核权重（发布时保留四位小数），无偏置、无 ReLU | 本课实验的结果 | `scripts/data/representations/cnn.py`；`public/data/representations/cnn-kernels.json` | 算 | 正文细究（`CnnNum`）、`cnn.test.tsx` |
| 19 | 核在窗口上做的就是核和窗口里 9 个格子的点积（两张表按同样次序各排成 9 个数） | 定论 | 定义（数学预备 math/vectors 的点积） | 推导 | 旁白 `dot` |
| 20 | 局部窗口可提取边、端点、角等基础特征，且这些检测器往往可以跨位置复用（不是说结构强制每个位置各学一遍；全连接只是不强制共用同一套权重） | 主流解释 | LeNet II.A：「elementary feature detectors that are useful on one part of the image are likely to be useful across the entire image」「Local correlations …」 | 开 | 旁白 `local` |

## 推导

**平移（#7、#8）。** 设 $x'_{r,c}=x_{r-e,\,c-d}$（图往右挪 $d$ 列、往下挪 $e$ 行，空出的地方是 0）。补零的卷积 $y_{r,c}=\sum_{i,j\in\{-1,0,1\}} w_{i,j}\,x_{r+i,c+j}$。则 $y'_{r,c}=\sum w_{i,j}\,x'_{r+i,c+j}=\sum w_{i,j}\,x_{r-e+i,\,c-d+j}=y_{r-e,\,c-d}$。每个输出格子的窗口只含它周围的格子，如果笔画（以及笔画周围一圈 3 × 3 的窗口）挪过之后仍在 0…27 的范围内，则响应非零的格子也都在特征图里，没有被挪出去，等式对全部格子成立。本课筛选的十张图，笔画在 0 起算的第 4–23 行、列里（`cnn.test.tsx` 逐张检查），挪 3 格后仍在 1–26 里；MNIST 并不都这样（见 #8）。

**池化（#13）。** 2 × 2 块把行 $2k, 2k+1$ 合成第 $k$ 行。挪 $2m$ 行：原来第 $k$ 块的两行变成 $2k+2m, 2k+2m+1$，正好是第 $k+m$ 块，块内四个数不变，最大值不变，所以池化图整体挪 $m$ 块。挪奇数行：原来一块的两行分到相邻的两块里，每块里是来自两个不同原块的各一行，最大值一般不同；实验里 10 张图 × 12 个核逐个看，没有一个对得上。

**感受野（#14）。** 一层 3 × 3 看 3；每多叠一层，每边多看 1，所以边长加 2：$1+2L$。

**最大池化的导数（#12）。** $\max(a_1..a_4)$ 对 $a_i$ 的偏导：$a_i$ 是（唯一的）最大时为 1，否则为 0。

**互相关与卷积（#2）。** 卷积 $(w*x)_n=\sum_k w_k x_{n-k}$，互相关 $(w\star x)_n=\sum_k w_k x_{n+k}$。令 $\tilde w_k=w_{-k}$，则 $w*x = \tilde w\star x$。网络里的权重是学出来的，$w$ 和 $\tilde w$ 一一对应，所以两种写法的网络能表示的函数一样。

## 补充条目（修订）

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 21 | 无偏置时，窗口九个输入严格为 0 才保证结果为 0；近零笔画（如灰度 5/255）结果可是 −5/255 | 定论 | 推导；`KernelLab` 的 `note` | 推导 | 实验提示 |
| 22 | 结果的正负由正乘积之和与负乘积绝对值之和谁大决定；近零合计不一定是正负抵消（可能只是乘积都很小或为 0） | 定论 | 推导 | 推导 | 实验提示 |
| 23 | 默认实验（手写 7、竖边核右挪 1 格）灰度变化超过 0.1 的格子 103 个（任何变化的 122 个），池化图最小候选差 2.737，右挪 2 格差 0.000 | 本课实验的结果 | `shifting.ts` 的 `shiftReport`、`pooledMismatch`；`cnn.test.tsx` | 算 | 正文、押注题 |
| 24 | 每格结果的颜色：正负选色，浓淡看 |值| ÷ 整张图的最大 |值|；黄圈是数值最大（最正）的格 | 定义 | `pics.tsx`、`cnn.ts` 的 `strongest` | 推导 | 图注 |
| 25 | 最大数值 2.99 在默认图上有 6 格并列；池化块 (762, 118, 762, 219)/255 里两格并列最大 | 本课实验的结果 | `cnn.ts`、`Film.tsx` | 算 | 画面 |
| 26 | 屏幕上各项四舍五入，合计用原值：三个 254/255 显示 1.00，合计 762/255 = 2.99 | 算术 | 推导 | 推导 | 画面 |
| 27 | 614,656 ÷ 9 ≈ 68,295，约 6.8 万倍 | 算术 | 推导 | 推导 | 画面 |
| 28 | 步幅（每次跨几格）：本课卷积一次挪一格、池化一次跨 2 格；偏置是点积后再加的一个数 | 定义 | PyTorch Conv2d 文档 | 开 | 正文 |

