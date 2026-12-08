# 事实底稿：没有标签也能学（`classic/unsupervised`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句。

来源简称：

- **SK-clu**：scikit-learn 用户指南 2.3「Clustering」，2.3.2 节「K-means」，<https://scikit-learn.org/stable/modules/clustering.html>。
- **SK-dec**：scikit-learn 用户指南 2.5「Decomposing signals in components」，2.5.1 节「Principal component analysis (PCA)」，<https://scikit-learn.org/stable/modules/decomposition.html>。
- **SK-lda**：scikit-learn 示例「Comparison of LDA and PCA 2D projection of Iris dataset」，<https://scikit-learn.org/stable/auto_examples/decomposition/plot_pca_vs_lda.html>。
- **SK-tree**：scikit-learn 用户指南 1.10「Decision Trees」，<https://scikit-learn.org/stable/modules/tree.html>。
- **CS229-km**：Andrew Ng，Stanford CS229 讲义「The k-means clustering algorithm」，<https://cs229.stanford.edu/notes2020spring/cs229-notes7a.pdf>（3 页，PDF 全文读过）。
- **CS229-pca**：Andrew Ng，Stanford CS229 讲义 Part XI「Principal components analysis」，<https://cs229.stanford.edu/notes2020spring/cs229-notes10.pdf>（6 页，PDF 全文读过）。
- **MNIST**：LeCun、Cortes、Burges 的 MNIST 页面。原址 yann.lecun.com/exdb/mnist 这次连不上（连接被关闭），读的是一份镜像 <https://pranabdas.github.io/drive/datasets/mnist-handwritten-digits/mnist-handwritten-digits.html>，属二手；用到的几个事实另由数据文件本身核过（见第 21 条）。2026-12-08 修订补读：Bottou 的 infimnist 页 <https://leon.bottou.org/projects/infimnist> §1「The examples numbered 0 to 9999 are the standard MNIST testing examples」「10000 to 69999 are the standard MNIST training examples」、§5「a vector of 784 unsigned bytes organized in row major order」「ranging from 0 (white) to 255 (black)」。LeCun 等 1998 年论文 §III.A 这次被 Anubis 拦住打不开，所以不依赖它；「0 是背景、255 是前景」只由镜像和 Bottou 的白/黑支撑，课上只说「0 是背景，1 是最浓的笔画」。课程用的文件是 `scripts/data/corpus/fetch.sh` 从 PyTorch 的镜像下载、带校验和的那四个。

## 无监督学习、聚类和降维

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 有监督学习的训练样本各配着一个要预测的值（标签，可以是观测值或人工标注的类别）；只有数据、没有标签时，叫无监督学习 | 定论 | CS229-km 第 1 页：「we are given a training set {x(1), . . . , x(n)} … but no labels y(i) are given. So, this is an unsupervised learning problem.」SK-clu 2.3 开头：「Clustering of unlabeled data can be performed with the module sklearn.cluster.」 | 开 | 旁白 `hook`、`none`、`name`，课文开头，术语。片头图上的颜色是事先配好的类别（甲乙丙是生成数据时留下的来源编号），聚类时不交给算法 |
| 2 | 聚类：把数据分成几组，组里的点彼此相近 | 定论 | CS229-km 第 1 页：「want to group the data into a few cohesive "clusters."」SK-clu 2.3.2：k-means「clusters data by trying to separate samples in n groups」 | 开 | 旁白 `cluster`，术语 |
| 3 | 降维：用更少的数描述每个数据点；PCA 是一种降维方法，k 个数代替原来的 d 个数 | 定论 | CS229-pca 第 5 页：「whereas x(i) ∈ ℝ^d, the vector y(i) now gives a lower, k-dimensional, approximation/representation for x(i). PCA is therefore also referred to as a dimensionality reduction algorithm.」SK-dec 2.5.1.3：「reducing the dimensionality and preserving most of the explained variance」 | 开 | 旁白 `name`、`digit`、`fewer`，术语 |

