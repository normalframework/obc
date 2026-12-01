#!/usr/bin/env node
// Step an obc-translated sequence on a CombiTimeTable golden; emit a trace JSON on stdout.
const fs = require("fs");
const path = require("path");
const { parseCombi } = require("./parse_combi.cjs");

function asBool(v) {
  return Number(v) !== 0;
}

const REPO = path.resolve(__dirname, "..", "..", "..");
const OUT = process.env.OBC_PARITY_OUT || process.env.OBC_OUT || path.resolve(__dirname, "..", "out");

function coerce(val, typ) {
  if (typ === "boolean") return asBool(val);
  if (typ === "integer") return Math.trunc(val);
  return Number(val);
}

function main() {
  const args = process.argv.slice(2);
  const opt = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i]?.startsWith("--")) continue;
    opt[args[i].slice(2)] = args[i + 1];
  }
  const modelPath = opt.model;
  const golden = opt.golden;
  const inputMap = JSON.parse(opt.inputs || "{}");
  const outputMap = JSON.parse(opt.outputs || '{"y":"y"}');
  const types = JSON.parse(opt.types || "{}");

  const refCsv = fs.statSync(golden).isDirectory() ? path.join(golden, "reference.csv") : golden;
  const { columns, rows } = parseCombi(refCsv);
  const TimeManager = require(path.join(OUT, "TimeManager.js"));
  TimeManager.reset(rows[0][0]);
  const factory = require(path.join(OUT, modelPath + ".js"));
  const instance = typeof factory === "function" && factory.length ? factory() : factory;
  const tick = typeof instance === "function" ? instance : instance.default || instance;

  const trace = {
    engine: "obc",
    model: modelPath,
    golden: refCsv,
    n: rows.length,
    columns: ["time", ...Object.keys(outputMap)],
    rows: [],
  };

  for (let i = 0; i < rows.length; i++) {
    const rec = Object.fromEntries(columns.map((c, j) => [c, rows[i][j]]));
    const t = rec.time;
    const inputs = {};
    for (const [gCol, port] of Object.entries(inputMap)) {
      const typ = types[port] || types[gCol] || "real";
      inputs[port] = coerce(rec[gCol], typ);
    }
    const out = tick(inputs);
    const row = [t];
    for (const [gCol, port] of Object.entries(outputMap)) {
      row.push(Number(out[port]));
    }
    trace.rows.push(row);
    if (i + 1 < rows.length) {
      const dt = rows[i + 1][0] - t;
      if (dt > 0) TimeManager.advance(dt);
    }
  }
  console.log(JSON.stringify(trace));
}

main();