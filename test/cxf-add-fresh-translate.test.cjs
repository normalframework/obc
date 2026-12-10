/**
 * CXF / elementary Add cross-check for the Workbench lockstep samples.
 *
 * - deadband-lockstep.test.cjs loads committed out/ JS (not a CXF re-translate).
 * - Elementary Reals.Add is shipped from standard/ (copied into out/ by translate).
 * - Validation.Add.jsonld is translated here; we assert the generated wiring.
 * - Shared lockstep_add.cxf.jsonld bytes are pinned with pybog (LF sha256).
 */
const { test, before } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const OUT_ADD = path.join(
  ROOT,
  "out/Buildings/Controls/OBC/CDL/Reals/Add.js"
);
const VALIDATION_ADD_CXF = path.join(
  ROOT,
  "cxf/modelica-buildings/Buildings/Controls/OBC/CDL/Reals/Validation/Add.jsonld"
);
const FIXTURE_META = path.join(__dirname, "fixtures", "lockstep_add.fixture.json");
const FIXTURE_CXF = path.join(__dirname, "fixtures", "lockstep_add.cxf.jsonld");

let validationAddJs;

before(() => {
  assert.ok(fs.existsSync(OUT_ADD), `missing ${OUT_ADD}`);
  assert.ok(fs.existsSync(VALIDATION_ADD_CXF), `missing ${VALIDATION_ADD_CXF}`);

  const validationDir = fs.mkdtempSync(path.join(os.tmpdir(), "obc-val-add-"));
  const result = spawnSync(
    "npx",
    [
      "tsx",
      "src/index",
      "translate",
      "-i",
      VALIDATION_ADD_CXF,
      "-o",
      validationDir,
      "--translate-validation",
    ],
    { cwd: ROOT, encoding: "utf8", shell: true }
  );
  assert.equal(
    result.status,
    0,
    `translate failed: ${result.stderr || result.stdout}`
  );
  validationAddJs = path.join(validationDir, "Add.js");
  assert.ok(fs.existsSync(validationAddJs), `missing ${validationAddJs}`);
});

test("out/ elementary Add sums the Workbench samples", () => {
  // Relative require keeps CJS resolution (package.json has "type":"module").
  const addFactory = require("../out/Buildings/Controls/OBC/CDL/Reals/Add.js");
  const add = addFactory({});
  for (const [u1, u2, want] of [
    [1, 2, 3],
    [1, 4, 5],
    [-1, 4, 3],
  ]) {
    assert.equal(add({ u1, u2 }).y, want, `(${u1},${u2})`);
  }
});

test("out/ Add ignores constructor k1/k2 (plain sum only)", () => {
  const addFactory = require("../out/Buildings/Controls/OBC/CDL/Reals/Add.js");
  const add = addFactory({ k1: 2, k2: 3 });
  assert.equal(add({ u1: 1, u2: 2 }).y, 3);
});

test("fresh Validation.Add CXF translate wires add1 to ramp outputs", () => {
  const source = fs.readFileSync(validationAddJs, "utf8");
  assert.match(source, /add1Fn/);
  assert.match(source, /u1:\s*ramp1\.y/);
  assert.match(source, /u2:\s*ramp2\.y/);
  assert.match(source, /Validation\.Add/);
});

test("shared lockstep_add fixture meta matches peer sha256 (LF-normalized)", () => {
  const meta = JSON.parse(fs.readFileSync(FIXTURE_META, "utf8"));
  const text = fs.readFileSync(FIXTURE_CXF, "utf8").replace(/\r\n/g, "\n");
  const digest = crypto.createHash("sha256").update(text, "utf8").digest("hex");
  assert.equal(digest, meta.sha256, "pybog/obc lockstep_add CXF fixture drift");
  assert.deepEqual(meta.expected, [
    [1.0, 2.0, 3.0],
    [1.0, 4.0, 5.0],
    [-1.0, 4.0, 3.0],
  ]);
});
