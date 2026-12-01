/**
 * UnitDelay block that outputs the input signal with a unit delay at discrete intervals.
 * 
 * @param {Object} params - The parameters object.
 * @param {number} params.samplePeriod - Sample period of component (s).
 * @param {number} params.y_start - Initial value of output signal.
 * 
 * @returns {Object} - The output object.
 * @returns {number} output.y - Continuous output signal delayed by one sample period.
 *
 * At each sample instant the output takes the value the input had just before it (pre(u)), as in the CDL block.
 * The output at a step does not depend on the input at that step, so `peek()` returns the output of the coming call
 * without changing state. The translator uses it to close feedback loops through this block.
 */
const TimeManager = require("../../../../../TimeManager");

function unitDelay({ samplePeriod, y_start = 0 } = {}) {
  const EPS = 1e-9;
  let first = true;
  let nextSample = Math.round(TimeManager.time / samplePeriod) * samplePeriod;
  // Input from the previous call: the left limit pre(u) at a sample instant.
  let last_u = y_start;
  let y = y_start;

  const due = () => TimeManager.time >= nextSample - EPS;

  const fn = ({ u = 0 } = {}) => {
    u = u ?? 0;
    if (first || due()) {
      // At the first sample the output is y_start, as in the initial equation.
      y = first ? y_start : last_u;
      first = false;
      while (nextSample <= TimeManager.time + EPS) {
        nextSample += samplePeriod;
      }
    }
    last_u = u;
    return { y };
  };
  fn.peek = () => ({ y: first ? y_start : due() ? last_u : y });
  return fn;
}

module.exports = unitDelay;
