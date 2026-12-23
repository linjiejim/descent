# 事实底稿：interpretability/superposition

来源：Elhage 等 2022《Toy Models of Superposition》 https://transformer-circuits.pub/2022/toy_model/index.html （下称 TMS，打开正文读过）。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 模型表示的特征多于维度，叫叠加（「represent more features than they have dimensions. We call this phenomenon superposition」） | 定论（定义） | TMS | 开 | 正文、片子 |
| 2 | 有些神经元对多种不相干输入有反应（polysemantic neurons） | 定论 | TMS | 开 | 片子、小测 |
| 3 | 叠加假说：每个特征对应低维空间里的一个方向 | 主流解释 | TMS「each feature in the higher-dimensional model corresponds to a direction」 | 开 | 正文、片子 |
| 4 | 玩具模型 ReLU(WᵀWx+b)，x_i 以概率 S_i 为 0 否则 [0,1] 均匀，损失按重要性加权平方误差 | 定论 | TMS | 开 | Deeper、片子 |
| 5 | 特征稠密时只学最重要的两个、互相垂直；稀疏时能用叠加存下更多，代价是干扰 | 定论（玩具模型） | TMS 引言图 | 开 | 正文、片子 |
| 6 | 线性模型不出现叠加；ReLU 用来过滤干扰 | 定论（玩具模型） | TMS「add a ReLU afterwards for filtering」及两模型对比 | 开 | Deeper |
| 7 | 作者写明推广到真实网络很不清楚（「very unclear what to generalize to real networks」），几何结构可能部分是玩具特有 | 作者原话 | TMS | 开 | Deeper、片子 |
| 8 | 本课数字：稀疏度 0/0.5/0.7/0.8/0.9/0.95/0.99 留下 2/4/4/4/5/5/5 个；稀疏度 0.9 五边形相邻夹角约 72 度；手摆正五边形误差低于 0.03、两个垂直高于 0.03 | 本课实测 | `superposition-core.ts`、`superposition.test.tsx` | 开 | 正文、片子、实验 |

重要性 0.9^i、手摆时逐个从网格里挑误差最小的偏置、4 个起点取最好：本课的设置。方向不垂直时，串扰可能带出未出现的特征，也可能改变已出现的特征的读数，甚至互相抵消。丢掉方向后只读出 ReLU(b)，与输入无关。默认丁、戊都读出 0.05，见 `superposition.test.tsx`。
