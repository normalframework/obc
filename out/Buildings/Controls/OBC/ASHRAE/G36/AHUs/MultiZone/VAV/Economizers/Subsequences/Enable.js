
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable
const equal_2c2e9230 = require("../../../../../../../CDL/Integers/Equal");
const constant_01efacbe = require("../../../../../../../CDL/Integers/Sources/Constant");
const and_f2b4cf1d = require("../../../../../../../CDL/Logical/And");
const not_f2b50019 = require("../../../../../../../CDL/Logical/Not");
const or_de89f7dd = require("../../../../../../../CDL/Logical/Or");
const constant_655d39b4 = require("../../../../../../../CDL/Logical/Sources/Constant");
const truedelay_17dc655b = require("../../../../../../../CDL/Logical/TrueDelay");
const truefalsehold_04e8385a = require("../../../../../../../CDL/Logical/TrueFalseHold");
const hysteresis_c86ef565 = require("../../../../../../../CDL/Reals/Hysteresis");
const subtract_040901c2 = require("../../../../../../../CDL/Reals/Subtract");
const switch_91d77162 = require("../../../../../../../CDL/Reals/Switch");

module.exports = (
  {
		disDel = 15,
		delEntHis = 1000,
		hOutHigLimCutHig = 0,
		hOutHigLimCutLow = hOutHigLimCutHig -delEntHis,
		retDamFulOpeTim = 180,
		delTOutHis = 1,
		TOutHigLimCutHig = 0,
		TOutHigLimCutLow = TOutHigLimCutHig -delTOutHis,
		use_enthalpy = true,
    } = {}
) => {
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.sub1
  const sub1Fn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.hysOutTem
  const hysOutTemFn = hysteresis_c86ef565({ uHigh: TOutHigLimCutHig, uLow: TOutHigLimCutLow });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.entSubst1
  const entSubst1Fn = constant_655d39b4({ k: false });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.sub2
  const sub2Fn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.hysOutEnt
  const hysOutEntFn = hysteresis_c86ef565({ uHigh: hOutHigLimCutHig, uLow: hOutHigLimCutLow });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.or2
  const or2Fn = or_de89f7dd({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.truFalHol
  const truFalHolFn = truefalsehold_04e8385a({ trueHoldDuration: 600 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.and1
  const and1Fn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.conInt
  const conIntFn = constant_01efacbe({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.intEqu
  const intEquFn = equal_2c2e9230({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.andEnaDis
  const andEnaDisFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.not2
  const not2Fn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.delOutDamOsc
  const delOutDamOscFn = truedelay_17dc655b({ delayTime: disDel });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.and3
  const and3Fn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.outDamSwitch
  const outDamSwitchFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.delRetDam
  const delRetDamFn = truedelay_17dc655b({ delayTime: retDamFulOpeTim });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.not1
  const not1Fn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.and2
  const and2Fn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.maxRetDamSwitch
  const maxRetDamSwitchFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.retDamSwitch
  const retDamSwitchFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Enable.minRetDamSwitch
  const minRetDamSwitchFn = switch_91d77162({});

  return (
    { u1SupFan, uFreProSta, uRetDamPhy_max, uRetDam_max, uOutDam_min, uOutDam_max, uRetDam_min, TOut, TOutCut, hOut, hOutCut }
  ) => {
    const sub1 = sub1Fn({ u1: TOut, u2: TOutCut });
    const hysOutTem = hysOutTemFn({ u: sub1.y });
    const entSubst1 = entSubst1Fn({});
    const sub2 = sub2Fn({ u1: hOut, u2: hOutCut });
    const hysOutEnt = hysOutEntFn({ u: sub2.y });
    const or2 = or2Fn({ u1: hysOutTem.y, u2: (! use_enthalpy) ? entSubst1.y : (use_enthalpy) ? hysOutEnt.y : undefined });
    const truFalHol = truFalHolFn({ u: or2.y });
    const and1 = and1Fn({ u1: truFalHol.y, u2: u1SupFan });
    const conInt = conIntFn({});
    const intEqu = intEquFn({ u1: uFreProSta, u2: conInt.y });
    const andEnaDis = andEnaDisFn({ u1: and1.y, u2: intEqu.y });
    const not2 = not2Fn({ u: andEnaDis.y });
    const delOutDamOsc = delOutDamOscFn({ u: not2.y });
    const and3 = and3Fn({ u1: not2.y, u2: delOutDamOsc.y });
    const outDamSwitch = outDamSwitchFn({ u1: uOutDam_min, u2: and3.y, u3: uOutDam_max });
    const delRetDam = delRetDamFn({ u: not2.y });
    const not1 = not1Fn({ u: delRetDam.y });
    const and2 = and2Fn({ u1: not2.y, u2: not1.y });
    const maxRetDamSwitch = maxRetDamSwitchFn({ u1: uRetDamPhy_max, u2: and2.y, u3: uRetDam_max });
    const retDamSwitch = retDamSwitchFn({ u1: uRetDam_max, u2: not2.y, u3: uRetDam_min });
    const minRetDamSwitch = minRetDamSwitchFn({ u1: uRetDamPhy_max, u2: and2.y, u3: retDamSwitch.y });

    return { yOutDam_max: outDamSwitch.y, yRetDam_max: maxRetDamSwitch.y, yRetDam_min: minRetDamSwitch.y };
  }
}
