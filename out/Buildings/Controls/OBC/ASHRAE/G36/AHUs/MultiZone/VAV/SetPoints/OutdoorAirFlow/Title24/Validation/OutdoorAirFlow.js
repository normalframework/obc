
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow
const ahu_862bd546 = require("../AHU");
const sumzone_3c8accaf = require("../SumZone");
const constant_01efacbe = require("../../../../../../../../../CDL/Integers/Sources/Constant");
const constant_d2aca5e8 = require("../../../../../../../../../CDL/Reals/Sources/Constant");

module.exports = (
  {
		have_CO2Sen = true,
		nGro = 2,
		nZon = 4,
		zonGroMat = ["{1",1,0,"0}","{0",0,1,"1}"],
    } = {}
) => {
  const vectorElement = (v, i, n) => (Array.isArray(v) && v.length === n ? v[i] : v);
  const vectorBlock = (n, make) => {
    const fns = Array.from({ length: n }, (_, i) => make(i));
    const merge = (outs) => {
      const r = {};
      outs.forEach((o, i) => { for (const k in o) { (r[k] = r[k] || [])[i] = o[k]; } });
      return r;
    };
    const call = (inputs) => merge(fns.map((f, i) => {
      const x = {};
      for (const k in inputs) { x[k] = vectorElement(inputs[k], i, n); }
      return f(x);
    }));
    call.peek = () => merge(fns.map((f) => (f.peek ? f.peek() : {})));
    return call;
  };
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.co2Loo
  const co2LooFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.3,0.25,0.4,0.5], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.opeMod
  const opeModFn = vectorBlock(nGro, (i) => constant_01efacbe({ k: vectorElement([1,7], i, nGro) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.zonAbsMinFlo
  const zonAbsMinFloFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.1,0.12,0.2,0.15], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.zonDesMinFlo
  const zonDesMinFloFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.15,0.2,0.25,0.3], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.zonToAhu
  const zonToAhuFn = sumzone_3c8accaf({ have_CO2Sen: have_CO2Sen, nGro: nGro, nZon: nZon, zonGroMat: zonGroMat });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.outAirFlo
  const outAirFloFn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.Title24.Validation.OutdoorAirFlow.ahu
  const ahuFn = ahu_862bd546({ have_CO2Sen: have_CO2Sen, minOADes: 0, VAbsOutAir_flow: 0.5, VDesOutAir_flow: 1 });

  return (
    {  }
  ) => {
    const co2Loo = co2LooFn({});
    const opeMod = opeModFn({});
    const zonAbsMinFlo = zonAbsMinFloFn({});
    const zonDesMinFlo = zonDesMinFloFn({});
    const zonToAhu = zonToAhuFn({ uCO2: co2Loo.y, uOpeMod: opeMod.y, VZonAbsMin_flow: zonAbsMinFlo.y, VZonDesMin_flow: zonDesMinFlo.y });
    const outAirFlo = outAirFloFn({});
    const ahu = ahuFn({ uCO2Loo_max: zonToAhu.yMaxCO2, VAirOut_flow: outAirFlo.y, VSumZonAbsMin_flow: zonToAhu.VSumZonAbsMin_flow, VSumZonDesMin_flow: zonToAhu.VSumZonDesMin_flow });

    return { co2Loo: co2Loo, opeMod: opeMod, zonAbsMinFlo: zonAbsMinFlo, zonDesMinFlo: zonDesMinFlo, zonToAhu: zonToAhu, outAirFlo: outAirFlo, ahu: ahu };
  }
}
