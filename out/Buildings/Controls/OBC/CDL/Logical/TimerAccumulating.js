const Initial = require("../../../../../Initial");
const TimeManager = require("../../../../../TimeManager");

function timerAccumulating({ t = 0 } = {}) {
  const isInitial = Initial();
  let entryTime = TimeManager.time;
  let yAcc = 0;
  let passed = t <= 0;
  let prev_u = false;
  let prev_reset = false;
  let y;

  return ({ u = false, reset = false } = {}) => {
    const now = TimeManager.time;
    u = !!u;
    reset = !!reset;

    if (isInitial()) {
      entryTime = now;
      yAcc = 0;
      passed = t <= 0;
    } else if (reset && !prev_reset) {
      entryTime = now;
      passed = t <= 0;
      yAcc = 0;
    } else if (u && !prev_u) {
      entryTime = now;
      passed = t <= yAcc;
    } else if (u && now >= t + entryTime - yAcc) {
      passed = true;
    } else if (!u && prev_u) {
      yAcc = yAcc + (now - entryTime);
    } else if (!u) {
      passed = passed;
    }

    y = u ? yAcc + (now - entryTime) : yAcc;
    prev_u = u;
    prev_reset = reset;
    return { y, passed };
  };
}

module.exports = timerAccumulating;