import { CONFIGS, runBench } from "../core.ts"

self.onmessage = (e: MessageEvent<{ name: string; opts: { maxSeconds?: number; maxSteps?: number } }>) => {
  const cfg = CONFIGS.find((c) => c.name === e.data.name)!
  self.postMessage(runBench(cfg, e.data.opts))
}
