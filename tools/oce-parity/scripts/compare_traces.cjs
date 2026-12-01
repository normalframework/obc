#!/usr/bin/env node
// Compare two trace JSON objects (same time grid and output columns).
const fs = require("fs");

function near(a, b, tolAbs, tolRel, integer) {
  if (integer) return Math.trunc(a) === Math.trunc(b);
  const abs = Math.abs(a - b);
  if (abs <= tolAbs) return true;
  return abs / Math.max(1, Math.abs(b)) <= tolRel;
}

function compare(a, b, opts) {
  const tolAbs = Number(opts.tolAbs ?? 1e-9);
  const tolRel = Number(opts.tolRel ?? 1e-6);
  const integerCols = new Set((opts.integerCols || "").split(",").filter(Boolean));
  const stepSlack = Number(opts.stepSlack ?? 0);

  const outCols = a.columns.slice(1);
  const report = {
    a: a.engine,
    b: b.engine,
    n: a.n,
    outputs: {},
    ok: true,
  };
  if (a.n !== b.n) throw new Error(`row count ${a.n} vs ${b.n}`);

  for (const col of outCols) {
    const s = { points: 0, matched: 0, maxAbs: 0, first: null };
    const isInt = integerCols.has(col);
    for (let i = 0; i < a.n; i++) {
      const j = a.columns.indexOf(col);
      const got = a.rows[i][j];
      const exp = b.rows[i][j];
      s.points += 1;
      let ok = near(got, exp, tolAbs, tolRel, isInt);
      if (!ok && stepSlack > 0 && i > 0) {
        const prev = b.rows[i - 1][j];
        ok = near(got, prev, tolAbs, tolRel, isInt);
      }
      if (ok) s.matched += 1;
      else if (!s.first) s.first = { i, t: a.rows[i][0], got, exp, abs: Math.abs(got - exp) };
      const abs = Math.abs(got - exp);
      if (abs > s.maxAbs) s.maxAbs = abs;
    }
    report.outputs[col] = s;
    if (s.matched !== s.points) report.ok = false;
  }
  return report;
}

function main() {
  const [pathA, pathB, ...rest] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < rest.length; i += 2) {
    if (rest[i]?.startsWith("--")) opts[rest[i].slice(2)] = rest[i + 1];
  }
  const a = JSON.parse(fs.readFileSync(pathA, "utf8"));
  const b = JSON.parse(fs.readFileSync(pathB, "utf8"));
  const report = compare(a, b, opts);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

if (require.main === module) main();
module.exports = { compare, near };