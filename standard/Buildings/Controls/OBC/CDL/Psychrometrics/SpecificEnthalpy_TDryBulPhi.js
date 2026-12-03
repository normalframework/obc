const saturationPressure = require("./saturationPressure");

const pAtm = 101325;

function specificEnthalpy_TDryBulPhi() {
  return ({ phi = 0, TDryBul = 273.15 } = {}) => {
    const TDryBul_degC = TDryBul - 273.15;
    const p_w = phi * saturationPressure(TDryBul);
    const w = (0.6219647130774989 * p_w) / (pAtm - p_w);
    const h = 1006 * TDryBul_degC + w * (2_501_014.5 + 1860 * TDryBul_degC);
    return { h };
  };
}

module.exports = specificEnthalpy_TDryBulPhi;