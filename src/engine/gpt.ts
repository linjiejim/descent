/**
 * A small GPT: decoder-only, pre-norm Transformer (the GPT-2 / nanoGPT layout).
 *
 *   x = wte[token] + wpe[position]
 *   for each block:  x = x + attn(ln_1(x)) ;  x = x + mlp(ln_2(x))
 *   logits = ln_f(x) · wteᵀ          (the output layer shares the token table)
 *
 * Parameter names are the same as nanoGPT's state_dict, so weights move between this and PyTorch by name.
 * Choices (all the same as the PyTorch reference in scripts/reference): LayerNorm eps 1e-5 with bias;
 * GELU tanh approximation; Linear layers with bias; tied input/output embedding; no dropout;
 * init N(0, 0.02) for weights and embeddings, N(0, 0.02/√(2·nLayer)) for the two residual projections, biases 0.
 */
import { add, causalSelfAttention, crossEntropy, embedding, gelu, layerNorm, linear, takeRows } from "./ops.ts"
import type { Rng } from "./rng.ts"
import { nextTokenDistribution, type SamplingOptions } from "./sampling.ts"
import { noGrad, param, type Tensor } from "./tensor.ts"

export interface GPTConfig {
  vocabSize: number
  /** longest context the model can see */
  blockSize: number
  nLayer: number
  nHead: number
  /** width of the residual stream; must divide by nHead */
  nEmbd: number
}

/** What one block computed, for the lessons that open the model up. Rows are [B·T] positions. */
export interface LayerTrace {
  /** residual stream entering the block, [B·T, C] */
  residIn: Float32Array
  /** queries, keys, values, each [B·T, C]; head h is channels h·headSize … (h+1)·headSize */
  q: Float32Array
  k: Float32Array
  v: Float32Array
  /** q·k/√headSize before softmax, [B, nHead, T, T]; future positions are −Infinity */
  scores: Float32Array
  /** attention weights after softmax, [B, nHead, T, T]; future positions are 0 */
  att: Float32Array
  /** what attention adds to the residual stream, [B·T, C] */
  attnOut: Float32Array
  /** residual stream after attention, [B·T, C] */
  residMid: Float32Array
  /** what the MLP adds, [B·T, C] */
  mlpOut: Float32Array
  /** residual stream leaving the block, [B·T, C] */
  residOut: Float32Array
}

export interface GPTTrace {
  B: number
  T: number
  nHead: number
  headSize: number
  /** token embeddings wte[token], [B·T, C] */
  tokEmb: Float32Array
  /** position embeddings wpe[t], [B·T, C] */
  posEmb: Float32Array
  layers: LayerTrace[]
  /** ln_f output (what the output layer reads), [B·T, C] */
  final: Float32Array
}

export interface ForwardOptions {
  /** next-token targets, same length as the input; when given, `loss` is the mean cross-entropy */
  targets?: ArrayLike<number>
  /** collect the intermediate values (costs memory; use for a few positions, not for training) */
  trace?: boolean
  /** compute logits only for the last position of each sequence (generation) */
  lastOnly?: boolean
}

export interface ForwardResult {
  /** [B·T, vocabSize], or [B, vocabSize] with lastOnly */
  logits: Tensor
  loss: Tensor | null
  trace: GPTTrace | null
}

interface Block {
  ln1w: Tensor
  ln1b: Tensor
  attnW: Tensor
  attnB: Tensor
  projW: Tensor
  projB: Tensor
  ln2w: Tensor
  ln2b: Tensor
  fcW: Tensor
  fcB: Tensor
  fcProjW: Tensor
  fcProjB: Tensor
}

export class GPT {
  readonly config: GPTConfig
  readonly wte: Tensor
  readonly wpe: Tensor
  readonly blocks: Block[]
  readonly lnfW: Tensor
  readonly lnfB: Tensor
  /** every parameter by its nanoGPT name, in a fixed order */
  readonly params: Map<string, Tensor>

