
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS
const equal_2c2e9230 = require("../../../../../../../../CDL/Integers/Equal");
const constant_01efacbe = require("../../../../../../../../CDL/Integers/Sources/Constant");
const and_f2b4cf1d = require("../../../../../../../../CDL/Logical/And");
const latch_1952de0a = require("../../../../../../../../CDL/Logical/Latch");
const not_f2b50019 = require("../../../../../../../../CDL/Logical/Not");
const or_de89f7dd = require("../../../../../../../../CDL/Logical/Or");
const greater_2582f78c = require("../../../../../../../../CDL/Reals/Greater");
const greaterthreshold_7c60ca3f = require("../../../../../../../../CDL/Reals/GreaterThreshold");
const less_15730f47 = require("../../../../../../../../CDL/Reals/Less");
const line_15731da2 = require("../../../../../../../../CDL/Reals/Line");
const multiplybyparameter_8938fce0 = require("../../../../../../../../CDL/Reals/MultiplyByParameter");
const pidwithreset_2293668c = require("../../../../../../../../CDL/Reals/PIDWithReset");
const constant_d2aca5e8 = require("../../../../../../../../CDL/Reals/Sources/Constant");
const switch_91d77162 = require("../../../../../../../../CDL/Reals/Switch");

module.exports = (
  {
		kMinOA = 1,
		minOAConTyp = 1,
		minOutDamPhy_max = 1,
		minOutDamPhy_min = 0,
		minSpe,
		outDamPhy_max = 1,
		outDamPhy_min = 0,
		retDamPhy_max = 1,
		retDamPhy_min = 0,
		TdMinOA = 0.1,
		TiMinOA = 0.5,
    } = {}
) => {
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.conInt1
  const conInt1Fn = constant_01efacbe({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.intEqu
  const intEquFn = equal_2c2e9230({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.enaMinCon
  const enaMinConFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.minOutDamPhyPosMinSig
  const minOutDamPhyPosMinSigFn = constant_d2aca5e8({ k: minOutDamPhy_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.minOutDamPhyPosMaxSig
  const minOutDamPhyPosMaxSigFn = constant_d2aca5e8({ k: minOutDamPhy_max });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.conMinOA
  const conMinOAFn = pidwithreset_2293668c({ controllerType: minOAConTyp, k: kMinOA, Td: TdMinOA, Ti: TiMinOA, yMax: minOutDamPhy_max, yMin: minOutDamPhy_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.zer
  const zerFn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.con
  const conFn = constant_d2aca5e8({ k: 0.5 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.minOutDamPos
  const minOutDamPosFn = line_15731da2({ limitAbove: true, limitBelow: true });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.outDamPhyPosMaxSig
  const outDamPhyPosMaxSigFn = constant_d2aca5e8({ k: outDamPhy_max });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.outDamPhyPosMinSig
  const outDamPhyPosMinSigFn = constant_d2aca5e8({ k: outDamPhy_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.retDamPhyPosMaxSig
  const retDamPhyPosMaxSigFn = constant_d2aca5e8({ k: retDamPhy_max });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.retDamPhyPosMinSig
  const retDamPhyPosMinSigFn = constant_d2aca5e8({ k: retDamPhy_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.con3
  const con3Fn = constant_d2aca5e8({ k: 0.5 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.con4
  const con4Fn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.maxRetDamPos
  const maxRetDamPosFn = line_15731da2({ limitAbove: true, limitBelow: true });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.greThr
  const greThrFn = greaterthreshold_7c60ca3f({ h: 0.01, t: 0.98 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.cloMinDam
  const cloMinDamFn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.con2
  const con2Fn = constant_d2aca5e8({ k: 0.8 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.con1
  const con1Fn = constant_d2aca5e8({ k: 0.05 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.minFanSpe
  const minFanSpeFn = constant_d2aca5e8({ k: minSpe });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.one
  const oneFn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.moaP
  const moaPFn = line_15731da2({ limitAbove: true, limitBelow: true });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.gai
  const gaiFn = multiplybyparameter_8938fce0({ k: 1.1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.gre
  const greFn = greater_2582f78c({ h: 0.05 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.disRetDamMin
  const disRetDamMinFn = or_de89f7dd({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.les
  const lesFn = less_15730f47({ h: 0.05 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.enaRetDamMin
  const enaRetDamMinFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.enaDis
  const enaDisFn = latch_1952de0a({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.retDamPosMaxSwi
  const retDamPosMaxSwiFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.Economizers.Subsequences.Limits.SeparateWithAFMS.retDamPosMinSwi
  const retDamPosMinSwiFn = switch_91d77162({});

  return (
    { VOut_flow_normalized, VOutMinSet_flow_normalized, u1SupFan, uOutDam, uOpeMod, uSupFan }
  ) => {
    const conInt1 = conInt1Fn({});
    const intEqu = intEquFn({ u1: uOpeMod, u2: conInt1.y });
    const enaMinCon = enaMinConFn({ u1: u1SupFan, u2: intEqu.y });
    const minOutDamPhyPosMinSig = minOutDamPhyPosMinSigFn({});
    const minOutDamPhyPosMaxSig = minOutDamPhyPosMaxSigFn({});
    const conMinOA = conMinOAFn({ trigger: enaMinCon.y, u_m: VOut_flow_normalized, u_s: VOutMinSet_flow_normalized });
    const zer = zerFn({});
    const con = conFn({});
    const minOutDamPos = minOutDamPosFn({ f1: minOutDamPhyPosMinSig.y, f2: minOutDamPhyPosMaxSig.y, u: conMinOA.y, x1: zer.y, x2: con.y });
    const outDamPhyPosMaxSig = outDamPhyPosMaxSigFn({});
    const outDamPhyPosMinSig = outDamPhyPosMinSigFn({});
    const retDamPhyPosMaxSig = retDamPhyPosMaxSigFn({});
    const retDamPhyPosMinSig = retDamPhyPosMinSigFn({});
    const con3 = con3Fn({});
    const con4 = con4Fn({});
    const maxRetDamPos = maxRetDamPosFn({ f1: retDamPhyPosMaxSig.y, f2: retDamPhyPosMinSig.y, u: conMinOA.y, x1: con3.y, x2: con4.y });
    const greThr = greThrFn({ u: minOutDamPos.y });
    const cloMinDam = cloMinDamFn({ u: greThr.y });
    const con2 = con2Fn({});
    const con1 = con1Fn({});
    const minFanSpe = minFanSpeFn({});
    const one = oneFn({});
    const moaP = moaPFn({ f1: con2.y, f2: con1.y, u: uSupFan, x1: minFanSpe.y, x2: one.y });
    const gai = gaiFn({ u: moaP.y });
    const gre = greFn({ u1: uOutDam, u2: gai.y });
    const disRetDamMin = disRetDamMinFn({ u1: cloMinDam.y, u2: gre.y });
    const les = lesFn({ u1: uOutDam, u2: moaP.y });
    const enaRetDamMin = enaRetDamMinFn({ u1: greThr.y, u2: les.y });
    const enaDis = enaDisFn({ clr: disRetDamMin.y, u: enaRetDamMin.y });
    const retDamPosMaxSwi = retDamPosMaxSwiFn({ u1: maxRetDamPos.y, u2: enaDis.y, u3: retDamPhyPosMinSig.y });
    const retDamPosMinSwi = retDamPosMinSwiFn({ u1: retDamPhyPosMinSig.y, u2: enaDis.y, u3: retDamPhyPosMaxSig.y });

    return { yEnaMinOut: enaMinCon.y, yMinOutDam: minOutDamPos.y, yOutDam_max: outDamPhyPosMaxSig.y, yOutDam_min: outDamPhyPosMinSig.y, yRetDam_max: retDamPosMaxSwi.y, yRetDam_min: retDamPosMinSwi.y, yRetDamPhy_max: retDamPhyPosMaxSig.y };
  }
}
