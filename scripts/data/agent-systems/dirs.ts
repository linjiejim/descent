/* Where this chapter's recordings go (the recorder itself is chapter 7.3's, scripts/data/agent/suite.ts). */
import path from "node:path"

export const DIRS = {
  outDir: path.resolve(import.meta.dirname, "../../../public/data/agent-systems"),
  srcDir: path.resolve(import.meta.dirname, "../../../src/widgets/agent-systems"),
}
