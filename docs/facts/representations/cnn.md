# representations/cnn 事实底稿

来源缩写：
- **LeNet**：LeCun, Bottou, Bengio, Haffner, "Gradient-Based Learning Applied to Document Recognition", Proceedings of the IEEE 86(11): 2278–2324, 1998。读的是 gwern.net/doc/ai/nn/cnn/1998-lecun.pdf 的全文（用 pdftotext 转出文字）；节号：II.A 讲卷积网络（第 2282–2283 页），III.A 讲 MNIST（第 2285 页附近）。
- **PyTorch**：`torch.nn.Conv2d` 官方文档（docs.pytorch.org/docs/2.15/generated/torch.nn.Conv2d.html）。
- **A&W**：Azulay, Weiss, "Why do deep convolutional networks generalize so poorly to small image transformations?", arXiv:1805.12177（2018），JMLR 20(184), 2019；读的是 arXiv 摘要页。

yann.lecun.com/exdb/mnist 当天打不开（连接被断），MNIST 的说法只用 LeNet 论文里的。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 深度学习库里叫 Conv2d 的运算是 2D 互相关（不翻转核） | 定论 | PyTorch：「the valid 2D cross-correlation operator」 | 开 | 正文细究、术语表「卷积」 |
| 2 | 翻转核只是把同一组权重倒着排，网络能表示的函数集合不变 | 定论 | 推导：翻转后的核 w' 满足 w'(i,j)=w(−i,−j)；用 w' 做互相关等于用 w 做卷积，两种运算的权重一一对应，可表示的函数集合相同 | 推导 | 正文细究 |
| 3 | 边上补一圈 0，3 × 3 核、步长 1：输出边长 = 28 + 2 − 3 + 1 = 28，和输入一样大 | 定论 | 推导 | 推导 | 旁白 `pad`、正文 |
| 4 | 28 × 28 输入、28 × 28 输出：每个输出连全部输入要 784 × 784 = 614,656 个权重；只看 3 × 3 窗口但各位置各有一套要 784 × 9 = 7,056；共享一套是 9（均不算偏置） | 定论 | 推导；测试 `cnn.test.tsx` 断言 | 推导 | 旁白 `big`、`nine`，正文表格，小测 |
| 5 | 卷积网络结合三个想法：局部感受野、共享权重、（空间或时间）子采样 | 定论 | LeNet II.A：「1) local receptive fields; 2) shared weights (or weight replication); and 3) spatial or temporal subsampling」 | 开 | 片子分章 |
| 6 | 一个平面里的单元共用同一组权重，这些单元的输出叫特征图 | 定论 | LeNet II.A：「Units in a layer are organized in planes within which all the units share the same set of weights. The set of outputs of the units in such a plane is called a feature map.」 | 开 | 术语表、旁白 `fmap` |
| 7 | 输入挪了，特征图跟着挪同样的格数，别的不变 | 定论 | LeNet II.A：「if the input image is shifted, the feature map output will be shifted by the same amount, but it will be left unchanged otherwise」；本课另有推导（正文细究）和实验里 10 张图 × 12 个核 × 挪动的逐个检验（`cnn.test.tsx`，最大差 < 1e-12） | 开、推导 | 旁白 `shift`、`inside`，正文 |
| 8 | 在边上这条性质要靠「笔画和响应都还在画面里」成立；本课 10 张图的笔画离每条边至少 4 格，挪 3 格以内成立 | 定论 | 推导；`cnn.test.tsx` 检查笔画范围 | 推导 | 旁白 `inside`，正文细究 |
| 9 | 所有权重由反向传播学出来，卷积网络可以看作自己合成自己的特征提取器 | 定论 | LeNet II.A：「Since all the weights are learned with back propagation, convolutional networks can be seen as synthesizing their own feature extractor.」 | 开 | 旁白 `learned`，正文 |
| 10 | 缩小特征图的分辨率，目的是降低输出对挪动和变形的敏感程度（LeNet 的子采样层是 2 × 2 求平均，再乘一个可训练系数、加偏置） | 论文的说法 | LeNet II.A：「reducing the resolution of the feature map and reducing the sensitivity of the output to shifts and distortions」；「Each unit computes the average of its four inputs, multiplies it by a trainable coefficient, adds a trainable bias」 | 开 | 旁白 `paper`（带「论文里说」），画面，正文细究 |
| 11 | 最大池化：每个 2 × 2 块取最大，28 × 28 变 14 × 14，没有可学的权重 | 定论 | 定义；推导 | 推导 | 旁白 `pool`，小测，术语表 |
| 12 | 最大池化的反向传播：梯度只送回块里最大的那个位置（并列时各库约定不同） | 定论 | 推导（取最大对输入的导数） | 推导 | 正文细究 |
| 13 | 挪的格数是 2 的整数倍时，池化图是原来那张整体挪一半；挪奇数格时块的边界对不上 | 定论 | 推导；`cnn.test.tsx`：10 张图 × 12 个核，偶数格最大差 < 1e-12，奇数格最小的最大差 > 0.1 | 推导 | 押注题、正文 |
| 14 | 步长 1 的 3 × 3 卷积叠 L 层，最上面一格能看到的边长是 1 + 2L：两层 5，三层 7 | 定论 | 推导：每层加 2 | 推导 | 正文「哪里会错」细究 |
| 15 | Azulay 和 Weiss（2019）报告：把输入图稍微平移或缩放，卷积网络的预测就可能大变；他们的解释是这些网络（的结构）没有遵守采样定理 | 论文的说法 | A&W 摘要：「small translations or rescalings of the input image can drastically change the network's prediction」「the convolutional architecture does not give invariance since architectures ignore the classical sampling theorem」 | 开 | 正文「哪里会错」 |
| 16 | 「跟着挪」这条性质只对平移成立：旋转、放缩后的图，不是原特征图旋转或放缩一下 | 定论 | 推导：核的权重在位置之间共用，只保证平移下一致 | 推导 | 正文「哪里会错」 |
| 17 | MNIST 的图：先把数字大小归一化放进 20 × 20 的方框，保持长宽比，再按质心放在 28 × 28 的正中；常规版本 60,000 张训练图、10,000 张测试图 | 定论 | LeNet III.A 和脚注 1：「size normalized to fit in a 20 × 20 pixel box while preserving their aspect ratio」「centered … by computing the center of mass」；「60 000 training examples, 10 000 test examples」 | 开 | 正文细究 |
| 18 | 实验用的八个学出来的核、网络大小、测试准确率 | 本课实验的结果 | `scripts/data/representations/cnn.py`（种子 20261208，MNIST 前 20,000 张训练图，5 轮，Adam，学习率 0.002，批 64，PyTorch 2.15）；一次训练、一个种子、没有调参；conv 80 个参数 + 线性 15,690 个 = 15,770；10,000 张测试图上 96.12% | 算 | 正文细究（`CnnNum`）、`cnn.test.tsx` |
| 19 | 核在窗口上做的就是核和窗口里 9 个格子的点积 | 定论 | 定义（上一课 math/vectors 的点积） | 推导 | 旁白 `dot` |
| 20 | 图像的特点：认出一段线条只要看一小块；同样的线条在图里哪儿都可能出现 | 主流解释 | LeNet II.A：「elementary feature detectors that are useful on one part of the image are likely to be useful across the entire image」「Local correlations …」 | 开 | 旁白 `local` |

