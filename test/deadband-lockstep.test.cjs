// Timed deadband lockstep against a hand-derived trajectory (same cassette as pybog).
// Loads committed out/ elementary Hysteresis.js and Add.js via test/lockstep.mjs.
// It does not translate cassette CXF. Fresh CXF→JS for Add is in
// test/cxf-add-fresh-translate.test.cjs.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const CASSETTE = path.join(__dirname, "fixtures", "deadband.lockstep.json");

test("deadband lockstep: OBC hysteresis and Add match the hand-derived cassette", async () => {
  const cassette = JSON.parse(fs.readFileSync(CASSETTE, "utf8"));
  const mod = await import(pathToFileURL(path.join(__dirname, "lockstep.mjs")).href);
  const { trace } = mod.runCassette(cassette);
  const steps = [...cassette.steps, ...(cassette.second_cycle?.steps || [])];
  for (const step of steps) {
    const row = trace[String(step.t)];
    assert.ok(row, `missing t=${step.t}`);
    for (const [port, want] of Object.entries(step.expected || {})) {
      assert.equal(
        row[port],
        want,
        `t=${step.t} ${port}: got ${JSON.stringify(row[port])} want ${JSON.stringify(want)}`
      );
    }
  }
});

test("deadband lockstep: hold property while u is inside the band", async () => {
  const cassette = JSON.parse(fs.readFileSync(CASSETTE, "utf8"));
  const mod = await import(pathToFileURL(path.join(__dirname, "lockstep.mjs")).href);
  const { trace } = mod.runCassette(cassette);
  const prev = {
    hys_false: cassette.instances.hys_false.pre_y_start,
    hys_true: cassette.instances.hys_true.pre_y_start,
  };
  for (const step of cassette.steps) {
    const u = step.inputs.u;
    const row = trace[String(step.t)];
    if (u >= cassette.uLow && u <= cassette.uHigh) {
      assert.equal(row["hys_false.y"], prev.hys_false, `hold false @ t=${step.t}`);
      assert.equal(row["hys_true.y"], prev.hys_true, `hold true @ t=${step.t}`);
    }
    prev.hys_false = row["hys_false.y"];
    prev.hys_true = row["hys_true.y"];
  }
});

test("negative control: boolean true must not be treated as numeric 1 in params", () => {
  const hysteresis = require("../out/Buildings/Controls/OBC/CDL/Reals/Hysteresis.js");
  // pre_y_start: 1 is truthy in JS; the cassette and pybog comparator treat bool vs number
  // as a graph-level mismatch. This test documents runtime coercion so a graph gate is required.
  const coerced = hysteresis({ uLow: 1, uHigh: 2, pre_y_start: 1 });
  assert.equal(coerced({ u: 1.5 }).y, true);
  const boolTrue = hysteresis({ uLow: 1, uHigh: 2, pre_y_start: true });
  assert.equal(boolTrue({ u: 1.5 }).y, true);
});
