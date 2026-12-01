// Buildings.Controls.OBC.Utilities.OptimalStart, translated from modelica-json 3.x CXF (cxf-mj3/), run closed loop
// against replicas of the LBNL validation models (same room integrator, outdoor sine, occupancy schedule and CDL PI)
// and compared with the Dymola reference results in test/reference/ (Buildings/Resources/ReferenceResults/Dymola).
// Checks the conditional-component fix (computeHeating/computeCooling pick the source of or2/max), CDL constants
// (tReaMin, temSloDef) and the Divide block.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "out");
const REF = path.join(__dirname, "reference");

function readRef(name) {
  const o = {};
  for (const l of fs.readFileSync(path.join(REF, name), "utf8").split("\n")) {
    const m = l.match(/^([A-Za-z][\w.]*)=\[(.*)\]$/);
    if (m) o[m[1]] = m[2].split(",").map(Number);
  }
  return o;
}

function fresh() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(OUT)) delete require.cache[k];
  return require(path.join(OUT, "TimeManager.js"));
}

// OccupancySchedule(occupancy=3600*{7,19}, period=86400): tNexOcc and occupied.
function schedule(t) {
  const s = ((t % 86400) + 86400) % 86400;
  return { occupied: s >= 7 * 3600 && s < 19 * 3600, tNexOcc: s < 7 * 3600 ? 7 * 3600 - s : 7 * 3600 + 86400 - s };
}

function run(refName, pre, mode, cfg) {
  const ref = readRef(refName);
  const T0 = ref.time[0], T1 = ref.time[ref.time.length - 1], N = ref[`${pre}.tOpt`].length;
  const grid = Array.from({ length: N }, (_, i) => T0 + ((T1 - T0) * i) / (N - 1));
  const TM = fresh();
  TM.reset(T0);
  const block = require(path.join(OUT, "Buildings/Controls/OBC/Utilities/OptimalStart.js"))({
    computeHeating: mode === "heat", computeCooling: mode === "cool",
  });
  let TRoo = cfg.TRoo0, I = 0, gi = 0;
  const rows = [];
  for (let t = T0; t <= T1 + 1e-6; t += 1) {
    const { occupied, tNexOcc } = schedule(t);
    const r = block({ tNexOcc, TZon: TRoo, TSetZonHea: 294.15, TSetZonCoo: 297.15 });
    while (gi < N && grid[gi] <= t + 1e-6) { rows.push([r.tOpt, r.optOn ? 1 : 0]); gi += 1; }
    const sp = cfg.setpoint(occupied, r.optOn);
    const TOut = cfg.TOut(t);
    for (let j = 0; j < 20; j += 1) {
      // CDL PID as PI: k=1, yMin=0, yMax=1, Ni=0.9; reverse acting for heating.
      const e = cfg.sign * (sp - TRoo);
      const yUn = e + I / cfg.Ti;
      const y = Math.max(0, Math.min(1, yUn));
      I += 0.05 * (e + (y - yUn) / 0.9);
      TRoo += cfg.k * 0.05 * (cfg.UA * (TOut - TRoo) + cfg.Q * y);
    }
    TM.advance(1);
  }
  const tOptOk = rows.filter(([v], i) => Math.abs(v - ref[`${pre}.tOpt`][i]) <= Math.max(60, 0.02 * Math.abs(ref[`${pre}.tOpt`][i]))).length;
  const optOnOk = rows.filter(([, v], i) => v === ref[`${pre}.optOn`][i]).length;
  return { N, tOptOk, optOnOk };
}

test("generated OptimalStart selects heating/cooling sources by parameter instead of the constant fallbacks", () => {
  const code = fs.readFileSync(path.join(OUT, "Buildings/Controls/OBC/Utilities/OptimalStart.js"), "utf8");
  assert.match(code, /u1: \(! computeHeating\) \? con\.y : \(computeHeating\) \? optHea\.optOn/);
  const calc = fs.readFileSync(path.join(OUT, "Buildings/Controls/OBC/Utilities/BaseClasses/OptimalStartCalculation.js"), "utf8");
  assert.match(calc, /const temSloDef = 1\/3600;/);
  assert.match(calc, /constant_[0-9a-f]+\(\{ k: tReaMin \}\)/);
});

test("Divide divides", () => {
  const divide = require(path.join(OUT, "Buildings/Controls/OBC/CDL/Reals/Divide.js"));
  assert.equal(divide({})({ u1: 6, u2: 1 / 3600 }).y, 21600);
});

test("OptimalStart heating matches the LBNL reference", () => {
  const r = run("Utilities_Validation_OptimalStartHeating.txt", "optStaHea", "heat", {
    TRoo0: 294.15, k: 0.000005, UA: 10, Q: 500, Ti: 1.5, sign: 1,
    TOut: (t) => 283.15 + 10 * Math.sin((2 * Math.PI * (t + 172800)) / 86400 + Math.PI),
    setpoint: (occ, on) => (occ ? 294.15 : 288.15) + (on ? 6 : 0),
  });
  assert.equal(r.tOptOk, r.N);
  assert.equal(r.optOnOk, r.N);
});

for (const [name, start] of [["OptimalStartCoolingPositiveStartTime", 0], ["OptimalStartCoolingNegativeStartTime", -691200]]) {
  test(`${name} matches the LBNL reference`, () => {
    const r = run(`Utilities_Validation_${name}.txt`, "optStaCoo", "cool", {
      TRoo0: 297.15, k: 0.0000005, UA: 100, Q: -2000, Ti: 1, sign: -1,
      TOut: (t) => 301.15 + 5 * Math.sin((2 * Math.PI * (t - start)) / 86400),
      setpoint: (occ, on) => (occ ? 297.15 : 303.15) + (on ? -6 : 0),
    });
    assert.equal(r.tOptOk, r.N);
    assert.equal(r.optOnOk, r.N);
  });
}
