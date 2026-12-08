
// http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart
const fallingedge_8a05402a = require("../CDL/Logical/FallingEdge");
const or_de89f7dd = require("../CDL/Logical/Or");
const constant_655d39b4 = require("../CDL/Logical/Sources/Constant");
const addparameter_2b4d5fb6 = require("../CDL/Reals/AddParameter");
const greaterthreshold_7c60ca3f = require("../CDL/Reals/GreaterThreshold");
const max_5345c9f6 = require("../CDL/Reals/Max");
const constant_d2aca5e8 = require("../CDL/Reals/Sources/Constant");
const subtract_040901c2 = require("../CDL/Reals/Subtract");
const optimalstartcalculation_4786305a = require("./BaseClasses/OptimalStartCalculation");

module.exports = (
  {
		computeCooling = false,
		computeHeating = false,
		nDay = 3,
		thrOptOn = 60,
		tOptMax = 10800,
		uHigh = 0.5,
		uLow = 0,
    } = {}
) => {
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.con
  const conFn = constant_655d39b4({ k: false });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.addPar
  const addParFn = addparameter_2b4d5fb6({ p: -tOptMax });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.hysSta
  const hysStaFn = greaterthreshold_7c60ca3f({ h: 60, t: 60 });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.falEdg
  const falEdgFn = fallingedge_8a05402a({});
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.dTHea
  const dTHeaFn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.optHea
  const optHeaFn = optimalstartcalculation_4786305a({ nDay: nDay, thrOptOn: thrOptOn, tOptMax: tOptMax, uHigh: uHigh, uLow: uLow });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.con3
  const con3Fn = constant_655d39b4({ k: false });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.dTCoo
  const dTCooFn = subtract_040901c2({});
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.optCoo
  const optCooFn = optimalstartcalculation_4786305a({ nDay: nDay, thrOptOn: thrOptOn, tOptMax: tOptMax, uHigh: uHigh, uLow: uLow });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.or2
  const or2Fn = or_de89f7dd({});
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.con2
  const con2Fn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.con1
  const con1Fn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.Utilities.OptimalStart.max
  const maxFn = max_5345c9f6({});

  return (
    { tNexOcc, TZon, TSetZonCoo, TSetZonHea }
  ) => {
    const con = conFn({});
    const addPar = addParFn({ u: tNexOcc });
    const hysSta = hysStaFn({ u: addPar.y });
    const falEdg = falEdgFn({ u: hysSta.y });
    const dTHea = dTHeaFn({ u1: TSetZonHea, u2: TZon });
    const optHea = optHeaFn({ staCal: falEdg.y, TDif: dTHea.y, tNexOcc: tNexOcc });
    const con3 = con3Fn({});
    const dTCoo = dTCooFn({ u1: TZon, u2: TSetZonCoo });
    const optCoo = optCooFn({ staCal: falEdg.y, TDif: dTCoo.y, tNexOcc: tNexOcc });
    const or2 = or2Fn({ u1: (! computeHeating) ? con.y : (computeHeating) ? optHea.optOn : undefined, u2: (! computeCooling) ? con3.y : (computeCooling) ? optCoo.optOn : undefined });
    const con2 = con2Fn({});
    const con1 = con1Fn({});
    const max = maxFn({ u1: (! computeHeating) ? con2.y : (computeHeating) ? optHea.tOpt : undefined, u2: (! computeCooling) ? con1.y : (computeCooling) ? optCoo.tOpt : undefined });

    return { optOn: or2.y, tOpt: max.y };
  }
}
