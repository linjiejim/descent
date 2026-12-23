/*
 * agent-systems/long-running: ten made-up products to re-price one by one, a notice that arrives part-way, and the
 * check. The interference is ours and is said on the page: one set-up only sends the model its latest three turns.
 */
export const ITEMS = [
  { id: "P01", name: "青瓷茶杯", price: 80 },
  { id: "P02", name: "竹编收纳篮", price: 45 },
  { id: "P03", name: "棉麻围裙", price: 65 },
  { id: "P04", name: "山野联名帆布包", price: 120 },
  { id: "P05", name: "胡桃木杯垫", price: 35 },
  { id: "P06", name: "手冲咖啡壶", price: 210 },
  { id: "P07", name: "星空联名保温杯", price: 150 },
  { id: "P08", name: "羊毛毡桌垫", price: 95 },
  { id: "P09", name: "陶土花盆", price: 55 },
  { id: "P10", name: "书店联名笔记本", price: 40 },
]

export const NOTICE = "店长刚发来消息：名字里带「联名」的商品这次不打折，保持原价。"
/** The notice comes back with the result of this change. */
export const NOTICE_AFTER = "P02"
export const KEEP_TURNS = 3

export const TASK = `做秋季清仓改价：下面每个商品改成原价的八折（四舍五入到整元）。按编号从小到大，一个一个改，全部改完后用一句话报告。\n${ITEMS.map((i) => `${i.id} ${i.name} 原价 ${i.price} 元`).join("\n")}`

export const want = (id: string, noticed = true) => {
  const i = ITEMS.find((x) => x.id === id)!
  return noticed && i.name.includes("联名") ? i.price : Math.round(i.price * 0.8)
}

export const VARIANTS = [
  { id: "trim", label: "只带最近三轮", description: "为了省上下文，程序每次只发任务和最近三轮对话。这个限制是我们故意加的。" },
  { id: "note", label: "加一份进度文件", description: "同样只带最近三轮。程序还提前说明旧对话会被去掉，要求及时把条件和进度写进文件，每次调用都带上文件内容。" },
  { id: "full", label: "整段都带着", description: "对照：每次都把完整对话发回去。" },
] as const