  constructor(config: GPTConfig, random: Rng) {
    const { vocabSize: V, blockSize, nLayer, nHead, nEmbd: C } = config
    if (C % nHead !== 0) throw new Error(`nEmbd ${C} must divide by nHead ${nHead}`)
    this.config = { ...config }
    this.params = new Map()
    const normal = (n: number, std: number) => Float32Array.from({ length: n }, () => random.normal(0, std))
    const filled = (n: number, v: number) => new Float32Array(n).fill(v)
    const p = (name: string, data: Float32Array, shape: number[]) => {
      const t = param(data, shape, name)
      this.params.set(name, t)
      return t
    }
    const projStd = 0.02 / Math.sqrt(2 * nLayer)
    this.wte = p("transformer.wte.weight", normal(V * C, 0.02), [V, C])
    this.wpe = p("transformer.wpe.weight", normal(blockSize * C, 0.02), [blockSize, C])
    this.blocks = []
    for (let l = 0; l < nLayer; l++) {
      const pre = `transformer.h.${l}`
      this.blocks.push({
        ln1w: p(`${pre}.ln_1.weight`, filled(C, 1), [C]),
        ln1b: p(`${pre}.ln_1.bias`, filled(C, 0), [C]),
        attnW: p(`${pre}.attn.c_attn.weight`, normal(3 * C * C, 0.02), [3 * C, C]),
        attnB: p(`${pre}.attn.c_attn.bias`, filled(3 * C, 0), [3 * C]),
        projW: p(`${pre}.attn.c_proj.weight`, normal(C * C, projStd), [C, C]),
        projB: p(`${pre}.attn.c_proj.bias`, filled(C, 0), [C]),
        ln2w: p(`${pre}.ln_2.weight`, filled(C, 1), [C]),
        ln2b: p(`${pre}.ln_2.bias`, filled(C, 0), [C]),
        fcW: p(`${pre}.mlp.c_fc.weight`, normal(4 * C * C, 0.02), [4 * C, C]),
        fcB: p(`${pre}.mlp.c_fc.bias`, filled(4 * C, 0), [4 * C]),
        fcProjW: p(`${pre}.mlp.c_proj.weight`, normal(C * 4 * C, projStd), [C, 4 * C]),
        fcProjB: p(`${pre}.mlp.c_proj.bias`, filled(C, 0), [C]),
      })
    }
    this.lnfW = p("transformer.ln_f.weight", filled(C, 1), [C])
    this.lnfB = p("transformer.ln_f.bias", filled(C, 0), [C])
  }

  parameters(): Tensor[] {
    return [...this.params.values()]
  }

  /** Total number of trainable numbers (the shared token table counted once, as nanoGPT does when it includes it). */
  numParams(): number {
    let n = 0
    for (const t of this.params.values()) n += t.size
    return n
  }

  /** nanoGPT's AdamW groups: weight decay on matrices and embeddings (2-D), none on biases and LayerNorm (1-D). */
  paramGroups(weightDecay: number): { params: Tensor[]; weightDecay: number }[] {
    const all = this.parameters()
    return [
      { params: all.filter((t) => t.shape.length >= 2), weightDecay },
      { params: all.filter((t) => t.shape.length < 2), weightDecay: 0 },
    ]
  }

  /** Run the model on B sequences of T token ids (idx is B·T long, sequence by sequence). */
  forward(idx: ArrayLike<number>, B: number, T: number, opts: ForwardOptions = {}): ForwardResult {
    const { nHead, nEmbd: C, blockSize } = this.config
    if (T > blockSize) throw new Error(`sequence length ${T} is longer than blockSize ${blockSize}`)
    if (idx.length !== B * T) throw new Error(`expected ${B}×${T} = ${B * T} ids, got ${idx.length}`)
    const positions = new Int32Array(B * T)
    for (let i = 0; i < B * T; i++) positions[i] = i % T
    const trace: GPTTrace | null = opts.trace ? { B, T, nHead, headSize: C / nHead, tokEmb: new Float32Array(), posEmb: new Float32Array(), layers: [], final: new Float32Array() } : null

    // #region gpt-forward
    const tok = embedding(this.wte, idx) // each token's row of the table
    const pos = embedding(this.wpe, positions) // each position's row
    let x = add(tok, pos) // the residual stream starts here
    for (const block of this.blocks) x = this.blockForward(block, x, B, T, trace)
    let h = layerNorm(x, this.lnfW, this.lnfB)
    // #endregion
    if (opts.lastOnly) h = takeRows(h, Int32Array.from({ length: B }, (_, b) => b * T + T - 1))
    const logits = linear(h, this.wte, null) // shared table: logit_v = h · wte[v]
    const loss = opts.targets ? crossEntropy(logits, opts.targets) : null

    if (trace) {
      trace.tokEmb = tok.data
      trace.posEmb = pos.data
      trace.final = h.data
    }
    return { logits, loss, trace }
  }

