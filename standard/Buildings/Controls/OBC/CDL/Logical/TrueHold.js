const trueDelay = require("./TrueDelay");
const Initial = require("../../../../../Initial");

/** Hold the output true for at least `duration` after each rising edge of `u`. */
function trueHold({ duration = 0 } = {}) {
  const onDelay = trueDelay({ delayTime: duration });
  const isInitial = Initial();
  let outputTrue = false;

  return ({ u = false } = {}) => {
    u = !!u;
    if (isInitial()) {
      outputTrue = u;
      onDelay({ u: false });
      return { y: outputTrue };
    }
    if (!outputTrue && u) {
      outputTrue = true;
    }
    if (outputTrue && onDelay({ u: true }).y) {
      outputTrue = false;
      onDelay({ u: false });
    } else if (!outputTrue) {
      onDelay({ u: false });
    }
    return { y: outputTrue };
  };
}

module.exports = trueHold;