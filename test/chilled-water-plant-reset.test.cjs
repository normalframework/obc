// Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset, translated from modelica-json 3.x
// CXF, driven with the inputs of its LBNL validation model and compared with the Dymola reference results.
// Checks vectors of component instances (not1[nPum] in the block): a vector instance translated as one scalar
// instance gives !array === false, so the plant never looks "off" and devRes would not reset to 0.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", process.env.OBC_OUT || "out");
const REF = path.join(__dirname, "reference");
const BLOCK = "Buildings/Controls/OBC/ASHRAE/G36/Plants/Chillers/SetPoints/ChilledWaterPlantReset.js";

function readRef(name) {
  const o = {};
  for (const l of fs.readFileSync(path.join(REF, name), "utf8").split(/\r?\n/)) {
    const m = l.match(/^([A-Za-z][\w.[\]]*)=\[(.*)\]$/);
    if (m) o[m[1]] = m[2].split(",").map(Number);
  }
  return o;
}

// CDL Pulse (width, period, shift), as initialised in Buildings.Controls.OBC.CDL.Logical.Sources.Pulse.
function pulse(width, period, shift = 0) {
  const t0 = ((shift % period) + period) % period;
  return (t) => {
    const s = (((t - t0) % period) + period) % period;
    return s < width * period;
  };
}
// TimeTable with constant segments, periodic: 0,1,..,6,..,1 at 150 s steps, period 1800 s.
const table = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
const requests = (t) => table[Math.floor((((t % 1800) + 1800) % 1800) / 150)];

test("ChilledWaterPlantReset matches the LBNL reference (plaRes, devRes)", () => {
  for (const k of Object.keys(require.cache)) if (k.startsWith(OUT)) delete require.cache[k];
  const TM = require(path.join(OUT, "TimeManager.js"));
  TM.reset(0);
  const make = require(path.join(OUT, BLOCK));
  const plaRes = make({});
  const devRes = make({});
  const booPul = pulse(0.3, 9500, -2000);
  const booPul1 = pulse(0.5, 3600);
  const booPul2 = pulse(0.4, 4800);
  const ref = readRef("Buildings_Controls_OBC_ASHRAE_G36_Plants_Chillers_SetPoints_Validation_ChilledWaterPlantReset.txt");
  const N = ref["plaRes.yChiWatPlaRes"].length;
  const grid = Array.from({ length: N }, (_, i) => (9000 * i) / (N - 1));
  const rows = [];
  let gi = 0;
  let prev = null;
  for (let t = 0; t <= 9000; t += 1) {
    const off = booPul(t);
    const p = plaRes({ uChiWatPum: [true, false], TChiWatSupResReq: requests(t), chaPro: booPul1(t) });
    const d = devRes({ uChiWatPum: [!off, !off], TChiWatSupResReq: off ? 0 : requests(t), chaPro: !off ? booPul2(t) : false });
    while (gi < N && grid[gi] <= t) { rows.push([grid[gi], p.yChiWatPlaRes, d.yChiWatPlaRes, prev]); gi += 1; }
    prev = [p.yChiWatPlaRes, d.yChiWatPlaRes];
    TM.advance(1);
  }
  const near = (a, b) => Math.abs(a - b) < 1e-3;
  // At an event instant (T&R sample, hold or pulse edge on the 1 s grid) Dymola reports the value just before or after it.
  const close = (a, b, before) => near(a, b) || (before != null && near(before, b));
  const pla = rows.filter(([, p, , b], i) => close(p, ref["plaRes.yChiWatPlaRes"][i], b && b[0])).length;
  const dev = rows.filter(([, , d, b], i) => close(d, ref["devRes.yChiWatPlaRes"][i], b && b[1])).length;
  console.log(`plaRes ${pla}/${N}, devRes ${dev}/${N}`);
  if (process.env.OBC_DEBUG) rows.forEach(([t, p, d, b], i) => { if (!close(p, ref["plaRes.yChiWatPlaRes"][i], b && b[0]) || !close(d, ref["devRes.yChiWatPlaRes"][i], b && b[1])) console.log(t, p, ref["plaRes.yChiWatPlaRes"][i], d, ref["devRes.yChiWatPlaRes"][i]); });
  assert.equal(pla, N, `plaRes ${pla}/${N}`);
  assert.equal(dev, N, `devRes ${dev}/${N}`);
  assert.ok(rows.some(([, , d]) => d === 0), "devRes resets to 0 while the plant is off");
});

test("ChilledWaterSupply matches the LBNL reference (dpChiWatSet[1], TChiWatSupSet)", () => {
  for (const k of Object.keys(require.cache)) if (k.startsWith(OUT)) delete require.cache[k];
  const TM = require(path.join(OUT, "TimeManager.js"));
  TM.reset(0);
  // Checks the vector element connection connect(halRes[1].y, chiWatTem.x1) and the vector Line/Constant instances.
  const set = require(path.join(OUT, "Buildings/Controls/OBC/ASHRAE/G36/Plants/Chillers/SetPoints/ChilledWaterSupply.js"))({
    dpChiWatMin: [60], dpChiWatMax: [150], TChiWatSupMin: 280.15, TPlaChiWatSupMax: 291.15,
  });
  const ref = readRef("Buildings_Controls_OBC_ASHRAE_G36_Plants_Chillers_SetPoints_Validation_ChilledWaterSupply.txt");
  const N = ref["chiWatSupSet.TChiWatSupSet"].length;
  let dp = 0, tem = 0;
  for (let i = 0; i < N; i += 1) {
    const r = set({ uChiWatPlaRes: (3600 * i) / (N - 1) / 3600 });
    if (Math.abs(r.dpChiWatSet[0] - ref["chiWatSupSet.dpChiWatSet[1]"][i]) < 1e-3) dp += 1;
    if (Math.abs(r.TChiWatSupSet - ref["chiWatSupSet.TChiWatSupSet"][i]) < 1e-3) tem += 1;
  }
  console.log(`dpChiWatSet ${dp}/${N}, TChiWatSupSet ${tem}/${N}`);
  assert.equal(dp, N);
  assert.equal(tem, N);
});
