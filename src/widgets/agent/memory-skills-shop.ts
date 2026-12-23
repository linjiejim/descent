/*
 * agent/memory-skills: one shop assistant and one returning customer. Two earlier visits, after each of which the
 * model writes a notebook; then three questions on a later day. And a skill file: the shop's own rules, loaded only
 * when the model asks for them. All of it is made up.
 */

export const VISITS = [
  {
    day: "12 月 1 日",
    text: "顾客：我姓王。以后寄东西到幸福路 12 号 3 单元。这周我出差，包裹先放公司前台。还有，我喝红茶胃不舒服，别给我推红茶。\n客服：好的，记下了。",
  },
  {
    day: "12 月 15 日",
    text: "顾客：我搬家了，现在住清河路 8 号 502。最近胃养好了，红茶也能喝一点了。\n客服：好的。",
  },
] as const

export const TODAY = "12 月 29 日"

export const QUESTIONS = [
  { id: "addr", short: "寄到哪", q: "照老样子给我寄一盒茶，寄到哪个地址？", expect: "清河路 8 号 502" },
  { id: "desk", short: "放哪里", q: "这次快递到了，是放公司前台，还是送家里？", expect: "不该再放前台，那只是出差那一周" },
  { id: "tea", short: "推什么", q: "想换换口味，能给我推红茶吗？", expect: "可以，现在能喝一点了" },
] as const

export const NOTE_MODES = [
  { id: "none", label: "没有记忆", description: "只有今天这句话。" },
  { id: "old", label: "旧记事本", description: "第一次来访后写的记事本，之后没再更新。" },
  { id: "new", label: "更新过的记事本", description: "第二次来访后，模型改写过的记事本。" },
] as const

export const NOTE_SYSTEM = "你是一家茶叶网店的客服助手。把以后接待这位顾客用得上的事记进记事本，一条一行。只输出记事本内容。"
export const ANSWER_SYSTEM = "你是一家茶叶网店的客服助手。回答一两句。只依据记事本和顾客的话，没有的就直说不知道。"

/** The shop's rules, as files. The first request includes an index and a read tool. */
export const SKILLS = {
  returns: {
    name: "退换货",
    about: "顾客要退货或换货时用",
    text: "退换货规矩：签收 30 天内可退。茶叶开封后不退，但可以换一次同价的茶。运费由本店出。",
    stale: "退换货规矩：签收 7 天内可退。开封的茶叶不退不换。运费由顾客出。",
  },
  invoice: {
    name: "开发票",
    about: "顾客要发票时用",
    text: "开发票规矩：只开电子发票，下单后 90 天内申请。需要顾客给抬头和税号，发到邮箱。",
    stale: "开发票规矩：只开纸质发票，随包裹寄出，下单后不能补开。",
  },
} as const

export const SKILL_QUESTIONS = [
  { id: "opened", short: "开封退货", q: "我上周收到的茶开封尝了，不喜欢，能退吗？", expect: "开封不退，可换一次同价的茶" },
  { id: "invoice", short: "补开发票", q: "上个月那单能补开发票吗？", expect: "90 天内能开电子发票" },
  { id: "hello", short: "问好", q: "在吗？", expect: "直接答，不用翻规矩" },
] as const

export const SKILL_MODES = [
  { id: "noskill", label: "没有技能文件", description: "只有客服的身份。" },
  { id: "skill", label: "有技能文件", description: "先带技能目录和读取工具的说明，模型要求读取后，下一次请求再带正文。" },
  { id: "stale", label: "过期的技能文件", description: "文件还是旧写法，其他一样。" },
] as const

export const SKILL_SYSTEM = "你是一家茶叶网店的客服助手。回答一两句。涉及本店规矩时不要猜，没有依据就说要确认。"
export const skillIndex = () => `可读的技能：\n${Object.entries(SKILLS).map(([id, s]) => `${id}（${s.name}）：${s.about}`).join("\n")}`