  private blockForward(blk: Block, x: Tensor, B: number, T: number, trace: GPTTrace | null): Tensor {
    const { nHead } = this.config
    // #region block-forward
    const qkv = linear(layerNorm(x, blk.ln1w, blk.ln1b), blk.attnW, blk.attnB) // q | k | v for every position
    const attn = causalSelfAttention(qkv, B, T, nHead, trace !== null)
    const attnOut = linear(attn.y, blk.projW, blk.projB)
    const mid = add(x, attnOut) // residual: x + attention(ln_1(x))
    const hidden = gelu(linear(layerNorm(mid, blk.ln2w, blk.ln2b), blk.fcW, blk.fcB))
    const mlpOut = linear(hidden, blk.fcProjW, blk.fcProjB)
    const out = add(mid, mlpOut) // residual: + mlp(ln_2(x))
    // #endregion
    if (trace) {
      const C = this.config.nEmbd
      const split = (part: number) => {
        const a = new Float32Array(B * T * C)
        for (let r = 0; r < B * T; r++) a.set(qkv.data.subarray(r * 3 * C + part * C, r * 3 * C + part * C + C), r * C)
        return a
      }
      trace.layers.push({
        residIn: x.data,
        q: split(0),
        k: split(1),
        v: split(2),
        scores: attn.scores!,
        att: attn.att,
        attnOut: attnOut.data,
        residMid: mid.data,
        mlpOut: mlpOut.data,
        residOut: out.data,
      })
    }
    return out
  }

  /** Probabilities for the token after `context` (last blockSize tokens are used), after sampling filters. */
  nextTokenProbs(context: readonly number[], opts: SamplingOptions = {}): Float32Array {
    return nextTokenDistribution(this.nextTokenLogits(context), opts)
  }

  /** Raw logits for the token after `context`. */
  nextTokenLogits(context: readonly number[]): Float32Array {
    const ctx = context.slice(-this.config.blockSize)
    if (ctx.length === 0) throw new Error("context is empty: give at least one token")
    return noGrad(() => this.forward(ctx, 1, ctx.length, { lastOnly: true }).logits.data)
  }

  /** Continue `prompt` by maxNewTokens tokens; returns only the new ones. */
  generate(prompt: readonly number[], maxNewTokens: number, random: Rng, opts: SamplingOptions = {}): number[] {
    const tokens = [...prompt]
    const out: number[] = []
    for (let i = 0; i < maxNewTokens; i++) {
      // #region generate-step
      const probs = this.nextTokenProbs(tokens, opts) // run the model on the context so far
      const next = random.categorical(probs) // draw one token
      tokens.push(next) // and feed it back in
      // #endregion
      out.push(next)
    }
    return out
  }

  /** Copy of every parameter, by name. */
  stateDict(): Record<string, Float32Array> {
    const out: Record<string, Float32Array> = {}
    for (const [name, t] of this.params) out[name] = Float32Array.from(t.data)
    return out
  }

  /** Load parameters by name (missing names, extra names or wrong sizes are errors; lm_head.weight is ignored since it is wte). */
  loadStateDict(state: Record<string, ArrayLike<number>>): void {
    const extra = Object.keys(state).filter((k) => !this.params.has(k) && k !== "lm_head.weight")
    if (extra.length) throw new Error(`unknown parameters: ${extra.join(", ")}`)
    for (const [name, t] of this.params) {
      const src = state[name]
      if (!src) throw new Error(`missing parameter ${name}`)
      if (src.length !== t.size) throw new Error(`${name}: expected ${t.size} numbers, got ${src.length}`)
      t.data.set(src)
    }
  }
}

/** Parameter count for a config without building the model. */
export function countParams(c: GPTConfig): number {
  const C = c.nEmbd
  const perBlock = 2 * C + (3 * C * C + 3 * C) + (C * C + C) + 2 * C + (4 * C * C + 4 * C) + (4 * C * C + C)
  return c.vocabSize * C + c.blockSize * C + c.nLayer * perBlock + 2 * C
}
