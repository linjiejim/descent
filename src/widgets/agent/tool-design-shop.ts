/*
 * The five-function tea shop of agent/tool-design: two ways of naming and describing its tools, two ways of returning
 * its data, five questions. The recorder (scripts/data/agent/tool-design-suite.ts) sends exactly these; the lab
 * shows them. All names, orders and numbers are made up.
 */

export const SYSTEM = "你是一家茶叶网店的客服助手。需要数据时用工具查，查到就用一两句话回答。"

type Kind = "order" | "shipping" | "refund" | "search" | "stock"

export const NAMES: Record<"vague" | "clear", Record<Kind, { name: string; description: string; param: string; paramDescription: string }>> = {
  vague: {
    order: { name: "get_info", description: "查询信息。", param: "id", paramDescription: "编号" },
    shipping: { name: "query_status", description: "查询状态。", param: "id", paramDescription: "编号" },
    refund: { name: "check_record", description: "查记录。", param: "id", paramDescription: "编号" },
    search: { name: "search", description: "搜索。", param: "id", paramDescription: "编号" },
    stock: { name: "lookup", description: "查找。", param: "id", paramDescription: "编号" },
  },
  clear: {
    order: { name: "get_order_items", description: "按订单号查询订单买了什么、金额和实付款。不含物流和退款进度。", param: "order_id", paramDescription: "订单号，例如 DD-10001" },
    shipping: { name: "get_shipping_progress", description: "按订单号查询包裹现在走到哪里、预计什么时候送达。", param: "order_id", paramDescription: "订单号，例如 DD-10001" },
    refund: { name: "get_refund_status", description: "按订单号查询这笔订单的退款申请处理到哪一步、钱有没有到账。", param: "order_id", paramDescription: "订单号，例如 DD-10001" },
    search: { name: "find_orders_by_phone", description: "按顾客手机号后四位查他的订单号列表。", param: "phone_last4", paramDescription: "手机号后四位" },
    stock: { name: "get_stock", description: "按商品名称查询现在的库存数量。", param: "product_name", paramDescription: "商品名称，例如 正山小种 100g" },
  },
}

export const toolsOf = (style: "vague" | "clear") =>
  Object.values(NAMES[style]).map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: { type: "object", properties: { [t.param]: { type: "string", description: t.paramDescription } }, required: [t.param] },
  }))

export function parameterLabel(tool: ReturnType<typeof toolsOf>[number]) {
  const [[name, field]] = Object.entries(tool.inputSchema.properties)
  return `参数：${name}（${field.description}）`
}

/** Internal fields nobody asked for, padding the long returns the way a raw database row would. */
const INTERNAL = {
  uuid: "7f3a9c2e-5b14-4f0d-9a77-1c2d8e4b6a90",
  tenant_id: "t-000482",
  created_by: "svc-sync-07",
  updated_at: "2026-12-20T03:11:42Z",
  version: 14,
  flags: { is_deleted: false, is_test: false, sync_state: 3, risk_tag: "R0" },
  trace: ["gw-2", "order-svc-5", "db-r3"],
  checksum: "sha256:9b1d…c04e",
}

