#!/usr/bin/env node
/**
 * obc vs OCE parity harness: each output scored as obc vs ref, OCE vs ref, obc vs OCE.
 * Neutral references: LBNL v11 Dymola test/reference/*.txt and OpenModelica CSV (test/fixtures/oce-xcheck).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PARITY = path.resolve(__dirname, "..");
const yaml = createRequire(path.join(PARITY, "package.json"))("yaml");
const require = createRequire(import.meta.url);
const REPO = path.resolve(PARITY, "..", "..");
const REPORTS = path.join(PARITY, "reports");
const WORK = path.join(PARITY, "work");
const SPEC_DIR = path.join(WORK, "specs");

const {
  scoreLbnlTrace,
  scoreOmcCsv,
  scorePrefilledCsv,
  scoreObcLbnlValidation,
  formatScore,
  compareEngines,
} = require("./score_against_reference.cjs");

const OCE_ROOT = process.env.OCE_ROOT || path.resolve(REPO, "..", "open-control-engine");
const OCE_TICK = process.env.OCE_TICK || path.join(PARITY, "oce-tick", "target", "release", "oce-tick");
const cfg = yaml.parse(fs.readFileSync(path.join(PARITY, "fixtures.yaml"), "utf8"));
const baselines = fs.existsSync(path.join(PARITY, "baselines.yaml"))
  ? yaml.parse(fs.readFileSync(path.join(PARITY, "baselines.yaml"), "utf8"))
  : { floors: {} };

fs.mkdirSync(REPORTS, { recursive: true });
fs.mkdirSync(SPEC_DIR, { recursive: true });

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    encoding: "utf8",
    cwd: opts.cwd || REPO,
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")}: ${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

function lbnlPath(file) {
  return path.join(REPO, "test", "reference", file);
}

function oceGolden(rel) {
  return path.join(OCE_ROOT, "tools", "golden-gen", rel);
}

function oceFixture(rel) {
  return path.join(OCE_ROOT, "crates", "oce-cxf", "tests", "fixtures", rel);
}

function adaptAndTranslate(srcJsonld, id) {
  const adapted = path.join(WORK, "fixtures", `${id}.jsonld`);
  fs.mkdirSync(path.dirname(adapted), { recursive: true });
  sh("python3", [path.join(PARITY, "scripts", "adapt_oce_cxf.py"), srcJsonld, adapted]);
  sh("node", ["--experimental-strip-types", path.join(PARITY, "scripts", "translate_adapted.mjs")]);
  const jsFiles = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".js") && !e.name.includes("TimeManager")) jsFiles.push(p);
    }
  };
  walk(path.join(PARITY, "out"));
  const main = jsFiles.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  return path.relative(path.join(PARITY, "out"), main).replace(/\.js$/, "");
}

function runOceTick(mode, cxf, ...rest) {
  const out = sh(OCE_TICK, [mode, cxf, ...rest]);
  return JSON.parse(out);
}

function runObcTick(mode) {
  const out = sh(process.execPath, [path.join(PARITY, "scripts", "tick_obc_lbnl.cjs"), mode]);
  return JSON.parse(out);
}

function writeSpec(id, replay) {
  const p = path.join(SPEC_DIR, `${id}.json`);
  fs.writeFileSync(p, JSON.stringify(replay, null, 2));
  return p;
}

function traceObc(model, golden, replay) {
  const inputs = {};
  const outputs = {};
  const types = {};
  for (const [col, m] of Object.entries(replay.inputs || {})) {
    inputs[col] = m.port;
    types[m.port] = m.type;
  }
  for (const [col, m] of Object.entries(replay.outputs || {})) {
    outputs[col] = m.port;
    types[m.port] = m.type;
  }
  const out = sh(process.execPath, [
    path.join(PARITY, "scripts", "trace_obc.cjs"),
    "--model", model,
    "--golden", golden,
    "--inputs", JSON.stringify(inputs),
    "--outputs", JSON.stringify(outputs),
    "--types", JSON.stringify(types),
  ], { cwd: PARITY });
  return JSON.parse(out);
}

const rows = [];
const gaps = [];

function pushRow(caseId, signal, obcRef, oceRef, obcOce, meta = {}) {
  rows.push({ case: caseId, signal, obc_vs_ref: obcRef, oce_vs_ref: oceRef, obc_vs_oce: obcOce, ...meta });
  const floor = baselines.floors?.[`${caseId}.${signal}`];
  for (const [col, s] of Object.entries({ obc_vs_ref: obcRef, oce_vs_ref: oceRef, obc_vs_oce: obcOce })) {
    if (!s || s.skip || !floor?.[col]) continue;
    if (s.matched < floor[col]) {
      throw new Error(`regression ${caseId}.${signal} ${col}: ${s.matched}/${s.points} < floor ${floor[col]}`);
    }
  }
  if (obcRef && !obcRef.skip && obcRef.matched < obcRef.points) {
    gaps.push({ engine: "obc", case: caseId, signal, vs: "LBNL/OMC", matched: obcRef.matched, points: obcRef.points, reason: meta.gap_obc || meta.gap?.obc || "See reports." , owner: "obc" });
  }
  if (oceRef && !oceRef.skip && oceRef.matched < oceRef.points) {
    gaps.push({ engine: "oce", case: caseId, signal, vs: "LBNL/OMC", matched: oceRef.matched, points: oceRef.points, reason: meta.gap_oce || meta.gap?.oce || "Host tick vs Modelica event iteration.", owner: "open-control-engine" });
  }
}

for (const c of cfg.cases) {
  if (c.kind === "closed_loop_lbnl") {
    const refCfg = cfg.lbnl_closed_loop[c.id];
    const cxf = path.join(PARITY, c.cxf);
    const ref = lbnlPath(refCfg.file);
    const oceTrace = runOceTick(c.oce_tick, cxf, ref);
    const obcTrace = runObcTick(c.obc_tick);
    const obcLbnl = scoreLbnlTrace(obcTrace, refCfg.file, refCfg.signals);
    const oceLbnl = scoreLbnlTrace(oceTrace, refCfg.file, refCfg.signals);
    const cmp = compareEngines(obcTrace, oceTrace, { tolRel: 1e-6, integerCols: "optOn" });
    for (const sig of Object.keys(refCfg.signals)) {
      pushRow(c.id, sig, obcLbnl[sig], oceLbnl[sig], cmp.outputs[sig], { ref: "LBNL Dymola v11" });
    }
    continue;
  }

  if (c.kind === "omc_prefilled") {
    const csv = path.join(REPO, c.csv);
    const s = scorePrefilledCsv(csv, c);
    pushRow(c.id, c.signal, s.obc, s.oce, s.cross, {
      ref: "OpenModelica",
      gap_obc: "UnitDelay reseed; trim_and_respond_reseed.md",
    });
    continue;
  }

  if (c.kind === "omc_table") {
    const cxf = path.join(PARITY, c.cxf);
    const golden = oceGolden(c.golden);
    const omc = path.join(REPO, c.omc);
    const spec = writeSpec(c.id, c.replay);
    const oceTrace = runOceTick("replay", cxf, golden, spec);
    let model = adaptAndTranslate(cxf, c.id);
    const obcTrace = traceObc(model, golden, c.replay);
    const omcPath = omc;
    const obcOmc = scoreOmcCsv(obcTrace, omcPath, "setpoint", { refColumn: c.refColumn });
    const oceOmc = scoreOmcCsv(oceTrace, omcPath, "setpoint", { refColumn: c.refColumn });
    const cmp = compareEngines(obcTrace, oceTrace, { tolRel: 1e-6, tolAbs: 1e-9 });
    pushRow(c.id, "setpoint", obcOmc.setpoint, oceOmc.setpoint, cmp.outputs.setpoint, {
      ref: "OpenModelica",
      gap_obc: "UnitDelay / reseed; test/fixtures/oce-xcheck/trim_and_respond_reseed.md",
    });
    continue;
  }

  if (c.kind === "lbnl_validation_obc") {
    const obcScores = scoreObcLbnlValidation(
      c.obc_model,
      c.lbnl_ref.file,
      c.lbnl_ref.signals,
      c.dt ?? 1,
      1e-3,
    );
    for (const [sig, s] of Object.entries(obcScores)) {
      pushRow(c.id, sig, s, { skip: true, reason: c.gap?.reason }, { skip: true, reason: "No OCE trace" }, {
        ref: "LBNL Dymola v11",
        gap_oce: c.gap?.reason,
      });
      if (s.matched < s.points) {
        gaps.push({ engine: "obc", case: c.id, signal: sig, vs: "LBNL", matched: s.matched, points: s.points, reason: c.gap?.reason || "Validation harness", owner: "obc" });
      }
      gaps.push({ engine: "oce", case: c.id, signal: sig, vs: "LBNL", matched: 0, points: s.points, reason: c.gap?.reason, owner: c.gap?.engine || "open-control-engine" });
    }
    continue;
  }

  if (c.kind === "golden_cross") {
    if (process.env.PARITY_SKIP_TRANSLATE === "1") {
      pushRow(c.id, "(skipped)", { skip: true, reason: "PARITY_SKIP_TRANSLATE" }, { skip: true, reason: "PARITY_SKIP_TRANSLATE" }, { skip: true, reason: "PARITY_SKIP_TRANSLATE" }, { ref: "none" });
      gaps.push({ engine: "obc", case: c.id, signal: "(harness)", vs: "translate", matched: 0, points: 1, reason: "Requires npm install at repo root (translator deps).", owner: "obc" });
      continue;
    }
    const cxfPath = c.cxf ? path.join(PARITY, c.cxf) : oceFixture(c.oce_fixture);
    const golden = oceGolden(c.golden);
    if (!c.replay) {
      pushRow(c.id, "(not run)", { skip: true, reason: "No replay map" }, { skip: true, reason: "No replay map" }, { skip: true, reason: "No replay map" }, { ref: "none" });
      for (const g of Object.keys(c.gap || {})) {
        gaps.push({ engine: g === "neutral_ref" ? "both" : g, case: c.id, signal: "(all)", vs: "neutral", matched: 0, points: 0, reason: c.gap[g], owner: g === "obc" ? "obc" : "documentation" });
      }
      continue;
    }
    const spec = writeSpec(c.id, c.replay);
    const oceTrace = runOceTick("replay", cxfPath, golden, spec);
    const model = adaptAndTranslate(cxfPath, c.id);
    const obcTrace = traceObc(model, golden, c.replay);
    const cmp = compareEngines(obcTrace, oceTrace, c.engine_compare || {});
    for (const sig of Object.keys(c.replay.outputs)) {
      pushRow(c.id, sig, { skip: true, reason: c.gap?.neutral_ref || "No LBNL/OMC reference" }, { skip: true, reason: c.gap?.neutral_ref || "Oracle is not neutral" }, cmp.outputs[sig], {
        ref: "none (cross-engine)",
        gap_obc: c.gap?.obc,
      });
      if (cmp.outputs[sig].matched < cmp.outputs[sig].points) {
        gaps.push({ engine: "obc", case: c.id, signal: sig, vs: "OCE oracle inputs", matched: cmp.outputs[sig].matched, points: cmp.outputs[sig].points, reason: c.gap?.obc || "Translator vs OCE tick", owner: "obc" });
      }
    }
  }
}

// Raw modelica-json load smoke
for (const raw of cfg.raw_modelica_json || []) {
  const src = path.join(REPO, raw.path);
  const flat = path.join(WORK, "flat", path.basename(raw.path));
  fs.mkdirSync(path.dirname(flat), { recursive: true });
  try {
    sh("python3", [
      path.join(PARITY, "scripts", "flatten_cxf.py"),
      src,
      flat,
      "--lib", path.join(REPO, "cxf", "modelica-buildings"),
    ]);
    runOceTick("io", flat);
    try {
      adaptAndTranslate(flat, `raw_${path.basename(raw.path, ".jsonld")}`);
    } catch (e) {
      gaps.push({ engine: "obc", case: raw.path, signal: "load", vs: "flatten", matched: 0, points: 1, reason: String(e.message || e), owner: "obc" });
    }
  } catch (e) {
    gaps.push({ engine: "oce", case: raw.path, signal: "load", vs: "flatten", matched: 0, points: 1, reason: String(e.message || e), owner: "obc" });
  }
}

const md = [
  "# obc vs OCE parity table",
  "",
  `OCE pin: \`${fs.readFileSync(path.join(PARITY, "OCE_COMMIT"), "utf8").trim()}\``,
  "",
  "| Case | Signal | obc vs ref | OCE vs ref | obc vs OCE | Reference |",
  "|---|---|---:|---:|---:|---|",
  ...rows.map((r) => `| ${r.case} | ${r.signal} | ${formatScore(r.obc_vs_ref)} | ${formatScore(r.oce_vs_ref)} | ${formatScore(r.obc_vs_oce)} | ${r.ref || ""} |`),
].join("\n");

const json = { generatedAt: new Date().toISOString(), oceCommit: fs.readFileSync(path.join(PARITY, "OCE_COMMIT"), "utf8").trim(), rows, gaps };
fs.writeFileSync(path.join(PARITY, "parity-table.md"), md);
fs.writeFileSync(path.join(PARITY, "parity-table.json"), JSON.stringify(json, null, 2));
fs.writeFileSync(path.join(REPORTS, "parity-table.md"), md);
fs.writeFileSync(path.join(REPORTS, "parity-table.json"), JSON.stringify(json, null, 2));

const gapsMd = [
  "# GAPS — engines vs neutral references",
  "",
  "Per-sequence/block gaps: where an engine falls short of **LBNL v11 Dymola** or **OpenModelica** references, cannot load/run, or only has a cross-engine oracle. The **owner** column is which project should land the fix.",
  "",
  "| Engine | Case | Signal | vs | Score | Root cause / notes | Owner |",
  "|---|---|---|---|---:|---|---|",
  ...gaps.map((g) => `| ${g.engine} | ${g.case} | ${g.signal} | ${g.vs} | ${g.matched}/${g.points} | ${g.reason} | ${g.owner} |`),
  "",
  "## Static notes",
  "",
  "- **OptimalStart (OCE, negative start / heating):** `tOpt` sticks at `tOptMax` when simulation starts far before civil-time origin; likely `CDL.Logical.Pre` / host tick vs Modelica event iteration (`MATCH-TABLE.md`). Owner: **open-control-engine**.",
  "- **OptimalStart heating+cooling / no-heat-no-cool LBNL:** closed-loop plant not ported in `oce-tick` yet. Owner: **obc** parity harness + **open-control-engine** for tick host.",
  "- **Seven raw modelica-json docs:** must flatten (`flatten_cxf.py`) before OCE load; obc needs `adapt_oce_cxf.py`. Owner: **obc** translator/parser on unflattened graphs.",
].join("\n");
fs.writeFileSync(path.join(PARITY, "GAPS.md"), gapsMd);

console.log(md);
console.log("\nWrote", path.join(PARITY, "parity-table.md"), "and GAPS.md");