/**
 * start/play (先玩五分钟): the shipped model is the one the training script describes, every number the text
 * quotes is what the experiments' own functions compute from it (play-numbers.ts is current), the sentences written by
 * hand still hold, and both experiments run on the real weights with every control pressed.
 */
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { rng } from "@/engine"
import { MODEL, SEED, TRAIN, VAL_POEMS, trainingText } from "../../../scripts/data/start/train-play"
import { DOWNLOAD_MB } from "./ModelGate"
import { NextCharLab, nextNote } from "./NextCharLab"
import { NOVEL_OPENING, PRESETS, START_OPENING, TEN_OPENING } from "./play-config"
import { PLAY_NUMBERS } from "./play-numbers"
import { computeStats } from "./play-stats"
import { pct } from "./format"
import {
  MAX_POEM,
  NL,
  QUATRAIN,
  ROWS,
  finishPoem,
  inCorpus,
  lines,
  makePlayModel,
  manyPoems,
  nextProbs,
  poemText,
  readOpening,
  tenSummary,
  topCandidates,
  type Corpus,
  type PlayModel,
} from "./play-model"
import { TenTimesLab, tenNote } from "./TenTimesLab"

const root = process.cwd()
const binBytes = fs.readFileSync(path.join(root, "public/data/start/tang-wujue-gpt.bin"))
const bin = binBytes.buffer.slice(binBytes.byteOffset, binBytes.byteOffset + binBytes.byteLength) as ArrayBuffer
const corpus = JSON.parse(fs.readFileSync(path.join(root, "public/data/corpus/tang-wujue.json"), "utf8")) as Corpus
const log = JSON.parse(fs.readFileSync(path.join(root, "public/data/start/tang-wujue-gpt.json"), "utf8"))
const play: PlayModel = makePlayModel(bin, corpus)
const ids = (s: string) => readOpening(play, s).ids
/** jsdom has no IntersectionObserver, so the experiments wait for the reader's button. */
const loadModel = () => fireEvent.click(screen.getByRole("button", { name: `载入模型和诗集（约 ${DOWNLOAD_MB} MB）` }))

beforeAll(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith(".bin")) return { ok: true, status: 200, arrayBuffer: async () => bin.slice(0) }
    if (url.endsWith("tang-wujue.json")) return { ok: true, status: 200, json: async () => corpus }
    return { ok: false, status: 404 }
  })
})
afterAll(() => {
  vi.unstubAllGlobals()
})

describe("the shipped model", () => {
  it("is what train-play.ts writes: its settings, its corpus split, the sha256 in the log", () => {
    expect(createHash("sha256").update(binBytes).digest("hex")).toBe(log.sha256)
    const m = play.meta as Record<string, any>
    expect(m.seed).toBe(SEED)
    expect(m.model).toEqual(MODEL)
    expect(m.train.batchSize).toBe(TRAIN.batchSize)
    expect(m.train.lr).toBe(TRAIN.lr)
    expect(m.poems).toBe(corpus.count)
    expect(m.valPoems).toBe(VAL_POEMS)
    expect(m.trainPoems + m.valPoems).toBe(corpus.poems.length)
    expect(play.model.config).toEqual({ ...MODEL, vocabSize: play.tok.vocabSize })
    // the step kept is the one with the lowest held-out loss in the log
    const best = log.curve.reduce((a: any, b: any) => (b.val < a.val ? b : a))
    expect(m.step).toBe(best.step)
    expect(m.valLoss).toBe(best.val)
  })

  it("the download the page announces is the size of the two files", () => {
    const bytes = binBytes.length + fs.statSync(path.join(root, "public/data/corpus/tang-wujue.json")).size
    expect((bytes / 1e6).toFixed(1)).toBe(DOWNLOAD_MB)
  })

  it("its vocabulary is every character of the corpus and the newline", () => {
    const chars = new Set(corpus.poems.flatMap((p) => Array.from(p[2])))
    chars.add(NL)
    expect(new Set(play.tok.chars)).toEqual(chars)
    expect(trainingText(corpus).text.length).toBe(corpus.poems.length * 25)
  })

  it("gives every character a probability, together 1", () => {
    for (const s of ["", START_OPENING, NOVEL_OPENING, "春风吹", "白日依山尽，"]) {
      const p = nextProbs(play, ids(s))
      expect(p.length).toBe(play.tok.vocabSize)
      expect(p.every((x) => x > 0 && Number.isFinite(x))).toBe(true)
      expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4)
    }
  })

  it("does not look anything up: its numbers are the same without the corpus", () => {
    const blind = makePlayModel(bin, { count: 0, poems: [] })
    for (const s of ["", START_OPENING, NOVEL_OPENING]) expect(Array.from(nextProbs(blind, ids(s)))).toEqual(Array.from(nextProbs(play, ids(s))))
    expect(finishPoem(blind, ids(START_OPENING), "sample", rng(5))).toEqual(finishPoem(play, ids(START_OPENING), "sample", rng(5)))
  })
})

