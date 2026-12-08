
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond
const integertoreal_a92d34f1 = require("../../../CDL/Conversions/IntegerToReal");
const sampler_dd234808 = require("../../../CDL/Discrete/Sampler");
const unitdelay_c1704a5f = require("../../../CDL/Discrete/UnitDelay");
const and_f2b4cf1d = require("../../../CDL/Logical/And");
const latch_1952de0a = require("../../../CDL/Logical/Latch");
const not_f2b50019 = require("../../../CDL/Logical/Not");
const constant_655d39b4 = require("../../../CDL/Logical/Sources/Constant");
const sampletrigger_8f6c989e = require("../../../CDL/Logical/Sources/SampleTrigger");
const truedelay_17dc655b = require("../../../CDL/Logical/TrueDelay");
const truefalsehold_04e8385a = require("../../../CDL/Logical/TrueFalseHold");
const abs_53459d04 = require("../../../CDL/Reals/Abs");
const add_53459d33 = require("../../../CDL/Reals/Add");
const greaterthreshold_7c60ca3f = require("../../../CDL/Reals/GreaterThreshold");
const lessthreshold_854034e4 = require("../../../CDL/Reals/LessThreshold");
const max_5345c9f6 = require("../../../CDL/Reals/Max");
const min_5345cae4 = require("../../../CDL/Reals/Min");
const multiply_a5ce8cd2 = require("../../../CDL/Reals/Multiply");
const multiplybyparameter_8938fce0 = require("../../../CDL/Reals/MultiplyByParameter");
const constant_d2aca5e8 = require("../../../CDL/Reals/Sources/Constant");
const subtract_040901c2 = require("../../../CDL/Reals/Subtract");
const switch_91d77162 = require("../../../CDL/Reals/Switch");
const assert_5d5700df = require("../../../CDL/Utilities/Assert");
const constant_d91e838b = require("../../../CDL/Reals/Sources/Constant");

