
// http://example.org#Buildings.Controls.OBC.CDL.Routing.Validation.BooleanVectorReplicator
const pulse_cdc9ff89 = require("../../Logical/Sources/Pulse");
const booleanvectorreplicator_81f0cf8d = require("../BooleanVectorReplicator");

module.exports = (
  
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
  // http://example.org#Buildings.Controls.OBC.CDL.Routing.Validation.BooleanVectorReplicator.booPul
  const booPulFn = vectorBlock(2, (i) => pulse_cdc9ff89({ period: vectorElement(Array.from({ length: 2 }, () => 0.2), i, 2) }));
  // http://example.org#Buildings.Controls.OBC.CDL.Routing.Validation.BooleanVectorReplicator.booRep
  const booRepFn = booleanvectorreplicator_81f0cf8d({ nin: 2, nout: 3 });

  return (
    {  }
  ) => {
    const booPul = booPulFn({});
    const booRep = booRepFn({ u: booPul.y });

    return { booPul: booPul, booRep: booRep };
  }
}
