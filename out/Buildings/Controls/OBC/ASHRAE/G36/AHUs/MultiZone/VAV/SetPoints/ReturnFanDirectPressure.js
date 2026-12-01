
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure
const and_f2b4cf1d = require("../../../../../../CDL/Logical/And");
const divide_777f36a7 = require("../../../../../../CDL/Reals/Divide");
const line_15731da2 = require("../../../../../../CDL/Reals/Line");
const movingaverage_97c59001 = require("../../../../../../CDL/Reals/MovingAverage");
const pid_5345d21d = require("../../../../../../CDL/Reals/PID");
const constant_d2aca5e8 = require("../../../../../../CDL/Reals/Sources/Constant");
const switch_91d77162 = require("../../../../../../CDL/Reals/Switch");

module.exports = (
  {
		conTyp = 1,
		disSpe_max,
		disSpe_min,
		dpBuiSet = 12,
		k = 1,
		p_rel_RetFan_max = 40,
		p_rel_RetFan_min = 2.4,
		Td = 0.1,
		Ti = 0.5,
    } = {}
) => {
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.retFanDisPreMin
  const retFanDisPreMinFn = constant_d2aca5e8({ k: p_rel_RetFan_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.retFanDisPreMax
  const retFanDisPreMaxFn = constant_d2aca5e8({ k: p_rel_RetFan_max });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.movMea
  const movMeaFn = movingaverage_97c59001({ delta: 300 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.dpBuiSetPoi
  const dpBuiSetPoiFn = constant_d2aca5e8({ k: dpBuiSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.div
  const divFn = divide_777f36a7({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.conOne
  const conOneFn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.conP
  const conPFn = pid_5345d21d({ controllerType: conTyp, k: k, Td: Td, Ti: Ti });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.con
  const conFn = constant_d2aca5e8({ k: 0.5 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.one
  const oneFn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.linRetFanStaPre
  const linRetFanStaPreFn = line_15731da2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.zer
  const zerFn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.swi
  const swiFn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.zer1
  const zer1Fn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.linExhAirDam
  const linExhAirDamFn = line_15731da2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.enaDam
  const enaDamFn = and_f2b4cf1d({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.swi1
  const swi1Fn = switch_91d77162({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.retFanSpeMin
  const retFanSpeMinFn = constant_d2aca5e8({ k: disSpe_min });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.retFanSpeMax
  const retFanSpeMaxFn = constant_d2aca5e8({ k: disSpe_max });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.linRetFanSpe
  const linRetFanSpeFn = line_15731da2({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.zer2
  const zer2Fn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.ReturnFanDirectPressure.swi2
  const swi2Fn = switch_91d77162({});

  return (
    { u1MinOutAirDam, u1SupFan, dpBui }
  ) => {
    const retFanDisPreMin = retFanDisPreMinFn({});
    const retFanDisPreMax = retFanDisPreMaxFn({});
    const movMea = movMeaFn({ u: dpBui });
    const dpBuiSetPoi = dpBuiSetPoiFn({});
    const div = divFn({ u1: movMea.y, u2: dpBuiSetPoi.y });
    const conOne = conOneFn({});
    const conP = conPFn({ u_m: div.y, u_s: conOne.y });
    const con = conFn({});
    const one = oneFn({});
    const linRetFanStaPre = linRetFanStaPreFn({ f1: retFanDisPreMin.y, f2: retFanDisPreMax.y, u: conP.y, x1: con.y, x2: one.y });
    const zer = zerFn({});
    const swi = swiFn({ u1: linRetFanStaPre.y, u2: u1SupFan, u3: zer.y });
    const zer1 = zer1Fn({});
    const linExhAirDam = linExhAirDamFn({ f1: zer1.y, f2: one.y, u: conP.y, x1: zer1.y, x2: con.y });
    const enaDam = enaDamFn({ u1: u1MinOutAirDam, u2: u1SupFan });
    const swi1 = swi1Fn({ u1: linExhAirDam.y, u2: enaDam.y, u3: zer1.y });
    const retFanSpeMin = retFanSpeMinFn({});
    const retFanSpeMax = retFanSpeMaxFn({});
    const linRetFanSpe = linRetFanSpeFn({ f1: retFanSpeMin.y, f2: retFanSpeMax.y, u: linRetFanStaPre.y, x1: retFanDisPreMin.y, x2: retFanDisPreMax.y });
    const zer2 = zer2Fn({});
    const swi2 = swi2Fn({ u1: linRetFanSpe.y, u2: u1SupFan, u3: zer2.y });

    return { dpDisSet: swi.y, y1RetFan: u1SupFan, yDpBui: movMea.y, yRelDam: swi1.y, yRetFan: swi2.y };
  }
}