## k-means

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 4 | k-means 的组数 k 要事先定下 | 定论 | SK-clu 2.3.2：「This algorithm requires the number of clusters to be specified.」CS229-km：「k (a parameter of the algorithm) is the number of clusters we want to find」 | 开 | 旁白 `pick`、`chooseK`，「哪里会错」 |
| 5 | 起点：最基本的做法是从数据里随机挑 k 个点当中心 | 定论 | SK-clu 2.3.2：「The first step chooses the initial centroids, with the most basic method being to choose k samples from the dataset X.」CS229-km：「we could choose k training examples randomly, and set the cluster centroids to be equal to the values of these k examples. (Other initialization methods are also possible.)」 | 开 | 旁白 `pick`，实验一（起点 n 用种子 n 抽 k 个点） |
| 6 | 之后两步轮流做：每个点分给离它最近的中心；每个中心挪到分给它的点的平均位置；重复到不再变 | 定论 | CS229-km：「(i) "Assigning" each training example x(i) to the closest cluster centroid μj, and (ii) Moving each cluster centroid μj to the mean of the points assigned to it.」SK-clu 2.3.2：「The first step assigns each sample to its nearest centroid. The second step creates new centroids by taking the mean value of all of the samples assigned to each previous centroid.」 | 开 | 旁白 `step1`、`step2`、`repeat`，课文，实验一 |
| 7 | 两个中心之间的分界，是两中心连线的垂直平分线（平面上是一条直线）；每个中心管的那一块是若干半平面的交，所以是凸的一块 | 定论 | 推导 D、E。SK-clu 2.3.2：「The algorithm can also be understood through the concept of Voronoi diagrams. … Each segment in the Voronoi diagram becomes a separate cluster.」 | 开、推导 | 旁白 `line`，`<Predict>`，「哪里会错」，小结 |
| 8 | k-means 的损失：每个点到它所在组的中心的距离平方，全部加起来（scikit-learn 叫 inertia / within-cluster sum-of-squares，CS229 叫 distortion J） | 定论 | SK-clu 2.3.2：「The K-means algorithm aims to choose centroids that minimise the inertia, or within-cluster sum-of-squares criterion」；CS229-km：「J(c, μ) = Σ ‖x(i) − μc(i)‖² … J measures the sum of squared distances between each training example x(i) and the cluster centroid μc(i) to which it has been assigned」 | 开 | 旁白 `loss`，课文，`<Deeper>`，实验一读数 |
| 9 | 分组一步不会让损失变大，挪中心一步也不会；损失只降不升 | 定论 | CS229-km：「k-means is exactly coordinate descent on J. … Thus, J must monotonically decrease」。推导 A、B | 开、推导 | 旁白 `why`，`<Deeper>`，课文 |
| 10 | 本课的实现里，一样近时点留在原来的组，所以有点换组时损失严格下降；分法有限，同一种分法不会出现第二次，这一版一定会停（不推广成一般实现的保证；实现里还有 60 轮上限，核查复算：本课可选的设置都在 19 轮内停） | 定论 | 推导 C（针对 `src/widgets/classic/kmeans.ts` 的写法）。一般情形 SK-clu 2.3.2：「Given enough time, K-means will always converge」；CS229-km 注明理论上可能在损失完全相同的几种分法之间来回，「but this almost never happens in practice」 | 开、推导 | 旁白 `why`，`<Predict>` 的解释，小测 1 第 3 项的提示 |
| 11 | 停下的地方可能只是局部最低，和起点有关；常见做法是换不同起点多跑几次，留损失最低的 | 定论 | CS229-km：「J is a non-convex function, and so coordinate descent on J is not guaranteed to converge to the global minimum. … one common thing to do is run k-means many times (using different random initial values for the cluster centroids μj). Then, out of all the different clusterings found, pick the one that gives the lowest distortion」；SK-clu 2.3.2：「this may be to a local minimum. This is highly dependent on the initialization of the centroids. As a result, the computation is often done several times, with different initializations of the centroids.」 | 开 | 旁白 `local`、`bad`、`tries`，课文，`<Deeper>`，「哪里会错」 |
| 12 | k-means++ 是一种让起点彼此离得远一些的起法 | 定论 | SK-clu 2.3.2：「the k-means++ initialization scheme … This initializes the centroids to be (generally) distant from each other」 | 开 | `<Deeper>` |
| 13 | 中心越多，能降到的最低损失越低（不会升）；每个点自己当中心时损失是 0。所以不能只挑损失最小的 k。「十个起点里最低」随 k 逐项下降是这组三团数据上的实测，理论只保证最低值不升；重复点或已为 0 时可以持平 | 定论 | 推导 F | 推导 | 旁白 `chooseK`，小测 1，`<Deeper>`，「哪里会错」 |
| 14 | k-means 假定组是凸的、各方向差不多的团；对拉长的、形状不规则的组效果差 | 定论 | SK-clu 2.3.2：「Inertia makes the assumption that clusters are convex and isotropic, which is not always the case. It responds poorly to elongated clusters, or manifolds with irregular shapes.」 | 开 | 「哪里会错」（月牙、圆环）、小结 |
| 15 | 中心一般不是数据里的点，但和数据在同一个空间 | 定论 | SK-clu 2.3.2：「The means are commonly called the cluster "centroids"; note that they are not, in general, points from X, although they live in the same space.」 | 开 | 术语「聚类中心」 |

