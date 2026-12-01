#!/usr/bin/env node
// Replay an obc-translated sequence against an OCE golden CSV.
const fs = require("fs");
const path = require("path");

function parseCombi(file) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  let columns = null;
  const rows = [];
  for (const line of lines) {
    const col = line.match(/^# columns:\s*(.*)$/);
    if (col) {
      columns = col[1].trim().split(/\s+/);
      continue;
    }
    if (!line || line.startsWith("#") || line.startsWith("double ")) continue;
    const parts = line.trim().split(/\s+/).map(Number);
    if (parts.length >= 2 && parts.every((n) => Number.isFinite(n))) rows.push(parts);
  }
  if (!columns) throw new Error(`no column header in ${file}`);
  return { columns, rows };
}

function asBool(v) {
  if (typeof v === "boolean") return v;
  return Number(v) !== 0;
}

const OUT = path.resolve(__dirname, "..", "out");

function main() {
  const args = process.argv.slice(2);
  const opt = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i].startsWith("--")) continue;
    opt[args[i].slice(2)] = args[i + 1];
  }
  const modelPath = opt.model;
  const golden = opt.golden;
  const inputMap = JSON.parse(opt.inputs || "{}");
  const outputMap = JSON.parse(opt.outputs || '{"setpoint":"y"}');
  const typeMap = JSON.parse(opt.types || "{}");
  const tolRel = Number(opt.tolRel || "1e-6");
  const tolAbs = Number(opt.tolAbs || "1e-9");

  const refCsv = fs.statSync(golden).isDirectory() ? path.join(golden, "reference.csv") : golden;
  const { columns, rows } = parseCombi(refCsv);
  if (columns[0] !== "time") throw new Error(`first column is ${columns[0]}, not time`);

  const TimeManager = require(path.join(OUT, "TimeManager.js"));
  TimeManager.reset(rows[0][0]);
  const factory = require(path.join(OUT, modelPath + ".js"));
  const instance = factory();
  const def = JSON.parse(fs.readFileSync(path.join(OUT, modelPath + ".json"), "utf8"));

  const report = {
    model: modelPath,
    golden: refCsv,
    definition: def,
    n: rows.length,
    outputs: {},
    firstMismatch: {},
    traces: {},
  };
  for (const gCol of Object.keys(outputMap)) {
    report.outputs[gCol] = { points: 0, matched: 0, maxAbs: 0, maxRel: 0 };
    report.traces[gCol] = [];
  }

  for (let i = 0; i < rows.length; i++) {
    const rec = Object.fromEntries(columns.map((c, j) => [c, rows[i][j]]));
    const t = rec.time;
    const inputs = {};
    for (const [gCol, port] of Object.entries(inputMap)) {
      if (!(gCol in rec)) throw new Error(`golden missing input column ${gCol}`);
      const typ = typeMap[port] || "real";
      if (typ === "boolean") inputs[port] = asBool(rec[gCol]);
      else if (typ === "integer") inputs[port] = Math.trunc(rec[gCol]);
      else inputs[port] = rec[gCol];
    }
    const out = instance(inputs);
    for (const [gCol, port] of Object.entries(outputMap)) {
      if (!(gCol in rec)) throw new Error(`golden missing output column ${gCol}`);
      const got = Number(out[port]);
      const exp = rec[gCol];
      const abs = Math.abs(got - exp);
      const rel = abs / Math.max(1, Math.abs(exp));
      const ok = abs <= tolAbs || rel <= tolRel;
      const s = report.outputs[gCol];
      s.points += 1;
      if (ok) s.matched += 1;
      else if (!report.firstMismatch[gCol]) report.firstMismatch[gCol] = { t, expected: exp, got, abs, rel };
      if (abs > s.maxAbs) s.maxAbs = abs;
      if (rel > s.maxRel) s.maxRel = rel;
      if (report.traces[gCol].length < 8 || !ok) {
        report.traces[gCol].push({ t, expected: exp, got, ok });
      }
    }
    if (i + 1 < rows.length) {
      const dt = rows[i + 1][0] - t;
      if (dt < 0) throw new Error(`non-monotonic time at ${t}`);
      if (dt > 0) TimeManager.advance(dt);
    }
  }
  const ok = Object.values(report.outputs).every((s) => s.matched === s.points);
  report.ok = ok;
  // drop long traces if all matched
  if (ok) {
    for (const k of Object.keys(report.traces)) report.traces[k] = report.traces[k].slice(0, 3);
  }
  console.log(JSON.stringify(report, null, 2));
  process.exit(ok ? 0 : 1);
}

main();
