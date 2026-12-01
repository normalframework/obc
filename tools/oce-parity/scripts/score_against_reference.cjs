#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { parseCombi } = require("./parse_combi.cjs");
const { parseReference } = require("../../../test/reference.cjs");
const { compare: compareEngines, near } = require("./compare_traces.cjs");

const REPO = path.resolve(__dirname, "..", "..", "..");

function valueAt(series, t, t0, t1) {
  if (series.length === 2 && series[0] === series[1]) return series[0];
  const i = Math.round(((t - t0) / (t1 - t0)) * (series.length - 1));
  return series[Math.max(0, Math.min(series.length - 1, i))];
}

function scoreLbnlTrace(trace, refFile, signals, opts = {}) {
  const ref = parseReference(path.join(REPO, "test/reference", refFile));
  const [t0, t1] = ref.time;
  const report = {};
  for (const [col, meta] of Object.entries(signals)) {
    const refKey = meta.ref || col;
    const series = ref[refKey];
    if (!series) throw new Error(`reference missing ${refKey}`);
    const j = trace.columns.indexOf(meta.traceCol || col);
    if (j < 0) throw new Error(`trace missing ${col}`);
    const s = { points: 0, matched: 0, first: null };
    const exact = meta.exact === true;
    const stepSlack = Number(meta.stepSlack ?? opts.stepSlack ?? 0);
    for (let i = 0; i < trace.n; i++) {
      const t = trace.rows[i][0];
      const got = trace.rows[i][j];
      const exp = valueAt(series, t, t0, t1);
      let tolAbs = Number(meta.tolAbs ?? 1e-9);
      let tolRel = Number(meta.tolRel ?? 1e-6);
      if (meta.tOptTol) {
        tolAbs = Math.max(60, 0.02 * Math.abs(exp));
        tolRel = 0;
      }
      const ok = exact
        ? Math.trunc(got) === Math.trunc(exp)
        : near(got, exp, tolAbs, tolRel, meta.integer)
          || (stepSlack > 0 && i > 0 && near(got, trace.rows[i - 1][j], tolAbs, tolRel, meta.integer));
      s.points += 1;
      if (ok) s.matched += 1;
      else if (!s.first) s.first = { t, got, exp };
    }
    report[col] = s;
  }
  return report;
}

function scoreOmcCsv(trace, omcCsv, signal, opts = {}) {
  const { columns, rows } = parseCombi(omcCsv);
  const tIdx = columns.indexOf("time");
  const refIdx = columns.indexOf(opts.refColumn || "openmodelica_setpoint");
  const j = trace.columns.indexOf(signal);
  if (j < 0) throw new Error(`trace missing ${signal}`);
  const byTime = new Map(rows.map((r) => [r[tIdx], r[refIdx]]));
  const s = { points: 0, matched: 0, first: null };
  const tolAbs = Number(opts.tolAbs ?? 1e-9);
  const tolRel = Number(opts.tolRel ?? 1e-6);
  for (let i = 0; i < trace.n; i++) {
    const t = trace.rows[i][0];
    if (!byTime.has(t)) continue;
    const got = trace.rows[i][j];
    const exp = byTime.get(t);
    const ok = near(got, exp, tolAbs, tolRel, false);
    s.points += 1;
    if (ok) s.matched += 1;
    else if (!s.first) s.first = { t, got, exp };
  }
  return { [signal]: s };
}

function scoreObcLbnlValidation(model, refFile, signals, dt, tol, until) {
  const { compare } = require("../../../test/reference.cjs");
  const report = compare({
    model,
    reference: refFile,
    signals: Object.values(signals).map((m) => m.ref),
    dt,
    tol,
    until,
  });
  const out = {};
  for (const [col, meta] of Object.entries(signals)) {
    out[col] = report[meta.ref];
  }
  return out;
}

function scorePrefilledCsv(csvPath, { refColumn, obcColumn, oceColumn }) {
  const text = fs.readFileSync(csvPath, "utf8");
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",");
  const idx = (n) => headers.indexOf(n);
  const obc = { points: 0, matched: 0, first: null };
  const oce = { points: 0, matched: 0, first: null };
  const cross = { points: 0, matched: 0, first: null };
  for (let i = 1; i < lines.length; i++) {
    const p = lines[i].split(",");
    const ref = Number(p[idx(refColumn)]);
    const gotObc = Number(p[idx(obcColumn)]);
    const gotOce = Number(p[idx(oceColumn)]);
  const near3 = (a, b) => near(a, b, 1e-9, 1e-6, false);
    if (Number.isFinite(ref)) {
      obc.points += 1;
      oce.points += 1;
      cross.points += 1;
      const okO = near3(gotObc, ref);
      const okE = near3(gotOce, ref);
      const okX = near3(gotObc, gotOce);
      if (okO) obc.matched += 1;
      else if (!obc.first) obc.first = { t: p[0], got: gotObc, exp: ref };
      if (okE) oce.matched += 1;
      else if (!oce.first) oce.first = { t: p[0], got: gotOce, exp: ref };
      if (okX) cross.matched += 1;
      else if (!cross.first) cross.first = { t: p[0], got: gotObc, exp: gotOce };
    }
  }
  return { obc, oce, cross };
}

function formatScore(s) {
  if (!s) return "—";
  if (s.skip) return `skip (${s.reason})`;
  return `${s.matched}/${s.points}`;
}

module.exports = {
  scoreLbnlTrace,
  scoreOmcCsv,
  scorePrefilledCsv,
  scoreObcLbnlValidation,
  formatScore,
  compareEngines,
};