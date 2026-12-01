
// http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation
const triggeredmovingmean_c3c5d0ea = require("../../CDL/Discrete/TriggeredMovingMean");
const triggeredsampler_3247bbb1 = require("../../CDL/Discrete/TriggeredSampler");
const and_f2b4cf1d = require("../../CDL/Logical/And");
const edge_63e6c137 = require("../../CDL/Logical/Edge");
const fallingedge_8a05402a = require("../../CDL/Logical/FallingEdge");
const latch_1952de0a = require("../../CDL/Logical/Latch");
const not_f2b50019 = require("../../CDL/Logical/Not");
const pre_f2b507e9 = require("../../CDL/Logical/Pre");
const sampletrigger_8f6c989e = require("../../CDL/Logical/Sources/SampleTrigger");
const timer_19c7230b = require("../../CDL/Logical/Timer");
const truefalsehold_04e8385a = require("../../CDL/Logical/TrueFalseHold");
const divide_777f36a7 = require("../../CDL/Reals/Divide");
const greaterthreshold_7c60ca3f = require("../../CDL/Reals/GreaterThreshold");
const hysteresis_c86ef565 = require("../../CDL/Reals/Hysteresis");
const max_5345c9f6 = require("../../CDL/Reals/Max");
const min_5345cae4 = require("../../CDL/Reals/Min");
const constant_d2aca5e8 = require("../../CDL/Reals/Sources/Constant");
const subtract_040901c2 = require("../../CDL/Reals/Subtract");
const switch_91d77162 = require("../../CDL/Reals/Switch");

module.exports = (
  {
		nDay,
		thrOptOn,
		tOptMax,
		uHigh,
		uLow,
    } = {}
) => {
  const temSloDef = 1/3600;
  const tReaMin = 120;
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.dTCalOn
  const dTCalOnFn = triggeredsampler_3247bbb1({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.reqStaUp
  const reqStaUpFn = greaterthreshold_7c60ca3f({ h: 0, t: 0 });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.con
  const conFn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.dTUse
  const dTUseFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.samTri
  const samTriFn = sampletrigger_8f6c989e({ period: 86400, shift: 0 });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.triAve
  const triAveFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.dTHVACOn
  const dTHVACOnFn = triggeredsampler_3247bbb1({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.hys
  const hysFn = hysteresis_c86ef565({ uHigh: uHigh, uLow: uLow });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.not1
  const not1Fn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.lat
  const latFn = latch_1952de0a({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.falEdg
  const falEdgFn = fallingedge_8a05402a({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.truHol
  const truHolFn = truefalsehold_04e8385a({ falseHoldDuration: 0, trueHoldDuration: tOptMax +11*3600 });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.tim
  const timFn = timer_19c7230b({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.triSam
  const triSamFn = triggeredsampler_3247bbb1({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.edg
  const edgFn = edge_63e6c137({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.triSam1
  const triSam1Fn = triggeredsampler_3247bbb1({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.sub1
  const sub1Fn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.timReaMin
  const timReaMinFn = constant_d2aca5e8({ k: tReaMin });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.timRea
  const timReaFn = max_5345c9f6({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.temSlo
  const temSloFn = divide_777f36a7({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.samTemSloAve
  const samTemSloAveFn = triggeredmovingmean_c3c5d0ea({ n: nDay });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.defTemSlo
  const defTemSloFn = constant_d2aca5e8({ k: temSloDef });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.temSloAve
  const temSloAveFn = max_5345c9f6({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.tOptCal
  const tOptCalFn = divide_777f36a7({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.samTimOpt
  const samTimOptFn = triggeredsampler_3247bbb1({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.maxStaTim
  const maxStaTimFn = constant_d2aca5e8({ k: tOptMax });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.min
  const minFn = min_5345cae4({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.greThr
  const greThrFn = greaterthreshold_7c60ca3f({ t: thrOptOn });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.sub2
  const sub2Fn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.hysOpt
  const hysOptFn = hysteresis_c86ef565({ pre_y_start: false, uHigh: 0, uLow: -60 });
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.and2
  const and2Fn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.Utilities.BaseClasses.OptimalStartCalculation.pre
  const preFn = pre_f2b507e9({});

  return (
    { staCal, TDif, tNexOcc }
  ) => {
    const preHeld = preFn.peek();
    const dTCalOn = dTCalOnFn({ trigger: staCal, u: TDif });
    const reqStaUp = reqStaUpFn({ u: dTCalOn.y });
    const con = conFn({});
    const dTUse = dTUseFn({ u1: dTCalOn.y, u2: reqStaUp.y, u3: con.y });
    const samTri = samTriFn({});
    const triAve = triAveFn({ u1: reqStaUp.y, u2: samTri.y });
    const dTHVACOn = dTHVACOnFn({ u: TDif, trigger: preHeld.y });
    const hys = hysFn({ u: TDif });
    const not1 = not1Fn({ u: hys.y });
    const lat = latFn({ clr: not1.y, u: preHeld.y });
    const falEdg = falEdgFn({ u: lat.y });
    const truHol = truHolFn({ u: staCal });
    const tim = timFn({ u: truHol.y });
    const triSam = triSamFn({ trigger: falEdg.y, u: tim.y });
    const edg = edgFn({ u: lat.y });
    const triSam1 = triSam1Fn({ trigger: edg.y, u: tim.y });
    const sub1 = sub1Fn({ u1: triSam.y, u2: triSam1.y });
    const timReaMin = timReaMinFn({});
    const timRea = timReaFn({ u1: sub1.y, u2: timReaMin.y });
    const temSlo = temSloFn({ u1: dTHVACOn.y, u2: timRea.y });
    const samTemSloAve = samTemSloAveFn({ trigger: triAve.y, u: temSlo.y });
    const defTemSlo = defTemSloFn({});
    const temSloAve = temSloAveFn({ u1: samTemSloAve.y, u2: defTemSlo.y });
    const tOptCal = tOptCalFn({ u1: dTUse.y, u2: temSloAve.y });
    const samTimOpt = samTimOptFn({ trigger: staCal, u: tOptCal.y });
    const maxStaTim = maxStaTimFn({});
    const min = minFn({ u1: samTimOpt.y, u2: maxStaTim.y });
    const greThr = greThrFn({ u: min.y });
    const sub2 = sub2Fn({ u1: min.y, u2: tNexOcc });
    const hysOpt = hysOptFn({ u: sub2.y });
    const and2 = and2Fn({ u1: greThr.y, u2: hysOpt.y });
    const pre = preFn({ u: and2.y });

    return { optOn: pre.y, tOpt: min.y };
  }
}
