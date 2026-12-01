
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan
const booleantoreal_552dc85b = require("../../../../../../CDL/Conversions/BooleanToReal");
const and_f2b4cf1d = require("../../../../../../CDL/Logical/And");
const latch_1952de0a = require("../../../../../../CDL/Logical/Latch");
const or_de89f7dd = require("../../../../../../CDL/Logical/Or");
const timer_19c7230b = require("../../../../../../CDL/Logical/Timer");
const divide_777f36a7 = require("../../../../../../CDL/Reals/Divide");
const greaterthreshold_7c60ca3f = require("../../../../../../CDL/Reals/GreaterThreshold");
const lessthreshold_854034e4 = require("../../../../../../CDL/Reals/LessThreshold");
const movingaverage_97c59001 = require("../../../../../../CDL/Reals/MovingAverage");
const multiply_a5ce8cd2 = require("../../../../../../CDL/Reals/Multiply");
const pid_5345d21d = require("../../../../../../CDL/Reals/PID");
const constant_d2aca5e8 = require("../../../../../../CDL/Reals/Sources/Constant");

module.exports = (
  {
		dpBuiSet = 12,
		hys = 0.005,
		k = 1,
		relFanSpe_min = 0.1,
    } = {}
) => {
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.movMea
  const movMeaFn = movingaverage_97c59001({ delta: 300 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.dpBuiSetPoi
  const dpBuiSetPoiFn = constant_d2aca5e8({ k: dpBuiSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.div1
  const div1Fn = divide_777f36a7({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.conOne
  const conOneFn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.conP
  const conPFn = pid_5345d21d({ controllerType: 0, k: k, reverseActing: false });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.lesThr3
  const lesThr3Fn = lessthreshold_854034e4({ h: hys, t: relFanSpe_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.dowTim
  const dowTimFn = timer_19c7230b({ t: 300 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.greThr2
  const greThr2Fn = greaterthreshold_7c60ca3f({ h: hys, t: relFanSpe_min +0.15 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.upTim
  const upTimFn = timer_19c7230b({ t: 420 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.lat1
  const lat1Fn = latch_1952de0a({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.relFan
  const relFanFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.lesThr
  const lesThrFn = lessthreshold_854034e4({ h: hys, t: 0.005 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.tim
  const timFn = timer_19c7230b({ t: 300 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.greThr
  const greThrFn = greaterthreshold_7c60ca3f({ h: hys, t: 0.05 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.and2
  const and2Fn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.lat
  const latFn = latch_1952de0a({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.relDam
  const relDamFn = or_de89f7dd({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.booToRea1
  const booToRea1Fn = booleantoreal_552dc85b({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.booToRea2
  const booToRea2Fn = booleantoreal_552dc85b({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.SingleZone.VAV.SetPoints.ReliefFan.pro1
  const pro1Fn = multiply_a5ce8cd2({});

  return (
    { u1SupFan, dpBui }
  ) => {
    const movMea = movMeaFn({ u: dpBui });
    const dpBuiSetPoi = dpBuiSetPoiFn({});
    const div1 = div1Fn({ u1: movMea.y, u2: dpBuiSetPoi.y });
    const conOne = conOneFn({});
    const conP = conPFn({ u_m: div1.y, u_s: conOne.y });
    const lesThr3 = lesThr3Fn({ u: conP.y });
    const dowTim = dowTimFn({ u: lesThr3.y });
    const greThr2 = greThr2Fn({ u: conP.y });
    const upTim = upTimFn({ u: greThr2.y });
    const lat1 = lat1Fn({ clr: dowTim.passed, u: upTim.passed });
    const relFan = relFanFn({ u1: u1SupFan, u2: lat1.y });
    const lesThr = lesThrFn({ u: conP.y });
    const tim = timFn({ u: lesThr.y });
    const greThr = greThrFn({ u: conP.y });
    const and2 = and2Fn({ u1: greThr.y, u2: u1SupFan });
    const lat = latFn({ clr: tim.passed, u: and2.y });
    const relDam = relDamFn({ u1: lat.y, u2: relFan.y });
    const booToRea1 = booToRea1Fn({ u: relDam.y });
    const booToRea2 = booToRea2Fn({ u: relFan.y });
    const pro1 = pro1Fn({ u1: conP.y, u2: booToRea2.y });

    return { y1RelFan: relFan.y, yDam: booToRea1.y, yDpBui: movMea.y, yRelFan: pro1.y };
  }
}
