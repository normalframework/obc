const TimeManager = require("../../../../../TimeManager");
const TriggeredSampler = require("../Discrete/TriggeredSampler");
const Subtract = require("../Reals/Subtract");
const Abs = require("../Reals/Abs");
const GreaterThreshold = require("../Reals/GreaterThreshold");
const Edge = require("./Edge");
const Pre = require("./Pre");
const TrueFalseHold = require("./TrueFalseHold");

function round6(x) {
  return Math.round(x * 1e6) / 1e6;
}

function variablePulse({ deltaU = 0.01, period, minTruFalHol = 0.01 * period } = {}) {
  const adjustedPeriod = Math.max(period, minTruFalHol * 2.02);
  const triSam = TriggeredSampler({});
  const sub = Subtract({});
  const abs1 = Abs({});
  const greThr = GreaterThreshold({ t: deltaU, h: 0 });
  const edg2 = Edge({});
  const preBre = Pre({});
  const truFalHol = TrueFalseHold({
    trueHoldDuration: minTruFalHol,
    falseHoldDuration: minTruFalHol,
  });

  let t0 = TimeManager.time;

  return ({ u = 0 } = {}) => {
    u = u ?? 0;
    const t = TimeManager.time;

    const sam = triSam({ u, trigger: false });
    const diff = sub({ u1: sam.y, u2: u });
    const ab = abs1({ u: diff.y });
    const gt = greThr({ u: ab.y });
    const br = preBre({ u: gt.y });
    triSam({ u, trigger: br.y });
    if (edg2({ u: gt.y }).y) {
      t0 = t;
    }

    let cycleY;
    if (u <= 0) {
      cycleY = false;
    } else if (u >= 1) {
      cycleY = true;
    } else {
      const t_sta = t0 + round6(Math.floor((t - t0) / adjustedPeriod) * adjustedPeriod);
      const t_end = t_sta + u * adjustedPeriod;
      cycleY = t >= t_sta && t < t_end;
    }

    return { y: truFalHol({ u: cycleY }).y };
  };
}

module.exports = variablePulse;