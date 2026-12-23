# frontier/embodied 事实底稿（写于 2026-12）

- [R] RT-2，https://arxiv.org/html/2307.15818
- [P] π0，https://arxiv.org/html/2410.24164
- [D] Tobin 等 2017（域随机化），https://arxiv.org/html/1703.06907
- [算] `src/widgets/frontier/embodied-core.ts`

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | RT-2 把末端位移、夹爪等离散成 256 档，写成整数 token，由视觉语言模型输出；这类叫视觉-语言-动作模型 | 一项研究 | [R] | 开：「express the actions as text tokens」 | 片 vla、bins，细究 |
| 2 | RT-2 作者称不会因此获得做新动作的能力 | 一项研究 | [R] 局限 | 开：「does not acquire any ability to perform new motions」 | 细究 |
| 3 | π0 用流匹配从噪声出发分步生成一段连续动作 | 一项研究 | [P] 第 4 节、附录 | 开：「integrating the learned vector field from τ = 0 to τ = 1」 | 片 flow，细究 |
| 4 | Tobin 等用随机化纹理，只用仿真数据训的定位器在真实场景平均定位误差约 1.5 cm，和本实验命中门槛无关 | 一项研究 | [D] 第 IV 节、表 I | 开 | 片 rand，细究 |
| 5 | 相机整体偏移时，只看球修正消不掉，球和手都看能抵消 | 数学 | 每次观测有独立抖动（标准差 0.1 cm）。旧目标加上观测的球与手之差再分格，抵消共同固定偏移 | 推导 | 押注、小测 |
| 6 | 100 个球的命中数：无偏 100；偏 4 只看球 0、看球和手 100（64 格，臂长无误差） | 实测 | [算] `score` | 推导（测试断言） | 实验 |
| 7 | 仿真和真实的物理、画面有差距（reality gap） | 定论 | [D] 摘要 | 开 | 片 gap |

## 口径

「碰到」= 指尖离球心不超过 1.5 厘米。100 个球是固定种子抽的；页面的数是改完全部次数之后的。
