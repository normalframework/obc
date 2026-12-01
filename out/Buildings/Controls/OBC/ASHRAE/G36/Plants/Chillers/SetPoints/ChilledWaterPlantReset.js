
// http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset
const trimandrespond_2d925ed7 = require("../../../Generic/TrimAndRespond");
const multiand_6f84fc58 = require("../../../../../CDL/Logical/MultiAnd");
const not_f2b50019 = require("../../../../../CDL/Logical/Not");
const constant_d2aca5e8 = require("../../../../../CDL/Reals/Sources/Constant");
const switch_91d77162 = require("../../../../../CDL/Reals/Switch");

module.exports = (
  {
		delTim = 900,
		holTim = 900,
		iniSet = 1,
		maxRes = 0.07,
		maxSet = 1,
		minSet = 0,
		nPum = 2,
		numIgnReq = 2,
		resAmo = 0.03,
		samplePeriod = 300,
		triAmo = -0.02,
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
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset.not1
  const not1Fn = vectorBlock(nPum, (i) => not_f2b50019({}));
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset.mulAnd
  const mulAndFn = multiand_6f84fc58({ nin: nPum });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset.not2
  const not2Fn = not_f2b50019({});
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset.triRes
  const triResFn = trimandrespond_2d925ed7({ delTim: delTim, dtHol: holTim, have_hol: true, iniSet: iniSet, maxRes: maxRes, maxSet: maxSet, minSet: minSet, numIgnReq: numIgnReq, resAmo: resAmo, samplePeriod: samplePeriod, triAmo: triAmo });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset.con1
  const con1Fn = constant_d2aca5e8({ k: 0 });
  // http://example.org#Buildings.Controls.OBC.ASHRAE.G36.Plants.Chillers.SetPoints.ChilledWaterPlantReset.swi1
  const swi1Fn = switch_91d77162({});

  return (
    { uChiWatPum, TChiWatSupResReq, chaPro }
  ) => {
    const not1 = not1Fn({ u: uChiWatPum });
    const mulAnd = mulAndFn({ u: not1.y });
    const not2 = not2Fn({ u: mulAnd.y });
    const triRes = triResFn({ numOfReq: TChiWatSupResReq, uDevSta: not2.y, uHol: chaPro });
    const con1 = con1Fn({});
    const swi1 = swi1Fn({ u1: triRes.y, u2: not2.y, u3: con1.y });

    return { yChiWatPlaRes: swi1.y };
  }
}
