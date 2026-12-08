# 事实底稿：矩阵（`math/matrices`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **DLB**：Goodfellow, Bengio, Courville, *Deep Learning*（MIT Press, 2016）第 2 章「Linear Algebra」的网页版，<https://www.deeplearningbook.org/contents/linear_algebra.html>。网页是逐字排版的 HTML，原句按抽出的文字核过（抽出时单词中间会多出空格，引文里已还原）。
- **MML**：Deisenroth, Faisal, Ong, *Mathematics for Machine Learning*（Cambridge University Press, 2020）作者公开的 PDF（2024-01-15 草稿版），<https://mml-book.github.io/book/mml-book.pdf>。用 `pdftotext` 转成文字核对，节号、式号照书。
- **CS231n**：Stanford CS231n 课程笔记「Neural Networks Part 1: Setting up the Architecture」，<https://cs231n.github.io/neural-networks-1/>，「Example feed-forward computation」一节。
- **PyTorch**：PyTorch 2.15 文档 `torch.nn.Linear`，<https://docs.pytorch.org/docs/2.15/generated/torch.nn.Linear.html>。
- **Vaswani**：Vaswani 等, "Attention Is All You Need", arXiv 1706.03762，v7 的 HTML 全文 <https://arxiv.org/html/1706.03762v7>。
- **课程**：本仓库里已合并的课和代码（`math/vectors`、`attention/qkv`、课程引擎）。只用来对叫法和「这门课里怎么画」，不当一般事实的来源。

