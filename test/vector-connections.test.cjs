// Connections to single elements of a vector input (connect(a.y, b.u[2])), a source wired to two ports of one block
// or to two outputs, held/delayed reads merged with conditional alternatives, and CDL elementary blocks fixed with
// them. Checked against LBNL Modelica Buildings v11.0.0 Dymola reference results (test/reference/).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { compare } = require("./reference.cjs");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "out");
const OBC = "Buildings/Controls/OBC";

function assertAllMatch(report, slack = 0) {
  for (const [signal, r] of Object.entries(report)) {
    assert.ok(r.matched >= r.points - slack, `${signal}: ${r.matched}/${r.points}, first mismatch ${JSON.stringify(r.firstMismatch)}`);
  }
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".js") ? [path.join(dir, e.name)] : []);
}

test("vector input elements are connected and ordered after their sources", () => {
  const code = fs.readFileSync(path.join(OUT, OBC, "CDL/Reals/Validation/MultiSum.js"), "utf8");
  assert.match(code, /mulSum_2Fn\(\{ u: \[ramp1\.y, ramp2\.y\] \}\)/);
  // ramp5 feeds u[2] and u[3] of the same block: both connections are kept.
  assert.match(code, /mulSum_3Fn\(\{ u: \[ramp4\.y, ramp5\.y, ramp5\.y\] \}\)/);
  assert.ok(code.indexOf("const ramp5 =") < code.indexOf("const mulSum_3 ="));
});

test("no generated block call or output object repeats a key", () => {
  const offenders = [];
  for (const file of walk(OUT)) {
    for (const m of fs.readFileSync(file, "utf8").matchAll(/(?:Fn\(|return )\{ ([^{}]*) \}/g)) {
      const keys = m[1].split(/,\s*(?![^\[]*\])/).map((kv) => kv.split(":")[0].trim()).filter(Boolean);
      const dup = keys.find((k, i) => keys.indexOf(k) !== i);
      if (dup) offenders.push(`${path.relative(OUT, file)}: ${dup}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("a source wired to two outputs keeps both (ActiveAirFlow, economizer controller)", () => {
  const act = fs.readFileSync(path.join(OUT, OBC, "ASHRAE/G36/TerminalUnits/CoolingOnly/Subsequences/ActiveAirFlow.js"), "utf8");
  assert.match(act, /return \{[^}]*VActHeaMax_flow: actMin\.y[^}]*VActMin_flow: actMin\.y/);
  const eco = fs.readFileSync(path.join(OUT, OBC, "ASHRAE/G36/AHUs/MultiZone/VAV/Economizers/Controller.js"), "utf8");
  assert.match(eco, /y1MinOutDam: sepDp\.y1MinOutDam/);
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

test("G36 ReturnFanDirectPressure and ReliefFan validation signals match references", () => {
  const cases = [
    ["ASHRAE/G36/AHUs/MultiZone/VAV/SetPoints/Validation/ReturnFanDirectPressure", "Buildings_Controls_OBC_ASHRAE_G36_AHUs_MultiZone_VAV_SetPoints_Validation_ReturnFanDirectPressure.txt", ["retFanPre1.dpDisSet"]],
    ["ASHRAE/G36/AHUs/MultiZone/VAV/SetPoints/Validation/ReliefFan", "Buildings_Controls_OBC_ASHRAE_G36_AHUs_MultiZone_VAV_SetPoints_Validation_ReliefFan.txt", ["relFanCon.y1RelDam", "relFanCon.yDpBui"]],
    ["ASHRAE/G36/AHUs/SingleZone/VAV/SetPoints/Validation/ReliefFan", "Buildings_Controls_OBC_ASHRAE_G36_AHUs_SingleZone_VAV_SetPoints_Validation_ReliefFan.txt", ["relFanCon.yDam", "relFanCon.yDpBui"]],
  ];
  for (const [model, reference, signals] of cases) {
    assertAllMatch(compare({ model: `${OBC}/${model}`, reference, signals, dt: 1 }));
  }
});

test("MZ economizer Controller_Disable is not regressed by the one-step-delay loop closing", () => {
  assertAllMatch(compare({
    model: `${OBC}/ASHRAE/G36/AHUs/MultiZone/VAV/Economizers/Validation/Controller_Disable`,
    reference: "AHUs_MultiZone_VAV_Economizers_Validation_Controller_Disable.txt",
    signals: ["eco.yOutDam", "eco.yRetDam", "eco1.yOutDam", "eco1.yRetDam"],
    dt: 1,
  }), 3);
});

const TSX = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const parseHelper = (...args) =>
  execFileSync(process.execPath, [TSX, path.join(ROOT, "scripts", "parse-helpers-check.mjs"), ...args], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();

test("Modelica not a == b conditions become !(a == b) in JavaScript", () => {
  assert.match(parseHelper("condition"), /!\(freSta == 2\s*\)/);
});

test("numeric-only parameter modifiers pass through as JavaScript expressions", () => {
  const js = parseHelper("numeric").split("\n").map((line) => line.trim());
  assert.deepEqual(js, ["11*3600", "1/3600", "2.5e-3"]);
});

test("array-sized blocks apply vectorElement per instance for array modifiers", () => {
  const code = fs.readFileSync(
    path.join(OUT, OBC, "ASHRAE/G36/Plants/Chillers/SetPoints/ChilledWaterPlantReset.js"),
    "utf8",
  );
  assert.match(code, /const not1Fn = vectorBlock\(nPum, \(i\) =>/);
  assert.match(code, /vectorElement\(inputs\[k\], i, n\)/);
});

test("string parameters with Modelica-escaped quotes become valid JS string literals", () => {
  const js = execFileSync(process.execPath, [
    path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs"), "-e",
    `import { buildParameterExpression } from "./src/parser"; console.log(buildParameterExpression(${JSON.stringify(
      '"Trim amount \\"triAmo\\" and respond amount \\"resAmo\\" must have opposite signs."')}, []));`,
  ], { cwd: ROOT, encoding: "utf8" }).trim();
  assert.equal(eval(js), 'Trim amount "triAmo" and respond amount "resAmo" must have opposite signs.');
});