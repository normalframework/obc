
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow
const ahu_6e64e742 = require("../AHU");
const sumzone_5db280ab = require("../SumZone");
const constant_01efacbe = require("../../../../../../../../../CDL/Integers/Sources/Constant");
const constant_d2aca5e8 = require("../../../../../../../../../CDL/Reals/Sources/Constant");

module.exports = (
  {
		nGro = 2,
		nZon = 4,
		zonGroMat = ["{1",1,0,"0}","{0",0,1,"1}"],
		zonGroMatTra = ["{1","0}","{1","0}","{0","1}","{0","1}"],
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
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.opeMod
  const opeModFn = vectorBlock(nGro, (i) => constant_01efacbe({ k: vectorElement([1,7], i, nGro) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.adjAreFlo
  const adjAreFloFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.08,0.1,0.15,0.1], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.adjPopFlo
  const adjPopFloFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.1,0.12,0.2,0.15], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.minOAFlo
  const minOAFloFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.2,0.21,0.35,0.25], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.priFlo
  const priFloFn = vectorBlock(nZon, (i) => constant_d2aca5e8({ k: vectorElement([0.3,0.25,0.4,0.5], i, nZon) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.zonToAhu
  const zonToAhuFn = sumzone_5db280ab({ nGro: nGro, nZon: nZon, zonGroMat: zonGroMat, zonGroMatTra: zonGroMatTra });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.outAirFlo
  const outAirFloFn = constant_d2aca5e8({ k: 1 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.AHUs.MultiZone.VAV.SetPoints.OutdoorAirFlow.ASHRAE62_1.Validation.OutdoorAirFlow.ahu
  const ahuFn = ahu_6e64e742({ minOADes: 0, VDesTotOutAir_flow: 1, VUncDesOutAir_flow: 1.2 });

  return (
    {  }
  ) => {
    const opeMod = opeModFn({});
    const adjAreFlo = adjAreFloFn({});
    const adjPopFlo = adjPopFloFn({});
    const minOAFlo = minOAFloFn({});
    const priFlo = priFloFn({});
    const zonToAhu = zonToAhuFn({ uOpeMod: opeMod.y, VAdjAreBreZon_flow: adjAreFlo.y, VAdjPopBreZon_flow: adjPopFlo.y, VMinOA_flow: minOAFlo.y, VZonPri_flow: priFlo.y });
    const outAirFlo = outAirFloFn({});
    const ahu = ahuFn({ uOutAirFra_max: zonToAhu.uOutAirFra_max, VAirOut_flow: outAirFlo.y, VSumAdjAreBreZon_flow: zonToAhu.VSumAdjAreBreZon_flow, VSumAdjPopBreZon_flow: zonToAhu.VSumAdjPopBreZon_flow, VSumZonPri_flow: zonToAhu.VSumZonPri_flow });

    return { opeMod: opeMod, adjAreFlo: adjAreFlo, adjPopFlo: adjPopFlo, minOAFlo: minOAFlo, priFlo: priFlo, zonToAhu: zonToAhu, outAirFlo: outAirFlo, ahu: ahu };
  }
}