## 定义和性质

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 矩阵是排成行和列的一张数字表（二维的数组）；m 行 n 列的矩阵记作 $\mathbb{R}^{m\times n}$ 里的一个元素 | 定论 | DLB 2.1：「A matrix is a 2-D array of numbers, so each element is identified by two indices instead of just one.」「If a real-valued matrix A has a height of m and a width of n, then we say that A ∈ R^{m×n}.」 | 开 | 课文、旁白 `term`、术语「矩阵」 |
| 2 | 矩阵乘一个向量：矩阵的每一行和这个向量做点积，第 i 行得结果的第 i 个数；所以几行就出来几个数，向量里数的个数要等于每行有几个数（列数）。说「个数」「维度」，不说「长度」：上一课里长度是平方和开根号 | 定论 | DLB 2.2：`Ax = b` 中「A ∈ R^{m×n} … b ∈ R^m … x ∈ R^n」，改写为「A_{1,:} x = b_1 … A_{m,:} x = b_m」，即「A_{1,1}x_1 + A_{1,2}x_2 + ··· + A_{1,n}x_n = b_1」；同节「The dot product between two vectors x and y of the same dimensionality is the matrix product x⊤y」。推导 A | 开、推导 | 课文、旁白 `rule`、`r1`、`r23`、`out`、`match`，小测 1 |
| 3 | 同一个乘法也能按列读：$Ax=\sum_i x_i A_{:,i}$，第 1 个数乘第一列，加第 2 个数乘第二列……，叫线性组合 | 定论 | DLB 2.4 式 (2.27)：「x_i specifying how far to move in the direction of column i: Ax = Σ_i x_i A_{:,i}. In general, this kind of operation is called a linear combination.」MML 2.2：「the product Ax is a (linear) combination of the columns of A」。推导 A（两种读法相等） | 开、推导 | 课文、`<Deeper>`、旁白 `any`／`agree`、实验一 |
| 4 | 矩阵把 (1, 0) 送到它的第一列、把 (0, 1) 送到第二列（一般地：第 j 个基向量的像是第 j 列） | 定论 | MML 2.7.1 Definition 2.19 之后：「The coordinates of Φ(b_j) with respect to the ordered basis C of W are the j-th column of A_Φ.」推导 B（标准基时代入第 3 条） | 开、推导 | 课文、旁白 `axes`、实验一、小结 |
| 5 | 矩阵乘向量这种变换是线性变换：$W(a\,u+b\,v)=a\,Wu+b\,Wv$。名字「线性变换」（linear transformation）是这类映射的叫法之一 | 定论 | MML 2.7 Definition 2.15：「a mapping Φ : V → W is called a linear mapping (or vector space homomorphism/ linear transformation) if ∀x, y ∈ V ∀λ, ψ ∈ R : Φ(λx + ψy) = λΦ(x) + ψΦ(y)」；「It turns out that we can represent linear mappings as matrices」。矩阵满足这个式子：推导 C | 开、推导 | 课文、旁白 `lin`、术语「线性变换」 |
| 6 | 所以：原点不动；一条直线变成一条直线（或缩成一个点）；直线上等间隔的点，变完还是等间隔。课文和旁白说成「网格线不会弯，原点留在原点」 | 定论 | 推导 C | 推导 | 课文、旁白 `grid`、实验一的提示、小结 |
| 7 | 第一列 (2, 0)、第二列 (0, 1) 的矩阵把横坐标拉长到两倍；第一列 (0, 1)、第二列 (−1, 0) 的矩阵把平面逆时针转 90° | 定论 | MML 2.7.1 Example 2.22 的 $A_2=\begin{pmatrix}2&0\\0&1\end{pmatrix}$：「we obtain the rectangle in Figure 2.10(c) where each x1-coordinate is stretched by 2」；MML 3.9.1 式 (3.76)：$R(\theta)=\begin{pmatrix}\cos\theta&-\sin\theta\\ \sin\theta&\cos\theta\end{pmatrix}$，θ = 90° 时是 $\begin{pmatrix}0&-1\\1&0\end{pmatrix}$。推导 D | 开、推导 | 旁白 `kinds`／`rot`、实验的按钮 |
| 8 | 两列落在同一条过原点的直线上（不全为 0）时，整个平面被压到这条线上，不同的点会落到同一处，从结果没法还原；两列都是 0 时压成原点 | 定论 | 推导 E | 推导 | 旁白 `squash`、实验一的提示、「容易错的地方」 |
| 9 | 两个矩阵相乘：A 的列数要等于 B 的行数；m×n 乘 n×p 得 m×p；结果第 i 行第 j 列是 A 的第 i 行和 B 的第 j 列的点积 | 定论 | DLB 2.2：「In order for this product to be defined, A must have the same number of columns as B has rows. If A is of shape m × n and B is of shape n × p, then C is of shape m × p.」「C_{i,j} = Σ_k A_{i,k} B_{k,j}」「We can think of the matrix product C = AB as computing C_{i,j} as the dot product between row i of A and column j of B.」MML 2.2.1：「to compute element c_ij we multiply the elements of the ith row of A with the jth column of B and sum them up」 | 开 | 课文、旁白 `cell`、`same`、小测 2、术语「矩阵乘法」 |
| 10 | 一批向量并排摆成矩阵的各列，矩阵乘这张表，就是分别乘每一列；结果的第 j 列 = 矩阵 × 第 j 个向量 | 定论 | 由第 9 条（第 j 列只用到 B 的第 j 列）；MML 2.7：「we can also collect a set of vectors as columns of a matrix」；CS231n：「the variable x could hold an entire batch of training data (where each input example would be a column of x) and then all examples would be efficiently evaluated in parallel」。推导 F | 开、推导 | 课文、旁白 `table`、`mul`、实验一的表 |
| 11 | 按本课的算法（结果每一格是一次 n 项点积）：一次乘一整批，乘法次数和一个一个乘一样多，m×n 的矩阵乘 B 个向量，每个向量 m 次点积、每次 n 个乘法，共 m·n·B 次。只限这种算法；大矩阵另有减少标量乘法次数的算法（Strassen 1969 的七乘法分块，本课不讲、不写进课文，只在小测解释里留一句「另有」） | 定论 | 推导 F；Strassen, "Gaussian elimination is not optimal", Numer. Math. 13 (1969)，Fact 1 给出 2×2 分块七次乘法（[原文](https://deltadbu.github.io/UCAS_algorithm_course/Lectures/Lec5-Matrix-Multiplication-Strassen1969.pdf#page=2)） | 开、推导 | 旁白 `same`、小测 2 |
| 12 | 向量竖着写，且 A 的输出维度等于 B 的输入维度时，两步可以合成一个矩阵。先做 A、再做 B，合成的矩阵是 BA（后做的写在左边，先做的挨着向量）；它的第 j 列是第 j 个基向量走完两步落的地方 | 定论 | MML 2.7.2 Remark：「for linear mappings Φ : V → W and Ψ : W → X the mapping Ψ ◦ Φ : V → X is also linear. With transformation matrices A_Φ and A_Ψ of the corresponding mappings, the overall transformation matrix is A_{Ψ◦Φ} = A_Ψ A_Φ.」（记号表：「g◦f Function composition: "g after f"」）。推导 G | 开、推导 | 课文、旁白 `merge`、`col`、实验二 |
| 13 | 矩阵乘法一般不能交换：AB 和 BA 不一定相等；形状不对时，换了顺序连乘都乘不了 | 定论 | DLB 2.2：「Matrix multiplication is not commutative (the condition AB = BA does not always hold), unlike scalar multiplication.」MML 2.2.1 Remark：「The product BA is not defined if m ≠ n since the neighboring dimensions do not match.」 | 开 | 旁白 `swap`、小测 3、「容易错的地方」、小结 |
| 14 | 先转 90° 再横着拉长两倍，合成的矩阵两列是 (0, 1)、(−2, 0)；先拉长再转是 (0, 2)、(−1, 0)，不是同一个矩阵；横着拉长和上下翻转换了顺序结果一样 | 定论 | 推导 G（逐项算）；`matrices.test.tsx` 断言实验二任取两种不同变换，只有「拉长 + 翻转」可交换（含重复选择的统计见 N9） | 推导 | 课文、旁白 `col`、`swap`、实验二、小测 3 |
| 15 | 矩阵乘法不是对应位置相乘；对应位置相乘是另一种运算（逐元素乘法，Hadamard 积），编程语言里两个数组直接相乘常常就是它 | 定论 | DLB 2.2：「Note that the standard product of two matrices is not just a matrix containing the product of the individual elements. Such an operation exists and is called the element-wise product, or Hadamard product」；MML 2.2.1 Remark：「Matrix multiplication is not defined as an element-wise operation on matrix elements … This kind of element-wise multiplication often appears in programming languages when we multiply (multi-dimensional) arrays with each other, and is called a Hadamard product.」 | 开 | 「容易错的地方」 |
| 16 | 转置：把矩阵的行和列对调，$(A^{\top})_{i,j}=A_{j,i}$；乘积的转置是 $(AB)^{\top}=B^{\top}A^{\top}$ | 定论 | DLB 2.1：「The transpose of a matrix is the mirror image of the matrix across a diagonal line, called the main diagonal」「(A⊤)_{i,j} = A_{j,i}」；DLB 2.2 式 (2.9)：「The transpose of a matrix product has a simple form: (AB)⊤ = B⊤A⊤.」 | 开 | `<Deeper>`「横着写的写法」、旁白 `rowT`、术语「转置」 |
| 17 | 向量也可以横着写成一行，矩阵放在右边：$xA$ 的第 j 个数是 x 和 A 的第 j 列的点积；这和竖着写的 $A^{\top}x$ 是同一串数（第 16 条） | 定论 | 由第 9、16 条推导 H；DLB 2.1 把向量当成只有一列的矩阵：「Vectors can be thought of as matrices that contain only one column.」 | 推导 | 旁白 `rowwise`／`rowT`、`<Deeper>`、「容易错的地方」 |
| 18 | PyTorch 的 `nn.Linear` 算的是 $y=xA^{\top}+b$；权重 A 的形状是（输出个数，输入个数），每个输出一行；输入的最后一维是输入个数（向量横着放） | 定论 | PyTorch：「Applies an affine linear transformation to the incoming data: y = xA^T + b」；weight：「the learnable weights of the module of shape (out_features, in_features)」；Input「(∗, H_in)」，Output「(∗, H_out)」。课程引擎同样排法：`src/engine/attention-head.ts` 注释「Matrices are arrays of rows in PyTorch's nn.Linear layout: W has one row per output number」 | 开 | `<Deeper>`「横着写的写法」 |
| 19 | Transformer 论文把查询写成 $QW_i^Q$，$W_i^Q\in\mathbb{R}^{d_{\text{model}}\times d_k}$（向量横着放成行，矩阵在右边）；论文里一批查询摞成矩阵 Q 一起算 | 定论 | Vaswani 3.2.2：「head_i = Attention(QW_i^Q, KW_i^K, VW_i^V)」「Where the projections are parameter matrices W_i^Q ∈ R^{d_model×d_k}」；3.2.1：「In practice, we compute the attention function on a set of queries simultaneously, packed together into a matrix Q.」 | 开 | `<Deeper>`、旁白 `uses2`、`rowwise`／`rowT`、第 5 章卡片 |
| 20 | 课程里的叫法：`attention/qkv` 的课文写 $q=xW^Q$（横着写）；它的片子把向量竖着画，查询的那张表画成 3 行 6 列（$d_k=3$ 行、$d_{\text{model}}=6$ 列），也就是 $W^Q$ 的转置；课程引擎的注释说的是同一件事 | 定论（课程自己的安排） | 课程：`src/content/attention/qkv.mdx`「论文把每个位置的向量写成横着的一行，所以是 $xW^Q$。片子和课程引擎里的矩阵是它的转置（向量竖着写，矩阵在左边乘）」；`src/films/attention/qkv/numbers.ts` 的 `rows(W.slice(0, DK * d), DK, d)`，`TRAINING` 里 `dModel: 6, dk: 3`；`src/engine/attention-head.ts`「The paper writes the same thing as x times a matrix (Q = XW^Q); W here is that matrix transposed.」 | 开 | `<Deeper>`、第 5 章卡片 |
| 21 | 常见的全连接隐藏层：输入先乘一个矩阵，一般再加偏置（`nn.Linear` 的偏置可关：`bias=False`），再过激活函数（CS231n 的输出层只有乘矩阵和加偏置）；加了非零偏置后不再是严格的线性变换（原点不固定），叫仿射变换；一批输入并排成列时，同一串偏置加到每一列；矩阵的每一行是一个神经元的权重，一次矩阵乘法算出这一层每个神经元的加权和；这些权重是要学的参数 | 定论 | CS231n：「The forward pass of a fully-connected layer corresponds to one matrix multiplication followed by a bias offset and an activation function.」「every single neuron has its weights in a row of W1」「the matrix vector multiplication np.dot(W1,x) evaluates the activations of all neurons in that layer」；同节的前向代码分别写出加偏置、过激活及输出层，并说明按列批处理。PyTorch `nn.Linear` 的公式和 bias 参数见第 18 条。令输入为零，得到偏置 b；b 非零时不满足第 6 条。 | 开、推导 | 旁白 `uses`（「第一步就是拿训练出来的矩阵，乘一整批输入」）、`<Deeper>`、第 5 章卡片 |
| 22 | 在课程 `attention/qkv` 的单头自注意力里，同一个位置的向量分别乘三个学出来的矩阵得到查询、键、值；论文里每个头各有一组投影，交叉注意力的查询来自解码器、键和值来自编码器 | 定论 | Vaswani 3.2.2：「linearly project the queries, keys and values h times with different, learned linear projections」及第 19 条的式子；§3.2.3 对照编码器到解码器的注意力与自注意力；课程 `attention/qkv` 课文「每个位置的向量 x 各乘三个学出来的矩阵，得到查询、键、值」 | 开 | 旁白 `uses2`、`<Deeper>` |
| 23 | 后面的模型常常要把一整批向量按同一种方式一起变：一层神经网络整批输入一起算，注意力把一批查询摞成矩阵一起算 | 定论 | 第 10 条 CS231n 原句；第 19 条 Vaswani 3.2.1 原句；MML 2.7.1 Example 2.22：「Figure 2.10(a) shows 400 vectors in R2 … When we use matrix A1 … to linearly transform each of these vectors, we obtain the rotated square」 | 开 | 旁白 `whole` |
| 24 | 两列一样长、互相垂直、且不翻面（第一列到第二列逆时针）时，矩阵是一次旋转再整体放缩：形状不变，每条边的长度变成原来的 L 倍（L 是列长；L > 1 放大，0 < L < 1 缩小） | 定论 | 推导 I | 推导 | 实验一的提示 |
| 25 | 第一列到第二列要顺时针转（$\det<0$，转角取小于 180° 的那个方向）时，图形的朝向反了（是否同时被拉长、变斜取决于矩阵，不一定是纯镜像，例 [[2, 1], [0, −1]]） | 定论 | 推导 I | 推导 | 实验一的提示 |
| 26 | 只有对角线上有数（其余为 0）、且都为正时，只沿两个坐标轴伸缩：横着乘左上的数，竖着乘右下的数 | 定论 | 推导 D | 推导 | 实验一的提示 |
| 27 | 上一节的点积：同一个位置相乘再全部加起来，(3, 1) · (1, 2) = 3 × 1 + 1 × 2 = 5；每个数平方、相加再开根号算的是长度 | 定论 | DLB 2.2「The dot product between two vectors x and y of the same dimensionality is the matrix product x⊤y」，2.5 式 (2.30) 取 p = 2，得到欧氏长度（L² 范数）；课程对照：`math/vectors`（已合并）的底稿第 3、4 条和课文；数由 `src/widgets/math/vectors.ts` 算 | 开 | `<Recall>`、旁白 `hook`、第 1 章 |
| 28 | 在平面的坐标对 (x, y) 里，第一个数是横坐标，第二个数是纵坐标，(1, 0) 在原点右边一格 | 定论 | [OpenStax《College Algebra 2e》§2.1](https://openstax.org/books/college-algebra-2e/pages/2-1-the-rectangular-coordinate-systems-and-graphs) 的坐标系定义及例 1。代入 x = 1、y = 0 | 开、推导 | 旁白 `xy`、第 3 章轴标签 |

写法提醒：

- 这一课的约定：**向量竖着写，矩阵放在左边**（$Wx$），每一行和向量做点积。这和 `attention/qkv` 的片子、课程引擎（`matVec`）、PyTorch 存权重的排法一致。论文和 qkv 课文的 $xW^Q$ 是横着写的写法，在旁白 `rowwise` 和 `<Deeper>`「横着写的写法」里交代清楚，叫法是「转置」「行列对调」，不说哪种写法「对」。
- 不说 qkv 的片子「矩阵放左边」：它把向量画在表格左边、箭头指向表格（流程图），只是表格的形状（3 行 6 列）是 $W^Q$ 的转置。课文只说「片子把向量竖着画，表格画成 3 行 6 列」。
- 「线性变换」第一次出现时说的是「矩阵乘向量给出的变换」，配的描述是「网格线不会弯，原点留在原点」，这是第 6 条推出来的性质，不当定义用；定义（第 5 条）放在 `<Deeper>`。
- 「网格线不会弯」包括缩成一个点的情况（点也不弯），所以不说「直线还是直线」「还是平行等距」这类在压扁时不成立的话。
- 旁白 `uses`：「神经网络里常见的一层，第一步是拿训练出来的矩阵，乘一整批输入，一般还要再加上一串数」（2026-12-08 修订：不说「线性层」，偏置说「一般」）——「第一步」是因为后面还有偏置和激活函数（第 21 条），不说「一层就是一个矩阵」。
- 第 11 条是这节课要读者撞见的误解之一（一次算一整批就省了乘法）。为什么整批算在硬件上更快，这节课不讲，不写。
- 押注题押的是剪切（第二列改成 (1, 1)）：以为「只有那一个点动了」或「整张网平移」的人会选错。片子里从不出现这个矩阵，`film.test.ts` 逐帧（每 0.05 秒）断言画面上的矩阵和两条箭头离它都远，旁白里没有「剪切」「斜」。
- 实验一打开时是「不动」矩阵（不是押注题的答案）；实验里的矩阵、F 的五个点都是手选的输入，不代表任何数据；乘出来的数都是当场算的，标 `live`，`detail` 写明 F 的五个点和预设矩阵是 `src/widgets/math/matrices.ts` 导出的固定输入（课文、片子、两个实验同一份，照 `math/vectors` 实验二的先例）。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/math/matrices.ts` 当场算（逐行点积用课程引擎的 `matVec`）；测试在 `src/widgets/math/matrices.test.tsx`（实验、课文）和 `src/films/math/matrices/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 三行两列的矩阵 (1, −1; 1, 2; 0, 1) 乘 (2, 1)：1 × 2 + (−1) × 1 = 1，1 × 2 + 2 × 1 = 4，0 × 2 + 1 × 1 = 1，得 (1, 4, 1) | `byRows(W3, X0)` | 两个文件都断言 |
| N2 | 去掉第三行的 W2 两列是 (1, 1)、(−1, 2)；(2, 1) = 2 × (1, 1) + 1 × (−1, 2) = (1, 4)，逐行点积也是 (1, 4) | `byColumns`、`byRows` | 断言 |
| N3 | 拉长 (2, 0)、(0, 1)；逆时针转 90° (0, 1)、(−1, 0)；压扁 (1, 1)、(−1, −1)（行列式 0） | `TRANSFORMS` | 断言在对应的拉长、转完、压扁拍点达到这三个矩阵 |
| N4 | F 的五个点 (0, 0)、(0, 1)、(1, 1)、(0, 2)、(1, 2) 摆成 2 行 5 列；W2 乘以后是 (0, 0)、(−1, 2)、(0, 3)、(−2, 4)、(−1, 5)；第 2 行第 5 列 = (1, 2) · (1, 2) = 1 × 1 + 2 × 2 = 5 | `matMul(W2, F_MAT)` | 断言每一列 = 单独乘那个点 |
| N5 | 2 × 2 矩阵乘 5 个点：5 × 2 次点积 × 2 个乘法 = 20 次；3 × 6 矩阵每个向量 18 次，100 个向量 1800 次 | `multiplications` | 断言 |
| N6 | 先转再拉长：拉长 × 转 = (0, −2; 1, 0)，第一列 (0, 1)；先拉长再转：转 × 拉长 = (0, −1; 2, 0)，第一列 (0, 2) | `compose` | 断言；两步分开走和合成一步走，F 的落点相同 |
| N7 | 押注：第二列 (1, 1) 时 (x, y) → (x + y, y)：y 为正往右、为负往左、y = 0 不动；F 的右上角 (1, 2) → 1 × (1, 0) + 2 × (1, 1) = (3, 2)。这个变换叫横向剪切（[Margalit、Rabinoff《Interactive Linear Algebra》§3.1，图 15](https://math.libretexts.org/Bookshelves/Linear_Algebra/Interactive_Linear_Algebra_(Margalit_and_Rabinoff)/03%3A_Linear_Transformations_and_Matrix_Algebra/3.01%3A_Matrix_Transformations)）。方格一样大：单位方格变成以 (1, 0)、(1, 1) 为两边的平行四边形，底边长 1，到底边的距离（高）还是 1，面积 1 × 1 = 1，等于行列式 1 × 1 − 1 × 0 | `TRANSFORMS.shear` | 断言 −3…3 的整点网格上逐点成立，原点不动，`det2` = 1 |
| N8 | 实验一：矩阵四个数各取 −2…2、一格 0.5（9⁴ = 6561 种），逐行点积和按列相加处处相等；(1, 0)、(0, 1) 落在两列 | 全部枚举 | 断言 |
| N9 | 实验二：四种变换两两组合（16 种有序选法），F 两种顺序的落点都在画面里（x −4…6、y −2…3）；16 种有序选法里 6 种换了顺序结果相同：同一种做两次的 4 种，加「拉长 + 上下翻转」的两个顺序；两种不同的变换里只有这一对可交换 | `orders` | 断言 |

## 推导

### 推导 A：逐行点积和按列相加是同一个数（第 2、3 条）

$W$ 是 m 行 n 列，$x$ 有 n 个数。按行：结果第 i 个数是第 i 行和 x 的点积 $\sum_j W_{ij}x_j$，每一行要和 x 一一配对，所以 x 里的数必须有 n 个；m 行给出 m 个数。按列：$x_1\times$ 第一列 $+\cdots+x_n\times$ 第 n 列，它的第 i 个数是 $\sum_j x_j W_{ij}$。两者是同一堆乘积 $W_{ij}x_j$ 按不同顺序加起来，相等。例：$W_2=\begin{pmatrix}1&-1\\1&2\end{pmatrix}$，$x=(2,1)$：按行 $1\cdot2+(-1)\cdot1=1$、$1\cdot2+2\cdot1=4$；按列 $2(1,1)+1(-1,2)=(1,4)$。

### 推导 B：(1, 0) 落到第一列（第 4 条）

代入第 3 条：$W(1,0)=1\times$ 第一列 $+0\times$ 第二列 = 第一列；$W(0,1)$ = 第二列。

### 推导 C：线性，原点不动，直线不弯（第 5、6 条）

$W(au+bv)$ 的第 i 个数 $\sum_j W_{ij}(au_j+bv_j)=a\sum_j W_{ij}u_j+b\sum_j W_{ij}v_j$，即 $aWu+bWv$。取 $a=b=0$：$W0=0$，原点不动。一条直线上的点写成 $p+td$（t 取所有实数），乘以后是 $Wp+t\,Wd$：$Wd\ne0$ 时是一条直线，$Wd=0$ 时所有点落到 $Wp$ 一个点上。t 等间隔（$t=0,1,2,\dots$），落点之间每步差 $Wd$，也等间隔。所以方格网的线变完不会弯。

反例：$(x,y)\mapsto(x^3,y)$ 把水平线 $y=k$ 送到 $y=k$，把竖直线 $x=k$ 送到 $x=k^3$，也固定原点。但 (2, 0) 落到 (8, 0)，(1, 0) 落到 (1, 0)，所以不保留两倍缩放。

### 推导 D：拉长、旋转（第 7、26 条）

$\begin{pmatrix}a&0\\0&d\end{pmatrix}(x,y)=(ax,dy)$：横坐标乘 a，竖坐标乘 d；a = 2、d = 1 就是横着拉长两倍。旋转：MML 式 (3.76) 的 $R(\theta)$ 取 θ = 90°，$\cos90^\circ=0$、$\sin90^\circ=1$，得两列 (0, 1)、(−1, 0)：(1, 0) 转到 (0, 1)，(0, 1) 转到 (−1, 0)，都是逆时针转 90°。

### 推导 E：两列在一条线上就压扁（第 8 条）

设第二列 = k × 第一列 $c$（$c\ne0$）。则 $W(x,y)=xc+y\,kc=(x+ky)\,c$：所有点都落在过原点、沿 c 的那条线上。$x+ky$ 相同的点（比如 (k, 0) 和 (0, 1)）落到同一处，从结果分不出原来是哪个，没法还原。第一列为 0、第二列不为 0 时同理（对调两列的角色）；两列都为 0 时每个点都落到原点。片子和实验的例子是 (1, 1)、(−1, −1)（k = −1）：(1, 0) 和 (0, −1) 都落到 (1, 1)。

### 推导 F：逐列乘，按每格做点积的算法数乘法（第 10、11 条）

$C=AB$ 的第 j 列是 $C_{i,j}=\sum_k A_{i,k}B_{k,j}$（i 取遍各行），只用到 B 的第 j 列，正是 $A\times$（B 的第 j 列）。所以把 B 个向量并排成一张表再乘，和一个一个乘，得到的每一列完全一样。每个结果格是一次 n 项点积（n 个乘法），结果有 m·B 格，共 m·n·B 个乘法；一个一个乘是 B 次、每次 m·n 个，也是 m·n·B。

### 推导 G：两步合成一个矩阵，顺序不能换（第 12、13、14 条）

把 $x$ 竖着写，且 A 的行数等于 B 的列数，先 A 后 B 就是 $B(Ax)$。按第 10 条，$BA$ 的第 j 列是 $B\times$（A 的第 j 列），而 A 的第 j 列是第 j 个基向量走完第一步落的地方，再乘 B 就是走完两步落的地方；所以 $(BA)x$ 和 $B(Ax)$ 对每个基向量相同，按第 3 条（按列读）对每个 x 都相同。$S=\begin{pmatrix}2&0\\0&1\end{pmatrix}$，$R=\begin{pmatrix}0&-1\\1&0\end{pmatrix}$：$SR=\begin{pmatrix}0&-2\\1&0\end{pmatrix}$（两列 (0, 1)、(−2, 0)），$RS=\begin{pmatrix}0&-1\\2&0\end{pmatrix}$（两列 (0, 2)、(−1, 0)），不相等。F 走 SR：竖杆 (0, 0)–(0, 2) 落到 (0, 0)–(−4, 0)，横杆长 1 → 1：躺倒、横着被拉长；走 RS：竖杆落到 (0, 0)–(−2, 0)，横杆长 1 → 2，竖着被拉长。拉长 S 和上下翻转 $F=\begin{pmatrix}1&0\\0&-1\end{pmatrix}$ 都只有对角线，$SF=FS=\begin{pmatrix}2&0\\0&-1\end{pmatrix}$，可以交换。

### 推导 H：横着写是每一列点积（第 17 条）

把 x 看成 1 行 n 列的矩阵。按第 9 条，$xA$ 的第 j 个数 = x（唯一的一行）和 A 的第 j 列的点积。由第 16 条 $(xA)^{\top}=A^{\top}x^{\top}$：竖着写时，矩阵是 $A^{\top}$，它的第 j 行就是 A 的第 j 列。所以「横着写，矩阵 A 放右边」和「竖着写，矩阵 $A^{\top}$ 放左边」算的是同一串数，只是表格行列对调。`nn.Linear` 的 $y=xA^{\top}+b$ 里，A 存成（输出个数，输入个数），和竖着写的 $W$ 同一个排法。

### 推导 I：只转不变形、翻面（第 24、25 条）

两列 $c_1=(a,c)$、$c_2=(b,d)$。垂直：$ab+cd=0$，所以 $c_2=k(-c,a)$；一样长：$|k|=1$。$\det=ad-bc=k(a^2+c^2)$，$\det>0$ 时 $k=1$，$W=\begin{pmatrix}a&-c\\c&a\end{pmatrix}=L\,R(\theta)$，$L=\sqrt{a^2+c^2}$，$\theta$ 是第一列的方向角：先转 θ，再把边长整体乘 L，形状不变。L 大于 1 时放大，介于 0 和 1 时缩小。翻面：$\det$ 的符号就是从 $c_1$ 转到 $c_2$（转不到 180°）的方向：正是逆时针、负是顺时针。原来 (1, 0) 到 (0, 1) 是逆时针；变完要顺时针，说明图形的朝向反了。比如 ((2, 1), (0, −1)) 的两列是 (2, 0)、(1, −1)，行列式为 −2，两列夹角变为 45°，边长也变了。

## 课文对照

| 课文、片子里的说法 | 底稿 |
| --- | --- |
| 回想：点积是同一个位置相乘再相加，(3, 1) · (1, 2) = 5 | 27 |
| 矩阵：排成行和列的一张数字表，三行两列 | 1 |
| 每一行和向量做一次点积；几行就出来几个数；每行几个数，向量就要几个数 | 2、N1 |
| (1, 0) 落到第一列，(0, 1) 落到第二列 | 4、N2 |
| (2, 1) 是两份第一列加一份第二列，得 (1, 4)，和逐行点积一样 | 3、N2 |
| 矩阵乘向量给出线性变换，结果是网格线不会弯，原点固定 | 5、6 |
| 第一列 (2, 0) 横着拉长两倍；两列 (0, 1)、(−1, 0) 转 90° | 7、N3 |
| 两列同在过原点的直线上且至少一列非零时，平面压成一条线 | 8、N3 |
| 一整批并排成列，矩阵分别乘每一列，结果也并排；每一格是一行和一列的点积：矩阵乘法 | 9、10、N4 |
| 左边的列数要等于右边的行数 | 9 |
| 按每格做点积的算法，乘法次数相同 | 11、N5 |
| 向量竖着写且两步尺寸相配时，合成矩阵里后做的在左边；第一列 (0, 1) 是 (1, 0) 走完两步落的地方 | 12、N6 |
| 换个顺序是另一个矩阵，F 竖着被拉长 | 13、14、N6 |
| 神经网络的一层，第一步是训练出来的矩阵乘一整批输入 | 21、10 |
| 课程的单头自注意力里，查询、键、值由同一个位置的向量分别乘矩阵得到 | 22、19 |
| 横着写时矩阵在右，每一列和向量点积，表格行列对调 | 16、17、19、20 |
| 押注：第二列改成 (1, 1)，(x, y) → (x + y, y) | 3、6、N7 |
| 不是对应位置相乘（逐元素乘法） | 15 |
| 实验一的提示：翻面、只转不变形、只沿坐标轴伸缩、压扁 | 8、24、25、26 |