## 主成分分析

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 16 | PCA 找一个方向，让数据投影到这个方向上以后方差最大；这个方向是协方差矩阵最大特征值的特征向量，投影的方差就是那个特征值 | 定论 | CS229-pca 第 3 页：「finding the unit vector u so that when the data is projected onto the direction corresponding to u, the variance of the projected data is maximized」；第 5 页：「the maximizing this subject to ‖u‖2 = 1 gives the principal eigenvector of Σ」，脚注 1：「Σu = λu」。推导 G | 开、推导 | 旁白 `turn`、`pc1`，`<Deeper>`，课文 |
| 17 | 降到 k 维时，依次取前 k 个特征向量；它们两两垂直，叫前 k 个主成分；每个点用它在这 k 个方向上的投影（k 个数）来代表 | 定论 | CS229-pca 第 5 页：「we should choose u1, . . . , uk to be the top k eigenvectors of Σ. The ui's now form a new, orthogonal basis for the data.」「The vectors u1, . . . , uk are called the first k principal components of the data.」SK-dec 2.5.1.1：「a set of successive orthogonal components that explain a maximum amount of the variance」 | 开 | 旁白 `pca`，课文，术语「主成分」「主成分分析」 |
| 18 | 留下的方差最大，等价于把点投影再还原时的误差（距离平方和）最小 | 定论 | CS229-pca 第 6 页：「PCA can also be derived by picking the basis that minimizes the approximation error arising from projecting the data onto the k-dimensional subspace spanned by them.」推导 H | 开、推导 | 旁白 `lost`、`rebuild`，`<Deeper>`，实验二的提示，小结 |
| 19 | PCA 只减去平均、不自动缩放各个特征；特征的尺度就是对方差的权重：如果差别只是单位造成的，可以先把每个特征缩放到可比的尺度（如减平均、除以标准差，标准差不为 0），想保留真实量纲差异时用原尺度；不缩放时方差大的特征主导结果。本课的像素统一除以 255，没有逐列标准化 | 定论 | SK-dec 2.5.1.1：「PCA centers but does not scale the input data for each feature before applying the SVD.」CS229-pca 第 2 页：「Dividing by the standard deviation σj rescales each coordinate to have unit variance, which ensures that different attributes are all treated on the same "scale." For instance, if x1 was cars' maximum speed in mph (taking values in the high tens or low hundreds) and x2 were the number of seats (taking values around 2-4), then this renormalization rescales the different attributes to make them more comparable.」推导 I | 开、推导 | 旁白 `units`，小测 2，「哪里会错」 |
| 20 | PCA 不用标签，找的是方差最大的方向；用上标签找类与类之间差异的方法（如 LDA）是另一回事。方差最大的方向不一定能把你关心的类分开 | 定论 | SK-lda：「PCA … identifies the combination of attributes (principal components, or directions in the feature space) that account for the most variance in the data」「LDA, in contrast to PCA, is a supervised method, using known class labels.」后半句由推导 K 的构造例子说明（片子里明说是「假如」）。标签已知时可以用 LDA 一类监督方法专门找区分类别的方向（SK-lda）。本课里：PCA 的拟合、200 张图的坐标只用像素；挑这 200 张（每个数字前 20 张）和上色用了测试标签 | 开、推导 | 旁白 `colour`、`careful`，小测 3，「哪里会错」 |