module.exports = (
  {
		delTim,
		dtHol = 0,
		have_hol = false,
		iniSet,
		maxRes,
		maxSet,
		minSet,
		numIgnReq,
		resAmo,
		samplePeriod,
		triAmo,
    } = {}
) => {
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.iniSetCon
  const iniSetConFn = constant_d2aca5e8({ k: iniSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.not1
  const not1Fn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.zer
  const zerFn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.fal
  const falFn = constant_655d39b4({ k: false });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.truHol
  const truHolFn = truefalsehold_04e8385a({ falseHoldDuration: 0, trueHoldDuration: dtHol });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.notHol
  const notHolFn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.samTri
  const samTriFn = sampletrigger_8f6c989e({ period: samplePeriod, shift: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.notHolAndTic
  const notHolAndTicFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.lat
  const latFn = latch_1952de0a({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.triAmoCon
  const triAmoConFn = constant_d2aca5e8({ k: triAmo });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.intToRea
  const intToReaFn = integertoreal_a92d34f1({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.sampler
  const samplerFn = sampler_dd234808({ samplePeriod: samplePeriod });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.numIgnReqCon
  const numIgnReqConFn = constant_d2aca5e8({ k: numIgnReq });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.difReqIgnReq
  const difReqIgnReqFn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.resAmoCon
  const resAmoConFn = constant_d91e838b({ k: resAmo });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.abs
  const absFn = abs_53459d04({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.pro
  const proFn = multiply_a5ce8cd2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.maxResCon
  const maxResConFn = constant_d2aca5e8({ k: maxRes });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.abs1
  const abs1Fn = abs_53459d04({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.minInp
  const minInpFn = min_5345cae4({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.greThr1
  const greThr1Fn = greaterthreshold_7c60ca3f({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.gai
  const gaiFn = multiplybyparameter_8938fce0({ k: -1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.swi3
  const swi3Fn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.add2
  const add2Fn = add_53459d33({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.tim
  const timFn = truedelay_17dc655b({ delayOnInit: true, delayTime: delTim +samplePeriod });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.greThr
  const greThrFn = greaterthreshold_7c60ca3f({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.and2
  const and2Fn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.zerTri
  const zerTriFn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.swi1
  const swi1Fn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.netRes
  const netResFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.swiHol
  const swiHolFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.add1
  const add1Fn = add_53459d33({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.maxSetCon
  const maxSetConFn = constant_d2aca5e8({ k: maxSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.min1
  const min1Fn = min_5345cae4({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.minSetCon
  const minSetConFn = constant_d2aca5e8({ k: minSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.maxInp
  const maxInpFn = max_5345c9f6({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.swi2
  const swi2Fn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.swi
  const swiFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.uniDel
  const uniDelFn = unitdelay_c1704a5f({ samplePeriod: samplePeriod, y_start: iniSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.pro1
  const pro1Fn = multiply_a5ce8cd2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.lesThr1
  const lesThr1Fn = lessthreshold_854034e4({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.assMes
  const assMesFn = assert_5d5700df({ message: "Trim amount triAmo and respond amount resAmo must have opposite signs." });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.pro2
  const pro2Fn = multiply_a5ce8cd2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.greThr2
  const greThr2Fn = greaterthreshold_7c60ca3f({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Generic.TrimAndRespond.assMes2
  const assMes2Fn = assert_5d5700df({ message: "Respond amount resAmo and maximum respond amount maxRes must have same sign." });

  return (
    { numOfReq, uDevSta, uHol }
  ) => {
    const uniDelHeld = uniDelFn.peek();
    const iniSetCon = iniSetConFn({});
    const not1 = not1Fn({ u: uDevSta });
    const zer = zerFn({});
    const fal = falFn({});
    const truHol = truHolFn({ u: uHol });
    const notHol = notHolFn({ u: (! have_hol) ? fal.y : (have_hol) ? truHol.y : undefined });
    const samTri = samTriFn({});
    const notHolAndTic = notHolAndTicFn({ u1: notHol.y, u2: samTri.y });
    const lat = latFn({ clr: notHolAndTic.y, u: samTri.y });
    const triAmoCon = triAmoConFn({});
    const intToRea = intToReaFn({ u: numOfReq });
    const sampler = samplerFn({ u: intToRea.y });
    const numIgnReqCon = numIgnReqConFn({});
    const difReqIgnReq = difReqIgnReqFn({ u1: sampler.y, u2: numIgnReqCon.y });
    const resAmoCon = resAmoConFn({});
    const abs = absFn({ u: resAmoCon.y });
    const pro = proFn({ u1: difReqIgnReq.y, u2: abs.y });
    const maxResCon = maxResConFn({});
    const abs1 = abs1Fn({ u: maxResCon.y });
    const minInp = minInpFn({ u1: pro.y, u2: abs1.y });
    const greThr1 = greThr1Fn({ u: resAmoCon.y });
    const gai = gaiFn({ u: minInp.y });
    const swi3 = swi3Fn({ u1: minInp.y, u2: greThr1.y, u3: gai.y });
    const add2 = add2Fn({ u1: triAmoCon.y, u2: swi3.y });
    const tim = timFn({ u: uDevSta });
    const greThr = greThrFn({ u: difReqIgnReq.y });
    const and2 = and2Fn({ u1: tim.y, u2: greThr.y });
    const zerTri = zerTriFn({});
    const swi1 = swi1Fn({ u1: triAmoCon.y, u2: tim.y, u3: zerTri.y });
    const netRes = netResFn({ u1: add2.y, u2: and2.y, u3: swi1.y });
    const swiHol = swiHolFn({ u1: zer.y, u2: lat.y, u3: netRes.y });
    const add1 = add1Fn({ u2: swiHol.y, u1: uniDelHeld.y });
    const maxSetCon = maxSetConFn({});
    const min1 = min1Fn({ u1: add1.y, u2: maxSetCon.y });
    const minSetCon = minSetConFn({});
    const maxInp = maxInpFn({ u1: min1.y, u2: minSetCon.y });
    const swi2 = swi2Fn({ u1: iniSetCon.y, u2: not1.y, u3: maxInp.y });
    const swi = swiFn({ u1: swi2.y, u2: tim.y, u3: iniSetCon.y });
    const uniDel = uniDelFn({ u: swi2.y });
    const pro1 = pro1Fn({ u1: triAmoCon.y, u2: resAmoCon.y });
    const lesThr1 = lesThr1Fn({ u: pro1.y });
    const assMes = assMesFn({ u: lesThr1.y });
    const pro2 = pro2Fn({ u1: resAmoCon.y, u2: maxResCon.y });
    const greThr2 = greThr2Fn({ u: pro2.y });
    const assMes2 = assMes2Fn({ u: greThr2.y });

    return { y: swi.y };
  }
}
