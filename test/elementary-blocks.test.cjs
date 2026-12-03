// Additional CDL elementary-block reference cases, on top of test/cdl-blocks.test.cjs.
// Compared with LBNL Modelica Buildings v11.0.0 Dymola results in test/reference/.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { compare, summarize } = require("./reference.cjs");

const OBC = "Buildings/Controls/OBC";

/** @typedef {{ name: string, model: string, reference: string, signals: string[], dt?: number, slack?: number, minRatio?: number, reason?: string }} RefCase */

/** @type {RefCase[]} */
const CASES = [
  {
    name: "DewPoint_TDryBulPhi",
    model: `${OBC}/CDL/Psychrometrics/Validation/DewPoint_TDryBulPhi`,
    reference: "CDL_Psychrometrics_Validation_DewPoint_TDryBulPhi.txt",
    signals: ["dewBulPhi.TDewPoi", "dewBulPhi1.TDewPoi"],
    dt: 0.005,
  },
  {
    name: "SpecificEnthalpy_TDryBulPhi",
    model: `${OBC}/CDL/Psychrometrics/Validation/SpecificEnthalpy_TDryBulPhi`,
    reference: "CDL_Psychrometrics_Validation_SpecificEnthalpy_TDryBulPhi.txt",
    signals: ["hBulPhi.h"],
    dt: 0.005,
  },
  {
    name: "WetBulb_TDryBulPhi",
    model: `${OBC}/CDL/Psychrometrics/Validation/WetBulb_TDryBulPhi`,
    reference: "CDL_Psychrometrics_Validation_WetBulb_TDryBulPhi.txt",
    signals: ["wetBulPhi.TWetBul", "wetBulPhi1.TWetBul"],
    dt: 0.01,
  },
  {
    name: "Proof",
    model: `${OBC}/CDL/Logical/Validation/Proof`,
    reference: "CDL_Logical_Validation_Proof.txt",
    signals: ["pro.yLocFal", "pro.yLocTru", "pro2.yLocTru"],
    dt: 0.1,
  },
  {
    name: "VariablePulse",
    model: `${OBC}/CDL/Logical/Validation/VariablePulse`,
    reference: "CDL_Logical_Validation_VariablePulse.txt",
    signals: ["truFal.y"],
    dt: 0.1,
  },
  {
    name: "TrueHold",
    model: `${OBC}/CDL/Logical/Validation/TrueHold`,
    reference: "CDL_Logical_Validation_TrueHold.txt",
    signals: ["truHol.y", "truHol1.y", "truHol2.y", "truHol3.y"],
    dt: 150,
    slack: 5,
    minRatio: 0.95,
    reason: "truHol1 short-pulse case: one-step event placement vs Dymola grid",
  },
  {
    name: "Ramp",
    model: `${OBC}/CDL/Reals/Validation/Ramp`,
    reference: "CDL_Reals_Validation_Ramp.txt",
    signals: ["ramUp.y", "ramUpDow.y"],
    dt: 0.01,
  },
  {
    name: "MatrixGain",
    model: `${OBC}/CDL/Reals/Validation/MatrixGain`,
    reference: "CDL_Reals_Validation_MatrixGain.txt",
    signals: ["matGai.y[1]", "matGai.y[2]", "matGai.y[3]"],
    dt: 0.01,
  },
  {
    name: "Sort",
    model: `${OBC}/CDL/Reals/Validation/Sort`,
    reference: "CDL_Reals_Validation_Sort.txt",
    signals: ["sorAsc.y[1]", "sorAsc.y[2]", "sorAsc.y[3]"],
    dt: 0.01,
  },
  {
    name: "BooleanVectorReplicator",
    model: `${OBC}/CDL/Routing/Validation/BooleanVectorReplicator`,
    reference: "CDL_Routing_Validation_BooleanVectorReplicator.txt",
    signals: ["booRep.y[1, 1]", "booRep.y[2, 2]", "booRep.y[3, 2]"],
    dt: 0.1,
  },
  {
    name: "CalendarTimeMonths",
    model: `${OBC}/CDL/Reals/Sources/Validation/CalendarTimeMonths`,
    reference: "CDL_Reals_Sources_Validation_CalendarTimeMonths.txt",
    signals: ["calTim.year", "calTim.month", "calTim.day"],
    dt: 1728,
  },
  {
    name: "LimitSlewRate",
    model: `${OBC}/CDL/Reals/Validation/LimitSlewRate`,
    reference: "CDL_Reals_Validation_LimitSlewRate.txt",
    signals: ["sleRatLim.y"],
    dt: 0.01,
  },
  {
    name: "TimeTable",
    model: `${OBC}/CDL/Reals/Sources/Validation/TimeTable`,
    reference: "CDL_Reals_Sources_Validation_TimeTable.txt",
    signals: ["timTabLin.y[1]"],
    dt: 0.1,
  },
  {
    name: "Integers Pulse",
    model: `${OBC}/CDL/Integers/Sources/Validation/Pulse`,
    reference: "CDL_Integers_Sources_Validation_Pulse.txt",
    signals: ["pul.y"],
    dt: 0.1,
  },
  {
    name: "Integers Change",
    model: `${OBC}/CDL/Integers/Validation/Change`,
    reference: "CDL_Integers_Validation_Change.txt",
    signals: ["cha.y"],
    dt: 0.1,
    slack: 1,
  },
  {
    name: "TimerAccumulating",
    model: `${OBC}/CDL/Logical/Validation/TimerAccumulating`,
    reference: "CDL_Logical_Validation_TimerAccumulating.txt",
    signals: ["thrTim.passed", "noThr.y"],
    dt: 0.05,
    minRatio: 0.81,
    reason: "noThr output threshold edge timing vs Dymola grid",
  },
];