## 数据

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 21 | MNIST 是手写数字图：训练集 60,000 张、测试集 10,000 张，每张 28 × 28 个像素，按行存，每个像素 0–255，0 是背景（白），255 是前景（黑） | 定论 | MNIST（镜像）：「has a training set of 60,000 examples, and a test set of 10,000 examples.」「the images were centered in a 28x28 image」「Pixels are organized row-wise. Pixel values are 0 to 255. 0 means background (white), 255 means foreground (black).」数据文件本身：`scripts/data/classic/mnist_pca.py` 读文件头，断言幻数 2051、行列 28 × 28，打印 `train (60000, 784), test (10000, 784)` | 开 | 旁白 `digit`，片子第 4 章「每格一个数：0 是白，1 是最黑」（课程把 0–255 除以 255），实验二 |
| 22 | 一张 28 × 28 的图是 784 个数，可以看成 784 维空间里的一个点（一个有 784 个数的向量） | 定论 | 推导：28 × 28 = 784；向量是一串有顺序的数（`docs/facts/math/vectors.md` 第 1 条） | 推导 | 旁白 `digit`、`pca`，课文 |
| 23 | 决策树对一个样本的预测：从根开始，按特征和阈值的规则一问一答往下走，落到哪片叶子就给出那片叶子的结论 | 定论 | SK-tree 1.10：「The goal is to create a model that predicts the value of a target variable by learning simple decision rules inferred from the data features.」页面上 `export_text` 的例子：「\|--- petal width (cm) <= 0.80 / \|   \|--- class: 0 …」，按规则从上往下读到 `class` 那一行 | 开 | `<Recall>`（`classic/trees` 合并后对一遍叫法） |

写法提醒：

- 第 10 条：「一定会停」是本课实现的性质（一样近就留在原组）。旁白 `why` 把「点只会换到更近的中心」说出口，再说「分法只有有限多种」，推理完整；不要写成一般 k-means「保证收敛到最好」。
- 第 11 条：起点 1 一开始也有两个中心落在同一团里（下面团的两个点），照样分出了三团；所以旁白讲起点 3 时只说结果（一团劈成两半、两团合成一组），不说「因为两个中心挤在一团里」。
- 第 13 条：「中心越多，损失越低」说的是能降到的最低损失。单次运行不一定（某个起点可能停得更高），实验里比的是「十个起点里最低」。
- 第 16、18 条：「方差」在片子里定义成「离平均多远，平方，再平均」（除以 n）。实验二的「保留的方差」按训练图的平均图算，见 N12。
- 第 20 条：「0 和 1 分在两头」只说数据里看到了什么，不说原因（不写「因为 0 是圈、1 是竖」）。
- 第 21 条：只有镜像能打开，原页面连不上；数字和格式另由数据文件核过。不写 MNIST 的历史和来源细节。
- 「标签」在课程里指训练样本配着的、要预测的值（回归的目标值、分类的类别都算）。第一批里 `generalize/classification` 等课可能有自己的叫法，合并后对一遍。
- 片子里的「中心」只指聚类中心；PCA 那一段用「平均位置」，不用「中心」。

## 推导