describe("the numbers the text quotes", () => {
  it("play-numbers.ts is current (rerun scripts/data/start/numbers-play.ts)", { timeout: 300_000 }, () => {
    expect(computeStats(play)).toEqual(PLAY_NUMBERS)
  })

  it("the prediction's opening is in no poem, and every character of it is in the vocabulary", () => {
    expect(inCorpus(play, NOVEL_OPENING)).toBe(false)
    expect(corpus.poems.some((p) => p[0].includes(NOVEL_OPENING) || p[1].includes(NOVEL_OPENING) || p[2].includes(NOVEL_OPENING))).toBe(false)
    expect(readOpening(play, NOVEL_OPENING)).toEqual({ ids: ids(NOVEL_OPENING), text: NOVEL_OPENING, dropped: [] })
    // so the first line it writes from there is in no poem either
    const first = poemText(play, finishPoem(play, ids(NOVEL_OPENING), "sample", rng(1))).text.split(/[，。]/)[0]
    expect(inCorpus(play, first)).toBe(false)
  })

  it("the sentences written by hand around them still hold", () => {
    // 「排第一的字常常也只有百分之几」: the median of the top probability over every step of the habit poems
    expect(parseFloat(PLAY_NUMBERS.habitTopMedian)).toBeLessThan(10)
    // 「第三个字后面只有…」 is far below 「第五个字后面…」
    expect(parseFloat(PLAY_NUMBERS.commaAfter5)).toBeGreaterThan(50 * parseFloat(PLAY_NUMBERS.commaAfter3))
    // 「挑最高的」容易打转：some character comes back three times or more in its poem from the first opening
    const counts = new Map<string, number>()
    for (const ch of PLAY_NUMBERS.startGreedy.replace(/[，。]/g, "")) counts.set(ch, (counts.get(ch) ?? 0) + 1)
    expect(Math.max(...counts.values())).toBeGreaterThanOrEqual(3)
    // 「在第 N 步最低……再往后，训练用的诗上的损失还在降，留着的诗上的各次估计都没再低过它」
    const at = log.curve.findIndex((c: any) => c.step === Number(PLAY_NUMBERS.steps))
    const after = log.curve.slice(at + 1)
    expect(after.length).toBeGreaterThan(0)
    expect(after.every((c: any) => c.val > log.curve[at].val)).toBe(true)
    expect(after.at(-1).train).toBeLessThan(log.curve[at].train)
    expect(after.at(-1).val).toBeGreaterThan(log.curve[at].val)
    expect(PLAY_NUMBERS.initialLoss).toBe(log.curve[0].val.toFixed(2))
    // 「每 50 步用固定抽到的 16 批估一次」, written by hand in the <Deeper>
    expect(log.evalEvery).toBe(50)
    expect(fs.readFileSync(path.join(root, "src/content/start/play.mdx"), "utf8")).toContain(`每 ${log.evalEvery} 步用固定抽到的 ${log.evalBatches} 批估一次`)
  })

  it("greedy poems from every opening on offer go round in circles: a character three times or more", () => {
    for (const o of PRESETS) {
      const t = poemText(play, finishPoem(play, ids(o), "greedy", rng(0))).text.replace(/[，。]/g, "")
      const counts = new Map<string, number>()
      for (const ch of t) counts.set(ch, (counts.get(ch) ?? 0) + 1)
      expect(Math.max(...counts.values()), `${o}: ${t}`).toBeGreaterThanOrEqual(3)
    }
  })

  it("every opening on offer reads as typed", () => {
    for (const p of [...PRESETS, START_OPENING, TEN_OPENING]) expect(readOpening(play, p).dropped).toEqual([])
  })

  it("「挑最高的」 is the same every time; 「按概率抽」 depends on the draws", () => {
    const a = manyPoems(play, ids(TEN_OPENING), ROWS, 1, "greedy")
    expect(new Set(a.map((p) => p.join(","))).size).toBe(1)
    expect(manyPoems(play, ids(TEN_OPENING), ROWS, 7, "greedy")).toEqual(a)
    expect(PLAY_NUMBERS.tenGreedyDistinct).toBe("1")
    const b = manyPoems(play, ids(TEN_OPENING), ROWS, 1, "sample")
    expect(new Set(b.map((p) => p.join(","))).size).toBe(Number(PLAY_NUMBERS.tenDistinct))
  })

  it("lines are cut at commas and full stops and looked up whole", () => {
    const ls = lines(play, "床前看月光，疑是地上霜。举头")
    expect(ls.map((l) => [l.text, l.closed])).toEqual([
      ["床前看月光", true],
      ["疑是地上霜", true],
      ["举头", false],
    ])
    expect(ls[0].found.map((i) => corpus.poems[i][1])).toContain("静夜思")
    // two marks in a row leave no line between them
    expect(lines(play, "，。春风，，").map((l) => l.text)).toEqual(["春风"])
    expect(QUATRAIN.test("床前看月光，疑是地上霜。举头望山月，低头思故乡。")).toBe(true)
    expect(QUATRAIN.test("床前看月光，疑是地上霜。")).toBe(false)
  })
})

