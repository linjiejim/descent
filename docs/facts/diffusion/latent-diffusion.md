# diffusion/latent-diffusion 事实底稿

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 潜扩散分两步：先训自编码器，再在潜空间训扩散模型，为的是省计算 | 定论 | https://arxiv.org/html/2112.10752v2 §1、§3 | 开 | 片子 idea、Deeper、小测 |
| 2 | 条件经交叉注意力进入去噪网络（查询来自网络的中间表示，键和值来自条件编码） | 定论 | 同上 §3.3 | 开 | 片子 cross、Deeper |
| 3 | Stable Diffusion v1-4：自编码器下采样 8 倍，H×W×3 到 H/8×W/8×4 | 定论（该模型） | https://huggingface.co/CompVis/stable-diffusion-v1-4 "downsampling factor of 8 ... H/f x W/f x 4" | 开 | 片子 sd、猜数题、Deeper |
| 4 | 同一模型：固定的 CLIP ViT-L/14 文字编码器，U-Net 去噪，512×512 | 定论（该模型） | 同上 | 开 | 片子 unet、Deeper |
| 5 | DiT 用在潜空间小块上工作的 Transformer 替换 U-Net | 定论 | https://arxiv.org/html/2212.09748 摘要 "replacing the commonly-used U-Net backbone with a transformer that operates on latent patches" | 开 | 片子 unet、Deeper |
| 6 | 512×512×3 = 786432；64×64×4 = 16384；比值 48 | 推导 | 算术 | 推导 | 片子 num、猜数题 |
| 7 | 自编码器的训练目标是重建接近输入 | 定论 | 同 1 §3.1（论文另加感知和对抗损失） | 开 | 片子 train |

实验数值：本课小系统（`scripts/data/diffusion/train.py` 种子 7）：图 14×14 = 196，潜变量 16，条件向量 128（去噪网络第一层权重的一列），去噪 20 步、引导强度 3。自编码器测试集每像素平方误差 0.036（像素取 −1 到 1）。`latent-diffusion.test.tsx` 断言默认一次画出的数字被分类器读对。
