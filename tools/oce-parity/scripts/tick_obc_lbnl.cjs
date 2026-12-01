#!/usr/bin/env node
// Closed-loop LBNL replay for OptimalStart / ChilledWaterPlantReset (obc translator).
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..", "..", "..");
const OUT = process.env.OBC_OUT || path.join(REPO, "out");
const REF = path.join(REPO, "test", "reference");

function readRef(name) {
  const o = {};
  for (const l of fs.readFileSync(path.join(REF, name), "utf8").split("\n")) {
    const m = l.match(/^([A-Za-z][\w.]*)=\[(.*)\]$/);
    if (m) o[m[1]] = m[2].split(",").map(Number);
  }
  return o;
}

function schedule(t) {
  const s = ((t % 86400) + 86400) % 86400;
  return { occupied: s >= 7 * 3600 && s < 19 * 3600, tNexOcc: s < 7 * 3600 ? 7 * 3600 - s : 7 * 3600 + 86400 - s };
}

function pulse(width, period, shift, t) {
  const t0 = ((shift % period) + period) % period;
  const s = (((t - t0) % period) + period) % period;
  return s < width * period;
}

function requests(t) {
  const TABLE = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  const s = ((t % 1800) + 1800) % 1800;
  return TABLE[Math.floor(s / 150)];
}

function freshTm() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(OUT)) delete require.cache[k];
  return require(path.join(OUT, "TimeManager.js"));
}

function osTrace(refName, pre, mode, cfg) {
  const ref = readRef(refName);
  const T0 = ref.time[0], T1 = ref.time[ref.time.length - 1], N = ref[`${pre}.tOpt`].length;
  const grid = Array.from({ length: N }, (_, i) => T0 + ((T1 - T0) * i) / (N - 1));
  const TM = freshTm();
  TM.reset(T0);
  const block = require(path.join(OUT, "Buildings/Controls/OBC/Utilities/OptimalStart.js"))({
    computeHeating: mode === "heat",
    computeCooling: mode === "cool",
  });
  let TRoo = cfg.TRoo0, I = 0, gi = 0;
  const rows = [];
  for (let t = T0; t <= T1 + 1e-6; t += 1) {
    const { occupied, tNexOcc } = schedule(t);
    const r = block({ tNexOcc, TZon: TRoo, TSetZonHea: 294.15, TSetZonCoo: 297.15 });
    while (gi < N && grid[gi] <= t + 1e-6) {
      rows.push([grid[gi], r.tOpt, r.optOn ? 1 : 0]);
      gi += 1;
    }
    const sp = cfg.setpoint(occupied, r.optOn);
    const TOut = cfg.TOut(t);
    for (let j = 0; j < 20; j += 1) {
      const e = cfg.sign * (sp - TRoo);
      const yUn = e + I / cfg.Ti;
      const y = Math.max(0, Math.min(1, yUn));
      I += 0.05 * (e + (y - yUn) / 0.9);
      TRoo += cfg.k * 0.05 * (cfg.UA * (TOut - TRoo) + cfg.Q * y);
    }
    TM.advance(1);
  }
  return { refName, N, rows, ref };
}

function chwTrace(refName, which) {
  const ref = readRef(refName);
  const col = which === "plaRes" ? "plaRes.yChiWatPlaRes" : "devRes.yChiWatPlaRes";
  const yref = ref[col];
  const N = yref.length;
  const grid = Array.from({ length: N }, (_, i) => (9000 * i) / (N - 1));
  const TM = freshTm();
  TM.reset(0);
  const make = require(path.join(OUT, "Buildings/Controls/OBC/ASHRAE/G36/Plants/Chillers/SetPoints/ChilledWaterPlantReset.js"));
  const plaRes = make({});
  const devRes = make({});
  const booPul = (t) => pulse(0.3, 9500, -2000, t);
  const booPul1 = (t) => pulse(0.5, 3600, 0, t);
  const booPul2 = (t) => pulse(0.4, 4800, 0, t);
  const rows = [];
  let gi = 0;
  for (let t = 0; t <= 9000; t += 1) {
    const off = booPul(t);
    const p = plaRes({ uChiWatPum: [true, false], TChiWatSupResReq: requests(t), chaPro: booPul1(t) });
    const d = devRes({
      uChiWatPum: [!off, !off],
      TChiWatSupResReq: off ? 0 : requests(t),
      chaPro: !off ? booPul2(t) : false,
    });
    const y = which === "plaRes" ? p.yChiWatPlaRes : d.yChiWatPlaRes;
    while (gi < N && grid[gi] <= t) {
      rows.push([grid[gi], y]);
      gi += 1;
    }
    TM.advance(1);
  }
  return { refName, which, N, rows, yref };
}

const cmd = process.argv[2];
let trace;
if (cmd === "os-heat") {
  trace = osTrace("Utilities_Validation_OptimalStartHeating.txt", "optStaHea", "heat", {
    TRoo0: 294.15, k: 0.000005, UA: 10, Q: 500, Ti: 1.5, sign: 1,
    TOut: (t) => 283.15 + 10 * Math.sin((2 * Math.PI * (t + 172800)) / 86400 + Math.PI),
    setpoint: (occ, on) => (occ ? 294.15 : 288.15) + (on ? 6 : 0),
  });
} else if (cmd === "os-cool-pos") {
  trace = osTrace("Utilities_Validation_OptimalStartCoolingPositiveStartTime.txt", "optStaCoo", "cool", {
    TRoo0: 297.15, k: 0.0000005, UA: 100, Q: -2000, Ti: 1, sign: -1,
    TOut: (t) => 301.15 + 5 * Math.sin((2 * Math.PI * t) / 86400),
    setpoint: (occ, on) => (occ ? 297.15 : 303.15) + (on ? -6 : 0),
  });
} else if (cmd === "os-cool-neg") {
  trace = osTrace("Utilities_Validation_OptimalStartCoolingNegativeStartTime.txt", "optStaCoo", "cool", {
    TRoo0: 297.15, k: 0.0000005, UA: 100, Q: -2000, Ti: 1, sign: -1,
    TOut: (t) => 301.15 + 5 * Math.sin((2 * Math.PI * (t + 691200)) / 86400),
    setpoint: (occ, on) => (occ ? 297.15 : 303.15) + (on ? -6 : 0),
  });
} else if (cmd === "chw-plaRes" || cmd === "chw-devRes") {
  trace = chwTrace("Buildings_Controls_OBC_ASHRAE_G36_Plants_Chillers_SetPoints_Validation_ChilledWaterPlantReset.txt", cmd === "chw-plaRes" ? "plaRes" : "devRes");
} else {
  console.error("usage: tick_obc_lbnl os-heat|os-cool-pos|os-cool-neg|chw-plaRes|chw-devRes");
  process.exit(2);
}

const out = {
  engine: "obc",
  mode: cmd,
  columns: trace.rows[0].length === 3 ? ["time", "tOpt", "optOn"] : ["time", "yChiWatPlaRes"],
  n: trace.rows.length,
  rows: trace.rows,
};
console.log(JSON.stringify(out, null, 2));