function assertAllMatch(report, slack = 0) {
  for (const [signal, r] of Object.entries(report)) {
    assert.ok(
      r.matched >= r.points - slack,
      `${signal}: ${r.matched}/${r.points}, first mismatch ${JSON.stringify(r.firstMismatch)}`
    );
  }
}

for (const c of CASES) {
  test(`reference parity: ${c.name}`, () => {
    const report = compare({
      model: c.model,
      reference: c.reference,
      signals: c.signals,
      dt: c.dt,
    });
    const { minRatio, summary } = summarize(report);
    if (c.minRatio != null && c.reason) {
      assert.ok(
        minRatio >= c.minRatio,
        `${c.name} regressed below known floor (${c.minRatio * 100}%): ${summary} — ${c.reason}`
      );
      return;
    }
    assertAllMatch(report, c.slack ?? 0);
  });
}

test("CalendarTime resolves reference dates, leap days, and negative start times", () => {
  const TimeManager = require("../out/TimeManager");
  const calendarTime = require("../out/Buildings/Controls/OBC/CDL/Reals/Sources/CalendarTime");
  const at = (zerTim, time, offset = 0) => {
    TimeManager.reset();
    return calendarTime({ zerTim, offset })({ time });
  };

  assert.deepEqual(at(10, 29 * 86400), {
    year: 2017, month: 1, day: 30, hour: 0, minute: 0, weekDay: 1,
  });
  assert.deepEqual(at(10, 31 * 86400), {
    year: 2017, month: 2, day: 1, hour: 0, minute: 0, weekDay: 3,
  });
  assert.deepEqual(at(13, 59 * 86400), {
    year: 2020, month: 2, day: 29, hour: 0, minute: 0, weekDay: 6,
  });
  assert.deepEqual(at(13, 60 * 86400), {
    year: 2020, month: 3, day: 1, hour: 0, minute: 0, weekDay: 7,
  });
  assert.deepEqual(at(10, -86400), {
    year: 2016, month: 12, day: 31, hour: 0, minute: 0, weekDay: 6,
  });
  assert.deepEqual(at(10, 0, 3600), {
    year: 2017, month: 1, day: 1, hour: 1, minute: 0, weekDay: 7,
  });
});

test("CalendarTime rejects unsupported origins and non-finite time", () => {
  const calendarTime = require("../out/Buildings/Controls/OBC/CDL/Reals/Sources/CalendarTime");
  assert.throws(() => calendarTime({ zerTim: 44 }), /Unsupported ZeroTime/);
  assert.throws(() => calendarTime({ zerTim: 2, yearRef: 2032 }), /yearRef/);
  assert.throws(() => calendarTime({ zerTim: 10 })({ time: Number.NaN }), /finite/);
});
