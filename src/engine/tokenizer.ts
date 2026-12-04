/**
 * Character-level tokenizer: every distinct character in the training text is one token.
 * Works by Unicode code point, so a Chinese character (or an emoji outside the BMP) is one token.
 */
export class CharTokenizer {
  readonly chars: string[]
  private readonly index: Map<string, number>

  constructor(chars: string[]) {
    this.chars = [...chars]
    this.index = new Map(this.chars.map((c, i) => [c, i]))
    if (this.index.size !== this.chars.length) throw new Error("CharTokenizer: duplicate characters")
  }

  /** Vocabulary = the distinct characters of `text`, sorted by code point (so the same text always gives the same ids). */
  static fromText(text: string): CharTokenizer {
    return new CharTokenizer([...new Set(Array.from(text))].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!))
  }

  get vocabSize(): number {
    return this.chars.length
  }

  /** Text → ids. Characters not in the vocabulary throw, unless `skipUnknown` drops them. */
  encode(text: string, skipUnknown = false): number[] {
    const ids: number[] = []
    for (const ch of Array.from(text)) {
      const id = this.index.get(ch)
      if (id === undefined) {
        if (skipUnknown) continue
        throw new Error(`character ${JSON.stringify(ch)} is not in the vocabulary`)
      }
      ids.push(id)
    }
    return ids
  }

  decode(ids: ArrayLike<number>): string {
    let s = ""
    for (let i = 0; i < ids.length; i++) s += this.chars[ids[i]] ?? "�"
    return s
  }

  has(ch: string): boolean {
    return this.index.has(ch)
  }

  toJSON(): { chars: string[] } {
    return { chars: this.chars }
  }

  static fromJSON(json: { chars: string[] }): CharTokenizer {
    return new CharTokenizer(json.chars)
  }
}