describe("给它开个头 (NextCharLab)", () => {
  it("opens on the text's opening, with the text's numbers; every button works and nothing reads NaN", async () => {
    const { container } = render(<NextCharLab />)
    loadModel()
    await screen.findByRole("group", { name: "下一个字的概率" })
    const top = topCandidates(play, nextProbs(play, ids(START_OPENING)), 1)[0]
    expect(top.ch).toBe(PLAY_NUMBERS.startTop1)
    expect(pct(top.p)).toBe(PLAY_NUMBERS.startTop1P)
    expect(screen.getByRole("button", { name: `接「${top.ch}」，概率 ${PLAY_NUMBERS.startTop1P}` })).toBeTruthy()
    expect(container.textContent).toContain(nextNote(play, { opening: readOpening(play, START_OPENING), added: [], mode: "sample" }).text)

    // one character by the model, one picked from the bars, one taken back
    fireEvent.click(screen.getByRole("button", { name: "接一个字" }))
    expect(container.textContent).toContain("它接了1 个字")
    const bars = within(screen.getByRole("group", { name: "下一个字的概率" })).getAllByRole("button")
    fireEvent.click(bars[1])
    expect(container.textContent).toContain("另有你替它挑的 1 个")
    fireEvent.click(screen.getByRole("button", { name: "退一个字" }))
    expect(container.textContent).toContain("它接了1 个字")

    // the most likely character every time gives the text's poem
    fireEvent.click(screen.getByRole("button", { name: "重来" }))
    fireEvent.click(screen.getByRole("radio", { name: "挑最高的" }))
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole("button", { name: "接完这首" }))
    await act(async () => {
      vi.advanceTimersByTime(MAX_POEM * 200)
    })
    vi.useRealTimers()
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(`开头「${START_OPENING}」，现在是「${PLAY_NUMBERS.startGreedy}」`)
    expect(container.textContent).not.toMatch(/NaN|undefined|Infinity/)
    cleanup()
  })

  it("an opening in no poem is carried on all the same; characters it doesn't know are dropped and named", async () => {
    const { container } = render(<NextCharLab />)
    loadModel()
    await screen.findByRole("group", { name: "下一个字的概率" })
    fireEvent.click(screen.getByRole("button", { name: NOVEL_OPENING }))
    expect(screen.getByRole("button", { name: `接「${PLAY_NUMBERS.novelTop}」，概率 ${PLAY_NUMBERS.novelTopP}` })).toBeTruthy()
    fireEvent.change(screen.getByRole("textbox", { name: "开头" }), { target: { value: "咖啡ab" } })
    expect(container.textContent).toContain("「咖啡ab」不在它能接的")
    // The corpus has this line, but an opening and its closing mark alone do not count as a continuation.
    fireEvent.change(screen.getByRole("textbox", { name: "开头" }), { target: { value: "床前看月光" } })
    fireEvent.click(screen.getByRole("button", { name: /^接「，」/ }))
    expect(screen.getByRole("img").querySelector("line")).toBeNull()
    expect(container.textContent).toContain("诗集里原样有的 0 句")
    // empty opening: it starts a poem from nothing
    fireEvent.change(screen.getByRole("textbox", { name: "开头" }), { target: { value: "" } })
    expect(screen.getByRole("group", { name: "下一个字的概率" })).toBeTruthy()
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    cleanup()
  })

  it("stops at the model's newline or at the length limit, and says which", () => {
    const opening = readOpening(play, START_OPENING)
    const ended = finishPoem(play, opening.ids, "greedy", rng(0))
    const added = ended.slice(opening.ids.length).map((id) => ({ id, origin: "model" as const }))
    const n = nextNote(play, { opening, added, mode: "greedy" })
    if (ended[ended.length - 1] === play.nl) expect(n.text).toContain("这首到这里结束")
    else expect(n.text).toContain(`已经 ${MAX_POEM} 个字了`)
  })
})

