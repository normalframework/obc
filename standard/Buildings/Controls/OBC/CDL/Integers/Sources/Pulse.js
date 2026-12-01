const TimeManager = require("../../../../../../TimeManager");

/**
 * Integer pulse source (same phase semantics as the Real pulse).
 */
function pulse({ amplitude = 1, width = 0.5, period = 1, shift = 0, offset = 0 } = {}) {
  if (width <= 0 || width > 1) {
    throw new Error("width must be between Constants.small and 1");
  }
  if (period <= 0) {
    throw new Error("period must be greater than Constants.small");
  }

  return () => {
    const phase = ((TimeManager.time - shift) % period + period) % period;
    const on = phase < width * period;
    const y = (on ? amplitude : 0) + offset;
    return { y };
  };
}

module.exports = pulse;