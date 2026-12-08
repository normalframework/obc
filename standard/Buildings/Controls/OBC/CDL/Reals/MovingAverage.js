/**
 * MovingAverage block to output the moving average of an input over a time horizon.
 * It integrates the input, delays that integral by δ, and computes (μ(t)−μ(t−δ))/δ once δ has elapsed,
 * otherwise uses (μ(t)−μ(t−δ))/(t−tStart+1e-3) for startup.
 *
 * @param {Object} params - The parameters object.
 * @param {number} params.delta - Time horizon over which the input is averaged (s).
 * @returns {Function} - The step function.
 * @returns {number} output.y - The moving average over the last δ seconds.
 */
const TimeManager = require("../../../../../TimeManager");

function movingAverage({ delta } = {}) {
  delta = delta ?? 0;
  let mu = 0;
  const tStart = TimeManager.time;
  let mode = false;
  /** Integral μ(t) samples for transport delay by δ (continuous signal, not boolean Delay). */
  const muHistory = [];

  const muAt = (t, target) => {
    if (!muHistory.length || target <= muHistory[0].t) {
      return muHistory[0]?.mu ?? 0;
    }
    let i = muHistory.length - 1;
    while (i > 0 && muHistory[i].t > target) i -= 1;
    const a = muHistory[i];
    const b = muHistory[i + 1];
    if (!b) return a.mu;
    if (b.t <= a.t) return a.mu;
    const f = (target - a.t) / (b.t - a.t);
    return a.mu + f * (b.mu - a.mu);
  };

  return ({ u = 0 } = {}) => {
    u = u ?? 0;
    const t = TimeManager.time;
    const dt = Math.max(TimeManager.dt, Number.EPSILON);

    mu += u * dt;
    muHistory.push({ t, mu });
    const keepFrom = t - delta - dt;
    while (muHistory.length > 2 && muHistory[1].t < keepFrom) {
      muHistory.shift();
    }

    const muDel = delta > 0 ? muAt(t, t - delta) : 0;

    if (!mode && t >= tStart + delta) {
      mode = true;
    }

    const y = mode ? (mu - muDel) / delta : (mu - muDel) / (t - tStart + 1e-3);

    return { y };
  };
}

module.exports = movingAverage;