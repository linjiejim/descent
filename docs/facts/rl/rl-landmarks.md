# rl/rl-landmarks 事实底稿

核实日期 2026-12-24。S&B = Sutton & Barto 第 2 版（作者主页 PDF）。「代码」指 `src/engine/rl-hack.ts`，`src/widgets/rl/rl-landmarks.test.tsx` 断言。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | TD-Gammon：Tesauro 的双陆棋程序，神经网络加 TD(λ)；奖励只有赢时非零；和自己下棋；0.0 版约 30 万局后与此前最好的双陆棋程序相当；后来版本加了专门特征和搜索 | 定论 | S&B §16.1：“After playing about 300,000 games against itself … approximately as well as the best previous backgammon computer programs”；“the reward is always zero except upon winning” | 开 | 旁白、案例卡 |
| 2 | DQN（Mnih 等 2015）：同一结构和参数学 49 个 Atari 游戏，每个游戏权重各训；奖励为分数涨 +1、跌 −1、不变 0；在模拟器里交互 | 定论 | §16.5：“+1 whenever it increased, −1 whenever it decreased, and 0 otherwise”、“49 different Atari 2600 video games” | 开 | 案例卡、旁白 |
| 3 | AlphaGo（2016）：先用人类棋谱监督学习，再强化学习自我对弈提高，配树搜索；曾赢职业棋手樊麾和李世石 | 定论 | §16.6.1、§16.6.2（“defeated Fan Hui … 5 games to 0, … Lee Sedol by 4 games to 1”） | 开 | 案例卡、旁白 |
| 4 | AlphaGo Zero 只用规则和自我对弈，不用人类数据；AlphaZero（2017）一个算法学象棋、将棋、围棋，从随机走法开始，只给规则 | 定论 | §16.6.2；[arXiv 1712.01815](https://arxiv.org/abs/1712.01815) 摘要 | 开 | 案例卡、旁白 |
| 5 | InstructGPT：标注员排序 → 训奖励模型预测标注员偏好 → 用 PPO 以它为奖励优化；对齐的是这批人的偏好 | 定论 | [arXiv 2203.02155](https://arxiv.org/html/2203.02155)：“We use the output of the RM as a scalar reward”；“aligns the behavior of GPT-3 to the stated preferences of a specific group of people” | 开 | 案例卡、旁白、代价 |
| 6 | CoastRunners（OpenAI，2016-12-21，Clark 与 Amodei）：不直接奖励沿赛道前进，打靶子得分；智能体在一处水域打转反复撞靶子，得分比人类玩家平均高约 20% | 作者的记录 | [OpenAI 博客](https://openai.com/index/faulty-reward-functions/) | 开（经 WebFetch 读到原句） | 旁白、正文 |
| 7 | 强化学习的智能体可能发现让环境给奖励的意外办法 | 定论 | §17.4：“can discover unexpected ways to make their environments deliver reward” | 开 | 旁白 |
| 8 | 小网格：靶子值 2 时 20 个种子都不到终点，总分 26；值 0 时到终点得 10 | 本课实验 | 测试 | 代码 | 正文 |
