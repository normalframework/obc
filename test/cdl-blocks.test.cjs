// CDL elementary blocks in standard/, run through their CDL validation models and compared with LBNL Modelica
// Buildings v11.0.0 Dymola reference results (test/reference/).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { compare } = require("./reference.cjs");

const OUT = path.join(__dirname, "..", "out");
const OBC = "Buildings/Controls/OBC";

function assertAllMatch(report, slack = 0) {
  for (const [signal, r] of Object.entries(report)) {
    assert.ok(r.matched >= r.points - slack, `${signal}: ${r.matched}/${r.points}, first mismatch ${JSON.stringify(r.firstMismatch)}`);
  }
}

test("Divide divides", () => {
  const divide = require(path.join(OUT, OBC, "CDL/Reals/Divide.js"));
  assert.equal(divide({})({ u1: 6, u2: 1 / 3600 }).y, 21600);
});

test("Xor is true when exactly one input is true", () => {
  const xor = require(path.join(OUT, OBC, "CDL/Logical/Xor.js"))();
  assert.deepEqual([[false, false], [true, false], [false, true], [true, true]].map(([u1, u2]) => xor({ u1, u2 }).y),
    [false, true, true, false]);
});

test("Modulo has the sign of the divisor, as Modelica mod", () => {
  const modulo = require(path.join(OUT, OBC, "CDL/Reals/Modulo.js"))();
  assert.equal(modulo({ u1: -1, u2: 3 }).y, 2);
  assert.equal(modulo({ u1: 1, u2: -3 }).y, -2);
});

test("CDL MultiSum, MultiAnd, MultiOr, Xor, Modulo, IntegratorWithReset match the references", () => {
  const cases = [
    ["CDL/Reals/Validation/MultiSum", "CDL_Reals_Validation_MultiSum.txt", ["mulSum_1.y", "mulSum_2.y", "mulSum_5.y"]],
    ["CDL/Integers/Validation/MultiSum", "CDL_Integers_Validation_MultiSum.txt", ["add1.y"]],
    ["CDL/Logical/Validation/MultiAnd", "CDL_Logical_Validation_MultiAnd.txt", ["mulAnd1.y", "mulAnd2.y", "mulAnd5.y"]],
    ["CDL/Logical/Validation/MultiOr", "CDL_Logical_Validation_MultiOr.txt", ["mulOr1.y", "mulOr2.y", "mulOr5.y"]],
    ["CDL/Logical/Validation/Xor", "CDL_Logical_Validation_Xor.txt", ["xor1.y"]],
    ["CDL/Reals/Validation/Modulo", "CDL_Reals_Validation_Modulo.txt", ["mod1.y"]],
    // One grid point at a reset instant is stored pre-event by Dymola.
    ["CDL/Reals/Validation/IntegratorWithReset", "CDL_Reals_Validation_IntegratorWithReset.txt", ["intDef.y", "intWitRes1.y", "intWitRes2.y"], 1],
  ];
  for (const [model, reference, signals, slack = 0] of cases) {
    assertAllMatch(compare({ model: `${OBC}/${model}`, reference, signals, dt: 0.005 }), slack);
  }
});

test("CDL Reals Sources Ramp matches the reference", () => {
  assertAllMatch(compare({
    model: `${OBC}/CDL/Reals/Sources/Validation/Ramp`,
    reference: "CDL_Reals_Sources_Validation_Ramp.txt",
    signals: ["ram.y"],
    dt: 0.01,
  }));
});

test("G36 TimeSuppression matches the references (Ramp startTime is a simulation time)", () => {
  for (const name of ["TimeSuppressionPositiveStartTime", "TimeSuppressionNegativeStartTime"]) {
    assertAllMatch(compare({
      model: `${OBC}/ASHRAE/G36/Generic/Validation/${name}`,
      reference: `Generic_Validation_${name}.txt`,
      signals: ["timSupCooReq.yAftSup", "timSupAla.yAftSup"],
    }));
  }
});