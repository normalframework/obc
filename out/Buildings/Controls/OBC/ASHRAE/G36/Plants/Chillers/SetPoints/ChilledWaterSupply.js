
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply
const line_15731da2 = require("../../../../../CDL/Reals/Line");
const constant_d2aca5e8 = require("../../../../../CDL/Reals/Sources/Constant");
const realscalarreplicator_6941df46 = require("../../../../../CDL/Routing/RealScalarReplicator");

module.exports = (
  {
		dpChiWatMax,
		nRemDpSen = 1,
		dpChiWatMin = Array.from({ length: nRemDpSen }, () => 34473.8),
		halSet = 0.5,
		maxSet = 1,
		minSet = 0,
		TChiWatSupMin,
		TPlaChiWatSupMax = 288.706,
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
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.minChiWatPumPre
  const minChiWatPumPreFn = vectorBlock(nRemDpSen, (i) => constant_d2aca5e8({ k: vectorElement(dpChiWatMin, i, nRemDpSen) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.maxChiWatPumPre
  const maxChiWatPumPreFn = vectorBlock(nRemDpSen, (i) => constant_d2aca5e8({ k: vectorElement(dpChiWatMax, i, nRemDpSen) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.reaRep
  const reaRepFn = realscalarreplicator_6941df46({ nout: nRemDpSen });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.zerRes
  const zerResFn = vectorBlock(nRemDpSen, (i) => constant_d2aca5e8({ k: vectorElement(Array.from({ length: nRemDpSen }, () => minSet), i, nRemDpSen) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.halRes
  const halResFn = vectorBlock(nRemDpSen, (i) => constant_d2aca5e8({ k: vectorElement(Array.from({ length: nRemDpSen }, () => halSet), i, nRemDpSen) }));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.chiWatPumPre
  const chiWatPumPreFn = vectorBlock(nRemDpSen, (i) => line_15731da2({}));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.maxChiWatTem
  const maxChiWatTemFn = constant_d2aca5e8({ k: TPlaChiWatSupMax });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.minChiWatTem
  const minChiWatTemFn = constant_d2aca5e8({ k: TChiWatSupMin });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.oneRes
  const oneResFn = constant_d2aca5e8({ k: maxSet });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterSupply.chiWatTem
  const chiWatTemFn = line_15731da2({});

  return (
    { uChiWatPlaRes }
  ) => {
    const minChiWatPumPre = minChiWatPumPreFn({});
    const maxChiWatPumPre = maxChiWatPumPreFn({});
    const reaRep = reaRepFn({ u: uChiWatPlaRes });
    const zerRes = zerResFn({});
    const halRes = halResFn({});
    const chiWatPumPre = chiWatPumPreFn({ f1: minChiWatPumPre.y, f2: maxChiWatPumPre.y, u: reaRep.y, x1: zerRes.y, x2: halRes.y });
    const maxChiWatTem = maxChiWatTemFn({});
    const minChiWatTem = minChiWatTemFn({});
    const oneRes = oneResFn({});
    const chiWatTem = chiWatTemFn({ f1: maxChiWatTem.y, f2: minChiWatTem.y, u: uChiWatPlaRes, x1: halRes.y[0], x2: oneRes.y });

    return { dpChiWatSet: chiWatPumPre.y, TChiWatSupSet: chiWatTem.y };
  }
}