**A. 分组一步不升。** 固定中心 $\mu_1,\dots,\mu_k$，$J=\sum_i \lVert x_i-\mu_{c_i}\rVert^2$ 是各点各自一项之和，第 $i$ 项只和 $c_i$ 有关。把 $c_i$ 换成离 $x_i$ 最近的中心，这一项不会变大，其余项不变，所以 $J$ 不升；若有点换到严格更近的中心，$J$ 严格下降。

**B. 挪中心一步不升。** 固定分组，第 $j$ 组的项是 $\sum_{x\in S_j}\lVert x-\mu\rVert^2$。记 $\bar x$ 为这组的平均，$\sum (x-\bar x)=0$，所以
$\sum\lVert x-\mu\rVert^2=\sum\lVert (x-\bar x)+(\bar x-\mu)\rVert^2=\sum\lVert x-\bar x\rVert^2+n\lVert\bar x-\mu\rVert^2$，
在 $\mu=\bar x$ 处最小。空组没有项，中心留在原地不影响 $J$。

**C. 一定会停（本课的实现）。** 对一种分法 $P$，记 $L(P)$ 为把各中心放在各组平均处的损失（由 B，这是这种分法下最小的损失）。第 $t$ 轮挪完中心后损失是 $L(P_t)$。下一轮分组若有点换组，由 A（平局不换，换就是严格更近）$J(P_{t+1},\mu_t)<J(P_t,\mu_t)=L(P_t)$，再由 B $L(P_{t+1})\le J(P_{t+1},\mu_t)<L(P_t)$。所以每换一次分法，$L$ 严格下降，同一种分法不会出现两次。分法至多 $k^n$ 种，有限步后某次分组没有点换组，停下。

**D. 分界是垂直平分线。** $\lVert x-a\rVert^2=\lVert x-b\rVert^2 \iff -2x\cdot a+\lVert a\rVert^2=-2x\cdot b+\lVert b\rVert^2 \iff 2x\cdot(b-a)=\lVert b\rVert^2-\lVert a\rVert^2$。这是法向量为 $b-a$ 的一条直线（高维时是超平面），中点 $(a+b)/2$ 满足它：$2\cdot\frac{a+b}{2}\cdot(b-a)=\lVert b\rVert^2-\lVert a\rVert^2$。

**E. 每组是凸的一块；k = 2 时两组被一条直线隔开。** 中心 $a$ 管的区域是 $\{x:\lVert x-a\rVert\le\lVert x-c\rVert\ \forall c\}$，由 D 是若干个半平面的交，凸。k = 2 时两组就是这条直线的两侧。实验里两条月牙不能被任何直线严格分开，证据是两个凸包相交：同一条月牙里从 (−2.647, 1.164) 到 (1.002, −0.197) 的线段，与另一条里从 (−1.552, 0.853) 到 (2.900, −1.113) 的线段，交于约 (−0.1324, 0.2261)（交点已手算复验；两个端点各属哪条月牙，以核查的复算为准）。测试里 180 个方向的枚举只当回归检查，不当证明（`unsupervised.test.tsx`「the moons interlock」）。

**F. 最低损失随 k 不升，k = n 时为 0。** 设 $J_k^*$ 是 k 个中心能达到的最低损失，取达到它的中心，再加一个中心放在某个不是中心的数据点 $x$ 上：$x$ 那一项变成 0，其他点可以留在原来的中心，所以 $J_{k+1}^*\le J_k^*-\lVert x-\mu_{c(x)}\rVert^2\le J_k^*$；若这些点两两不同且 $k<n$，总能选到一项大于 0 的 $x$，严格下降。$k=n$ 时每个点自己当中心，每项为 0。

