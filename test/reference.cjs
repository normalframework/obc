// Run a translated validation model and compare it with an LBNL Modelica Buildings reference result
// (Buildings/Resources/ReferenceResults/Dymola). Reference files store each variable on an evenly spaced time grid
// over the `time=[start, end]` interval, or as [first, last] when the variable is constant.
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "out");

function parseReference(file) {
  const vars = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9_.[\]]+)=\[(.*)\]\s*$/);
    if (m) vars[m[1]] = m[2].split(",").map(Number);
  }
  return vars;
}

function valueAt(series, t, t0, t1) {
  if (series.length === 2 && series[0] === series[1]) return series[0];
  const i = Math.round(((t - t0) / (t1 - t0)) * (series.length - 1));
  return series[i];
}

/**
 * Step the validation model `model` (path under out/, without .js) with step `dt` and collect the outputs named in
 * `signals` ("block.port") at the reference grid. A grid point matches when the model value at that time, or one step
 * before it, is within `tol` (relative, at least absolute) of the reference; events that fall on a grid point may be
 * stored on either side. Grid points after `until` are skipped.
 */
function compare({ model, reference, signals, dt = 1, tol = 1e-3, until = Infinity }) {
  // Fresh module instances so block state and the shared clock start clean.
  for (const k of Object.keys(require.cache)) if (k.startsWith(OUT)) delete require.cache[k];
  const TimeManager = require(path.join(OUT, "TimeManager.js"));
  const ref = parseReference(path.join(__dirname, "reference", reference));
  const [t0, t1] = ref.time;
  TimeManager.reset(t0);
  const instance = require(path.join(OUT, model + ".js"))();
  const n = Math.max(...signals.map((s) => ref[s].length));
  const grid = Array.from({ length: n }, (_, i) => t0 + ((t1 - t0) * i) / (n - 1));
  const report = Object.fromEntries(signals.map((s) => [s, { points: 0, matched: 0, firstMismatch: null }]));
  let prev = null;
  let g = 0;
  for (let t = t0; t <= Math.min(t1, until) + 1e-9 && g < grid.length; t = TimeManager.time) {
    const res = instance({});
    const now = Object.fromEntries(signals.map((s) => { const [b, p] = s.split("."); return [s, Number(res[b][p])]; }));
    while (g < grid.length && grid[g] <= t + 1e-9) {
      if (grid[g] > until) break;
      for (const s of signals) {
        const r = valueAt(ref[s], grid[g], t0, t1);
        const ok = Math.abs(now[s] - r) <= tol * Math.max(1, Math.abs(r)) ||
          (prev && Math.abs(prev[s] - r) <= tol * Math.max(1, Math.abs(r)));
        report[s].points += 1;
        if (ok) report[s].matched += 1;
        else if (!report[s].firstMismatch) report[s].firstMismatch = { t: grid[g], reference: r, model: now[s] };
      }
      g += 1;
    }
    prev = now;
    TimeManager.advance(dt);
  }
  return report;
}

module.exports = { parseReference, compare };
