/*
 * The page's copy of the recording: the answers only, word for word (the full request and response bodies stay in
 * public/data/inference/hallucination.raw.json; the test compares the two).
 *   node scripts/data/inference/hallucination-convert.ts
 */
import fs from "node:fs"

const raw = JSON.parse(fs.readFileSync("public/data/inference/hallucination.raw.json", "utf8"))
const answers: Record<string, Record<string, string[]>> = { plain: {}, honest: {} }
for (const r of raw.records) (answers[r.variant][r.book] ??= [])[r.sample] = r.response.choices[0].message.content
const out = { model: raw.model, recordedOn: raw.recordedAt.slice(0, 10), temperature: raw.temperature, ask: raw.records[0].request.messages[0].content, honest: raw.records.find((r: { variant: string }) => r.variant === "honest").request.messages[0].content, books: raw.books, answers }
fs.writeFileSync("src/widgets/inference/hallucination-data.json", JSON.stringify(out, null, 1) + "\n")
