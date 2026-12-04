/*
 * The calculation the /dev/lab demo steps through: one step of gradient descent for ŷ = w·x with mean squared
 * error. The demo runs this function and shows its own source (imported with ?raw) cut at the region below, so
 * the code pane is the code that produced the numbers. Lessons will do the same with src/engine.
 */

export interface Point {
  x: number
  y: number
}

// #region step
export function gradientStep(points: Point[], w: number, lr: number) {
  const n = points.length
  const yhat = points.map((p) => w * p.x)
  const err = yhat.map((v, i) => v - points[i].y)
  const loss = err.reduce((s, e) => s + e * e, 0) / n
  const grad = (2 / n) * err.reduce((s, e, i) => s + e * points[i].x, 0)
  const next = w - lr * grad
  return { yhat, err, loss, grad, next }
}
// #endregion

/** `steps` steps from `w`: the loss before each step and the final w (the challenge demo). */
export function descend(points: Point[], w: number, lr: number, steps: number) {
  const losses: number[] = []
  for (let i = 0; i < steps; i++) {
    const s = gradientStep(points, w, lr)
    losses.push(s.loss)
    w = s.next
  }
  return { losses, w, loss: gradientStep(points, w, lr).loss }
}
