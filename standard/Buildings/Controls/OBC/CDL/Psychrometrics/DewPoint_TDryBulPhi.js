const saturationPressure = require("./saturationPressure");

const C14 = 6.54;
const C15 = 14.526;
const C16 = 0.7389;
const C17 = 0.09486;
const C18 = 0.4569;

function dewPoint_TDryBulPhi() {
  return ({ phi = 0, TDryBul = 273.15 } = {}) => {
    const p_w = phi * saturationPressure(TDryBul);
    const alpha = Math.log(p_w / 1000.0);
    const TDewPoi =
      C14 + C15 * alpha + C16 * alpha ** 2 + C17 * alpha ** 3 + C18 * (p_w / 1000.0) ** 0.1984 + 273.15;
    return { TDewPoi };
  };
}

module.exports = dewPoint_TDryBulPhi;