export const DATA: Record<Kind, { short: Record<string, unknown>; long: Record<string, unknown> }> = {
  order: {
    short: { order_id: "DD-30117", items: ["凤凰单丛 250g 罐装 ×3", "白瓷盖碗 ×1"], goods_total: 450, discount: 40, paid: 410 },
    long: {
      ...INTERNAL,
      order_id: "DD-30117",
      lines: [
        { line_id: "L-1", sku: "TEA-DC-250", sku_name: "凤凰单丛 250g 罐装", q: 3, up: 12800, cur: "CNY", wh: "HZ02" },
        { line_id: "L-2", sku: "CUP-GW-01", sku_name: "白瓷盖碗", q: 1, up: 6600, cur: "CNY", wh: "HZ02" },
      ],
      amt_gross_fen: 45000,
      amt_disc_fen: 4000,
      amt_pay_fen: 41000,
      amt_ship_fen: 0,
    },
  },
  shipping: {
    short: { order_id: "DD-30117", now: "杭州转运中心", eta: "12 月 26 日" },
    long: {
      ...INTERNAL,
      order_id: "DD-30117",
      carrier_code: "SF",
      waybill: "SF1234567890",
      events: [
        { ts: "2026-12-21T09:02:00Z", code: "PK", node: "GZ-WH-01", desc: "已揽收" },
        { ts: "2026-12-22T01:40:00Z", code: "DP", node: "GZ-HUB-03", desc: "已发出" },
        { ts: "2026-12-23T18:15:00Z", code: "AR", node: "HGH-HUB-02", desc: "到达杭州转运中心" },
      ],
      promised_ts: "2026-12-26T12:00:00Z",
    },
  },
  refund: {
    short: { order_id: "DD-30117", refund_amount: 116.62, state: "财务审核中，尚未到账" },
    long: {
      ...INTERNAL,
      order_id: "DD-30117",
      rf_id: "RF-99120",
      rf_amt_fen: 11662,
      rf_state: 20,
      state_dict: { 10: "已申请", 20: "财务审核中", 30: "已打款", 40: "已到账" },
      pay_channel: "ALI",
      paid_at: null,
    },
  },
  search: {
    short: { phone_last4: "6621", orders: ["DD-30117（12 月 19 日）", "DD-28804（11 月 2 日）"] },
    long: {
      ...INTERNAL,
      query: { phone_last4: "6621", page: 1, page_size: 20, total: 2 },
      rows: [
        { ...INTERNAL, order_id: "DD-28804", placed_at: "2026-11-02T08:00:00Z", amt_pay_fen: 12800, state: 40 },
        { ...INTERNAL, order_id: "DD-30117", placed_at: "2026-12-19T13:20:00Z", amt_pay_fen: 41000, state: 20 },
      ],
    },
  },
  stock: {
    short: { product: "凤凰单丛 250g 罐装", in_stock: 12 },
    long: {
      ...INTERNAL,
      sku: "TEA-DC-250",
      sku_name: "凤凰单丛 250g 罐装",
      stock: [
        { wh: "HZ02", on_hand: 15, locked: 5, available: 10 },
        { wh: "GZ01", on_hand: 4, locked: 2, available: 2 },
      ],
      reorder_point: 20,
    },
  },
}

/** The same function, whatever it is called: which lookup a tool name means. */
export const kindOf = (name: string): Kind | undefined =>
  (["vague", "clear"] as const).flatMap((s) => Object.entries(NAMES[s])).find(([, t]) => t.name === name)?.[0] as Kind | undefined

export const CASES: { id: Kind; task: string; answer: RegExp }[] = [
  { id: "shipping", task: "订单 DD-30117 现在到哪了？", answer: /杭州/ },
  { id: "refund", task: "订单 DD-30117 的退款到账了没有？", answer: /(尚未|还没|未|没有)[^。，]{0,6}到账|财务审核/ },
  { id: "order", task: "订单 DD-30117 一共实付了多少钱？", answer: /410/ },
  { id: "search", task: "顾客只记得手机号后四位是 6621，帮我找出他最近一笔订单的订单号。", answer: /DD-30117/ },
  { id: "stock", task: "凤凰单丛 250g 罐装现在还有多少库存？", answer: /(?<!\d)12(?!\d)/ },
]

export const VARIANTS = [
  { id: "vague-long", label: "含糊 · 整条记录", description: "名字和说明都很含糊，返回数据库里的整条记录。" },
  { id: "vague-short", label: "含糊 · 只给要紧的", description: "名字和说明含糊，只返回人会看的几项。" },
  { id: "clear-long", label: "清楚 · 整条记录", description: "名字和说明清楚，返回整条记录。" },
  { id: "clear-short", label: "清楚 · 只给要紧的", description: "名字和说明清楚，只返回人会看的几项。" },
]