**G. 投影的方差。** 单位向量 $u$，投影 $u\cdot(x_i-\bar x)$ 的平均是 0，方差 $\frac1n\sum(u\cdot(x_i-\bar x))^2=u^\top\Sigma u$，$\Sigma=\frac1n\sum(x_i-\bar x)(x_i-\bar x)^\top$。在 $\lVert u\rVert=1$ 下，$u^\top\Sigma u$ 的最大值是 $\Sigma$ 的最大特征值 $\lambda_1$，在对应的特征向量处取到（$\Sigma$ 对称，按特征向量展开 $u=\sum a_iv_i$，$u^\top\Sigma u=\sum\lambda_ia_i^2\le\lambda_1\sum a_i^2$）。二维时特征值、特征向量有闭式：$\lambda=\frac{s_{xx}+s_{yy}}2\pm\sqrt{(\frac{s_{xx}-s_{yy}}2)^2+s_{xy}^2}$，第一主成分的角度 $\theta$ 满足 $\tan2\theta=\frac{2s_{xy}}{s_{xx}-s_{yy}}$（`pca2.ts` 的 `pca2`）。

**H. 留下的 + 丢掉的 = 全部（勾股）。** $u_1,\dots,u_k$ 两两垂直、长度为 1。$x-\bar x=\sum_{j\le k}c_ju_j+r$，$c_j=u_j\cdot(x-\bar x)$，$r$ 和每个 $u_j$ 垂直。所以 $\lVert x-\bar x\rVert^2=\sum_{j\le k}c_j^2+\lVert r\rVert^2$。还原的图是 $\hat x=\bar x+\sum c_ju_j$，$x-\hat x=r$，还原误差就是 $\lVert r\rVert^2$。对所有点求和：总的离平均的距离平方和 = 留下的 + 还原误差，总量固定，留下的越多，误差越少。二维时 $k=1$：投影的方差 + 点到线的距离平方的平均 = 两个方向方差之和（`spreadAlong + lostAcross = total`，测试对 1800 个角度断言）。

**I. 一个坐标乘上 f。** 新的协方差 $\begin{pmatrix}f^2s_{xx}&fs_{xy}\\fs_{xy}&s_{yy}\end{pmatrix}$。$f$ 越大，$\tan2\theta=\frac{2fs_{xy}}{f^2s_{xx}-s_{yy}}\to0$，第一主成分转向那个坐标轴，它的方差份额趋于 1。片子里那团点乘上 10 以后，夹角 2.7°、份额 99.9%（N9）。

**J. 沿一个方向走，像素怎么变。** $x+a\,u$ 的第 $i$ 个像素变了 $a\,u_i$：$u_i>0$ 的格子随 $a$ 增大而变大（更黑），$u_i<0$ 的变小（更白）。片子第 4 章把方向画成图：蓝 = 正，橙 = 负。

**K. 「两类沿窄的方向分开」的构造。** `pca2.ts` 的 `TWO_CLASSES`：把那团点按在第一主成分哪一侧分成两类，各自沿垂直方向推开 0.35。两类在垂直方向上完全分开；投到第一主成分上，两类的范围互相覆盖（测试断言）。这是为了说明而造的例子，片子里说「要是」「假如」。

## 实验和片子里的数（代码算，测试守着）