describe("同一个开头，接十次 (TenTimesLab)", () => {
  it("opens on the text's ten poems: the same counts, written by the same streams as manyPoems", { timeout: 120_000 }, async () => {
    const { container } = render(<TenTimesLab />)
    loadModel()
    await waitFor(() => expect(container.textContent).toContain("十首里有"), { timeout: 100_000 })
    const s = tenSummary(play, manyPoems(play, ids(TEN_OPENING), ROWS, 1, "sample"), TEN_OPENING.length)
    expect(container.textContent).toContain(tenNote(s, "sample"))
    expect(String(s.distinct)).toBe(PLAY_NUMBERS.tenDistinct)
    expect(String(s.lines)).toBe(PLAY_NUMBERS.tenLines)
    expect(String(s.found)).toBe(PLAY_NUMBERS.tenFound)
    const rows = within(screen.getByRole("list", { name: "十次接出来的诗" })).getAllByRole("listitem")
    expect(rows.length).toBe(ROWS)
    for (const [i, p] of manyPoems(play, ids(TEN_OPENING), ROWS, 1, "sample").entries()) expect(rows[i].textContent).toContain(poemText(play, p).text)

    fireEvent.click(screen.getByRole("radio", { name: "挑最高的" }))
    await waitFor(() => expect(container.textContent).toContain("十首一模一样"), { timeout: 100_000 })
    fireEvent.click(screen.getByRole("radio", { name: "按概率抽" }))
    await waitFor(() => expect(container.textContent).toContain("十首里有"), { timeout: 100_000 })
    fireEvent.click(screen.getByRole("button", { name: "再接十次" }))
    await waitFor(() => expect(container.textContent).toContain("十首里有"), { timeout: 100_000 })
    for (const p of PRESETS) fireEvent.click(screen.getByRole("button", { name: p }))
    await waitFor(() => expect(container.textContent).toMatch(/十首/), { timeout: 100_000 })
    expect(container.textContent).not.toMatch(/NaN|undefined/)
    cleanup()
  })
})
