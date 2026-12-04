/**
 * The one hot loop of the engine: a matrix product C = A · Bᵀ with both operands stored row by row.
 * Mathematically it is just
 *
 *   for n, m:  C[n][m] = Σ_k A[n][k] · B[m][k]
 *
 * but written that way JavaScript waits on one running sum at a time (~1 GFLOP/s). Computing a 4 × 4 tile of C
 * at once keeps 16 independent sums in registers and runs about 4× faster. Sums are JS doubles; results are
 * rounded to float32 when stored.
 */
export function matmulABt(A: Float32Array, B: Float32Array, N: number, M: number, K: number, C = new Float32Array(N * M)): Float32Array {
  let n = 0
  for (; n + 3 < N; n += 4) {
    const a0 = n * K
    const a1 = a0 + K
    const a2 = a1 + K
    const a3 = a2 + K
    let m = 0
    for (; m + 3 < M; m += 4) {
      const b0 = m * K
      const b1 = b0 + K
      const b2 = b1 + K
      const b3 = b2 + K
      let s00 = 0, s01 = 0, s02 = 0, s03 = 0
      let s10 = 0, s11 = 0, s12 = 0, s13 = 0
      let s20 = 0, s21 = 0, s22 = 0, s23 = 0
      let s30 = 0, s31 = 0, s32 = 0, s33 = 0
      for (let k = 0; k < K; k++) {
        const w0 = B[b0 + k]
        const w1 = B[b1 + k]
        const w2 = B[b2 + k]
        const w3 = B[b3 + k]
        let x = A[a0 + k]
        s00 += x * w0; s01 += x * w1; s02 += x * w2; s03 += x * w3
        x = A[a1 + k]
        s10 += x * w0; s11 += x * w1; s12 += x * w2; s13 += x * w3
        x = A[a2 + k]
        s20 += x * w0; s21 += x * w1; s22 += x * w2; s23 += x * w3
        x = A[a3 + k]
        s30 += x * w0; s31 += x * w1; s32 += x * w2; s33 += x * w3
      }
      let c = n * M + m
      C[c] = s00; C[c + 1] = s01; C[c + 2] = s02; C[c + 3] = s03
      c += M
      C[c] = s10; C[c + 1] = s11; C[c + 2] = s12; C[c + 3] = s13
      c += M
      C[c] = s20; C[c + 1] = s21; C[c + 2] = s22; C[c + 3] = s23
      c += M
      C[c] = s30; C[c + 1] = s31; C[c + 2] = s32; C[c + 3] = s33
    }
    for (; m < M; m++) {
      const b = m * K
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0
      for (let k = 0; k < K; k++) {
        const w = B[b + k]
        s0 += A[a0 + k] * w
        s1 += A[a1 + k] * w
        s2 += A[a2 + k] * w
        s3 += A[a3 + k] * w
      }
      C[n * M + m] = s0
      C[(n + 1) * M + m] = s1
      C[(n + 2) * M + m] = s2
      C[(n + 3) * M + m] = s3
    }
  }
  for (; n < N; n++) {
    for (let m = 0; m < M; m++) {
      let s = 0
      for (let k = 0; k < K; k++) s += A[n * K + k] * B[m * K + k]
      C[n * M + m] = s
    }
  }
  return C
}

/** Rows ↔ columns: A [R, Cc] → Aᵀ [Cc, R]. */
export function transpose(A: Float32Array, R: number, Cc: number): Float32Array {
  const out = new Float32Array(R * Cc)
  for (let r = 0; r < R; r++) for (let c = 0; c < Cc; c++) out[c * R + r] = A[r * Cc + c]
  return out
}