数据和算法在 `src/widgets/classic/`；测试在 `src/widgets/classic/unsupervised.test.tsx`（实验和课文）和 `src/films/classic/unsupervised/film.test.ts`（片子）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 三团各 30 个点（共 90），两条月牙 120 个点 | `kmeans.ts` 的 `DATA`：三团是 `rng(20261208)` 的正态分布（标准差 0.55，中心 (−2.2, 2.1)、(2.1, 2.3)、(0.1, −1.5)），月牙是引擎的 `moons(120, 0.07, rng(7))` 拉伸 2.3 倍 | 「three blobs of 30 points…」 |
| N2 | 起点 1、k = 3：第一次分组后 677.5，停在 54.9，共 4 次分组 | `run("blobs", 3, 1)` | 两个测试文件 |
| N3 | 起点 3、k = 3：停在 320.6，一团劈成两半、两团合成一组；其余 9 个起点都停在 54.9 | `run("blobs", 3, 3)`、`bestOfStarts("blobs", 3)` | 「start 3 …」「every start but 3 …」 |
| N4 | 三团，十个起点里最低的损失，k = 1…6：639.9、328.4、54.9、46.4、38.5、34.1 | `bestOfStarts("blobs", k)` | 「the lowest of the ten starts falls …」 |
| N5 | 两条月牙、k = 2：十个起点停下时，每组都混着至少 11 个另一条月牙的点 | `makeup("moons", …)` | 「two moons, k = 2 …」 |
| N6 | MNIST 测试集每个数字的前 20 张，共 200 张；方向是 6 万张训练图的前 50 个主成分 | `scripts/data/classic/mnist_pca.py` → `src/widgets/classic/mnist-pca.json`；`digits.ts` | 「200 test images …」 |
| N7 | 这 200 张图：前 2 个方向保留 15.7%，前 5 个 31.2%，前 20 个 63.2%，前 50 个 81.7%；过半要 12 个；平均摊开时一半要 392 个 | `kept(k)`、`fewestFor(0.5)`、`784 / 2` | 「on these 200 images …」 |
| N8 | 6 万张训练图上：前 2 个方向 16.8%，过半 11 个，到九成 87 个 | `TRAIN_RATIO`（特征值之比）、`fewestForTrain` | 「on the training images …」 |
| N9 | 片子的那团点：60 个点，第一主成分约 27°，留下约 94%；一个坐标 × 10 后夹角 2.7°、份额 99.9% | `pca2.ts`：`CLOUD`（`rng(1208)`，沿 28° 标准差 1.6、垂直 0.42），`pca2(stretched(CLOUD, 10))` | 「PCA on the plane …」、片子测试 |
| N10 | 只看第一个数，每张 0 都在每张 1 的同一侧；其余 8 个数字的平均位置都在 0 和 1 的平均之间 | `DIGITS[*].coords[0]`、`digitMeans()` | 「on the first number alone …」 |
| N11 | 还原误差的平方和 ÷ 总量 ≈ 1 − 保留的方差：正交方向下精确相等，浏览器里的方向存成 int16，方向点积矩阵偏离单位矩阵最大约 1.0e−5，两种比例最大差约 9.3e−7；课上写「约等于」，误差用显示处理前的还原值 | `error`、`kept`、`TOTAL` | 「the variance thrown away is exactly …」 |
| N12 | 「保留的方差」的定义：这 200 张图在前 k 个方向上的坐标平方和 ÷ 它们离**训练图平均图**的距离平方和。若改用这 200 张自己的平均图：前 2、5、20、50 个是 15.89%、30.84%、62.94%、81.60%（课上是 15.7%、31.2%、63.2%、81.7%），过半仍是 12 个。课上全部用训练图平均图的口径，并在旁白、读数、猜数题、细究里说明 | `digits.ts` 的 `kept` | 同上 |
| N13 | 片子的 60 个点：第一主成分（27.331°）的垂距直接相加是 18.339，转到 28.9° 是 18.287（更小）；PCA 最小化的是垂距**平方**的平均，即屏幕上的「丢掉的」0.17 | 一次性复算，`lostAcross`（均方垂距） | 无（说法已改成「平方再平均」） |
| N14 | 片中的 7（测试集索引 0）用 2、5、20、50 个方向还原，平方误差 33.56、28.27、14.24、6.60，单调下降 | `error(d, k)` | 无（一次性复算） |

补充条目（2026-12-08 修订，对应核查 #32）：

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 24 | 聚类算出的组号可以互换而损失不变，主成分的符号可以翻转而同一条轴不变；所以组和方向本身没有名字，意思要人对着数据看 | 定论 | 推导：损失只依赖分法；$u$ 与 $-u$ 给出同样的 $u^\top\Sigma u$。CS229-pca 第 5 页脚注 | 推导 | `<Deeper>` 后的「哪里会错」，术语「聚类」 |
| 25 | 把 7 的第 10 行读成数：从第一个有墨的格子前一格起 5 个是 0、0.26、0.45、0.28、0.45 | 定论 | `ROW_SHOWN`（核查复算） | 推导 | 片子第 4 章 |
