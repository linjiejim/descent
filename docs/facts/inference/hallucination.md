# 事实底稿：inference/hallucination

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 语言模型会生成看似合理但错误的内容；Kalai 等认为训练和评测过程奖励猜测而不是承认不确定（"language models hallucinate because the training and evaluation procedures reward guessing over acknowledging uncertainty"，摘要） | 主流解释 | https://arxiv.org/html/2509.04664 | 开 | 正文、片子 |
| 2 | 同文：预训练阶段的幻觉率下界与只出现一次的事实占比有关（§1.1）；建议改评测打分，在指令里写明信心门槛（§4.2） | 主流解释 | 同上 | 开 | Deeper、片子 |
| 3 | 《蟹谱》傅肱撰，宋 | 定论 | https://ctext.org/wiki.pl?if=gb&res=939702 | 开 | 实验（核对） |
| 4 | 《菌谱》南宋陈仁玉撰，淳祐五年（1245）成 | 定论 | https://zh.wikipedia.org/wiki/%E8%8F%8C%E8%B0%B1 | 开 | 实验、Deeper |
| 5 | 《糖霜谱》宋王灼著（维基记 1154 年） | 定论 | https://zh.wikipedia.org/wiki/%E7%B3%96%E9%9C%9C%E8%B0%B1 | 开 | 实验 |
| 6 | 韩彦直撰《橘录》 | 定论 | https://m.gushiwen.cn/guwen/book_a73b6e1c499c.aspx（二手，正文写 1178 年成书） | 开 | Deeper |
| 7 | 《广菌谱》维基文库题潘之恒撰 | 定论 | https://zh.wikisource.org/wiki/%E5%BB%A3%E8%8F%8C%E8%AD%9C（页面标「作者：潘之恒 明」） | 开 | Deeper |
| 8 | 《霜柑谱》《雾菱记》《松蕈录》为本课编的书名；各检索一次没有找到记载（不能证明绝对不存在） | 本课设定 | WebSearch 2026-12-24 | 开 | 实验 |
| 9 | 录制：deepseek-flash，温度 1，关思考，6 书 × 2 问法 × 5 次 = 60 次；原样问编的书 15 条里 11 条给出作者；加提示后 0 条，真书 15 条仍作答；《霜柑谱》5 个不同作者；《松蕈录》潘之恒 3 次 | 本课实测 | `public/data/inference/hallucination.raw.json`，`hallucination.test.tsx` | 开 | 正文、实验 |
| 10 | 只按对错打分（对 1 分，错和不答都是 0 分）时，任何大于 0 的把握下作答的期望分都不低于不答 | 定论 | 推导：期望分 p×1+(1−p)×0=p≥0 | 推导 | 片子、小测 |
