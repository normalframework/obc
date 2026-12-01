// Feedback loops through held-output blocks (UnitDelay, Pre) are closed with the block's held output instead of being
// dropped. Checked with a trim and respond trace and against LBNL Modelica Buildings reference results (v11.0.0,
// Buildings/Resources/ReferenceResults/Dymola), the library version of the CXF in cxf/.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { compare, parseReference } = require("./reference.cjs");

const OUT = path.join(__dirname, "..", "out");
const G36 = "Buildings/Controls/OBC/ASHRAE/G36";

function fresh() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(OUT)) delete require.cache[k];
  const TimeManager = require(path.join(OUT, "TimeManager.js"));
  TimeManager.reset(0);
  return TimeManager;
}

function assertAllMatch(report) {
  for (const [signal, r] of Object.entries(report)) {
    assert.equal(r.matched, r.points, `${signal}: ${r.matched}/${r.points}, first mismatch ${JSON.stringify(r.firstMismatch)}`);
  }
}

test("generated TrimAndRespond keeps the setpoint feedback through the unit delay", () => {
  const code = fs.readFileSync(path.join(OUT, G36, "Generic/TrimAndRespond.js"), "utf8");
  assert.match(code, /const uniDelHeld = uniDelFn\.peek\(\);/);
  assert.match(code, /add1Fn\(\{[^}]*u1: uniDelHeld\.y/);
});

test("trim and respond trace: start 50, trim -1, respond +2", () => {
  const TimeManager = fresh();
  const trimAndRespond = require(path.join(OUT, G36, "Generic/TrimAndRespond.js"));
  const block = trimAndRespond({
    iniSet: 50, minSet: 0, maxSet: 100, delTim: 60, samplePeriod: 60, numIgnReq: 0, triAmo: -1, resAmo: 2, maxRes: 5,
  });
  const trace = [];
  for (let t = 0; t <= 900; t += 10) {
    const { y } = block({ numOfReq: t >= 480 ? 3 : 0, uDevSta: true });
    if (t % 60 === 0) trace.push(y);
    TimeManager.advance(10);
  }
  // Held at 50 for delTim + samplePeriod, trims 1 per sample, then 3 requests respond min(3 * 2, 5) - 1 = +4 per sample.
  assert.deepEqual(trace, [50, 50, 49, 48, 47, 46, 45, 44, 48, 52, 56, 60, 64, 68, 72, 76]);
});

test("Pre.peek and UnitDelay.peek return the output of the coming call without changing state", () => {
  const TimeManager = fresh();
  const pre = require(path.join(OUT, "Buildings/Controls/OBC/CDL/Logical/Pre.js"))({ pre_u_start: false });
  assert.equal(pre.peek().y, false);
  assert.equal(pre({ u: true }).y, false);
  assert.equal(pre.peek().y, true);
  assert.equal(pre({ u: false }).y, true);

  const unitDelay = require(path.join(OUT, "Buildings/Controls/OBC/CDL/Discrete/UnitDelay.js"))({ samplePeriod: 2, y_start: 7 });
  const seen = [];
  for (let t = 0; t <= 6; t += 1) {
    const peeked = unitDelay.peek().y;
    const { y } = unitDelay({ u: t * 10 });
    assert.equal(peeked, y, `t=${t}`);
    seen.push(y);
    TimeManager.advance(1);
  }
  // At each sample the output is the input just before it (pre(u)).
  assert.deepEqual(seen, [7, 7, 10, 10, 30, 30, 50]);
});

test("LBNL reference: CDL UnitDelay validation", () => {
  assertAllMatch(compare({
    model: "Buildings/Controls/OBC/CDL/Discrete/Validation/UnitDelay",
    reference: "CDL_Discrete_Validation_UnitDelay.txt",
    signals: ["unitDelay1.y"],
    dt: 0.001,
    tol: 0.01, // continuous input: pre(u) is approximated by the input one step earlier
  }));
});

test("LBNL reference: G36 Generic TrimAndRespond validation", () => {
  assertAllMatch(compare({
    model: `${G36}/Generic/Validation/TrimAndRespond`,
    reference: "Generic_Validation_TrimAndRespond.txt",
    signals: ["trimRespondLogic.y", "trimRespondLogic1.y"],
  }));
  // The third instance is switched on by a pulse of width 0.18333333 h, which in the reference rises 12 microseconds
  // before a sample instant; a fixed-step run sees both at the same step from then on, so compare until that edge.
  assertAllMatch(compare({
    model: `${G36}/Generic/Validation/TrimAndRespond`,
    reference: "Generic_Validation_TrimAndRespond.txt",
    signals: ["trimRespondLogic2.y"],
    until: 1079,
  }));
});

test("LBNL reference: G36 Generic TimeSuppression validation", () => {
  assertAllMatch(compare({
    model: `${G36}/Generic/Validation/TimeSuppressionPositiveStartTime`,
    reference: "Generic_Validation_TimeSuppressionPositiveStartTime.txt",
    signals: ["timSupCooReq.yAftSup", "timSupAla.yAftSup"],
  }));
});

test("LBNL reference: G36 TimeSuppression with a negative start time (Ramp startTime is a simulation time)", () => {
  assertAllMatch(compare({
    model: `${G36}/Generic/Validation/TimeSuppressionNegativeStartTime`,
    reference: "Generic_Validation_TimeSuppressionNegativeStartTime.txt",
    signals: ["timSupCooReq.yAftSup", "timSupAla.yAftSup"],
  }));
});

test("LBNL reference: CDL Reals Sources Ramp", () => {
  assertAllMatch(compare({
    model: "Buildings/Controls/OBC/CDL/Reals/Sources/Validation/Ramp",
    reference: "CDL_Reals_Sources_Validation_Ramp.txt",
    signals: ["ram.y"],
    dt: 0.01,
  }));
});

test("LBNL reference: G36 reheat and series fan-powered terminal unit controllers", () => {
  assertAllMatch(compare({
    model: `${G36}/TerminalUnits/Reheat/Validation/Controller`,
    reference: "TerminalUnits_Reheat_Validation_Controller.txt",
    signals: ["rehBoxCon.VSet_flow", "rehBoxCon.yVal", "rehBoxCon.yZonTemResReq"],
  }));
  assertAllMatch(compare({
    model: `${G36}/TerminalUnits/SeriesFanVVF/Validation/Controller`,
    reference: "TerminalUnits_SeriesFanVVF_Validation_Controller.txt",
    signals: ["serFanCon.yVal", "serFanCon.yZonTemResReq"],
  }));
});

test("LBNL reference: G36 multiple-zone AHU supply air temperature set point", () => {
  assertAllMatch(compare({
    model: `${G36}/AHUs/MultiZone/VAV/SetPoints/Validation/SupplyTemperature`,
    reference: "AHUs_MultiZone_VAV_SetPoints_Validation_SupplyTemperature.txt",
    signals: ["conTSupSet.TAirSupSet"],
  }));
});

test("LBNL reference: G36 multiple-zone AHU supply fan speed (PID), have_perZonRehBox false and true", () => {
  assertAllMatch(compare({
    model: `${G36}/AHUs/MultiZone/VAV/SetPoints/Validation/SupplyFan`,
    reference: "AHUs_MultiZone_VAV_SetPoints_Validation_SupplyFan.txt",
    signals: ["conSupFan.ySupFan", "conSupFan1.ySupFan", "conSupFan2.ySupFan"],
  }));
});

test("LBNL reference: G36 multiple-zone AHU duct static pressure set point (trim and respond inside SupplyFan)", () => {
  const TimeManager = fresh();
  // Record the output of each TrimAndRespond instance; the validation model only returns the fan speed.
  const trPath = require.resolve(path.join(OUT, G36, "Generic/TrimAndRespond.js"));
  const trimAndRespond = require(trPath);
  const records = [];
  require.cache[trPath].exports = (params) => {
    const fn = trimAndRespond(params);
    const rec = { y: NaN };
    records.push(rec);
    return (inputs) => { const res = fn(inputs); rec.y = res.y; return res; };
  };
  const model = require(path.join(OUT, G36, "AHUs/MultiZone/VAV/SetPoints/Validation/SupplyFan.js"))();
  const ref = parseReference(path.join(__dirname, "reference", "AHUs_MultiZone_VAV_SetPoints_Validation_SupplyFan.txt"));
  // conSupFan1 sets have_perZonRehBox = true, which switches or1.u2 from the constant false (con) to the setback or
  // warmup mode (or2): both conditional components, picked at run time from the modelica-json 3.x CXF.
  const checks = [[0, "conSupFan.staPreSetRes.y"], [1, "conSupFan1.staPreSetRes.y"], [2, "conSupFan2.staPreSetRes.y"]];
  const [t0, t1] = ref.time;
  const n = ref[checks[0][1]].length;
  let g = 0;
  let prev = null;
  for (let t = t0; t <= t1 + 1e-9; t = TimeManager.time) {
    model({});
    const now = records.map((r) => r.y);
    for (; g < n && t0 + ((t1 - t0) * g) / (n - 1) <= t + 1e-9; g += 1) {
      for (const [i, name] of checks) {
        const r = ref[name][g];
        const ok = Math.abs(now[i] - r) < 1e-3 || (prev !== null && Math.abs(prev[i] - r) < 1e-3);
        assert.ok(ok, `${name} at t=${t}: reference ${r}, model ${now[i]}`);
      }
    }
    prev = now;
    TimeManager.advance(1);
  }
  assert.equal(g, n);
});