## 推导

**平移（#7、#8）。** 设 $x'_{r,c}=x_{r-e,\,c-d}$（图往右挪 $d$ 列、往下挪 $e$ 行，空出的地方是 0）。补零的卷积 $y_{r,c}=\sum_{i,j\in\{-1,0,1\}} w_{i,j}\,x_{r+i,c+j}$。则 $y'_{r,c}=\sum w_{i,j}\,x'_{r+i,c+j}=\sum w_{i,j}\,x_{r-e+i,\,c-d+j}=y_{r-e,\,c-d}$。每个输出格子的窗口只含它周围的格子，如果笔画（以及笔画周围一圈 3 × 3 的窗口）挪过之后仍在 0…27 的范围内，则响应非零的格子也都在特征图里，没有被挪出去，等式对全部格子成立。MNIST 的笔画在第 4–23 行、列里（`cnn.test.tsx` 逐张检查），挪 3 格后仍在 1–26 里。

**池化（#13）。** 2 × 2 块把行 $2k, 2k+1$ 合成第 $k$ 行。挪 $2m$ 行：原来第 $k$ 块的两行变成 $2k+2m, 2k+2m+1$，正好是第 $k+m$ 块，块内四个数不变，最大值不变，所以池化图整体挪 $m$ 块。挪奇数行：原来一块的两行分到相邻的两块里，每块里是来自两个不同原块的各一行，最大值一般不同；实验里 10 张图 × 12 个核逐个看，没有一个对得上。

**感受野（#14）。** 一层 3 × 3 看 3；每多叠一层，每边多看 1，所以边长加 2：$1+2L$。

**最大池化的导数（#12）。** $\max(a_1..a_4)$ 对 $a_i$ 的偏导：$a_i$ 是（唯一的）最大时为 1，否则为 0。

**互相关与卷积（#2）。** 卷积 $(w*x)_n=\sum_k w_k x_{n-k}$，互相关 $(w\star x)_n=\sum_k w_k x_{n+k}$。令 $\tilde w_k=w_{-k}$，则 $w*x = \tilde w\star x$。网络里的权重是学出来的，$w$ 和 $\tilde w$ 一一对应，所以两种写法的网络能表示的函数一样。
