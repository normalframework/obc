// Translate a directory of adapted CXF through this repo's obc translator.
// Usage: node --experimental-strip-types translate_adapted.mjs [fixturesDir] [outDir]
// Run from anywhere; paths default to tools/oce-parity/work/fixtures and tools/oce-parity/out.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { translateDirectory } from "../../../src/translator.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const parityRoot = path.resolve(here, "..");
const fixturesDir = path.resolve(process.argv[2] || path.join(parityRoot, "work", "fixtures"));
const outDir = path.resolve(process.argv[3] || path.join(parityRoot, "out"));
const validation = process.argv.includes("--validation");

// resolveImport walks parents of each file and stops at cwd, so chdir to the
// parity folder (a parent of the fixtures, with Buildings available above).
process.chdir(parityRoot);
translateDirectory(path.relative(parityRoot, fixturesDir) || ".", path.relative(parityRoot, outDir) || "out", {
  visualize: false,
  rebuildModelica: false,
  validation,
});
console.log("translateDirectory done", { validation, fixturesDir, outDir });
